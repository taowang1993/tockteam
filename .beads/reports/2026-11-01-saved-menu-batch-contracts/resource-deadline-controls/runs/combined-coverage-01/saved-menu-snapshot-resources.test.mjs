import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createSnapshotResourceBoundary } from './saved-menu-snapshot-resources.mjs'

test('a resource refusal is retained and prevents another resource read or retry', t => {
  const good = { availableMemory: 8 * 1024 ** 3, constrainedMemory: 0, freeMemory: 1024 ** 3,
    totalMemory: 32 * 1024 ** 3, rss: 64 * 1024 ** 2, heapTotal: 8 * 1024 ** 2,
    heapUsed: 4 * 1024 ** 2, external: 1024, arrayBuffers: 512, diskFreeBytes: 24 * 1024 ** 3 }
  let reads = 0
  const boundary = createSnapshotResourceBoundary({ readResources: () => ++reads === 1 ? { ...good, freeMemory: 512 * 1024 ** 2 - 1 } : good })
  let original
  assert.throws(() => boundary.check('before-owner'), error => {
    original = error
    assert.equal(error.code, 'SNAPSHOT_RESOURCE_REFUSED')
    assert.equal(error.record.freeMemory, 536870911)
    assert.equal(error.record.passed, false)
    assert.match(error.record.issues, /Free memory below 512 MiB/u)
    return true
  })
  assert.throws(() => boundary.check('before-fixture'), error => {
    assert.equal(error.message, 'Resource boundary is failed')
    assert.equal(error.cause, original)
    return true
  })
  assert.equal(reads, 1)
  assert.deepEqual(boundary.snapshots(), [original.record])
  t.diagnostic(JSON.stringify({ event: 'resource-boundary-control-only', readings: reads, actualHostResourcesRead: false, actorCustodyEstablished: false }))
})
