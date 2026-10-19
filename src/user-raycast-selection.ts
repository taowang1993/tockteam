import { createUserRaycastReadChannel } from './user-raycast-read.ts'
import { isUserRaycastFilePath } from './user-raycast-files.ts'

export type UserRaycastSelectionRequest = Readonly<{ kind: 'text' | 'finder' }>
export type UserRaycastFinderItem = Readonly<{ path: string }>
export type UserRaycastSelectionResult = string | readonly UserRaycastFinderItem[]
export const MAX_USER_RAYCAST_SELECTION_BYTES = 65536
export const MAX_USER_RAYCAST_FINDER_ITEMS = 256

export function isUserRaycastSelectionRequest(value: unknown): value is UserRaycastSelectionRequest {
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value)) || Reflect.ownKeys(value).length !== 1) return false
  const kind = Object.getOwnPropertyDescriptor(value, 'kind')
  return kind?.enumerable === true && Object.hasOwn(kind, 'value') && (kind.value === 'text' || kind.value === 'finder')
}

/** Selection is exact, nonempty text; whitespace and newlines are meaningful, never a clipboard substitute. */
export function snapshotUserRaycastSelectedText(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.length || value.length > MAX_USER_RAYCAST_SELECTION_BYTES || !value.isWellFormed()) return
  return new TextEncoder().encode(JSON.stringify(value)).byteLength <= MAX_USER_RAYCAST_SELECTION_BYTES ? value : undefined
}

/** Files are private path-only records; snapshots preserve order and reject partial or guessed results. */
export function snapshotUserRaycastFinderItems(value: unknown): readonly UserRaycastFinderItem[] | undefined {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > MAX_USER_RAYCAST_FINDER_ITEMS || Reflect.ownKeys(value).length !== value.length + 1) return
  const result: UserRaycastFinderItem[] = [], seen = new Set<string>()
  for (let index = 0; index < value.length; index++) {
    const entry = Object.getOwnPropertyDescriptor(value, index)
    if (!entry?.enumerable || !Object.hasOwn(entry, 'value')) return
    const item: unknown = entry.value
    if (!item || typeof item !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(item)) || Reflect.ownKeys(item).length !== 1) return
    const property = Object.getOwnPropertyDescriptor(item, 'path')
    if (!property?.enumerable || !Object.hasOwn(property, 'value') || !isUserRaycastFilePath(property.value)) return
    const path = property.value
    if ((path !== '/' && path.slice(1).split('/').some(part => !part || part === '.' || part === '..')) || seen.has(path)) return
    seen.add(path); result.push(Object.freeze({ path }))
  }
  return new TextEncoder().encode(JSON.stringify(result)).byteLength <= MAX_USER_RAYCAST_SELECTION_BYTES ? Object.freeze(result) : undefined
}

export function snapshotUserRaycastSelectionResult(request: UserRaycastSelectionRequest, value: unknown): UserRaycastSelectionResult | undefined {
  return request.kind === 'finder' ? snapshotUserRaycastFinderItems(value) : snapshotUserRaycastSelectedText(value)
}

export function createUserRaycastSelectionLookup(owner: Readonly<{ extensionId: string; sessionId: string; revision: () => number }>, send: (frame: object) => void) {
  return createUserRaycastReadChannel(owner, send, {
    channel: 'selection', label: 'Selection', isRequest: isUserRaycastSelectionRequest,
    snapshot: snapshotUserRaycastSelectionResult,
  })
}
