import type { ChildProcess } from 'node:child_process'
import { isAbsolute } from 'node:path'
import { stopOwnedChild, spawnOwnedChild as spawn } from './user-raycast-process.ts'
import type { NativeApplicationRequest } from './user-raycast-applications.ts'
import type { UserRaycastNativeSelectionRequest } from './user-raycast-selected-text.ts'
import { createUserRaycastSelectionHelper, type UserRaycastSelectionCapture } from './user-raycast-selection-helper.ts'

type Request = NativeApplicationRequest | UserRaycastNativeSelectionRequest
type Owned = { child: ChildProcess; stopping?: Promise<void> }

const finderAccess = Symbol('Desktop Finder access request')

/** One Desktop owner for the fixed Mac helper; failed retirement never loses its process handle. */
export function createUserRaycastApplicationHelper(helperPath: string): Readonly<{ query: (request: Request, signal: AbortSignal) => Promise<unknown>; requestFinderAccess: () => Promise<unknown>; captureSelection: UserRaycastSelectionCapture; close: () => Promise<void> }> {
  if (!isAbsolute(helperPath) || helperPath.includes('\0')) throw Error('Invalid application helper path')
  const children = new Set<Owned>(), active = new Set<Promise<unknown>>(), lifetime = new AbortController()
  const selections = createUserRaycastSelectionHelper(helperPath)
  let closed = false, cleanupPending = false, closing: Promise<void> | undefined
  const retire = (entry: Owned): Promise<void> => {
    if (!children.has(entry)) return Promise.resolve()
    if (entry.stopping) return entry.stopping
    const stopping = Promise.resolve().then(() => stopOwnedChild(entry.child, 250, true)).then(() => { children.delete(entry) }, () => {
      cleanupPending = true; throw Error('Mac read helper cleanup is still pending')
    }).finally(() => { delete entry.stopping })
    entry.stopping = stopping; return stopping
  }
  const run = (request: Request | typeof finderAccess, ownerSignal: AbortSignal): Promise<unknown> => {
    if (closed) return Promise.reject(Error('Mac read helper is closed'))
    if (cleanupPending) return Promise.reject(Error('Mac read helper cleanup is still pending'))
    if (children.size >= 8) return Promise.reject(Error('Mac read helper is busy'))
    const asking = request === finderAccess
    const signal = AbortSignal.any([ownerSignal, lifetime.signal]), input = asking ? '' : JSON.stringify(request)
    if (signal.aborted) return Promise.reject(Error('Mac read is no longer current'))
    if (Buffer.byteLength(input) > 65536) return Promise.reject(Error('Mac read request exceeded its bound'))
    const work = (async (): Promise<unknown> => {
      const child = spawn(helperPath, asking ? ['--request-finder-access'] : [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
      const entry: Owned = { child }; children.add(entry)
      let timer: ReturnType<typeof setTimeout> | undefined
      let detachAbort = () => {}
      const chunks: Buffer[] = []
      const completed = new Promise<Buffer>((resolve, reject) => {
        let size = 0
        const read = (chunk: Buffer, stdout: boolean): void => {
          size += chunk.length
          if (size > 65537) reject(Error('Mac read output exceeded its bound'))
          else if (stdout) chunks.push(chunk)
        }
        child.stdout!.on('data', chunk => read(chunk, true)); child.stderr!.on('data', chunk => read(chunk, false))
        child.once('error', () => reject(Error('Mac read helper failed')))
        child.once('close', code => code === 0 ? resolve(Buffer.concat(chunks)) : reject(Error('Mac read helper failed')))
      })
      void completed.catch(() => {})
      const cancelled = new Promise<never>((_resolve, reject) => {
        const abort = () => reject(Error('Mac read is no longer current'))
        if (signal.aborted) { abort(); return }
        signal.addEventListener('abort', abort, { once: true })
        detachAbort = () => signal.removeEventListener('abort', abort)
      })
      void cancelled.catch(() => {})
      try {
        child.stdin!.on('error', () => {})
        child.stdin!.end(input)
        const value = await Promise.race([completed, cancelled, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Mac read timed out')), asking ? 90_000 : 5000) })])
        if (signal.aborted) throw Error('Mac read is no longer current')
        return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(value)) as unknown
      } finally { clearTimeout(timer); detachAbort(); await retire(entry) }
    })()
    active.add(work); void work.finally(() => active.delete(work)).catch(() => {})
    return work
  }
  return {
    query: run,
    requestFinderAccess: () => run(finderAccess, lifetime.signal),
    captureSelection: selections.captureSelection,
    close: () => {
      if (closing) return closing
      closed = true; lifetime.abort()
      closing = (async () => {
        const selectionClose = selections.close()
        void selectionClose.catch(() => {})
        await Promise.allSettled([...children].map(retire))
        await selectionClose
        if (children.size) throw Error('Mac read helper cleanup is still pending')
        await Promise.allSettled([...active])
        if (children.size) throw Error('Mac read helper cleanup is still pending')
      })().finally(() => { closing = undefined })
      return closing
    },
  }
}
