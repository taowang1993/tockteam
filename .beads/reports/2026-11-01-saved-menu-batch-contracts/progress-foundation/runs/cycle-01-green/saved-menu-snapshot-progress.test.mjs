import assert from 'node:assert/strict'
import { test } from 'node:test'
import { encodeSnapshotCheckpoint } from './saved-menu-snapshot-progress.mjs'

test('checkpoint encoding refuses binary arguments instead of serializing their contents', () => {
  const record = {
    sequence: 0,
    stage: 'before-fixture',
    ownerSha256: 'a'.repeat(64),
    metadata: { phase: 'setup', payload: Buffer.from([1, 2, 3]) },
  }
  assert.throws(() => encodeSnapshotCheckpoint(record), { name: 'TypeError', message: /scalar metadata/u })
})
