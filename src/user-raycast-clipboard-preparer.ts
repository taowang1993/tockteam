import { spawn, type ChildProcess } from 'node:child_process'
import { basename, isAbsolute } from 'node:path'
import { MAX_USER_RAYCAST_CLIPBOARD_WRITE_BYTES, snapshotUserRaycastClipboardWrite } from './user-raycast-clipboard-write.ts'
// @ts-expect-error First-party owned process-group retirement is JavaScript-only.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'

type Options = Readonly<{
  nodePath: string; workerPath: string; timeoutMs?: number
  onProcess?: (pid: number) => void
  stop?: (child: ChildProcess) => Promise<void>
}>
const IMAGE_BYTES = 32 * 1024 * 1024, HEADER_BYTES = 12
function imageFromFrame(frame: Buffer): Buffer | undefined {
  if (frame.length < HEADER_BYTES || frame.toString('ascii', 0, 4) !== 'TTCB' || frame[4] !== 1 || frame[5]! > 1
    || frame.readUInt16BE(6) !== 0 || frame.readUInt32BE(8) !== frame.length - HEADER_BYTES) throw Error('Clipboard preparation returned invalid image data')
  const image = frame.subarray(HEADER_BYTES)
  if (frame[5] === 0) {
    if (image.length) throw Error('Clipboard preparation returned invalid image data')
    return undefined
  }
  if (image.length < 8 || image.length > IMAGE_BYTES || !(image.readUInt32BE(0) === 0x49492a00 || image.readUInt32BE(0) === 0x4d4d002a)) throw Error('Clipboard preparation returned invalid image data')
  return image
}

/** One Desktop owner for the fixed optional-image preparation process. */
export function createUserRaycastClipboardPreparer(options: Options): Readonly<{
  prepareImage: (wire: string, isCurrent: () => boolean) => Promise<Buffer | undefined>
  runPreparation: <T>(work: (isOpen: () => boolean) => Promise<T>) => Promise<T>
  discardAfterCleanup: (discard: () => void) => void
  close: () => Promise<void>
  closeBeforeQuit: () => Promise<void>
}> {
  if (![options.nodePath, options.workerPath].every(path => typeof path === 'string' && isAbsolute(path) && !path.includes('\0'))
    || basename(options.workerPath) !== 'clipboard-preparer.mjs') throw Error('Invalid Clipboard preparation paths')
  const timeoutMs = options.timeoutMs ?? 2000
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 2000) throw Error('Invalid Clipboard preparation deadline')
  type Owned = { child: ChildProcess; stopping?: Promise<void> }
  const children = new Set<Owned>(), active = new Set<Promise<unknown>>(), lifetime = new AbortController()
  const deferredDiscards = new Set<() => void>()
  let closed = false, cleanupPending = false, closing: Promise<void> | undefined
  const flushDiscards = (): void => {
    if (children.size) return
    for (const discard of deferredDiscards) { discard(); deferredDiscards.delete(discard) }
  }
  const retire = (entry: Owned): Promise<void> => {
    if (!children.has(entry)) return Promise.resolve()
    if (entry.stopping) return entry.stopping
    const stopping = Promise.resolve().then(() => options.stop ? options.stop(entry.child) : stopOwnedChild(entry.child, 250, true)).then(() => {
      children.delete(entry); flushDiscards()
    }, () => { cleanupPending = true; throw Error('Clipboard preparation cleanup is still pending') }).finally(() => { delete entry.stopping })
    entry.stopping = stopping; return stopping
  }
  const prepareImage = (wire: string, isCurrent: () => boolean): Promise<Buffer | undefined> => {
    if (closed) return Promise.reject(Error('Clipboard preparation is closed'))
    if (cleanupPending) return Promise.reject(Error('Clipboard preparation cleanup is still pending'))
    if (children.size >= 2) return Promise.reject(Error('Clipboard preparation is busy'))
    let request
    try { request = typeof wire === 'string' && wire.length <= MAX_USER_RAYCAST_CLIPBOARD_WRITE_BYTES && Buffer.byteLength(wire) <= MAX_USER_RAYCAST_CLIPBOARD_WRITE_BYTES ? snapshotUserRaycastClipboardWrite(JSON.parse(wire)) : undefined } catch { /* Invalid wire has no worker authority. */ }
    if (request?.kind !== 'copy' || request.content.file === undefined) return Promise.reject(Error('Invalid Clipboard image preparation request'))
    const current = (): void => { if (closed || lifetime.signal.aborted || !isCurrent()) throw Error('Clipboard preparation is no longer current') }
    try { current() } catch (error) { return Promise.reject(error) }
    const work = (async (): Promise<Buffer | undefined> => {
      // The fixed worker imports no user preload, debugger, Electron or dynamic-library environment.
      const env = Object.fromEntries(['HOME', 'TMPDIR', 'LANG', 'LC_ALL', 'LC_CTYPE', '__CF_USER_TEXT_ENCODING'].flatMap(key => process.env[key] === undefined ? [] : [[key, process.env[key]!]]))
      const child = spawn(options.nodePath, ['--max-old-space-size=64', '--max-semi-space-size=4', options.workerPath], {
        detached: true, shell: false, env: { ...env, NODE_DISABLE_COMPILE_CACHE: '1' }, stdio: ['pipe', 'pipe', 'pipe'],
      })
      const entry: Owned = { child }; children.add(entry)
      let timer: ReturnType<typeof setTimeout> | undefined, poll: ReturnType<typeof setInterval> | undefined, settled = false, size = 0, diagnostics = 0
      const chunks: Buffer[] = [], cancelled = Promise.withResolvers<never>()
      const abort = (): void => cancelled.reject(Error('Clipboard preparation is no longer current'))
      lifetime.signal.addEventListener('abort', abort, { once: true })
      const completed = new Promise<Buffer | undefined>((resolve, reject) => {
        child.stdout!.on('data', (chunk: Buffer) => {
          if (settled) return
          size += chunk.length
          if (size > IMAGE_BYTES + HEADER_BYTES) { settled = true; reject(Error('Clipboard preparation output exceeded its bound')) }
          else chunks.push(chunk)
        })
        child.stderr!.on('data', (chunk: Buffer) => {
          if (settled) return
          diagnostics += chunk.length
          if (diagnostics > 65536) { settled = true; reject(Error('Clipboard preparation diagnostics exceeded their bound')) }
        })
        child.once('error', () => reject(Error('Clipboard preparation worker failed')))
        child.once('close', code => {
          if (code !== 0) { resolve(undefined); return }
          try { resolve(imageFromFrame(Buffer.concat(chunks))) } catch (error) { reject(error) }
        })
      })
      const observed = Promise.resolve().then(() => { if (child.pid !== undefined) options.onProcess?.(child.pid) })
      void completed.catch(() => {}); void cancelled.promise.catch(() => {}); void observed.catch(() => {})
      try {
        current()
        child.stdin!.on('error', () => {})
        child.stdin!.end(wire)
        poll = setInterval(() => { try { current() } catch (error) { cancelled.reject(error) } }, 16)
        const result = await Promise.race([
          Promise.all([completed, observed]).then(([value]) => value),
          new Promise<undefined>(resolve => { timer = setTimeout(() => resolve(undefined), timeoutMs) }), cancelled.promise,
        ])
        current()
        return result
      } finally {
        settled = true; clearTimeout(timer); clearInterval(poll); lifetime.signal.removeEventListener('abort', abort)
        await retire(entry)
        current()
      }
    })()
    active.add(work); void work.finally(() => active.delete(work)).catch(() => {})
    return work
  }
  const preparer = {
    prepareImage,
    runPreparation: <T>(work: (isOpen: () => boolean) => Promise<T>): Promise<T> => {
      if (closed) return Promise.reject(Error('Clipboard preparation is closed'))
      if (cleanupPending) return Promise.reject(Error('Clipboard preparation cleanup is still pending'))
      // Register before invoking native reference preparation, so close owns its completion.
      const operation = Promise.resolve().then(() => work(() => !closed && !lifetime.signal.aborted))
      active.add(operation); void operation.finally(() => active.delete(operation)).catch(() => {})
      return operation
    },
    discardAfterCleanup: (discard: () => void) => {
      if (cleanupPending && children.size) deferredDiscards.add(discard)
      else discard()
    },
    close: () => {
      if (closing) return closing
      closed = true; lifetime.abort()
      closing = (async () => {
        await Promise.allSettled([...children].map(retire))
        if (children.size) throw Error('Clipboard preparation cleanup is still pending')
        flushDiscards()
        await Promise.allSettled([...active])
        if (children.size) throw Error('Clipboard preparation cleanup is still pending')
      })().finally(() => { closing = undefined })
      return closing
    },
  }
  let quittingCleanup: Promise<void> | undefined
  return { ...preparer, closeBeforeQuit: () => quittingCleanup ??= (async () => {
    // A detached worker must retain a living owner until its whole group is confirmed stopped.
    for (;;) {
      try { await preparer.close(); return }
      catch { await new Promise<void>(resolve => setTimeout(resolve, 1000)) }
    }
  })() }
}
