import assert from 'node:assert/strict'
import { test } from 'node:test'
import { makeToolPayloadPlanFixture } from './launcher-package-tool-payload-plan-fixture-01.mjs'

const EXPECTED_TOTALS = {
  roots: 245,
  entries: 7529,
  files: 6627,
  directories: 902,
  symlinks: 0,
  logicalFileBytes: 68977346,
  maxFileBytes: 8589312,
  metadataBytesPerPassSum: 1561634,
  legacyCaptureRecordsJsonBytesSum: 2212550,
  maxLegacyCaptureRecordsJsonBytes: 308720,
  hashCallsPerActor: 13254,
  hashBytesPerActor: 137954692,
  hashBytesCombined: 275909384,
  originalDirectories: 762,
  rootManifests: 245,
}

function assertDeepFrozen(value, seen = new Set()) {
  if (!value || typeof value !== 'object' || seen.has(value)) return
  seen.add(value)
  assert.equal(Object.isFrozen(value), true)
  for (const child of Object.values(value)) assertDeepFrozen(child, seen)
}

test('prepares the 245 saved tool payload plans in original order without filesystem admission', async () => {
  const fixture = await makeToolPayloadPlanFixture()
  const { prepareToolPayloadPlan } = await import('./launcher-package-tool-payload-plan-01.mjs')
  const result = prepareToolPayloadPlan(fixture.input)

  assert.deepEqual(Object.keys(result).sort(), [
    'actualPayloadHashQueryGo', 'actualTargetFilesystemQueried', 'actualPackageOwnerGo',
    'candidateOnly', 'namespaceRowsJsonBytes', 'namespaceRowsSha256', 'originalDirectories',
    'packageExecutionAdmitted', 'plans', 'savedDataOnly', 'totals', 'wholeGoalComplete',
  ].sort())
  assert.equal(fixture.namespaceRows.length, 245)
  assert.equal(fixture.namespaceRowsSha256, '7064eb4660dc02f585dd58f8314e61b97c9e8f0b9694bfeadf4b469a6aa1d085')
  assert.equal(fixture.namespaceRowsJsonBytes, 80274)
  assert.deepEqual(fixture.totals, EXPECTED_TOTALS)
  assert.equal(result.namespaceRowsSha256, '7064eb4660dc02f585dd58f8314e61b97c9e8f0b9694bfeadf4b469a6aa1d085')
  assert.equal(result.namespaceRowsJsonBytes, 80274)
  assert.equal(result.plans.length, 245)
  assert.deepEqual(result.totals, EXPECTED_TOTALS)
  assert.deepEqual(result.originalDirectories, fixture.originalPlan.originalDirectories)
  assert.equal(result.originalDirectories.length, 762)

  for (let i = 0; i < result.plans.length; i++) {
    const original = fixture.originalPlan.plans[i]
    const savedRow = fixture.namespaceRows[i]
    const { perPassPortCalls, totalPortCalls, ...namespace } = savedRow.namespace
    assert.equal(savedRow.sourceNodeIndex, original.sourceNodeIndex)
    const expectedRequest = {
      sourceRootIndex: original.sourceNodeIndex,
      root: original.root,
      rootIdentity: original.identity,
      manifestIdentity: original.manifest.identity,
      manifestBytes: original.manifest.bytes,
      manifestSha256: original.manifest.sha256,
      namespace,
    }
    assert.deepEqual(result.plans[i], { ...original, request: expectedRequest })
    assert.equal(result.plans[i].request.sourceRootIndex, original.sourceNodeIndex)
    assert.deepEqual(result.plans[i].request.rootIdentity, original.identity)
    assert.deepEqual(result.plans[i].request.manifestIdentity, original.manifest.identity)
    assert.equal(result.plans[i].request.manifestBytes, original.manifest.bytes)
    assert.equal(result.plans[i].request.manifestSha256, original.manifest.sha256)
    assert.deepEqual(result.plans[i].request.namespace, namespace)
    assert.equal(Object.hasOwn(result.plans[i].request.namespace, 'perPassPortCalls'), false)
    assert.equal(Object.hasOwn(result.plans[i].request.namespace, 'totalPortCalls'), false)
  }

  assert.equal(result.candidateOnly, true)
  assert.equal(result.savedDataOnly, true)
  assert.equal(result.actualTargetFilesystemQueried, false)
  assert.equal(result.actualPayloadHashQueryGo, false)
  assert.equal(result.packageExecutionAdmitted, false)
  assert.equal(result.actualPackageOwnerGo, false)
  assert.equal(result.wholeGoalComplete, false)
  assertDeepFrozen(result)
})
