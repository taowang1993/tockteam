import assert from 'node:assert/strict'
import fs from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { createSnapshotProgress } from './saved-menu-snapshot-progress-writer.mjs'
import { withIpcParentFixture, seedIpcOwner } from './saved-menu-worker-progress-ipc-fixture.mjs'
import { runComparisonIpcActor } from './saved-menu-comparison-ipc-fixture.mjs'
import { captureRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

// The synthetic child's refusal path does not prove harness, performance, or native controls.
test('actual IPC owner refusal creates no checkpoint or acknowledgement and retires the child', { timeout: 30000 }, async t => {
  await withIpcParentFixture(t, 'owner-changed', async context => {
    const ownerSha256 = seedIpcOwner(context)
    const writer = createSnapshotProgress({ directory: context.root, rootIdentity: context.owner, ownerSha256 })
    const replacement = Buffer.from(JSON.stringify({ schemaVersion: 1, purpose: 'known-ipc-owner-replacement', version: 2 }) + '\n')
    fs.writeFileSync(join(context.root, 'owner-next.json'), replacement, { flag: 'wx', mode: 0o600 })
    fs.renameSync(join(context.root, 'owner-next.json'), join(context.root, 'owner.json'))
    const prior = context.captureKnown(), before = context.witness.snapshot()
    let writes = 0
    const result = await runComparisonIpcActor(t, context, 'owner-changed', ownerSha256, (stage, metadata) => { writes++; return writer.write(stage, metadata) })
    assert.equal(result.writerFailed, true); assert.ok(result.writerError instanceof assert.AssertionError)
    assert.equal(writes, 1); assert.equal(result.acknowledgementSends, 0); assert.equal(result.continued, undefined)
    assert.deepEqual(result.terminal, { code: 7, signal: null })
    assert.equal(result.childResult.success, false); assert.equal(result.childResult.progressCallbacks, 1)
    assert.equal(result.childResult.disconnectObserved, false); assert.equal(result.childResult.parentStopObserved, true)
    assert.equal(result.childResult.controlCallbacks, 1)
    assert.equal(result.parentDrain.status, 'rejected'); assert.strictEqual(result.parentDrain.value, result.writerError)
    assert.deepEqual(captureRosterFixture(context.root), prior)
    assert.equal(context.witness.snapshot().mutationEvents, before.mutationEvents)
  })
})
