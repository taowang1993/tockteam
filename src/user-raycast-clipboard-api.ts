import type { PathLike } from 'node:fs'
import { afterSucceededEffect } from './trusted-raycast-effect-callback.ts'
import { snapshotUserRaycastClipboard, validateUserRaycastClipboardOptions, type UserRaycastClipboardContent, type UserRaycastClipboardRequest } from './user-raycast-clipboard.ts'
import { copyUserRaycastClipboardContent, type UserRaycastClipboardWrite } from './user-raycast-clipboard-write.ts'

type Content = string | number | { text: string } | { html: string; text?: string } | { file: PathLike }
type CopyOptions = { concealed?: boolean; transient?: boolean }
type NativeRequest = Readonly<{ kind: 'copy'; text: string }> | Readonly<{ kind: 'clipboard'; clipboard: UserRaycastClipboardWrite }>
type Provider = Readonly<{ owner: symbol; native: (request: NativeRequest) => Promise<void>; read: ((request: UserRaycastClipboardRequest) => unknown) | undefined }>

/** The SDK clipboard family owns snapshots and completion; Desktop alone owns native effects. */
export function createUserRaycastClipboardApi(get: () => Provider) {
  async function write(clipboard: UserRaycastClipboardWrite): Promise<void> {
    const { owner, native } = get()
    const current = (): void => { if (owner !== get().owner) throw Error('Clipboard write is no longer current') }
    try {
      const result = await native(Object.freeze({ kind: 'clipboard', clipboard }))
      current()
      if (result !== undefined) throw Error('Clipboard write was not accepted')
    } catch (error) { current(); throw error }
  }
  async function read(request: UserRaycastClipboardRequest, options?: { offset?: number }): Promise<UserRaycastClipboardContent | string | null> {
    validateUserRaycastClipboardOptions(options)
    const { owner, read: provider } = get()
    if (!provider) throw Error('Clipboard read is unavailable')
    const current = (): void => { if (owner !== get().owner) throw Error('Clipboard read is no longer current') }
    let value: unknown
    try { value = await provider(Object.freeze(request)) } catch (error) { current(); throw error }
    current()
    const result = snapshotUserRaycastClipboard(request, value)
    current()
    if (result === undefined) throw Error('Clipboard read returned invalid or oversized results')
    return result
  }
  const Clipboard = {
    copy: async (value: Content, options?: CopyOptions): Promise<void> => {
      if (typeof value === 'string' && options === undefined) return get().native({ kind: 'copy', text: value })
      await write(copyUserRaycastClipboardContent(value, options))
    },
    clear: async function (): Promise<void> {
      if (arguments.length) throw Error('Clipboard.clear accepts no arguments')
      await write(Object.freeze({ kind: 'clear' }))
    },
    paste: async (_value: Content): Promise<void> => { throw Error('Raycast API Clipboard.paste is not admitted by this capability') },
    read: async (options?: { offset?: number }): Promise<UserRaycastClipboardContent> => await read({ kind: 'content' }, options) as UserRaycastClipboardContent,
    readText: async (options?: { offset?: number }): Promise<string | undefined> => (await read({ kind: 'text' }, options) as string | null) ?? undefined,
  }
  const copyAction = (original: unknown, callback: unknown, concealed?: unknown, transient?: unknown): Promise<void> => {
    const options = concealed === undefined && transient === undefined ? undefined : { concealed, transient }
    if (typeof original === 'string' && options === undefined) return afterSucceededEffect(() => Clipboard.copy(original), callback, original)
    const request = copyUserRaycastClipboardContent(original, options)
    let copied = original
    if (original && typeof original === 'object' && request.kind === 'copy') {
      const file = Object.getOwnPropertyDescriptor(original, 'file')?.value
      copied = Object.freeze({ ...request.content, ...(file === undefined ? {} : { file: file instanceof URL ? new URL(URL.prototype.toString.call(file)) : Buffer.isBuffer(file) ? Buffer.from(file) : file }) })
    }
    return afterSucceededEffect(() => write(request), callback, copied)
  }
  return { Clipboard, copyAction }
}
