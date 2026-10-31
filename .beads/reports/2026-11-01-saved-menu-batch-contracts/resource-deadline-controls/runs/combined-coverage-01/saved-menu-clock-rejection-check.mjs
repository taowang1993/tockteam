import assert from 'node:assert/strict'
import { createSnapshotDeadlines } from './saved-menu-snapshot-deadlines.mjs'

// This listener is confined to the isolated short-lived control CLI.
const orphaned = [], reason = new Error('Injected asynchronous clock failure')
const listener = value => { orphaned.push(value) }
process.on('unhandledRejection', listener)
try {
  let reads = 0, refusal
  assert.throws(() => createSnapshotDeadlines({ now: () => { reads++;return Promise.reject(reason) } }), error => {
    refusal = error
    return error instanceof TypeError && /initial clock/u.test(error.message)
  })
  await new Promise(resolve => setImmediate(resolve))
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(orphaned, [], 'A rejected clock port must not escape as an unhandled rejection')
  assert.equal(refusal.code, 'SNAPSHOT_CLOCK_INVALID')
  assert.equal(refusal.readerRejection().observed, true)
  assert.equal(refusal.readerRejection().reason, reason)
  assert.equal(refusal.record.passed, false)
  assert.equal(reads, 1)
  console.log(JSON.stringify({ scope: 'Isolated clock Promise protocol control only', checksPassed: true, unhandledRejections: orphaned.length,
    rejectionRetained: true, clockReads: reads, actualHostClockOrJobRun: false, actorCustodyEstablished: false, fullGoalComplete: false }))
} finally { process.removeListener('unhandledRejection', listener) }
