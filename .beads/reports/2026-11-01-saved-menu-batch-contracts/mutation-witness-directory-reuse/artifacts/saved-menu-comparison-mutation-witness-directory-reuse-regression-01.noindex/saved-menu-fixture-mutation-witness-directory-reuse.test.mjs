import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import * as fsNamespace from 'node:fs'
import {
  mkdirSync, chmodSync, openSync, fchmodSync, writeFileSync, fsyncSync, closeSync,
  renameSync, unlinkSync, rmdirSync, rmSync,
} from 'node:fs'
import promises, * as promiseNamespace from 'node:fs/promises'
import { mkdir as promiseMkdir, open as promiseOpen, rename as promiseRename, chmod as promiseChmod, rm as promiseRm } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { installFixtureMutationWitness } from './saved-menu-fixture-mutation-witness.mjs'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const workBase = fileURLToPath(new URL('.', import.meta.url))
const syncNames = Object.freeze(['mkdirSync', 'chmodSync', 'openSync', 'fchmodSync', 'writeFileSync', 'fsyncSync', 'closeSync', 'renameSync', 'unlinkSync', 'rmdirSync', 'rmSync'])
const promiseNames = Object.freeze(['mkdir', 'open', 'rename', 'chmod', 'rm'])
const originalSync = Object.freeze(Object.fromEntries(syncNames.map(name => [name, fs[name]])))
const originalSyncDescriptors = Object.freeze(Object.fromEntries(syncNames.map(name => [name, Object.getOwnPropertyDescriptor(fs, name)])))
const originalPromises = Object.freeze(Object.fromEntries(promiseNames.map(name => [name, promises[name]])))
const originalPromiseDescriptors = Object.freeze(Object.fromEntries(promiseNames.map(name => [name, Object.getOwnPropertyDescriptor(promises, name)])))
const native = Object.freeze({ mkdirSync: fs.mkdirSync, lstatSync: fs.lstatSync, readdirSync: fs.readdirSync, realpathSync: fs.realpathSync })

function ownerPin(root) {
  const stat = native.lstatSync(root)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(stat.uid, process.getuid())
  assert.equal(stat.mode & 0o777, 0o700)
  assert.equal(native.realpathSync(root), root)
  return { path: root, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
}

function assertOwner(root, owner) {
  const stat = native.lstatSync(root)
  assert.deepEqual({ path: root, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }, owner)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(native.realpathSync(root), root)
}

function assertDirectory(path, owner, names) {
  const stat = native.lstatSync(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(stat.uid, owner.uid)
  assert.equal(stat.mode & 0o777, 0o700)
  assert.equal(native.realpathSync(path), path)
  assert.deepEqual(native.readdirSync(path).sort(), [...names].sort())
  return stat
}

function closeCookie(record) {
  const before = fs.fstatSync(record.fd, { bigint: true })
  assert.deepEqual({ dev: String(before.dev), ino: String(before.ino) }, record.cookie)
  record.closeReturn = fs.closeSync(record.fd)
  let afterError
  try { fs.fstatSync(record.fd, { bigint: true }) } catch (error) { afterError = error }
  assert.equal(afterError?.code, 'EBADF')
  record.open = false
  return record.closeReturn
}

function assertBindingsRestored() {
  assert.strictEqual(fsNamespace.default, fs)
  assert.strictEqual(promiseNamespace.default, promises)
  const namedSync = { mkdirSync, chmodSync, openSync, fchmodSync, writeFileSync, fsyncSync, closeSync, renameSync, unlinkSync, rmdirSync, rmSync }
  const namedPromise = { mkdir: promiseMkdir, open: promiseOpen, rename: promiseRename, chmod: promiseChmod, rm: promiseRm }
  for (const name of syncNames) {
    assert.strictEqual(fs[name], originalSync[name])
    assert.strictEqual(fsNamespace[name], originalSync[name])
    assert.strictEqual(namedSync[name], originalSync[name])
    assert.deepEqual(Object.getOwnPropertyDescriptor(fs, name), originalSyncDescriptors[name])
  }
  for (const name of promiseNames) {
    assert.strictEqual(promises[name], originalPromises[name])
    assert.strictEqual(promiseNamespace[name], originalPromises[name])
    assert.strictEqual(namedPromise[name], originalPromises[name])
    assert.deepEqual(Object.getOwnPropertyDescriptor(promises, name), originalPromiseDescriptors[name])
  }
}

function assertNativeEexist(error, path) {
  assert.ok(error instanceof Error)
  assert.equal(error.name, 'Error')
  assert.equal(error.code, 'EEXIST')
  assert.equal(error.syscall, 'mkdir')
  assert.equal(error.path, path)
  assert.equal(Object.hasOwn(error, 'cause'), false)
}

test('mutation witness distinguishes owned directory reuse from new directory creation', async t => {
  const root = join(workBase, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  const child = join(root, 'source-000')
  const descriptors = []
  let rootAttempted = false
  let rootAcknowledged = false
  let owner
  let witness
  let cleanupReceipt
  let cleanupPlan
  let primaryFailed = false
  let primary
  let drainConfirmed = false
  let restoreConfirmed = false
  let bindingsConfirmed = false
  const cleanupErrors = []
  const outcomes = Object.create(null)
  const calls = []
  const snapshots = Object.create(null)
  let rootReceipt
  let finalReceipt
  let sealed
  let guardChecks = 0

  function openOwnedDirectory(path, expectedIdentity, label) {
    const fd = fs.openSync(path, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW)
    const record = { label, fd, cookie: { dev: String(expectedIdentity.dev), ino: String(expectedIdentity.ino) }, open: true }
    descriptors.push(record)
    const actual = fs.fstatSync(fd, { bigint: true })
    assert.deepEqual({ dev: String(actual.dev), ino: String(actual.ino) }, record.cookie)
    snapshots[`${label}Open`] = witness.snapshot()
    calls.push({ label: `${label}-fchmod`, value: fs.fchmodSync(fd, 0o700) })
    snapshots[`${label}Fchmod`] = witness.snapshot()
    calls.push({ label: `${label}-close`, value: closeCookie(record) })
    snapshots[`${label}Close`] = witness.snapshot()
  }

  function expectedEexist(path, label) {
    let thrown = false
    let error
    try { calls.push({ label, value: fs.mkdirSync(path, { mode: 0o700 }) }) }
    catch (reason) {
      if (reason?.code !== 'EEXIST') throw reason
      thrown = true
      error = reason
    }
    outcomes[label] = { thrown, error }
    snapshots[label] = witness.snapshot()
  }

  function verifyTree(expectChild) {
    assertOwner(root, owner)
    assert.deepEqual(native.readdirSync(root), expectChild ? ['source-000'] : [])
    if (!expectChild) return
    const stat = assertDirectory(child, owner, [])
    return { dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
  }

  t.diagnostic(JSON.stringify({ event: 'mutation-witness-directory-reuse-planned', root }))
  try {
    rootAttempted = true
    native.mkdirSync(root, { mode: 0o700 })
    rootAcknowledged = true
    owner = ownerPin(root)
    assert.deepEqual(native.readdirSync(root), [])
    const initialReceipt = captureRosterFixture(root)
    assert.equal(initialReceipt.root, root)
    assert.deepEqual(initialReceipt.totals, { files: 0, directories: 1, bytes: 0, symlinks: 0 })
    cleanupReceipt = initialReceipt
    cleanupPlan = false
    t.diagnostic(JSON.stringify({ event: 'mutation-witness-directory-reuse-created', identity: owner, bytes: 0 }))

    witness = installFixtureMutationWitness({ root, rootIdentity: owner, ensureCurrent: () => { guardChecks++; return undefined } })
    expectedEexist(root, 'reuseRoot')
    openOwnedDirectory(root, owner, 'root')
    calls.push({ label: 'mkdirFreshChild', value: fs.mkdirSync(child, { mode: 0o700 }) })
    const childIdentity = verifyTree(true)
    rootReceipt = witness.fixtureIO.captureRosterFixture(root)
    assert.deepEqual(rootReceipt.totals, { files: 0, directories: 2, bytes: 0, symlinks: 0 })
    cleanupReceipt = rootReceipt
    cleanupPlan = true
    snapshots.afterFreshChildReceipt = witness.snapshot()

    expectedEexist(child, 'reuseChild')
    openOwnedDirectory(child, childIdentity, 'child')
    verifyTree(true)
    finalReceipt = witness.fixtureIO.captureRosterFixture(root)
    assert.deepEqual(finalReceipt.totals, { files: 0, directories: 2, bytes: 0, symlinks: 0 })
    cleanupReceipt = finalReceipt
    cleanupPlan = true
    sealed = witness.sealAndRestore(finalReceipt)
    restoreConfirmed = sealed?.witness?.restored === true && sealed?.witness?.installed === false

    assertNativeEexist(outcomes.reuseRoot.error, root)
    assertNativeEexist(outcomes.reuseChild.error, child)
    assert.equal(outcomes.reuseRoot.thrown, true)
    assert.equal(outcomes.reuseChild.thrown, true)
    assert.equal(calls.find(row => row.label === 'mkdirFreshChild').value, undefined)
    assert.ok(calls.filter(row => /fchmod|close/u.test(row.label)).every(row => row.value === undefined))
    assert.equal(calls.length, 5)
    for (const [name, state] of Object.entries(snapshots)) {
      assert.ok(Object.isFrozen(state), `${name} snapshot is frozen`)
      assert.equal(state.failed, false)
      assert.equal(state.pendingOperations, 0)
      assert.equal(state.openFileHandles, 0)
    }
    assert.equal(snapshots.reuseRoot.trackedEntries, 1)
    assert.equal(snapshots.reuseRoot.createdDirectories, 0)
    assert.equal(snapshots.reuseRoot.openDescriptors, 0)
    assert.equal(snapshots.rootOpen.openDescriptors, 1)
    assert.equal(snapshots.rootClose.openDescriptors, 0)
    assert.equal(snapshots.afterFreshChildReceipt.trackedEntries, 2)
    assert.equal(snapshots.afterFreshChildReceipt.createdDirectories, 1)
    assert.equal(snapshots.reuseChild.trackedEntries, 2)
    assert.equal(snapshots.reuseChild.createdDirectories, 1)
    assert.equal(snapshots.reuseChild.openDescriptors, 0)
    assert.equal(snapshots.childOpen.openDescriptors, 1)
    assert.equal(snapshots.childClose.openDescriptors, 0)
    assert.equal(sealed.fixtureSnapshot, finalReceipt)
    assert.ok(Object.isFrozen(sealed) && Object.isFrozen(sealed.witness))
    assert.equal(sealed.witness.failed, false)
    assert.equal(sealed.witness.trackedEntries, 2)
    assert.equal(sealed.witness.liveFiles, 0)
    assert.equal(sealed.witness.liveDirectories, 2)
    assert.equal(sealed.witness.createdFiles, 0)
    assert.equal(sealed.witness.createdDirectories, 1)
    assert.equal(sealed.witness.removedFiles, 0)
    assert.equal(sealed.witness.removedDirectories, 0)
    assert.equal(sealed.witness.openDescriptors, 0)
    assert.equal(sealed.witness.openFileHandles, 0)
    assert.equal(sealed.witness.pendingOperations, 0)
    assert.ok(guardChecks > 0)
    assert.deepEqual(finalReceipt.totals, rootReceipt.totals)
    assertBindingsRestored()
    const beforeQuiet = witness.snapshot()
    assert.deepEqual(captureRosterFixture(root), finalReceipt)
    const afterQuiet = witness.snapshot()
    assert.equal(afterQuiet.mutationEvents, beforeQuiet.mutationEvents)
    assert.equal(afterQuiet.eventSha256, beforeQuiet.eventSha256)
    t.diagnostic(JSON.stringify({ event: 'mutation-witness-directory-reuse-contract', eexist: 2, createdDirectories: 1, guardChecks, fixtureBytes: finalReceipt.totals.bytes }))
  } catch (error) {
    primaryFailed = true
    primary = error
  } finally {
    for (const record of descriptors) {
      if (!record.open) continue
      try { closeCookie(record) } catch (error) { cleanupErrors.push(error) }
    }
    if (witness) {
      try { await witness.drain(); drainConfirmed = true } catch (error) { cleanupErrors.push(error) }
      restoreConfirmed = false
      try {
        if (witness.restore() !== true) throw new Error('Mutation witness did not confirm restoration')
        assertBindingsRestored()
        const state = witness.snapshot()
        if (state.installed !== false || state.restored !== true || state.openDescriptors !== 0 || state.openFileHandles !== 0 || state.pendingOperations !== 0) throw new Error('Witness did not restore with zero resources')
        restoreConfirmed = true
        bindingsConfirmed = true
      } catch (error) { cleanupErrors.push(error) }
    }
    if (cleanupReceipt && witness && drainConfirmed && restoreConfirmed && bindingsConfirmed && descriptors.every(row => !row.open)) {
      try {
        assertOwner(root, owner)
        assert.deepEqual(native.readdirSync(root), cleanupPlan ? ['source-000'] : [])
        assert.deepEqual(captureRosterFixture(root), cleanupReceipt, 'The complete prior receipt remains exact')
        const removed = removeRosterFixture(root, cleanupReceipt)
        assert.equal(removed.removed, true)
        assert.equal(removed.verifiedIdentity, true)
        assert.equal(removed.verifiedContents, true)
        t.diagnostic(JSON.stringify({ event: 'mutation-witness-directory-reuse-cleanup', removed: true, bytes: cleanupReceipt.totals.bytes }))
      } catch (error) {
        cleanupErrors.push(error)
        t.diagnostic(JSON.stringify({ event: 'mutation-witness-directory-reuse-preserved', root, completeReceipt: true, reason: 'prior receipt or owner mismatch' }))
      }
    } else if (rootAttempted) {
      t.diagnostic(JSON.stringify({ event: 'mutation-witness-directory-reuse-preserved', root, rootAcknowledged, rootIdentity: owner ?? null, completeReceipt: Boolean(cleanupReceipt), drainConfirmed, restoreConfirmed }))
    }
  }
  if (primaryFailed && cleanupErrors.length) throw new AggregateError([primary, ...cleanupErrors], 'Directory reuse and cleanup failed', { cause: primary })
  if (primaryFailed) throw primary
  if (cleanupErrors.length === 1) throw cleanupErrors[0]
  if (cleanupErrors.length > 1) throw new AggregateError(cleanupErrors, 'Directory reuse cleanup failed', { cause: cleanupErrors[0] })
})
