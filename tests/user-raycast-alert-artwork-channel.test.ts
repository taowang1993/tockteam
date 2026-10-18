import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createUserRaycastReadChannel } from '../src/user-raycast-read.ts'

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

test('alert artwork requests resolve through the same pending alert read without settling it', async () => {
  const request = Object.freeze({ title: 'Confirm This?', icon: Object.freeze({ source: '/approved/asset.png' }) })
  const frames: object[] = [], calls: Array<{ request: unknown; signal: AbortSignal }> = []
  const channel = createUserRaycastReadChannel({ extensionId: 'sample-extension', sessionId: 'session-1', revision: () => 12 }, frame => frames.push(frame), {
    channel: 'alert', label: 'Confirmation Alert', isRequest: (value: unknown): value is typeof request => value === request,
    snapshot: (_captured: typeof request, value: unknown) => value === true ? true : undefined,
    resolveArtwork: async (captured: typeof request, signal: AbortSignal) => {
      calls.push({ request: captured, signal })
      return Object.freeze({ source: 'data:image/png;base64,AA==' })
    },
  } as any)
  const pending = channel.lookup(request)
  void pending.catch(() => {})
  const alertStart = frames[0] as Record<string, unknown>
  const artworkFrame = {
    type: 'alert-artwork-request', mode: 'dark', extensionId: 'sample-extension', sessionId: 'session-1', revision: 12,
    requestId: alertStart.requestId,
  }
  try {
    assert.equal(channel.receive(artworkFrame), true)
    channel.receive(artworkFrame)
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(calls.length, 1, 'duplicate artwork requests coalesce')
    assert.strictEqual(calls[0]!.request, alertStart.request, 'artwork resolution uses the exact read request snapshot')
    assert.equal(calls[0]!.signal.aborted, false)
    assert.deepEqual(frames[1], {
      type: 'alert-artwork-result', extensionId: 'sample-extension', sessionId: 'session-1', revision: 12,
      requestId: alertStart.requestId, succeeded: true, result: { source: 'data:image/png;base64,AA==' },
    })
    assert.equal(frames.length, 2, 'a coalesced duplicate receives no second response')
    let settled = false
    void pending.then(() => { settled = true }, () => { settled = true })
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(settled, false, 'only the ordinary alert result completes the caller')
    assert.equal(channel.receive({ type: 'alert-result', extensionId: 'sample-extension', sessionId: 'session-1', revision: 12,
      requestId: alertStart.requestId, succeeded: true, result: true }), true)
    assert.equal(await pending, true)
  } finally {
    channel.close()
  }
})

test('artwork uses the exact displayed theme and cannot switch that theme within one question', async () => {
  const frames: any[] = [], modes: unknown[] = []
  const channel = createUserRaycastReadChannel({ extensionId: 'theme-extension', sessionId: 'theme-session', revision: () => 2 }, frame => frames.push(frame), {
    channel: 'alert', label: 'Confirmation', isRequest: (value: unknown): value is object => !!value && typeof value === 'object', snapshot: (_request: object, value: unknown) => value,
    resolveArtwork: async (_request: object, _signal: AbortSignal, mode: unknown) => { modes.push(mode); return 'theme artwork' },
  } as any)
  const pending = channel.lookup({ icon: { light: 'good.svg', dark: 'missing.svg' } })
  void pending.catch(() => {})
  const frame = { type: 'alert-artwork-request', extensionId: 'theme-extension', sessionId: 'theme-session', revision: 2, requestId: frames[0].requestId, mode: 'light' }
  try {
    assert.doesNotThrow(() => channel.receive(frame))
    await new Promise(resolve => setImmediate(resolve))
    assert.deepEqual(modes, ['light'])
    assert.throws(() => channel.receive({ ...frame, mode: 'dark' }), /theme|mode|unowned|invalid/iu)
    assert.throws(() => channel.receive({ ...frame, mode: 'system' }), /theme|mode|unowned|invalid/iu)
    assert.deepEqual(modes, ['light'])
    channel.receive({ type: 'alert-result', extensionId: 'theme-extension', sessionId: 'theme-session', revision: 2, requestId: frames[0].requestId, succeeded: true, result: false })
    assert.equal(await pending, false)
  } finally { channel.close() }
})

test('artwork frames validate full ownership and shape before calling the resolver', async () => {
  const request = Object.freeze({ title: 'Confirm This?', icon: Object.freeze({ source: 'approved-asset' }) })
  const frames: object[] = [], calls: unknown[] = []
  const channel = createUserRaycastReadChannel({ extensionId: 'sample-extension', sessionId: 'session-2', revision: () => 7 }, frame => frames.push(frame), {
    channel: 'alert', label: 'Confirmation Alert', isRequest: (value: unknown): value is typeof request => !!value && typeof value === 'object',
    snapshot: (_captured: typeof request, value: unknown) => value === true ? true : undefined,
    resolveArtwork: async (captured: unknown, _signal: AbortSignal) => { calls.push(captured); return 'inert-artwork' },
  } as any)
  const pending = channel.lookup(request)
  void pending.catch(() => {})
  const started = frames[0] as Record<string, unknown>
  const valid = { type: 'alert-artwork-request', mode: 'dark', extensionId: 'sample-extension', sessionId: 'session-2', revision: 7, requestId: started.requestId }
  const accessor = { ...valid }
  Object.defineProperty(accessor, 'requestId', { enumerable: true, get: () => started.requestId })
  const symbolic = { ...valid, [Symbol('untrusted')]: true }
  const inherited = Object.assign(Object.create({ inherited: true }), valid)
  const malformed = [
    { ...valid, extensionId: 'foreign-extension' }, { ...valid, sessionId: 'foreign-session' },
    { ...valid, revision: 8 }, { ...valid, revision: -1 }, { ...valid, requestId: 'alert-2' },
    { ...valid, requestId: 'alert-01' }, { ...valid, extra: true }, inherited, accessor, symbolic,
  ]
  try {
    for (const frame of malformed) assert.throws(() => channel.receive(frame), /unowned|invalid|confirmation alert/iu)
    assert.equal(calls.length, 0)
    assert.equal(frames.length, 1)
    assert.equal(channel.receive(valid), true)
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(calls.length, 1)
    assert.equal(channel.receive({ type: 'alert-result', extensionId: 'sample-extension', sessionId: 'session-2', revision: 7,
      requestId: started.requestId, succeeded: true, result: true }), true)
    assert.equal(await pending, true)
  } finally { channel.close() }
})

test('alert retirement aborts active artwork work and suppresses late resolution', async () => {
  const resolver = deferred<unknown>(), request = Object.freeze({ title: 'Needs Artwork', icon: 'asset' }), frames: object[] = []
  const calls: Array<{ signal: AbortSignal; request: unknown }> = []
  const channel = createUserRaycastReadChannel({ extensionId: 'sample-extension', sessionId: 'session-3', revision: () => 3 }, frame => frames.push(frame), {
    channel: 'alert', label: 'Confirmation Alert', isRequest: (value: unknown): value is typeof request => value === request,
    snapshot: (_captured: typeof request, value: unknown) => value === true ? true : undefined,
    resolveArtwork: (captured: unknown, signal: AbortSignal) => { calls.push({ request: captured, signal }); return resolver.promise },
  } as any)
  const pending = channel.lookup(request)
  void pending.catch(() => {})
  const started = frames[0] as Record<string, unknown>
  try {
    assert.equal(channel.receive({ type: 'alert-artwork-request', mode: 'dark', extensionId: 'sample-extension', sessionId: 'session-3', revision: 3, requestId: started.requestId }), true)
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(calls.length, 1)
    assert.equal(calls[0]!.signal.aborted, false)
    assert.equal(channel.receive({ type: 'alert-result', extensionId: 'sample-extension', sessionId: 'session-3', revision: 3,
      requestId: started.requestId, succeeded: true, result: true }), true)
    assert.equal(await pending, true)
    assert.equal(calls[0]!.signal.aborted, true)
    resolver.resolve('late artwork')
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(frames.length, 1, 'late artwork work has no response channel after alert retirement')
  } finally { channel.close() }
})

test('closing a read aborts artwork work and ignores its late rejection', async () => {
  const resolver = deferred<unknown>(), request = Object.freeze({ title: 'Close Me', icon: 'asset' }), frames: object[] = []
  let signal: AbortSignal | undefined
  const channel = createUserRaycastReadChannel({ extensionId: 'sample-extension', sessionId: 'session-4', revision: () => 4 }, frame => frames.push(frame), {
    channel: 'alert', label: 'Confirmation Alert', isRequest: (value: unknown): value is typeof request => value === request,
    snapshot: (_captured: typeof request, value: unknown) => value === true ? true : undefined,
    resolveArtwork: (_captured: unknown, capturedSignal: AbortSignal) => { signal = capturedSignal; return resolver.promise },
  } as any)
  const pending = channel.lookup(request)
  void pending.catch(() => {})
  const started = frames[0] as Record<string, unknown>
  channel.receive({ type: 'alert-artwork-request', mode: 'dark', extensionId: 'sample-extension', sessionId: 'session-4', revision: 4, requestId: started.requestId })
  await new Promise(resolve => setImmediate(resolve))
  channel.close()
  await assert.rejects(pending, /closed/u)
  assert.equal(signal?.aborted, true)
  resolver.reject(new Error('late provider error'))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(frames.length, 1)
})

test('late artwork requests for a retired well-formed alert are ignored', async () => {
  const request = Object.freeze({ title: 'Retired', icon: 'asset' }), frames: object[] = []
  let resolveCalls = 0
  const channel = createUserRaycastReadChannel({ extensionId: 'sample-extension', sessionId: 'session-5', revision: () => 5 }, frame => frames.push(frame), {
    channel: 'alert', label: 'Confirmation Alert', isRequest: (value: unknown): value is typeof request => value === request,
    snapshot: (_captured: typeof request, value: unknown) => value === true ? true : undefined,
    resolveArtwork: async () => { resolveCalls++; return 'art' },
  } as any)
  const pending = channel.lookup(request)
  void pending.catch(() => {})
  const started = frames[0] as Record<string, unknown>
  channel.receive({ type: 'alert-result', extensionId: 'sample-extension', sessionId: 'session-5', revision: 5,
    requestId: started.requestId, succeeded: true, result: true })
  assert.equal(await pending, true)
  assert.equal(channel.receive({ type: 'alert-artwork-request', mode: 'dark', extensionId: 'sample-extension', sessionId: 'session-5', revision: 5, requestId: started.requestId }), true)
  assert.equal(resolveCalls, 0)
  assert.equal(frames.length, 1)
  channel.close()
})

test('artwork failures and unbounded payloads return only the fixed safe error', async () => {
  const request = Object.freeze({ title: 'Safe Failure', icon: 'asset' })
  for (const resolveArtwork of [
    async () => { throw new Error('/private/Users/example/secret.png') },
    async () => undefined,
    async () => 'x'.repeat(512 * 1024 + 1),
    async () => { const cycle: { self?: unknown } = {}; cycle.self = cycle; return cycle },
  ]) {
    const frames: object[] = [], channel = createUserRaycastReadChannel({ extensionId: 'sample-extension', sessionId: 'bounded', revision: () => 9 }, frame => frames.push(frame), {
      channel: 'alert', label: 'Confirmation Alert', isRequest: (value: unknown): value is typeof request => value === request,
      snapshot: (_captured: typeof request, value: unknown) => value === true ? true : undefined,
      resolveArtwork,
    } as any)
    const pending = channel.lookup(request)
    void pending.catch(() => {})
    const started = frames[0] as Record<string, unknown>
    try {
      assert.equal(channel.receive({ type: 'alert-artwork-request', mode: 'dark', extensionId: 'sample-extension', sessionId: 'bounded', revision: 9, requestId: started.requestId }), true)
      await new Promise(resolve => setImmediate(resolve))
      assert.deepEqual(frames[1], { type: 'alert-artwork-result', extensionId: 'sample-extension', sessionId: 'bounded', revision: 9,
        requestId: started.requestId, succeeded: false, message: 'Confirmation artwork failed' })
      assert.equal(JSON.stringify(frames).includes('/private/Users/example/secret.png'), false)
      channel.receive({ type: 'alert-result', extensionId: 'sample-extension', sessionId: 'bounded', revision: 9,
        requestId: started.requestId, succeeded: true, result: true })
      assert.equal(await pending, true)
    } finally { channel.close() }
  }
})

test('the artwork hook is refused on a non-alert read channel', () => {
  assert.throws(() => createUserRaycastReadChannel({ extensionId: 'sample-extension', sessionId: 'other', revision: () => 1 }, () => {}, {
    channel: 'clipboard', label: 'Clipboard Read', isRequest: (value: unknown): value is object => !!value && typeof value === 'object',
    snapshot: (_request: object, value: unknown) => value,
    resolveArtwork: async () => 'unsupported',
  } as any), /confirmation channel/u)
})

test('the original alert deadline still aborts artwork work and does not renew on artwork requests', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const resolver = deferred<unknown>(), request = Object.freeze({ title: 'Timed Artwork', icon: 'asset' }), frames: object[] = []
  let signal: AbortSignal | undefined
  const channel = createUserRaycastReadChannel({ extensionId: 'sample-extension', sessionId: 'deadline', revision: () => 2 }, frame => frames.push(frame), {
    channel: 'alert', label: 'Confirmation Alert', timeoutMs: 60000, isRequest: (value: unknown): value is typeof request => value === request,
    snapshot: (_captured: typeof request, value: unknown) => value === true ? true : undefined,
    resolveArtwork: (_captured: typeof request, capturedSignal: AbortSignal) => { signal = capturedSignal; return resolver.promise },
  } as any)
  const pending = channel.lookup(request)
  void pending.catch(() => {})
  const started = frames[0] as Record<string, unknown>
  try {
    assert.equal(channel.receive({ type: 'alert-artwork-request', mode: 'dark', extensionId: 'sample-extension', sessionId: 'deadline', revision: 2, requestId: started.requestId }), true)
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(signal?.aborted, false)
    t.mock.timers.tick(59999)
    assert.equal(frames.length, 1)
    t.mock.timers.tick(1)
    await assert.rejects(pending, /timed out/u)
    assert.equal(signal?.aborted, true)
    assert.deepEqual(frames[1], { type: 'alert-cancel', extensionId: 'sample-extension', sessionId: 'deadline', revision: 2, requestId: started.requestId })
    resolver.resolve('too late')
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(frames.length, 2)
  } finally { channel.close(); t.mock.timers.reset() }
})

test('artwork requests share the existing eight pending alert reads and do not create another slot', async () => {
  const request = Object.freeze({ title: 'Capacity', icon: 'asset' }), frames: object[] = []
  const channel = createUserRaycastReadChannel({ extensionId: 'sample-extension', sessionId: 'capacity', revision: () => 5 }, frame => frames.push(frame), {
    channel: 'alert', label: 'Confirmation Alert', isRequest: (value: unknown): value is typeof request => value === request,
    snapshot: (_captured: typeof request, value: unknown) => value === true ? true : undefined,
    resolveArtwork: async () => 'art',
  } as any)
  const pending = Array.from({ length: 8 }, () => channel.lookup(request))
  for (const promise of pending) void promise.catch(() => {})
  assert.equal(frames.length, 8)
  await assert.rejects(channel.lookup(request), /busy/u)
  const first = frames[0] as Record<string, unknown>
  assert.equal(channel.receive({ type: 'alert-artwork-request', mode: 'dark', extensionId: 'sample-extension', sessionId: 'capacity', revision: 5, requestId: first.requestId }), true)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(frames.length, 9, 'artwork response uses the existing channel and request slot')
  channel.close()
  for (const promise of pending) await assert.rejects(promise, /closed/u)
})
