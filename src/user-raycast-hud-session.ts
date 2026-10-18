import { snapshotUserRaycastHudRequest, USER_RAYCAST_HUD_LIMIT, USER_RAYCAST_HUD_PRESENTATION_MS, type UserRaycastHudPresentation, type UserRaycastHudPresenter } from './user-raycast-hud-contract.ts'
import type { UserRaycastFeedbackClock } from './user-raycast-toast-contract.ts'
import type { UserRaycastMessage } from './user-raycast-manager.ts'

type Entry = { revision: number; requestId: string; controller: AbortController; replied: boolean; timer?: ReturnType<typeof setTimeout>; work?: Promise<void>; stopping?: Promise<void>; presentation?: UserRaycastHudPresentation }
/** A finite feedback adapter over the existing child pipe; it grants no native-action slot. */
export function createUserRaycastHudSession(options: {
  extensionId: string; sessionId: string; owner: Readonly<{ webContentsId: number }>; revision: () => number;
  current: () => boolean; visible: () => boolean; present?: UserRaycastHudPresenter; clock?: UserRaycastFeedbackClock;
  send: (frame: object) => void; emit: (message: UserRaycastMessage) => void;
  begin: () => void; end: () => void; onError: (error: unknown) => void;
}) {
  const entries = new Map<string, Entry>()
  let sequence = 0, closed = false
  const setTimer = (callback: () => void, delay: number): ReturnType<typeof setTimeout> => options.clock ? options.clock.setTimer(callback, delay) : setTimeout(callback, delay)
  const clearTimer = (timer: ReturnType<typeof setTimeout>): void => { if (options.clock) options.clock.clearTimer(timer); else clearTimeout(timer) }
  const clearDeadline = (entry: Entry): void => { if (entry.timer !== undefined) { clearTimer(entry.timer); delete entry.timer } }
  const finish = (entry: Entry): void => {
    if (entries.get(entry.requestId) !== entry) return
    clearDeadline(entry); entries.delete(entry.requestId); options.end()
  }
  const reply = (entry: Entry, succeeded: boolean, error?: unknown): void => {
    if (entry.replied || closed || !options.current()) return
    entry.replied = true
    try {
      options.send({ type: 'hud-result', extensionId: options.extensionId, sessionId: options.sessionId, revision: entry.revision, requestId: entry.requestId, succeeded,
        ...(succeeded ? { result: null } : { message: error instanceof Error ? error.message.slice(0, 512) : 'HUD presentation failed' }) })
    } catch (error) { options.onError(error) }
  }
  const stop = (entry: Entry): Promise<void> => {
    clearDeadline(entry); entry.controller.abort(new Error('HUD presentation cancelled'))
    if (entry.stopping) return entry.stopping
    const presentation = entry.presentation
    if (!presentation) return Promise.resolve()
    entry.stopping = Promise.resolve().then(async () => {
      try { await presentation.close(); finish(entry) }
      finally { delete entry.stopping }
    })
    return entry.stopping
  }
  const cancel = (entry: Entry, error: Error): void => {
    reply(entry, false, error)
    void stop(entry).catch(options.onError)
  }
  const receive = (value: any): boolean => {
    if (value?.type !== 'hud-presentation' && value?.type !== 'hud-cancel') return false
    const requestSequence = typeof value.requestId === 'string' && /^hud-[1-9]\d{0,15}$/.test(value.requestId) ? Number(value.requestId.slice(4)) : NaN
    if (closed || value.extensionId !== options.extensionId || value.sessionId !== options.sessionId || !Number.isSafeInteger(requestSequence)
      || !Number.isSafeInteger(value.revision) || value.revision < 0) throw Error('Unowned HUD request')
    if (value.type === 'hud-cancel') {
      const entry = entries.get(value.requestId)
      if (Object.keys(value).sort().join(',') !== 'extensionId,requestId,revision,sessionId,type' || requestSequence > sequence || entry && entry.revision !== value.revision) throw Error('Unowned HUD cancellation')
      if (entry) cancel(entry, Error('HUD presentation cancelled'))
      return true
    }
    const request = snapshotUserRaycastHudRequest(value.request)
    if (Object.keys(value).sort().join(',') !== 'extensionId,request,requestId,revision,sessionId,type' || !request || requestSequence !== sequence + 1 || value.revision !== Math.max(0, options.revision())) throw Error('Unowned HUD request')
    sequence = requestSequence
    const entry: Entry = { revision: value.revision, requestId: value.requestId, controller: new AbortController(), replied: false }
    if (!options.visible()) { reply(entry, true); return true }
    if (entries.size >= USER_RAYCAST_HUD_LIMIT) { reply(entry, false, Error('HUD presentation is busy')); return true }
    entries.set(entry.requestId, entry); options.begin()
    // This inert admission frame preserves feedback ordering; only the presenter can confirm display.
    options.emit({ type: 'toast', extensionId: options.extensionId, sessionId: options.sessionId, revision: entry.revision, title: request.title, message: '', style: 'success', feedbackKind: 'hud' })
    const current = () => !closed && options.current() && entries.get(entry.requestId) === entry && !entry.controller.signal.aborted
    entry.timer = setTimer(() => { if (current()) cancel(entry, Error('HUD presentation timed out')) }, USER_RAYCAST_HUD_PRESENTATION_MS)
    entry.work = Promise.resolve().then(async () => {
      if (!current()) throw Error('HUD presentation is no longer current')
      if (!options.present) throw Error('HUD presentation is unavailable')
      const presentation = await options.present(options.owner, Object.freeze({ ...request, origin: Object.freeze({ extensionId: options.extensionId, sessionId: options.sessionId, revision: entry.revision, requestId: entry.requestId }) }), current, entry.controller.signal)
      if (!presentation || typeof presentation.close !== 'function' || !presentation.closed || typeof presentation.closed.then !== 'function') throw Error('Invalid HUD presentation')
      entry.presentation = presentation
      if (!current()) {
        // close() waits for this work and owns its one cleanup attempt, including failure custody.
        if (!closed) { try { await stop(entry) } catch (error) { options.onError(error) } }
        return
      }
      clearDeadline(entry)
      void presentation.closed.then(() => finish(entry), error => { options.onError(error) })
      reply(entry, true)
    }).catch(async error => {
      reply(entry, false, error)
      if (entry.presentation) { try { await stop(entry) } catch (cleanupError) { options.onError(cleanupError) } }
      else finish(entry)
    })
    return true
  }
  return {
    receive,
    get busy(): boolean { return entries.size > 0 },
    expire: (): void => { for (const entry of entries.values()) cancel(entry, Error('HUD feedback window expired')) },
    close: async (): Promise<void> => {
      closed = true
      const owned = [...entries.values()]
      for (const entry of owned) { clearDeadline(entry); entry.controller.abort(new Error('Extension closed')) }
      await Promise.all(owned.map(entry => entry.work))
      const results = await Promise.allSettled([...entries.values()].map(entry => stop(entry)))
      const errors = results.filter((result): result is PromiseRejectedResult => result.status === 'rejected').map(result => result.reason)
      if (errors.length) throw new AggregateError(errors, 'HUD cleanup could not be confirmed')
      for (const entry of [...entries.values()]) finish(entry)
    },
  }
}
