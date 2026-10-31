import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'
import { encodeSnapshotCheckpoint } from './saved-menu-snapshot-progress.mjs'
import { createSnapshotProgress } from './saved-menu-snapshot-progress-writer.mjs'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const base = fileURLToPath(new URL('.', import.meta.url))

function withFixture(t, run) {
  const root = join(base, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  let receipt
  try {
    mkdirSync(root, { mode: 0o700 })
    const stat = lstatSync(root), rootIdentity = { dev: stat.dev, ino: stat.ino, uid: stat.uid }
    const ownerBytes = Buffer.from('{"purpose":"Private checkpoint boundary fixture"}\n')
    writeFileSync(join(root, 'owner.json'), ownerBytes, { flag: 'wx', mode: 0o600 })
    const known = new Map([['owner.json', ownerBytes]])
    const seal = (changed = []) => {
      const candidate = captureRosterFixture(root)
      assert.deepEqual(candidate.entries.map(row => row.path).sort(), ['', ...known.keys()].sort())
      assert.deepEqual({ dev: Number(candidate.entries[0].dev), ino: Number(candidate.entries[0].ino), uid: Number(candidate.entries[0].uid) }, rootIdentity)
      for (const [name, bytes] of known) {
        const entry = candidate.entries.find(row => row.path === name)
        const prior = receipt?.entries.find(row => row.path === name)
        if (prior && !changed.includes(name)) assert.deepEqual(entry, prior)
        if (prior && changed.includes(name)) {
          for (const key of ['dev', 'ino', 'uid', 'mode', 'kind']) assert.equal(entry[key], prior[key])
        }
        assert.equal(entry.kind, 'file');assert.equal(entry.mode & 0o777, 0o600)
        assert.equal(entry.uid, String(process.getuid()))
        assert.equal(entry.bytes, bytes.length);assert.equal(entry.sha256, sha(bytes))
        assert.ok(readFileSync(join(root, name)).equals(bytes))
      }
      assert.ok(candidate.totals.bytes < 1024 * 1024)
      receipt = candidate
      return candidate
    }
    seal()
    run({ root, rootIdentity, ownerSha256: sha(ownerBytes), ownerBytes, known, seal })
  } finally {
    if (receipt && existsSync(root)) {
      assert.deepEqual(captureRosterFixture(root), receipt, 'Unexplained changes never authorize cleanup')
      assert.equal(removeRosterFixture(root, receipt).removed, true)
      assert.equal(existsSync(root), false)
      t.diagnostic(JSON.stringify({ event: 'checkpoint-boundary-harness-cleanup', removed: true, files: receipt.totals.files }))
    } else if (!receipt) console.error(`No complete harness receipt; preserved ${root}`)
  }
}

test('exclusive checkpoint writes preserve exact bytes through the 128-record bound', t => withFixture(t, fixture => {
  const { root, rootIdentity, ownerSha256, known, seal } = fixture
  const writer = createSnapshotProgress({ directory: root, rootIdentity, ownerSha256 })
  assert.ok(Object.isFrozen(writer))
  assert.throws(() => writer.write('setup', { payload: Buffer.from([1]) }), TypeError)
  seal()
  for (let sequence = 0; sequence < 128; sequence++) {
    const stage = 'progress', metadata = { phase: 'setup', completed: sequence, complete: false }
    const expected = encodeSnapshotCheckpoint({ sequence, stage, ownerSha256, metadata })
    const name = `snapshot-progress-${String(sequence).padStart(3, '0')}.json`
    const saved = writer.write(stage, metadata)
    assert.deepEqual(saved, { path: join(root, name), sequence, bytes: expected.length, sha256: sha(expected) })
    assert.ok(Object.isFrozen(saved))
    assert.ok(readFileSync(saved.path).equals(expected))
    const stat = lstatSync(saved.path)
    assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o600)
    known.set(name, expected)
  }
  // All explicit completed writes are verified and sealed before testing exhaustion.
  const before = seal()
  assert.equal(before.totals.files, 129)
  assert.throws(() => writer.write('terminal', { complete: true }), /sequence exceeds its bound/u)
  assert.deepEqual(captureRosterFixture(root), before)
  assert.equal(existsSync(join(root, 'snapshot-progress-128.json')), false)
}))

test('an existing checkpoint is preserved and makes the writer permanently fail', t => withFixture(t, fixture => {
  const { root, rootIdentity, ownerSha256, known, seal } = fixture
  const marker = Buffer.from('Existing owned evidence must remain unchanged')
  writeFileSync(join(root, 'snapshot-progress-000.json'), marker, { flag: 'wx', mode: 0o600 })
  known.set('snapshot-progress-000.json', marker)
  const before = seal(), writer = createSnapshotProgress({ directory: root, rootIdentity, ownerSha256 })
  let original
  assert.throws(() => writer.write('setup', { phase: 'setup' }), error => { original = error;return error.code === 'EEXIST' })
  assert.throws(() => writer.write('terminal', { phase: 'terminal' }), error => {
    assert.equal(error.message, 'Checkpoint writer is failed');assert.equal(error.cause, original);return true
  })
  assert.deepEqual(captureRosterFixture(root), before)
  assert.ok(readFileSync(join(root, 'snapshot-progress-000.json')).equals(marker))
}))

test('changed owner evidence refuses new checkpoints and retains the refusal', t => withFixture(t, fixture => {
  const { root, rootIdentity, ownerSha256, known, seal } = fixture
  const writer = createSnapshotProgress({ directory: root, rootIdentity, ownerSha256 })
  const replacement = Buffer.from('{"purpose":"Known replacement owned only by this test"}\n')
  writeFileSync(join(root, 'owner.json'), replacement, { flag: 'w', mode: 0o600 })
  known.set('owner.json', replacement)
  const before = seal(['owner.json'])
  assert.throws(() => writer.write('setup', { phase: 'setup' }))
  assert.throws(() => writer.write('terminal', { phase: 'terminal' }), /Checkpoint writer is failed/u)
  assert.deepEqual(captureRosterFixture(root), before)
  assert.equal(existsSync(join(root, 'snapshot-progress-000.json')), false)
}))
