import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { readSnapshotCheckpoint } from './saved-menu-snapshot-custody-collect.mjs'
import { createSnapshotProgress } from './saved-menu-snapshot-progress-writer.mjs'
import { encodeSnapshotCheckpoint } from './saved-menu-snapshot-progress.mjs'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const workBase = fileURLToPath(new URL('.', import.meta.url))
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const statIdentity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))

test('collector checkpoint reader accepts the writer maximum-size record', async t => {
  const root = join(workBase, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  const ownerPath = join(root, 'owner.json')
  const checkpointPath = join(root, 'snapshot-progress-000.json')
  const stage = 'admission-clock'
  const metadata = Object.fromEntries(Array.from({ length: 20 }, (_, index) => [`field${index}`, 'x'.repeat(4096)]))
  const ownerBytes = Buffer.from(JSON.stringify({ schemaVersion: 1, purpose: 'checkpoint-reader-test' }) + '\n')
  const ownerSha256 = sha256(ownerBytes)
  let rootAttempted = false
  let rootAcknowledged = false
  let rootIdentity
  let receipt
  let primary
  let failed = false
  const cleanupErrors = []

  t.diagnostic(JSON.stringify({ event: 'checkpoint-reader-fixture-planned', root }))
  try {
    rootAttempted = true
    fs.mkdirSync(root, { mode: 0o700 })
    rootAcknowledged = true
    const created = fs.lstatSync(root)
    assert.ok(created.isDirectory() && !created.isSymbolicLink())
    assert.equal(created.uid, process.getuid())
    assert.equal(created.mode & 0o777, 0o700)
    assert.equal(fs.realpathSync(root), root)
    rootIdentity = { path: root, dev: created.dev, ino: created.ino, uid: created.uid, mode: created.mode }
    fs.writeFileSync(ownerPath, ownerBytes, { flag: 'wx', mode: 0o600 })

    const expectedBytes = encodeSnapshotCheckpoint({ sequence: 0, stage, ownerSha256, metadata })
    assert.ok(expectedBytes.length > 65536 && expectedBytes.length <= 512 * 1024)
    const writer = createSnapshotProgress({ directory: root, rootIdentity, ownerSha256 })
    const written = writer.write(stage, metadata)
    assert.deepEqual(written, { path: checkpointPath, sequence: 0, bytes: expectedBytes.length, sha256: sha256(expectedBytes) })

    const rootAfter = fs.lstatSync(root)
    assert.deepEqual({ path: root, dev: rootAfter.dev, ino: rootAfter.ino, uid: rootAfter.uid, mode: rootAfter.mode }, rootIdentity)
    assert.equal(fs.realpathSync(root), root)
    assert.deepEqual(fs.readdirSync(root).sort(), ['owner.json', 'snapshot-progress-000.json'])
    for (const filePath of [ownerPath, checkpointPath]) {
      const stat = fs.lstatSync(filePath)
      assert.ok(stat.isFile() && !stat.isSymbolicLink())
      assert.equal(stat.uid, rootIdentity.uid)
      assert.equal(stat.mode & 0o777, 0o600)
      assert.equal(fs.realpathSync(filePath), filePath)
    }
    assert.deepEqual(fs.readFileSync(ownerPath), ownerBytes)
    assert.deepEqual(fs.readFileSync(checkpointPath), expectedBytes)
    const finalReceipt = captureRosterFixture(root)
    assert.ok(finalReceipt.totals.bytes < 1024 * 1024)
    receipt = finalReceipt

    // The checked receipt is complete before the collector's read fence is exercised.
    const selected = readSnapshotCheckpoint(checkpointPath)
    const checkpointStat = fs.lstatSync(checkpointPath, { bigint: true })
    assert.ok(selected.content.equals(expectedBytes))
    assert.equal(selected.bytes, written.bytes)
    assert.equal(selected.sha256, written.sha256)
    assert.deepEqual(selected.identity, statIdentity(checkpointStat))
    t.diagnostic(JSON.stringify({ event: 'checkpoint-reader-fixture-sealed', bytes: receipt.totals.bytes, checkpointBytes: selected.bytes }))
  } catch (error) {
    failed = true
    primary = error
  } finally {
    if (receipt) {
      try {
        assert.deepEqual(captureRosterFixture(root), receipt, 'The complete receipt matches before exact cleanup')
        const cleanup = removeRosterFixture(root, receipt)
        assert.equal(cleanup.removed, true)
        t.diagnostic(JSON.stringify({ event: 'checkpoint-reader-fixture-cleanup', removed: true, bytes: receipt.totals.bytes }))
      } catch (error) { cleanupErrors.push(error) }
    } else if (rootAttempted) {
      t.diagnostic(JSON.stringify({ event: 'checkpoint-reader-fixture-preserved', root, rootAcknowledged,
        rootIdentity: rootIdentity ?? null, completeReceipt: false }))
    }
  }
  if (failed && cleanupErrors.length) throw new AggregateError([primary, ...cleanupErrors], 'Checkpoint reader assertion and fixture cleanup failed', { cause: primary })
  if (failed) throw primary
  if (cleanupErrors.length === 1) throw cleanupErrors[0]
  if (cleanupErrors.length > 1) throw new AggregateError(cleanupErrors, 'Checkpoint reader fixture cleanup failed', { cause: cleanupErrors[0] })
})
