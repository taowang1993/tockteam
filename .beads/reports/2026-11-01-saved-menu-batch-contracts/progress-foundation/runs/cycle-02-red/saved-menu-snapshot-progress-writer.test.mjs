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

test('an interrupted checkpoint permanently refuses later writes and preserves both records and failure', t => {
  const root = join(base, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  let harnessReceipt, patched
  const expected = new Map(), identities = new Map()
  const sealKnownWrites = (rootIdentity, ownerReceipt) => {
    const candidate = captureRosterFixture(root)
    assert.deepEqual(candidate.entries.map(row => row.path).sort(), ['', ...expected.keys()].sort())
    assert.deepEqual({ dev: Number(candidate.entries[0].dev), ino: Number(candidate.entries[0].ino), uid: Number(candidate.entries[0].uid) }, rootIdentity)
    assert.equal(candidate.entries[0].mode & 0o777, 0o700)
    assert.deepEqual(candidate.entries.find(row => row.path === 'owner.json'), ownerReceipt)
    for (const [name, bytes] of expected) {
      const entry = candidate.entries.find(row => row.path === name)
      const previous = harnessReceipt?.entries.find(row => row.path === name)
      if (previous) assert.deepEqual(entry, previous, 'Earlier known files may not change during a later write')
      assert.equal(entry.sha256, sha(bytes));assert.equal(entry.bytes, bytes.length)
      assert.ok(readFileSync(join(root, name)).equals(bytes))
      if (name !== 'owner.json') {
        const identity = identities.get(name)
        assert.deepEqual({ dev: entry.dev, ino: entry.ino, uid: entry.uid, mode: entry.mode }, identity)
      }
    }
    assert.ok(candidate.totals.bytes < 1024 * 1024)
    return candidate
  }
  try {
    mkdirSync(root, { mode: 0o700 })
    const stat = lstatSync(root), rootIdentity = { dev: stat.dev, ino: stat.ino, uid: stat.uid }
    const ownerBytes = Buffer.from('{"purpose":"Private checkpoint interruption fixture"}\n')
    writeFileSync(join(root, 'owner.json'), ownerBytes, { flag: 'wx', mode: 0o600 })
    expected.set('owner.json', ownerBytes)
    const initial = captureRosterFixture(root), ownerReceipt = initial.entries.find(row => row.path === 'owner.json')
    harnessReceipt = sealKnownWrites(rootIdentity, ownerReceipt)
    const ownerSha256 = sha(ownerBytes), writer = createSnapshotProgress({ directory: root, rootIdentity, ownerSha256 })
    const attempts = [
      { sequence: 0, stage: 'source-creation', metadata: { phase: 'setup', createdSources: 0 } },
      { sequence: 1, stage: 'terminal', metadata: { phase: 'terminal', complete: false } },
    ].map(row => ({ ...row, bytes: encodeSnapshotCheckpoint({ ...row, ownerSha256 }) }))
    const originalSync = fs.fsyncSync
    let syncCalls = 0
    patched = t.mock.method(fs, 'fsyncSync', fd => {
      const row = attempts[syncCalls++]
      assert.ok(row, 'No unplanned file operation may be adopted')
      originalSync(fd)
      const name = `snapshot-progress-${String(row.sequence).padStart(3, '0')}.json`, opened = fstatSync(fd)
      assert.ok(opened.isFile() && opened.uid === process.getuid() && (opened.mode & 0o777) === 0o600)
      expected.set(name, row.bytes)
      identities.set(name, { dev: String(opened.dev), ino: String(opened.ino), uid: String(opened.uid), mode: opened.mode })
      // The exact creator-written bytes and descriptor identity are recorded before fault injection.
      harnessReceipt = sealKnownWrites(rootIdentity, ownerReceipt)
      throw Error('Injected checkpoint fsync failure')
    })
    syncBuiltinESMExports()
    assert.throws(() => writer.write(attempts[0].stage, attempts[0].metadata), /Injected checkpoint fsync failure/u)
    assert.throws(() => writer.write(attempts[1].stage, attempts[1].metadata), /Checkpoint writer is failed/u)
    assert.equal(syncCalls, 1)
    assert.equal(existsSync(join(root, 'snapshot-progress-001.json')), false)
    t.diagnostic(JSON.stringify({ event: 'snapshot-progress-interruption', syncCalls, laterWriteRefused: true, actorCustodyEstablished: false }))
  } finally {
    if (patched) { patched.mock.restore();syncBuiltinESMExports() }
    if (harnessReceipt && existsSync(root)) {
      assert.deepEqual(captureRosterFixture(root), harnessReceipt)
      assert.equal(removeRosterFixture(root, harnessReceipt).removed, true)
      assert.equal(existsSync(root), false)
      t.diagnostic(JSON.stringify({ event: 'snapshot-progress-harness-cleanup', removed: true, knownFiles: expected.size }))
    } else if (!harnessReceipt) console.error(`No complete harness receipt; preserved ${root}`)
  }
})
