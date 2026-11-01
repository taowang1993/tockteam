import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import * as fsNamespace from 'node:fs'
import promises, * as promiseNamespace from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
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
export async function withIpcParentFixture(t, label, body) {
  const root = join(workBase, 'tockteam-user-raycast-roster-' + randomUUID() + '.noindex')
  let attempted = false, acknowledged = false, owner, witness, cleanupReceipt, primaryFailed = false, primary
  let drainConfirmed = false, restored = false, guardChecks = 0, quiescent = false
  const quiescenceChecks = [], cleanupErrors = []
  t.diagnostic(JSON.stringify({ event: 'progress-ipc-fixture-planned', label, root }))
  const context = {
    root,
    get owner() { return owner },
    get witness() { return witness },
    captureKnown() {
      cleanupReceipt = witness.fixtureIO.captureRosterFixture(root)
      assert.deepEqual(captureRosterFixture(root), cleanupReceipt)
      return cleanupReceipt
    },
    // Register before launch; the body owns actual handles and bounded actor cleanup.
    requireQuiescent(check) {
      if (typeof check !== 'function' || quiescenceChecks.length >= 4) throw new TypeError('Require a bounded quiescence check')
      quiescenceChecks.push(check)
    },
  }
  try {
    attempted = true; native.mkdirSync(root, { mode: 0o700 }); acknowledged = true
    owner = ownerPin(root); assert.deepEqual(native.readdirSync(root), [])
    cleanupReceipt = captureRosterFixture(root)
    assert.deepEqual(cleanupReceipt.totals, { files: 0, directories: 1, bytes: 0, symlinks: 0 })
    t.diagnostic(JSON.stringify({ event: 'progress-ipc-fixture-created', label, identity: owner }))
    witness = installFixtureMutationWitness({ root, rootIdentity: owner, ensureCurrent() { guardChecks++; assertOwner(root, owner) } })
    await body(context)
    assert.ok(quiescenceChecks.length > 0, 'Body must register actor retirement before launch')
    for (const check of quiescenceChecks) assert.equal(check(), true, 'Body must verify actor and parent callback retirement before sealing')
    const before = witness.snapshot()
    assert.equal(before.failed, false); assert.equal(before.openDescriptors, 0); assert.equal(before.openFileHandles, 0); assert.equal(before.pendingOperations, 0)
    const sealed = witness.sealAndRestore(cleanupReceipt)
    assert.strictEqual(sealed.fixtureSnapshot, cleanupReceipt); assert.equal(sealed.witness.restored, true)
    restored = true; bindingsRestored()
    const quiet = witness.snapshot()
    assert.deepEqual(captureRosterFixture(root), cleanupReceipt)
    assert.equal(witness.snapshot().eventSha256, quiet.eventSha256)
    assert.equal(witness.snapshot().mutationEvents, quiet.mutationEvents)
    t.diagnostic(JSON.stringify({ event: 'progress-ipc-fixture-contract', label, files: cleanupReceipt.totals.files,
      bytes: cleanupReceipt.totals.bytes, guardChecks, mutationEvents: sealed.witness.mutationEvents,
      openDescriptors: sealed.witness.openDescriptors, pendingOperations: sealed.witness.pendingOperations,
      actualWriterExercised: true, actualTransportExercised: true, workerProcessCreated: true, fullGoalComplete: false }))
  } catch (error) { primaryFailed = true; primary = error }
  finally {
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
    try {
      quiescent = quiescenceChecks.length > 0 && quiescenceChecks.every(check => check() === true)
      if (!quiescent) throw new Error('Actor or parent callback retirement is unconfirmed')
    } catch (error) { cleanupErrors.push(error) }
    if (cleanupReceipt && witness && drainConfirmed && restored && quiescent) {
      try {
        assertOwner(root, owner)
        assert.deepEqual(captureRosterFixture(root), cleanupReceipt, 'Cleanup requires the prior complete original receipt')
        const removed = removeRosterFixture(root, cleanupReceipt)
        assert.equal(removed.removed, true); assert.equal(removed.verifiedIdentity, true); assert.equal(removed.verifiedContents, true)
        assert.throws(() => native.lstatSync(root), { code: 'ENOENT' })
        t.diagnostic(JSON.stringify({ event: 'progress-ipc-fixture-cleanup', label, root, removed: true, bytes: cleanupReceipt.totals.bytes }))
      } catch (error) {
        cleanupErrors.push(error)
        t.diagnostic(JSON.stringify({ event: 'progress-ipc-fixture-preserved', label, root, completePriorReceipt: true }))
      }
    } else if (attempted) {
      t.diagnostic(JSON.stringify({ event: 'progress-ipc-fixture-preserved', label, root, acknowledged, owner: owner ?? null,
        completePriorReceipt: Boolean(cleanupReceipt), drainConfirmed, restored, quiescent }))
    }
  }
  if (primaryFailed && cleanupErrors.length) throw new AggregateError([primary, ...cleanupErrors], 'Parent progress proof and cleanup failed', { cause: primary })
  if (primaryFailed) throw primary
  if (cleanupErrors.length === 1) throw cleanupErrors[0]
  if (cleanupErrors.length > 1) throw new AggregateError(cleanupErrors, 'Parent progress cleanup failed', { cause: cleanupErrors[0] })
}
export function seedIpcOwner(context, version = 1) {
  const bytes = Buffer.from(JSON.stringify({ schemaVersion: 1, purpose: 'private-parent-progress-ipc', root: context.root, version }) + '\n')
  fs.writeFileSync(join(context.root, 'owner.json'), bytes, { flag: 'wx', mode: 0o600 })
  context.captureKnown()
  return hash(bytes)
}
