type ReadOwner = Readonly<{ extensionId: string; sessionId: string; revision: () => number }>
type ArtworkMode = 'light' | 'dark'
type ReadCodec<Request> = Readonly<{ channel: 'internal' | 'application' | 'clipboard' | 'selection' | 'metadata' | 'launch' | 'hud' | 'alert' | 'preferences' | 'window' | 'oauth'; label: string; timeoutMs?: number; isRequest: (value: unknown) => value is Request; snapshot: (request: Request, value: unknown) => unknown; resolveArtwork?: (request: Request, signal: AbortSignal, mode: ArtworkMode) => Promise<unknown> }>
type PendingRead<Request> = { revision: number; request: Request; resolve: (value: unknown) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout>; removeAbort?: () => void; artwork?: { controller: AbortController; mode: ArtworkMode } }

/** Bounded private transport; codecs and Host owners admit each data operation, never a native-action slot. */
export function createUserRaycastReadChannel<Request extends object>(owner: ReadOwner, send: (frame: object) => void, codec: ReadCodec<Request>) {
  const { extensionId, sessionId, revision: currentRevision } = owner, { channel, label, isRequest, snapshot, resolveArtwork } = codec
  if (resolveArtwork !== undefined && (channel !== 'alert' || typeof resolveArtwork !== 'function')) throw Error('Artwork resolution requires the confirmation channel')
  const requestType = { internal: 'internal-open', application: 'application-lookup', clipboard: 'clipboard-read', selection: 'selection-read', metadata: 'command-metadata', launch: 'command-launch', hud: 'hud-presentation', alert: 'alert-presentation', preferences: 'preferences-open', window: 'window-close', oauth: 'oauth-credentials' }[channel]
  const timeoutMs = codec.timeoutMs ?? 10000
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 60000) throw Error('Invalid private request deadline')
  const identity = new RegExp(`^${channel}-[1-9]\\d{0,15}$`), sequenceOf = (value: string): number => Number(value.slice(channel.length + 1))
  let sequence = 0, closed = false
  const pending = new Map<string, PendingRead<Request>>()
  const close = (): void => {
    closed = true
    for (const waiting of pending.values()) { clearTimeout(waiting.timer); waiting.removeAbort?.(); waiting.artwork?.controller.abort(); waiting.reject(new Error(`${label} is closed`)) }
    pending.clear()
  }
  return {
    lookup: (request: Request, signal?: AbortSignal): Promise<unknown> => new Promise((resolve, reject) => {
      if (closed) throw new Error(`${label} is closed`)
      if (signal?.aborted) throw new Error(`${label} is no longer current`)
      if (!isRequest(request)) throw new Error(`Invalid ${label.toLowerCase()} request`)
      const captured = Object.freeze({ ...request }) as Request
      const checkAdmission = (): void => {
        if (closed) throw new Error(`${label} is closed`)
        if (signal?.aborted) throw new Error(`${label} is no longer current`)
        if (pending.size >= 8) throw new Error(`${label} is busy`)
      }
      checkAdmission()
      const current = currentRevision()
      // The owner can retire this read or start another during revision capture.
      checkAdmission()
      if (!Number.isSafeInteger(current) || current < -1 || !Number.isSafeInteger(sequence + 1)) throw new Error(`Invalid ${label.toLowerCase()} revision or sequence`)
      const requestId = `${channel}-${++sequence}`, revision = Math.max(0, current)
      const timer = setTimeout(() => {
        const waiting = pending.get(requestId)
        waiting?.removeAbort?.(); waiting?.artwork?.controller.abort(); pending.delete(requestId); reject(new Error(`${label} timed out`))
        try { send({ type: `${channel}-cancel`, extensionId, sessionId, revision, requestId }) }
        catch { close() }
      }, timeoutMs)
      const waiting: PendingRead<Request> = { revision, request: captured, resolve, reject, timer }
      pending.set(requestId, waiting)
      // Observe cancellation even when send delivers a result synchronously.
      if (signal) {
        const abort = (): void => {
          if (pending.get(requestId) !== waiting) return
          clearTimeout(timer); waiting.removeAbort?.(); waiting.artwork?.controller.abort(); pending.delete(requestId)
          reject(new Error(`${label} is no longer current`))
          try { send({ type: `${channel}-cancel`, extensionId, sessionId, revision, requestId }) }
          catch { close() }
        }
        waiting.removeAbort = () => signal.removeEventListener('abort', abort)
        signal.addEventListener('abort', abort, { once: true })
      }
      try { send({ type: requestType, extensionId, sessionId, revision, requestId, request: captured }) }
      catch { close() }
    }),
    receive: (value: unknown): boolean => {
      if (!value || typeof value !== 'object') return false
      const type = Object.getOwnPropertyDescriptor(value, 'type')?.value
      const artwork = resolveArtwork !== undefined && type === 'alert-artwork-request'
      if (type !== `${channel}-result` && !artwork) return false
      const frame = Object.create(null) as Record<string, unknown>, keys = Reflect.ownKeys(value)
      if (![Object.prototype, null].includes(Object.getPrototypeOf(value))) throw new Error(`Invalid ${label.toLowerCase()} result`)
      for (const key of keys) {
        const property = Object.getOwnPropertyDescriptor(value, key)
        if (typeof key !== 'string' || !property?.enumerable || !Object.hasOwn(property, 'value')) throw new Error(`Invalid ${label.toLowerCase()} result`)
        frame[key] = property.value
      }
      const expected = artwork ? 'extensionId,mode,requestId,revision,sessionId,type'
        : frame.succeeded === true ? 'extensionId,requestId,result,revision,sessionId,succeeded,type' : 'extensionId,message,requestId,revision,sessionId,succeeded,type'
      if (Object.keys(frame).sort().join(',') !== expected || artwork && frame.mode !== 'light' && frame.mode !== 'dark' || !artwork && typeof frame.succeeded !== 'boolean'
        || frame.extensionId !== extensionId || frame.sessionId !== sessionId || !Number.isSafeInteger(frame.revision) || (frame.revision as number) < 0
        || typeof frame.requestId !== 'string' || !identity.test(frame.requestId) || !Number.isSafeInteger(sequenceOf(frame.requestId)) || sequenceOf(frame.requestId) > sequence
        || !artwork && !frame.succeeded && (typeof frame.message !== 'string' || frame.message.length > 512)) throw new Error(`Unowned ${label.toLowerCase()} result`)
      const waiting = pending.get(frame.requestId)
      // A result can cross a timeout/close cancellation in the opposite pipe.
      if (!waiting) return true
      if (waiting.revision !== frame.revision) throw new Error(`Unowned ${label.toLowerCase()} result`)
      if (artwork) {
        if (waiting.artwork) {
          if (waiting.artwork.mode !== frame.mode) throw Error('Confirmation artwork theme changed')
          return true
        }
        const controller = new AbortController(), mode = frame.mode as ArtworkMode; waiting.artwork = { controller, mode }
        const current = (): boolean => !closed && !controller.signal.aborted && pending.get(frame.requestId as string) === waiting
        const respond = (payload: object): void => {
          if (!current()) return
          try { send({ type: 'alert-artwork-result', extensionId, sessionId, revision: waiting.revision, requestId: frame.requestId, ...payload }) }
          catch { close() }
        }
        // This follow-up uses the original admission deadline and captured request.
        // It cannot complete the confirmation or create another native-effect actor.
        void Promise.resolve().then(async () => {
          if (!current()) return
          const result = await resolveArtwork!(waiting.request, controller.signal, mode)
          if (!current()) return
          const encoded = JSON.stringify(result)
          if (encoded === undefined || new TextEncoder().encode(encoded).byteLength > 512 * 1024) throw Error('Invalid artwork payload')
          respond({ succeeded: true, result })
        }).catch(() => respond({ succeeded: false, message: 'Confirmation artwork failed' }))
        return true
      }
      waiting.artwork?.controller.abort()
      clearTimeout(waiting.timer); waiting.removeAbort?.(); pending.delete(frame.requestId)
      if (!frame.succeeded) waiting.reject(new Error(frame.message as string))
      else {
        try {
          const result = snapshot(waiting.request, frame.result)
          if (result === undefined) throw new Error('Invalid read payload')
          waiting.resolve(result)
        } catch { waiting.reject(new Error(`${label} returned invalid or oversized results`)) }
      }
      return true
    },
    close,
  }
}
