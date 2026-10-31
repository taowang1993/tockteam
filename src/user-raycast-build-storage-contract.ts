import type { UserRaycastBuildStoragePage, UserRaycastBuildStorageRemoval } from './user-raycast-build-storage-controller.ts'
import type { UserRaycastBuildStorageMeasurement } from './user-raycast-build-storage-protocol.ts'

export const USER_RAYCAST_BUILD_STORAGE_IPC = Object.freeze({
  list: 'user-raycast:build-storage-list',
  measure: 'user-raycast:build-storage-measure',
  remove: 'user-raycast:build-storage-remove',
})

export type UserRaycastBuildStorageListRequest = Readonly<{ after?: string }>
export type UserRaycastBuildStorageMeasureRequest = Readonly<{ ids: readonly string[] }>
export type UserRaycastBuildStorageRemovalRequest = Readonly<{ id: string }>

const ID = /^[a-f0-9]{32}$/u
const COMMAND = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/u
const MAX_ENTRIES = 100_000
const MAX_BYTES = 1_099_511_627_776

function exactRecord(value: unknown, required: readonly string[], optional: readonly string[] = []): Record<string, unknown> | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) return
  const keys = Reflect.ownKeys(value)
  if (keys.length < required.length || keys.length > required.length + optional.length
    || keys.some(key => typeof key !== 'string' || !required.includes(key) && !optional.includes(key))
    || required.some(key => !keys.includes(key))) return
  const copy: Record<string, unknown> = Object.create(null) as Record<string, unknown>
  for (const key of [...required, ...optional.filter(key => keys.includes(key))]) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return
    copy[key] = descriptor.value
  }
  return copy
}

function denseArray(value: unknown, maximum: number): unknown[] | undefined {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return
  const lengthDescriptor = Object.getOwnPropertyDescriptor(value, 'length')
  const length: unknown = lengthDescriptor?.value
  if (!Number.isSafeInteger(length) || (length as number) < 0 || (length as number) > maximum) return
  const keys = Reflect.ownKeys(value)
  if (keys.length !== (length as number) + 1 || !keys.includes('length')) return
  const copy: unknown[] = []
  for (let index = 0; index < (length as number); index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index))
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return
    copy.push(descriptor.value)
  }
  if (Object.getOwnPropertyDescriptor(value, 'length')?.value !== length) return
  return copy
}

const validId = (value: unknown): value is string => typeof value === 'string' && ID.test(value)
const integer = (value: unknown, minimum: number, maximum: number): value is number => typeof value === 'number'
  && Number.isSafeInteger(value) && value >= minimum && value <= maximum

export function snapshotUserRaycastBuildStorageListRequest(value: unknown): UserRaycastBuildStorageListRequest | undefined {
  try {
    const row = exactRecord(value, [], ['after'])
    if (!row || Object.hasOwn(row, 'after') && !validId(row.after)) return
    return Object.freeze(Object.hasOwn(row, 'after') ? { after: row.after as string } : {})
  } catch { return }
}

export function snapshotUserRaycastBuildStorageMeasureRequest(value: unknown): UserRaycastBuildStorageMeasureRequest | undefined {
  try {
    const row = exactRecord(value, ['ids'])
    if (!row) return
    const ids = denseArray(row.ids, 32)
    if (!ids || ids.length < 1 || !ids.every(validId) || new Set(ids).size !== ids.length) return
    return Object.freeze({ ids: Object.freeze(ids.slice() as string[]) })
  } catch { return }
}

export function snapshotUserRaycastBuildStorageRemovalRequest(value: unknown): UserRaycastBuildStorageRemovalRequest | undefined {
  try {
    const row = exactRecord(value, ['id'])
    if (!row || !validId(row.id)) return
    return Object.freeze({ id: row.id })
  } catch { return }
}

export function snapshotUserRaycastBuildStoragePage(value: unknown, requestValue: unknown): UserRaycastBuildStoragePage | undefined {
  try {
    const request = snapshotUserRaycastBuildStorageListRequest(requestValue)
    const row = exactRecord(value, ['state', 'entries', 'unknownEntries', 'truncated'], ['next'])
    if (!request || !row || !['available', 'missing', 'unavailable'].includes(row.state as string)
      || !integer(row.unknownEntries, 0, 2048) || typeof row.truncated !== 'boolean') return
    const entriesRaw = denseArray(row.entries, 32)
    if (!entriesRaw) return
    if (row.state !== 'available') {
      if (entriesRaw.length !== 0 || row.unknownEntries !== 0 || row.truncated || Object.hasOwn(row, 'next')) return
      return Object.freeze({ state: row.state as UserRaycastBuildStoragePage['state'], entries: Object.freeze([]), unknownEntries: 0, truncated: false })
    }
    const entries: UserRaycastBuildStoragePage['entries'][number][] = []
    let previous = Object.hasOwn(request, 'after') ? request.after : undefined
    for (const raw of entriesRaw) {
      const shape = exactRecord(raw, ['id', 'state'], ['title', 'command', 'createdAt', 'activity'])
      if (!shape || !validId(shape.id) || previous !== undefined && shape.id <= previous) return
      if (shape.state === 'unknown') {
        if (Reflect.ownKeys(shape).length !== 2) return
        entries.push(Object.freeze({ id: shape.id, state: 'unknown' }))
      } else if (shape.state === 'known') {
        const known = exactRecord(raw, ['id', 'state', 'title', 'command', 'createdAt', 'activity'])
        if (!known || !validId(known.id)
          || typeof known.title !== 'string' || known.title.trim().length === 0 || known.title.length > 256
          || typeof known.command !== 'string' || !COMMAND.test(known.command) || !integer(known.createdAt, 0, Number.MAX_SAFE_INTEGER)
          || !['active', 'released', 'unknown'].includes(known.activity as string)) return
        entries.push(Object.freeze({ id: known.id, state: 'known', title: known.title, command: known.command, createdAt: known.createdAt,
          activity: known.activity as 'active' | 'released' | 'unknown' }))
      } else return
      previous = shape.id
    }
    if (Object.hasOwn(row, 'next') && (entries.length !== 32 || !validId(row.next) || row.next !== entries[entries.length - 1]?.id)) return
    return Object.freeze({ state: 'available', entries: Object.freeze(entries), unknownEntries: row.unknownEntries, truncated: row.truncated,
      ...(Object.hasOwn(row, 'next') ? { next: row.next as string } : {}) })
  } catch { return }
}

export function snapshotUserRaycastBuildStorageMeasurements(value: unknown, requestValue: unknown): readonly UserRaycastBuildStorageMeasurement[] | undefined {
  try {
    const request = snapshotUserRaycastBuildStorageMeasureRequest(requestValue)
    if (!request) return
    const rows = denseArray(value, 32)
    if (!rows || rows.length !== request.ids.length) return
    const results: UserRaycastBuildStorageMeasurement[] = []
    for (let index = 0; index < rows.length; index++) {
      const raw = rows[index]
      const identity = exactRecord(raw, ['id', 'state'], ['bytes', 'files', 'directories'])
      if (!identity || identity.id !== request.ids[index]) return
      if (identity.state === 'unavailable' || identity.state === 'limited') {
        if (Reflect.ownKeys(identity).length !== 2) return
        results.push(Object.freeze({ id: identity.id as string, state: identity.state }))
      } else if (identity.state === 'measured') {
        const measured = exactRecord(raw, ['id', 'state', 'bytes', 'files', 'directories'])
        if (!measured || !integer(measured.bytes, 0, MAX_BYTES) || !integer(measured.files, 0, MAX_ENTRIES)
          || !integer(measured.directories, 1, MAX_ENTRIES) || measured.files + measured.directories > MAX_ENTRIES) return
        results.push(Object.freeze({ id: measured.id as string, state: 'measured', bytes: measured.bytes, files: measured.files, directories: measured.directories }))
      } else return
    }
    return Object.freeze(results)
  } catch { return }
}

export function snapshotUserRaycastBuildStorageRemoval(value: unknown, requestValue: unknown): UserRaycastBuildStorageRemoval | undefined {
  try {
    const request = snapshotUserRaycastBuildStorageRemovalRequest(requestValue)
    const identity = exactRecord(value, ['id', 'state'], ['reason'])
    if (!request || !identity || identity.id !== request.id) return
    if (identity.state === 'removed' && Reflect.ownKeys(identity).length === 2) return Object.freeze({ id: request.id, state: 'removed' })
    if (identity.state === 'preserved' && identity.reason === 'limited' && Reflect.ownKeys(identity).length === 3) {
      return Object.freeze({ id: request.id, state: 'preserved', reason: 'limited' })
    }
    return
  } catch { return }
}
