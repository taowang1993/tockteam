import { spawn, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { basename, isAbsolute, resolve } from 'node:path'
import { setImmediate as yieldToLoop } from 'node:timers/promises'
// @ts-expect-error First-party cleanup stops only this newly retained fixed worker.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'
import type { UserRaycastBuildInspection } from './user-raycast-build-workspaces.ts'
import { decodeUserRaycastBuildStorageFrame, encodeUserRaycastBuildStorageFrame, snapshotUserRaycastBuildStorageLimits, snapshotUserRaycastBuildStorageRequest,
  snapshotUserRaycastBuildStorageResponse, USER_RAYCAST_BUILD_STORAGE_FRAME_BYTES, type UserRaycastBuildStorageLimits, type UserRaycastBuildStorageMeasurement } from './user-raycast-build-storage-protocol.ts'

type LaunchOptions = Readonly<{ cwd: string; env: NodeJS.ProcessEnv; detached: true; shell: false; stdio: ['pipe', 'pipe', 'pipe']; windowsHide: true }>
export type UserRaycastBuildStorageOwner = Readonly<{ measure: (ids: readonly string[], signal?: AbortSignal) => Promise<readonly UserRaycastBuildStorageMeasurement[]>; close: () => Promise<void> }>
type Owned = { child: ChildProcess; stopIO: () => void; detach: () => void; stopping: Promise<void> | undefined }

/** Host-only reader. Retained child handles, never saved PIDs, own cancellation and cleanup. */
export function createUserRaycastBuildStorageOwner(options: Readonly<{
  nodePath: string; workerPath: string; registryRoot: string; temporaryRoot: string
  store: Readonly<{ inspect: (id: string) => UserRaycastBuildInspection }>; limits?: UserRaycastBuildStorageLimits
  launch?: (file: string, args: string[], options: LaunchOptions) => ChildProcess; stop?: (child: ChildProcess) => Promise<void>
}>): UserRaycastBuildStorageOwner {
  // The fixed metadata reader launches no descendants. After its close, a numeric group is no longer ours to signal.
  const { nodePath, workerPath, registryRoot, temporaryRoot, store, launch = spawn, stop = (child: ChildProcess) => stopOwnedChild(child, 250, false) } = options
  if (![nodePath, workerPath, registryRoot, temporaryRoot].every(path => typeof path === 'string' && isAbsolute(path) && resolve(path) === path && !path.includes('\0'))
    || basename(workerPath) !== 'build-storage-worker.mjs') throw Error('Invalid build storage worker paths')
  const limits = snapshotUserRaycastBuildStorageLimits(options.limits), lifetime = new AbortController(), owned = new Set<Owned>()
  let sealed = false, running: Promise<readonly UserRaycastBuildStorageMeasurement[]> | undefined, closing: Promise<void> | undefined
  const cleanup = (entry: Owned): Promise<void> => {
    if (entry.stopping) return entry.stopping
    const task = Promise.resolve().then(() => stop(entry.child)).then(() => { owned.delete(entry); entry.detach() })
    entry.stopping = task
    void task.finally(() => { if (entry.stopping === task) entry.stopping = undefined }).catch(() => {})
    return task
  }
  const execute = async (ids: readonly string[], signal?: AbortSignal): Promise<readonly UserRaycastBuildStorageMeasurement[]> => {
    const errors: unknown[] = [], inspections: UserRaycastBuildInspection[] = [], unavailable = (id: string): UserRaycastBuildStorageMeasurement => Object.freeze({ id, state: 'unavailable' })
    let entry: Owned | undefined, detachAbort = () => {}, result: readonly UserRaycastBuildStorageMeasurement[] | undefined
    const current = () => { if (sealed || lifetime.signal.aborted || signal?.aborted) throw Error('Build storage measurement was canceled') }
    try {
      current()
      for (const id of ids) {
        await yieldToLoop(); current()
        try { inspections.push(store.inspect(id)) } catch { /* An uncertain record receives no traversal request. */ }
      }
      current()
      if (!inspections.length) return Object.freeze(ids.map(unavailable))
      const request = snapshotUserRaycastBuildStorageRequest({ version: 1, nonce: randomBytes(16).toString('hex'), registryRoot, temporaryRoot,
        targets: inspections.map(row => row.pin), limits })
      const frame = encodeUserRaycastBuildStorageFrame(request)
      for (const inspected of inspections) inspected.assertCurrent()
      const env = Object.fromEntries(['HOME', 'TMPDIR', 'LANG', 'LC_ALL', 'LC_CTYPE', '__CF_USER_TEXT_ENCODING'].flatMap(key => process.env[key] === undefined ? [] : [[key, process.env[key]!]]))
      const child = launch(nodePath, ['--max-old-space-size=64', '--max-semi-space-size=4', workerPath], {
        cwd: resolve(workerPath, '..'), env: { ...env, NODE_DISABLE_COMPILE_CACHE: '1' }, detached: true, shell: false, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true,
      })
      // Nothing fallible may run between receiving this actual handle and retaining its cleanup ownership.
      entry = { child, stopIO: () => {}, detach: () => {}, stopping: undefined }; owned.add(entry)
      const observed = entry, chunks: Buffer[] = []
      let bytes = 0, diagnostics = 0
      const completed = new Promise<Buffer>((resolveResult, reject) => {
        const output = (chunk: Buffer) => {
          bytes += chunk.length
          if (bytes > USER_RAYCAST_BUILD_STORAGE_FRAME_BYTES) { observed.stopIO(); reject(Error('Build storage output exceeded its bound')) }
          else chunks.push(chunk)
        }
        const diagnostic = (chunk: Buffer) => {
          diagnostics += chunk.length
          if (diagnostics > 16_384) { observed.stopIO(); reject(Error('Build storage diagnostics exceeded their bound')) }
        }
        const error = () => reject(Error('Build storage worker failed'))
        const close = (code: number | null) => code === 0 ? resolveResult(Buffer.concat(chunks)) : reject(Error('Build storage worker failed'))
        observed.stopIO = () => {
          child.stdout?.off('data', output); child.stderr?.off('data', diagnostic)
          child.stdin?.destroy(); child.stdout?.destroy(); child.stderr?.destroy()
        }
        observed.detach = () => {
          observed.stopIO(); child.off('error', error); child.off('close', close)
          for (const pipe of [child.stdin, child.stdout, child.stderr]) { pipe?.off('error', error); pipe?.on('error', () => {}) }
        }
        child.once('error', error); child.once('close', close)
        child.stdout?.on('data', output); child.stderr?.on('data', diagnostic)
        for (const pipe of [child.stdin, child.stdout, child.stderr]) pipe?.on('error', error)
      })
      void completed.catch(() => {})
      if (!child.stdin || !child.stdout || !child.stderr) throw Error('Build storage worker pipes are unavailable')
      const combined = AbortSignal.any([lifetime.signal, ...(signal ? [signal] : []), AbortSignal.timeout(limits.milliseconds + 2_000)])
      const canceled = new Promise<never>((_resolve, reject) => {
        const abort = () => reject(Error('Build storage measurement was canceled or timed out'))
        if (combined.aborted) { abort(); return }
        combined.addEventListener('abort', abort, { once: true }); detachAbort = () => combined.removeEventListener('abort', abort)
      })
      current()
      // Intentionally keep stdin open: closing the parent pipe cancels the worker even if Main disappears.
      child.stdin.write(frame)
      const raw = await Promise.race([completed, canceled]); current()
      const response = snapshotUserRaycastBuildStorageResponse(decodeUserRaycastBuildStorageFrame(raw), request)
      const measured = new Map(response.results.map(row => [row.id, row]))
      for (const inspected of inspections) {
        try { inspected.assertCurrent() } catch { measured.set(inspected.info.id, unavailable(inspected.info.id)) }
      }
      result = Object.freeze(ids.map(id => measured.get(id) ?? unavailable(id)))
    } catch (error) { errors.push(error) }
    finally {
      detachAbort()
      try { entry?.stopIO() } catch (error) { errors.push(error) }
      try { if (entry) await cleanup(entry) } catch (error) { errors.push(error) }
    }
    if (!errors.length) {
      current()
      const changed = new Set<string>()
      // Cleanup is asynchronous too; no stale ownership result may cross its final await.
      for (const inspected of inspections) { try { inspected.assertCurrent() } catch { changed.add(inspected.info.id) } }
      return Object.freeze(result!.map(row => changed.has(row.id) ? unavailable(row.id) : row))
    }
    if (errors.length === 1) throw errors[0]
    throw new AggregateError(errors, 'Build storage measurement and cleanup failed')
  }
  return Object.freeze({
    measure: (ids, signal) => {
      if (sealed || running || owned.size) return Promise.reject(Error('Build storage measurement is unavailable or busy'))
      let snapshot: string[]
      try {
        if (!Array.isArray(ids)) throw Error('Invalid build storage targets')
        const count: unknown = Object.getOwnPropertyDescriptor(ids, 'length')?.value
        if (typeof count !== 'number' || !Number.isInteger(count) || count < 1 || count > 32) throw Error('Invalid build storage targets')
        snapshot = Array.from({ length: count }, (_, index) => {
          const descriptor = Object.getOwnPropertyDescriptor(ids, String(index)), id: unknown = descriptor?.value
          if (!descriptor || !Object.hasOwn(descriptor, 'value') || typeof id !== 'string' || id.length !== 32 || !/^[a-f0-9]{32}$/u.test(id)) throw Error('Invalid build storage targets')
          return id
        })
        if (new Set(snapshot).size !== count) throw Error('Invalid build storage targets')
      } catch (error) { return Promise.reject(error) }
      // Register the complete operation before its first await so close cannot miss preparation.
      const task = Promise.resolve().then(() => execute(snapshot, signal)).finally(() => { if (running === task) running = undefined })
      running = task; return task
    },
    close: () => {
      sealed = true; lifetime.abort()
      if (closing) return closing
      const task = (async () => {
        await running?.catch(() => {})
        const results = await Promise.allSettled([...owned].map(cleanup)), errors = results.flatMap(row => row.status === 'rejected' ? [row.reason] : [])
        if (errors.length) throw new AggregateError(errors, 'Build storage worker cleanup is still pending')
      })()
      closing = task; void task.finally(() => { if (closing === task) closing = undefined }).catch(() => {})
      return task
    },
  })
}
