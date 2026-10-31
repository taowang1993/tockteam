import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createSnapshotDeadlines } from './saved-menu-snapshot-deadlines.mjs'

test('declared async clocks are refused before any clock task starts', () => {
  let calls = 0
  const now = async () => { calls++;throw new Error('Must not start') }
  assert.throws(() => createSnapshotDeadlines({ now }), /synchronous monotonic clock/u)
  assert.equal(calls, 0)
})

test('a rejected clock after setup is retained while further work stays refused', async () => {
  const reason = new Error('Owned asynchronous comparison clock failure')
  let calls = 0
  const guard = createSnapshotDeadlines({ now: () => {
    calls++
    return calls < 3 ? 100 + calls : Promise.reject(reason)
  } })
  guard.completeSetup()
  let failure
  assert.throws(() => guard.check('comparison-progress'), error => {
    failure = error
    assert.equal(error.code, 'SNAPSHOT_CLOCK_INVALID')
    assert.equal(error.record.phase, 'comparison')
    assert.equal(error.record.observedNow, null)
    assert.equal(error.record.passed, false)
    assert.equal(error.record.promiseObservation, 'observed-native-promise')
    return true
  })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(guard.readerRejection().observed, true)
  assert.equal(guard.readerRejection().reason, reason)
  assert.equal(failure.readerRejection(), guard.readerRejection())
  assert.equal(guard.lastObservation(), failure.record)
  assert.throws(() => guard.check('no-retry'), error => error.cause === failure)
  assert.equal(calls, 3)
})

test('invalid clock objects do not invoke thenable or proxy getters', () => {
  let thenCalls = 0, proxyCalls = 0
  const thenable = {}
  Object.defineProperty(thenable, 'then', { get() { thenCalls++;throw new Error('Must not assimilate') } })
  const proxy = new Proxy({}, {
    get() { proxyCalls++;throw new Error('Must not read') },
    getPrototypeOf() { proxyCalls++;throw new Error('Must not inspect') },
    ownKeys() { proxyCalls++;throw new Error('Must not enumerate') },
  })
  for (const value of [thenable, proxy]) assert.throws(() => createSnapshotDeadlines({ now: () => value }), error => {
    assert.ok(error instanceof TypeError)
    assert.equal(error.code, 'SNAPSHOT_CLOCK_INVALID')
    assert.equal(error.record.promiseObservation, 'not-a-promise')
    assert.equal(error.record.passed, false)
    return true
  })
  assert.deepEqual({ thenCalls, proxyCalls }, { thenCalls: 0, proxyCalls: 0 })
})
