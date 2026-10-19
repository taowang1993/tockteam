import { createUserRaycastReadChannel } from './user-raycast-read.ts'

export type UserRaycastSelectionRequest = Readonly<{ kind: 'text' }>
export const MAX_USER_RAYCAST_SELECTION_BYTES = 65536

export function isUserRaycastSelectionRequest(value: unknown): value is UserRaycastSelectionRequest {
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value)) || Reflect.ownKeys(value).length !== 1) return false
  const kind = Object.getOwnPropertyDescriptor(value, 'kind')
  return kind?.enumerable === true && Object.hasOwn(kind, 'value') && kind.value === 'text'
}

/** Selection is exact, nonempty text; whitespace and newlines are meaningful, never a clipboard substitute. */
export function snapshotUserRaycastSelectedText(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.length || value.length > MAX_USER_RAYCAST_SELECTION_BYTES || !value.isWellFormed()) return
  return new TextEncoder().encode(JSON.stringify(value)).byteLength <= MAX_USER_RAYCAST_SELECTION_BYTES ? value : undefined
}

export function createUserRaycastSelectionLookup(owner: Readonly<{ extensionId: string; sessionId: string; revision: () => number }>, send: (frame: object) => void) {
  return createUserRaycastReadChannel(owner, send, {
    channel: 'selection', label: 'Selected text', isRequest: isUserRaycastSelectionRequest,
    snapshot: (_request, value) => snapshotUserRaycastSelectedText(value),
  })
}
