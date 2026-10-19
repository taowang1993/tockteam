import { prepareUserRaycastLaunch, type UserRaycastLaunchProps } from './user-raycast-launch.ts'
import { createUserRaycastCommandState } from './user-raycast-command-state.ts'

/** Host-owned state; it is never an SDK cache value or renderer execution authority. */
export type UserRaycastNoViewRefresh = Readonly<{
  command: string
  digest: string
  enabled: boolean
  defaultChoice?: true
  revision: string
  launch?: UserRaycastLaunchProps
  lastRun?: number
  failures: number
  lastError?: string
}>

/** Private captured inputs for a one-shot request; an absent revision means no saved record. */
export type UserRaycastNoViewRefreshTarget = Readonly<{
  command: string; digest: string; interval: number; launch: UserRaycastLaunchProps; revision?: string
}>

const invalid = (): never => { throw new Error('Saved refresh state is invalid or exceeds its bound') }
function record(value: unknown, allowed?: readonly string[], required: readonly string[] = []): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return invalid()
  const keys = Reflect.ownKeys(value)
  if (keys.length > (allowed?.length ?? 512) || required.some(key => !Object.hasOwn(value, key))) return invalid()
  return Object.fromEntries(keys.map(key => {
    const property = Object.getOwnPropertyDescriptor(value, key)!
    if (typeof key !== 'string' || allowed && !allowed.includes(key) || !property.enumerable || !Object.hasOwn(property, 'value')) return invalid()
    return [key, property.value]
  }))
}

function snapshot(value: unknown): UserRaycastNoViewRefresh {
  const entry = record(value, ['command', 'digest', 'enabled', 'defaultChoice', 'revision', 'launch', 'lastRun', 'failures', 'lastError'], ['command', 'digest', 'enabled', 'revision', 'failures'])
  if (typeof entry.command !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(entry.command)
    || typeof entry.digest !== 'string' || !/^[a-f0-9]{64}$/.test(entry.digest) || typeof entry.enabled !== 'boolean'
    || typeof entry.revision !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(entry.revision)
    || typeof entry.failures !== 'number' || !Number.isInteger(entry.failures) || entry.failures < 0 || entry.failures > 16
    || Object.hasOwn(entry, 'lastRun') && (typeof entry.lastRun !== 'number' || !Number.isSafeInteger(entry.lastRun) || entry.lastRun < 0 || entry.lastRun > 8_640_000_000_000_000)
    || entry.lastRun === undefined && entry.failures !== 0
    || Object.hasOwn(entry, 'lastError') && (typeof entry.lastError !== 'string' || !entry.lastError || !entry.lastError.isWellFormed() || Buffer.byteLength(entry.lastError) > 512 || entry.failures === 0)) return invalid()
  let launch: UserRaycastLaunchProps | undefined
  if (Object.hasOwn(entry, 'launch')) {
    const input = record(entry.launch, ['launchType', 'arguments', 'launchContext', 'fallbackText'], ['launchType', 'arguments'])
    if (input.launchType !== 'userInitiated') return invalid()
    const args = record(input.arguments)
    // Structural validation reuses private launch bounds; the Install later authenticates
    // these values against the exact current manifest's real argument declarations.
    launch = prepareUserRaycastLaunch({ mode: 'no-view', arguments: Object.keys(args).map(name => ({ name, type: 'text' })) }, input)
  }
  if (entry.enabled && !launch || Object.hasOwn(entry, 'defaultChoice') && (entry.defaultChoice !== true || entry.enabled || !launch || entry.lastRun === undefined)) return invalid()
  return Object.freeze({ command: entry.command, digest: entry.digest, enabled: entry.enabled, revision: entry.revision,
    failures: entry.failures, ...(launch ? { launch } : {}), ...(entry.lastRun === undefined ? {} : { lastRun: entry.lastRun as number }),
    ...(entry.lastError === undefined ? {} : { lastError: entry.lastError as string }), ...(entry.defaultChoice === true ? { defaultChoice: true } : {}) })
}

/** Derived Host choices/history share menu state's guarded writer, never its record file. */
export const createUserRaycastNoViewRefreshState = (path: string, extensionId: string) => createUserRaycastCommandState(path, extensionId, snapshot, 'refresh')
