import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createUserRaycastAlertSession } from '../src/user-raycast-alert-session.ts'
import type { UserRaycastAlertPresentation, UserRaycastAlertPresenter } from '../src/user-raycast-alert-presentation.ts'
import type { UserRaycastAlertChoices, UserRaycastAlertOrigin } from '../src/user-raycast-alert-presentation.ts'
import type { UserRaycastAlertChoice } from '../src/user-raycast-alert-choice.ts'
import type { UserRaycastAlertRequest } from '../src/user-raycast-alert-contract.ts'
import type { UserRaycastFeedbackClock } from '../src/user-raycast-toast-contract.ts'

const flush = () => new Promise<void>(resolve => setImmediate(resolve))
type TimerId = ReturnType<typeof setTimeout>
type FakeTimer = { callback: () => void; delay: number; cleared: boolean; fired: boolean }
function fakeClock() {
  const timers: FakeTimer[] = []
  return {
    timers,
    clock: {
      setTimer(callback: () => void, delay: number) { const timer = { callback, delay, cleared: false, fired: false }; timers.push(timer); return timer as unknown as TimerId },
      clearTimer(id: TimerId) { (id as unknown as FakeTimer).cleared = true },
    } satisfies UserRaycastFeedbackClock,
    fire(timer: FakeTimer) { timer.fired = true; timer.callback() },
  }
}
function gate<T>() {
  const deferred = Promise.withResolvers<T>()
  return { promise: deferred.promise, resolve: deferred.resolve, reject: deferred.reject }
}
function presentation(options: { autoClose?: boolean; close?: () => void | Promise<void> } = {}) {
  const result = gate<UserRaycastAlertChoice>(), closed = gate<void>()
  let closes = 0
  const value: UserRaycastAlertPresentation = {
    result: result.promise,
    closed: closed.promise,
    close: async () => { closes++; await options.close?.(); if (options.autoClose !== false) closed.resolve() },
  }
  return { value, result, closed, closes: () => closes }
}
async function waitFor<T>(predicate: () => T | undefined | false): Promise<T> {
  const deadline = performance.now() + 2000
  while (performance.now() < deadline) {
    const value = predicate()
    if (value !== undefined && value !== false) return value
    await flush()
  }
  throw Error('Alert session observation timed out')
}
const request = (sequence: number, revision = 4, overrides: Record<string, unknown> = {}) => ({
  type: 'alert-presentation', extensionId: 'fixture-extension', sessionId: 'session-a', revision, requestId: `alert-${sequence}`,
  request: { title: `Confirm ${sequence}`, message: 'Review this change', primaryAction: { title: 'Proceed', style: 'destructive' }, dismissAction: { title: 'Cancel', style: 'cancel' }, rememberUserChoice: false },
  ...overrides,
})
const cancellation = (sequence: number, revision = 4, overrides: Record<string, unknown> = {}) => ({
  type: 'alert-cancel', extensionId: 'fixture-extension', sessionId: 'session-a', revision, requestId: `alert-${sequence}`, ...overrides,
})
const answer = (confirmed: boolean, remember = false): UserRaycastAlertChoice => ({ confirmed, remember })
const artwork = 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='
const artworkResult = (result: unknown, overrides = {}) => ({ type: 'alert-artwork-result', extensionId: 'fixture-extension', sessionId: 'session-a', revision: 4, requestId: 'alert-1', succeeded: true, result, ...overrides })

function harness(options: {
  revision?: () => number
  current?: () => boolean
  canPresent?: () => boolean
  present?: UserRaycastAlertPresenter | null
  choices?: UserRaycastAlertChoices
  send?: (frame: object) => void
  onBegin?: () => void
  onEnd?: () => void
} = {}) {
  const owner = Object.freeze({ webContentsId: 73 }), clock = fakeClock()
  const sent: object[] = [], errors: unknown[] = [], calls: Array<{ owner: Readonly<{ webContentsId: number }>; request: UserRaycastAlertRequest & { origin: UserRaycastAlertOrigin }; current: () => boolean; signal: AbortSignal }> = []
  let begins = 0, ends = 0
  const present: UserRaycastAlertPresenter | undefined = Object.hasOwn(options, 'present') ? options.present ?? undefined : async (actualOwner, actualRequest, current, signal) => {
    calls.push({ owner: actualOwner, request: actualRequest, current, signal })
    return presentation().value
  }
  const session = createUserRaycastAlertSession({
    extensionId: 'fixture-extension', command: 'remove', digest: 'a'.repeat(64), sessionId: 'session-a', owner,
    revision: options.revision ?? (() => 4), current: options.current ?? (() => true), canPresent: options.canPresent ?? (() => true),
    ...(present ? { present } : {}), clock: clock.clock, ...(options.choices ? { choices: options.choices } : {}),
    send: frame => { sent.push(frame); options.send?.(frame) }, begin: () => { begins++; options.onBegin?.() }, end: () => { ends++; options.onEnd?.() }, onError: error => errors.push(error),
  })
  return { owner, clock, sent, errors, calls, session, begins: () => begins, ends: () => ends }
}

test('a visible alert captures its exact owner, origin and admitted revision, then waits for answer and cleanup', async () => {
  const handle = presentation({ autoClose: false }), started = gate<void>()
  let revision = 4
  const f = harness({ revision: () => revision, present: async (owner, request, current, signal) => {
    f.calls.push({ owner, request, current, signal }); started.resolve(); return handle.value
  } })
  assert.equal(f.session.receive(request(1)), true)
  await started.promise
  const call = f.calls[0]!
  assert.equal(call.owner, f.owner)
  assert.equal(call.current(), true)
  assert.equal(call.signal.aborted, false)
  assert.deepEqual(call.request, {
    title: 'Confirm 1', message: 'Review this change', primaryAction: { title: 'Proceed', style: 'destructive' },
    dismissAction: { title: 'Cancel', style: 'cancel' }, rememberUserChoice: false,
    origin: { extensionId: 'fixture-extension', command: 'remove', digest: 'a'.repeat(64), sessionId: 'session-a', revision: 4, requestId: 'alert-1' },
  })
  assert.ok(Object.isFrozen(call.request)); assert.ok(Object.isFrozen(call.request.origin))
  assert.equal(f.sent.length, 0)
  revision = 5
  handle.result.resolve(answer(true))
  await waitFor(() => handle.closes() === 1)
  assert.equal(f.sent.length, 0, 'selection is not accepted until the dialog reports it closed')
  handle.closed.resolve()
  await waitFor(() => f.sent[0])
  assert.deepEqual(f.sent[0], { type: 'alert-result', extensionId: 'fixture-extension', sessionId: 'session-a', revision: 4, requestId: 'alert-1', succeeded: true, result: true })
  assert.equal(f.begins(), 1); assert.equal(f.ends(), 1); assert.equal(f.session.busy, false)
  await f.session.close()
  assert.deepEqual(f.errors, [])
})

test('alerts are presented FIFO and each request keeps its own captured revision', async () => {
  const first = presentation(), second = presentation(), calls: Array<{ request: UserRaycastAlertRequest & { origin: UserRaycastAlertOrigin }; signal: AbortSignal }> = []
  const f = harness({ present: async (_owner, actual, _current, signal) => { calls.push({ request: actual, signal }); return calls.length === 1 ? first.value : second.value } })
  f.session.receive(request(1)); f.session.receive(request(2))
  await waitFor(() => calls[0])
  assert.equal(calls.length, 1, 'only the FIFO head reaches the native presenter')
  assert.equal(f.session.busy, true)
  first.result.resolve(answer(true)); await waitFor(() => f.sent.some(frame => (frame as { requestId?: string }).requestId === 'alert-1'))
  await waitFor(() => calls[1])
  assert.equal(calls[1]!.request.origin.requestId, 'alert-2')
  assert.deepEqual(f.sent[0], { type: 'alert-result', extensionId: 'fixture-extension', sessionId: 'session-a', revision: 4, requestId: 'alert-1', succeeded: true, result: true })
  second.result.resolve(answer(false)); await waitFor(() => f.sent.length === 2)
  assert.deepEqual(f.sent[1], { type: 'alert-result', extensionId: 'fixture-extension', sessionId: 'session-a', revision: 4, requestId: 'alert-2', succeeded: true, result: false })
  await f.session.close()
  assert.equal(f.begins(), 2); assert.equal(f.ends(), 2)
})

test('artwork resolution is lazy, coalesced and bound to the admitted question without another deadline', async () => {
  const f = harness()
  try {
    f.session.receive(request(1, 4, { request: { ...request(1).request, icon: 'owned.gif' } }))
    const call = await waitFor(() => f.calls[0])
    const resolveArtwork = (call.request as any).resolveArtwork as ((mode: 'light' | 'dark') => Promise<unknown>) | undefined
    assert.equal(typeof resolveArtwork, 'function')
    assert.equal(f.sent.length, 0, 'admission and queueing perform no image work')
    const pending = resolveArtwork!('dark')
    assert.equal(resolveArtwork!('dark'), pending)
    assert.deepEqual(f.sent, [{ type: 'alert-artwork-request', mode: 'dark', extensionId: 'fixture-extension', sessionId: 'session-a', revision: 4, requestId: 'alert-1' }])
    assert.equal(f.clock.timers.length, 1)
    for (const override of [{ revision: 5 }, { sessionId: 'foreign' }, { requestId: 'alert-2' }, { extra: true }]) {
      assert.throws(() => f.session.receive(artworkResult(artwork, override)), /Unowned confirmation|Invalid confirmation/u)
    }
    assert.equal(f.session.receive(artworkResult({ source: { light: artwork, dark: artwork } })), true)
    const resolved = await pending
    assert.deepEqual(resolved, { source: { light: artwork, dark: artwork } })
    assert.ok(Object.isFrozen(resolved)); assert.ok(Object.isFrozen((resolved as any).source))
    assert.equal(f.sent.length, 1, 'artwork alone cannot answer the question')
    assert.equal(f.session.busy, true)
  } finally { await f.session.close() }
})

test('one question coalesces its artwork theme and preserves the original answer and cleanup lane', async () => {
  const handle = presentation(), f = harness({ present: async (owner, request, current, signal) => {
    f.calls.push({ owner, request, current, signal }); return handle.value
  } })
  try {
    f.session.receive(request(1, 4, { request: { ...request(1).request, icon: 'owned.gif' } }))
    const call = await waitFor(() => f.calls[0])
    const resolveArtwork = (call.request as any).resolveArtwork as (mode: string) => Promise<unknown>
    const first = resolveArtwork('dark')
    assert.strictEqual(resolveArtwork('dark'), first)
    await assert.rejects(resolveArtwork('light'), /theme changed/iu)
    await assert.rejects(resolveArtwork('sepia'), /invalid.*theme|theme changed/iu)
    assert.deepEqual(f.sent, [{ type: 'alert-artwork-request', mode: 'dark', extensionId: 'fixture-extension', sessionId: 'session-a', revision: 4, requestId: 'alert-1' }])
    assert.equal(f.clock.timers.length, 1, 'artwork mode attempts do not create another deadline')

    assert.equal(f.session.receive(artworkResult(artwork)), true)
    assert.deepEqual(await first, artwork)
    assert.equal(f.sent.filter((frame: any) => frame.type === 'alert-artwork-request').length, 1)
    handle.result.resolve(answer(true))
    const result = await waitFor(() => f.sent.find((frame: any) => frame.type === 'alert-result'))
    assert.deepEqual(result, { type: 'alert-result', extensionId: 'fixture-extension', sessionId: 'session-a', revision: 4, requestId: 'alert-1', succeeded: true, result: true })
    assert.equal(f.clock.timers[0]!.cleared, true)
    assert.equal(f.begins(), 1); assert.equal(f.ends(), 1); assert.equal(f.session.busy, false)
    await f.session.close()
  } finally { await f.session.close() }
})

test('artwork cancellation rejects its wait and late results cannot recreate a presentation', async () => {
  const f = harness()
  try {
    f.session.receive(request(1, 4, { request: { ...request(1).request, icon: 'owned.gif' } }))
    const call = await waitFor(() => f.calls[0])
    assert.equal(typeof (call.request as any).resolveArtwork, 'function')
    const pending = (call.request as any).resolveArtwork('dark') as Promise<unknown>
    f.session.receive(cancellation(1))
    await assert.rejects(pending, /cancel|closed|current/iu)
    assert.equal(f.session.receive(artworkResult(artwork)), true)
    await flush()
    assert.equal(f.calls.length, 1); assert.equal(f.session.busy, false)
    assert.equal(f.sent.filter((frame: any) => frame.type === 'alert-result').length, 1)
  } finally { await f.session.close() }
})

test('raw artwork locators and unsolicited artwork replies cannot cross the Host projection boundary', async () => {
  const f = harness()
  try {
    f.session.receive(request(1, 4, { request: { ...request(1).request, icon: 'owned.gif' } }))
    const call = await waitFor(() => f.calls[0])
    assert.equal(typeof (call.request as any).resolveArtwork, 'function')
    assert.throws(() => f.session.receive(artworkResult(artwork)), /Unowned confirmation/u)
    const pending = (call.request as any).resolveArtwork('dark') as Promise<unknown>
    assert.equal(f.session.receive(artworkResult('https://private.invalid/image.png')), true)
    await assert.rejects(pending, /artwork/iu)
    assert.equal(f.sent.filter((frame: any) => frame.type === 'alert-result').length, 0)
  } finally { await f.session.close() }
})

test('remembered true and false choices answer without native UI and preserve false distinctly', async () => {
  const choices: boolean[] = [], requested: UserRaycastAlertRequest[] = [], presentations: unknown[] = []
  const provider: UserRaycastAlertChoices = {
    get: value => { requested.push(value); return value.title === 'Remembered False' ? false : value.title === 'Remembered True' ? true : undefined },
    set: (_value, value) => { choices.push(value) },
  }
  const f = harness({ choices: provider, present: async (...args) => { presentations.push(args); return presentation().value } })
  f.session.receive(request(1, 4, { request: { title: 'Remembered False', message: '', primaryAction: { title: 'OK', style: 'default' }, dismissAction: { title: 'Cancel', style: 'cancel' }, rememberUserChoice: true } }))
  f.session.receive(request(2, 4, { request: { title: 'Remembered True', message: '', primaryAction: { title: 'OK', style: 'default' }, dismissAction: { title: 'Cancel', style: 'cancel' }, rememberUserChoice: true } }))
  await waitFor(() => f.sent.length === 2)
  assert.deepEqual(f.sent.map(frame => (frame as { result?: boolean }).result), [false, true])
  assert.equal(presentations.length, 0)
  assert.equal(f.begins(), 0); assert.equal(f.ends(), 0); assert.deepEqual(choices, [])
  assert.deepEqual(requested.map(value => value.title), ['Remembered False', 'Remembered True'])
  await f.session.close()
})

test('a remembered choice is stored only after the dialog closes and is still current', async () => {
  const handle = presentation({ autoClose: false }), stored: boolean[] = [], events: string[] = []
  const choices: UserRaycastAlertChoices = { get: () => undefined, set: (_request, value) => { events.push('stored'); stored.push(value) } }
  const f = harness({ choices, present: async () => handle.value, onEnd: () => events.push('end'), send: () => events.push('reply') })
  f.session.receive(request(1, 4, { request: { title: 'Remember Me', message: '', primaryAction: { title: 'Yes', style: 'default' }, dismissAction: { title: 'No', style: 'cancel' }, rememberUserChoice: true } }))
  await flush()
  handle.result.resolve(answer(false, true))
  await waitFor(() => handle.closes() === 1)
  assert.deepEqual(stored, [])
  handle.closed.resolve()
  await waitFor(() => stored.length === 1)
  assert.deepEqual(stored, [false])
  assert.deepEqual(events, ['stored', 'reply', 'end'])
  await f.session.close()
})

test('remembering requires a choice provider, while non-presentable requests fail instead of returning false', async () => {
  let calls = 0
  const f = harness({ present: async () => { calls++; return presentation().value } })
  f.session.receive(request(1, 4, { request: { title: 'Needs Storage', message: '', primaryAction: { title: 'OK', style: 'default' }, dismissAction: { title: 'Cancel', style: 'cancel' }, rememberUserChoice: true } }))
  const missingStore = await waitFor(() => f.sent[0]) as Record<string, unknown>
  assert.equal(missingStore.succeeded, false); assert.match(String(missingStore.message), /remembered confirmations are unavailable/iu)
  assert.equal(calls, 0)
  await f.session.close()

  const unavailable = harness({ canPresent: () => false, present: async () => { calls++; return presentation().value } })
  unavailable.session.receive(request(1))
  const denied = await waitFor(() => unavailable.sent[0]) as Record<string, unknown>
  assert.equal(denied.succeeded, false); assert.equal(denied.result, undefined)
  assert.equal(calls, 0); assert.equal(unavailable.begins(), 0); assert.equal(unavailable.ends(), 0)
  await unavailable.session.close()

  const noPresenter = harness({ present: null })
  noPresenter.session.receive(request(1))
  const missing = await waitFor(() => noPresenter.sent[0]) as Record<string, unknown>
  assert.equal(missing.succeeded, false); assert.equal(missing.result, undefined)
  await noPresenter.session.close()
})

test('strict presentation and cancellation frames reject foreign, stale, reordered, or extra data', async () => {
  const f = harness({ present: async () => presentation().value })
  assert.equal(f.session.receive({ type: 'other' }), false)
  for (const invalid of [
    { ...request(1), extensionId: 'foreign' }, { ...request(1), sessionId: 'foreign' }, { ...request(1), revision: 3 },
    { ...request(2) }, { ...request(1), injected: true }, { ...request(1), request: { title: 'Missing actions' } },
    { ...request(1), request: { ...request(1).request, extra: true } },
  ]) assert.throws(() => f.session.receive(invalid), /Unowned confirmation|Invalid confirmation|Invalid alert/u)
  f.session.receive(request(1))
  await flush()
  for (const invalid of [
    { ...cancellation(1), injected: true }, cancellation(1, 3), cancellation(2), { ...cancellation(1), extensionId: 'foreign' },
  ]) assert.throws(() => f.session.receive(invalid), /Unowned confirmation|Invalid confirmation|Invalid alert/u)
  f.session.receive(cancellation(1))
  const result = await waitFor(() => f.sent[0]) as Record<string, unknown>
  assert.equal(result.succeeded, false)
  await f.session.close()
})

test('queued cancellation removes only that entry and never presents it later', async () => {
  const first = presentation(), started = gate<void>(), calls: string[] = []
  const f = harness({ present: async (_owner, actual) => { calls.push(actual.origin.requestId); started.resolve(); return first.value } })
  f.session.receive(request(1)); f.session.receive(request(2)); await started.promise
  f.session.receive(cancellation(2))
  const cancelled = await waitFor(() => f.sent.find(frame => (frame as { requestId?: string }).requestId === 'alert-2')) as Record<string, unknown>
  assert.equal(cancelled.succeeded, false); assert.match(String(cancelled.message), /cancel/u)
  first.result.resolve(answer(true))
  await waitFor(() => f.sent.some(frame => (frame as { requestId?: string }).requestId === 'alert-1'))
  assert.deepEqual(calls, ['alert-1'])
  assert.equal(f.sent.length, 2); assert.equal(f.session.busy, false)
  await f.session.close()
})

test('active cancellation revokes immediately but retains custody of a late presenter handle', async () => {
  const delayed = gate<UserRaycastAlertPresentation>(), started = gate<AbortSignal>(), handle = presentation()
  const f = harness({ present: async (_owner, _request, _current, signal) => { started.resolve(signal); return delayed.promise } })
  f.session.receive(request(1)); const signal = await started.promise
  f.session.receive(cancellation(1))
  const reply = await waitFor(() => f.sent[0]) as Record<string, unknown>
  assert.equal(reply.succeeded, false); assert.match(String(reply.message), /cancel/u)
  assert.equal(signal.aborted, true); assert.equal(f.session.busy, true); assert.equal(f.ends(), 0)
  delayed.resolve(handle.value)
  await waitFor(() => handle.closes() === 1)
  assert.equal(f.session.busy, false); assert.equal(f.ends(), 1)
  assert.equal(f.sent.length, 1, 'late handle resolution cannot send a second reply')
  await f.session.close()
})

test('the fixed answer deadline starts at admission and expires queued entries too', async () => {
  const first = presentation(), calls: string[] = []
  const f = harness({ present: async (_owner, actual) => { calls.push(actual.origin.requestId); return first.value } })
  f.session.receive(request(1)); f.session.receive(request(2))
  await waitFor(() => calls.length === 1)
  assert.equal(f.clock.timers.length, 2)
  assert.ok(f.clock.timers.every(timer => timer.delay === 60_000))
  f.clock.fire(f.clock.timers[1]!)
  const timeout = await waitFor(() => f.sent.find(frame => (frame as { requestId?: string }).requestId === 'alert-2')) as Record<string, unknown>
  assert.equal(timeout.succeeded, false); assert.match(String(timeout.message), /timed out|timeout/u)
  assert.deepEqual(calls, ['alert-1'])
  first.result.resolve(answer(true))
  await waitFor(() => f.sent.some(frame => (frame as { requestId?: string }).requestId === 'alert-1'))
  assert.equal(f.session.busy, false)
  await f.session.close()
  assert.ok(f.clock.timers.every(timer => timer.cleared))
})

test('timeout aborts active presentation and closes a handle that resolves later', async () => {
  const delayed = gate<UserRaycastAlertPresentation>(), started = gate<AbortSignal>(), handle = presentation()
  const f = harness({ present: async (_owner, _request, _current, signal) => { started.resolve(signal); return delayed.promise } })
  f.session.receive(request(1)); const signal = await started.promise
  const deadline = f.clock.timers[0]!
  f.clock.fire(deadline)
  const reply = await waitFor(() => f.sent[0]) as Record<string, unknown>
  assert.equal(reply.succeeded, false); assert.match(String(reply.message), /timed out|timeout/u)
  assert.equal(signal.aborted, true); assert.equal(f.session.busy, true)
  delayed.resolve(handle.value)
  await waitFor(() => handle.closes() === 1)
  assert.equal(f.session.busy, false); assert.equal(f.ends(), 1); assert.equal(f.sent.length, 1)
  await f.session.close()
})

test('invalid native answers are rejected and never persisted as remembered choices', async () => {
  const handle = presentation(), stored: boolean[] = []
  const choices: UserRaycastAlertChoices = { get: () => undefined, set: (_request, value) => stored.push(value) }
  const f = harness({ choices, present: async () => handle.value })
  f.session.receive(request(1, 4, { request: { title: 'Invalid Choice', message: '', primaryAction: { title: 'Yes', style: 'default' }, dismissAction: { title: 'No', style: 'cancel' }, rememberUserChoice: true } }))
  await flush()
  handle.result.resolve({ confirmed: 'yes', remember: true } as unknown as UserRaycastAlertChoice)
  const reply = await waitFor(() => f.sent[0]) as Record<string, unknown>
  assert.equal(reply.succeeded, false); assert.equal(reply.result, undefined)
  assert.deepEqual(stored, [])
  await waitFor(() => handle.closes() === 1)
  assert.equal(f.ends(), 1)
  await f.session.close()
})

test('failed first cleanup retains custody until a separate close retry confirms destruction', async () => {
  let attempts = 0
  const handle = presentation({ close: () => { if (++attempts === 1) throw Error('Native close refused') } })
  const f = harness({ present: async () => handle.value })
  f.session.receive(request(1)); await flush()
  handle.result.resolve(answer(true))
  const reply = await waitFor(() => f.sent[0]) as Record<string, unknown>
  assert.equal(reply.succeeded, false)
  assert.equal(attempts, 1, 'answer handling makes one cleanup attempt and does not hide an automatic retry')
  assert.equal(f.session.busy, true); assert.equal(f.ends(), 0)
  await assert.rejects(f.session.close(), /Native close refused/u)
  assert.equal(attempts, 1, 'the first explicit close reports retained cleanup custody without retrying it')
  await f.session.close()
  assert.equal(attempts, 2); assert.equal(f.session.busy, false); assert.equal(f.ends(), 1)
  assert.equal(handle.closes(), 2)
})

test('concurrent close calls share the same cleanup attempt and release activity once', async () => {
  const gateClose = gate<void>(); let attempts = 0
  const handle = presentation({ close: async () => { attempts++; await gateClose.promise } })
  const f = harness({ present: async () => handle.value })
  f.session.receive(request(1)); await flush()
  const first = f.session.close(), second = f.session.close()
  await flush()
  assert.equal(attempts, 1)
  assert.equal(f.session.busy, true); assert.equal(f.ends(), 0)
  gateClose.resolve()
  await Promise.all([first, second])
  assert.equal(attempts, 1); assert.equal(handle.closes(), 1)
  assert.equal(f.session.busy, false); assert.equal(f.ends(), 1)
})

test('stale owners cannot publish an answer and explicit close still cleans their handle', async () => {
  let current = true
  const handle = presentation()
  const f = harness({ current: () => current, present: async () => handle.value })
  f.session.receive(request(1)); await flush()
  current = false
  handle.result.resolve(answer(true))
  await waitFor(() => handle.closes() === 1)
  assert.equal(f.sent.length, 0)
  assert.equal(f.session.busy, false); assert.equal(f.ends(), 1)
  await f.session.close()
  assert.equal(handle.closes(), 1)
})

test('eight live and queued questions consume the cap while a ninth is refused as busy', async () => {
  const handles: ReturnType<typeof presentation>[] = [], calls: string[] = []
  const f = harness({ present: async (_owner, actual) => { calls.push(actual.origin.requestId); const handle = presentation(); handles.push(handle); return handle.value } })
  for (let sequence = 1; sequence <= 8; sequence++) assert.equal(f.session.receive(request(sequence)), true)
  assert.equal(f.session.receive(request(9)), true)
  const busy = await waitFor(() => f.sent.find(frame => (frame as { requestId?: string }).requestId === 'alert-9')) as Record<string, unknown>
  assert.equal(busy.succeeded, false); assert.match(String(busy.message), /busy/u)
  await waitFor(() => calls.length === 1)
  assert.equal(f.session.busy, true); assert.equal(f.begins(), 8); assert.equal(f.ends(), 0)
  assert.deepEqual(calls, ['alert-1'])
  await f.session.close()
  assert.equal(f.session.busy, false); assert.equal(f.ends(), 8)
  assert.ok(f.clock.timers.every(timer => timer.cleared))
})

test('send failures are reported and do not skip owned dialog cleanup', async () => {
  const handle = presentation()
  const f = harness({ present: async () => handle.value, send: () => { throw Error('Pipe closed') } })
  f.session.receive(request(1)); await flush()
  handle.result.resolve(answer(false))
  await waitFor(() => handle.closes() === 1)
  assert.ok(f.errors.some(error => error instanceof Error && error.message === 'Pipe closed'))
  assert.equal(f.session.busy, false); assert.equal(f.ends(), 1)
  await f.session.close()
})

test('synchronous expiry during begin cannot leave a new deadline behind after releasing the entry', async () => {
  const f = harness({ onBegin: () => f.session.expire() })
  f.session.receive(request(1))
  assert.equal(f.session.busy, false); assert.equal(f.ends(), 1)
  await f.session.close()
  assert.ok(f.clock.timers.every(timer => timer.cleared), 'all deadlines belong to a live entry or are cleared')
  assert.equal(f.calls.length, 0)
})

const rememberedQuestion = (id: number, message = 'Same question') => request(id, 4, {
  request: { ...request(1).request, message, rememberUserChoice: true },
})

for (const confirmed of [false, true]) test('a queued duplicate observes the remembered ' + confirmed + ' only after close, without presenting twice', async () => {
  const first = presentation({ autoClose: false }), other = presentation(), shown: string[] = []
  const stored = new Map<string, boolean>(), writes: boolean[] = []
  const f = harness({
    choices: {
      get: question => stored.get(JSON.stringify(question)),
      set: (question, value) => { stored.set(JSON.stringify(question), value); writes.push(value) },
    },
    present: async (_owner, { origin }) => { shown.push(origin.requestId); return shown.length === 1 ? first.value : other.value },
  })
  try {
    f.session.receive(rememberedQuestion(1))
    f.session.receive(rememberedQuestion(2))
    f.session.receive(rememberedQuestion(3, 'Different question'))
    await flush()
    first.result.resolve(answer(confirmed, true)); await flush()
    assert.equal(first.closes(), 1); assert.deepEqual(shown, ['alert-1'])
    assert.deepEqual(writes, []); assert.deepEqual(f.sent, [])
    first.closed.resolve(); await flush()
    assert.deepEqual(shown, ['alert-1', 'alert-3'])
    assert.deepEqual(writes, [confirmed])
    assert.deepEqual(f.sent.map(frame => (frame as { result: boolean }).result), [confirmed, confirmed])
    assert.deepEqual(f.clock.timers.map(t => t.cleared), [true, true, false])
    other.result.resolve(answer(!confirmed)); await flush()
    assert.deepEqual(f.sent.map(frame => (frame as { requestId: string }).requestId), ['alert-1', 'alert-2', 'alert-3'])
    assert.equal(f.session.busy, false); assert.equal(f.begins(), 3); assert.equal(f.ends(), 3)
    assert.deepEqual(f.errors, [])
  } finally { first.closed.resolve(); await f.session.close() }
})

test('a reset while queued rejects the old choice binding before another dialog opens', async () => {
  const first = presentation(), next = presentation()
  let reset = false, shown = 0
  const f = harness({
    choices: { get: () => { if (reset) throw Error('Confirmation choices were reset'); return undefined }, set: () => assert.fail('Nothing to remember') },
    present: async () => ++shown === 1 ? first.value : next.value,
  })
  try {
    f.session.receive(request(1)); f.session.receive(rememberedQuestion(2))
    await flush()
    reset = true; first.result.resolve(answer(false)); await flush()
    assert.equal(shown, 1)
    assert.deepEqual(f.sent[1], { type: 'alert-result', extensionId: 'fixture-extension', sessionId: 'session-a',
      revision: 4, requestId: 'alert-2', succeeded: false, message: 'Confirmation choices were reset' })
    assert.equal(f.session.busy, false); assert.equal(f.ends(), 2)
    assert.ok(f.clock.timers.every(timer => timer.cleared))
  } finally { await f.session.close() }
})
