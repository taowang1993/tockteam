import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import * as fsNamespace from 'node:fs'
import promises, * as promiseNamespace from 'node:fs/promises'
import { mkdir as promiseMkdir, open as promiseOpen, rename as promiseRename, chmod as promiseChmod, rm as promiseRm } from 'node:fs/promises'
import {
  mkdirSync, chmodSync, openSync, fchmodSync, writeFileSync, fsyncSync, closeSync,
  renameSync, unlinkSync, rmdirSync, rmSync, lstatSync, fstatSync, realpathSync, readdirSync, readSync,
} from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { installFixtureMutationWitness } from './saved-menu-fixture-mutation-witness.mjs'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const workBase = fileURLToPath(new URL('.', import.meta.url))
const mode = Object.freeze({ root: 0o700, binary: 0o600, unicode: 0o700 })
const selectedNames = Object.freeze([
  'mkdirSync', 'chmodSync', 'openSync', 'fchmodSync', 'writeFileSync', 'fsyncSync', 'closeSync',
  'renameSync', 'unlinkSync', 'rmdirSync', 'rmSync', 'lstatSync', 'fstatSync', 'realpathSync', 'readdirSync', 'readSync',
])
const originalBindings = Object.freeze(Object.fromEntries(selectedNames.map(name => [name, fs[name]])))
const originalDescriptors = Object.freeze(Object.fromEntries(selectedNames.map(name => [name, Object.getOwnPropertyDescriptor(fs, name)])))
const promiseNames = Object.freeze(['mkdir', 'open', 'rename', 'chmod', 'rm'])
const originalPromises = Object.freeze(Object.fromEntries(promiseNames.map(name => [name, promises[name]])))
const originalPromiseDescriptors = Object.freeze(Object.fromEntries(promiseNames.map(name => [name, Object.getOwnPropertyDescriptor(promises, name)])))
const hash = bytes => createHash('sha256').update(bytes).digest('hex')

function rootIdentity(root) {
  const stat = fs.lstatSync(root)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(stat.uid, process.getuid())
  assert.equal(stat.mode & 0o777, mode.root)
  assert.equal(fs.realpathSync(root), root)
  return { path: root, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
}

function assertRootIdentity(root, expected) {
  const stat = fs.lstatSync(root)
  assert.deepEqual({ path: root, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }, expected)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(fs.realpathSync(root), root)
}

function checkCookie(record) {
  const stat = originalBindings.fstatSync(record.fd, { bigint: true })
  assert.deepEqual({ dev: String(stat.dev), ino: String(stat.ino) }, record.cookie)
}

function verifyClosed(record) {
  const outcome = (() => {
    try { return { threw: false, value: originalBindings.fstatSync(record.fd, { bigint: true }) } }
    catch (reason) { return { threw: true, reason } }
  })()
  assert.equal(outcome.threw, true)
  assert.equal(outcome.reason?.code, 'EBADF')
}

function verifyBindingsRestored() {
  assert.strictEqual(fsNamespace.default, fs)
  assert.strictEqual(promiseNamespace.default, promises)
  const livePromises = { mkdir: promiseMkdir, open: promiseOpen, rename: promiseRename, chmod: promiseChmod, rm: promiseRm }
  for (const name of promiseNames) {
    assert.strictEqual(promises[name], originalPromises[name])
    assert.strictEqual(promiseNamespace[name], originalPromises[name])
    assert.strictEqual(livePromises[name], originalPromises[name])
    assert.deepEqual(Object.getOwnPropertyDescriptor(promises, name), originalPromiseDescriptors[name])
  }
  const liveNamedBindings = {
    mkdirSync, chmodSync, openSync, fchmodSync, writeFileSync, fsyncSync, closeSync,
    renameSync, unlinkSync, rmdirSync, rmSync, lstatSync, fstatSync, realpathSync, readdirSync, readSync,
  }
  for (const name of selectedNames) {
    assert.strictEqual(fs[name], originalBindings[name], `default export restores ${name}`)
    assert.strictEqual(fsNamespace[name], originalBindings[name], `ESM namespace restores ${name}`)
    assert.strictEqual(liveNamedBindings[name], originalBindings[name], `named binding restores ${name}`)
    assert.deepEqual(Object.getOwnPropertyDescriptor(fs, name), originalDescriptors[name], `descriptor restores ${name}`)
  }
}

test('mutation witness validates descriptor-backed fixture writes and restoration', async t => {
  const root = join(workBase, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  const entries = [
    { name: 'payload.bin', mode: mode.binary, data: Buffer.from('small binary payload\n') },
    { name: 'unicode.txt', mode: mode.unicode, data: 'fixture snowman ☃ and café\n', encoding: 'utf8' },
  ]
  const records = []
  let rootAttempted = false
  let rootAcknowledged = false
  let owner
  let witness
  let cleanupReceipt
  let rootReceipt
  let guardChecks = 0
  let drainConfirmed = false
  let restoreConfirmed = false
  let behaviorFailed = false
  let primary
  const cleanupErrors = []
  const returnValues = []
  const openReturns = []
  const snapshots = []
  let sealed

  function register(fd) {
    const record = { fd, cookie: null, open: true, closeReturn: undefined }
    records.push(record)
    const stat = originalBindings.fstatSync(fd, { bigint: true })
    record.cookie = { dev: String(stat.dev), ino: String(stat.ino) }
    return record
  }

  function closeObserved(record) {
    assert.equal(record.open, true)
    checkCookie(record)
    record.closeReturn = fs.closeSync(record.fd)
    verifyClosed(record)
    record.open = false
    return record.closeReturn
  }

  function validateSmallTree() {
    assertRootIdentity(root, owner)
    assert.deepEqual(fs.readdirSync(root).sort(), entries.map(entry => entry.name).sort())
    for (const entry of entries) {
      const path = join(root, entry.name)
      const stat = fs.lstatSync(path)
      assert.ok(stat.isFile() && !stat.isSymbolicLink())
      assert.equal(stat.uid, owner.uid)
      assert.equal(stat.mode & 0o777, entry.mode)
      assert.equal(fs.realpathSync(path), path)
      const bytes = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data, entry.encoding)
      assert.ok(bytes.length < 1024)
      assert.deepEqual(fs.readFileSync(path), bytes)
    }
  }

  t.diagnostic(JSON.stringify({ event: 'mutation-witness-descriptor-fixture-planned', root }))
  try {
    rootAttempted = true
    fs.mkdirSync(root, { mode: mode.root })
    rootAcknowledged = true
    owner = rootIdentity(root)
    const initialReceipt = captureRosterFixture(root)
    assert.equal(initialReceipt.root, root)
    assert.deepEqual(initialReceipt.totals, { files: 0, directories: 1, bytes: 0, symlinks: 0 })
    assert.deepEqual(fs.readdirSync(root), [])
    cleanupReceipt = initialReceipt
    t.diagnostic(JSON.stringify({ event: 'mutation-witness-descriptor-fixture-created', identity: owner, bytes: 0 }))

    witness = installFixtureMutationWitness({ root, rootIdentity: owner, ensureCurrent: () => { guardChecks++; return undefined } })
    const directoryFd = fs.openSync(root, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW)
    openReturns.push(directoryFd)
    const directoryRecord = register(directoryFd)
    snapshots.push(witness.snapshot())
    returnValues.push(fs.fchmodSync(directoryFd, mode.root))
    snapshots.push(witness.snapshot())
    returnValues.push(closeObserved(directoryRecord))
    snapshots.push(witness.snapshot())

    for (const entry of entries) {
      const filePath = join(root, entry.name)
      const fd = fs.openSync(filePath, 'wx', entry.mode)
      openReturns.push(fd)
      const record = register(fd)
      snapshots.push(witness.snapshot())
      returnValues.push(fs.fchmodSync(fd, entry.mode))
      snapshots.push(witness.snapshot())
      if (entry.encoding) returnValues.push(fs.writeFileSync(fd, entry.data, entry.encoding))
      else returnValues.push(fs.writeFileSync(fd, entry.data))
      snapshots.push(witness.snapshot())
      returnValues.push(fs.fsyncSync(fd))
      snapshots.push(witness.snapshot())
      returnValues.push(closeObserved(record))
      snapshots.push(witness.snapshot())
    }

    validateSmallTree()
    rootReceipt = witness.fixtureIO.captureRosterFixture(root)
    assert.equal(rootReceipt.root, root)
    assert.deepEqual(rootReceipt.totals, { files: 2, directories: 1, bytes: entries.reduce((n, entry) => n + (Buffer.isBuffer(entry.data) ? entry.data.length : Buffer.byteLength(entry.data, entry.encoding)), 0), symlinks: 0 })
    assert.ok(rootReceipt.totals.bytes < 1024)
    cleanupReceipt = rootReceipt
    sealed = witness.sealAndRestore(rootReceipt)
    restoreConfirmed = sealed?.witness?.restored === true && sealed?.witness?.installed === false

    assert.equal(returnValues.length, 10)
    assert.ok(returnValues.every(value => value === undefined))
    assert.ok(openReturns.length === 3 && openReturns.every(fd => Number.isInteger(fd) && fd >= 0))
    assert.ok(snapshots.every(Object.isFrozen))
    for (const snapshot of snapshots) {
      assert.equal(snapshot.failed, false)
      assert.equal(snapshot.pendingOperations, 0)
      assert.equal(snapshot.openFileHandles, 0)
    }
    assert.equal(snapshots[0].openDescriptors, 1)
    assert.equal(snapshots[1].openDescriptors, 1)
    assert.equal(snapshots[2].openDescriptors, 0)
    for (let i = 3; i < snapshots.length; i += 5) {
      assert.deepEqual(snapshots.slice(i, i + 5).map(row => row.openDescriptors), [1, 1, 1, 1, 0])
    }
    assert.equal(sealed.fixtureSnapshot, rootReceipt)
    assert.ok(Object.isFrozen(sealed) && Object.isFrozen(sealed.witness))
    assert.equal(sealed.witness.failed, false)
    assert.equal(sealed.witness.openDescriptors, 0)
    assert.equal(sealed.witness.openFileHandles, 0)
    assert.equal(sealed.witness.pendingOperations, 0)
    assert.equal(sealed.witness.trackedEntries, 3)
    assert.equal(sealed.witness.liveFiles, 2)
    assert.equal(sealed.witness.liveDirectories, 1)
    assert.equal(sealed.witness.createdFiles, 2)
    assert.equal(sealed.witness.createdDirectories, 0)
    assert.equal(sealed.witness.removedFiles, 0)
    assert.equal(sealed.witness.removedDirectories, 0)
    assert.ok(guardChecks > 0)
    for (const entry of entries) {
      const expected = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data, entry.encoding)
      const receipt = rootReceipt.entries.find(row => row.path === entry.name)
      assert.equal(receipt?.kind, 'file')
      assert.equal(receipt?.bytes, expected.length)
      assert.equal(receipt?.uid, String(owner.uid))
      assert.equal(receipt?.mode & 0o777, entry.mode)
      assert.equal(receipt?.sha256, hash(expected))
    }
    verifyBindingsRestored()
    const quietBefore = witness.snapshot()
    for (const entry of entries) {
      const bytes = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data, entry.encoding)
      assert.deepEqual(fs.readFileSync(join(root, entry.name)), bytes)
    }
    assert.deepEqual(captureRosterFixture(root), rootReceipt)
    const quietAfter = witness.snapshot()
    assert.equal(quietAfter.mutationEvents, quietBefore.mutationEvents)
    assert.equal(quietAfter.eventSha256, quietBefore.eventSha256)
    t.diagnostic(JSON.stringify({ event: 'mutation-witness-descriptor-contract', files: 2, guardChecks, fixtureBytes: rootReceipt.totals.bytes }))
  } catch (error) {
    behaviorFailed = true
    primary = error
  } finally {
    for (const record of records) {
      if (!record.open) continue
      try { closeObserved(record) } catch (error) { cleanupErrors.push(error) }
    }
    if (witness) {
      try { await witness.drain(); drainConfirmed = true } catch (error) { cleanupErrors.push(error) }
      restoreConfirmed = false
      try {
        if (witness.restore() !== true) throw new Error('Mutation witness did not confirm restoration')
        verifyBindingsRestored()
        const final = witness.snapshot()
        if (final.installed !== false || final.restored !== true || final.openDescriptors !== 0 || final.openFileHandles !== 0 || final.pendingOperations !== 0) {
          throw new Error('Mutation witness did not restore with all operations drained')
        }
        restoreConfirmed = true
      } catch (error) { cleanupErrors.push(error) }
    }
    const allDescriptorsClosed = records.every(record => record.open === false)
    if (cleanupReceipt && drainConfirmed && restoreConfirmed && allDescriptorsClosed) {
      try {
        assertRootIdentity(root, owner)
        assert.deepEqual(captureRosterFixture(root), cleanupReceipt, 'The prior complete receipt remains exact before cleanup')
        const removed = removeRosterFixture(root, cleanupReceipt)
        assert.equal(removed.removed, true)
        t.diagnostic(JSON.stringify({ event: 'mutation-witness-descriptor-fixture-cleanup', removed: true, bytes: cleanupReceipt.totals.bytes }))
      } catch (error) {
        cleanupErrors.push(error)
        t.diagnostic(JSON.stringify({ event: 'mutation-witness-descriptor-fixture-preserved', root, completeReceipt: true, reason: 'receipt or identity mismatch' }))
      }
    } else if (rootAttempted) {
      t.diagnostic(JSON.stringify({ event: 'mutation-witness-descriptor-fixture-preserved', root, rootAcknowledged,
        rootIdentity: owner ?? null, completeReceipt: Boolean(cleanupReceipt), allDescriptorsClosed, drainConfirmed, restoreConfirmed }))
    }
  }
  if (behaviorFailed && cleanupErrors.length) throw new AggregateError([primary, ...cleanupErrors], 'Mutation witness descriptor test and cleanup failed', { cause: primary })
  if (behaviorFailed) throw primary
  if (cleanupErrors.length === 1) throw cleanupErrors[0]
  if (cleanupErrors.length > 1) throw new AggregateError(cleanupErrors, 'Mutation witness descriptor cleanup failed', { cause: cleanupErrors[0] })
})
