import { snapshotUserRaycastHudOptions, type UserRaycastHudOptions } from './user-raycast-hud-contract.ts'

type CloseReceipt = Readonly<{ sessionId: string; revision: number; requestId: string; disposition: 'applied' | 'discarded' }>

/** A dispatched renderer change keeps its receipt custody even after its caller cancels. */
export function createUserRaycastCloseReceipt(options: {
  sessionId: string; revision: number; requestId: string; options: UserRaycastHudOptions;
  signal: AbortSignal; current: () => boolean; onApplied: (options: UserRaycastHudOptions) => void;
}) {
  const identity = { sessionId: options.sessionId, revision: options.revision, requestId: options.requestId }
  const snapshot = snapshotUserRaycastHudOptions(options.options), result = Promise.withResolvers<void>()
  let pending = true
  // Cancellation may arrive before the caller attaches its await.
  void result.promise.catch(() => {})
  const abort = (): void => {
    options.signal.removeEventListener('abort', abort)
    result.reject(Error('Window transition was cancelled'))
  }
  options.signal.addEventListener('abort', abort, { once: true })
  if (options.signal.aborted) abort()
  return {
    promise: result.promise,
    get pending(): boolean { return pending },
    receiveApplied: (event: CloseReceipt): void => {
      if (!pending) throw Error('Window receipt is already settled')
      if (!options.current() || event.sessionId !== identity.sessionId || event.revision !== identity.revision || event.requestId !== identity.requestId
        || event.disposition !== 'applied' && event.disposition !== 'discarded') throw Error('Window receipt identity is no longer current')
      pending = false; options.signal.removeEventListener('abort', abort)
      if (event.disposition === 'discarded') { result.reject(Error('Window transition was discarded')); return }
      try { options.onApplied(snapshot); result.resolve() } catch (error) { result.reject(error) }
    },
    // The containing session calls this only after its authority has been revoked or the receipt settled.
    dispose: (): void => {
      if (!pending) return
      pending = false; options.signal.removeEventListener('abort', abort)
      result.reject(Error('Window receipt was disposed'))
    },
  }
}
