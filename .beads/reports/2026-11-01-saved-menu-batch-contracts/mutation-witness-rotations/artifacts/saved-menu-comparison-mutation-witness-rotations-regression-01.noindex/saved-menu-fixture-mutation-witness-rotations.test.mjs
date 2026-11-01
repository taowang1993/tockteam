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
const syncNames = Object.freeze(['mkdirSync', 'chmodSync', 'openSync', 'fchmodSync', 'writeFileSync', 'fsyncSync', 'closeSync', 'renameSync', 'unlinkSync', 'rmdirSync', 'rmSync'])
const promiseNames = Object.freeze(['mkdir', 'open', 'rename', 'chmod', 'rm'])
const originalSync = Object.freeze(Object.fromEntries(syncNames.map(name => [name, fs[name]])))
const originalSyncDescriptors = Object.freeze(Object.fromEntries(syncNames.map(name => [name, Object.getOwnPropertyDescriptor(fs, name)])))
const originalPromise = Object.freeze(Object.fromEntries(promiseNames.map(name => [name, promises[name]])))
const originalPromiseDescriptors = Object.freeze(Object.fromEntries(promiseNames.map(name => [name, Object.getOwnPropertyDescriptor(promises, name)])))
const native = Object.freeze({
  mkdirSync: fs.mkdirSync, lstatSync: fs.lstatSync, readdirSync: fs.readdirSync,
  realpathSync: fs.realpathSync, readFileSync: fs.readFileSync,
})
const files = Object.freeze({
  payload: Buffer.from('nested payload, small and inert\n'),
  published: Buffer.from('old published bytes\n'),
  pending: 'new published bytes: café ☃\n',
})
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const asBytes = value => Buffer.isBuffer(value) ? value : Buffer.from(value, 'utf8')

function rootOwner(root) {
  const stat = native.lstatSync(root)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(stat.uid, process.getuid())
  assert.equal(stat.mode & 0o777, 0o700)
  assert.equal(native.realpathSync(root), root)
  return { path: root, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
}

function assertRootOwner(root, owner) {
  const stat = native.lstatSync(root)
  assert.deepEqual({ path: root, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }, owner)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(native.realpathSync(root), root)
}

function stable(stat) {
  return { dev: String(stat.dev), ino: String(stat.ino), uid: String(stat.uid), mode: String(Number(stat.mode) & 0o777) }
}

function verifyTree(root, owner, spec) {
  assertRootOwner(root, owner)
  assert.deepEqual(native.readdirSync(root).sort(), [...spec.top].sort())
  const identities = Object.create(null)
  const children = new Map([['', []]])
  for (const dir of spec.directories) children.set(dir, [])
  for (const rel of [...spec.directories, ...Object.keys(spec.files)]) {
    const parent = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : ''
    children.get(parent)?.push(rel.slice(parent ? parent.length + 1 : 0))
  }
  for (const rel of spec.directories) {
    const path = join(root, rel)
    const stat = native.lstatSync(path)
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
    assert.equal(stat.uid, owner.uid)
    assert.equal(stat.mode & 0o777, 0o700)
    assert.equal(native.realpathSync(path), path)
    assert.deepEqual(native.readdirSync(path).sort(), children.get(rel).sort())
    identities[rel] = stable(stat)
  }
  for (const [rel, row] of Object.entries(spec.files)) {
    const path = join(root, rel)
    const stat = native.lstatSync(path)
    assert.ok(stat.isFile() && !stat.isSymbolicLink())
    assert.equal(stat.uid, owner.uid)
    assert.equal(stat.mode & 0o777, row.mode)
    assert.equal(native.realpathSync(path), path)
    const expected = asBytes(row.data)
    assert.ok(expected.length < 1024)
    const actual = native.readFileSync(path)
    assert.deepEqual(actual, expected)
    assert.equal(stat.size, expected.length)
    assert.equal(digest(actual), digest(expected))
    identities[rel] = stable(stat)
  }
  return identities
}

function sameNode(actual, expected, name) {
  assert.deepEqual(actual, expected, `${name} keeps its original device, inode, owner, and mode`)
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
    assert.strictEqual(promises[name], originalPromise[name])
    assert.strictEqual(promiseNamespace[name], originalPromise[name])
    assert.strictEqual(namedPromise[name], originalPromise[name])
    assert.deepEqual(Object.getOwnPropertyDescriptor(promises, name), originalPromiseDescriptors[name])
  }
}

test('mutation witness tracks synchronous fixture renames and removals', async t => {
  const root = join(workBase, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  const current = join(root, 'current')
  const nested = join(current, 'nested')
  const payload = join(nested, 'payload.txt')
  const published = join(root, 'published.txt')
  const pending = join(root, 'pending.tmp')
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
  const operationRows = []
  const returnValues = []
  const namedSnapshots = Object.create(null)
  let beforeDirIds
  let afterDirIds
  let afterFileIds
  let finalReceipt
  let sealed
  let guardChecks = 0

  const emptyPlan = Object.freeze({ top: [], directories: [], files: {} })
  function operate(name, fn) {
    const before = witness.snapshot()
    try {
      const value = fn()
      const after = witness.snapshot()
      operationRows.push({ name, before, after, threw: false })
      returnValues.push(value)
      return value
    } catch (reason) {
      const after = witness.snapshot()
      operationRows.push({ name, before, after, threw: true, reason })
      throw reason
    }
  }
  function checkpoint(name, spec) {
    verifyTree(root, owner, spec)
    const receipt = witness.fixtureIO.captureRosterFixture(root)
    assert.equal(receipt.root, root)
    assert.ok(receipt.totals.bytes < 1024)
    cleanupReceipt = receipt
    cleanupPlan = spec
    namedSnapshots[name] = witness.snapshot()
    return receipt
  }
  function assertState(snapshot, state) {
    assert.ok(Object.isFrozen(snapshot))
    assert.equal(snapshot.failed, false)
    assert.equal(snapshot.pendingOperations, 0)
    assert.equal(snapshot.openDescriptors, 0)
    assert.equal(snapshot.openFileHandles, 0)
    for (const [key, value] of Object.entries(state)) assert.equal(snapshot[key], value, `${key} at snapshot`)
  }

  t.diagnostic(JSON.stringify({ event: 'mutation-witness-rotation-fixture-planned', root }))
  try {
    rootAttempted = true
    native.mkdirSync(root, { mode: 0o700 })
    rootAcknowledged = true
    owner = rootOwner(root)
    assert.deepEqual(native.readdirSync(root), [])
    const initialReceipt = captureRosterFixture(root)
    assert.equal(initialReceipt.root, root)
    assert.deepEqual(initialReceipt.totals, { files: 0, directories: 1, bytes: 0, symlinks: 0 })
    cleanupReceipt = initialReceipt
    cleanupPlan = emptyPlan
    t.diagnostic(JSON.stringify({ event: 'mutation-witness-rotation-fixture-created', identity: owner, bytes: 0 }))

    witness = installFixtureMutationWitness({ root, rootIdentity: owner, ensureCurrent: () => { guardChecks++; return undefined } })
    namedSnapshots.beforeRootChmod = witness.snapshot()
    operate('chmod-root', () => fs.chmodSync(root, 0o700))
    namedSnapshots.afterRootChmod = witness.snapshot()

    operate('mkdir-current', () => fs.mkdirSync(current, { mode: 0o700 }))
    operate('mkdir-nested', () => fs.mkdirSync(nested, { mode: 0o700 }))
    operate('write-payload', () => fs.writeFileSync(payload, files.payload, { flag: 'wx', mode: 0o600 }))
    operate('write-published', () => fs.writeFileSync(published, files.published, { flag: 'wx', mode: 0o600 }))
    operate('write-pending', () => fs.writeFileSync(pending, files.pending, { flag: 'wx', mode: 0o600 }))
    const beforeDirectoryRename = checkpoint('beforeDirectoryRename', {
      top: ['current', 'pending.tmp', 'published.txt'],
      directories: ['current', 'current/nested'],
      files: {
        'current/nested/payload.txt': { data: files.payload, mode: 0o600 },
        'published.txt': { data: files.published, mode: 0o600 },
        'pending.tmp': { data: files.pending, mode: 0o600 },
      },
    })
    beforeDirIds = verifyTree(root, owner, cleanupPlan)
    namedSnapshots.beforeDirectoryRename = witness.snapshot()

    operate('rename-directory', () => fs.renameSync(current, join(root, 'previous')))
    const afterDirectoryRename = checkpoint('afterDirectoryRename', {
      top: ['pending.tmp', 'previous', 'published.txt'],
      directories: ['previous', 'previous/nested'],
      files: {
        'previous/nested/payload.txt': { data: files.payload, mode: 0o600 },
        'published.txt': { data: files.published, mode: 0o600 },
        'pending.tmp': { data: files.pending, mode: 0o600 },
      },
    })
    afterDirIds = verifyTree(root, owner, cleanupPlan)
    namedSnapshots.afterDirectoryRename = witness.snapshot()

    operate('rename-pending-over-published', () => fs.renameSync(pending, published))
    const afterFileRename = checkpoint('afterFileRename', {
      top: ['previous', 'published.txt'],
      directories: ['previous', 'previous/nested'],
      files: {
        'previous/nested/payload.txt': { data: files.payload, mode: 0o600 },
        'published.txt': { data: files.pending, mode: 0o600 },
      },
    })
    afterFileIds = verifyTree(root, owner, cleanupPlan)
    namedSnapshots.afterFileRename = witness.snapshot()

    operate('rm-previous-recursive', () => fs.rmSync(join(root, 'previous'), { recursive: true, force: true }))
    const afterRecursiveRm = checkpoint('afterRecursiveRm', {
      top: ['published.txt'], directories: [], files: { 'published.txt': { data: files.pending, mode: 0o600 } },
    })
    namedSnapshots.afterRecursiveRm = witness.snapshot()

    operate('rm-missing-pending-forced', () => fs.rmSync(pending, { force: true }))
    const afterMissingRm = checkpoint('afterMissingRm', {
      top: ['published.txt'], directories: [], files: { 'published.txt': { data: files.pending, mode: 0o600 } },
    })
    namedSnapshots.afterMissingRm = witness.snapshot()

    operate('rm-published-forced', () => fs.rmSync(published, { force: true }))
    finalReceipt = checkpoint('finalEmpty', { top: [], directories: [], files: {} })
    sealed = witness.sealAndRestore(finalReceipt)
    restoreConfirmed = sealed?.witness?.restored === true && sealed?.witness?.installed === false

    assert.ok(beforeDirIds && afterDirIds && afterFileIds)
    sameNode(afterDirIds.previous, beforeDirIds.current, 'directory rename')
    sameNode(afterDirIds['previous/nested'], beforeDirIds['current/nested'], 'nested directory rename')
    sameNode(afterDirIds['previous/nested/payload.txt'], beforeDirIds['current/nested/payload.txt'], 'nested file under directory rename')
    sameNode(afterFileIds['published.txt'], beforeDirIds['pending.tmp'], 'overwriting file rename')

    assert.equal(operationRows.length, 11)
    assert.ok(operationRows.every(row => row.threw === false))
    assert.equal(returnValues.length, 11)
    for (const row of operationRows) {
      assert.ok(Object.isFrozen(row.before) && Object.isFrozen(row.after))
      assert.match(row.after.eventSha256, /^[a-f0-9]{64}$/u)
      if (row.name === 'rm-missing-pending-forced') assert.ok(row.after.mutationEvents >= row.before.mutationEvents)
      else {
        assert.ok(row.after.mutationEvents > row.before.mutationEvents)
        assert.notEqual(row.after.eventSha256, row.before.eventSha256)
      }
    }
    assert.ok(returnValues.every(value => value === undefined))
    assert.equal(sealed.fixtureSnapshot, finalReceipt)
    assert.ok(Object.isFrozen(sealed) && Object.isFrozen(sealed.witness))
    assert.equal(sealed.witness.failed, false)
    assert.equal(sealed.witness.trackedEntries, 1)
    assert.equal(sealed.witness.liveFiles, 0)
    assert.equal(sealed.witness.liveDirectories, 1)
    assert.equal(sealed.witness.createdFiles, 3)
    assert.equal(sealed.witness.createdDirectories, 2)
    assert.equal(sealed.witness.removedFiles, 3)
    assert.equal(sealed.witness.removedDirectories, 2)
    assert.equal(sealed.witness.openDescriptors, 0)
    assert.equal(sealed.witness.openFileHandles, 0)
    assert.equal(sealed.witness.pendingOperations, 0)
    assert.ok(guardChecks > 0)
    assert.ok(Object.values(namedSnapshots).every(Object.isFrozen))
    assertState(namedSnapshots.beforeDirectoryRename, { trackedEntries: 6, liveFiles: 3, liveDirectories: 3, createdFiles: 3, createdDirectories: 2, removedFiles: 0, removedDirectories: 0 })
    assertState(namedSnapshots.afterDirectoryRename, { trackedEntries: 6, liveFiles: 3, liveDirectories: 3, createdFiles: 3, createdDirectories: 2, removedFiles: 0, removedDirectories: 0 })
    assertState(namedSnapshots.afterFileRename, { trackedEntries: 5, liveFiles: 2, liveDirectories: 3, createdFiles: 3, createdDirectories: 2, removedFiles: 1, removedDirectories: 0 })
    assertState(namedSnapshots.afterRecursiveRm, { trackedEntries: 2, liveFiles: 1, liveDirectories: 1, createdFiles: 3, createdDirectories: 2, removedFiles: 2, removedDirectories: 2 })
    assertState(namedSnapshots.afterMissingRm, { trackedEntries: 2, liveFiles: 1, liveDirectories: 1, createdFiles: 3, createdDirectories: 2, removedFiles: 2, removedDirectories: 2 })
    assertState(namedSnapshots.finalEmpty, { trackedEntries: 1, liveFiles: 0, liveDirectories: 1, createdFiles: 3, createdDirectories: 2, removedFiles: 3, removedDirectories: 2 })
    assert.deepEqual(afterDirectoryRename.totals, beforeDirectoryRename.totals)
    assert.deepEqual(afterMissingRm.totals, afterRecursiveRm.totals)
    assert.equal(finalReceipt.entries.length, 1)
    assertBindingsRestored()
    const quietBefore = witness.snapshot()
    assert.deepEqual(captureRosterFixture(root), finalReceipt)
    const quietAfter = witness.snapshot()
    assert.equal(quietAfter.mutationEvents, quietBefore.mutationEvents)
    assert.equal(quietAfter.eventSha256, quietBefore.eventSha256)
    t.diagnostic(JSON.stringify({ event: 'mutation-witness-rotation-contract', nativeCalls: operationRows.length, createdFiles: sealed.witness.createdFiles, createdDirectories: sealed.witness.createdDirectories, removedFiles: sealed.witness.removedFiles, removedDirectories: sealed.witness.removedDirectories, fixtureBytes: finalReceipt.totals.bytes }))
  } catch (error) {
    primaryFailed = true
    primary = error
  } finally {
    if (witness) {
      try { await witness.drain(); drainConfirmed = true } catch (error) { cleanupErrors.push(error) }
      restoreConfirmed = false
      try {
        if (witness.restore() !== true) throw new Error('Mutation witness did not confirm restoration')
        assertBindingsRestored()
        const state = witness.snapshot()
        if (state.installed !== false || state.restored !== true || state.openDescriptors !== 0 || state.openFileHandles !== 0 || state.pendingOperations !== 0) throw new Error('Witness was not restored and drained')
        restoreConfirmed = true
        bindingsConfirmed = true
      } catch (error) { cleanupErrors.push(error) }
    }
    if (cleanupReceipt && witness && drainConfirmed && restoreConfirmed && bindingsConfirmed) {
      try {
        assertRootOwner(root, owner)
        verifyTree(root, owner, cleanupPlan)
        const removed = removeRosterFixture(root, cleanupReceipt)
        assert.equal(removed.removed, true)
        assert.equal(removed.verifiedIdentity, true)
        assert.equal(removed.verifiedContents, true)
        t.diagnostic(JSON.stringify({ event: 'mutation-witness-rotation-fixture-cleanup', removed: true, bytes: cleanupReceipt.totals.bytes }))
      } catch (error) {
        cleanupErrors.push(error)
        t.diagnostic(JSON.stringify({ event: 'mutation-witness-rotation-fixture-preserved', root, completeReceipt: true, reason: 'prior receipt or creator identity mismatch' }))
      }
    } else if (rootAttempted) {
      t.diagnostic(JSON.stringify({ event: 'mutation-witness-rotation-fixture-preserved', root, rootAcknowledged,
        rootIdentity: owner ?? null, completeReceipt: Boolean(cleanupReceipt), drainConfirmed, restoreConfirmed }))
    }
  }
  if (primaryFailed && cleanupErrors.length) throw new AggregateError([primary, ...cleanupErrors], 'Mutation witness rotation and cleanup failed', { cause: primary })
  if (primaryFailed) throw primary
  if (cleanupErrors.length === 1) throw cleanupErrors[0]
  if (cleanupErrors.length > 1) throw new AggregateError(cleanupErrors, 'Mutation witness rotation cleanup failed', { cause: cleanupErrors[0] })
})
