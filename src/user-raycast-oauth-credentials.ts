import { createHash, randomUUID } from 'node:crypto'
import { closeSync, constants, fchmodSync, fstatSync, fsyncSync, lstatSync, openSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import type { LauncherSecretCodec } from './launcher-persistence.ts'
import { readTrustedRaycastFile } from './trusted-raycast-artifact-admission.ts'
import { canonicalSupportRoot, sameDirectory } from './user-raycast-owned-directory.ts'
import { snapshotUserRaycastOAuthTokens, type UserRaycastOAuthTokenOptions, type UserRaycastOAuthTokenResponse, type UserRaycastOAuthTokenValues } from './user-raycast-oauth-tokens.ts'

export type UserRaycastOAuthCredentialIdentity = Readonly<{ installationId: string; extensionId: string; providerId: string }>
export type UserRaycastStoredOAuthTokens = Readonly<{ values: UserRaycastOAuthTokenValues; updatedAt: number }>
const unavailable = (): never => { throw new Error('OAuth credentials are unavailable') }
const text = (value: unknown, bytes: number): value is string => typeof value === 'string' && value.length > 0 && value.isWellFormed() && !/[\u0000-\u001f\u007f]/u.test(value) && Buffer.byteLength(value) <= bytes
export function snapshotUserRaycastOAuthCredentialIdentity(raw: UserRaycastOAuthCredentialIdentity): UserRaycastOAuthCredentialIdentity {
  try {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return unavailable()
    const fields = Object.getOwnPropertyDescriptors(raw)
    if (Reflect.ownKeys(fields).length !== 3 || Object.keys(fields).sort().join(',') !== 'extensionId,installationId,providerId'
      || Object.values(fields).some(field => !Object.hasOwn(field, 'value') || !field.enumerable)) return unavailable()
    const installationId: unknown = fields.installationId!.value, extensionId: unknown = fields.extensionId!.value, providerId: unknown = fields.providerId!.value
    if (typeof installationId !== 'string' || !(installationId === 'legacy' || /^[a-f0-9]{64}$/u.test(installationId))
      || typeof extensionId !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,63}$/u.test(extensionId) || !text(providerId, 128)) return unavailable()
    return Object.freeze({ installationId, extensionId, providerId })
  } catch { return unavailable() }
}
const publishing = new Set<string>()
const fileLimit = 256 * 1024, plaintextLimit = 96 * 1024, ciphertextLimit = 192 * 1024
const keys = (value: unknown, expected: string): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).sort().join(',') === expected
const timestamp = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && Math.abs(value) <= 8.64e15

/** Host-only encrypted token data. The caller supplies an approved identity and never accepts a renderer path. */
export function createUserRaycastOAuthCredentialStore(path: string, rawIdentity: UserRaycastOAuthCredentialIdentity, codec: LauncherSecretCodec, current: () => void, now: () => number = () => Date.now(), admitBytes?: (bytes: number, staging?: string) => void) {
  const identity = snapshotUserRaycastOAuthCredentialIdentity(rawIdentity)
  if (!isAbsolute(path) || resolve(path) !== path || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,191}$/u.test(basename(path)) || typeof current !== 'function' || typeof now !== 'function') return unavailable()
  let root: ReturnType<typeof canonicalSupportRoot>
  try { root = canonicalSupportRoot(dirname(path)) } catch { return unavailable() }
  const target = join(root.path, basename(path))
  const owner = createHash('sha256').update('tockteam-oauth-tokens-v1\0').update(JSON.stringify(identity)).digest('hex')
  const checkAncestry = (): void => {
    const next = canonicalSupportRoot(dirname(path)), stat = lstatSync(root.path)
    if (next.path !== root.path || !sameDirectory(next.identity, root.identity) || next.ancestors.length !== root.ancestors.length
      || root.ancestors.some((before, index) => before.path !== next.ancestors[index]!.path || !sameDirectory(before, next.ancestors[index]!))
      || (stat.mode & 0o077) !== 0 || typeof process.getuid === 'function' && stat.uid !== process.getuid()) return unavailable()
  }
  const check = (): void => { checkAncestry(); current(); checkAncestry() }
  const fileIdentity = (file = target) => {
    try {
      const stat = lstatSync(file, { bigint: true })
      if (!stat.isFile() || stat.nlink !== 1n || (stat.mode & 0o7777n) !== 0o600n || typeof process.getuid === 'function' && stat.uid !== BigInt(process.getuid())) return unavailable()
      return stat
    } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; return undefined }
  }
  type FileIdentity = ReturnType<typeof fileIdentity>
  const sameFile = (before: FileIdentity, after: FileIdentity): boolean => before === undefined ? after === undefined
    : after !== undefined && before.dev === after.dev && before.ino === after.ino && before.size === after.size && before.mode === after.mode && before.nlink === after.nlink && before.mtimeNs === after.mtimeNs && before.ctimeNs === after.ctimeNs
  const available = (): void => { if (codec.isAvailable?.() !== true) return unavailable(); check() }
  const read = (): { before: FileIdentity; tokens: UserRaycastStoredOAuthTokens | undefined } => {
    check(); const before = fileIdentity()
    if (!before) { check(); if (fileIdentity()) return unavailable(); return { before, tokens: undefined } }
    const raw: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(readTrustedRaycastFile(target, fileLimit)))
    if (!keys(raw, 'ciphertext,generation,owner,version') || raw.version !== 1 || raw.owner !== owner
      || typeof raw.generation !== 'string' || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/u.test(raw.generation) || !text(raw.ciphertext, ciphertextLimit)) return unavailable()
    available()
    const plaintext = codec.decrypt(raw.ciphertext)
    if (typeof plaintext !== 'string' || !plaintext.isWellFormed() || Buffer.byteLength(plaintext) > plaintextLimit) return unavailable()
    const payload: unknown = JSON.parse(plaintext)
    if (!keys(payload, 'identity,tokens,updatedAt,version') || payload.version !== 1 || !timestamp(payload.updatedAt)
      || JSON.stringify(snapshotUserRaycastOAuthCredentialIdentity(payload.identity as UserRaycastOAuthCredentialIdentity)) !== JSON.stringify(identity)
      || !payload.tokens || typeof payload.tokens !== 'object' || Array.isArray(payload.tokens)
      || Object.keys(payload.tokens).some(key => !['accessToken', 'refreshToken', 'idToken', 'expiresIn', 'scope'].includes(key))) return unavailable()
    const values = Object.freeze(snapshotUserRaycastOAuthTokens(payload.tokens))
    check(); if (!sameFile(before, fileIdentity())) return unavailable()
    return { before, tokens: Object.freeze({ values, updatedAt: payload.updatedAt }) }
  }
  const syncParent = (): void => {
    const fd = openSync(root.path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW)
    try { if (!sameDirectory(root.identity, fstatSync(fd))) return unavailable(); fsyncSync(fd) } finally { closeSync(fd) }
    check()
  }
  const safely = <T>(operation: () => T): T => { try { return operation() } catch { return unavailable() } }
  const mutate = (operation: () => void): void => safely(() => {
    check(); if (publishing.has(root.path)) return unavailable()
    publishing.add(root.path)
    try { operation() } finally { publishing.delete(root.path) }
  })
  return Object.freeze({
    get: (): UserRaycastStoredOAuthTokens | undefined => safely(() => read().tokens),
    set: (raw: UserRaycastOAuthTokenOptions | UserRaycastOAuthTokenResponse): void => mutate(() => {
      const values = snapshotUserRaycastOAuthTokens(raw), { before } = read()
      available(); const updatedAt = now()
      if (!timestamp(updatedAt)) return unavailable()
      const plaintext = JSON.stringify({ version: 1, identity, tokens: values, updatedAt })
      if (Buffer.byteLength(plaintext) > plaintextLimit) return unavailable()
      const ciphertext = codec.encrypt(plaintext)
      if (!text(ciphertext, ciphertextLimit)) return unavailable()
      const bytes = JSON.stringify({ version: 1, owner, generation: randomUUID(), ciphertext })
      const byteLength = Buffer.byteLength(bytes)
      if (byteLength > fileLimit) return unavailable()
      const admit = (staging?: string): void => {
        check(); admitBytes?.(byteLength, staging); check()
        if (!sameFile(before, fileIdentity())) return unavailable()
      }
      admit()
      let temporary: string | undefined = `${target}.${randomUUID()}.tmp`, owned: FileIdentity
      try {
        const fd = openSync(temporary, 'wx', 0o600)
        try { fchmodSync(fd, 0o600); writeFileSync(fd, bytes); fsyncSync(fd) }
        finally { try { owned = fstatSync(fd, { bigint: true }) } finally { closeSync(fd) } }
        check(); if (!sameFile(before, fileIdentity()) || !sameFile(owned, fileIdentity(temporary))) return unavailable()
        admit(temporary)
        if (!sameFile(owned, fileIdentity(temporary))) return unavailable()
        renameSync(temporary, target); temporary = undefined
        syncParent(); read()
      } finally {
        // Cleanup only our unchanged staging inode beneath the original ancestry.
        if (temporary && owned) {
          try { checkAncestry(); if (sameFile(owned, fileIdentity(temporary))) unlinkSync(temporary) } catch { /* Changed or unprovable data belongs to its current owner. */ }
        }
      }
    }),
    remove: (): void => mutate(() => {
      const { before } = read()
      if (!before) return
      check(); if (!sameFile(before, fileIdentity())) return unavailable()
      unlinkSync(target); syncParent()
      if (fileIdentity()) return unavailable()
    }),
  })
}
