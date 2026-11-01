import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { createSnapshotProgress } from './saved-menu-snapshot-progress-writer.mjs'
import { readSnapshotCheckpoint } from './saved-menu-snapshot-custody-collect.mjs'
import { collectComparisonWorkerCheckpoints } from './saved-menu-comparison-collector.mjs'
import { withIpcParentFixture, seedIpcOwner } from './saved-menu-worker-progress-ipc-fixture.mjs'
import { runComparisonHarnessIpcActor } from './saved-menu-comparison-guarded-harness-ipc-fixture.mjs'

const controls = Object.freeze({ matrixFinished: false, sourceIntegrity: false, fixtureIntegrity: false,
  resourcesPassed: false, actorsStopped: false, fixtureRemoved: false, resultSaved: false })

function assertFixtureRetired(result) {
  const state = result.childResult.fixtureState
  assert.ok(state)
  for (const field of ['attempted', 'acknowledged', 'ready', 'sealed', 'disposed', 'removed', 'completePriorReceipt']) assert.equal(state[field], true)
  assert.equal(state.workActive, false); assert.equal(state.openMenus, 0)
  assert.ok(Number.isSafeInteger(state.removedBytes) && state.removedBytes > 0 && state.removedBytes <= 1048576)
  assert.deepEqual(state.witness, { failed: false, restored: true, openDescriptors: 0, openFileHandles: 0, pendingOperations: 0 })
  assert.deepEqual(result.childResult.fixtureCleanupFailureReports, [])
  assert.equal(result.childResult.controlPending, 0); assert.equal(result.childResult.drainSettled, true)
  assert.equal(result.childResult.listenerCleanupComplete, true); assert.equal(result.childResult.parentStopObserved, false)
  assert.equal(result.childResult.disconnectObserved, false)
  return state
}
function assertSyntheticGuard(report, expectedProofs) {
  assert.ok(report)
  assert.equal(report.disposed, true); assert.equal(report.cleanupAttempted, true); assert.equal(report.cleanupFailure, null)
  assert.equal(report.parityComplete, true)
  assert.equal(report.resourceEvidenceIsSummary, true); assert.equal(report.resourceReaderIsSynthetic, true)
  assert.equal(report.observationClockIsSynthetic, true); assert.equal(report.actualHostResourcesRead, false)
  assert.equal(report.nativeAddonLoaded, false); assert.equal(report.performanceMeasured, false)
  assert.match(report.resourceHistorySha256, /^[a-f0-9]{64}$/u)
  assert.equal(report.resourceReads, report.resourceSnapshotCount)
  assert.ok(Number.isSafeInteger(report.setupCurrentnessCalls) && report.setupCurrentnessCalls > 0)
  assert.equal(report.disposalCounterProofs.length, expectedProofs)
  for (const proof of report.disposalCounterProofs) { assert.equal(proof.passed, true); assert.deepEqual(proof.after, proof.before) }
  assert.deepEqual(report.parity, ['current-node', 'batched-node', 'batched-native-four'].map(comparator =>
    ({ comparator, restoredButtons: 9, closedControllers: 9, runtimeCalls: 0 })))
}

test('guarded tiny public harness preserves resource refusal and cleans outside failed work policy', { timeout: 45000 }, async t => {
  await withIpcParentFixture(t, 'guarded-tiny-public-resource-refused', async context => {
    const ownerSha256 = seedIpcOwner(context), reads = [], values = []
    const writer = createSnapshotProgress({ directory: context.root, rootIdentity: context.owner, ownerSha256 })
    const result = await runComparisonHarnessIpcActor(t, context, 'resource-refused', ownerSha256, (stage, metadata) => {
      const receipt = writer.write(stage, metadata); context.captureKnown()
      const selected = readSnapshotCheckpoint(receipt.path)
      assert.equal(selected.bytes, receipt.bytes); assert.equal(selected.sha256, receipt.sha256)
      const value = JSON.parse(selected.content.toString('utf8'))
      assert.deepEqual(value, { schemaVersion: 1, sequence: receipt.sequence, stage, ownerSha256, metadata })
      reads.push(Object.freeze({ receipt, identity: Object.freeze({ ...selected.identity }) })); values.push(value)
      return receipt
    })
    assert.deepEqual(result.terminal, { code: 7, signal: null }); assert.equal(result.writerFailed, false)
    assert.equal(result.continued, undefined); assert.equal(result.interrupted?.type, 'interrupted')
    assert.equal(reads.length, 1); assert.equal(values[0].stage, 'worker-before-case')
    assert.equal(result.acknowledgementSends, 1); assert.equal(result.deliveries.length, 1)
    assert.equal(result.deliveries[0].status, 'fulfilled')
    assert.equal(result.parentDrain.status, 'fulfilled')
    assert.deepEqual(result.parentDrain.value, { acknowledgementsSent: 1, lastCheckpointSequence: 0 })
    assert.equal(result.childResult.success, false); assert.equal(result.childResult.progressCallbacks, 1)
    assert.equal(result.childResult.controlCallbacks, 2); assert.equal(result.childResult.summary, null)
    assert.deepEqual(result.childResult.acknowledgements, [result.deliveries[0].value])
    assert.equal(result.childResult.acknowledgements[0].checkpointSha256, reads[0].receipt.sha256)
    assert.equal(result.childResult.acknowledgements[0].requestSha256, values[0].metadata.workerRequestSha256)
    assert.equal(result.childResult.harnessContract, null); assertFixtureRetired(result)
    const guard = result.childResult.guardContract; assertSyntheticGuard(guard, 1)
    assert.equal(guard.failed, true); assert.equal(guard.failureCode, 'SNAPSHOT_RESOURCE_REFUSED')
    assert.equal(guard.firstFailureIdentityMatchesCaught, true); assert.equal(guard.completedCases, 0)
    assert.deepEqual(guard.caseBoundaries, [{ round: 0, comparator: 'current-node', workReturned: false, passedBoundary: false }])
    assert.deepEqual(guard.sampleStages, { 'current-node': 8, 'batched-node': 8, 'batched-native-four': 8 })
    assert.equal(guard.resourceSnapshotCount, 30 + Math.floor(guard.setupCurrentnessCalls / 128))
    assert.equal(guard.resourcePassedCount, guard.resourceSnapshotCount - 1)
    assert.equal(guard.firstFailedResource.stage, 'before-case')
    assert.equal(guard.firstFailedResource.freeMemory, 512 * 1024 ** 2 - 1); assert.equal(guard.firstFailedResource.passed, false)
    assert.match(guard.firstFailedResource.issues, /Free memory below 512 MiB/u)
    const state = result.childResult.fixtureState
    assert.equal(state.controlCalls.sample, 24); assert.equal(state.controlCalls.now, 12)
    assert.ok(Number.isSafeInteger(state.controlCalls.ensureCurrent) && state.controlCalls.ensureCurrent > 0)
    const report = result.childResult.failureReport
    assert.equal(report.encoding, 'base64'); assert.equal(report.truncated, false)
    assert.ok(Number.isSafeInteger(report.bytes) && report.bytes > 0 && report.bytes <= 4096)
    const decoded = Buffer.from(report.prefixBase64, 'base64')
    assert.equal(decoded.toString('base64'), report.prefixBase64); assert.equal(decoded.length, report.bytes)
    assert.equal(createHash('sha256').update(decoded).digest('hex'), report.sha256)
    assert.match(decoded.toString('utf8'), /Snapshot resource boundary refused/u)
    const before = context.witness.snapshot()
    const collected = collectComparisonWorkerCheckpoints({ identity: result.identity, directory: context.root,
      directoryIdentity: context.owner, expectedButtons: 9, reads, controls })
    assert.equal(collected.completedCases, 0); assert.equal(collected.workerFinished, false)
    assert.deepEqual(collected.rows, []); assert.deepEqual(collected.files, reads)
    assert.deepEqual(collected.assessment, { evaluated: false, materialGain: null })
    assert.equal(context.witness.snapshot().mutationEvents, before.mutationEvents)
  })
})
