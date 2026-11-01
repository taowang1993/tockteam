import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { createSnapshotProgress } from './saved-menu-snapshot-progress-writer.mjs'
import { withIpcParentFixture, seedIpcOwner } from './saved-menu-worker-progress-ipc-fixture.mjs'
import { runComparisonHarnessIpcActor } from './saved-menu-comparison-harness-ipc-fixture.mjs'
import { captureRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

// Exercises the tiny public harness through parity before first-case refusal; native and clock ports are simulated, with no performance claim.
test('actual tiny public harness IPC owner refusal cleans up after parity with simulated native and clock', { timeout: 30000 }, async t => {
  await withIpcParentFixture(t, 'comparison-harness-owner-changed', async context => {
    const ownerSha256 = seedIpcOwner(context)
    const writer = createSnapshotProgress({ directory: context.root, rootIdentity: context.owner, ownerSha256 })
    const replacement = Buffer.from(JSON.stringify({ schemaVersion: 1, purpose: 'known-ipc-owner-replacement', version: 2 }) + '\n')
    fs.writeFileSync(join(context.root, 'owner-next.json'), replacement, { flag: 'wx', mode: 0o600 })
    fs.renameSync(join(context.root, 'owner-next.json'), join(context.root, 'owner.json'))
    const prior = context.captureKnown(), before = context.witness.snapshot()
    let writes = 0
    const result = await runComparisonHarnessIpcActor(t, context, 'owner-changed', ownerSha256,
      (stage, metadata) => { writes++; return writer.write(stage, metadata) })
    assert.equal(result.writerFailed, true); assert.ok(result.writerError instanceof assert.AssertionError)
    assert.equal(writes, 1); assert.equal(result.acknowledgementSends, 0); assert.equal(result.continued, undefined)
    assert.deepEqual(result.terminal, { code: 7, signal: null })
    assert.equal(result.childResult.success, false); assert.equal(result.childResult.progressCallbacks, 1)
    assert.equal(result.childResult.disconnectObserved, false); assert.equal(result.childResult.parentStopObserved, true)
    assert.equal(result.childResult.controlCallbacks, 1)
    assert.equal(result.parentDrain.status, 'rejected'); assert.strictEqual(result.parentDrain.value, result.writerError)

    assert.strictEqual(result.childResult.harnessContract, null)
    const fixtureState = result.childResult.fixtureState
    assert.ok(fixtureState && typeof fixtureState === 'object')
    for (const field of ['attempted', 'acknowledged', 'ready', 'sealed', 'disposed', 'removed', 'completePriorReceipt']) {
      assert.equal(fixtureState[field], true, `Expected fixtureState.${field}`)
    }
    assert.equal(fixtureState.workActive, false)
    assert.equal(fixtureState.openMenus, 0)
    assert.ok(Number.isSafeInteger(fixtureState.removedBytes) && fixtureState.removedBytes > 0 && fixtureState.removedBytes <= 1048576)
    assert.deepEqual(fixtureState.witness, {
      failed: false, restored: true, openDescriptors: 0, openFileHandles: 0, pendingOperations: 0,
    })
    assert.deepEqual(result.childResult.fixtureCleanupFailureReports, [])

    const report = result.childResult.failureReport
    assert.ok(report && typeof report === 'object')
    assert.equal(report.encoding, 'base64')
    assert.equal(report.truncated, false)
    assert.ok(Number.isSafeInteger(report.bytes) && report.bytes >= 1 && report.bytes <= 4096)
    assert.equal(typeof report.prefixBase64, 'string')
    const decoded = Buffer.from(report.prefixBase64, 'base64')
    assert.equal(decoded.toString('base64'), report.prefixBase64, 'Failure report must use canonical base64')
    assert.equal(decoded.length, report.bytes)
    assert.equal(createHash('sha256').update(decoded).digest('hex'), report.sha256)
    assert.ok(decoded.toString('utf8').includes('Parent refused progress before acknowledgement'))

    assert.deepEqual(captureRosterFixture(context.root), prior)
    assert.equal(context.witness.snapshot().mutationEvents, before.mutationEvents)
  })
})
