import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { installFixtureMutationWitness } from './saved-menu-fixture-mutation-witness.mjs'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const workBase = fileURLToPath(new URL('.', import.meta.url))
const rootMode = 0o700
const fileModes = { note: 0o600, script: 0o700 }

function assertSnapshot(snapshot, expected) {
  assert.ok(Object.isFrozen(snapshot))
  for (const [key, value] of Object.entries(expected)) assert.equal(snapshot[key], value, `${key} matches`)
  assert.equal(snapshot.failed, false)
  assert.equal(snapshot.pendingOperations, 0)
  assert.equal(snapshot.openDescriptors, 0)
  assert.equal(snapshot.openFileHandles, 0)
  assert.match(snapshot.eventSha256, /^[a-f0-9]{64}$/u)
}

test('fixture mutation witness records a small source replacement lifecycle', async t => {
  const root = join(workBase, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  const source = join(root, 'source-000')
  const notePath = join(source, 'note.txt')
  const scriptPath = join(source, 'inert.js')
  const v1Note = 'fixture version one\n'
  const v1Script = Buffer.from('// inert source version one\n')
  const v2Note = 'fixture version two\n'
  const v2Script = Buffer.from('// inert source version two\n')
  const originalFs = {
    mkdirSync: fs.mkdirSync,
    writeFileSync: fs.writeFileSync,
    openSync: fs.openSync,
    closeSync: fs.closeSync,
  }
  let rootAttempted = false
  let rootAcknowledged = false
  let rootIdentity
  let witness
  let io
  let sourceReceipt
  let finalReceipt
  let sealed
  let restoreConfirmed = false
  let drainConfirmed = false
  let primary
  let failed = false
  const cleanupErrors = []
  let currentChecks = 0
  const ensureCurrent = () => { currentChecks++; return undefined }

  t.diagnostic(JSON.stringify({ event: 'mutation-witness-fixture-planned', root }))
  try {
    rootAttempted = true
    fs.mkdirSync(root, { mode: rootMode })
    rootAcknowledged = true
    const stat = fs.lstatSync(root)
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
    assert.equal(stat.uid, process.getuid())
    assert.equal(stat.mode & 0o777, rootMode)
    assert.equal(fs.realpathSync(root), root)
    rootIdentity = { path: root, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
    t.diagnostic(JSON.stringify({ event: 'mutation-witness-fixture-created', identity: rootIdentity }))

    witness = installFixtureMutationWitness({ root, rootIdentity, ensureCurrent })
    io = witness.fixtureIO

    io.mkdirSync(source, { mode: 0o700 })
    io.writeFileSync(notePath, v1Note, { flag: 'wx', mode: fileModes.note })
    fs.writeFileSync(scriptPath, v1Script, { flag: 'wx', mode: fileModes.script })
    const v1Snapshot = witness.snapshot()
    sourceReceipt = io.captureRosterFixture(source)
    const removal = io.removeRosterFixture(source, sourceReceipt)
    const afterRemovalSnapshot = witness.snapshot()

    io.mkdirSync(source, { mode: 0o700 })
    io.writeFileSync(notePath, v2Note, { flag: 'wx', mode: fileModes.note })
    fs.writeFileSync(scriptPath, v2Script, { flag: 'wx', mode: fileModes.script })
    const v2Snapshot = witness.snapshot()

    const rootAfter = fs.lstatSync(root)
    assert.deepEqual({ path: root, dev: rootAfter.dev, ino: rootAfter.ino, uid: rootAfter.uid, mode: rootAfter.mode }, rootIdentity)
    assert.equal(fs.realpathSync(root), root)
    assert.deepEqual(fs.readdirSync(root), ['source-000'])
    const sourceStat = fs.lstatSync(source)
    assert.ok(sourceStat.isDirectory() && !sourceStat.isSymbolicLink())
    assert.equal(sourceStat.uid, rootIdentity.uid)
    assert.equal(sourceStat.mode & 0o777, rootMode)
    assert.equal(fs.realpathSync(source), source)
    assert.deepEqual(fs.readdirSync(source).sort(), ['inert.js', 'note.txt'])
    for (const [filePath, mode, content] of [
      [notePath, fileModes.note, Buffer.from(v2Note)],
      [scriptPath, fileModes.script, v2Script],
    ]) {
      const file = fs.lstatSync(filePath)
      assert.ok(file.isFile() && !file.isSymbolicLink())
      assert.equal(file.uid, rootIdentity.uid)
      assert.equal(file.mode & 0o777, mode)
      assert.equal(fs.realpathSync(filePath), filePath)
      assert.deepEqual(fs.readFileSync(filePath), content)
    }
    const completeReceipt = io.captureRosterFixture(root)
    assert.ok(completeReceipt.totals.bytes < 1024 * 1024)
    finalReceipt = completeReceipt

    // Preserve the completed receipt before making the intended stub RED assertion.
    sealed = await witness.sealAndRestore(finalReceipt)
    restoreConfirmed = sealed?.witness?.restored === true && sealed?.witness?.installed === false

    assert.equal(v1Snapshot.liveFiles, 2, 'The v1 snapshot records both source files')
    assertSnapshot(v1Snapshot, {
      trackedEntries: 4, liveFiles: 2, liveDirectories: 2,
      createdFiles: 2, createdDirectories: 1, removedFiles: 0, removedDirectories: 0,
    })
    assertSnapshot(afterRemovalSnapshot, {
      trackedEntries: 1, liveFiles: 0, liveDirectories: 1,
      removedFiles: 2, removedDirectories: 1,
    })
    assertSnapshot(v2Snapshot, {
      trackedEntries: 4, liveFiles: 2, liveDirectories: 2,
      createdFiles: 4, createdDirectories: 2, removedFiles: 2, removedDirectories: 1,
    })
    assert.ok(v1Snapshot.mutationEvents > 0)
    assert.ok(afterRemovalSnapshot.mutationEvents > v1Snapshot.mutationEvents)
    assert.ok(v2Snapshot.mutationEvents > afterRemovalSnapshot.mutationEvents)
    assert.notEqual(v1Snapshot.eventSha256, afterRemovalSnapshot.eventSha256)
    assert.notEqual(afterRemovalSnapshot.eventSha256, v2Snapshot.eventSha256)
    assert.ok(Object.isFrozen(sealed) && Object.isFrozen(sealed.witness))
    assert.strictEqual(sealed.fixtureSnapshot, finalReceipt)
    assert.equal(sealed.witness.restored, true)
    assert.equal(sealed.witness.installed, false)
    assert.equal(sealed.witness.failed, false)
    assert.deepEqual(removal, { removed: true, verifiedIdentity: true, verifiedContents: true,
      inventorySha256: sourceReceipt.sha256, files: sourceReceipt.totals.files,
      directories: sourceReceipt.totals.directories, bytes: sourceReceipt.totals.bytes, symlinks: sourceReceipt.totals.symlinks })
    assert.equal(sourceReceipt.root, source)
    assert.deepEqual(sourceReceipt.totals, { files: 2, directories: 1,
      bytes: Buffer.byteLength(v1Note) + v1Script.length, symlinks: 0 })
    for (const [name, bytes, mode] of [['note.txt', Buffer.from(v1Note), fileModes.note], ['inert.js', v1Script, fileModes.script]]) {
      const entry = sourceReceipt.entries.find(row => row.path === name)
      assert.equal(entry?.kind, 'file')
      assert.equal(entry.uid, String(rootIdentity.uid))
      assert.equal(entry.mode & 0o777, mode)
      assert.equal(entry.bytes, bytes.length)
      assert.equal(entry.sha256, createHash('sha256').update(bytes).digest('hex'))
    }
    assert.ok(currentChecks > 0)
    assert.strictEqual(fs.mkdirSync, originalFs.mkdirSync)
    assert.strictEqual(fs.writeFileSync, originalFs.writeFileSync)
    assert.strictEqual(fs.openSync, originalFs.openSync)
    assert.strictEqual(fs.closeSync, originalFs.closeSync)
    assert.equal(witness.restore(), true)

    const quietBefore = witness.snapshot()
    assert.deepEqual(fs.readFileSync(notePath), Buffer.from(v2Note))
    assert.deepEqual(fs.readFileSync(scriptPath), v2Script)
    assert.deepEqual(captureRosterFixture(root), finalReceipt)
    const quietAfter = witness.snapshot()
    assert.equal(quietAfter.mutationEvents, quietBefore.mutationEvents)
    assert.equal(quietAfter.eventSha256, quietBefore.eventSha256)
    t.diagnostic(JSON.stringify({ event: 'mutation-witness-source-lifecycle', v1Files: 2, removedFiles: 2,
      v2Files: 2, currentChecks, fixtureBytes: finalReceipt.totals.bytes }))
  } catch (error) {
    failed = true
    primary = error
  } finally {
    if (witness) {
      try { await witness.drain(); drainConfirmed = true } catch (error) { cleanupErrors.push(error) }
      restoreConfirmed = false
      try {
        if (witness.restore() !== true) cleanupErrors.push(new Error('Mutation witness did not confirm restoration'))
        else {
          for (const [name, original] of Object.entries(originalFs)) assert.strictEqual(fs[name], original)
          restoreConfirmed = true
        }
      } catch (error) { cleanupErrors.push(error) }
    }
    if (finalReceipt && restoreConfirmed && drainConfirmed) {
      try {
        const finalState = witness.snapshot()
        if (finalState.installed !== false || finalState.restored !== true || finalState.failed !== false ||
            finalState.pendingOperations !== 0 || finalState.openDescriptors !== 0 || finalState.openFileHandles !== 0) {
          throw new Error('Witness was not drained and restored; preserving fixture')
        }
        assert.deepEqual(captureRosterFixture(root), finalReceipt, 'The complete receipt remains exact before cleanup')
        const cleanup = removeRosterFixture(root, finalReceipt)
        assert.equal(cleanup.removed, true)
        t.diagnostic(JSON.stringify({ event: 'mutation-witness-fixture-cleanup', removed: true, bytes: finalReceipt.totals.bytes }))
      } catch (error) { cleanupErrors.push(error) }
    } else if (rootAttempted) {
      t.diagnostic(JSON.stringify({ event: 'mutation-witness-fixture-preserved', root, rootAcknowledged,
        rootIdentity: rootIdentity ?? null, completeReceipt: Boolean(finalReceipt), restoreConfirmed, drainConfirmed }))
    }
  }
  if (failed && cleanupErrors.length) throw new AggregateError([primary, ...cleanupErrors], 'Mutation witness and fixture cleanup failed', { cause: primary })
  if (failed) throw primary
  if (cleanupErrors.length === 1) throw cleanupErrors[0]
  if (cleanupErrors.length > 1) throw new AggregateError(cleanupErrors, 'Mutation witness fixture cleanup failed', { cause: cleanupErrors[0] })
})
