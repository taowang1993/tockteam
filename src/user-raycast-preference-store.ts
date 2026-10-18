import { createHash, randomUUID } from 'node:crypto'
import { closeSync, fstatSync, fsyncSync, lstatSync, openSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join } from 'node:path'
import { readTrustedRaycastFile } from './trusted-raycast-artifact-admission.ts'
import { canonicalSupportRoot, sameDirectory } from './user-raycast-owned-directory.ts'
import { isUserRaycastPreferenceValue, type UserRaycastPreferenceValue } from './user-raycast-preferences.ts'

const invalid = (): never => { throw Error('Saved extension preferences are invalid or unavailable') }
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const snapshotValues = (value: unknown): Readonly<Record<string, UserRaycastPreferenceValue>> => {
  if (!record(value) || Object.keys(value).length > 256) return invalid()
  const entries = Object.entries(value)
  if (entries.some(([name, entry]) => !name || Buffer.byteLength(name) > 128 || !name.isWellFormed() || /[\u0000-\u001f\u007f]/u.test(name) || !isUserRaycastPreferenceValue(entry))) return invalid()
  return Object.freeze(Object.fromEntries(entries)) as Readonly<Record<string, UserRaycastPreferenceValue>>
}
export type UserRaycastSavedPreferences = Readonly<{ revision: string | null; values: Readonly<Record<string, UserRaycastPreferenceValue>> }>
// Host mutations are synchronous, owned by the single Desktop Host. No persistent lock can strand settings after a crash.
const publishing = new Set<string>()

/** Host-only storage, separate from SDK Cache/LocalStorage. Callers never supply this path over IPC. */
export function createUserRaycastPreferenceStore(path: string, extensionId: string, current: () => void) {
  if (!isAbsolute(path) || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(extensionId)) return invalid()
  const root = canonicalSupportRoot(dirname(path))
  const publicationKey = join(root.path, basename(path))
  const checkAncestry = (): void => {
    const next = canonicalSupportRoot(dirname(path))
    if (next.path !== root.path || !sameDirectory(next.identity, root.identity) || next.ancestors.length !== root.ancestors.length
      || root.ancestors.some((before, index) => before.path !== next.ancestors[index]!.path || !sameDirectory(before, next.ancestors[index]!))) throw Error('Preference storage ancestry changed')
  }
  const check = (): void => { checkAncestry(); current() }
  const identity = (target = path) => { try { const file = lstatSync(target, { bigint: true }); if (!file.isFile()) return invalid(); return file } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error } }
  const sameFile = (before: ReturnType<typeof identity>, after: ReturnType<typeof identity>): boolean => before === undefined ? after === undefined
    : after !== undefined && before.dev === after.dev && before.ino === after.ino && before.size === after.size && before.mtimeNs === after.mtimeNs && before.ctimeNs === after.ctimeNs
  const read = () => {
    check(); const before = identity()
    if (!before) { check(); if (identity()) throw Error('Preference storage changed'); return { before, values: Object.freeze({}) as Readonly<Record<string, UserRaycastPreferenceValue>>, revision: null } }
    let payload: unknown
    try { payload = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(readTrustedRaycastFile(path, 65536))) } catch { return invalid() }
    if (!record(payload) || Object.keys(payload).sort().join(',') !== 'extensionId,generation,values,version' || payload.version !== 1 || payload.extensionId !== extensionId
      || typeof payload.generation !== 'string' || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(payload.generation)) return invalid()
    const values = snapshotValues(payload.values)
    check(); if (!sameFile(before, identity())) throw Error('Preference storage changed')
    // The token contains no preference-value hash, including for passwords. Replacing the file invalidates old edits.
    const revision = createHash('sha256').update(JSON.stringify(root.ancestors)).update([before.dev, before.ino, before.size, before.mtimeNs, before.ctimeNs].join(':')).update(payload.generation).digest('hex')
    return { before, values, revision }
  }
  return Object.freeze({
    read: (): UserRaycastSavedPreferences => { const { values, revision } = read(); return Object.freeze({ values, revision }) },
    update: (revision: string | null, patch: Readonly<Record<string, UserRaycastPreferenceValue | null>>, validate: (values: Readonly<Record<string, UserRaycastPreferenceValue>>) => void): UserRaycastSavedPreferences => {
      if (revision !== null && (typeof revision !== 'string' || !/^[a-f0-9]{64}$/.test(revision))) return invalid()
      check()
      if (publishing.has(publicationKey)) throw Error('Extension preferences are busy')
      publishing.add(publicationKey)
      let temporary: string | undefined, temporaryIdentity: ReturnType<typeof identity>
      try {
        const { before, values, revision: actual } = read()
        if (actual !== revision) throw Error('Extension preferences changed. Reopen their settings.')
        const next = new Map(Object.entries(values))
        for (const [name, value] of Object.entries(patch)) { if (value === null) next.delete(name); else next.set(name, value) }
        const saved = snapshotValues(Object.fromEntries(next)); validate(saved)
        const bytes = JSON.stringify({ version: 1, extensionId, generation: randomUUID(), values: saved })
        if (Buffer.byteLength(bytes) > 65536) return invalid()
        check(); temporary = `${path}.${randomUUID()}.tmp`
        const output = openSync(temporary, 'wx', 0o600)
        try { writeFileSync(output, bytes); fsyncSync(output) }
        finally { try { temporaryIdentity = fstatSync(output, { bigint: true }) } finally { closeSync(output) } }
        check()
        if (!sameFile(before, identity()) || !sameFile(temporaryIdentity, identity(temporary))) throw Error('Preference storage changed before publication')
        renameSync(temporary, path)
        temporary = undefined
        const { revision: published, values: result } = read()
        return Object.freeze({ revision: published, values: result })
      } finally {
        publishing.delete(publicationKey)
        // A replaced path belongs to its new owner. Never remove it to make an operation succeed.
        checkAncestry()
        if (temporary && temporaryIdentity && sameFile(temporaryIdentity, identity(temporary))) unlinkSync(temporary)
      }
    },
  })
}
