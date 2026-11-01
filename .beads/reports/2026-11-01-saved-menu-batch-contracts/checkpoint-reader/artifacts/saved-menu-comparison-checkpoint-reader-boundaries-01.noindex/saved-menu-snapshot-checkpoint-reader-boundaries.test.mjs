import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { readSnapshotCheckpoint } from './saved-menu-snapshot-custody-collect.mjs'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const workBase = fileURLToPath(new URL('.', import.meta.url))
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const identity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))

async function withReaderCase(t, { label, bytes, mode, check }) {
  const root = join(workBase, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  const filePath = join(root, 'checkpoint.bin')
  let rootAttempted = false
  let rootAcknowledged = false
  let rootIdentity
  let receipt
  let primary
  let failed = false
  const cleanupErrors = []

  t.diagnostic(JSON.stringify({ event: 'checkpoint-reader-boundary-planned', label, root }))
  try {
    rootAttempted = true
    fs.mkdirSync(root, { mode: 0o700 })
    rootAcknowledged = true
    const rootStat = fs.lstatSync(root)
    assert.ok(rootStat.isDirectory() && !rootStat.isSymbolicLink())
    assert.equal(rootStat.uid, process.getuid())
    assert.equal(rootStat.mode & 0o777, 0o700)
    assert.equal(fs.realpathSync(root), root)
    rootIdentity = { path: root, dev: rootStat.dev, ino: rootStat.ino, uid: rootStat.uid, mode: rootStat.mode }

    fs.writeFileSync(filePath, bytes, { flag: 'wx', mode: 0o600 })
    if (mode !== 0o600) fs.chmodSync(filePath, mode)
    const rootAfter = fs.lstatSync(root)
    assert.deepEqual({ path: root, dev: rootAfter.dev, ino: rootAfter.ino, uid: rootAfter.uid, mode: rootAfter.mode }, rootIdentity)
    assert.equal(fs.realpathSync(root), root)
    assert.deepEqual(fs.readdirSync(root), ['checkpoint.bin'])
    const fileStat = fs.lstatSync(filePath)
    assert.ok(fileStat.isFile() && !fileStat.isSymbolicLink())
    assert.equal(fileStat.uid, rootIdentity.uid)
    assert.equal(fileStat.mode & 0o777, mode)
    assert.equal(fileStat.size, bytes.length)
    assert.equal(fs.realpathSync(filePath), filePath)
    assert.deepEqual(fs.readFileSync(filePath), bytes)
    const completeReceipt = captureRosterFixture(root)
    assert.ok(completeReceipt.totals.bytes < 1024 * 1024)
    receipt = completeReceipt

    // The exact creator-owned tree is sealed before every reader acceptance/refusal check.
    await check({ root, rootIdentity, filePath, bytes, receipt })
  } catch (error) {
    failed = true
    primary = error
  } finally {
    if (receipt) {
      try {
        assert.deepEqual(captureRosterFixture(root), receipt, 'The sealed file receipt remains unchanged')
        const cleanup = removeRosterFixture(root, receipt)
        assert.equal(cleanup.removed, true)
        t.diagnostic(JSON.stringify({ event: 'checkpoint-reader-boundary-cleanup', label, removed: true, bytes: receipt.totals.bytes }))
      } catch (error) { cleanupErrors.push(error) }
    } else if (rootAttempted) {
      t.diagnostic(JSON.stringify({ event: 'checkpoint-reader-boundary-preserved', label, root, rootAcknowledged,
        rootIdentity: rootIdentity ?? null, completeReceipt: false }))
    }
  }
  if (failed && cleanupErrors.length) throw new AggregateError([primary, ...cleanupErrors], 'Checkpoint boundary assertion and cleanup failed', { cause: primary })
  if (failed) throw primary
  if (cleanupErrors.length === 1) throw cleanupErrors[0]
  if (cleanupErrors.length > 1) throw new AggregateError(cleanupErrors, 'Checkpoint boundary cleanup failed', { cause: cleanupErrors[0] })
}

async function expectReadRefusal(path) {
  let thrown = false
  try { readSnapshotCheckpoint(path) } catch { thrown = true }
  assert.ok(thrown, 'The checkpoint reader refuses this boundary input')
}

test('checkpoint reader enforces maximum size and read-only file mode boundaries', async t => {
  await t.test('accepts exactly 512 KiB and returns bytes, digest, and full identity', async () => {
    const bytes = Buffer.alloc(512 * 1024, 0x51)
    await withReaderCase(t, { label: 'exact-max', bytes, mode: 0o600, check: ({ filePath }) => {
      const selected = readSnapshotCheckpoint(filePath)
      const stat = fs.lstatSync(filePath, { bigint: true })
      assert.equal(selected.bytes, 512 * 1024)
      assert.ok(selected.content.equals(bytes))
      assert.equal(selected.sha256, sha256(bytes))
      assert.deepEqual(selected.identity, identity(stat))
    } })
  })

  await t.test('refuses 512 KiB plus one byte without modifying the sealed file', async () => {
    const bytes = Buffer.alloc(512 * 1024 + 1, 0x52)
    await withReaderCase(t, { label: 'over-max', bytes, mode: 0o600, check: async ({ root, filePath, receipt }) => {
      await expectReadRefusal(filePath)
      assert.deepEqual(captureRosterFixture(root), receipt)
      assert.deepEqual(fs.readFileSync(filePath), bytes)
    } })
  })

  await t.test('refuses a group-writable file without modifying the sealed file', async () => {
    const bytes = Buffer.from('small known checkpoint bytes\n')
    await withReaderCase(t, { label: 'group-writable', bytes, mode: 0o620, check: async ({ root, filePath, receipt }) => {
      await expectReadRefusal(filePath)
      assert.deepEqual(captureRosterFixture(root), receipt)
      assert.deepEqual(fs.readFileSync(filePath), bytes)
      assert.equal(fs.lstatSync(filePath).mode & 0o777, 0o620)
    } })
  })
})
