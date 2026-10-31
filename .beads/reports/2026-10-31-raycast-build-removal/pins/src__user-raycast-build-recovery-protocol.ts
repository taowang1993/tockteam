import { isAbsolute, resolve } from 'node:path'
import type { UserRaycastBuildDirectoryIdentity, UserRaycastBuildFileIdentity, UserRaycastBuildRecoveryAdmissionPin } from './user-raycast-build-workspaces.ts'
import { decodeUserRaycastBuildStorageFrame, USER_RAYCAST_BUILD_STORAGE_FRAME_BYTES } from './user-raycast-build-storage-protocol.ts'

export const USER_RAYCAST_BUILD_RECOVERY_FRAME_BYTES = USER_RAYCAST_BUILD_STORAGE_FRAME_BYTES
export type UserRaycastBuildRecoveryRequest = Readonly<{ version: 1; nonce: string; registryRoot: string; temporaryRoot: string
  actorId: string; pin: UserRaycastBuildRecoveryAdmissionPin; milliseconds: number }>
export type UserRaycastBuildRecoveryResponse = Readonly<{ version: 1; nonce: string; id: string; actorId: string; pid: number; state: 'admitted' }>
export type UserRaycastBuildRemovalLimits = Readonly<{ depth: number; entries: number; directories: number; bytes: number; pathBytes: number }>
export const USER_RAYCAST_BUILD_REMOVAL_LIMITS: UserRaycastBuildRemovalLimits = Object.freeze({ depth: 64, entries: 100_000, directories: 10_000, bytes: 1_099_511_627_776, pathBytes: 4_096 })
export type UserRaycastBuildRemovalRequest = Readonly<Omit<UserRaycastBuildRecoveryRequest, 'version'> & { version: 2; operation: 'remove'; limits: UserRaycastBuildRemovalLimits }>
export type UserRaycastBuildRemovalResponse = Readonly<{ version: 2; nonce: string; id: string; actorId: string; pid: number }
  & ({ state: 'removed' } | { state: 'preserved'; reason: 'limited' })>
const invalid = () => Error('Invalid build recovery worker message')
const id = (value: unknown): value is string => typeof value === 'string' && value.length === 32 && /^[a-f0-9]{32}$/u.test(value)
const digest = (value: unknown): value is string => typeof value === 'string' && value.length === 64 && /^[a-f0-9]{64}$/u.test(value)
const integer = (value: unknown, max: number): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= max
function record(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype || Reflect.ownKeys(value).length !== keys.length) throw invalid()
  return Object.fromEntries(keys.map(key => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) throw invalid()
    return [key, descriptor.value]
  }))
}
const directoryKeys = ['dev', 'ino', 'birth', 'uid', 'mode'] as const
const fileKeys = [...directoryKeys, 'nlink', 'size', 'modified', 'changed'] as const
function identity(value: unknown, file: false): UserRaycastBuildDirectoryIdentity
function identity(value: unknown, file: true): UserRaycastBuildFileIdentity
function identity(value: unknown, file: boolean): UserRaycastBuildDirectoryIdentity | UserRaycastBuildFileIdentity {
  const row = record(value, file ? fileKeys : directoryKeys)
  if (Object.values(row).some(item => typeof item !== 'string' || !/^\d{1,30}$/u.test(item))) throw invalid()
  return Object.freeze(row) as UserRaycastBuildDirectoryIdentity | UserRaycastBuildFileIdentity
}
function pin(value: unknown): UserRaycastBuildRecoveryAdmissionPin {
  const row = record(value, ['id', 'nonce', 'base', 'activityDigest', 'evidenceDigest', 'claim', 'actorDirectory', 'files'])
  const base = record(row.base, ['id', 'namespaceDigest', 'recordDigest', 'root'])
  if (!id(row.id) || !id(row.nonce) || base.id !== row.id || !digest(base.namespaceDigest) || !digest(base.recordDigest)
    || !digest(row.activityDigest) || !digest(row.evidenceDigest)) throw invalid()
  if (!Array.isArray(row.files) || Object.getPrototypeOf(row.files) !== Array.prototype) throw invalid()
  const files = row.files, count: unknown = Object.getOwnPropertyDescriptor(files, 'length')?.value
  if (typeof count !== 'number' || !Number.isInteger(count) || count < 0 || count > 4 || Reflect.ownKeys(files).length !== count + 1) throw invalid()
  const selected = Array.from({ length: count }, (_, index) => {
    const descriptor = Object.getOwnPropertyDescriptor(files, String(index))
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) throw invalid()
    const entry = record(descriptor.value, ['name', 'file'])
    if (typeof entry.name !== 'string' || !/^(?:intent|started|stopped|not-started)\.json$/u.test(entry.name)) throw invalid()
    return Object.freeze({ name: entry.name, file: identity(entry.file, true) })
  })
  if (Object.getOwnPropertyDescriptor(files, 'length')?.value !== count || selected.some((entry, index) => index > 0 && selected[index - 1]!.name >= entry.name)) throw invalid()
  return Object.freeze({ id: row.id, nonce: row.nonce,
    base: Object.freeze({ id: base.id as string, namespaceDigest: base.namespaceDigest, recordDigest: base.recordDigest, root: identity(base.root, false) }),
    activityDigest: row.activityDigest, evidenceDigest: row.evidenceDigest, claim: identity(row.claim, true), actorDirectory: identity(row.actorDirectory, false), files: Object.freeze(selected) })
}
export function snapshotUserRaycastBuildRecoveryRequest(value: unknown): UserRaycastBuildRecoveryRequest {
  const row = record(value, ['version', 'nonce', 'registryRoot', 'temporaryRoot', 'actorId', 'pin', 'milliseconds'])
  if (row.version !== 1 || !id(row.nonce) || !id(row.actorId) || !integer(row.milliseconds, 30_000)) throw invalid()
  for (const path of [row.registryRoot, row.temporaryRoot]) if (typeof path !== 'string' || path.length > 4_096 || path.includes('\0') || !isAbsolute(path) || resolve(path) !== path) throw invalid()
  return Object.freeze({ version: 1, nonce: row.nonce, registryRoot: row.registryRoot as string, temporaryRoot: row.temporaryRoot as string,
    actorId: row.actorId, pin: pin(row.pin), milliseconds: row.milliseconds })
}
export function snapshotUserRaycastBuildRecoveryResponse(value: unknown, request: UserRaycastBuildRecoveryRequest, pid: number): UserRaycastBuildRecoveryResponse {
  const row = record(value, ['version', 'nonce', 'id', 'actorId', 'pid', 'state'])
  if (!integer(pid, 2_147_483_647) || row.version !== 1 || row.nonce !== request.nonce || row.id !== request.pin.id || row.actorId !== request.actorId
    || row.pid !== pid || row.state !== 'admitted') throw invalid()
  return Object.freeze({ version: 1, nonce: row.nonce as string, id: row.id as string, actorId: row.actorId as string, pid, state: 'admitted' })
}
export function snapshotUserRaycastBuildRemovalLimits(value: unknown = USER_RAYCAST_BUILD_REMOVAL_LIMITS): UserRaycastBuildRemovalLimits {
  const row = record(value, ['depth', 'entries', 'directories', 'bytes', 'pathBytes'])
  if (!integer(row.depth, 64) || !integer(row.entries, 100_000) || !integer(row.directories, 10_000)
    || !integer(row.bytes, 1_099_511_627_776) || !integer(row.pathBytes, 4_096)) throw invalid()
  return Object.freeze({ depth: row.depth, entries: row.entries, directories: row.directories, bytes: row.bytes, pathBytes: row.pathBytes })
}
export function snapshotUserRaycastBuildRemovalRequest(value: unknown): UserRaycastBuildRemovalRequest {
  const row = record(value, ['version', 'nonce', 'registryRoot', 'temporaryRoot', 'actorId', 'pin', 'milliseconds', 'operation', 'limits'])
  if (row.version !== 2 || row.operation !== 'remove') throw invalid()
  const base = snapshotUserRaycastBuildRecoveryRequest({ version: 1, nonce: row.nonce, registryRoot: row.registryRoot, temporaryRoot: row.temporaryRoot,
    actorId: row.actorId, pin: row.pin, milliseconds: row.milliseconds })
  return Object.freeze({ ...base, version: 2, operation: 'remove', limits: snapshotUserRaycastBuildRemovalLimits(row.limits) })
}
export function snapshotUserRaycastBuildRemovalResponse(value: unknown, request: UserRaycastBuildRemovalRequest, pid: number): UserRaycastBuildRemovalResponse {
  const state = Object.getOwnPropertyDescriptor(value ?? {}, 'state')?.value as unknown
  const row = record(value, ['version', 'nonce', 'id', 'actorId', 'pid', 'state', ...(state === 'preserved' ? ['reason'] : [])])
  if (!integer(pid, 2_147_483_647) || row.version !== 2 || row.nonce !== request.nonce || row.id !== request.pin.id || row.actorId !== request.actorId
    || row.pid !== pid || row.state !== 'removed' && (row.state !== 'preserved' || row.reason !== 'limited')) throw invalid()
  const base = { version: 2 as const, nonce: row.nonce as string, id: row.id as string, actorId: row.actorId as string, pid }
  return row.state === 'preserved' ? Object.freeze({ ...base, state: 'preserved', reason: 'limited' }) : Object.freeze({ ...base, state: 'removed' })
}
export function encodeUserRaycastBuildRecoveryFrame(value: unknown): Buffer {
  const bytes = Buffer.from(JSON.stringify(value))
  if (bytes.length > USER_RAYCAST_BUILD_RECOVERY_FRAME_BYTES - 4) throw invalid()
  const frame = Buffer.alloc(bytes.length + 4); frame.writeUInt32BE(bytes.length); bytes.copy(frame, 4)
  return frame
}
export const decodeUserRaycastBuildRecoveryFrame = decodeUserRaycastBuildStorageFrame
