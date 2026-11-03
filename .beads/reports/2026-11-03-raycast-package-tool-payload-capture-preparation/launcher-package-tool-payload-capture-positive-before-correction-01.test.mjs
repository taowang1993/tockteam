import assert from 'node:assert/strict'
import { test } from 'node:test'
import { makeToolPayloadFixture } from './launcher-package-tool-payload-capture-fixture-01.mjs'

test('captures 245 synthetic tool payload roots with exact bounded hash accounting', async () => {
  const fixture = makeToolPayloadFixture()
  const { createToolPayloadCaptureSession } = await import('./launcher-package-tool-payload-capture-01.mjs')
  let now = 0
  const session = createToolPayloadCaptureSession({
    uid: 501,
    maxPortCalls: 4_000_000,
    maxHashBytes: 137_954_692,
    deadlineMs: 180_000,
    now: () => now++,
  })

  const capturedIndices = []
  for (const item of fixture.cases) {
    const captured = session.capture(item.request, item.ports)
    capturedIndices.push(captured.sourceRootIndex)
    assert.equal(captured.snapshotComplete, true)
    assert.equal(captured.captureComplete, true)
    assert.equal(captured.namespace.metadataSha256, item.request.namespace.metadataSha256)
    assert.equal(captured.records.length, item.expectedRecords.length)
    assert.deepEqual(captured.records, item.expectedRecords)
    const manifest = captured.records.find(record => record.row.path === `${item.request.root}/package.json`)
    assert.ok(manifest)
    assert.equal(manifest.row.sha256, item.request.manifestSha256)
    assert.equal(manifest.row.bytes, item.request.manifestBytes)
    assert.equal(item.hashStats.calls, 2 * item.request.namespace.files)
    assert.equal(item.hashStats.bytes, 2 * item.request.namespace.logicalFileBytes)
  }

  assert.deepEqual(capturedIndices, fixture.cases.map(item => item.request.sourceRootIndex))
  assert.ok(capturedIndices.includes(9) && capturedIndices.includes(85) && capturedIndices.includes(261))
  assert.deepEqual(session.summary(), {
    completedRoots: 245,
    portCalls: session.summary().portCalls,
    hashCalls: fixture.cases.reduce((sum, item) => sum + 2 * item.request.namespace.files, 0),
    hashBytes: 2 * fixture.totalFileBytes,
    failed: false,
  })
})
