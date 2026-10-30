import type { LauncherPreloadBridge } from './launcher-preload-bridge.ts'
import { userRaycastCommandShortcutKey } from './user-raycast-command-shortcut-key.ts'
import { snapshotUserRaycastCommandShortcutRecordingLease, snapshotUserRaycastCommandShortcutRecordingStart, snapshotUserRaycastCommandShortcutRecordingView,
  type UserRaycastCommandShortcutRecordingLease, type UserRaycastCommandShortcutRecordingStart } from './user-raycast-command-shortcut-recording-contract.ts'

export type UserRaycastShortcutRecordingBridge = Pick<LauncherPreloadBridge, 'userRaycastCommandShortcutRecordingBegin'
  | 'userRaycastCommandShortcutRecordingEnd' | 'userRaycastCommandShortcutRecordingAck' | 'onUserRaycastCommandShortcutRecordingView'>
type Target = Readonly<{ key: string; id: string; digest: string; command: string; previousAccelerator: string
  isCurrent: () => boolean; draft: (accelerator: string) => void; message: (text: string, failed: boolean) => void
  isCancelTarget: (target: EventTarget | null) => boolean }>
type Session = { target: Target; request: UserRaycastCommandShortcutRecordingStart; lease?: UserRaycastCommandShortcutRecordingLease
  phase: 'starting' | 'recording' | 'finishing'; hint: string; held: Set<string>; candidate?: string; timer?: number }
const CANCELED = 'Recording canceled. Your draft is unchanged.'
const FAILED = 'Recording could not be confirmed. Your draft is still here. Try again.'

/** Capture only this document's keys during an explicitly acknowledged, bounded Host lease. */
export function createUserRaycastShortcutRecorder(document: Document, bridge: UserRaycastShortcutRecordingBridge, onChange: () => void) {
  const window = document.defaultView
  if (!window) throw Error('Recording window is unavailable')
  let session: Session | undefined, disposed = false
  const current = (record: Session) => {
    try { return !disposed && session === record && !document.hidden && record.target.isCurrent() }
    catch { return false }
  }
  const clearTimer = (record: Session) => { if (record.timer !== undefined) window.clearTimeout(record.timer); delete record.timer }
  const disarm = () => { document.removeEventListener('keydown', keydown, true); document.removeEventListener('keyup', keyup, true) }
  const finish = (record: Session, message?: string, failed = false) => {
    if (session !== record) return
    disarm(); clearTimer(record); session = undefined
    if (message) record.target.message(message, failed)
    onChange()
  }
  const withdraw = (record: Session, lease = record.lease) => {
    const request = lease ? { type: 'cancel' as const, requestId: record.request.requestId, nonce: lease.nonce }
      : { type: 'cancel' as const, requestId: record.request.requestId }
    try { void Promise.resolve(bridge.userRaycastCommandShortcutRecordingEnd(request)).catch(() => {}) }
    catch { /* Host expiry and checked owned hiding remain the fallback if withdrawal is unavailable. */ }
  }
  const cancel = (message = CANCELED) => {
    const record = session
    if (!record) return
    disarm(); withdraw(record); finish(record, message)
  }
  const expire = (record: Session, delay: number) => {
    clearTimer(record)
    record.timer = window.setTimeout(() => { if (session === record) cancel('Recording timed out. Your draft is unchanged.') }, delay)
  }
  const consume = (event: KeyboardEvent, prevent = true) => { if (prevent) event.preventDefault(); event.stopImmediatePropagation() }
  const keyID = (event: KeyboardEvent) => event.code || event.key
  const complete = (record: Session) => {
    if (!current(record) || !record.lease || !record.candidate) { cancel(); return }
    disarm(); record.phase = 'finishing'; record.hint = 'Finishing Recording'; onChange()
    const accelerator = record.candidate
    void Promise.resolve().then(() => {
      if (!current(record)) throw Error('Recording changed')
      return bridge.userRaycastCommandShortcutRecordingEnd({ type: 'complete', requestId: record.request.requestId, nonce: record.lease!.nonce, accelerator })
    }).then(() => {
      if (!current(record)) { if (session === record) cancel(); return }
      finish(record)
      record.target.draft(accelerator)
      record.target.message('Shortcut recorded. Select Save Shortcut to apply it.', false)
    }, () => { if (session === record) { withdraw(record); finish(record, FAILED, true) } })
  }
  function keydown(event: KeyboardEvent): void {
    const record = session
    if (!record || record.phase === 'finishing') return
    if (!current(record)) { cancel(); return }
    const bare = !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey
    if (event.key === 'Tab' && !event.metaKey && !event.ctrlKey && !event.altKey) { consume(event, false); return }
    consume(event)
    if (bare && (event.key === 'Escape' || (event.key === 'Enter' || event.key === ' ') && record.target.isCancelTarget(event.target))) { cancel(); return }
    if (record.phase !== 'recording') return
    record.held.add(keyID(event))
    if (record.candidate || event.repeat || event.isComposing || event.keyCode === 229 || event.getModifierState('AltGraph')) return
    const accelerator = userRaycastCommandShortcutKey(event)
    if (!accelerator) return
    record.candidate = accelerator; record.hint = `${accelerator}. Release all keys to finish recording.`; onChange()
  }
  function keyup(event: KeyboardEvent): void {
    const record = session
    if (!record || record.phase === 'finishing') return
    if (!current(record)) { cancel(); return }
    consume(event)
    if (record.phase !== 'recording') return
    record.held.delete(keyID(event))
    if (record.candidate && record.held.size === 0 && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) complete(record)
  }
  const unsubscribe = bridge.onUserRaycastCommandShortcutRecordingView(raw => {
    const view = snapshotUserRaycastCommandShortcutRecordingView(raw), record = session
    if (!view || !record || view.requestId !== record.request.requestId || record.lease && view.nonce !== record.lease.nonce) return
    disarm()
    // Stop acknowledgement is independent of whether this editor's target is still current.
    try { void Promise.resolve(bridge.userRaycastCommandShortcutRecordingAck({ requestId: view.requestId, nonce: view.nonce })).catch(() => {}) }
    catch { /* The Host keeps its pause until acknowledgement or checked hiding succeeds. */ }
    finish(record, view.reason === 'expired' ? 'Recording timed out. Your draft is unchanged.' : CANCELED)
  })
  const hidden = () => { if (document.hidden) cancel() }
  const pagehide = () => cancel()
  const blur = (event: Event) => { if (event.target === window) cancel() }
  document.addEventListener('visibilitychange', hidden)
  window.addEventListener('pagehide', pagehide)
  window.addEventListener('blur', blur)
  return {
    get active() { return session !== undefined },
    state: () => session && { key: session.target.key, phase: session.phase, hint: session.hint },
    start(target: Target) {
      if (disposed || session || document.hidden || !target.isCurrent()) return
      const bytes = window.crypto.getRandomValues(new Uint8Array(16)), requestId = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
      const request = snapshotUserRaycastCommandShortcutRecordingStart({ requestId, id: target.id, digest: target.digest, command: target.command, previousAccelerator: target.previousAccelerator })
      if (!request) return
      const record: Session = { target, request, phase: 'starting', hint: 'Starting Recording', held: new Set() }
      session = record; document.addEventListener('keydown', keydown, true); document.addEventListener('keyup', keyup, true)
      expire(record, 30_000); onChange()
      void Promise.resolve().then(() => {
        if (!current(record)) throw Error('Recording changed')
        return bridge.userRaycastCommandShortcutRecordingBegin(request)
      }).then(raw => {
        const lease = snapshotUserRaycastCommandShortcutRecordingLease(raw), now = Date.now()
        const matches = lease && (['requestId', 'id', 'digest', 'command', 'previousAccelerator'] as const).every(key => lease[key] === request[key])
          && now < lease.expiresAt && lease.expiresAt <= now + 30_000
        if (!current(record) || !matches) {
          if (lease?.requestId === request.requestId) withdraw(record, lease)
          if (session === record) finish(record, FAILED, true)
          return
        }
        record.lease = lease; record.phase = 'recording'; record.hint = 'Press a shortcut. Press Escape to cancel.'
        expire(record, lease.expiresAt - now); onChange()
      }, () => { if (session === record) { withdraw(record); finish(record, FAILED, true) } })
    },
    cancel,
    revalidate() { if (session && !current(session)) cancel() },
    dispose() {
      if (disposed) return
      disposed = true; cancel(); disarm()
      document.removeEventListener('visibilitychange', hidden); window.removeEventListener('pagehide', pagehide); window.removeEventListener('blur', blur)
      unsubscribe()
    },
  }
}
