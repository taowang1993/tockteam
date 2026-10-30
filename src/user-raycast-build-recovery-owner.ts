import { spawn, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { basename, isAbsolute, resolve } from 'node:path'
// @ts-expect-error First-party retirement uses only the newly retained fixed child.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'
import type { UserRaycastBuildRecoveryActorWriter, UserRaycastBuildRecoveryAdmission, UserRaycastBuildRecoveryClaim } from './user-raycast-build-workspaces.ts'
import { decodeUserRaycastBuildRecoveryFrame, encodeUserRaycastBuildRecoveryFrame, snapshotUserRaycastBuildRecoveryRequest,
  snapshotUserRaycastBuildRecoveryResponse, USER_RAYCAST_BUILD_RECOVERY_FRAME_BYTES } from './user-raycast-build-recovery-protocol.ts'

type LaunchOptions = Readonly<{ cwd: string; env: NodeJS.ProcessEnv; detached: true; shell: false; stdio: ['pipe', 'pipe', 'pipe']; windowsHide: true }>
type Result = Readonly<{ id: string; actorId: string }>
export type UserRaycastBuildRecoveryOwner = Readonly<{ admit: (claim: UserRaycastBuildRecoveryClaim, signal?: AbortSignal) => Promise<Result>; close: () => Promise<void> }>
type Owned = { child: ChildProcess; actor: UserRaycastBuildRecoveryActorWriter; acknowledged: boolean
  closedPromise: Promise<void>; stopIO: () => void; detach: () => void; stopping: Promise<void> | undefined }

/** Owns only an actual new fixed child. Recorded PIDs never become process handles. */
export function createUserRaycastBuildRecoveryOwner(options: Readonly<{
  nodePath: string; workerPath: string; registryRoot: string; temporaryRoot: string; milliseconds?: number
  store: Readonly<{ inspectRecoveryActor: (id: string, nonce: string) => UserRaycastBuildRecoveryAdmission }>
  launch?: (file: string, args: string[], options: LaunchOptions) => ChildProcess; stop?: (child: ChildProcess) => Promise<void>
}>): UserRaycastBuildRecoveryOwner {
  const { nodePath, workerPath, registryRoot, temporaryRoot, store, milliseconds = 15_000, launch = spawn,
    stop = (child: ChildProcess) => stopOwnedChild(child, 250, false) } = options
  if (![nodePath, workerPath, registryRoot, temporaryRoot].every(path => typeof path === 'string' && isAbsolute(path) && resolve(path) === path && !path.includes('\0'))
    || basename(workerPath) !== 'build-recovery-worker.mjs' || !Number.isSafeInteger(milliseconds) || milliseconds < 1 || milliseconds > 30_000) throw Error('Invalid build recovery worker options')
  const lifetime = new AbortController(), owned = new Set<Owned>()
  let sealed = false, running: Promise<Result> | undefined, closing: Promise<void> | undefined
  const cleanup = (entry: Owned): Promise<void> => {
    if (entry.stopping) return entry.stopping
    const task = (async () => {
      // Stopping the actual handle must not depend on any path or journal remaining valid.
      await stop(entry.child)
      let timer: ReturnType<typeof setTimeout> | undefined
      try { await Promise.race([entry.closedPromise, new Promise<never>((_resolve, reject) => { timer = setTimeout(() => reject(Error('Build recovery child has not closed')), 2_000) })]) }
      finally { clearTimeout(timer) }
      if (entry.acknowledged) entry.actor.stopped()
      owned.delete(entry); entry.detach()
    })()
    entry.stopping = task
    void task.finally(() => { if (entry.stopping === task) entry.stopping = undefined }).catch(() => {})
    return task
  }
  const execute = async (claim: UserRaycastBuildRecoveryClaim, signal?: AbortSignal): Promise<Result> => {
    const errors: unknown[] = []
    let actor: UserRaycastBuildRecoveryActorWriter | undefined, entry: Owned | undefined, result: Result | undefined, detachAbort = () => {}
    const current = () => { if (sealed || lifetime.signal.aborted || signal?.aborted) throw Error('Build recovery admission was canceled') }
    try {
      current(); claim.assertCurrent(); actor = claim.beginActor()
      current(); claim.assertCurrent()
      const env = Object.fromEntries(['HOME', 'TMPDIR', 'LANG', 'LC_ALL', 'LC_CTYPE', '__CF_USER_TEXT_ENCODING'].flatMap(key => process.env[key] === undefined ? [] : [[key, process.env[key]!]]))
      const child = launch(nodePath, ['--max-old-space-size=64', '--max-semi-space-size=4', workerPath], {
        cwd: resolve(workerPath, '..'), env: { ...env, NODE_DISABLE_COMPILE_CACHE: '1' }, detached: true, shell: false, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true,
      })
      // Retain the returned handle before PID, pipe, journal or callback work can fail.
      entry = { child, actor, acknowledged: false, closedPromise: Promise.resolve(), stopIO: () => {}, detach: () => {}, stopping: undefined }; owned.add(entry)
      const observed = entry, chunks: Buffer[] = []
      let bytes = 0, diagnostics = 0
      observed.closedPromise = new Promise<void>(resolveClosed => { child.once('close', () => resolveClosed()) })
      const completed = new Promise<Buffer>((resolveResult, reject) => {
        const output = (chunk: Buffer) => {
          bytes += chunk.length
          if (bytes > USER_RAYCAST_BUILD_RECOVERY_FRAME_BYTES) { observed.stopIO(); reject(Error('Build recovery output exceeded its bound')) }
          else chunks.push(chunk)
        }
        const diagnostic = (chunk: Buffer) => { diagnostics += chunk.length; if (diagnostics > 16_384) { observed.stopIO(); reject(Error('Build recovery diagnostics exceeded their bound')) } }
        const error = () => reject(Error('Build recovery worker failed'))
        const close = (code: number | null) => code === 0 ? resolveResult(Buffer.concat(chunks)) : reject(Error('Build recovery worker failed'))
        observed.stopIO = () => {
          child.stdout?.off('data', output); child.stderr?.off('data', diagnostic)
          child.stdin?.destroy(); child.stdout?.destroy(); child.stderr?.destroy()
        }
        observed.detach = () => {
          observed.stopIO(); child.off('error', error); child.off('close', close)
          for (const pipe of [child.stdin, child.stdout, child.stderr]) { pipe?.off('error', error); pipe?.on('error', () => {}) }
        }
        child.on('error', error); child.once('close', close)
        child.stdout?.on('data', output); child.stderr?.on('data', diagnostic)
        for (const pipe of [child.stdin, child.stdout, child.stderr]) pipe?.on('error', error)
      })
      void completed.catch(() => {})
      if (!child.stdin || !child.stdout || !child.stderr) throw Error('Build recovery worker pipes are unavailable')
      const pid = child.pid
      if (!Number.isSafeInteger(pid) || pid! < 1 || pid! > 2_147_483_647) throw Error('Build recovery worker PID is unavailable')
      current(); actor.spawned(pid!); observed.acknowledged = true
      const admission = store.inspectRecoveryActor(claim.id, claim.nonce)
      if (admission.claimantPid !== process.pid || admission.actor.phase !== 'running' || admission.actor.id !== actor.id || admission.actor.pid !== pid) throw Error('Build recovery admission changed')
      const request = snapshotUserRaycastBuildRecoveryRequest({ version: 1, nonce: randomBytes(16).toString('hex'), registryRoot, temporaryRoot, actorId: actor.id, pin: admission.pin, milliseconds })
      const frame = encodeUserRaycastBuildRecoveryFrame(request)
      const combined = AbortSignal.any([lifetime.signal, ...(signal ? [signal] : []), AbortSignal.timeout(milliseconds + 2_000)])
      const canceled = new Promise<never>((_resolve, reject) => {
        const abort = () => reject(Error('Build recovery admission was canceled or timed out'))
        if (combined.aborted) { abort(); return }
        combined.addEventListener('abort', abort, { once: true }); detachAbort = () => combined.removeEventListener('abort', abort)
      })
      // GO is the first framed request; the child cannot inspect a target before this durable running acknowledgement.
      current(); claim.assertCurrent(); admission.assertCurrent(); child.stdin.write(frame)
      const raw = await Promise.race([completed, canceled]); current()
      snapshotUserRaycastBuildRecoveryResponse(decodeUserRaycastBuildRecoveryFrame(raw), request, pid!)
      claim.assertCurrent(); admission.assertCurrent()
      result = Object.freeze({ id: claim.id, actorId: actor.id })
    } catch (error) { errors.push(error) }
    finally {
      detachAbort()
      try { entry?.stopIO() } catch (error) { errors.push(error) }
      try { if (entry) await cleanup(entry); else if (actor) actor.notStarted() } catch (error) { errors.push(error) }
    }
    if (!errors.length) {
      current(); claim.assertCurrent()
      const final = store.inspectRecoveryActor(claim.id, claim.nonce).actor
      if (final.phase !== 'stopped' || final.id !== result!.actorId || final.pid !== entry!.child.pid) throw Error('Build recovery admission changed during cleanup')
      return result!
    }
    if (errors.length === 1) throw errors[0]
    throw new AggregateError(errors, 'Build recovery admission and cleanup failed')
  }
  return Object.freeze({
    admit: (claim, signal) => {
      if (sealed || running || owned.size) return Promise.reject(Error('Build recovery admission is unavailable or busy'))
      // Own preparation too: close cannot pass an admitted operation before its first await.
      const task = Promise.resolve().then(() => execute(claim, signal)).finally(() => { if (running === task) running = undefined })
      running = task; return task
    },
    close: () => {
      sealed = true; lifetime.abort()
      if (closing) return closing
      const task = (async () => {
        await running?.catch(() => {})
        const results = await Promise.allSettled([...owned].map(cleanup)), errors = results.flatMap(row => row.status === 'rejected' ? [row.reason] : [])
        if (errors.length) throw new AggregateError(errors, 'Build recovery worker cleanup is still pending')
      })()
      closing = task; void task.finally(() => { if (closing === task) closing = undefined }).catch(() => {})
      return task
    },
  })
}
