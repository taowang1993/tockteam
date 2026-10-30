import { isAbsolute, resolve } from 'node:path'
import type { UserRaycastBuildInspectionPin } from './user-raycast-build-workspaces.ts'

export const USER_RAYCAST_BUILD_STORAGE_FRAME_BYTES = 65_536
export type UserRaycastBuildStorageLimits = Readonly<{ depth: number; entries: number; bytes: number; milliseconds: number }>
export const USER_RAYCAST_BUILD_STORAGE_LIMITS: UserRaycastBuildStorageLimits = Object.freeze({ depth: 64, entries: 100_000, bytes: 1_099_511_627_776, milliseconds: 15_000 })
export type UserRaycastBuildStorageRequest = Readonly<{ version: 1; nonce: string; registryRoot: string; temporaryRoot: string
  targets: readonly UserRaycastBuildInspectionPin[]; limits: UserRaycastBuildStorageLimits }>
export type UserRaycastBuildStorageMeasurement = Readonly<{ id: string; state: 'unavailable' | 'limited' }>
  | Readonly<{ id: string; state: 'measured'; bytes: number; files: number; directories: number }>
export type UserRaycastBuildStorageResponse = Readonly<{ version: 1; nonce: string; results: readonly UserRaycastBuildStorageMeasurement[] }>
const ID = /^[a-f0-9]{32}$/u, DIGEST = /^[a-f0-9]{64}$/u
const invalid = () => Error('Invalid build storage measurement')
function record(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype
    || Reflect.ownKeys(value).length !== keys.length) throw invalid()
  const copy: Record<string, unknown> = {}
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) throw invalid()
    copy[key] = descriptor.value
  }
  return copy
}
const integer = (value: unknown, min: number, max: number): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max
const id = (value: unknown): value is string => typeof value === 'string' && value.length === 32 && ID.test(value)
function array(value: unknown): unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) throw invalid()
  const count: unknown = Object.getOwnPropertyDescriptor(value, 'length')?.value
  if (!integer(count, 1, 32) || Reflect.ownKeys(value).length !== count + 1) throw invalid()
  const copy = Array.from({ length: count }, (_, index): unknown => {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index))
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) throw invalid()
    return descriptor.value
  })
  if (Object.getOwnPropertyDescriptor(value, 'length')?.value !== count) throw invalid()
  return copy
}
export function snapshotUserRaycastBuildStorageLimits(value: unknown = USER_RAYCAST_BUILD_STORAGE_LIMITS): UserRaycastBuildStorageLimits {
  const row = record(value, ['depth', 'entries', 'bytes', 'milliseconds'])
  if (!integer(row.depth, 1, 64) || !integer(row.entries, 1, 100_000) || !integer(row.bytes, 1, 1_099_511_627_776)
    || !integer(row.milliseconds, 1, 30_000)) throw invalid()
  return Object.freeze({ depth: row.depth, entries: row.entries, bytes: row.bytes, milliseconds: row.milliseconds })
}
export function snapshotUserRaycastBuildStorageRequest(value: unknown): UserRaycastBuildStorageRequest {
  const row = record(value, ['version', 'nonce', 'registryRoot', 'temporaryRoot', 'targets', 'limits'])
  if (row.version !== 1 || !id(row.nonce)) throw invalid()
  for (const path of [row.registryRoot, row.temporaryRoot]) if (typeof path !== 'string' || path.length > 4_096 || path.includes('\0') || !isAbsolute(path) || resolve(path) !== path) throw invalid()
  const targets = array(row.targets).map(value => {
    const pin = record(value, ['id', 'namespaceDigest', 'recordDigest', 'root']), root = record(pin.root, ['dev', 'ino', 'birth', 'uid', 'mode'])
    if (!id(pin.id) || ![pin.namespaceDigest, pin.recordDigest].every(value => typeof value === 'string' && value.length === 64 && DIGEST.test(value))
      || Object.values(root).some(value => typeof value !== 'string' || !/^\d{1,30}$/u.test(value))) throw invalid()
    return Object.freeze({ id: pin.id, namespaceDigest: pin.namespaceDigest as string, recordDigest: pin.recordDigest as string,
      root: Object.freeze({ dev: root.dev as string, ino: root.ino as string, birth: root.birth as string, uid: root.uid as string, mode: root.mode as string }) })
  })
  if (new Set(targets.map(target => target.id)).size !== targets.length) throw invalid()
  return Object.freeze({ version: 1, nonce: row.nonce, registryRoot: row.registryRoot as string, temporaryRoot: row.temporaryRoot as string,
    targets: Object.freeze(targets), limits: snapshotUserRaycastBuildStorageLimits(row.limits) })
}
export function snapshotUserRaycastBuildStorageResponse(value: unknown, request: UserRaycastBuildStorageRequest): UserRaycastBuildStorageResponse {
  const row = record(value, ['version', 'nonce', 'results'])
  if (row.version !== 1 || row.nonce !== request.nonce) throw invalid()
  const rows = array(row.results)
  if (rows.length !== request.targets.length) throw invalid()
  const results = rows.map((value, index): UserRaycastBuildStorageMeasurement => {
    const state = Object.getOwnPropertyDescriptor(value ?? {}, 'state')?.value as unknown
    const result = record(value, state === 'measured' ? ['id', 'state', 'bytes', 'files', 'directories'] : ['id', 'state'])
    if (result.id !== request.targets[index]!.id) throw invalid()
    if (result.state === 'unavailable' || result.state === 'limited') return Object.freeze({ id: result.id as string, state: result.state })
    if (result.state !== 'measured' || !integer(result.bytes, 0, request.limits.bytes) || !integer(result.files, 0, request.limits.entries)
      || !integer(result.directories, 1, request.limits.entries) || result.files + result.directories > request.limits.entries) throw invalid()
    return Object.freeze({ id: result.id as string, state: 'measured', bytes: result.bytes, files: result.files, directories: result.directories })
  })
  let bytes = 0, entries = 0
  for (const result of results) if (result.state === 'measured') { bytes += result.bytes; entries += result.files + result.directories }
  if (bytes > request.limits.bytes || entries > request.limits.entries) throw invalid()
  return Object.freeze({ version: 1, nonce: row.nonce as string, results: Object.freeze(results) })
}
export function encodeUserRaycastBuildStorageFrame(value: UserRaycastBuildStorageRequest | UserRaycastBuildStorageResponse): Buffer {
  const json = Buffer.from(JSON.stringify(value))
  if (json.length > USER_RAYCAST_BUILD_STORAGE_FRAME_BYTES - 4) throw invalid()
  const frame = Buffer.alloc(json.length + 4)
  frame.writeUInt32BE(json.length); json.copy(frame, 4)
  return frame
}
export function decodeUserRaycastBuildStorageFrame(frame: Buffer): unknown {
  if (frame.length < 4 || frame.length > USER_RAYCAST_BUILD_STORAGE_FRAME_BYTES || frame.readUInt32BE() !== frame.length - 4) throw invalid()
  const json = frame.subarray(4), value: unknown = JSON.parse(json.toString('utf8'))
  if (!Buffer.from(JSON.stringify(value)).equals(json)) throw invalid()
  return value
}
