import { randomUUID } from 'node:crypto'
import { closeSync, fsyncSync, lstatSync, openSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute } from 'node:path'
import { readTrustedRaycastFile } from './trusted-raycast-artifact-admission.ts'
import { canonicalSupportRoot, sameDirectory } from './user-raycast-owned-directory.ts'
import { snapshotUserRaycastCommandLaunch, type UserRaycastLaunchProps } from './user-raycast-launch.ts'
import { userRaycastMenuButton, type UserRaycastMenuButton } from './user-raycast-menu.ts'

export type UserRaycastMenuRefresh = Readonly<{ lastRun: number; failures: number; lastError?: string }>
export type UserRaycastSavedMenu = Readonly<{ command: string; digest: string; launch: UserRaycastLaunchProps; button?: UserRaycastMenuButton; refresh?: UserRaycastMenuRefresh }>
const byteLimit = 1024 * 1024, recordLimit = 256
const invalid = (): never => { throw new Error('Saved menu state is invalid or exceeds its bound') }
function record(value: unknown, allowed: readonly string[], required: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return invalid()
  const keys = Reflect.ownKeys(value)
  if (keys.length > allowed.length || required.some(key => !Object.hasOwn(value, key))) return invalid()
  return Object.fromEntries(keys.map(key => {
    const property = Object.getOwnPropertyDescriptor(value, key)!
    if (typeof key !== 'string' || !allowed.includes(key) || !property.enumerable || !Object.hasOwn(property, 'value')) return invalid()
    return [key, property.value]
  }))
}
function snapshot(value: unknown): UserRaycastSavedMenu {
  const entry = record(value, ['command', 'digest', 'launch', 'button', 'refresh'], ['command', 'digest', 'launch'])
  if (typeof entry.digest !== 'string' || !/^[a-f0-9]{64}$/.test(entry.digest)) return invalid()
  const launch = record(entry.launch, ['launchType', 'arguments', 'launchContext', 'fallbackText'], ['launchType', 'arguments'])
  if (!launch.arguments || launch.launchContext === null || launch.fallbackText === null) return invalid()
  const request = snapshotUserRaycastCommandLaunch({ name: entry.command, type: launch.launchType, arguments: launch.arguments,
    ...(launch.launchContext === undefined ? {} : { context: launch.launchContext }), ...(launch.fallbackText === undefined ? {} : { fallbackText: launch.fallbackText }) })
  let button: UserRaycastMenuButton | undefined
  if (Object.hasOwn(entry, 'button')) {
    const props = record(entry.button, ['title', 'tooltip', 'icon'], ['title', 'tooltip', 'icon'])
    if (Object.values(props).some(value => typeof value !== 'string')) return invalid()
    button = userRaycastMenuButton({ type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props, children: [] }] }) ?? undefined
  }
  let refresh: UserRaycastMenuRefresh | undefined
  if (Object.hasOwn(entry, 'refresh')) {
    const props = record(entry.refresh, ['lastRun', 'failures', 'lastError'], ['lastRun', 'failures'])
    if (typeof props.lastRun !== 'number' || !Number.isSafeInteger(props.lastRun) || props.lastRun < 0 || props.lastRun > 8_640_000_000_000_000
      || typeof props.failures !== 'number' || !Number.isInteger(props.failures) || props.failures < 0 || props.failures > 16
      || Object.hasOwn(props, 'lastError') && (typeof props.lastError !== 'string' || !props.lastError || !props.lastError.isWellFormed() || Buffer.byteLength(props.lastError) > 512 || props.failures === 0)) return invalid()
    refresh = Object.freeze({ lastRun: props.lastRun, failures: props.failures, ...(props.lastError === undefined ? {} : { lastError: props.lastError as string }) })
  }
  return Object.freeze({ command: request.name, digest: entry.digest,
    launch: Object.freeze({ launchType: request.type, arguments: request.arguments!, ...(request.context === undefined ? {} : { launchContext: request.context }), ...(request.fallbackText === undefined ? {} : { fallbackText: request.fallbackText }) }),
    ...(button === undefined ? {} : { button }), ...(refresh === undefined ? {} : { refresh }) })
}

/** Host-owned derived command state; never SDK LocalStorage, Cache or an execution receipt. */
export function createUserRaycastMenuState(path: string, extensionId: string) {
  if (!isAbsolute(path) || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(extensionId)) return invalid()
  let root: ReturnType<typeof canonicalSupportRoot>
  try { root = canonicalSupportRoot(dirname(path)) } catch { throw new Error('Saved menu state is unavailable') }
  const check = () => {
    const current = canonicalSupportRoot(dirname(path))
    if (current.path !== root.path || !sameDirectory(current.identity, root.identity) || current.ancestors.length !== root.ancestors.length
      || root.ancestors.some((before, i) => before.path !== current.ancestors[i]!.path || !sameDirectory(before, current.ancestors[i]!))) throw new Error('Saved menu state ancestry changed')
  }
  const fileIdentity = () => {
    try { return lstatSync(path, { bigint: true }) } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error }
  }
  const sameFile = (before: ReturnType<typeof fileIdentity>, after: ReturnType<typeof fileIdentity>): boolean => before === undefined ? after === undefined
    : after !== undefined && before.isFile() && after.isFile() && before.dev === after.dev && before.ino === after.ino
      && before.size === after.size && before.mtimeNs === after.mtimeNs && before.ctimeNs === after.ctimeNs
  const load = (): { records: readonly UserRaycastSavedMenu[]; identity: ReturnType<typeof fileIdentity> } => {
    check()
    const identity = fileIdentity()
    if (!identity) return { records: Object.freeze([]), identity }
    const bytes = readTrustedRaycastFile(path, byteLimit)
    const data = record(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)), ['version', 'extensionId', 'records'], ['version', 'extensionId', 'records'])
    if (data.version !== 1 || data.extensionId !== extensionId || !Array.isArray(data.records) || data.records.length > recordLimit) return invalid()
    const records = data.records.map(snapshot), keys = new Set(records.map(entry => entry.digest + ':' + entry.command))
    if (keys.size !== records.length) return invalid()
    check(); if (!sameFile(identity, fileIdentity())) throw new Error('Saved menu state changed')
    return { records: Object.freeze(records), identity }
  }
  const update = (change: (records: readonly UserRaycastSavedMenu[]) => readonly UserRaycastSavedMenu[]): void => {
    const { records: previous, identity } = load(), records = change(previous).map(snapshot)
    if (records.length > recordLimit || new Set(records.map(entry => entry.digest + ':' + entry.command)).size !== records.length) return invalid()
    if (JSON.stringify(previous) === JSON.stringify(records)) return
    const data = JSON.stringify({ version: 1, extensionId, records })
    if (Buffer.byteLength(data) > byteLimit) return invalid()
    check()
    const temporary = `${path}.${randomUUID()}.tmp`
    try {
      const fd = openSync(temporary, 'wx', 0o600)
      try { writeFileSync(fd, data); fsyncSync(fd) } finally { closeSync(fd) }
      check()
      if (!sameFile(identity, fileIdentity())) throw new Error('Saved menu state changed before publication')
      renameSync(temporary, path)
    } finally { check(); rmSync(temporary, { force: true }) }
  }
  return {
    read: (): readonly UserRaycastSavedMenu[] => { try { return load().records } catch { throw new Error('Saved menu state is invalid or unavailable') } },
    update: (change: Parameters<typeof update>[0]): void => { try { update(change) } catch { throw new Error('Saved menu state could not be updated') } },
  }
}
