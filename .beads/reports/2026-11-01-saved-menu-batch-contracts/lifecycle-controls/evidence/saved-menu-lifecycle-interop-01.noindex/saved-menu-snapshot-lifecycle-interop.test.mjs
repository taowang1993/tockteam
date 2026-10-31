import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const base = fileURLToPath(new URL('.', import.meta.url))
const frozen = JSON.parse(readFileSync(new URL('./frozen.json', import.meta.url)))
for (const row of frozen.files) {
  const bytes = readFileSync(new URL(`./${row.name}`, import.meta.url))
  assert.equal(bytes.length, row.bytes); assert.equal(sha(bytes), row.sha256)
}
const rosterPath = '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'
assert.equal(sha(readFileSync(rosterPath)), '0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0')
const { captureRosterFixture, removeRosterFixture } = await import(rosterPath)
const { runSnapshotLifecycle } = await import('./saved-menu-snapshot-lifecycle.mjs')
const { createSnapshotResourceBoundary } = await import('./saved-menu-snapshot-resources.mjs')
const { createSnapshotDeadlines, SNAPSHOT_DEADLINE_LIMITS } = await import('./saved-menu-snapshot-deadlines.mjs')
const { createSnapshotProgress } = await import('./saved-menu-snapshot-progress-writer.mjs')
const { encodeSnapshotCheckpoint } = await import('./saved-menu-snapshot-progress.mjs')

function ownedFixture(t, label) {
  const root = join(base, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  let initial, receipt
  try {
    mkdirSync(root, { mode: 0o700 })
    initial = lstatSync(root)
    receipt = captureRosterFixture(root)
  } catch (error) { t.diagnostic(`Preserved incomplete private harness setup: ${root}`); throw error }
  const rootIdentity = { dev: initial.dev, ino: initial.ino, uid: initial.uid }
  const expected = new Map(), identities = new Map()
  let removed = false
  const sealKnownWrite = (name, bytes) => {
    const stat = lstatSync(join(root, name), { bigint: true })
    assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (Number(stat.mode) & 0o777) === 0o600)
    identities.set(name, { dev: String(stat.dev), ino: String(stat.ino), uid: String(stat.uid), mode: Number(stat.mode), ctimeNs: String(stat.ctimeNs) })
    expected.set(name, bytes)
    const candidate = captureRosterFixture(root)
    assert.deepEqual(candidate.owner, receipt.owner)
    assert.deepEqual(candidate.entries.map(row => row.path).sort(), ['', ...expected.keys()].sort())
    assert.deepEqual({ dev: Number(candidate.entries[0].dev), ino: Number(candidate.entries[0].ino), uid: Number(candidate.entries[0].uid) }, rootIdentity)
    for (const [known, content] of expected) {
      const entry = candidate.entries.find(row => row.path === known), previous = receipt.entries.find(row => row.path === known)
      if (previous) assert.deepEqual(entry, previous, 'An earlier known file changed')
      assert.equal(entry.bytes, content.length); assert.equal(entry.sha256, sha(content))
      assert.deepEqual({ dev: entry.dev, ino: entry.ino, uid: entry.uid, mode: entry.mode, ctimeNs: entry.ctimeNs }, identities.get(known))
    }
    assert.ok(candidate.totals.bytes < 64 * 1024)
    // The harness authority is sealed after this known completed write, before any test fault.
    receipt = candidate
  }
  return {
    root, rootIdentity,
    put(name, bytes) { writeFileSync(join(root, name), bytes, { flag: 'wx', mode: 0o600 }); sealKnownWrite(name, bytes) },
    sealKnownWrite,
    remove() {
      assert.equal(removed, false)
      assert.deepEqual(captureRosterFixture(root), receipt)
      const result = removeRosterFixture(root, receipt)
      assert.equal(result.removed, true); assert.equal(existsSync(root), false)
      removed = true
      return true
    },
    teardown() {
      if (removed) assert.equal(existsSync(root), false, 'A removed harness root was replaced; preserve it')
      else this.remove()
      return { label, removed, knownFiles: expected.size }
    },
  }
}

function fixture(t) {
  const owners = []
  t.after(() => {
    const results = [], errors = []
    for (const owner of [...owners].reverse()) {
      try { results.push(owner.teardown()) }
      catch (error) { errors.push(error); t.diagnostic(`Preserved private harness root: ${owner.root}`) }
    }
    t.diagnostic(JSON.stringify({ event: 'lifecycle-interop-harness-cleanup', results, actualActorCustody: false }))
    if (errors.length) throw new AggregateError(errors, 'Private lifecycle harness cleanup failed')
  })
  const progress = ownedFixture(t, 'progress'); owners.push(progress)
  const data = ownedFixture(t, 'data'); owners.push(data)
  const ownerBytes = Buffer.from('{"purpose":"Private lifecycle composition control"}\n')
  progress.put('owner.json', ownerBytes)
  const ownerSha256 = sha(ownerBytes)
  const writer = createSnapshotProgress({ directory: progress.root, rootIdentity: progress.rootIdentity, ownerSha256 })
  let now = 0, resourceReads = 0, workCalls = 0, stopCalls = 0, removeCalls = 0
  const values = { availableMemory: 8 * 1024 ** 3, constrainedMemory: 0, freeMemory: 1024 ** 3, totalMemory: 32 * 1024 ** 3,
    rss: 64 * 1024 ** 2, heapTotal: 8 * 1024 ** 2, heapUsed: 4 * 1024 ** 2, external: 1024, arrayBuffers: 512, diskFreeBytes: 16 * 1024 ** 3 }
  const resources = createSnapshotResourceBoundary({ readResources() { resourceReads++; return { ...values } } })
  const deadlines = createSnapshotDeadlines({ now: () => now })
  const checkpoints = [], bytes = Buffer.from('known private lifecycle fixture\n')
  const ports = {
    admit() { deadlines.check('before-work'); resources.check('before-work'); return true },
    work() { workCalls++; data.put('known.txt', bytes); return 'private work complete' },
    stopActors() { stopCalls++; return true },
    removeFixture() { removeCalls++; return data.remove() },
    checkpoint(stage, metadata) {
      const sequence = checkpoints.length
      const planned = encodeSnapshotCheckpoint({ sequence, stage, ownerSha256, metadata })
      const saved = writer.write(stage, metadata)
      assert.equal(saved.sequence, sequence); assert.equal(saved.sha256, sha(planned))
      const name = `snapshot-progress-${String(sequence).padStart(3, '0')}.json`
      assert.equal(saved.path, join(progress.root, name))
      progress.sealKnownWrite(name, planned)
      checkpoints.push({ stage, saved, metadata })
      return true
    },
  }
  return { progress, data, ports, values, resources, deadlines, checkpoints, bytes,
    setNow: value => { now = value }, counters: () => ({ resourceReads, workCalls, stopCalls, removeCalls }) }
}

async function rejected(promise) {
  let error
  try { await promise } catch (failure) { error = failure }
  assert.ok(error)
  return error
}

test('real exclusive checkpoints acknowledge lifecycle success only after owned tiny fixture removal', async t => {
  const f = fixture(t), result = await runSnapshotLifecycle(f.ports)
  assert.equal(result.outcome.success, true)
  assert.equal(result.outcome.terminalEvidenceWritten, true)
  assert.equal(existsSync(f.data.root), false)
  assert.deepEqual(f.counters(), { resourceReads: 1, workCalls: 1, stopCalls: 1, removeCalls: 1 })
  assert.deepEqual(f.checkpoints.map(row => row.stage), ['begin-work', 'actors-stopped', 'fixture-removed', 'terminal-evidence'])
  for (const row of f.checkpoints) {
    const saved = JSON.parse(readFileSync(row.saved.path))
    assert.deepEqual(saved.metadata, row.metadata)
    assert.equal(saved.metadata.successClaim, false)
  }
})

test('a real resource guard refusal blocks the data write while durable cleanup evidence is retained', async t => {
  const f = fixture(t)
  f.values.freeMemory = 256 * 1024 ** 2
  const error = await rejected(runSnapshotLifecycle(f.ports))
  assert.equal(error.cause.code, 'SNAPSHOT_RESOURCE_REFUSED')
  assert.equal(error.outcome.workStarted, false)
  assert.equal(error.outcome.fixtureRemoved, true)
  assert.equal(error.outcome.terminalEvidenceWritten, true)
  assert.equal(f.resources.snapshots()[0].passed, false)
  assert.deepEqual(f.counters(), { resourceReads: 1, workCalls: 0, stopCalls: 1, removeCalls: 1 })
  assert.deepEqual(f.checkpoints.map(row => row.stage), ['actors-stopped', 'fixture-removed', 'terminal-evidence'])
})

test('a setup deadline refusal during work still permits fixture cleanup and real checkpoint writes', async t => {
  const f = fixture(t), original = f.ports.work
  f.ports.work = () => { original(); f.setNow(SNAPSHOT_DEADLINE_LIMITS.setupMilliseconds); f.deadlines.check('during-work') }
  const error = await rejected(runSnapshotLifecycle(f.ports))
  assert.equal(error.cause.code, 'SNAPSHOT_DEADLINE_EXCEEDED')
  assert.equal(error.outcome.workStarted, true)
  assert.equal(error.outcome.workCompleted, false)
  assert.equal(error.outcome.actorsStopped, true)
  assert.equal(error.outcome.fixtureRemoved, true)
  assert.equal(error.outcome.terminalEvidenceWritten, true)
  assert.equal(existsSync(f.data.root), false)
  assert.equal(f.checkpoints.at(-1).metadata.failureCount, 1)
})

test('an existing first checkpoint is preserved and the failed writer never retries while cleanup runs', async t => {
  const f = fixture(t), sentinel = Buffer.from('known pre-existing collision\n'), path = join(f.progress.root, 'snapshot-progress-000.json')
  f.progress.put('snapshot-progress-000.json', sentinel)
  const error = await rejected(runSnapshotLifecycle(f.ports))
  assert.equal(error.cause.code, 'EEXIST')
  assert.equal(error.outcome.workStarted, false)
  assert.equal(error.outcome.checkpointFailed, true)
  assert.equal(error.outcome.fixtureRemoved, true)
  assert.equal(error.outcome.terminalEvidenceWritten, false)
  assert.equal(f.checkpoints.length, 0)
  assert.deepEqual(readFileSync(path), sentinel)
  assert.equal(existsSync(join(f.progress.root, 'snapshot-progress-001.json')), false)
})

test('unconfirmed fake actor shutdown preserves the known data fixture until separate harness cleanup', async t => {
  const f = fixture(t), original = f.ports.work, workError = new Error('Injected work error'), actorError = new Error('Injected actor uncertainty')
  f.ports.work = () => { original(); throw workError }
  f.ports.stopActors = () => { throw actorError }
  const error = await rejected(runSnapshotLifecycle(f.ports))
  assert.ok(error instanceof AggregateError)
  assert.deepEqual(error.errors, [workError, actorError])
  assert.equal(error.outcome.actorsStopped, false)
  assert.equal(error.outcome.fixtureRemoved, false)
  assert.equal(existsSync(f.data.root), true)
  assert.deepEqual(readFileSync(join(f.data.root, 'known.txt')), f.bytes)
  assert.equal(f.counters().removeCalls, 0)
  assert.deepEqual(f.checkpoints.map(row => row.stage), ['begin-work', 'terminal-evidence'])
})

test('a real terminal checkpoint collision withholds success after both cleanup steps complete', async t => {
  const f = fixture(t), sentinel = Buffer.from('known terminal collision\n')
  f.progress.put('snapshot-progress-003.json', sentinel)
  const error = await rejected(runSnapshotLifecycle(f.ports))
  assert.equal(error.cause.code, 'EEXIST')
  assert.equal(error.outcome.workCompleted, true)
  assert.equal(error.outcome.actorsStopped, true)
  assert.equal(error.outcome.fixtureRemoved, true)
  assert.equal(error.outcome.terminalEvidenceWritten, false)
  assert.equal(error.outcome.success, false)
  assert.equal(f.checkpoints.length, 3)
  assert.equal(existsSync(f.data.root), false)
  assert.deepEqual(readFileSync(join(f.progress.root, 'snapshot-progress-003.json')), sentinel)
})
