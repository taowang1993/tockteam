import { snapshotUserRaycastAlertRequest, type UserRaycastAlertRequest } from './user-raycast-alert-contract.ts'
import { snapshotUserRaycastAlertArtwork, type UserRaycastAlertArtwork } from './user-raycast-alert-artwork-contract.ts'
import { snapshotUserRaycastAlertChoice } from './user-raycast-alert-choice.ts'
import { USER_RAYCAST_ALERT_ANSWER_MS, USER_RAYCAST_ALERT_LIMIT, type UserRaycastAlertChoices, type UserRaycastAlertPresentation, type UserRaycastAlertPresenter } from './user-raycast-alert-presentation.ts'
import type { UserRaycastFeedbackClock } from './user-raycast-toast-contract.ts'

type Entry = { request: UserRaycastAlertRequest; revision: number; requestId: string; controller: AbortController; queued: boolean; replied: boolean; started?: true; providerDone?: true; timer?: ReturnType<typeof setTimeout>; work?: Promise<void>; presentation?: UserRaycastAlertPresentation; stopping?: Promise<void>; stopped?: true; cleanupFailed?: true; cleanupError?: unknown; artwork?: PromiseWithResolvers<UserRaycastAlertArtwork> & { mode: 'light' | 'dark'; settled?: true } }

/** One finite question lane on the existing child pipe. It never acquires a native-effect actor. */
export function createUserRaycastAlertSession(options: {
  extensionId: string; command: string; digest: string; sessionId: string; owner: Readonly<{ webContentsId: number }>;
  revision: () => number; current: () => boolean; canPresent: () => boolean; present?: UserRaycastAlertPresenter;
  choices?: UserRaycastAlertChoices; clock?: UserRaycastFeedbackClock;
  send: (frame: object) => void; begin: () => void; end: () => void; onError: (error: unknown) => void;
}) {
  const entries = new Map<string, Entry>()
  let sequence = 0, closed = false, active: Entry | undefined, closing: Promise<void> | undefined
  const setTimer = (callback: () => void, delay: number): ReturnType<typeof setTimeout> => options.clock ? options.clock.setTimer(callback, delay) : setTimeout(callback, delay)
  const clearDeadline = (entry: Entry): void => {
    if (entry.timer === undefined) return
    if (options.clock) options.clock.clearTimer(entry.timer); else clearTimeout(entry.timer)
    delete entry.timer
  }
  const current = (entry: Entry): boolean => !closed && options.current() && entries.get(entry.requestId) === entry && !entry.controller.signal.aborted
  const report = (error: unknown): void => { if (!closed) options.onError(error) }
  const reply = (entry: Entry, succeeded: boolean, value: unknown): void => {
    if (entry.replied || closed || !options.current()) return
    entry.replied = true
    try {
      options.send({ type: 'alert-result', extensionId: options.extensionId, sessionId: options.sessionId, revision: entry.revision, requestId: entry.requestId, succeeded,
        ...(succeeded ? { result: value } : { message: value instanceof Error ? value.message.slice(0, 512) : 'Confirmation failed' }) })
    } catch (error) { report(error) }
  }
  const finish = (entry: Entry): void => {
    if (entries.get(entry.requestId) !== entry) return
    clearDeadline(entry); entries.delete(entry.requestId)
    if (active === entry) active = undefined
    entry.controller.abort(Error('Confirmation closed'))
    options.end()
    pump()
  }
  // A failed close retains the exact handle. Only a later explicit close() may retry it.
  const stop = (entry: Entry, retry = false): Promise<void> => {
    if (entry.stopping) return entry.stopping
    if (entry.stopped || !entry.presentation) return Promise.resolve()
    if (entry.cleanupFailed && !retry) return Promise.reject(entry.cleanupError)
    const presentation = entry.presentation
    entry.stopping = Promise.resolve().then(async () => {
      try {
        await presentation.close(); await presentation.closed
        entry.stopped = true; delete entry.cleanupFailed; delete entry.cleanupError
      } catch (error) { entry.cleanupFailed = true; entry.cleanupError = error; throw error }
      finally { delete entry.stopping }
    })
    return entry.stopping
  }
  const resolveArtwork = (entry: Entry, mode: 'light' | 'dark'): Promise<UserRaycastAlertArtwork> => {
    if (!current(entry) || active !== entry || !options.canPresent() || entry.request.icon === undefined) return Promise.reject(Error('Confirmation artwork is no longer current'))
    if (mode !== 'light' && mode !== 'dark') return Promise.reject(Error('Invalid confirmation artwork theme'))
    if (entry.artwork) return entry.artwork.mode === mode ? entry.artwork.promise : Promise.reject(Error('Confirmation artwork theme changed'))
    const waiting = { ...Promise.withResolvers<UserRaycastAlertArtwork>(), mode }; entry.artwork = waiting
    const abort = (): void => waiting.reject(Error('Confirmation artwork cancelled'))
    entry.controller.signal.addEventListener('abort', abort, { once: true })
    const remove = (): void => entry.controller.signal.removeEventListener('abort', abort)
    void waiting.promise.then(remove, remove)
    try { options.send({ type: 'alert-artwork-request', extensionId: options.extensionId, sessionId: options.sessionId, revision: entry.revision, requestId: entry.requestId, mode }) }
    catch { waiting.reject(Error('Confirmation artwork is unavailable')) }
    return waiting.promise
  }
  const remembered = (request: UserRaycastAlertRequest): boolean | undefined => {
    if (!request.rememberUserChoice) return undefined
    if (!options.choices) throw Error('Remembered confirmations are unavailable')
    const choice = options.choices.get(request)
    if (choice !== undefined && typeof choice !== 'boolean') throw Error('Invalid remembered confirmation')
    return choice
  }
  const run = async (entry: Entry): Promise<void> => {
    try {
      if (!current(entry) || !options.canPresent() || !options.present) throw Error('Confirmation is unavailable or no longer current')
      // A preceding question may have stored an answer after this one joined the queue.
      // Consult the same command binding again so a reset also invalidates the pending lookup.
      if (entry.queued && entry.request.rememberUserChoice) {
        const choice = remembered(entry.request)
        if (!current(entry)) throw Error('Confirmation is no longer current')
        if (choice !== undefined) {
          entry.providerDone = true
          reply(entry, true, choice)
          return
        }
      }
      const presentation = await options.present(options.owner, Object.freeze({ ...entry.request, origin: Object.freeze({ extensionId: options.extensionId, command: options.command, digest: options.digest, sessionId: options.sessionId, revision: entry.revision, requestId: entry.requestId }),
        ...(entry.request.icon === undefined ? {} : { resolveArtwork: (mode: 'light' | 'dark') => resolveArtwork(entry, mode) }) }), () => current(entry), entry.controller.signal)
      entry.providerDone = true
      if (!presentation || typeof presentation.close !== 'function' || !presentation.closed || typeof presentation.closed.then !== 'function') throw Error('Invalid confirmation presentation')
      entry.presentation = presentation
      void presentation.closed.catch(() => {})
      if (!presentation.result || typeof presentation.result.then !== 'function') throw Error('Invalid confirmation result')
      // An uncooperative result cannot prevent cancellation from reaching the owned close handle.
      const cancelled = Promise.withResolvers<never>(), abort = () => cancelled.reject(Error('Confirmation cancelled'))
      entry.controller.signal.addEventListener('abort', abort, { once: true })
      if (entry.controller.signal.aborted) abort()
      let answer: unknown
      try { answer = await Promise.race([presentation.result, cancelled.promise]) }
      finally { entry.controller.signal.removeEventListener('abort', abort) }
      const choice = snapshotUserRaycastAlertChoice(answer, entry.request.rememberUserChoice)
      if (!current(entry)) throw Error('Confirmation is no longer current')
      await stop(entry)
      if (!current(entry)) throw Error('Confirmation is no longer current')
      if (choice.remember) options.choices!.set(entry.request, choice.confirmed)
      if (!current(entry)) throw Error('Confirmation is no longer current')
      reply(entry, true, choice.confirmed)
    } catch (error) {
      entry.providerDone = true
      reply(entry, false, error)
      if (entry.presentation && !entry.stopped && !entry.cleanupFailed) {
        try { await stop(entry) } catch (cleanupError) { report(cleanupError) }
      } else if (entry.cleanupFailed) report(entry.cleanupError)
    } finally {
      if (entry.stopped || entry.providerDone && !entry.presentation) finish(entry)
    }
  }
  function pump(): void {
    if (closed || active) return
    const entry = [...entries.values()].find(value => !value.started)
    if (!entry) return
    active = entry; entry.started = true
    entry.work = Promise.resolve().then(() => run(entry))
  }
  const cancel = (entry: Entry, error: Error): void => {
    reply(entry, false, error); clearDeadline(entry); entry.controller.abort(error)
    if (!entry.started) finish(entry)
  }
  return {
    receive: (value: unknown): boolean => {
      if (!value || typeof value !== 'object' || !['alert-presentation', 'alert-cancel', 'alert-artwork-result'].includes(Object.getOwnPropertyDescriptor(value, 'type')?.value)) return false
      if (Array.isArray(value) || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) throw Error('Invalid confirmation frame')
      const frame = Object.create(null) as Record<string, unknown>
      for (const key of Reflect.ownKeys(value)) {
        const property = Object.getOwnPropertyDescriptor(value, key)
        if (typeof key !== 'string' || !property?.enumerable || !Object.hasOwn(property, 'value')) throw Error('Invalid confirmation frame')
        frame[key] = property.value
      }
      const requestSequence = typeof frame.requestId === 'string' && /^alert-[1-9]\d{0,15}$/.test(frame.requestId) ? Number(frame.requestId.slice(6)) : NaN
      if (closed || frame.extensionId !== options.extensionId || frame.sessionId !== options.sessionId || !Number.isSafeInteger(requestSequence)
        || !Number.isSafeInteger(frame.revision) || (frame.revision as number) < 0) throw Error('Unowned confirmation request')
      if (frame.type === 'alert-artwork-result') {
        const entry = entries.get(frame.requestId as string)
        const expected = frame.succeeded === true ? 'extensionId,requestId,result,revision,sessionId,succeeded,type' : 'extensionId,message,requestId,revision,sessionId,succeeded,type'
        if (Object.keys(frame).sort().join(',') !== expected || typeof frame.succeeded !== 'boolean' || requestSequence > sequence
          || entry && entry.revision !== frame.revision || !frame.succeeded && (typeof frame.message !== 'string' || frame.message.length > 512)) throw Error('Unowned confirmation artwork')
        if (!entry || !current(entry)) return true
        if (!entry.artwork) throw Error('Unowned confirmation artwork')
        if (entry.artwork.settled) return true
        entry.artwork.settled = true
        try {
          if (!frame.succeeded) throw Error('Confirmation artwork failed')
          entry.artwork.resolve(snapshotUserRaycastAlertArtwork(frame.result))
        } catch { entry.artwork.reject(Error('Invalid confirmation artwork')) }
        return true
      }
      if (frame.type === 'alert-cancel') {
        const entry = entries.get(frame.requestId as string)
        if (Object.keys(frame).sort().join(',') !== 'extensionId,requestId,revision,sessionId,type' || requestSequence > sequence || entry && entry.revision !== frame.revision) throw Error('Unowned confirmation cancellation')
        if (entry) cancel(entry, Error('Confirmation cancelled'))
        return true
      }
      const request = snapshotUserRaycastAlertRequest(frame.request)
      if (Object.keys(frame).sort().join(',') !== 'extensionId,request,requestId,revision,sessionId,type' || requestSequence !== sequence + 1 || frame.revision !== Math.max(0, options.revision())) throw Error('Unowned confirmation request')
      sequence = requestSequence
      const entry: Entry = { request, revision: frame.revision as number, requestId: frame.requestId as string, controller: new AbortController(), queued: entries.size > 0, replied: false }
      if (entries.size >= USER_RAYCAST_ALERT_LIMIT) { reply(entry, false, Error('Confirmation is busy')); return true }
      try {
        const choice = remembered(request)
        if (choice !== undefined) { reply(entry, true, choice); return true }
        if (!options.current() || !options.canPresent() || !options.present) throw Error('Confirmation is unavailable or no longer current')
      } catch (error) { reply(entry, false, error); return true }
      entries.set(entry.requestId, entry)
      const timer = setTimer(() => { if (entry.timer === timer && entries.get(entry.requestId) === entry) cancel(entry, Error('Confirmation timed out')) }, USER_RAYCAST_ALERT_ANSWER_MS)
      entry.timer = timer; options.begin(); pump()
      return true
    },
    get busy(): boolean { return entries.size > 0 },
    expire: (): void => { for (const entry of entries.values()) cancel(entry, Error('Confirmation window expired')) },
    close: (): Promise<void> => {
      if (closing) return closing
      const retry = closed
      closed = true
      const owned = [...entries.values()]
      for (const entry of owned) { clearDeadline(entry); entry.controller.abort(Error('Extension closed')); if (!entry.started) finish(entry) }
      closing = (async () => {
        await Promise.all(owned.map(entry => entry.work))
        const results = await Promise.allSettled([...entries.values()].map(async entry => { await stop(entry, retry); finish(entry) }))
        const errors = results.filter((result): result is PromiseRejectedResult => result.status === 'rejected').map(result => result.reason)
        if (errors.length === 1) throw errors[0]
        if (errors.length) throw new AggregateError(errors, 'Confirmation cleanup could not be confirmed')
      })().finally(() => { closing = undefined })
      return closing
    },
  }
}
