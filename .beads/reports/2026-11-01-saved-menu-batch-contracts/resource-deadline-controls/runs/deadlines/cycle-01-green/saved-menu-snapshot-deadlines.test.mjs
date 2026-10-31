import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createSnapshotDeadlines } from './saved-menu-snapshot-deadlines.mjs'

test('a backwards clock refuses work permanently instead of extending the deadline', t => {
  let time = 100, reads = 0
  const guard = createSnapshotDeadlines({ now: () => { reads++;return time } })
  time = 99
  let original
  assert.throws(() => guard.check('before-fixture'), error => {
    original = error
    assert.equal(error.code, 'SNAPSHOT_CLOCK_INVALID')
    assert.equal(error.record.observedNow, 99)
    assert.equal(error.record.passed, false)
    return true
  })
  time = 101
  assert.throws(() => guard.check('source-creation'), error => {
    assert.equal(error.message, 'Snapshot deadline guard is failed')
    assert.equal(error.cause, original)
    return true
  })
  assert.equal(reads, 2)
  assert.equal(guard.lastObservation(), original.record)
  t.diagnostic(JSON.stringify({ event: 'deadline-control-only', actualClockOrJobRun: false, clockReads: reads, cleanupAuthority: false }))
})
