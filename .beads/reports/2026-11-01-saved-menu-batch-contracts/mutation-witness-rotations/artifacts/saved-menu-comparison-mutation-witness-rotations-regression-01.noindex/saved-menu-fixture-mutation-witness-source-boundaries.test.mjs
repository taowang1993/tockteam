import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import fs, * as fsExports from 'node:fs'
import promises, * as promiseExports from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { installFixtureMutationWitness } from './saved-menu-fixture-mutation-witness.mjs'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const workBase = fileURLToPath(new URL('.', import.meta.url))
const originalFs = Object.freeze(Object.fromEntries(['mkdirSync', 'chmodSync', 'openSync', 'fchmodSync', 'writeFileSync', 'fsyncSync', 'closeSync', 'renameSync', 'unlinkSync', 'rmdirSync', 'rmSync'].map(name => [name, fs[name]])))
const originalPromises = Object.freeze(Object.fromEntries(['mkdir', 'open', 'rename', 'chmod', 'rm'].map(name => [name, promises[name]])))

function captureThrown(operation) {
  try {
    operation()
    return { threw: false, reason: undefined }
  } catch (reason) {
    return { threw: true, reason }
  }
}

function rootPin(root) {
  const stat = fs.lstatSync(root)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(stat.uid, process.getuid())
  assert.equal(stat.mode & 0o777, 0o700)
  assert.equal(fs.realpathSync(root), root)
  return { path: root, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
}

function assertRootPin(root, expected) {
  const stat = fs.lstatSync(root)
  assert.deepEqual({ path: root, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }, expected)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(fs.realpathSync(root), root)
}

function assertEmptyReceipt(receipt, root) {
  assert.equal(receipt.root, root)
  assert.deepEqual(receipt.totals, { files: 0, directories: 1, bytes: 0, symlinks: 0 })
  assert.deepEqual(fs.readdirSync(root), [])
}

async function withFixture(t, ensureCurrent, body) {
  const root = join(workBase, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  let rootAttempted = false
  let rootAcknowledged = false
  let identity
  let witness
  let receipt
  let descriptor = null
  let descriptorOpen = false
  let descriptorCookie
  let drained = false
  let restored = false
  let primary
  let primaryFailed = false
  const cleanupErrors = []

  t.diagnostic(JSON.stringify({ event: 'mutation-witness-boundary-planned', root }))
  try {
    rootAttempted = true
    fs.mkdirSync(root, { mode: 0o700 })
    rootAcknowledged = true
    identity = rootPin(root)
    witness = installFixtureMutationWitness({ root, rootIdentity: identity, ensureCurrent })
    await body({ root, identity, witness, setReceipt(value) { receipt = value }, setDescriptor(fd) { descriptor = fd; descriptorOpen = true; const stat = fs.fstatSync(fd); descriptorCookie = { dev: stat.dev, ino: stat.ino } }, closeDescriptor() { assert.throws(() => fs.fstatSync(descriptor), { code: 'EBADF' }); descriptorOpen = false } })
  } catch (error) {
    primaryFailed = true
    primary = error
  } finally {
    if (descriptorOpen && descriptor !== null) {
      try {
        const stat = fs.fstatSync(descriptor)
        assert.ok(descriptorCookie, 'Require the original opened descriptor cookie')
        assert.deepEqual({ dev: stat.dev, ino: stat.ino }, descriptorCookie, 'Refuse to close a changed descriptor')
        fs.closeSync(descriptor)
        assert.throws(() => fs.fstatSync(descriptor), { code: 'EBADF' })
        descriptorOpen = false
      } catch (error) { cleanupErrors.push(error) }
    }
    if (witness) {
      try { await witness.drain(); drained = true } catch (error) { cleanupErrors.push(error) }
      try {
        if (witness.restore() !== true) throw new Error('Mutation witness did not confirm restoration')
        for (const [name, original] of Object.entries(originalFs)) { assert.strictEqual(fs[name], original); assert.strictEqual(fsExports[name], original) }
        for (const [name, original] of Object.entries(originalPromises)) { assert.strictEqual(promises[name], original); assert.strictEqual(promiseExports[name], original) }
        restored = true
      } catch (error) { cleanupErrors.push(error) }
    }
    if (receipt && witness && drained && restored) {
      try {
        const state = witness.snapshot()
        assert.equal(state.installed, false); assert.equal(state.restored, true)
        assert.equal(state.openDescriptors, 0); assert.equal(state.openFileHandles, 0); assert.equal(state.pendingOperations, 0)
        assertRootPin(root, identity)
        assert.deepEqual(captureRosterFixture(root), receipt, 'The pre-fault complete receipt must remain exact')
        const removed = removeRosterFixture(root, receipt)
        assert.equal(removed.removed, true)
        t.diagnostic(JSON.stringify({ event: 'mutation-witness-boundary-cleanup', removed: true, bytes: receipt.totals.bytes }))
      } catch (error) { cleanupErrors.push(error) }
    } else if (rootAttempted) {
      t.diagnostic(JSON.stringify({ event: 'mutation-witness-boundary-preserved', root, rootAcknowledged,
        rootIdentity: identity ?? null, completeReceipt: Boolean(receipt), drained, restored }))
    }
  }
  if (primaryFailed && cleanupErrors.length) throw new AggregateError([primary, ...cleanupErrors], 'Mutation witness boundary and cleanup failed', { cause: primary })
  if (primaryFailed) throw primary
  if (cleanupErrors.length === 1) throw cleanupErrors[0]
  if (cleanupErrors.length > 1) throw new AggregateError(cleanupErrors, 'Mutation witness boundary cleanup failed', { cause: cleanupErrors[0] })
}

test('mutation witness rejects guarded and unobserved source-tree operations', async t => {
  await t.test('guard refusal leaves the sealed empty root unchanged', async t => {
    let current = true
    let currentChecks = 0
    await withFixture(t, () => {
      currentChecks++
      if (!current) throw 0
      return undefined
    }, async ({ root, identity, witness, setReceipt }) => {
      const io = witness.fixtureIO
      const empty = io.captureRosterFixture(root)
      assertEmptyReceipt(empty, root)
      setReceipt(empty)
      const source = join(root, 'source-000')
      current = false
      const refusal = captureThrown(() => io.mkdirSync(source, { mode: 0o700 }))
      assert.equal(refusal.threw, true)
      assert.strictEqual(refusal.reason, 0)
      assert.equal(witness.snapshot().failed, true)
      assert.equal(fs.existsSync(source), false)
      assert.deepEqual(fs.readdirSync(root), [])
      assertRootPin(root, identity)
      assert.equal(witness.snapshot().openDescriptors, 0)
      assert.equal(witness.snapshot().openFileHandles, 0)
      assert.ok(currentChecks > 0)
    })
  })

  await t.test('rename of an unwitnessed path is refused while the tracked directory descriptor drains', async t => {
    await withFixture(t, () => undefined, async ({ root, identity, witness, setReceipt, setDescriptor, closeDescriptor }) => {
      const io = witness.fixtureIO
      const empty = io.captureRosterFixture(root)
      assertEmptyReceipt(empty, root)
      setReceipt(empty)
      const fd = fs.openSync(root, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW)
      setDescriptor(fd)
      assert.equal(witness.snapshot().openDescriptors, 1)
      const source = join(root, 'source-000')
      const destination = join(root, 'source-001')
      const refusal = captureThrown(() => fs.renameSync(source, destination))
      const failedState = witness.snapshot()
      fs.closeSync(fd)
      closeDescriptor()
      assert.equal(refusal.threw, true)
      assert.equal(failedState.failed, true)
      assert.equal(failedState.openDescriptors, 1)
      assert.equal(fs.existsSync(source), false)
      assert.equal(fs.existsSync(destination), false)
      assert.deepEqual(fs.readdirSync(root), [])
      assertRootPin(root, identity)
      assert.equal(witness.snapshot().openDescriptors, 0)
      assert.equal(witness.snapshot().openFileHandles, 0)
      assert.deepEqual(captureRosterFixture(root), empty)
    })
  })

  await t.test('an unobserved owned entry blocks a later witnessed mkdir', async t => {
    await withFixture(t, () => undefined, async ({ root, identity, witness, setReceipt }) => {
      const source = join(root, 'source-000')
      const unexpected = join(root, 'source-001')
      originalFs.mkdirSync(source, { mode: 0o700 })
      assertRootPin(root, identity)
      assert.deepEqual(fs.readdirSync(root), ['source-000'])
      const stat = fs.lstatSync(source)
      assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
      assert.equal(stat.uid, identity.uid)
      assert.equal(stat.mode & 0o777, 0o700)
      assert.equal(fs.realpathSync(source), source)
      const sealed = captureRosterFixture(root)
      assert.equal(sealed.root, root)
      assert.deepEqual(sealed.totals, { files: 0, directories: 2, bytes: 0, symlinks: 0 })
      assert.ok(sealed.totals.bytes < 1024 * 1024)
      // Hand the complete pre-fault receipt to cleanup before triggering the refusal.
      setReceipt(sealed)
      const refusal = captureThrown(() => witness.fixtureIO.mkdirSync(unexpected, { mode: 0o700 }))
      const state = witness.snapshot()
      assert.equal(refusal.threw, true)
      assert.equal(state.failed, true)
      assert.equal(state.trackedEntries, 1)
      assert.equal(state.createdDirectories, 0)
      assert.equal(fs.existsSync(source), true)
      assert.equal(fs.existsSync(unexpected), false)
      assertRootPin(root, identity)
    })
  })
})
