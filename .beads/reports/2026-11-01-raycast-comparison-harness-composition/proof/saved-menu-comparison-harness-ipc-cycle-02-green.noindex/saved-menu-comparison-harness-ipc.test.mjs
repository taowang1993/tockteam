import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createSnapshotProgress } from './saved-menu-snapshot-progress-writer.mjs'
import { readSnapshotCheckpoint } from './saved-menu-snapshot-custody-collect.mjs'
import { collectComparisonWorkerCheckpoints } from './saved-menu-comparison-collector.mjs'
import { withIpcParentFixture, seedIpcOwner } from './saved-menu-worker-progress-ipc-fixture.mjs'
import { runComparisonHarnessIpcActor } from './saved-menu-comparison-harness-ipc-fixture.mjs'

const controls = Object.freeze({ matrixFinished: false, sourceIntegrity: false, fixtureIntegrity: false,
  resourcesPassed: false, actorsStopped: false, fixtureRemoved: false, resultSaved: false })

// Future public harness integration remains simulated native/clock; all seven assessment controls remain false.
test('comparison IPC must satisfy the public harness observations and cleanup contract', { timeout: 30000 }, async t => {
  await withIpcParentFixture(t, 'comparison-harness-ipc-saved', async context => {
    const ownerSha256 = seedIpcOwner(context), reads = [], values = []
    const writer = createSnapshotProgress({ directory: context.root, rootIdentity: context.owner, ownerSha256 })
    const result = await runComparisonHarnessIpcActor(t, context, 'saved', ownerSha256, (stage, metadata) => {
      const receipt = writer.write(stage, metadata)
      // This known parent write is receipted before any later read or send can fail.
      context.captureKnown()
      const selected = readSnapshotCheckpoint(receipt.path)
      assert.equal(selected.bytes, receipt.bytes); assert.equal(selected.sha256, receipt.sha256)
      const value = JSON.parse(selected.content.toString('utf8'))
      assert.deepEqual(value, { schemaVersion: 1, sequence: receipt.sequence, stage, ownerSha256, metadata })
      reads.push(Object.freeze({ receipt, identity: Object.freeze({ ...selected.identity }) }))
      values.push(value)
      // The server cannot construct or send its ACK until this synchronous wrapper returns.
      return receipt
    })
    assert.deepEqual(result.terminal, { code: 0, signal: null })
    assert.equal(result.writerFailed, false)
    assert.equal(reads.length, 19)
    assert.equal(result.acknowledgementSends, 19); assert.equal(result.deliveries.length, 19)
    assert.equal(result.deliveries.every(record => record.status === 'fulfilled'), true)
    assert.equal(result.parentDrain.status, 'fulfilled')
    assert.deepEqual(result.parentDrain.value, { acknowledgementsSent: 19, lastCheckpointSequence: 18 })
    assert.ok(result.continued)
    assert.deepEqual(result.continued.summary, { requestsAcknowledged: 19, lastCheckpointSequence: 18 })
    assert.equal(result.continued.progressCallbacks, 19)
    assert.equal(result.childResult.success, true); assert.equal(result.childResult.controlCallbacks, 2)
    assert.equal(result.childResult.disconnectObserved, false); assert.equal(result.childResult.parentStopObserved, false)
    assert.deepEqual(result.childResult.acknowledgements, result.continued.acknowledgements)
    assert.equal(result.continued.acknowledgements.length, 19)
    for (let index = 0; index < 19; index++) {
      const acknowledgement = result.continued.acknowledgements[index], read = reads[index]
      assert.deepEqual(acknowledgement, result.deliveries[index].value)
      assert.equal(acknowledgement.checkpointSequence, read.receipt.sequence)
      assert.equal(acknowledgement.checkpointBytes, read.receipt.bytes)
      assert.equal(acknowledgement.checkpointSha256, read.receipt.sha256)
      assert.equal(acknowledgement.requestSha256, values[index].metadata.workerRequestSha256)
    }
    const before = context.witness.snapshot()
    const collected = collectComparisonWorkerCheckpoints({ identity: result.identity, directory: context.root,
      directoryIdentity: context.owner, expectedButtons: 9, reads, controls })
    assert.equal(collected.completedCases, 9); assert.equal(collected.workerFinished, true)
    assert.deepEqual(collected.files, reads)
    assert.deepEqual(collected.assessment, { evaluated: false, materialGain: null })
    const comparators = ['current-node', 'batched-node', 'batched-native-four']
    assert.deepEqual(collected.rows, Array.from({ length: 9 }, (_, index) => {
      const round = Math.floor(index / 3), comparator = comparators[(round + index % 3) % 3]
      return { round, comparator, wallMs: 7, maxEventLoopGapMs: 9, restoredButtons: 9,
        closedControllers: 9, runtimeCalls: 0, nativeCallMs: comparator === 'batched-native-four' ? [1, 1] : [] }
    }))
    assert.equal(context.witness.snapshot().mutationEvents, before.mutationEvents)
    assert.equal(context.witness.snapshot().openDescriptors, 0)
    assert.equal(context.witness.snapshot().openFileHandles, 0)
    assert.equal(context.witness.snapshot().pendingOperations, 0)
    assert.deepEqual(result.childResult.harnessContract, {
      parityCases: 3, timedCases: 9, restores: 12, simulatedControllersClosed: 108,
      sampleEvents: 96, manualClockReads: 48, fakeNativeCalls: 8, harnessDisposed: true,
      fixtureRemoved: true, nativeAddonLoaded: false, actualHostClockUsed: false,
      actualHostResourcesRead: false, performanceMeasured: false,
    })
  })
})
