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
    assert.equal(captured.captureComplete, true)
    assert.equal(captured.atomicSnapshot, false)
    assert.equal(captured.sourcePayloadProvenanceAttested, false)
    assert.equal(captured.packageExecutionAdmitted, false)
    assert.deepEqual(captured.namespace, item.request.namespace)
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
  const summary = session.summary()
  assert.equal(summary.completedRoots, 245)
  assert.ok(Number.isSafeInteger(summary.portCalls) && summary.portCalls > 0 && summary.portCalls <= 4_000_000)
  assert.equal(summary.hashCalls, fixture.cases.reduce((sum, item) => sum + 2 * item.request.namespace.files, 0))
  assert.equal(summary.hashBytes, 2 * fixture.totalFileBytes)
  assert.equal(summary.failed, false)
})
