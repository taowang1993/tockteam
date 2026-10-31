import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import fs, { existsSync, fstatSync, lstatSync, mkdirSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'
import { createSnapshotProgress } from './saved-menu-snapshot-progress-writer.mjs'

test('owner inspection retains its read failure and later descriptor-close failure', t => {
  const root = join(fileURLToPath(new URL('.', import.meta.url)), `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  let receipt, readMock, closeMock, ownerFd, actuallyClosed = false
  const readError = new Error('Injected owner read failure')
  const closeError = new Error('Injected owner close failure after actual close')
  try {
    mkdirSync(root, { mode: 0o700 })
    const stat = lstatSync(root), rootIdentity = { dev: stat.dev, ino: stat.ino, uid: stat.uid }
    const ownerPath = join(root, 'owner.json'), ownerBytes = Buffer.from('{"purpose":"Private owner read fault fixture"}\n')
    writeFileSync(ownerPath, ownerBytes, { flag: 'wx', mode: 0o600 })
    const candidate = captureRosterFixture(root)
    assert.deepEqual(candidate.entries.map(row => row.path), ['', 'owner.json'])
    const ownedFile = candidate.entries[1]
    assert.equal(ownedFile.bytes, ownerBytes.length)
    const ownerSha256 = createHash('sha256').update(ownerBytes).digest('hex')
    assert.equal(ownedFile.sha256, ownerSha256)
    receipt = candidate
    const originalClose = fs.closeSync
    readMock = t.mock.method(fs, 'readSync', fd => {
      assert.equal(ownerFd, undefined)
      const opened = fstatSync(fd)
      assert.deepEqual({ dev: String(opened.dev), ino: String(opened.ino), uid: String(opened.uid), mode: opened.mode },
        { dev: ownedFile.dev, ino: ownedFile.ino, uid: ownedFile.uid, mode: ownedFile.mode })
      ownerFd = fd
      throw readError
    })
    closeMock = t.mock.method(fs, 'closeSync', fd => {
      originalClose(fd)
      if (fd === ownerFd) { ownerFd = undefined;actuallyClosed = true;throw closeError }
    })
    syncBuiltinESMExports()
    assert.throws(() => createSnapshotProgress({ directory: root, rootIdentity, ownerSha256 }), error => {
      assert.ok(error instanceof AggregateError)
      assert.deepEqual(error.errors, [readError, closeError])
      return true
    })
    assert.equal(actuallyClosed, true)
    t.diagnostic(JSON.stringify({ event: 'checkpoint-owner-errors-retained', errors: 2, descriptorActuallyClosed: true }))
  } finally {
    if (readMock) readMock.mock.restore()
    if (closeMock) closeMock.mock.restore()
    syncBuiltinESMExports()
    if (receipt && existsSync(root)) {
      assert.deepEqual(captureRosterFixture(root), receipt)
      assert.equal(removeRosterFixture(root, receipt).removed, true)
      assert.equal(existsSync(root), false)
      t.diagnostic(JSON.stringify({ event: 'checkpoint-owner-error-harness-cleanup', removed: true }))
    } else if (!receipt) console.error(`No complete harness receipt; preserved ${root}`)
  }
})
