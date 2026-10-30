import type { LauncherActionOwner } from './launcher-actions.ts'
import { snapshotUserRaycastCommandShortcutRecordingAck, snapshotUserRaycastCommandShortcutRecordingEnd,
  snapshotUserRaycastCommandShortcutRecordingLease, snapshotUserRaycastCommandShortcutRecordingStart,
  snapshotUserRaycastCommandShortcutRecordingView,
  type UserRaycastCommandShortcutRecordingLease, type UserRaycastCommandShortcutRecordingStart, type UserRaycastCommandShortcutRecordingView } from './user-raycast-command-shortcut-recording-contract.ts'

export type LauncherCommandShortcutRecordingOwner = Readonly<{
  owner: LauncherActionOwner
  /** Exact document identity; target availability and physical visibility have separate checks. */
  isCurrent: () => boolean
  /** Physical visibility of the captured window, independent of document currentness. */
  isVisible: () => boolean
  isFocused: () => boolean
  hide: () => void
  send: (view: UserRaycastCommandShortcutRecordingView) => void
}>
type Options = Readonly<{
  /** The admission check is preparation-only. Return a separate target proof that survives that phase and native pause. */
  prepare: (request: UserRaycastCommandShortcutRecordingStart, isPreparing: () => boolean, signal: AbortSignal) => Promise<() => boolean>
  isAvailable: () => boolean
  pauseRoot: (paused: boolean) => void
  pauseCommands: (paused: boolean) => void
  nonce: () => string
  now: () => number
  schedule: (callback: () => void, delay: number) => () => void
  onError?: (error: unknown) => void
}>

type Recording = {
  request: UserRaycastCommandShortcutRecordingStart; nonce: string; owner: LauncherCommandShortcutRecordingOwner
  phase: 'preparing' | 'recording' | 'stopping' | 'cleanup'; controller: AbortController
  target: (() => boolean) | undefined; lease: UserRaycastCommandShortcutRecordingLease | undefined
  pauseAttempted: boolean; acquiring: boolean; cleaning: boolean; retries: number
  timer: (() => void) | undefined; timerToken: object
}
const TTL = 30_000, STOP_GRACE = 1_000

/** Own a short recording pause, independently of command execution and persisted choices. */
export function createLauncherCommandShortcutRecording(options: Options) {
  let slot: Recording | undefined, closed = false
  const report = (error: unknown): void => { try { options.onError?.(error) } catch { /* Reporting cannot grant recording authority. */ } }
  const check = (predicate: () => boolean): boolean => { try { return predicate() === true } catch { return false } }
  const available = () => !closed && check(options.isAvailable)
  const mayReceiveInput = (record: Recording): boolean => {
    try { return record.owner.isVisible() !== false }
    catch (error) { report(error); return true }
  }
  const sameOwner = (record: Recording, owner: LauncherActionOwner): boolean => owner.role === 'launcher'
    && owner.webContentsId === record.owner.owner.webContentsId && check(record.owner.isCurrent)
  const failure = (errors: readonly unknown[], message: string): unknown => errors.length === 1 ? errors[0] : new AggregateError(errors, message)
  const requireSuccess = (errors: readonly unknown[]): void => { if (errors.length) throw failure(errors, 'Shortcut recording cleanup could not be confirmed') }
  const cancelTimer = (record: Recording): void => {
    record.timerToken = {}
    const cancel = record.timer; record.timer = undefined
    try { cancel?.() } catch (error) { report(error) }
  }
  const arm = (record: Recording, run: () => void, delay: number): void => {
    cancelTimer(record)
    const token = record.timerToken, phase = record.phase
    const cancel = options.schedule(() => {
      if (slot !== record || record.timerToken !== token || record.phase !== phase) return
      record.timer = undefined; record.timerToken = {}; run()
    }, delay)
    if (typeof cancel !== 'function') throw Error('Recording timer is unavailable')
    if (slot === record && record.timerToken === token && record.phase === phase) record.timer = cancel
    else cancel()
  }
  const pauseBoth = (paused: boolean): unknown[] => {
    const errors: unknown[] = []
    try { options.pauseRoot(paused) } catch (error) { errors.push(error) }
    try { options.pauseCommands(paused) } catch (error) { errors.push(error) }
    return errors
  }
  const retry = (record: Recording, run: () => void): void => {
    if (slot !== record || record.retries >= 3) return
    const delay = 250 * 2 ** record.retries++
    try { arm(record, run, delay) } catch (error) { report(error) }
  }
  const cleanup = (record: Recording): unknown[] => {
    if (slot !== record || record.cleaning) return []
    record.controller.abort(); cancelTimer(record); record.phase = 'cleanup'
    record.cleaning = true
    let errors: unknown[]
    try { errors = record.pauseAttempted ? pauseBoth(false) : [] }
    finally { record.cleaning = false }
    if (!errors.length) slot = undefined
    else {
      report(failure(errors, 'Shortcut recording restoration failed'))
      retry(record, () => { cleanup(record) })
    }
    return errors
  }
  const hideThenCleanup = (record: Recording): unknown[] => {
    if (slot !== record) return []
    if (mayReceiveInput(record)) {
      try {
        record.owner.hide()
        if (slot !== record) return [] // A synchronous hide callback may already have retired it.
        if (mayReceiveInput(record)) throw Error('Recording window could not be hidden')
      } catch (error) {
        report(error); retry(record, () => { hideThenCleanup(record) }); return [error]
      }
    }
    return cleanup(record)
  }
  const stop = (record: Recording, reason: UserRaycastCommandShortcutRecordingView['reason']): void => {
    if (slot !== record) return
    record.controller.abort()
    if (record.acquiring) return // Finish the synchronous pair before rolling either owner back.
    if (record.phase === 'cleanup') { cleanup(record); return }
    if (record.phase === 'preparing' || !mayReceiveInput(record)) { cleanup(record); return }
    if (!check(record.owner.isCurrent)) {
      cancelTimer(record); record.phase = 'stopping'; hideThenCleanup(record); return
    }
    if (record.phase === 'stopping') return
    cancelTimer(record); record.phase = 'stopping'
    const view = snapshotUserRaycastCommandShortcutRecordingView({ type: 'stop', requestId: record.request.requestId, nonce: record.nonce, reason })
    if (!view) throw Error('Invalid recording stop')
    try { record.owner.send(view) } catch (error) { report(error) }
    if (slot !== record || record.phase !== 'stopping') return // A same-document ACK may be synchronous in adapters.
    try { arm(record, () => { hideThenCleanup(record) }, STOP_GRACE) }
    catch (error) { report(error); hideThenCleanup(record) }
  }
  const revalidate = (): void => {
    const record = slot
    if (!record || record.cleaning) return
    if (record.phase === 'cleanup') { cleanup(record); return }
    if (!check(record.owner.isCurrent) || !check(record.owner.isVisible)) { stop(record, 'closed'); return }
    if (!check(record.owner.isFocused)) { stop(record, 'blurred'); return }
    if (!available() || record.target && !check(record.target)) stop(record, 'changed')
  }
  const now = (): number => {
    const value = options.now()
    if (!Number.isSafeInteger(value) || value < 0) throw Error('Recording clock is unavailable')
    return value
  }
  const preparing = (record: Recording): boolean => slot === record && record.phase === 'preparing' && !record.controller.signal.aborted
    && available() && check(record.owner.isCurrent) && check(record.owner.isVisible) && check(record.owner.isFocused)
  const prepare = async (record: Recording): Promise<() => boolean> => {
    const signal = record.controller.signal
    let abort!: () => void
    const cancelled = new Promise<never>((_resolve, reject) => {
      abort = () => reject(Error('Recording preparation ended'))
      if (signal.aborted) abort()
      else signal.addEventListener('abort', abort, { once: true })
    })
    try {
      if (signal.aborted) return await cancelled
      return await Promise.race([options.prepare(record.request, () => preparing(record), signal), cancelled])
    } finally { signal.removeEventListener('abort', abort) }
  }
  return Object.freeze({
    begin: async (owner: LauncherCommandShortcutRecordingOwner, value: unknown): Promise<UserRaycastCommandShortcutRecordingLease> => {
      const request = snapshotUserRaycastCommandShortcutRecordingStart(value)
      if (!request || owner.owner.role !== 'launcher' || !Number.isSafeInteger(owner.owner.webContentsId) || owner.owner.webContentsId <= 0) throw Error('Invalid recording request')
      revalidate()
      if (slot || !available() || !check(owner.isCurrent) || !check(owner.isVisible) || !check(owner.isFocused)) throw Error('Shortcut recording is unavailable')
      const nonce = options.nonce()
      const lease = snapshotUserRaycastCommandShortcutRecordingLease({ ...request, nonce, expiresAt: now() + TTL })
      if (!lease) throw Error('Recording lease is unavailable')
      const record: Recording = { request, nonce, owner, phase: 'preparing', controller: new AbortController(), target: undefined, lease,
        pauseAttempted: false, acquiring: false, cleaning: false, retries: 0, timer: undefined, timerToken: {} }
      slot = record
      try {
        arm(record, () => { stop(record, 'expired') }, TTL)
        record.target = await prepare(record)
        if (typeof record.target !== 'function' || !preparing(record) || !check(record.target) || !preparing(record)) throw Error('The recording target changed')
        if (now() >= lease.expiresAt) throw Error('Recording expired during preparation')
        record.pauseAttempted = record.acquiring = true
        let errors: unknown[]
        try { errors = pauseBoth(true) } finally { record.acquiring = false }
        if (errors.length) throw failure(errors, 'Shortcut recording could not pause')
        if (!preparing(record) || !check(record.target) || !preparing(record)) throw Error('The recording target changed')
        const remaining = lease.expiresAt - now()
        if (remaining <= 0) throw Error('Recording expired before it opened')
        record.phase = 'recording'
        arm(record, () => { stop(record, 'expired') }, remaining)
        if (slot !== record || record.phase !== 'recording' || record.controller.signal.aborted) throw Error('Recording ended before it opened')
        return lease
      } catch (error) {
        const errors = slot === record ? cleanup(record) : []
        throw errors.length ? new AggregateError([error, ...errors], 'Recording failed and restoration could not be confirmed') : error
      }
    },
    end: (owner: LauncherActionOwner, value: unknown): void => {
      const request = snapshotUserRaycastCommandShortcutRecordingEnd(value), record = slot
      if (!request) throw Error('Invalid recording completion')
      if (!record) { if (request.type === 'cancel') return; throw Error('Recording changed') }
      if (!sameOwner(record, owner) || request.requestId !== record.request.requestId) throw Error('Recording owner changed')
      if ('nonce' in request) {
        if (request.nonce !== record.nonce) throw Error('Recording changed')
      } else if (record.phase !== 'preparing') throw Error('A confirmed recording nonce is required')
      if (request.type === 'complete') {
        if (record.phase !== 'recording') throw Error('Recording changed')
        if (!record.lease || now() >= record.lease.expiresAt) { stop(record, 'expired'); throw Error('Recording expired') }
        revalidate()
        if (slot !== record || record.phase !== 'recording' || record.controller.signal.aborted) throw Error('The recording target changed')
      }
      if (record.acquiring) { record.controller.abort(); return }
      requireSuccess(cleanup(record))
    },
    ack: (owner: LauncherActionOwner, value: unknown): void => {
      const request = snapshotUserRaycastCommandShortcutRecordingAck(value), record = slot
      if (!request) throw Error('Invalid recording acknowledgement')
      if (!record) return
      if (!sameOwner(record, owner) || request.requestId !== record.request.requestId || request.nonce !== record.nonce || record.phase !== 'stopping') throw Error('Recording acknowledgement changed')
      requireSuccess(cleanup(record))
    },
    stopOwner: (owner: LauncherActionOwner, reason: UserRaycastCommandShortcutRecordingView['reason']): void => {
      const record = slot
      if (record && owner.role === 'launcher' && owner.webContentsId === record.owner.owner.webContentsId) stop(record, reason)
    },
    revalidate,
    close: async (): Promise<void> => {
      closed = true
      const record = slot
      if (!record) return
      record.controller.abort()
      if (record.acquiring) return
      if (record.phase === 'preparing' || record.phase === 'cleanup') { requireSuccess(cleanup(record)); return }
      stop(record, 'closed')
      requireSuccess(hideThenCleanup(record))
    },
  })
}
