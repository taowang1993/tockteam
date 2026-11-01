import assert from 'node:assert/strict'
import fs from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { createSnapshotProgress } from './saved-menu-snapshot-progress-writer.mjs'
import { createSnapshotProgressServer } from './saved-menu-worker-progress.mjs'
import { readSnapshotCheckpoint } from './saved-menu-snapshot-custody-collect.mjs'
import { runComparisonWorkerEvidence } from './saved-menu-comparison-worker.mjs'
import { collectComparisonWorkerCheckpoints } from './saved-menu-comparison-collector.mjs'
import { withComparisonCollectorFixture, seedComparisonCollectorOwner, comparisonCollectorIdentityFor } from './saved-menu-comparison-collector-fixture.mjs'

const controls = Object.freeze({ matrixFinished: false, sourceIntegrity: false, fixtureIntegrity: false,
  resourcesPassed: false, actorsStopped: false, fixtureRemoved: false, resultSaved: false })

test('collector rejects same-byte replacement against the original file identity captured before ACK', async t => {
  await withComparisonCollectorFixture(t, 'collector-identical-replacement', async context => {
    const ownerSha256 = seedComparisonCollectorOwner(context), identity = comparisonCollectorIdentityFor(context, ownerSha256)
    const writer = createSnapshotProgress({ directory: context.root, rootIdentity: context.owner, ownerSha256 })
    const reads = []
    const server = createSnapshotProgressServer({ identity, directory: context.root, writeCheckpoint(stage, metadata) {
      const receipt = writer.write(stage, metadata), selected = readSnapshotCheckpoint(receipt.path)
      assert.equal(selected.bytes, receipt.bytes); assert.equal(selected.sha256, receipt.sha256)
      reads.push(Object.freeze({ receipt, identity: Object.freeze({ ...selected.identity }) }))
      context.captureKnown()
      return receipt
    } })
    const record = context.createClient(identity)
    const result = await runComparisonWorkerEvidence({
      expectedButtons: 9,
      runParity: () => undefined,
      runCase: ({ round, comparator }) => ({ round, comparator, wallMs: 1, maxEventLoopGapMs: 1,
        restoredButtons: 9, closedControllers: 9, runtimeCalls: 0,
        nativeCallMs: comparator === 'batched-native-four' ? [1, 1] : [] }),
      request(stage, metadata) {
        const pending = record.start(stage, metadata), index = record.sent.length - 1
        const acknowledgement = server.receive(record.sent[index])
        record.client.receive(acknowledgement)
        record.callbacks[index](null)
        return pending
      },
    })
    assert.deepEqual(result, { completedCases: 9, workerFinished: true })
    assert.equal(reads.length, 19)
    assert.deepEqual(await record.client.drain(), { requestsAcknowledged: 19, lastCheckpointSequence: 18 })
    assert.ok(record.callbackCalls.every(count => count === 1))
    record.retiredVerified = true

    const first = reads[0], before = readSnapshotCheckpoint(first.receipt.path)
    assert.deepEqual(before.identity, first.identity)
    const replacement = join(context.root, 'checkpoint-next.json')
    fs.writeFileSync(replacement, before.content, { flag: 'wx', mode: 0o600 })
    fs.renameSync(replacement, first.receipt.path)
    // Advance cleanup custody after this known mutation, before invoking the collector.
    const priorCleanup = context.captureKnown()
    assert.ok(priorCleanup.totals.bytes <= 65536)
    const changed = readSnapshotCheckpoint(first.receipt.path)
    assert.equal(changed.sha256, first.receipt.sha256)
    assert.equal(changed.bytes, first.receipt.bytes)
    assert.notDeepEqual(changed.identity, first.identity)
    assert.throws(() => collectComparisonWorkerCheckpoints({ identity, directory: context.root,
      directoryIdentity: context.owner, expectedButtons: 9, reads, controls }), TypeError)
  })
})
