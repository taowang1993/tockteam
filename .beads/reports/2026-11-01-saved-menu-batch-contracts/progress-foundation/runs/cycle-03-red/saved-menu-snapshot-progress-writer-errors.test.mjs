import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import fs, { existsSync, fstatSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'
import { encodeSnapshotCheckpoint } from './saved-menu-snapshot-progress.mjs'
import { createSnapshotProgress } from './saved-menu-snapshot-progress-writer.mjs'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const base = fileURLToPath(new URL('.', import.meta.url))

test('a checkpoint retains the operation error and a later descriptor-close error', t => {
  const root = join(base, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  let harnessReceipt, syncMock, closeMock, writerFd
  const operationError = new Error('Injected checkpoint operation failure')
  const closeError = new Error('Injected checkpoint close failure after actual close')
  try {
    mkdirSync(root, { mode: 0o700 })
    const stat = lstatSync(root), rootIdentity = { dev: stat.dev, ino: stat.ino, uid: stat.uid }
    const ownerBytes = Buffer.from('{"purpose":"Private checkpoint error retention fixture"}\n')
    writeFileSync(join(root, 'owner.json'), ownerBytes, { flag: 'wx', mode: 0o600 })
    const initial = captureRosterFixture(root)
    assert.deepEqual(initial.entries.map(row => row.path), ['', 'owner.json'])
    assert.ok(readFileSync(join(root, 'owner.json')).equals(ownerBytes))
    harnessReceipt = initial
    const ownerSha256 = sha(ownerBytes), writer = createSnapshotProgress({ directory: root, rootIdentity, ownerSha256 })
    const stage = 'cleanup', metadata = { phase: 'cleanup', complete: false }
    const checkpointBytes = encodeSnapshotCheckpoint({ sequence: 0, stage, ownerSha256, metadata })
    const originalSync = fs.fsyncSync, originalClose = fs.closeSync
    syncMock = t.mock.method(fs, 'fsyncSync', fd => {
      assert.equal(writerFd, undefined)
      writerFd = fd
      originalSync(fd)
      const opened = fstatSync(fd), candidate = captureRosterFixture(root)
      assert.deepEqual(candidate.entries.map(row => row.path), ['', 'owner.json', 'snapshot-progress-000.json'])
      assert.deepEqual(candidate.owner, initial.owner)
      assert.deepEqual(candidate.entries[0], { ...initial.entries[0], ctimeNs: candidate.entries[0].ctimeNs })
      assert.deepEqual(candidate.entries[1], initial.entries[1])
      const saved = candidate.entries[2]
      assert.deepEqual({ dev: saved.dev, ino: saved.ino, uid: saved.uid, mode: saved.mode },
        { dev: String(opened.dev), ino: String(opened.ino), uid: String(opened.uid), mode: opened.mode })
      assert.equal(saved.sha256, sha(checkpointBytes))
      assert.equal(saved.bytes, checkpointBytes.length)
      assert.ok(readFileSync(join(root, saved.path)).equals(checkpointBytes))
      assert.ok(candidate.totals.bytes < 1024 * 1024)
      // The known write is sealed while its actual descriptor is open, before either injected fault.
      harnessReceipt = candidate
      throw operationError
    })
    closeMock = t.mock.method(fs, 'closeSync', fd => {
      originalClose(fd)
      if (fd === writerFd) { writerFd = undefined;throw closeError }
    })
    syncBuiltinESMExports()
    let observed
    assert.throws(() => writer.write(stage, metadata), error => {
      observed = error
      assert.ok(error instanceof AggregateError)
      assert.deepEqual(error.errors, [operationError, closeError])
      return true
    })
    assert.throws(() => writer.write('terminal', { phase: 'terminal' }), error => {
      assert.equal(error.message, 'Checkpoint writer is failed')
      assert.equal(error.cause, observed)
      return true
    })
    assert.equal(existsSync(join(root, 'snapshot-progress-001.json')), false)
    t.diagnostic(JSON.stringify({ event: 'checkpoint-errors-retained', errors: 2, descriptorActuallyClosed: writerFd === undefined }))
  } finally {
    if (syncMock) syncMock.mock.restore()
    if (closeMock) closeMock.mock.restore()
    syncBuiltinESMExports()
    if (harnessReceipt && existsSync(root)) {
      assert.deepEqual(captureRosterFixture(root), harnessReceipt)
      assert.equal(removeRosterFixture(root, harnessReceipt).removed, true)
      assert.equal(existsSync(root), false)
      t.diagnostic(JSON.stringify({ event: 'checkpoint-error-harness-cleanup', removed: true }))
    } else if (!harnessReceipt) console.error(`No complete harness receipt; preserved ${root}`)
  }
})
