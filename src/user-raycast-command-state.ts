import { randomUUID } from 'node:crypto'
import { closeSync, fsyncSync, lstatSync, openSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute } from 'node:path'
import { readTrustedRaycastFileSnapshot } from './trusted-raycast-artifact-admission.ts'
import { canonicalSupportRoot, sameDirectory, type SavedMenuDirectoryWalk } from './user-raycast-owned-directory.ts'

type CommandStateRecord = Readonly<{ command: string; digest: string }>
type CommandStateLabel = 'menu' | 'refresh'

function bindUserRaycastCommandState<T extends CommandStateRecord>(path: string, extensionId: string, snapshot: (value: unknown) => T, label: CommandStateLabel, walk?: SavedMenuDirectoryWalk) {
  const byteLimit = 1024 * 1024, recordLimit = 256, prefix = 'Saved ' + label + ' state'
  const invalid = (): never => { throw new Error(prefix + ' is invalid or exceeds its bound') }
  if (!isAbsolute(path) || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(extensionId)) return invalid()
  let root: ReturnType<typeof canonicalSupportRoot>
  try { root = canonicalSupportRoot(dirname(path), walk) } catch { throw new Error(prefix + ' is unavailable') }
  const check = () => {
    const current = canonicalSupportRoot(dirname(path), walk)
    if (current.path !== root.path || !sameDirectory(current.identity, root.identity) || current.ancestors.length !== root.ancestors.length
      || root.ancestors.some((before, i) => before.path !== current.ancestors[i]!.path || !sameDirectory(before, current.ancestors[i]!))) throw new Error(prefix + ' ancestry changed')
  }
  const fileIdentity = () => {
    try { return lstatSync(path, { bigint: true }) } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error }
  }
  const sameFile = (before: ReturnType<typeof fileIdentity>, after: ReturnType<typeof fileIdentity>): boolean => before === undefined ? after === undefined
    : after !== undefined && before.isFile() && after.isFile() && before.dev === after.dev && before.ino === after.ino
      && before.size === after.size && before.mtimeNs === after.mtimeNs && before.ctimeNs === after.ctimeNs
  const load = (recheckOpening = true): { records: readonly T[]; identity: ReturnType<typeof fileIdentity> } => {
    if (recheckOpening) check()
    const identity = fileIdentity()
    if (!identity) return { records: Object.freeze([]), identity }
    const { bytes } = readTrustedRaycastFileSnapshot(path, byteLimit, identity)
    const data: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
    if (!data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).sort().join(',') !== 'extensionId,records,version') return invalid()
    const envelope = data as { version: unknown; extensionId: unknown; records: unknown }
    if (envelope.version !== 1 || envelope.extensionId !== extensionId || !Array.isArray(envelope.records) || envelope.records.length > recordLimit) return invalid()
    const records = envelope.records.map(snapshot), keys = new Set(records.map(entry => entry.digest + ':' + entry.command))
    if (keys.size !== records.length) return invalid()
    check(); if (!sameFile(identity, fileIdentity())) throw new Error(prefix + ' changed')
    return { records: Object.freeze(records), identity }
  }
  const update = (change: (records: readonly T[]) => readonly T[], options?: { preserveOnCapacity: true }): void => {
    const { records: previous, identity } = load(), records = change(previous).map(snapshot)
    if (records.length > recordLimit || new Set(records.map(entry => entry.digest + ':' + entry.command)).size !== records.length) return invalid()
    if (JSON.stringify(previous) === JSON.stringify(records)) return
    const data = JSON.stringify({ version: 1, extensionId, records })
    if (Buffer.byteLength(data) > byteLimit) { if (options?.preserveOnCapacity) return; return invalid() }
    check()
    const temporary = path + '.' + randomUUID() + '.tmp'
    try {
      const fd = openSync(temporary, 'wx', 0o600)
      try { writeFileSync(fd, data); fsyncSync(fd) } finally { closeSync(fd) }
      check()
      if (!sameFile(identity, fileIdentity())) throw new Error(prefix + ' changed before publication')
      renameSync(temporary, path)
    } finally { check(); rmSync(temporary, { force: true }) }
  }
  return {
    read: (recheckOpening: boolean): readonly T[] => { try { return load(recheckOpening).records } catch { throw new Error(prefix + ' is invalid or unavailable') } },
    update: (change: Parameters<typeof update>[0], options?: Parameters<typeof update>[1]): void => { try { update(change, options) } catch { throw new Error(prefix + ' could not be updated') } },
  }
}

/** Shared Host-derived state envelope. Each caller supplies its finite record codec. */
export function createUserRaycastCommandState<T extends CommandStateRecord>(path: string, extensionId: string, snapshot: (value: unknown) => T, label: CommandStateLabel) {
  const state = bindUserRaycastCommandState(path, extensionId, snapshot, label)
  return { read: () => state.read(true), update: state.update }
}

/** A synchronous read uses its opening admission as the pre-read check. */
export function readUserRaycastCommandState<T extends CommandStateRecord>(path: string, extensionId: string, snapshot: (value: unknown) => T, label: CommandStateLabel, walk?: SavedMenuDirectoryWalk): readonly T[] {
  return bindUserRaycastCommandState(path, extensionId, snapshot, label, walk).read(false)
}
