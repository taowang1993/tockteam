import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isUserRaycastFilePath } from './user-raycast-files.ts'

export type UserRaycastClipboardWrite = Readonly<{ kind: 'clear' }> | Readonly<{
  kind: 'copy'; content: Readonly<{ text?: string; html?: string; file?: string }>; concealed: boolean
}>
export const MAX_USER_RAYCAST_CLIPBOARD_WRITE_BYTES = 131072

function data(value: unknown, allowed: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) throw Error('Invalid Clipboard copy data')
  const result: Record<string, unknown> = {}
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (typeof key !== 'string' || !allowed.includes(key) || !descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) throw Error('Invalid Clipboard copy data')
    result[key] = descriptor.value
  }
  return result
}
const text = (value: unknown): value is string => typeof value === 'string' && value.length <= MAX_USER_RAYCAST_CLIPBOARD_WRITE_BYTES && value.isWellFormed()
function content(value: unknown): { text?: string; html?: string; file?: string } {
  const result = data(value, ['text', 'html', 'file']), keys = Object.keys(result)
  if (!keys.length || keys.some(key => !text(result[key])) || Object.hasOwn(result, 'file') && keys.length !== 1
    || Object.hasOwn(result, 'file') && (!isUserRaycastFilePath(result.file) || resolve(result.file) !== result.file)) throw Error('Invalid Clipboard copy content')
  return result as { text?: string; html?: string; file?: string }
}

/** Canonical private wire data; no SDK object, Buffer, URL, accessor or provider alias survives. */
export function snapshotUserRaycastClipboardWrite(value: unknown): UserRaycastClipboardWrite | undefined {
  try {
    const record = data(value, ['kind', 'content', 'concealed'])
    if (record.kind === 'clear' && Object.keys(record).length === 1) return Object.freeze({ kind: 'clear' })
    if (record.kind !== 'copy' || Object.keys(record).length !== 3 || typeof record.concealed !== 'boolean') return
    const result = { kind: 'copy' as const, content: Object.freeze(content(record.content)), concealed: record.concealed }
    if (Buffer.byteLength(JSON.stringify(result)) > MAX_USER_RAYCAST_CLIPBOARD_WRITE_BYTES) return
    return Object.freeze(result)
  } catch { return }
}

/** Paste accepts content only; clearing or changing copy privacy flags is not a paste request. */
export function snapshotUserRaycastClipboardPaste(value: unknown): Extract<UserRaycastClipboardWrite, { kind: 'copy' }> | undefined {
  const result = snapshotUserRaycastClipboardWrite(value)
  return result?.kind === 'copy' && !result.concealed ? result : undefined
}

export function copyUserRaycastClipboardContent(value: unknown, options?: unknown): UserRaycastClipboardWrite {
  const settings = options === undefined ? {} : data(options, ['concealed', 'transient'])
  if (Object.values(settings).some(value => value !== undefined && typeof value !== 'boolean')) throw Error('Invalid Clipboard copy options')
  let copied: Record<string, unknown>
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw Error('Invalid Clipboard copy number')
    copied = { text: String(value) }
  } else if (typeof value === 'string') copied = { text: value }
  else {
    copied = data(value, ['text', 'html', 'file'])
    if (Object.hasOwn(copied, 'file')) {
      const path = copied.file
      if (Buffer.isBuffer(path) && path.byteLength > 4096) throw Error('Clipboard file requires a bounded UTF-8 path')
      const href = path instanceof URL ? URL.prototype.toString.call(path) : undefined
      if (href !== undefined && href.length > 12306) throw Error('Clipboard file requires a bounded file URL')
      if (href !== undefined && (new URL(href).search || new URL(href).hash)) throw Error('Invalid Clipboard file URL')
      const decoded = href === undefined ? Buffer.isBuffer(path) ? Buffer.prototype.toString.call(path, 'utf8') : path : fileURLToPath(href)
      if (!text(decoded) || !decoded || decoded.length > 4096 || Buffer.byteLength(decoded) > 4096 || decoded.includes('\0')
        || Buffer.isBuffer(path) && !Buffer.from(decoded).equals(path) || /^\s*[a-z][a-z\d+.-]*:/i.test(decoded)) throw Error('Invalid Clipboard file path')
      copied.file = resolve(decoded)
    }
  }
  const result = snapshotUserRaycastClipboardWrite({ kind: 'copy', content: copied, concealed: settings.concealed ?? settings.transient ?? false })
  if (!result) throw Error('Invalid or oversized Clipboard copy content')
  return result
}

/** One current Host operation publishes the complete item, including its privacy marker. */
export function requestUserRaycastClipboardWrite(value: unknown, deps: Readonly<{ isCurrent: () => boolean; write: (wire: string, isCurrent: () => boolean) => boolean | Promise<boolean> }>): void | Promise<void> {
  const request = snapshotUserRaycastClipboardWrite(value)
  if (!request) throw Error('Invalid Clipboard write request')
  if (!deps.isCurrent()) throw Error('Clipboard write is no longer current')
  const finish = (accepted: boolean): void => {
    if (accepted !== true) throw Error('Clipboard write was not accepted')
    if (!deps.isCurrent()) throw Error('Clipboard write is no longer current')
  }
  const result = deps.write(JSON.stringify(request), deps.isCurrent)
  return typeof result === 'boolean' ? finish(result) : Promise.resolve(result).then(finish)
}
