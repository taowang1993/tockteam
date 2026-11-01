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

test('guarded tiny public harness forwards synthetic controls and retires all cases and actors', { timeout: 45000 }, async t => {
  await withIpcParentFixture(t, 'guarded-tiny-public-saved', async context => {
    const ownerSha256 = seedIpcOwner(context), reads = [], values = []
    const writer = createSnapshotProgress({ directory: context.root, rootIdentity: context.owner, ownerSha256 })
    const result = await runComparisonHarnessIpcActor(t, context, 'saved', ownerSha256, (stage, metadata) => {
      const receipt = writer.write(stage, metadata)
      context.captureKnown()
      const selected = readSnapshotCheckpoint(receipt.path)
      assert.equal(selected.bytes, receipt.bytes); assert.equal(selected.sha256, receipt.sha256)
      const value = JSON.parse(selected.content.toString('utf8'))
      assert.deepEqual(value, { schemaVersion: 1, sequence: receipt.sequence, stage, ownerSha256, metadata })
      reads.push(Object.freeze({ receipt, identity: Object.freeze({ ...selected.identity }) })); values.push(value)
      return receipt
    })
    assert.deepEqual(result.terminal, { code: 0, signal: null }); assert.equal(result.writerFailed, false)
    assert.equal(result.interrupted, undefined); assert.ok(result.continued)
    assert.equal(reads.length, 19); assert.equal(result.acknowledgementSends, 19); assert.equal(result.deliveries.length, 19)
    assert.ok(result.deliveries.every(record => record.status === 'fulfilled'))
    assert.equal(result.parentDrain.status, 'fulfilled')
    assert.deepEqual(result.parentDrain.value, { acknowledgementsSent: 19, lastCheckpointSequence: 18 })
    assert.deepEqual(result.continued.summary, { requestsAcknowledged: 19, lastCheckpointSequence: 18 })
    assert.equal(result.childResult.success, true); assert.equal(result.childResult.progressCallbacks, 19)
    assert.equal(result.childResult.controlCallbacks, 2); assert.equal(result.continued.progressCallbacks, 19)
    assert.deepEqual(result.childResult.acknowledgements, result.continued.acknowledgements)
    for (let index = 0; index < 19; index++) {
      const acknowledgement = result.continued.acknowledgements[index]
      assert.deepEqual(acknowledgement, result.deliveries[index].value)
      assert.equal(acknowledgement.checkpointSequence, reads[index].receipt.sequence)
      assert.equal(acknowledgement.checkpointBytes, reads[index].receipt.bytes)
      assert.equal(acknowledgement.checkpointSha256, reads[index].receipt.sha256)
      assert.equal(acknowledgement.requestSha256, values[index].metadata.workerRequestSha256)
    }
    const before = context.witness.snapshot()
    const collected = collectComparisonWorkerCheckpoints({ identity: result.identity, directory: context.root,
      directoryIdentity: context.owner, expectedButtons: 9, reads, controls })
    assert.equal(collected.completedCases, 9); assert.equal(collected.workerFinished, true)
    assert.deepEqual(collected.files, reads); assert.deepEqual(collected.assessment, { evaluated: false, materialGain: null })
    const names = ['current-node', 'batched-node', 'batched-native-four']
    assert.deepEqual(collected.rows, Array.from({ length: 9 }, (_, index) => {
      const round = Math.floor(index / 3), comparator = names[(round + index % 3) % 3]
      return { round, comparator, wallMs: 7, maxEventLoopGapMs: 9, restoredButtons: 9,
        closedControllers: 9, runtimeCalls: 0, nativeCallMs: comparator === 'batched-native-four' ? [1, 1] : [] }
    }))
    assert.equal(context.witness.snapshot().mutationEvents, before.mutationEvents)
    const state = assertFixtureRetired(result), { controlCalls, ...contract } = result.childResult.harnessContract
    assert.deepEqual(contract, { parityCases: 3, timedCases: 9, restores: 12, simulatedControllersClosed: 108,
      sampleEvents: 96, injectedClockReads: 48, fakeNativeCalls: 8, controlPromiseRejectionObserved: false,
      harnessDisposed: true, fixtureRemoved: true, nativeAddonLoaded: false, clockSource: 'caller control',
      resourceSource: 'caller control', observerUsesFixedSyntheticValues: true, performanceMeasured: false })
    assert.equal(controlCalls.sample, 96); assert.equal(controlCalls.now, 48)
    assert.ok(Number.isSafeInteger(controlCalls.ensureCurrent) && controlCalls.ensureCurrent > 0)
    assert.deepEqual(state.controlCalls, controlCalls); assert.equal(state.controlPromiseRejectionObserved, false)
    const guard = result.childResult.guardContract; assertSyntheticGuard(guard, 2)
    assert.equal(guard.failed, false); assert.equal(guard.failureCode, null); assert.equal(guard.firstFailureIdentityMatchesCaught, null)
    assert.equal(guard.completedCases, 9); assert.equal(guard.caseBoundaries.length, 9)
    assert.ok(guard.caseBoundaries.every(row => row.workReturned && row.passedBoundary))
    assert.deepEqual(guard.sampleStages, Object.fromEntries(names.map(name => [name, 32])))
    assert.equal(guard.firstFailedResource, null); assert.equal(guard.resourcePassedCount, guard.resourceSnapshotCount)
    assert.equal(guard.resourceSnapshotCount, 119 + Math.floor(guard.setupCurrentnessCalls / 128))
  })
})
