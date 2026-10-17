import { fileURLToPath } from 'node:url'
import { isUserRaycastFilePath } from './user-raycast-contract.ts'
import { createUserRaycastReadChannel } from './user-raycast-read.ts'

export type UserRaycastClipboardRequest = Readonly<{ kind: 'content' | 'text' }>
export type UserRaycastClipboardContent = { text: string; html?: string; file?: string }
export const MAX_USER_RAYCAST_CLIPBOARD_BYTES = 65536

export function createUserRaycastClipboardLookup(owner: Readonly<{ extensionId: string; sessionId: string; revision: () => number }>, send: (frame: object) => void) {
  return createUserRaycastReadChannel(owner, send, { channel: 'clipboard', label: 'Clipboard read', isRequest: isUserRaycastClipboardRequest, snapshot: snapshotUserRaycastClipboard })
}

export function isUserRaycastClipboardRequest(value: unknown): value is UserRaycastClipboardRequest {
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value)) || Reflect.ownKeys(value).length !== 1) return false
  const kind = Object.getOwnPropertyDescriptor(value, 'kind')
  return kind?.enumerable === true && Object.hasOwn(kind, 'value') && (kind.value === 'content' || kind.value === 'text')
}
const bounded = (value: unknown): value is string => typeof value === 'string' && value.length <= MAX_USER_RAYCAST_CLIPBOARD_BYTES && value.isWellFormed()
const encodedSize = (value: unknown): number => new TextEncoder().encode(JSON.stringify(value)).byteLength

/** Clipboard data stays inert and private; never evaluate HTML or preserve provider aliases. */
export function snapshotUserRaycastClipboard(request: UserRaycastClipboardRequest, value: unknown): UserRaycastClipboardContent | string | null | undefined {
  if (request.kind === 'text') return value === null || bounded(value) && encodedSize(value) <= MAX_USER_RAYCAST_CLIPBOARD_BYTES ? value : undefined
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return
  const keys = Reflect.ownKeys(value)
  if (keys.length < 1 || keys.length > 3 || keys.some(key => typeof key !== 'string' || !['text', 'html', 'file'].includes(key))) return
  const result = {} as UserRaycastClipboardContent
  for (const key of keys as Array<keyof UserRaycastClipboardContent>) {
    const property = Object.getOwnPropertyDescriptor(value, key)
    if (!property?.enumerable || !Object.hasOwn(property, 'value') || !bounded(property.value) || key === 'file' && !isUserRaycastFilePath(property.value)) return
    result[key] = property.value
  }
  if (!Object.hasOwn(result, 'text') || encodedSize(result) > MAX_USER_RAYCAST_CLIPBOARD_BYTES) return
  return result
}

export function readUserRaycastClipboard(request: UserRaycastClipboardRequest, deps: Readonly<{
  isCurrent: () => boolean; signal: AbortSignal; formats: () => string[]; text: () => string; html: () => string; fileURL: () => string
}>): UserRaycastClipboardContent | string | null {
  if (!isUserRaycastClipboardRequest(request)) throw new Error('Invalid Clipboard read request')
  const current = (): void => { if (deps.signal.aborted || !deps.isCurrent()) throw new Error('Clipboard read is no longer current') }
  const read = <T>(operation: () => T): T => { current(); const value = operation(); current(); return value }
  const formats = read(deps.formats)
  if (!Array.isArray(formats) || Object.getPrototypeOf(formats) !== Array.prototype || formats.length > 128 || Reflect.ownKeys(formats).length !== formats.length + 1) throw new Error('Invalid Clipboard formats')
  const known = new Set<string>()
  for (let index = 0; index < formats.length; index++) {
    const entry = Object.getOwnPropertyDescriptor(formats, String(index))
    if (!entry?.enumerable || !Object.hasOwn(entry, 'value') || typeof entry.value !== 'string' || entry.value.length > 256 || !entry.value.isWellFormed()) throw new Error('Invalid Clipboard formats')
    known.add(entry.value)
  }
  current()
  const hasText = ['text/plain', 'public.utf8-plain-text', 'NSStringPboardType'].some(format => known.has(format))
  if (request.kind === 'text' && !hasText) return null
  const text = read(deps.text)
  if (typeof text !== 'string' || snapshotUserRaycastClipboard({ kind: 'text' }, text) === undefined) throw new Error('Clipboard read returned invalid or oversized results')
  if (request.kind === 'text') return text
  const result: UserRaycastClipboardContent = { text }
  if (['text/html', 'public.html', 'NSHTMLPboardType'].some(format => known.has(format))) result.html = read(deps.html)
  const fileURL = read(deps.fileURL)
  if (typeof fileURL !== 'string' || fileURL.length > 12306 || !fileURL.isWellFormed() || /[\u0000-\u0020\u007f]/.test(fileURL)) throw new Error('Invalid Clipboard file URL')
  if (fileURL) {
    let file: string
    try {
      const url = new URL(fileURL)
      if (url.protocol !== 'file:' || url.username || url.password || url.search || url.hash) throw new Error('Invalid file URL')
      file = fileURLToPath(url)
    } catch { throw new Error('Invalid Clipboard file URL') }
    result.file = file
  }
  const snapshot = snapshotUserRaycastClipboard(request, result)
  current()
  if (snapshot === undefined) throw new Error('Clipboard read returned invalid or oversized results')
  return snapshot
}

export function validateUserRaycastClipboardOptions(options: unknown): void {
  if (options === undefined) return
  if (!options || typeof options !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(options))) throw new Error('Invalid Clipboard read options')
  const keys = Reflect.ownKeys(options), offset = Object.getOwnPropertyDescriptor(options, 'offset')
  if (keys.length > 1 || keys.length === 1 && (!offset?.enumerable || !Object.hasOwn(offset, 'value'))
    || offset?.value !== undefined && (!Number.isInteger(offset.value) || offset.value < 0 || offset.value > 5)) throw new Error('Invalid Clipboard read options')
  // No clipboard-history owner is admitted by this latest-content reader.
  if (offset?.value) throw new Error('Clipboard history is unavailable in TockTeam')
}
