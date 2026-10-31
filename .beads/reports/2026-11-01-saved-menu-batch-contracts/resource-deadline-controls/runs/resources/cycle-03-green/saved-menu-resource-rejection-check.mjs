import assert from 'node:assert/strict'
import { createSnapshotResourceBoundary } from './saved-menu-snapshot-resources.mjs'

// Isolated CLI control: the temporary listener belongs only to this short-lived Node process.
const orphaned = [], reason = new Error('Injected asynchronous resource reader failure')
const listener = value => { orphaned.push(value) }
process.on('unhandledRejection', listener)
try {
  let reads = 0, refusal
  const boundary = createSnapshotResourceBoundary({ readResources: () => { reads++;return Promise.reject(reason) } })
  assert.throws(() => boundary.check('before-owner'), error => {
    refusal = error
    assert.equal(error.code, 'SNAPSHOT_RESOURCE_REFUSED')
    return true
  })
  await new Promise(resolve => setImmediate(resolve))
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(orphaned, [], 'A rejected reader must not escape as an unhandled rejection')
  assert.equal(boundary.readerRejection().observed, true)
  assert.equal(boundary.readerRejection().reason, reason)
  assert.throws(() => boundary.check('no-retry'), error => error.cause === refusal)
  assert.equal(reads, 1)
  console.log(JSON.stringify({ scope: 'Isolated rejected-Promise control only', checksPassed: true, unhandledRejections: orphaned.length,
    rejectionRetained: true, resourceReads: reads, actualHostResourcesRead: false, actorCustodyEstablished: false, fullGoalComplete: false }))
} finally {
  process.removeListener('unhandledRejection', listener)
}
