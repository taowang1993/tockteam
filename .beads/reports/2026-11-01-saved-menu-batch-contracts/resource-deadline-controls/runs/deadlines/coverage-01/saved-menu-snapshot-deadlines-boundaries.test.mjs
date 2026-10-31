import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createSnapshotDeadlines,
  SNAPSHOT_DEADLINE_LIMITS,
} from './saved-menu-snapshot-deadlines.mjs'

const limits = SNAPSHOT_DEADLINE_LIMITS

function clock(values) {
  let calls = 0
  return {
    now() {
      const value = values[Math.min(calls, values.length - 1)]
      calls++
      return value
    },
    calls: () => calls,
  }
}

test('deadline limits are frozen and exact', () => {
  assert.deepEqual(limits, { setupMilliseconds: 45 * 60 * 1000, overallMilliseconds: 60 * 60 * 1000 })
  assert.equal(Object.isFrozen(limits), true)
})

test('setup remains live one millisecond before its deadline and refuses at the exact boundary', () => {
  const before = clock([100, 100 + limits.setupMilliseconds - 1])
  const live = createSnapshotDeadlines({ now: before.now })
  const record = live.check('setup-progress')
  assert.equal(record.passed, true)
  assert.equal(record.elapsedMs, limits.setupMilliseconds - 1)
  assert.equal(record.phase, 'setup')

  const exact = clock([100, 100 + limits.setupMilliseconds])
  const expired = createSnapshotDeadlines({ now: exact.now })
  let firstFailure
  assert.throws(() => expired.check('setup-expiry'), error => {
    firstFailure = error
    assert.equal(error.code, 'SNAPSHOT_DEADLINE_EXCEEDED')
    assert.equal(error.record.observedNow, 100 + limits.setupMilliseconds)
    assert.equal(error.record.phase, 'setup')
    assert.equal(error.record.passed, false)
    return true
  })
  assert.throws(() => expired.check('retry'), error => error.cause === firstFailure)
  assert.equal(exact.calls(), 2)
})

test('completeSetup cannot bypass an expired setup budget', () => {
  const fake = clock([0, limits.setupMilliseconds])
  const subject = createSnapshotDeadlines({ now: fake.now })
  assert.throws(() => subject.completeSetup(), error => {
    assert.equal(error.code, 'SNAPSHOT_DEADLINE_EXCEEDED')
    assert.equal(error.record.stage, 'setup-complete')
    assert.equal(error.record.phase, 'setup')
    return true
  })
  assert.equal(fake.calls(), 2)
  assert.equal(subject.lastObservation().passed, false)
})

test('comparison uses the original overall deadline after setup completes', () => {
  const fake = clock([5, 5 + 44 * 60 * 1000, 5 + limits.overallMilliseconds - 1, 5 + limits.overallMilliseconds])
  const subject = createSnapshotDeadlines({ now: fake.now })
  const setup = subject.completeSetup()
  assert.equal(setup.passed, true)
  assert.equal(setup.phase, 'setup')

  const beforeOverall = subject.check('comparison-progress')
  assert.equal(beforeOverall.phase, 'comparison')
  assert.equal(beforeOverall.elapsedMs, limits.overallMilliseconds - 1)
  assert.throws(() => subject.check('overall-expiry'), error => {
    assert.equal(error.code, 'SNAPSHOT_DEADLINE_EXCEEDED')
    assert.equal(error.record.phase, 'comparison')
    assert.equal(error.record.elapsedMs, limits.overallMilliseconds)
    return true
  })
  assert.equal(fake.calls(), 4)
})

test('duplicate setup completion fails without reading the clock or poisoning comparison', () => {
  const fake = clock([10, 11, 12])
  const subject = createSnapshotDeadlines({ now: fake.now })
  subject.completeSetup()
  assert.equal(fake.calls(), 2)
  assert.throws(() => subject.completeSetup(), /already completed/u)
  assert.equal(fake.calls(), 2)
  assert.equal(subject.check('comparison-still-live').passed, true)
  assert.equal(fake.calls(), 3)
})

test('invalid clock readings and reader exceptions retain a failed observation and cause', () => {
  for (const invalid of [Number.NaN, Number.POSITIVE_INFINITY, -1, undefined, 'invalid', Number.MAX_SAFE_INTEGER + 1]) {
    let calls = 0
    const subject = createSnapshotDeadlines({ now: () => ++calls === 1 ? 20 : invalid })
    assert.throws(() => subject.check('invalid-reading'), error => {
      assert.equal(error.code, 'SNAPSHOT_CLOCK_INVALID')
      assert.equal(error.record.observedNow, null)
      assert.equal(error.record.passed, false)
      return true
    })
    assert.throws(() => subject.check('no-retry'), /guard is failed/u)
    assert.equal(calls, 2)
  }

  const cause = new Error('clock port failed')
  let calls = 0
  const subject = createSnapshotDeadlines({ now: () => { if (++calls === 1) return 1; throw cause } })
  assert.throws(() => subject.check('reader-failure'), error => {
    assert.equal(error.code, 'SNAPSHOT_CLOCK_INVALID')
    assert.equal(error.cause, cause)
    assert.equal(error.record.observedNow, null)
    assert.equal(error.record.stage, 'reader-failure')
    return true
  })
  assert.throws(() => subject.check('no-retry'), error => error.cause?.code === 'SNAPSHOT_CLOCK_INVALID')
  assert.equal(calls, 2)
})

test('constructor and stage validation fail before an invalid clock is consumed', () => {
  assert.throws(() => createSnapshotDeadlines({ now: 1 }), TypeError)
  let calls = 0
  assert.throws(() => createSnapshotDeadlines({ now: () => { calls++; return -1 } }), /initial clock/u)
  assert.equal(calls, 1)

  const fake = clock([0, 1])
  const subject = createSnapshotDeadlines({ now: fake.now })
  assert.throws(() => subject.check('INVALID stage'), TypeError)
  assert.equal(fake.calls(), 1)
  assert.equal(subject.check('valid-stage').passed, true)
  assert.equal(fake.calls(), 2)
})

test('nondecreasing fractional readings are copied into frozen observations', () => {
  const fake = clock([20.25, 20.25, 21.5])
  const subject = createSnapshotDeadlines({ now: fake.now })
  const first = subject.check('first-sample')
  assert.equal(first.elapsedMs, 0)
  assert.equal(Object.isFrozen(first), true)
  const second = subject.check('second-sample')
  assert.equal(second.elapsedMs, 1.25)
  assert.equal(first.observedNow, 20.25)
  assert.equal(subject.lastObservation(), second)
  assert.throws(() => { second.observedNow = 0 }, TypeError)
  assert.equal(fake.calls(), 3)
})
