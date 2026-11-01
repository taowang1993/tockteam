import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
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
const selectedSync = Object.freeze(['mkdirSync', 'chmodSync', 'openSync', 'fchmodSync', 'writeFileSync', 'fsyncSync', 'closeSync', 'renameSync', 'unlinkSync', 'rmdirSync', 'rmSync'])
const selectedPromise = Object.freeze(['mkdir', 'open', 'rename', 'chmod', 'rm'])
const originalSync = Object.freeze(Object.fromEntries(selectedSync.map(name => [name, fs[name]])))
const originalSyncDescriptors = Object.freeze(Object.fromEntries(selectedSync.map(name => [name, Object.getOwnPropertyDescriptor(fs, name)])))
const originalPromise = Object.freeze(Object.fromEntries(selectedPromise.map(name => [name, promises[name]])))
const originalPromiseDescriptors = Object.freeze(Object.fromEntries(selectedPromise.map(name => [name, Object.getOwnPropertyDescriptor(promises, name)])))
const native = Object.freeze({ mkdirSync: fs.mkdirSync, writeFileSync: fs.writeFileSync, lstatSync: fs.lstatSync, realpathSync: fs.realpathSync, readdirSync: fs.readdirSync, readFileSync: fs.readFileSync, fstatSync: fs.fstatSync })
const controlBytes = Buffer.from('small owned control file\n')
const controlMode = 0o600
const hash = bytes => createHash('sha256').update(bytes).digest('hex')

function ownRoot(root) {
  const stat = native.lstatSync(root)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(stat.uid, process.getuid())
  assert.equal(stat.mode & 0o777, 0o700)
  assert.equal(native.realpathSync(root), root)
  return { path: root, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
}

function assertRoot(root, identity, expectedNames) {
  const stat = native.lstatSync(root)
  assert.deepEqual({ path: root, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }, identity)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(native.realpathSync(root), root)
  assert.deepEqual(native.readdirSync(root).sort(), [...expectedNames].sort())
}

function checkDescriptor(record) {
  const stat = native.fstatSync(record.fd, { bigint: true })
  assert.deepEqual({ dev: String(stat.dev), ino: String(stat.ino) }, record.cookie)
}

function assertClosed(record) {
  let failure
  try { native.fstatSync(record.fd, { bigint: true }) } catch (error) { failure = error }
  assert.equal(failure?.code, 'EBADF')
}

function assertBindingsRestored() {
  assert.strictEqual(fsNamespace.default, fs)
  assert.strictEqual(promiseNamespace.default, promises)
  const namedSync = { mkdirSync, chmodSync, openSync, fchmodSync, writeFileSync, fsyncSync, closeSync, renameSync, unlinkSync, rmdirSync, rmSync }
  const namedPromise = { mkdir: promiseMkdir, open: promiseOpen, rename: promiseRename, chmod: promiseChmod, rm: promiseRm }
  for (const name of selectedSync) {
    assert.strictEqual(fs[name], originalSync[name])
    assert.strictEqual(fsNamespace[name], originalSync[name])
    assert.strictEqual(namedSync[name], originalSync[name])
    assert.deepEqual(Object.getOwnPropertyDescriptor(fs, name), originalSyncDescriptors[name])
  }
  for (const name of selectedPromise) {
    assert.strictEqual(promises[name], originalPromise[name])
    assert.strictEqual(promiseNamespace[name], originalPromise[name])
    assert.strictEqual(namedPromise[name], originalPromise[name])
    assert.deepEqual(Object.getOwnPropertyDescriptor(promises, name), originalPromiseDescriptors[name])
  }
}

test('mutation witness refuses fchmod on a read-only descriptor outside its owned root', async t => {
  const token = randomUUID()
  const targetRoot = join(workBase, `tockteam-user-raycast-roster-${token}.noindex`)
  const controlRoot = join(workBase, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  const controlFile = join(controlRoot, 'control.bin')
  const records = []
  const roots = [
    { label: 'target', path: targetRoot, attempted: false, acknowledged: false, identity: undefined, receipt: undefined, names: [] },
    { label: 'control', path: controlRoot, attempted: false, acknowledged: false, identity: undefined, receipt: undefined, names: ['control.bin'] },
  ]
  let witness
  let primaryFailed = false
  let primary
  let drainConfirmed = false
  let restoreConfirmed = false
  let bindingsConfirmed = false
  const cleanupErrors = []
  let failedSnapshot
  let afterCloseSnapshot
  let refusalThrew = false
  let refusalReason

  for (const root of roots) t.diagnostic(JSON.stringify({ event: 'mutation-witness-foreign-descriptor-planned', label: root.label, root: root.path }))
  try {
    for (const root of roots) {
      root.attempted = true
      native.mkdirSync(root.path, { mode: 0o700 })
      root.acknowledged = true
      root.identity = ownRoot(root.path)
    }
    native.writeFileSync(controlFile, controlBytes, { flag: 'wx', mode: controlMode })
    assertRoot(targetRoot, roots[0].identity, [])
    assertRoot(controlRoot, roots[1].identity, ['control.bin'])
    const controlStat = native.lstatSync(controlFile)
    assert.ok(controlStat.isFile() && !controlStat.isSymbolicLink())
    assert.equal(controlStat.uid, roots[1].identity.uid)
    assert.equal(controlStat.mode & 0o777, controlMode)
    assert.equal(native.realpathSync(controlFile), controlFile)
    assert.deepEqual(native.readFileSync(controlFile), controlBytes)

    roots[0].receipt = captureRosterFixture(targetRoot)
    roots[1].receipt = captureRosterFixture(controlRoot)
    assert.deepEqual(roots[0].receipt.totals, { files: 0, directories: 1, bytes: 0, symlinks: 0 })
    assert.deepEqual(roots[1].receipt.totals, { files: 1, directories: 1, bytes: controlBytes.length, symlinks: 0 })
    const controlEntry = roots[1].receipt.entries.find(row => row.path === 'control.bin')
    assert.ok(controlEntry)
    assert.deepEqual([controlEntry.kind, controlEntry.bytes, controlEntry.mode & 0o777, controlEntry.sha256], ['file', controlBytes.length, controlMode, hash(controlBytes)])
    for (const root of roots) t.diagnostic(JSON.stringify({ event: 'mutation-witness-foreign-descriptor-created', label: root.label, identity: root.identity, bytes: root.receipt.totals.bytes }))

    witness = installFixtureMutationWitness({ root: targetRoot, rootIdentity: roots[0].identity, ensureCurrent: () => undefined })
    const fd = fs.openSync(controlFile, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK)
    const record = { fd, cookie: { dev: controlEntry.dev, ino: controlEntry.ino }, open: true }
    records.push(record)
    const opened = native.fstatSync(fd, { bigint: true })
    assert.deepEqual({ dev: String(opened.dev), ino: String(opened.ino) }, record.cookie)
    const beforeRefusal = witness.snapshot()
    const fchmodOutcome = (() => {
      try { fs.fchmodSync(fd, 0o700); return { threw: false, reason: undefined } }
      catch (reason) { return { threw: true, reason } }
    })()
    refusalThrew = fchmodOutcome.threw
    refusalReason = fchmodOutcome.reason
    failedSnapshot = witness.snapshot()

    assertRoot(targetRoot, roots[0].identity, [])
    assert.equal(native.lstatSync(controlFile).mode & 0o777, controlMode)
    assert.equal(native.lstatSync(controlFile).uid, roots[1].identity.uid)
    // Read the already-owned descriptor; a path read would open a new FD after failure.
    assert.deepEqual(native.readFileSync(fd), controlBytes)

    checkDescriptor(record)
    record.closeReturn = fs.closeSync(fd)
    assertClosed(record)
    record.open = false
    afterCloseSnapshot = witness.snapshot()
    assert.equal(beforeRefusal.openDescriptors, 1)
    assert.equal(failedSnapshot.failed, true)
    assert.equal(failedSnapshot.openDescriptors, 1)
    assert.equal(afterCloseSnapshot.failed, true)
    assert.equal(afterCloseSnapshot.openDescriptors, 0)
    assert.equal(afterCloseSnapshot.openFileHandles, 0)
    assert.equal(afterCloseSnapshot.pendingOperations, 0)
    assert.equal(afterCloseSnapshot.trackedEntries, 1)
    assert.equal(afterCloseSnapshot.liveFiles, 0)
    assert.equal(afterCloseSnapshot.liveDirectories, 1)
    assert.equal(afterCloseSnapshot.createdFiles, 0)
    assert.equal(afterCloseSnapshot.createdDirectories, 0)
    assert.equal(afterCloseSnapshot.removedFiles, 0)
    assert.equal(afterCloseSnapshot.removedDirectories, 0)
    assert.equal(refusalThrew, true)
    void refusalReason
  } catch (error) {
    primaryFailed = true
    primary = error
  } finally {
    for (const record of records) {
      if (!record.open) continue
      try {
        checkDescriptor(record)
        record.closeReturn = fs.closeSync(record.fd)
        assertClosed(record)
        record.open = false
      } catch (error) { cleanupErrors.push(error) }
    }
    if (witness) {
      try { await witness.drain(); drainConfirmed = true } catch (error) { cleanupErrors.push(error) }
      restoreConfirmed = false
      try {
        if (witness.restore() !== true) throw new Error('Mutation witness did not confirm restoration')
        assertBindingsRestored()
        const snapshot = witness.snapshot()
        if (snapshot.installed !== false || snapshot.restored !== true || snapshot.openDescriptors !== 0 || snapshot.openFileHandles !== 0 || snapshot.pendingOperations !== 0) {
          throw new Error('Mutation witness did not restore after its descriptor drained')
        }
        restoreConfirmed = true
        bindingsConfirmed = true
      } catch (error) { cleanupErrors.push(error) }
    }
    for (const root of roots) {
      const allDescriptorsClosed = records.every(record => record.open === false)
      if (!root.receipt || !drainConfirmed || !restoreConfirmed || !bindingsConfirmed || !allDescriptorsClosed) {
        if (root.attempted) t.diagnostic(JSON.stringify({ event: 'mutation-witness-foreign-descriptor-preserved', label: root.label, root: root.path, rootAcknowledged: root.acknowledged, completeReceipt: Boolean(root.receipt), drainConfirmed, restoreConfirmed, allDescriptorsClosed }))
        continue
      }
      try {
        assertRoot(root.path, root.identity, root.names)
        if (root.label === 'control') {
          const stat = native.lstatSync(controlFile)
          assert.ok(stat.isFile() && !stat.isSymbolicLink())
          assert.equal(stat.mode & 0o777, controlMode)
          assert.deepEqual(native.readFileSync(controlFile), controlBytes)
        }
        const result = removeRosterFixture(root.path, root.receipt)
        assert.equal(result.removed, true)
        assert.equal(result.verifiedIdentity, true)
        assert.equal(result.verifiedContents, true)
        t.diagnostic(JSON.stringify({ event: 'mutation-witness-foreign-descriptor-cleanup', label: root.label, removed: true, bytes: root.receipt.totals.bytes }))
      } catch (error) {
        cleanupErrors.push(error)
        t.diagnostic(JSON.stringify({ event: 'mutation-witness-foreign-descriptor-preserved', label: root.label, root: root.path, completeReceipt: true, reason: 'identity or receipt mismatch' }))
      }
    }
  }
  if (primaryFailed && cleanupErrors.length) throw new AggregateError([primary, ...cleanupErrors], 'Foreign descriptor refusal and cleanup failed', { cause: primary })
  if (primaryFailed) throw primary
  if (cleanupErrors.length === 1) throw cleanupErrors[0]
  if (cleanupErrors.length > 1) throw new AggregateError(cleanupErrors, 'Foreign descriptor cleanup failed', { cause: cleanupErrors[0] })
})
