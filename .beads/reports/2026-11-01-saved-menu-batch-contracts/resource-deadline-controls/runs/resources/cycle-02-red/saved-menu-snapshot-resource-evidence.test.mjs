import assert from 'node:assert/strict'
import { test } from 'node:test'
import { encodeSnapshotCheckpoint } from './saved-menu-snapshot-progress.mjs'
import { createSnapshotResourceBoundary } from './saved-menu-snapshot-resources.mjs'

test('an invalid large resource value remains recordable in bounded scalar progress evidence', () => {
  const raw = { availableMemory: 8 * 1024 ** 3, constrainedMemory: 0, freeMemory: 1024 ** 3,
    totalMemory: 32 * 1024 ** 3, rss: Number.MAX_SAFE_INTEGER + 1, heapTotal: 8 * 1024 ** 2,
    heapUsed: 4 * 1024 ** 2, external: 1024, arrayBuffers: 512, diskFreeBytes: 24 * 1024 ** 3 }
  const boundary = createSnapshotResourceBoundary({ readResources: () => raw })
  let refusal
  assert.throws(() => boundary.check('before-owner'), error => {
    refusal = error
    assert.equal(error.code, 'SNAPSHOT_RESOURCE_REFUSED')
    return true
  })
  let bytes
  assert.doesNotThrow(() => {
    bytes = encodeSnapshotCheckpoint({ sequence: 0, stage: 'resource-refusal', ownerSha256: 'a'.repeat(64), metadata: refusal.record })
  })
  const saved = JSON.parse(bytes)
  assert.equal(saved.metadata.rss, String(raw.rss))
  assert.equal(saved.metadata.passed, false)
  assert.match(saved.metadata.issues, /rss must be a nonnegative safe integer/u)
})
