import { snapshotUserRaycastHudRequest, USER_RAYCAST_HUD_LIMIT, USER_RAYCAST_HUD_PRESENTATION_MS, USER_RAYCAST_HUD_READING_MS, type UserRaycastHudPresentation, type UserRaycastHudPresenter } from './user-raycast-hud-contract.ts'
import type { UserRaycastFeedbackClock } from './user-raycast-toast-contract.ts'
import type { UserRaycastMessage } from './user-raycast-manager.ts'
import type { UserRaycastHudAppliedEvent } from './user-raycast-contract.ts'

type Entry = { revision: number; requestId: string; controller: AbortController; replied: boolean; finished?: true; stopped?: true; timer?: ReturnType<typeof setTimeout>; work?: Promise<void>; stopping?: Promise<void>; applying?: Promise<void>; confirmation?: { resolve: () => void; reject: (error: Error) => void; pop: boolean }; presentation?: UserRaycastHudPresentation }
/** A finite feedback adapter over the existing child pipe; it grants no native-action slot. */
export function createUserRaycastHudSession(options: {
  extensionId: string; sessionId: string; owner: Readonly<{ webContentsId: number }>; revision: () => number;
  current: () => boolean; visible: () => boolean; present?: UserRaycastHudPresenter; clock?: UserRaycastFeedbackClock;
  send: (frame: object) => void; emit: (message: UserRaycastMessage) => void;
  begin: () => void; end: () => void; onError: (error: unknown) => void;
  menu?: boolean; onPopToRoot?: () => void;
}) {
  const entries = new Map<string, Entry>()
  let sequence = 0, closed = false
  const setTimer = (callback: () => void, delay: number): ReturnType<typeof setTimeout> => options.clock ? options.clock.setTimer(callback, delay) : setTimeout(callback, delay)
  const clearTimer = (timer: ReturnType<typeof setTimeout>): void => { if (options.clock) options.clock.clearTimer(timer); else clearTimeout(timer) }
  const clearDeadline = (entry: Entry): void => { if (entry.timer !== undefined) { clearTimer(entry.timer); delete entry.timer } }
  const finish = (entry: Entry): void => {
    if (entries.get(entry.requestId) !== entry) return
    entry.controller.abort(Error('HUD closed'))
    // A dispatched UI change still needs its exact reply, even if its popup was cancelled.
    if (entry.confirmation && !closed) { entry.finished = true; return }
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
    if (!entry.confirmation || closed) clearDeadline(entry)
    entry.controller.abort(new Error('HUD presentation cancelled'))
    if (entry.stopping) return entry.stopping
    if (entry.stopped) return Promise.resolve()
    const presentation = entry.presentation
    if (!presentation) return Promise.resolve()
    entry.stopping = Promise.resolve().then(async () => {
      try { await presentation.close(); entry.stopped = true; finish(entry) }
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
    const deadline = setTimer(() => {
      if (entry.timer !== deadline || entries.get(entry.requestId) !== entry) return
      clearDeadline(entry)
      if (entry.confirmation) { reply(entry, false, Error('HUD close options timed out')); options.onError(Error('HUD close options were not confirmed')) }
      else if (current()) cancel(entry, Error('HUD presentation timed out'))
    }, USER_RAYCAST_HUD_PRESENTATION_MS)
    entry.timer = deadline
    entry.work = Promise.resolve().then(async () => {
      if (!current()) throw Error('HUD presentation is no longer current')
      if (!options.present) throw Error('HUD presentation is unavailable')
      const applyCloseOptions = (): Promise<void> => {
        if (entry.applying) return entry.applying
        entry.applying = (async () => {
          if (!current()) throw Error('HUD owner is no longer current')
          // An independent menu has no renderer root to clear or hide.
          if (options.menu || options.owner.webContentsId < 0) return
          const confirmation = Promise.withResolvers<void>()
          entry.confirmation = { resolve: () => confirmation.resolve(), reject: confirmation.reject, pop: request.options.popToRootType !== 'suspended' }
          const aborted = () => confirmation.reject(Error('HUD close options cancelled'))
          entry.controller.signal.addEventListener('abort', aborted, { once: true })
          try {
            options.emit({ type: 'hud-close', extensionId: options.extensionId, sessionId: options.sessionId, revision: entry.revision, hudRequestId: entry.requestId, hudOptions: request.options })
            await confirmation.promise
          } finally { entry.controller.signal.removeEventListener('abort', aborted) }
        })()
        return entry.applying
      }
      const presentation = await options.present(options.owner, Object.freeze({ ...request, origin: Object.freeze({ extensionId: options.extensionId, sessionId: options.sessionId, revision: entry.revision, requestId: entry.requestId }) }), current, entry.controller.signal, applyCloseOptions)
      if (!presentation || typeof presentation.close !== 'function' || !presentation.closed || typeof presentation.closed.then !== 'function') throw Error('Invalid HUD presentation')
      entry.presentation = presentation
      void presentation.closed.then(() => {
        reply(entry, false, Error('HUD closed before presentation'))
        entry.stopped = true; finish(entry)
      }, error => { options.onError(error) })
      if (presentation.shown !== undefined) {
        if (!presentation.shown || typeof presentation.shown.then !== 'function') throw Error('Invalid HUD shown receipt')
        const cancelled = Promise.withResolvers<never>(), abort = () => cancelled.reject(Error('HUD closed before presentation'))
        entry.controller.signal.addEventListener('abort', abort, { once: true })
        if (entry.controller.signal.aborted) abort()
        try { await Promise.race([presentation.shown, cancelled.promise]) }
        finally { entry.controller.signal.removeEventListener('abort', abort) }
      }
      if (!current()) {
        // close() waits for this work and owns its one cleanup attempt, including failure custody.
        if (!closed) { try { await stop(entry) } catch (error) { options.onError(error) } }
        return
      }
      clearDeadline(entry)
      if (presentation.readingMs !== undefined) {
        if (presentation.readingMs !== USER_RAYCAST_HUD_READING_MS) throw Error('Invalid HUD reading window')
        const reading = setTimer(() => { if (entry.timer === reading && entries.get(entry.requestId) === entry) void stop(entry).catch(options.onError) }, presentation.readingMs)
        entry.timer = reading
      }
      reply(entry, true)
    }).catch(async error => {
      reply(entry, false, error)
      if (entry.presentation) { if (!closed) { try { await stop(entry) } catch (cleanupError) { options.onError(cleanupError) } } }
      else finish(entry)
    })
    return true
  }
  return {
    receive,
    receiveApplied: (event: UserRaycastHudAppliedEvent): void => {
      const entry = entries.get(event.hudRequestId), confirmation = entry?.confirmation
      if (closed || !options.current() || !entry || !confirmation || event.sessionId !== options.sessionId || event.revision !== entry.revision) throw Error('HUD close receipt is stale or invalid')
      delete entry.confirmation
      if (event.disposition === 'discarded') confirmation.reject(Error('HUD close options were discarded'))
      else { if (confirmation.pop) options.onPopToRoot?.(); confirmation.resolve() }
      if (entry.finished) finish(entry)
    },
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
