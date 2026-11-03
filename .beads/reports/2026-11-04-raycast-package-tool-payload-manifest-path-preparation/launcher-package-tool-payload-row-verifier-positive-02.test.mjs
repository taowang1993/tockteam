import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHash } from 'node:crypto'
import { makeToolPayloadRowsFixture } from './launcher-package-tool-payload-row-verifier-fixture-02.mjs'
import { verifyToolPayloadRows } from './launcher-package-tool-payload-row-verifier-02.mjs'

const sha256 = text => createHash('sha256').update(text).digest('hex')

test('verifies two synthetic saved payload row groups, absolute manifest bindings, and their summaries', () => {
  const input = makeToolPayloadRowsFixture()
  const before = structuredClone(input)
  for (const p of input.plan.plans) {
    assert.equal(p.sourcePackageRoot, `${p.sourceBase}/${p.root}`)
    assert.equal(p.manifest.path, `${p.sourcePackageRoot}/package.json`)
    assert.notEqual(p.manifest.path, `${p.root}/package.json`)
  }
  const result = verifyToolPayloadRows(input)
  const recordsJson = JSON.stringify(input.records)
  const rootSummariesJson = JSON.stringify(input.rootSummaries)

  assert.equal(input.records.length, 6)
  assert.equal(input.plan.plans.length, 2)
  assert.deepEqual(Object.keys(result).sort(), [
    'recordsSha256', 'rootSummariesSha256', 'encodedRecordsBytes', 'encodedRootSummariesBytes',
    'totals', 'sourceRootIndexes', 'verified', 'actualTargetFilesystemQueried',
    'packageExecutionAdmitted', 'actualPackageOwnerGo', 'wholeGoalComplete',
  ].sort())
  assert.deepEqual(input.plan.totals, {
    roots: 2,
    entries: 6,
    files: 4,
    directories: 2,
    symlinks: 0,
    logicalFileBytes: 54,
    maxFileBytes: 21,
    metadataBytesPerPassSum: input.plan.totals.metadataBytesPerPassSum,
    legacyCaptureRecordsJsonBytesSum: input.plan.totals.legacyCaptureRecordsJsonBytesSum,
    maxLegacyCaptureRecordsJsonBytes: input.plan.totals.maxLegacyCaptureRecordsJsonBytes,
    hashCallsPerActor: 8,
    hashBytesPerActor: 2 * input.plan.totals.logicalFileBytes,
    hashBytesCombined: 4 * input.plan.totals.logicalFileBytes,
    originalDirectories: 2,
    rootManifests: 2,
  })
  assert.deepEqual(result.sourceRootIndexes, [0, 261])
  assert.equal(result.recordsSha256, sha256(recordsJson))
  assert.equal(result.rootSummariesSha256, sha256(rootSummariesJson))
  assert.equal(result.encodedRecordsBytes, Buffer.byteLength(recordsJson))
  assert.equal(result.encodedRootSummariesBytes, Buffer.byteLength(rootSummariesJson))
  assert.deepEqual(result.totals, input.plan.totals)
  assert.equal(result.verified, true)
  assert.equal(result.actualTargetFilesystemQueried, false)
  assert.equal(result.packageExecutionAdmitted, false)
  assert.equal(result.actualPackageOwnerGo, false)
  assert.equal(result.wholeGoalComplete, false)
  assert.deepEqual(input, before)
})
