import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createUserRaycastHudSession } from '../src/user-raycast-hud-session.ts'
import type { UserRaycastHudPresentation, UserRaycastHudPresenter } from '../src/user-raycast-hud-contract.ts'
import type { UserRaycastFeedbackClock } from '../src/user-raycast-toast-contract.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'

const flush = () => new Promise(resolve => setImmediate(resolve))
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
function presentation() {
  const closed = Promise.withResolvers<void>()
  let closes = 0
  const value: UserRaycastHudPresentation = { closed: closed.promise, close: () => { closes++; closed.resolve() } }
  return { value, closed, closes: () => closes }
}
function gate<T>() {
  const deferred = Promise.withResolvers<T>()
  return { promise: deferred.promise, resolve: deferred.resolve }
}
async function waitFor<T>(predicate: () => T | undefined | false): Promise<T> {
  const deadline = performance.now() + 2000
  while (performance.now() < deadline) {
    const value = predicate()
    if (value !== undefined && value !== false) return value
    await flush()
  }
  throw Error('HUD session observation timed out')
}
const request = (sequence: number, revision = 4, overrides: Record<string, unknown> = {}) => ({
  type: 'hud-presentation', extensionId: 'fixture-extension', sessionId: 'session-a', revision, requestId: `hud-${sequence}`,
  request: { title: `Saved ${sequence}`, options: { clearRootSearch: true, popToRootType: 'suspended' } }, ...overrides,
})
const cancellation = (sequence: number, revision = 4, overrides: Record<string, unknown> = {}) => ({
  type: 'hud-cancel', extensionId: 'fixture-extension', sessionId: 'session-a', revision, requestId: `hud-${sequence}`, ...overrides,
})

function harness(options: { revision?: () => number; current?: () => boolean; visible?: () => boolean; present?: UserRaycastHudPresenter; menu?: boolean; onPopToRoot?: () => void; onEnd?: () => void } = {}) {
  const owner = Object.freeze({ webContentsId: 73 }), clock = fakeClock()
  const sent: object[] = [], emitted: UserRaycastMessage[] = [], errors: unknown[] = []
  let begins = 0, ends = 0
  const session = createUserRaycastHudSession({
    extensionId: 'fixture-extension', sessionId: 'session-a', owner,
    revision: options.revision ?? (() => 4), current: options.current ?? (() => true), visible: options.visible ?? (() => true),
    ...(options.present ? { present: options.present } : {}), clock: clock.clock,
    ...(options.menu !== undefined ? { menu: options.menu } : {}), ...(options.onPopToRoot ? { onPopToRoot: options.onPopToRoot } : {}),
    send: frame => sent.push(frame), emit: message => emitted.push(message), begin: () => { begins++ }, end: () => { ends++; options.onEnd?.() }, onError: error => errors.push(error),
  })
  return { owner, clock, sent, emitted, errors, session, begins: () => begins, ends: () => ends }
}

test('a visible request captures exact options, owner and screen revision, and remains busy until its handle closes', { timeout: 5000 }, async () => {
  const started = gate<{ request: unknown; current: () => boolean; signal: AbortSignal }>(), shown = presentation()
  let revision = 4
  const f = harness({ revision: () => revision, present: async (owner, value, current, signal) => { started.resolve({ request: { owner, ...value }, current, signal }); return shown.value } })
  assert.equal(f.session.receive(request(1)), true)
  const call = await started.promise
  assert.equal(call.request && typeof call.request === 'object', true)
  const received = call.request as { owner: object; title: string; options: object; origin: object }
  assert.equal(received.owner, f.owner)
  assert.deepEqual(received, { owner: f.owner, title: 'Saved 1', options: { clearRootSearch: true, popToRootType: 'suspended' }, origin: { extensionId: 'fixture-extension', sessionId: 'session-a', revision: 4, requestId: 'hud-1' } })
  assert.equal(Object.isFrozen(received.options), true)
  assert.equal(call.current(), true); assert.equal(call.signal.aborted, false)
  assert.deepEqual(f.emitted, [{ type: 'toast', extensionId: 'fixture-extension', sessionId: 'session-a', revision: 4, title: 'Saved 1', message: '', style: 'success', feedbackKind: 'hud' }])
  revision = 5
  await waitFor(() => f.sent[0])
  assert.deepEqual(f.sent, [{ type: 'hud-result', extensionId: 'fixture-extension', sessionId: 'session-a', revision: 4, requestId: 'hud-1', succeeded: true, result: null }])
  assert.equal(f.session.busy, true); assert.equal(f.begins(), 1); assert.equal(f.ends(), 0)
  assert.equal(f.sent.some(frame => (frame as { type?: string }).type === 'native'), false, 'HUD presentation does not acquire a native-action slot')
  shown.closed.resolve(); await flush()
  assert.equal(f.session.busy, false); assert.equal(f.ends(), 1)
  await f.session.close()
  assert.deepEqual(f.errors, [])
})

test('suppressed requests return null without presenting, emitting or acquiring activity', async () => {
  let presentations = 0
  const f = harness({ visible: () => false, present: async () => { presentations++; return presentation().value } })
  assert.equal(f.session.receive(request(1)), true)
  await waitFor(() => f.sent[0])
  assert.deepEqual(f.sent[0], { type: 'hud-result', extensionId: 'fixture-extension', sessionId: 'session-a', revision: 4, requestId: 'hud-1', succeeded: true, result: null })
  assert.equal(presentations, 0); assert.deepEqual(f.emitted, []); assert.equal(f.session.busy, false)
  assert.equal(f.begins(), 0); assert.equal(f.ends(), 0)
  await f.session.close()
})

test('early cleanup custody does not confirm a HUD before its shown promise resolves', async () => {
  const shown = gate<void>(), handle = presentation()
  const f = harness({ present: async () => ({ ...handle.value, shown: shown.promise }) })
  f.session.receive(request(1))
  try {
    await flush()
    assert.equal(f.sent.length, 0, 'An owned loading window is not a shown HUD')
    assert.equal(f.session.busy, true)
    shown.resolve(); await waitFor(() => f.sent[0])
    assert.equal((f.sent[0] as { succeeded: boolean }).succeeded, true)
  } finally { shown.resolve(); await f.session.close() }
})

test('close options require the exact renderer receipt and do not consume an action reply', async () => {
  const handle = presentation(); let pops = 0
  const f = harness({ present: async (_owner, _request, _current, _signal, apply) => { await apply(); return handle.value }, onPopToRoot: () => { pops++ } })
  f.session.receive({ ...request(1), request: { title: 'Saved', options: { clearRootSearch: true, popToRootType: 'immediate' } } })
  await flush()
  assert.deepEqual(f.emitted[1], { type: 'hud-close', extensionId: 'fixture-extension', sessionId: 'session-a', revision: 4, hudRequestId: 'hud-1', hudOptions: { clearRootSearch: true, popToRootType: 'immediate' } })
  assert.equal(f.sent.length, 0)
  const receipt = { sessionId: 'session-a', revision: 4, eventId: 'hud-close', kind: 'hudApplied', hudRequestId: 'hud-1', disposition: 'applied' } as const
  for (const patch of [{ sessionId: 'foreign' }, { revision: 5 }, { hudRequestId: 'hud-2' }]) assert.throws(() => f.session.receiveApplied({ ...receipt, ...patch }), /stale|invalid/)
  f.session.receiveApplied(receipt); await waitFor(() => f.sent[0])
  assert.equal((f.sent[0] as { succeeded: boolean }).succeeded, true); assert.equal(pops, 1)
  assert.throws(() => f.session.receiveApplied(receipt), /stale|invalid/)
  await f.session.close(); assert.equal(handle.closes(), 1)
})

test('discarded close options fail the SDK request and a menu never borrows a renderer root', async () => {
  const handle = presentation()
  const f = harness({ present: async (_owner, _request, _current, _signal, apply) => { await apply(); return handle.value } })
  f.session.receive(request(1)); await flush()
  f.session.receiveApplied({ sessionId: 'session-a', revision: 4, eventId: 'hud-close', kind: 'hudApplied', hudRequestId: 'hud-1', disposition: 'discarded' })
  await waitFor(() => f.sent[0])
  assert.equal((f.sent[0] as { succeeded: boolean }).succeeded, false); assert.equal(f.session.busy, false)
  await f.session.close()
  let pops = 0
  const menu = harness({ menu: true, onPopToRoot: () => { pops++ }, present: async (_owner, _request, _current, _signal, apply) => { await apply(); return handle.value } })
  menu.session.receive(request(1)); await waitFor(() => menu.sent[0])
  assert.equal(menu.emitted.some(message => message.type === 'hud-close'), false); assert.equal(pops, 0)
  await menu.session.close()
})

test('the Host owns the two-second reading timer and shares expiry cleanup with teardown', async () => {
  const handle = presentation(), shown = gate<void>()
  const f = harness({ present: async () => ({ ...handle.value, shown: shown.promise, readingMs: 2000 }) })
  f.session.receive(request(1)); await flush()
  assert.equal(f.clock.timers.length, 1); assert.equal(f.clock.timers[0]!.delay, 10_000)
  shown.resolve(); await waitFor(() => f.sent[0])
  assert.equal(f.clock.timers[0]!.cleared, true)
  const reading = f.clock.timers[1]!
  assert.equal(reading.delay, 2000)
  f.clock.fire(reading); await f.session.close()
  assert.equal(handle.closes(), 1); assert.equal(f.ends(), 1); assert.ok(f.clock.timers.every(timer => timer.cleared))
  f.clock.fire(reading); assert.equal(handle.closes(), 1)
})

test('teardown of an early loading handle preserves the first failed close for explicit retry', async () => {
  const shown = Promise.withResolvers<void>(), closed = Promise.withResolvers<void>(); let closes = 0
  const f = harness({ present: async (_owner, _request, _current, signal) => {
    signal.addEventListener('abort', () => shown.reject(Error('Loading Cancelled')), { once: true })
    return { shown: shown.promise, closed: closed.promise, close: () => { if (++closes === 1) throw Error('First Native Close Refused'); closed.resolve() } }
  } })
  f.session.receive(request(1)); await flush()
  await assert.rejects(f.session.close(), /HUD cleanup could not be confirmed/)
  assert.equal(closes, 1); assert.equal(f.session.busy, true); assert.equal(f.ends(), 0)
  await f.session.close(); assert.equal(closes, 2); assert.equal(f.ends(), 1); assert.equal(f.session.busy, false)
})

test('teardown can close an owned loading window whose shown promise ignores cancellation', async () => {
  const shown = gate<void>(), handle = presentation()
  const f = harness({ present: async () => ({ ...handle.value, shown: shown.promise }) })
  f.session.receive(request(1)); await flush()
  let settled = false
  const closing = f.session.close().then(() => { settled = true })
  try { await flush(); assert.equal(settled, true); assert.equal(handle.closes(), 1) }
  finally { shown.resolve(); await closing }
})

test('a loading window closed before display rejects its SDK wait without losing cleanup custody', async () => {
  const shown = gate<void>(), handle = presentation()
  const f = harness({ present: async () => ({ ...handle.value, shown: shown.promise }) })
  f.session.receive(request(1)); await flush(); handle.closed.resolve()
  try {
    await flush()
    assert.equal((f.sent[0] as { succeeded?: boolean } | undefined)?.succeeded, false)
  } finally { shown.resolve(); await f.session.close() }
  assert.equal(f.ends(), 1)
})

test('an early native close sends failure before releasing the last activity can retire its session', async () => {
  const shown = gate<void>(), handle = presentation(); let current = true
  const f = harness({ current: () => current, onEnd: () => { current = false }, present: async () => ({ ...handle.value, shown: shown.promise }) })
  f.session.receive(request(1)); await flush(); handle.closed.resolve()
  try { await flush(); assert.equal((f.sent[0] as { succeeded?: boolean } | undefined)?.succeeded, false) }
  finally { shown.resolve(); await f.session.close() }
  assert.equal(f.ends(), 1)
})

test('cancelled presentation retains its dispatched root receipt until exact late reconciliation', async () => {
  const handle = presentation(); let pops = 0
  const f = harness({ present: async (_owner, _request, _current, _signal, apply) => ({ ...handle.value, shown: apply() }), onPopToRoot: () => { pops++ } })
  f.session.receive({ ...request(1), request: { title: 'Saved', options: { clearRootSearch: false, popToRootType: 'immediate' } } }); await flush()
  f.session.receive(cancellation(1)); await flush()
  try {
    assert.equal((f.sent[0] as { succeeded: boolean }).succeeded, false)
    assert.equal(handle.closes(), 1)
    assert.equal(f.session.busy, true, 'The already-dispatched renderer operation still owns its bounded slot')
    f.session.receiveApplied({ sessionId: 'session-a', revision: 4, eventId: 'hud-close', kind: 'hudApplied', hudRequestId: 'hud-1', disposition: 'applied' })
    assert.equal(pops, 1); assert.equal(f.session.busy, false); assert.equal(f.ends(), 1)
  } finally { await f.session.close() }
})

test('a cancelled renderer operation still reaches its original deadline while a cleared presentation timer is inert', async () => {
  const handle = presentation()
  const waiting = harness({ present: async (_owner, _request, _current, _signal, apply) => ({ ...handle.value, shown: apply() }) })
  waiting.session.receive(request(1)); await flush()
  const deadline = waiting.clock.timers[0]!
  waiting.session.receive(cancellation(1)); await flush()
  try { waiting.clock.fire(deadline); assert.equal(waiting.errors.length, 1) }
  finally { await waiting.session.close() }
  const reading = presentation(), f = harness({ present: async () => ({ ...reading.value, readingMs: 2000 }) })
  f.session.receive(request(1)); await waitFor(() => f.sent[0])
  try { f.clock.fire(f.clock.timers[0]!); await flush(); assert.equal(reading.closes(), 0); assert.equal(f.session.busy, true) }
  finally { await f.session.close() }
})

test('missing and refused presenters reject requests rather than reporting a successful presentation', { timeout: 5000 }, async () => {
  const missing = harness()
  assert.equal(missing.session.receive(request(1)), true)
  const missingReply = await waitFor(() => missing.sent[0]) as Record<string, unknown>
  assert.equal(missingReply.succeeded, false); assert.equal(missingReply.message, 'HUD presentation is unavailable')
  assert.equal(missing.session.busy, false); assert.equal(missing.ends(), 1)
  await missing.session.close()

  const refused = harness({ present: async () => { throw Error('Window refused') } })
  assert.equal(refused.session.receive(request(1)), true)
  const refusal = await waitFor(() => refused.sent[0]) as Record<string, unknown>
  assert.equal(refusal.succeeded, false); assert.equal(refusal.message, 'Window refused')
  assert.equal(refused.session.busy, false); assert.equal(refused.ends(), 1)
  await refused.session.close()
})

test('a presenter rejection with undefined is still a failed presentation', async () => {
  const f = harness({ present: async () => { throw undefined } })
  f.session.receive(request(1))
  await waitFor(() => f.sent[0])
  assert.deepEqual(f.sent[0], { type: 'hud-result', extensionId: 'fixture-extension', sessionId: 'session-a', revision: 4, requestId: 'hud-1', succeeded: false, message: 'HUD presentation failed' })
  assert.equal(f.session.busy, false); await f.session.close()
})

test('malformed and foreign requests are refused; exact cancellation aborts and closes a late presenter', { timeout: 5000 }, async () => {
  const delayed = gate<UserRaycastHudPresentation>(), started = gate<{ signal: AbortSignal }>(), shown = presentation()
  const f = harness({ present: async (_owner, _request, _current, signal) => { started.resolve({ signal }); return delayed.promise } })
  assert.equal(f.session.receive({ type: 'other' }), false)
  for (const invalid of [
    { ...request(1), extensionId: 'foreign' }, { ...request(1), sessionId: 'foreign' }, { ...request(1), revision: 3 },
    { ...request(2) }, { ...request(1), injected: true },
    { ...request(1), request: { title: 'Bad\0Title', options: {} } },
    { ...request(1), request: { title: 'Good', options: { clearRootSearch: false, popToRootType: 'surprise' } } },
  ]) assert.throws(() => f.session.receive(invalid), /Unowned HUD request/)
  assert.equal(f.session.receive(request(1)), true)
  const invocation = await started.promise
  assert.throws(() => f.session.receive({ ...cancellation(1), injected: true }), /Unowned HUD cancellation/)
  assert.throws(() => f.session.receive(cancellation(1, 3)), /Unowned HUD cancellation/)
  assert.throws(() => f.session.receive(cancellation(2)), /Unowned HUD cancellation/)
  assert.equal(f.session.receive(cancellation(1)), true)
  const cancelled = await waitFor(() => f.sent[0]) as Record<string, unknown>
  assert.equal(cancelled.succeeded, false); assert.equal(cancelled.message, 'HUD presentation cancelled')
  assert.equal(invocation.signal.aborted, true); assert.equal(f.session.busy, true)
  delayed.resolve(shown.value); await flush()
  await waitFor(() => shown.closes() === 1)
  assert.equal(f.session.busy, false); assert.equal(f.ends(), 1)
  assert.equal(f.sent.length, 1, 'late presenter resolution cannot send a second reply')
  await f.session.close()
  assert.deepEqual(f.errors, [])
})

test('eight pending and live handles consume the bounded capacity while a ninth receives busy', { timeout: 5000 }, async () => {
  const pending = Array.from({ length: 7 }, () => gate<UserRaycastHudPresentation>()), signals: AbortSignal[] = [], live = presentation()
  let calls = 0
  const f = harness({ present: async (_owner, request, _current, signal) => {
    signals.push(signal); const index = calls++
    return index === 7 ? live.value : pending[index]!.promise
  } })
  for (let index = 1; index <= 8; index++) assert.equal(f.session.receive(request(index)), true)
  assert.equal(f.session.receive(request(9)), true)
  const busy = await waitFor(() => f.sent.find(frame => (frame as { requestId?: string }).requestId === 'hud-9')) as Record<string, unknown>
  assert.equal(busy.succeeded, false); assert.equal(busy.message, 'HUD presentation is busy')
  await waitFor(() => calls === 8)
  await waitFor(() => f.sent.find(frame => (frame as { requestId?: string }).requestId === 'hud-8'))
  assert.equal(f.session.busy, true); assert.equal(f.begins(), 8); assert.equal(f.ends(), 0)
  const closing = f.session.close(); await flush()
  assert.equal(signals.length, 8); assert.ok(signals.every(signal => signal.aborted))
  for (let index = 0; index < pending.length; index++) pending[index]!.resolve(presentation().value)
  await closing
  assert.equal(f.session.busy, false); assert.equal(f.ends(), 8)
  assert.ok(f.clock.timers.every(timer => timer.cleared))
})

test('timeout aborts the presenter and closes a handle that resolves afterward', { timeout: 5000 }, async () => {
  const delayed = gate<UserRaycastHudPresentation>(), started = gate<{ signal: AbortSignal }>(), shown = presentation()
  const f = harness({ present: async (_owner, _request, _current, signal) => { started.resolve({ signal }); return delayed.promise } })
  assert.equal(f.session.receive(request(1)), true)
  const invocation = await started.promise
  const timer = f.clock.timers[0]!
  assert.equal(timer.delay, 10_000)
  f.clock.fire(timer)
  const timeout = await waitFor(() => f.sent[0]) as Record<string, unknown>
  assert.equal(timeout.succeeded, false); assert.equal(timeout.message, 'HUD presentation timed out')
  assert.equal(invocation.signal.aborted, true); assert.equal(f.session.busy, true)
  delayed.resolve(shown.value)
  try {
    await waitFor(() => shown.closes() === 1)
    assert.equal(f.session.busy, false); assert.equal(f.ends(), 1)
    assert.equal(f.sent.length, 1)
  } finally {
    await f.session.close()
  }
  assert.deepEqual(f.errors, [])
})

test('close aborts and waits for in-flight presentation before closing its handle and releasing activity', { timeout: 5000 }, async () => {
  const delayed = gate<UserRaycastHudPresentation>(), started = gate<{ signal: AbortSignal }>(), shown = presentation()
  const f = harness({ present: async (_owner, _request, _current, signal) => { started.resolve({ signal }); return delayed.promise } })
  assert.equal(f.session.receive(request(1)), true)
  const invocation = await started.promise
  let finished = false
  const closing = f.session.close().then(() => { finished = true })
  await flush()
  assert.equal(invocation.signal.aborted, true); assert.equal(finished, false); assert.equal(shown.closes(), 0); assert.equal(f.ends(), 0)
  delayed.resolve(shown.value); await closing
  assert.equal(shown.closes(), 1); assert.equal(finished, true); assert.equal(f.session.busy, false); assert.equal(f.ends(), 1)
  assert.deepEqual(f.sent, [], 'close suppresses late completion replies')
})

test('failed close keeps custody busy until a retry confirms cleanup', { timeout: 5000 }, async () => {
  const closed = Promise.withResolvers<void>()
  let closeCount = 0
  const f = harness({ present: async () => ({ closed: closed.promise, close: () => { if (++closeCount === 1) throw Error('Window close refused'); closed.resolve() } }) })
  assert.equal(f.session.receive(request(1)), true)
  await waitFor(() => f.sent[0])
  await assert.rejects(f.session.close(), /HUD cleanup could not be confirmed/)
  assert.equal(closeCount, 1); assert.equal(f.session.busy, true); assert.equal(f.ends(), 0)
  await f.session.close()
  assert.equal(closeCount, 2); assert.equal(f.session.busy, false); assert.equal(f.ends(), 1)
})

test('expiry and owner teardown share one in-flight presentation close', { timeout: 5000 }, async () => {
  const entered = gate<void>(), release = gate<void>(), closed = Promise.withResolvers<void>()
  let closes = 0
  const f = harness({ present: async () => ({ closed: closed.promise, close: async () => { closes++; entered.resolve(); await release.promise; closed.resolve() } }) })
  f.session.receive(request(1)); await waitFor(() => f.sent[0])
  f.session.expire(); await entered.promise
  const closing = f.session.close()
  try {
    await flush()
    assert.equal(closes, 1)
    assert.equal(f.session.busy, true); assert.equal(f.ends(), 0)
  } finally { release.resolve(); await closing }
  assert.equal(closes, 1); assert.equal(f.session.busy, false); assert.equal(f.ends(), 1)
  assert.deepEqual(f.errors, [])
})

test('a close begun before the presenter resolves retains a late failed handle for an explicit retry', { timeout: 5000 }, async () => {
  const delayed = gate<UserRaycastHudPresentation>(), started = gate<void>(), closed = Promise.withResolvers<void>()
  let closes = 0
  const f = harness({ present: async () => { started.resolve(); return delayed.promise } })
  f.session.receive(request(1)); await started.promise
  const closing = f.session.close()
  delayed.resolve({ closed: closed.promise, close: () => { if (++closes === 1) throw Error('Late Close Refused'); closed.resolve() } })
  try {
    await assert.rejects(closing, /HUD cleanup could not be confirmed/)
    assert.equal(closes, 1); assert.equal(f.session.busy, true); assert.equal(f.ends(), 0)
  } finally { await f.session.close() }
  assert.equal(closes, 2); assert.equal(f.session.busy, false); assert.equal(f.ends(), 1)
})

test('a stale cleared timeout cannot close a replacement HUD lifetime', { timeout: 5000 }, async () => {
  const first = presentation(), second = presentation(); let calls = 0
  const f = harness({ present: async () => calls++ === 0 ? first.value : second.value })
  assert.equal(f.session.receive(request(1)), true)
  await waitFor(() => f.sent[0]); await waitFor(() => first.closes() === 0 && f.session.busy)
  const oldTimer = f.clock.timers[0]!
  assert.equal(oldTimer.cleared, true)
  first.closed.resolve(); await flush()
  assert.equal(f.session.busy, false)
  assert.equal(f.session.receive(request(2)), true)
  await waitFor(() => f.sent.length === 2)
  assert.equal(f.session.busy, true)
  f.clock.fire(oldTimer)
  assert.equal(f.session.busy, true); assert.equal(second.closes(), 0); assert.equal(f.ends(), 1)
  await f.session.close()
  assert.equal(f.session.busy, false); assert.equal(second.closes(), 1); assert.equal(f.ends(), 2)
  assert.deepEqual(f.errors, [])
})
