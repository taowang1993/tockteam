import assert from 'node:assert/strict'
import test from 'node:test'
import { createFullSetupProgressCoalescer } from './saved-menu-full-setup-progress.mjs'

const deferred = () => {
  let resolve, reject
  const promise = new Promise((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}
const thrown = action => {
  let didThrow = false, reason
  try { action() } catch (value) { didThrow = true; reason = value }
  assert.equal(didThrow, true)
  return reason
}
const resultOf = promise => promise.then(
  value => ({ ok: true, value }),
  reason => ({ ok: false, reason }),
)
const turn = () => new Promise(resolve => setImmediate(resolve))
function fakeRequest(onRequest = () => {}) {
  const calls = []
  let closing = false
  const options = {
    request(stage, metadata) {
      assert.strictEqual(this, options)
      const entry = { stage, metadata, ...deferred() }
      calls.push(entry)
      onRequest(entry, calls.length)
      if (closing) entry.resolve(undefined)
      return entry.promise
    },
  }
  const progress = createFullSetupProgressCoalescer(options)
  return { progress, calls, async close() {
    closing = true
    for (const entry of calls) entry.resolve(undefined)
    await resultOf(progress.drain())
  } }
}
const exactFailure = (progress, reason) => {
  assert.strictEqual(thrown(() => progress.throwIfFailed()), reason)
  assert.strictEqual(thrown(() => progress.observe('setup-current', {})), reason)
  assert.equal(progress.snapshot().failed, true)
}

test('drain flushes the latest queued update and stays pending through its settlement', { timeout: 5000 }, async () => {
  const secondEntered = deferred()
  const fake = fakeRequest((_entry, count) => { if (count === 2) secondEntered.resolve(undefined) })
  const { progress, calls } = fake
  try {
    progress.observe('setup-current', { count: 1 })
    progress.observe('setup-current', { count: 2 })
    progress.observe('setup-current', { count: 3 })
    const drain = progress.drain(), result = resultOf(drain)
    let settled = false
    result.then(() => { settled = true })
    assert.strictEqual(progress.drain(), drain)
    assert.throws(() => progress.observe('setup-current', { count: 4 }), /draining/u)
    assert.doesNotThrow(() => progress.throwIfFailed())
    calls[0].resolve(undefined)
    await secondEntered.promise
    assert.equal(calls.length, 2)
    assert.deepEqual(calls[1].metadata, { count: 3 })
    assert.equal(progress.snapshot().queued, false)
    assert.equal(progress.snapshot().drained, false)
    await turn()
    assert.equal(settled, false)
    calls[1].resolve(Object.freeze({ acknowledged: true }))
    assert.deepEqual(await result, { ok: true, value: undefined })
    assert.equal(progress.snapshot().requestsCompleted, 2)
    assert.equal(progress.snapshot().coalesced, 1)
    assert.equal(progress.snapshot().drained, true)
  } finally { await fake.close() }
})

test('invalid pending metadata preserves the first failure and waits for the active request', { timeout: 5000 }, async () => {
  const fake = fakeRequest(), { progress, calls } = fake
  let getterCalls = 0
  try {
    progress.observe('setup-current', { count: 1 })
    progress.observe('setup-current', { count: 2 })
    const metadata = Object.defineProperty({}, 'count', { get() { getterCalls++; throw new Error('Getter must stay inert') } })
    const first = thrown(() => progress.observe('setup-current', metadata))
    assert.ok(first instanceof TypeError)
    assert.equal(getterCalls, 0)
    exactFailure(progress, first)
    assert.equal(progress.snapshot().queued, false)
    assert.equal(progress.snapshot().inFlight, true)
    const drain = progress.drain(), result = resultOf(drain)
    let settled = false
    result.then(() => { settled = true })
    await turn()
    assert.equal(settled, false)
    assert.equal(progress.snapshot().drained, false)
    calls[0].reject(false)
    const observed = await result
    assert.equal(observed.ok, false)
    assert.strictEqual(observed.reason, first)
    assert.equal(calls.length, 1)
    assert.equal(progress.snapshot().inFlight, false)
    assert.equal(progress.snapshot().drained, true)
    assert.strictEqual(progress.drain(), drain)
    exactFailure(progress, first)
  } finally { await fake.close() }
})

test('request rejection preserves Error and all five falsy reasons and drops the queued update', { timeout: 5000 }, async () => {
  for (const reason of [new Error('First rejection'), undefined, null, false, 0, '']) {
    const fake = fakeRequest(), { progress, calls } = fake
    try {
      progress.observe('setup-current', { count: 1 })
      progress.observe('setup-current', { count: 2 })
      const drain = progress.drain(), result = resultOf(drain)
      calls[0].reject(reason)
      const observed = await result
      assert.equal(observed.ok, false)
      assert.strictEqual(observed.reason, reason)
      exactFailure(progress, reason)
      assert.equal(calls.length, 1)
      assert.deepEqual(progress.snapshot(), {
        observations: 2, requestsStarted: 1, requestsCompleted: 0, coalesced: 0,
        inFlight: false, queued: false, draining: true, drained: true, failed: true,
      })
      assert.strictEqual(progress.drain(), drain)
    } finally { await fake.close() }
  }
})

test('a synchronous queued request failure is observed without a rejected reaction Promise', { timeout: 5000 }, async () => {
  for (const reason of [new Error('Queued request failed'), undefined, null, false, 0, '']) {
    const fake = fakeRequest((_entry, count) => { if (count === 2) throw reason })
    const { progress, calls } = fake
    try {
      progress.observe('setup-current', { count: 1 })
      progress.observe('setup-current', { count: 2 })
      const result = resultOf(progress.drain())
      calls[0].resolve(undefined)
      const observed = await result
      assert.equal(observed.ok, false)
      assert.strictEqual(observed.reason, reason)
      exactFailure(progress, reason)
      assert.equal(calls.length, 2)
      assert.equal(progress.snapshot().requestsStarted, 2)
      assert.equal(progress.snapshot().requestsCompleted, 1)
      assert.equal(progress.snapshot().inFlight, false)
      assert.equal(progress.snapshot().queued, false)
      assert.equal(progress.snapshot().drained, true)
    } finally { await fake.close() }
  }
})

test('the 65th request is refused without dispatch and drain still waits for request 64', { timeout: 5000 }, async () => {
  let entered
  const fake = fakeRequest(() => { entered?.resolve(undefined) })
  const { progress, calls } = fake
  try {
    progress.observe('setup-current', { count: 1 })
    for (let count = 2; count <= 64; count++) {
      entered = deferred()
      progress.observe('setup-current', { count })
      calls.at(-1).resolve(undefined)
      await entered.promise
      assert.equal(calls.length, count)
      assert.equal(progress.snapshot().inFlight, true)
    }
    const reason = thrown(() => progress.observe('setup-current', { count: 65 }))
    assert.match(reason.message, /request count exceeds/u)
    assert.equal(calls.length, 64)
    assert.equal(progress.snapshot().observations, 64)
    assert.equal(progress.snapshot().requestsCompleted, 63)
    assert.equal(progress.snapshot().inFlight, true)
    const drain = progress.drain(), result = resultOf(drain)
    let settled = false
    result.then(() => { settled = true })
    await turn()
    assert.equal(settled, false)
    calls[63].resolve(undefined)
    const observed = await result
    assert.equal(observed.ok, false)
    assert.strictEqual(observed.reason, reason)
    assert.equal(progress.snapshot().requestsStarted, 64)
    assert.equal(progress.snapshot().requestsCompleted, 64)
    assert.equal(progress.snapshot().drained, true)
    exactFailure(progress, reason)
  } finally { await fake.close() }
})

test('a request can queue a newer observation and start draining without completing its own request', { timeout: 5000 }, async () => {
  let progress, drain
  const secondEntered = deferred()
  const fake = fakeRequest((_entry, count) => {
    if (count === 1) {
      progress.observe('setup-current', { count: 2 })
      drain = progress.drain()
    } else secondEntered.resolve(undefined)
  })
  progress = fake.progress
  const { calls } = fake
  try {
    progress.observe('setup-current', { count: 1 })
    const result = resultOf(drain)
    assert.equal(progress.snapshot().inFlight, true)
    assert.equal(progress.snapshot().queued, true)
    assert.equal(progress.snapshot().drained, false)
    calls[0].resolve(undefined)
    await secondEntered.promise
    assert.equal(calls.length, 2)
    calls[1].resolve(undefined)
    assert.deepEqual(await result, { ok: true, value: undefined })
    assert.equal(progress.snapshot().requestsCompleted, 2)
    assert.equal(progress.snapshot().drained, true)
  } finally { await fake.close() }
})

test('a failure caught inside the request still surfaces and retains active settlement ownership', { timeout: 5000 }, async () => {
  let progress, first
  const fake = fakeRequest(() => {
    first = thrown(() => progress.observe('INVALID', {}))
  })
  progress = fake.progress
  const { calls } = fake
  try {
    assert.strictEqual(thrown(() => progress.observe('setup-current', {})), first)
    assert.equal(calls.length, 1)
    assert.equal(progress.snapshot().inFlight, true)
    const result = resultOf(progress.drain())
    let settled = false
    result.then(() => { settled = true })
    await turn()
    assert.equal(settled, false)
    calls[0].resolve(undefined)
    const observed = await result
    assert.equal(observed.ok, false)
    assert.strictEqual(observed.reason, first)
    assert.equal(progress.snapshot().requestsCompleted, 1)
    assert.equal(progress.snapshot().drained, true)
    exactFailure(progress, first)
  } finally { await fake.close() }
})

test('request return validation avoids thenable and own-then getters and requires the native Promise shape', async () => {
  let thenReads = 0, constructorReads = 0, proxyTraps = 0
  const thenable = Object.defineProperty({}, 'then', { get() { thenReads++; throw new Error('No then assimilation') } })
  const constructorGetter = Object.defineProperty(Promise.resolve(undefined), 'constructor', { get() { constructorReads++; return Promise } })
  class SubPromise extends Promise {}
  const proxyPromise = new Proxy(Promise.resolve(undefined), { getPrototypeOf() { proxyTraps++; throw new Error('No proxy traps') } })
  for (const value of [undefined, null, false, thenable, constructorGetter, SubPromise.resolve(undefined), proxyPromise]) {
    let calls = 0
    const progress = createFullSetupProgressCoalescer({ request() { calls++; return value } })
    const reason = thrown(() => progress.observe('setup-current', {}))
    assert.ok(reason instanceof TypeError)
    const observed = await resultOf(progress.drain())
    assert.equal(observed.ok, false)
    assert.strictEqual(observed.reason, reason)
    exactFailure(progress, reason)
    assert.equal(calls, 1)
    assert.equal(progress.snapshot().inFlight, false)
  }
  assert.equal(thenReads, 0)
  assert.equal(constructorReads, 0)
  assert.equal(proxyTraps, 0)

  const ordinary = Object.defineProperty(Promise.resolve(undefined), 'then', { get() { thenReads++; throw new Error('Use the captured intrinsic') } })
  const progress = createFullSetupProgressCoalescer({ request() { return ordinary } })
  progress.observe('setup-current', {})
  await progress.drain()
  assert.equal(thenReads, 0)
  assert.equal(progress.snapshot().requestsCompleted, 1)
  assert.equal(progress.snapshot().failed, false)
})
