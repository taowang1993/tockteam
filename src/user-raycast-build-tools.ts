import { spawn, type ChildProcess } from 'node:child_process'
import { stopOwnedChild, trackOwnedChild } from './user-raycast-process.ts'
import { realpathSync } from 'node:fs'
import { join } from 'node:path'
import type { UserRaycastBuildToolStage, UserRaycastBuildToolWriter, UserRaycastBuildWorkspaceLease } from './user-raycast-build-workspaces.ts'

type LaunchOptions = Readonly<{ cwd: string; env: NodeJS.ProcessEnv; detached: true; stdio: ['ignore', 'pipe', 'pipe']; windowsHide: true }>
export type UserRaycastBuildToolRequest = Readonly<{ stage: UserRaycastBuildToolStage; file: string; args: string[]; cwd: string
  env: NodeJS.ProcessEnv; timeout: number; signal?: AbortSignal | undefined }>
export type UserRaycastBuildToolOwner = Readonly<{ workspace: string | undefined; assertCurrent: () => void
  run: (request: UserRaycastBuildToolRequest) => Promise<void>; close: () => Promise<void> }>
type OwnedTool = { child: ChildProcess; writer: UserRaycastBuildToolWriter | undefined; recorded: boolean; stopOutput: () => void; detach: () => void; stopping: Promise<void> | undefined }

/** Keep actual new child handles independently of durable records. Test seams never load saved PIDs. */
export function createUserRaycastBuildToolOwner(options: Readonly<{
  lease?: Pick<UserRaycastBuildWorkspaceLease, 'workspace' | 'assertCurrent' | 'beginTool' | 'release'>
  launch?: (file: string, args: string[], options: LaunchOptions) => ChildProcess
  stop?: (child: ChildProcess) => Promise<void>
}> = {}): UserRaycastBuildToolOwner {
  const { lease, launch = spawn, stop = (child: ChildProcess) => stopOwnedChild(child, 250, true) } = options
  const workspace = lease?.workspace
  const owned = new Set<OwnedTool>(), cancel = new AbortController()
  let sealed = false, released = false, running: Promise<void> | undefined, closing: Promise<void> | undefined
  const assertCurrent = () => {
    if (sealed) throw Error('Extension build tools are unavailable or busy')
    lease?.assertCurrent()
  }
  const cleanup = (entry: OwnedTool): Promise<void> => {
    if (entry.stopping) return entry.stopping
    const attempt = (async () => {
      // No filesystem or currentness check may prevent stopping this actual owned child.
      await stop(entry.child)
      owned.delete(entry); entry.detach()
      if (entry.recorded) entry.writer?.stopped()
      else if (entry.child.pid === undefined) entry.writer?.notStarted()
    })()
    entry.stopping = attempt
    void attempt.finally(() => { if (entry.stopping === attempt) entry.stopping = undefined }).catch(() => {})
    return attempt
  }
  const execute = async (request: UserRaycastBuildToolRequest) => {
    const errors: unknown[] = []
    let writer: UserRaycastBuildToolWriter | undefined, entry: OwnedTool | undefined, detachAbort = () => {}
    try {
      if (request.signal?.aborted || cancel.signal.aborted) throw Error('Extension build was canceled')
      assertCurrent()
      if (workspace !== undefined && request.cwd !== workspace
        && (request.cwd !== join(workspace, 'source') || realpathSync(request.cwd) !== request.cwd)) throw Error('Build tool workspace does not match its owner')
      writer = lease?.beginTool(request.stage)
      const child = launch(request.file, request.args, { cwd: request.cwd, env: request.env, detached: true, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
      // Attach in memory before PID bookkeeping or any other fallible post-spawn operation.
      entry = { child, writer, recorded: false, stopOutput: () => {}, detach: () => {}, stopping: undefined }; owned.add(entry)
      // An injected stop seam supplies its own close/probe protocol; the default always tracks.
      if (!options.stop) trackOwnedChild(child, { detached: true })
      const observed = entry
      let bytes = 0
      const result = new Promise<void>((resolve, reject) => {
        const output = (chunk: Buffer) => {
          bytes += chunk.length
          if (bytes > 128 * 1024) { observed.stopOutput(); reject(Error('Build output exceeded its bound')) }
        }
        const error = (reason: Error) => reject(reason)
        const close = (code: number | null) => code === 0 ? resolve() : reject(Error(`Build tool failed (${code ?? 'signal'})`))
        observed.stopOutput = () => {
          child.stdout?.off('data', output); child.stderr?.off('data', output)
          // Closed read ends bound output even if the process group survives a failed stop.
          child.stdout?.destroy(); child.stderr?.destroy()
        }
        observed.detach = () => { observed.stopOutput(); child.off('error', error); child.off('close', close) }
        child.stdout?.on('data', output); child.stderr?.on('data', output)
        child.once('error', error); child.once('close', close)
      })
      // A bookkeeping failure can bypass the await; keep later child errors handled until stop.
      void result.catch(() => {})
      if (child.pid !== undefined) { writer?.spawned(child.pid); entry.recorded = !!writer }
      const limit = AbortSignal.any([cancel.signal, ...(request.signal ? [request.signal] : []), AbortSignal.timeout(request.timeout)])
      const aborted = new Promise<never>((_resolve, reject) => {
        const abort = () => reject(Error('Extension build was canceled or timed out'))
        if (limit.aborted) { abort(); return }
        limit.addEventListener('abort', abort, { once: true })
        detachAbort = () => limit.removeEventListener('abort', abort)
      })
      await Promise.race([result, aborted])
      if (cancel.signal.aborted) throw Error('Extension build was canceled')
    } catch (error) { errors.push(error) }
    finally {
      detachAbort()
      try { entry?.stopOutput() } catch (error) { errors.push(error) }
      try {
        if (entry) await cleanup(entry)
        else writer?.notStarted()
      } catch (error) { errors.push(error) }
    }
    if (errors.length === 1) throw errors[0]
    if (errors.length > 1) throw new AggregateError(errors, 'Extension build failed and cleanup did not finish')
  }
  return Object.freeze({
    workspace,
    assertCurrent,
    run: request => {
      if (sealed || running || owned.size) return Promise.reject(Error('Extension build tools are unavailable or busy'))
      const task = execute(request).finally(() => { if (running === task) running = undefined })
      running = task
      return task
    },
    close: () => {
      sealed = true; cancel.abort()
      if (released) return Promise.resolve()
      if (closing) return closing
      const task = (async () => {
        // Run cancellation reaches its own finally first; failed stops remain in the private set.
        await running?.catch(() => {})
        const errors: unknown[] = []
        for (const entry of owned) { try { await cleanup(entry) } catch (error) { errors.push(error) } }
        if (errors.length) throw new AggregateError(errors, 'Extension build tools did not stop')
        lease?.release(); released = true
      })()
      closing = task
      void task.finally(() => { if (closing === task) closing = undefined }).catch(() => {})
      return task
    },
  })
}
