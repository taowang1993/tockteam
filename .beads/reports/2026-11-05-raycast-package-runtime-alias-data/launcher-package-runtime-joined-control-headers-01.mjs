import assert from 'node:assert/strict'

// Internal control headers come from the pinned reader's canonical JSON packets.
export function assertRuntimeJoinedControlHeaders({ scope, result, summary, inputs }) {
  const source = scope.source
  assert.equal(result.schema, 'runtime-full-own-stream-join-result/v1')
  assert.equal(summary.schema, 'runtime-full-own-stream-join-summary/v1')
  assert.equal(inputs.schema, 'runtime-full-own-stream-join-inputs/v1')
  for (const doc of [result, summary, inputs]) {
    assert.equal(doc.head, source.acceptedAtHistoricalHead)
    for (const key of ['aliasesResolved', 'copyEligible', 'packageExecutionAdmitted', 'actualPackageOwnerGo', 'wholeGoalComplete']) assert.equal(doc[key], false)
  }
  assert.deepEqual(inputs.scope, result.scope)
  assert.deepEqual(inputs.code, result.code)
  assert.deepEqual(inputs.expected.counts, source.counts)
  assert.deepEqual(inputs.expected.groups, source.groups)
  assert.deepEqual(inputs.modulePins.rowNormalizer, scope.modules.rowNormalizer)
  if (Object.hasOwn(inputs, 'metadataCandidateOnly')) assert.equal(inputs.metadataCandidateOnly, true)
  assert.equal(result.root, source.root)
  assert.deepEqual(result.inputManifest, source.inputs)
  assert.deepEqual(result.summary, source.summary)
  assert.deepEqual(result.topCatalogs, source.topCatalogs)
  assert.equal(result.allExpectedOwnMetadataJoined, true)
  assert.equal(result.unacceptedUntilCallerVerification, true)
  assert.equal(result.metadataCandidateOnly, true)
  assert.equal(summary.metadataCandidateOnly, true)
  assert.equal(summary.allIndexedOwnFilesReadOnce, true)
  assert.equal(summary.originalPayloadBodyQueries, 0)
  assert.equal(summary.join.allExpectedOwnMetadataJoined, true)
  assert.equal(summary.join.metadataCandidateOnly, true)
  assert.deepEqual(summary.join.counts, source.counts)
  assert.deepEqual(summary.join.groups, source.groups)
  const expectedOutput = {
    events: source.events,
    wireBytes: source.wireBytes,
    wireSha256: source.wireSha256,
    dataShards: source.shards,
    indexPages: source.indexes,
    indexCatalogs: source.catalogs
  }
  assert.deepEqual(result.output, expectedOutput)
  assert.deepEqual(summary.output, expectedOutput)
  return true
}
