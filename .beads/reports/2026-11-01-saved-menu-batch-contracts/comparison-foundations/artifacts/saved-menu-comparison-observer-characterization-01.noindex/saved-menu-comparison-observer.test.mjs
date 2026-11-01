import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createSavedMenuComparisonObserver } from './saved-menu-comparison-observer.mjs'

function makeHarness(clockValues, ensureCurrent = () => {}) {
  const immediateQueue = []
  const scheduledIds = []
  const clearedIds = []
  const ensureCalls = { count: 0 }
  let nextId = 1
  let clockIndex = 0
  const observer = createSavedMenuComparisonObserver({
    ensureCurrent: () => { ensureCalls.count++; ensureCurrent() },
    performance: { now: () => {
      assert.ok(clockIndex < clockValues.length, 'fake clock has an explicit reading for every observation')
      return clockValues[clockIndex++]
    } },
    setImmediate: callback => {
      const id = nextId++
      scheduledIds.push(id)
      immediateQueue.push({ id, callback })
      return id
    },
    clearImmediate: id => {
      clearedIds.push(id)
      const index = immediateQueue.findIndex(item => item.id === id)
      if (index !== -1) immediateQueue.splice(index, 1)
    },
  })
  return {
    observer,
    ensureCalls,
    scheduledIds,
    clearedIds,
    get clockReads() { return clockIndex },
    get pendingCount() { return immediateQueue.length },
    async flushNext() {
      const item = immediateQueue.shift()
      assert.ok(item, 'a fake immediate is pending')
      item.callback()
      await Promise.resolve()
      return item.id
    },
    async flushMicrotasks() {
      await Promise.resolve()
      await Promise.resolve()
    },
  }
}

const expectSameRejection = (promise, reason) => assert.rejects(promise, error => {
  assert.strictEqual(error, reason)
  return true
})

test('factory requires the explicit clock and lifecycle ports before any callback runs', () => {
  let calls = 0
  const valid = {
    ensureCurrent: () => { calls++ },
    performance: { now: () => { calls++; return 0 } },
    setImmediate: callback => { calls++; return callback },
    clearImmediate: () => { calls++ },
  }
  const invalid = [
    { ...valid, ensureCurrent: undefined },
    { ...valid, ensureCurrent: false },
    { ...valid, performance: undefined },
    { ...valid, performance: { now: 0 } },
    { ...valid, setImmediate: undefined },
    { ...valid, setImmediate: false },
    { ...valid, clearImmediate: undefined },
    { ...valid, clearImmediate: false },
  ]
  for (const ports of invalid) assert.throws(() => createSavedMenuComparisonObserver(ports), TypeError)
  assert.equal(calls, 0)
})

test('synchronous measurement excludes the final clock tick from wall time but observes its gap', async () => {
  const harness = makeHarness([0, 1, 5, 6])
  assert.equal(Object.isFrozen(harness.observer), true)
  assert.deepEqual(Object.keys(harness.observer), ['measure'])
  const value = { opaque: true }
  const pending = harness.observer.measure(() => value)
  assert.equal(harness.pendingCount, 2, 'the observer tick and final barrier are both queued')

  await harness.flushNext()
  assert.equal(harness.pendingCount, 2, 'the observer remains active through its tick before the final barrier')
  await harness.flushNext()
  const result = await pending

  assert.strictEqual(result.value, value)
  assert.deepEqual({ wallMs: result.wallMs, initialTimerLatenessMs: result.initialTimerLatenessMs, maxEventLoopGapMs: result.maxEventLoopGapMs }, {
    wallMs: 4,
    initialTimerLatenessMs: 6,
    maxEventLoopGapMs: 6,
  })
  assert.equal(Object.isFrozen(result), true)
  assert.equal(harness.ensureCalls.count, 3)
  assert.equal(harness.clockReads, 4)
  assert.equal(harness.pendingCount, 0)
})

test('promise measurement keeps sampling gaps during the wait and preserves wall time', async () => {
  const harness = makeHarness([0, 1, 4, 9, 12, 15])
  let resolveOperation
  const value = { completed: true }
  const operation = new Promise(resolve => { resolveOperation = resolve })
  const pending = harness.observer.measure(() => operation)
  assert.equal(harness.pendingCount, 1)

  await harness.flushNext()
  await harness.flushNext()
  assert.equal(harness.pendingCount, 1, 'the observer continues while the operation is pending')
  resolveOperation(value)
  await harness.flushMicrotasks()
  assert.equal(harness.pendingCount, 2, 'resolving the operation queues its final barrier beside the next tick')

  await harness.flushNext()
  await harness.flushNext()
  const result = await pending
  assert.strictEqual(result.value, value)
  assert.deepEqual({ wallMs: result.wallMs, initialTimerLatenessMs: result.initialTimerLatenessMs, maxEventLoopGapMs: result.maxEventLoopGapMs }, {
    wallMs: 11,
    initialTimerLatenessMs: 4,
    maxEventLoopGapMs: 6,
  })
  assert.equal(Object.isFrozen(result), true)
  assert.equal(harness.ensureCalls.count, 3)
  assert.equal(harness.clockReads, 6)
  assert.equal(harness.pendingCount, 0)
})

test('synchronous throws and rejected operations preserve the exact reason and cancel the queued tick', async () => {
  for (const kind of ['throw', 'reject']) {
    const reason = new Error(`operation ${kind}`)
    const harness = makeHarness([0, 1])
    const pending = harness.observer.measure(() => {
      if (kind === 'throw') throw reason
      return Promise.reject(reason)
    })
    await expectSameRejection(pending, reason)
    assert.equal(harness.pendingCount, 0, `${kind} leaves no scheduled observer tick`)
    assert.ok(harness.scheduledIds.length >= 1)
    assert.ok(harness.clearedIds.includes(harness.scheduledIds[0]))
    assert.equal(harness.ensureCalls.count, 1)
    assert.equal(harness.clockReads, 2)
  }
})

test('initial currentness failure prevents the operation and schedules nothing', async () => {
  const reason = new Error('not current at admission')
  const state = { calls: 0 }
  const harness = makeHarness([], () => { state.calls++; throw reason })
  let operationCalls = 0
  await expectSameRejection(harness.observer.measure(() => { operationCalls++; return 1 }), reason)
  assert.equal(operationCalls, 0)
  assert.equal(state.calls, 1)
  assert.equal(harness.clockReads, 0)
  assert.equal(harness.scheduledIds.length, 0)
  assert.equal(harness.pendingCount, 0)
})

test('post-call currentness failure cancels the observer without publishing a record', async () => {
  const reason = new Error('not current after operation')
  const state = { calls: 0 }
  const harness = makeHarness([0, 1], () => { if (++state.calls === 2) throw reason })
  let operationCalls = 0
  const pending = harness.observer.measure(() => { operationCalls++; return 'done' })
  await expectSameRejection(pending, reason)
  assert.equal(operationCalls, 1)
  assert.equal(state.calls, 2)
  assert.equal(harness.pendingCount, 0)
  assert.ok(harness.clearedIds.includes(harness.scheduledIds[0]))
  assert.equal(harness.clockReads, 2)
})

test('currentness failure after the final tick rejects and cancels the next observer tick', async () => {
  const reason = new Error('not current after final tick')
  const state = { calls: 0 }
  const harness = makeHarness([0, 1, 5, 6], () => { if (++state.calls === 3) throw reason })
  const pending = harness.observer.measure(() => 'done')
  const rejection = expectSameRejection(pending, reason)
  await harness.flushNext()
  await harness.flushNext()
  await rejection
  assert.equal(state.calls, 3)
  assert.equal(harness.clockReads, 4)
  assert.equal(harness.pendingCount, 0)
})

test('measurement body exactly reuses the pinned existing benchmark observer', () => {
  const original = readFileSync('/Users/taowang/projects/tockteam/scripts/user-raycast-roster-benchmark.mjs')
  assert.equal(createHash('sha256').update(original).digest('hex'), '0c7ebecc74938d83bd8f530bfb1b795fab3f11eed5b50439265272510a272bd9')
  const source = original.toString('utf8')
  const current = readFileSync(new URL('./saved-menu-comparison-observer.mjs', import.meta.url), 'utf8')
  const start = '  const measure = async call => {'
  const end = '  const manifestBytes = '
  assert.equal(source.split(start).length, 2)
  assert.equal(source.split(end).length, 2)
  assert.equal(current.split(start).length, 2)
  assert.equal(current.split('  return Object.freeze({ measure })').length, 2)
  assert.equal(current.slice(current.indexOf(start), current.indexOf('  return Object.freeze({ measure })')),
    source.slice(source.indexOf(start), source.indexOf(end)))
})
