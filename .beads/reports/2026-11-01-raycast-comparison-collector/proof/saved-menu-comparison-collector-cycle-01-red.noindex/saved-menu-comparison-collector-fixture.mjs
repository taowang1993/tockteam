import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import * as fsNamespace from 'node:fs'
import promises, * as promiseNamespace from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createSnapshotProgressClient } from './saved-menu-worker-progress.mjs'
import { installFixtureMutationWitness } from './saved-menu-fixture-mutation-witness.mjs'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const workBase = fileURLToPath(new URL('.', import.meta.url))
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const syncNames = ['mkdirSync', 'chmodSync', 'openSync', 'fchmodSync', 'writeFileSync', 'fsyncSync', 'closeSync', 'renameSync', 'unlinkSync', 'rmdirSync', 'rmSync']
const promiseNames = ['mkdir', 'open', 'rename', 'chmod', 'rm']
const originalSync = Object.fromEntries(syncNames.map(name => [name, fs[name]]))
const originalSyncDescriptors = Object.fromEntries(syncNames.map(name => [name, Object.getOwnPropertyDescriptor(fs, name)]))
const originalPromises = Object.fromEntries(promiseNames.map(name => [name, promises[name]]))
const originalPromiseDescriptors = Object.fromEntries(promiseNames.map(name => [name, Object.getOwnPropertyDescriptor(promises, name)]))
const native = Object.freeze({ mkdirSync: fs.mkdirSync, lstatSync: fs.lstatSync, readdirSync: fs.readdirSync, realpathSync: fs.realpathSync })

function ownerPin(root) {
  const stat = native.lstatSync(root)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(stat.uid, process.getuid()); assert.equal(stat.mode & 0o777, 0o700)
  assert.equal(native.realpathSync(root), root)
  return { path: root, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
}
function assertOwner(root, owner) { assert.deepEqual(ownerPin(root), owner) }
function bindingsRestored() {
  assert.strictEqual(fsNamespace.default, fs); assert.strictEqual(promiseNamespace.default, promises)
  for (const name of syncNames) {
    assert.strictEqual(fs[name], originalSync[name]); assert.strictEqual(fsNamespace[name], originalSync[name])
    assert.deepEqual(Object.getOwnPropertyDescriptor(fs, name), originalSyncDescriptors[name])
  }
  for (const name of promiseNames) {
    assert.strictEqual(promises[name], originalPromises[name]); assert.strictEqual(promiseNamespace[name], originalPromises[name])
    assert.deepEqual(Object.getOwnPropertyDescriptor(promises, name), originalPromiseDescriptors[name])
  }
}
const observe = promise => {
  const state = { status: 'pending', value: undefined }
  promise.then(value => { state.status = 'fulfilled'; state.value = value }, reason => { state.status = 'rejected'; state.value = reason })
  return state
}
export async function withComparisonCollectorFixture(t, label, body) {
  const root = join(workBase, 'tockteam-user-raycast-roster-' + randomUUID() + '.noindex')
  let attempted = false, acknowledged = false, owner, witness, cleanupReceipt, primaryFailed = false, primary
  let drainConfirmed = false, restored = false, guardChecks = 0
  const clients = [], cleanupErrors = []
  t.diagnostic(JSON.stringify({ event: 'progress-parent-fixture-planned', label, root }))
  const context = {
    root,
    get owner() { return owner },
    get witness() { return witness },
    captureKnown() {
      cleanupReceipt = witness.fixtureIO.captureRosterFixture(root)
      assert.deepEqual(captureRosterFixture(root), cleanupReceipt)
      return cleanupReceipt
    },
    createClient(identity) {
      const sent = [], callbacks = [], callbackCalls = [], works = []
      const client = createSnapshotProgressClient({ identity, send(request, done) {
        const index = callbacks.length
        sent.push(request); callbackCalls.push(0)
        callbacks.push(error => { callbackCalls[index]++; return done(error) })
        return false
      } })
      const record = { client, sent, callbacks, callbackCalls, works, retiredVerified: false,
        start(stage, metadata) { const work = client.request(stage, metadata); works.push(work); observe(work); return work } }
      clients.push(record)
      return record
    },
  }
  try {
    attempted = true; native.mkdirSync(root, { mode: 0o700 }); acknowledged = true
    owner = ownerPin(root); assert.deepEqual(native.readdirSync(root), [])
    cleanupReceipt = captureRosterFixture(root)
    assert.deepEqual(cleanupReceipt.totals, { files: 0, directories: 1, bytes: 0, symlinks: 0 })
    t.diagnostic(JSON.stringify({ event: 'progress-parent-fixture-created', label, identity: owner }))
    witness = installFixtureMutationWitness({ root, rootIdentity: owner, ensureCurrent() { guardChecks++; assertOwner(root, owner) } })
    await body(context)
    for (const record of clients) assert.equal(record.retiredVerified, true, 'Body must verify every client drain before sealing')
    const before = witness.snapshot()
    assert.equal(before.failed, false); assert.equal(before.openDescriptors, 0); assert.equal(before.openFileHandles, 0); assert.equal(before.pendingOperations, 0)
    const sealed = witness.sealAndRestore(cleanupReceipt)
    assert.strictEqual(sealed.fixtureSnapshot, cleanupReceipt); assert.equal(sealed.witness.restored, true)
    restored = true; bindingsRestored()
    const quiet = witness.snapshot()
    assert.deepEqual(captureRosterFixture(root), cleanupReceipt)
    assert.equal(witness.snapshot().eventSha256, quiet.eventSha256)
    assert.equal(witness.snapshot().mutationEvents, quiet.mutationEvents)
    t.diagnostic(JSON.stringify({ event: 'progress-parent-fixture-contract', label, files: cleanupReceipt.totals.files,
      bytes: cleanupReceipt.totals.bytes, guardChecks, mutationEvents: sealed.witness.mutationEvents,
      openDescriptors: sealed.witness.openDescriptors, pendingOperations: sealed.witness.pendingOperations,
      actualWriterExercised: true, actualTransportExercised: false, workerProcessCreated: false, fullGoalComplete: false }))
  } catch (error) { primaryFailed = true; primary = error }
  finally {
    for (const record of clients) {
      const stop = new Error('Controlled parent-port cleanup')
      try {
        record.client.abort(stop); record.client.disconnect(stop)
        for (let i = 0; i < record.callbacks.length; i++) if (record.callbackCalls[i] === 0) record.callbacks[i](stop)
        await Promise.allSettled(record.works)
        await record.client.drain().catch(() => undefined)
      } catch (error) { cleanupErrors.push(error) }
    }
    if (witness) {
      try { await witness.drain(); drainConfirmed = true } catch (error) { cleanupErrors.push(error) }
      try {
        assert.equal(witness.restore(), true); bindingsRestored()
        const state = witness.snapshot()
        assert.equal(state.restored, true); assert.equal(state.installed, false)
        assert.equal(state.openDescriptors, 0); assert.equal(state.openFileHandles, 0); assert.equal(state.pendingOperations, 0)
        restored = true
      } catch (error) { restored = false; cleanupErrors.push(error) }
    }
    if (cleanupReceipt && witness && drainConfirmed && restored) {
      try {
        assertOwner(root, owner)
        assert.deepEqual(captureRosterFixture(root), cleanupReceipt, 'Cleanup requires the prior complete original receipt')
        const removed = removeRosterFixture(root, cleanupReceipt)
        assert.equal(removed.removed, true); assert.equal(removed.verifiedIdentity, true); assert.equal(removed.verifiedContents, true)
        assert.throws(() => native.lstatSync(root), { code: 'ENOENT' })
        t.diagnostic(JSON.stringify({ event: 'progress-parent-fixture-cleanup', label, root, removed: true, bytes: cleanupReceipt.totals.bytes }))
      } catch (error) {
        cleanupErrors.push(error)
        t.diagnostic(JSON.stringify({ event: 'progress-parent-fixture-preserved', label, root, completePriorReceipt: true }))
      }
    } else if (attempted) {
      t.diagnostic(JSON.stringify({ event: 'progress-parent-fixture-preserved', label, root, acknowledged, owner: owner ?? null,
        completePriorReceipt: Boolean(cleanupReceipt), drainConfirmed, restored }))
    }
  }
  if (primaryFailed && cleanupErrors.length) throw new AggregateError([primary, ...cleanupErrors], 'Parent progress proof and cleanup failed', { cause: primary })
  if (primaryFailed) throw primary
  if (cleanupErrors.length === 1) throw cleanupErrors[0]
  if (cleanupErrors.length > 1) throw new AggregateError(cleanupErrors, 'Parent progress cleanup failed', { cause: cleanupErrors[0] })
}
export function seedComparisonCollectorOwner(context, version = 1) {
  const bytes = Buffer.from(JSON.stringify({ schemaVersion: 1, purpose: 'private-parent-progress', root: context.root, version }) + '\n')
  fs.writeFileSync(join(context.root, 'owner.json'), bytes, { flag: 'wx', mode: 0o600 })
  context.captureKnown()
  return hash(bytes)
}
export function comparisonCollectorIdentityFor(context, ownerSha256) {
  return { phase: 'comparison', childPid: 101, parentPid: 100, ownerSha256,
    rootDev: String(context.owner.dev), rootIno: String(context.owner.ino), rootUid: String(context.owner.uid), channelId: hash(context.root + '/channel') }
}