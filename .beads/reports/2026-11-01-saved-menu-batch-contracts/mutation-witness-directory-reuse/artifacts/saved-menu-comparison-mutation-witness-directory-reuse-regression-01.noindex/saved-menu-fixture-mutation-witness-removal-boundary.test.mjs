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
const originalPromises = Object.freeze(Object.fromEntries(selectedPromise.map(name => [name, promises[name]])))
const originalPromiseDescriptors = Object.freeze(Object.fromEntries(selectedPromise.map(name => [name, Object.getOwnPropertyDescriptor(promises, name)])))
const native = Object.freeze({
  mkdirSync: fs.mkdirSync,
  lstatSync: fs.lstatSync,
  readdirSync: fs.readdirSync,
  realpathSync: fs.realpathSync,
  readFileSync: fs.readFileSync,
})
const payload = Buffer.from('known source leaf, small and unchanged\n')
const digest = bytes => createHash('sha256').update(bytes).digest('hex')

function ownerPin(root) {
  const stat = native.lstatSync(root)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(stat.uid, process.getuid())
  assert.equal(stat.mode & 0o777, 0o700)
  assert.equal(native.realpathSync(root), root)
  return { path: root, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
}

function assertOwnerPin(root, expected) {
  const stat = native.lstatSync(root)
  assert.deepEqual({ path: root, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }, expected)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(native.realpathSync(root), root)
}

function assertKnownTree(root, owner, surpriseExists) {
  const source = join(root, 'source-000')
  const leaf = join(source, 'known.txt')
  const surprise = join(source, 'surprise')
  assertOwnerPin(root, owner)
  assert.deepEqual(native.readdirSync(root), ['source-000'])
  const sourceStat = native.lstatSync(source)
  assert.ok(sourceStat.isDirectory() && !sourceStat.isSymbolicLink())
  assert.equal(sourceStat.uid, owner.uid)
  assert.equal(sourceStat.mode & 0o777, 0o700)
  assert.equal(native.realpathSync(source), source)
  assert.deepEqual(native.readdirSync(source).sort(), surpriseExists ? ['known.txt', 'surprise'] : ['known.txt'])
  const leafStat = native.lstatSync(leaf)
  assert.ok(leafStat.isFile() && !leafStat.isSymbolicLink())
  assert.equal(leafStat.uid, owner.uid)
  assert.equal(leafStat.mode & 0o777, 0o600)
  assert.equal(native.realpathSync(leaf), leaf)
  assert.equal(leafStat.size, payload.length)
  if (surpriseExists) {
    const surpriseStat = native.lstatSync(surprise)
    assert.ok(surpriseStat.isDirectory() && !surpriseStat.isSymbolicLink())
    assert.equal(surpriseStat.uid, owner.uid)
    assert.equal(surpriseStat.mode & 0o777, 0o700)
    assert.equal(native.realpathSync(surprise), surprise)
    assert.deepEqual(native.readdirSync(surprise), [])
  }
  return { source, leaf, surprise, sourceStat, leafStat }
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
    assert.strictEqual(promises[name], originalPromises[name])
    assert.strictEqual(promiseNamespace[name], originalPromises[name])
    assert.strictEqual(namedPromise[name], originalPromises[name])
    assert.deepEqual(Object.getOwnPropertyDescriptor(promises, name), originalPromiseDescriptors[name])
  }
}

test('mutation witness refuses recursive removal of a tree with an unwitnessed child', async t => {
  const root = join(workBase, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  const source = join(root, 'source-000')
  const leaf = join(source, 'known.txt')
  const surprise = join(source, 'surprise')
  let rootAttempted = false
  let rootAcknowledged = false
  let owner
  let witness
  let initialReceipt
  let cleanupReceipt
  let drainConfirmed = false
  let restoreConfirmed = false
  let bindingsConfirmed = false
  let primaryFailed = false
  let primary
  let refusalThrew = false
  const cleanupErrors = []
  let knownLeafIdentity
  let beforeFaultSnapshot
  let failedSnapshot

  t.diagnostic(JSON.stringify({ event: 'mutation-witness-removal-boundary-planned', root }))
  try {
    rootAttempted = true
    native.mkdirSync(root, { mode: 0o700 })
    rootAcknowledged = true
    owner = ownerPin(root)
    initialReceipt = captureRosterFixture(root)
    assert.equal(initialReceipt.root, root)
    assert.deepEqual(initialReceipt.totals, { files: 0, directories: 1, bytes: 0, symlinks: 0 })
    cleanupReceipt = initialReceipt
    t.diagnostic(JSON.stringify({ event: 'mutation-witness-removal-boundary-created', identity: owner, bytes: 0 }))

    witness = installFixtureMutationWitness({ root, rootIdentity: owner, ensureCurrent: () => undefined })
    witness.fixtureIO.mkdirSync(source, { mode: 0o700 })
    witness.fixtureIO.writeFileSync(leaf, payload, { flag: 'wx', mode: 0o600 })
    const knownReceipt = witness.fixtureIO.captureRosterFixture(root)
    cleanupReceipt = knownReceipt
    assert.deepEqual(knownReceipt.totals, { files: 1, directories: 2, bytes: payload.length, symlinks: 0 })
    const known = assertKnownTree(root, owner, false)
    assert.deepEqual(native.readFileSync(leaf), payload)
    knownLeafIdentity = {
      dev: String(known.leafStat.dev), ino: String(known.leafStat.ino), uid: String(known.leafStat.uid),
      mode: String(known.leafStat.mode), size: String(known.leafStat.size),
    }

    native.mkdirSync(surprise, { mode: 0o700 })
    const prefault = assertKnownTree(root, owner, true)
    const independentReceipt = captureRosterFixture(root)
    assert.equal(independentReceipt.root, root)
    assert.deepEqual(independentReceipt.totals, { files: 1, directories: 3, bytes: payload.length, symlinks: 0 })
    cleanupReceipt = independentReceipt
    const entry = independentReceipt.entries.find(row => row.path === 'source-000/known.txt')
    assert.deepEqual([entry.kind, entry.bytes, entry.mode & 0o777, entry.sha256], ['file', payload.length, 0o600, digest(payload)])
    t.diagnostic(JSON.stringify({ event: 'mutation-witness-removal-boundary-prefault', root, entries: independentReceipt.entries.length, bytes: independentReceipt.totals.bytes }))

    beforeFaultSnapshot = witness.snapshot()
    try { fs.rmSync(source, { recursive: true, force: true }) }
    catch { refusalThrew = true }
    failedSnapshot = witness.snapshot()
    assert.equal(refusalThrew, true)
    assert.equal(failedSnapshot.failed, true)
    assert.equal(failedSnapshot.openDescriptors, 0)
    assert.equal(failedSnapshot.openFileHandles, 0)
    assert.equal(failedSnapshot.pendingOperations, 0)
    assert.deepEqual(native.readdirSync(root), ['source-000'])
    assert.deepEqual(native.readdirSync(source).sort(), ['known.txt', 'surprise'])
    assert.deepEqual(native.readdirSync(surprise), [])
    const afterFaultLeaf = native.lstatSync(leaf)
    assert.deepEqual({ dev: String(afterFaultLeaf.dev), ino: String(afterFaultLeaf.ino), uid: String(afterFaultLeaf.uid), mode: String(afterFaultLeaf.mode), size: String(afterFaultLeaf.size) }, knownLeafIdentity)
    assert.equal(beforeFaultSnapshot.trackedEntries, 3)
    assert.equal(failedSnapshot.trackedEntries, 3)
    assert.equal(failedSnapshot.liveFiles, 1)
    assert.equal(failedSnapshot.liveDirectories, 2)
    assert.equal(failedSnapshot.createdFiles, 1)
    assert.equal(failedSnapshot.createdDirectories, 1)
    assert.equal(failedSnapshot.removedFiles, 0)
    assert.equal(failedSnapshot.removedDirectories, 0)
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
        if (state.installed !== false || state.restored !== true || state.openDescriptors !== 0 || state.openFileHandles !== 0 || state.pendingOperations !== 0) {
          throw new Error('Mutation witness did not restore after guarded removal')
        }
        restoreConfirmed = true
        bindingsConfirmed = true
      } catch (error) { cleanupErrors.push(error) }
    }
    if (cleanupReceipt && drainConfirmed && restoreConfirmed && bindingsConfirmed) {
      try {
        if (cleanupReceipt.totals.files === 0 && cleanupReceipt.totals.directories === 1) {
          assertOwnerPin(root, owner)
          assert.deepEqual(native.readdirSync(root), [])
        } else {
          assertKnownTree(root, owner, cleanupReceipt.totals.directories === 3)
        }
        assert.deepEqual(captureRosterFixture(root), cleanupReceipt, 'The complete pre-fault receipt remains exact')
        if (cleanupReceipt.totals.files > 0) assert.deepEqual(native.readFileSync(leaf), payload)
        const removed = removeRosterFixture(root, cleanupReceipt)
        assert.equal(removed.removed, true)
        assert.equal(removed.verifiedIdentity, true)
        assert.equal(removed.verifiedContents, true)
        t.diagnostic(JSON.stringify({ event: 'mutation-witness-removal-boundary-cleanup', removed: true, bytes: cleanupReceipt.totals.bytes }))
      } catch (error) {
        cleanupErrors.push(error)
        t.diagnostic(JSON.stringify({ event: 'mutation-witness-removal-boundary-preserved', root, completeReceipt: true, reason: 'prefault receipt or known tree mismatch' }))
      }
    } else if (rootAttempted) {
      t.diagnostic(JSON.stringify({ event: 'mutation-witness-removal-boundary-preserved', root, rootAcknowledged,
        rootIdentity: owner ?? null, completeReceipt: Boolean(cleanupReceipt), drainConfirmed, restoreConfirmed }))
    }
  }
  if (primaryFailed && cleanupErrors.length) throw new AggregateError([primary, ...cleanupErrors], 'Mutation witness removal boundary and cleanup failed', { cause: primary })
  if (primaryFailed) throw primary
  if (cleanupErrors.length === 1) throw cleanupErrors[0]
  if (cleanupErrors.length > 1) throw new AggregateError(cleanupErrors, 'Mutation witness removal cleanup failed', { cause: cleanupErrors[0] })
})
