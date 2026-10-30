import assert from 'node:assert/strict'
import fs, { existsSync, fstatSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-recovery-actor-failure-')), temporaryRoot = join(root, 'temporary'), registryRoot = join(root, 'registry')
  mkdirSync(temporaryRoot, { mode: 0o700 }); t.after(() => rmSync(root, { recursive: true, force: true }))
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid })
  const lease = store.create({ digest: '4'.repeat(64), command: 'run', title: 'Actor Failure Fixture' })
  const build = lease.beginTool('build'); build.notStarted()
  const claim = store.claimRecovery(store.inspectRecovery(lease.id))
  return { root, registryRoot, lease, store, claim, actorDirectory: join(registryRoot, `recovery-actor-${lease.id}`), claimPath: join(registryRoot, `recovery-claim-${lease.id}.json`) }
}

test('retired claims and actors refuse before allocating another coordination directory', t => {
  const f = fixture(t), actor = f.claim.beginActor()
  actor.notStarted(); f.claim.cancel()
  const original = fs.mkdirSync; let allocations = 0
  const mocked = t.mock.method(fs, 'mkdirSync', (...args: Parameters<typeof fs.mkdirSync>) => {
    if (String(args[0]).includes('/recovery-lock-')) allocations++
    return Reflect.apply(original, fs, args)
  })
  syncBuiltinESMExports()
  try {
    for (const action of [() => f.claim.beginActor(), () => actor.spawned(23456), () => actor.stopped(), () => actor.notStarted()]) assert.throws(action)
    assert.equal(allocations, 0)
  } finally { mocked.mock.restore(); syncBuiltinESMExports() }
})

test('a changed claim during cancellation stops before removing the remaining actor evidence', t => {
  const f = fixture(t), actor = f.claim.beginActor()
  actor.spawned(23456); actor.stopped()
  const canonicalActorDirectory = realpathSync(f.actorDirectory)
  const original = fs.unlinkSync, changed = Buffer.from(`${readFileSync(f.claimPath).toString('utf8').trim()} `)
  let interrupted = false
  const mocked = t.mock.method(fs, 'unlinkSync', (path: fs.PathLike) => {
    original(path)
    if (!interrupted && String(path).startsWith(`${canonicalActorDirectory}/`)) { interrupted = true; writeFileSync(f.claimPath, changed) }
  })
  syncBuiltinESMExports()
  try { assert.throws(() => f.claim.cancel()) } finally { mocked.mock.restore(); syncBuiltinESMExports() }
  assert.equal(interrupted, true)
  assert.deepEqual(readFileSync(f.claimPath), changed)
  assert.equal(existsSync(f.actorDirectory), true)
  assert.equal(readdirSync(f.actorDirectory).length, 2)
})

function failOwnedSync(t: TestContext, target: string, kind: 'file' | 'parent', action: () => void) {
  const original = fs.fsyncSync, parent = lstatSync(dirname(target), { bigint: true }); let hit = false
  const mocked = t.mock.method(fs, 'fsyncSync', (fd: number) => {
    const opened = fstatSync(fd, { bigint: true })
    const expected = kind === 'file' ? opened.isFile() && existsSync(target) ? lstatSync(target, { bigint: true }) : undefined : parent
    if (!hit && expected && opened.dev === expected.dev && opened.ino === expected.ino) { hit = true; throw Object.assign(Error('Private actor sync failure'), { code: 'EIO' }) }
    return original(fd)
  })
  syncBuiltinESMExports()
  try { assert.throws(action); assert.equal(hit, true) } finally { mocked.mock.restore(); syncBuiltinESMExports() }
}

test('unacknowledged actor event file or directory sync never grants or adopts its next phase', t => {
  for (const event of ['intent', 'started', 'stopped', 'not-started'] as const) for (const kind of ['file', 'parent'] as const) {
    const f = fixture(t), actor = event === 'intent' ? undefined : f.claim.beginActor()
    if (event === 'stopped') actor!.spawned(23456)
    const target = join(f.actorDirectory, `${event}.json`)
    failOwnedSync(t, target, kind, () => {
      if (event === 'intent') f.claim.beginActor()
      else if (event === 'started') actor!.spawned(23456)
      else if (event === 'stopped') actor!.stopped()
      else actor!.notStarted()
    })
    const bytes = readFileSync(target)
    assert.throws(() => f.claim.assertCurrent()); assert.throws(() => f.claim.cancel()); assert.throws(() => f.claim.beginActor())
    if (actor) { assert.throws(() => actor.notStarted()); assert.throws(() => actor.stopped()) }
    assert.deepEqual(readFileSync(target), bytes)
  }
})

function interruptSecondRemoval(t: TestContext, f: ReturnType<typeof fixture>) {
  const directory = realpathSync(f.actorDirectory), original = fs.unlinkSync; let count = 0
  const mocked = t.mock.method(fs, 'unlinkSync', (path: fs.PathLike) => {
    if (String(path).startsWith(`${directory}/`) && ++count === 2) throw Object.assign(Error('Private actor unlink failure'), { code: 'EIO' })
    return original(path)
  })
  syncBuiltinESMExports()
  try { assert.throws(() => f.claim.cancel()); assert.equal(count, 2) } finally { mocked.mock.restore(); syncBuiltinESMExports() }
}

test('an interrupted cancellation resumes only its remaining exact actor metadata', t => {
  const f = fixture(t), actor = f.claim.beginActor()
  actor.spawned(23456); actor.stopped()
  interruptSecondRemoval(t, f)
  assert.equal(readdirSync(f.actorDirectory).length, 2)
  assert.equal(existsSync(f.claimPath), true)
  assert.throws(() => f.claim.beginActor()); assert.throws(() => actor.stopped())
  f.claim.cancel(); f.claim.cancel()
  assert.equal(existsSync(f.actorDirectory), false); assert.equal(existsSync(f.claimPath), false)
  assert.equal(existsSync(f.lease.workspace), true)
})

test('a removed event filename recreated before retry is preserved without borrowing its old identity', t => {
  const f = fixture(t), actor = f.claim.beginActor()
  actor.spawned(23456); actor.stopped()
  const intent = join(f.actorDirectory, 'intent.json'), bytes = readFileSync(intent)
  interruptSecondRemoval(t, f)
  assert.equal(existsSync(intent), false)
  writeFileSync(intent, bytes, { mode: 0o600 })
  const before = readdirSync(f.actorDirectory).sort()
  assert.throws(() => f.claim.cancel())
  assert.deepEqual(readFileSync(intent), bytes); assert.deepEqual(readdirSync(f.actorDirectory).sort(), before)
  assert.equal(existsSync(f.claimPath), true)
})

test('an orphan actor directory fences writers and new claims even without a sidecar', t => {
  const f = fixture(t)
  f.claim.cancel()
  mkdirSync(f.actorDirectory, { mode: 0o700 }); const canary = join(f.actorDirectory, 'unknown')
  writeFileSync(canary, 'partial actor namespace', { mode: 0o600 })
  assert.throws(() => f.lease.assertCurrent()); assert.throws(() => f.lease.beginTool('install'))
  assert.throws(() => f.store.claimRecovery(f.store.inspectRecovery(f.lease.id)))
  assert.equal(readFileSync(canary, 'utf8'), 'partial actor namespace')
})

test('returned claim and actor handles expose a fixed ownership message when metadata disappears', t => {
  const f = fixture(t), actor = f.claim.beginActor()
  rmSync(f.actorDirectory, { recursive: true })
  for (const action of [() => f.claim.assertCurrent(), () => f.claim.beginActor(), () => actor.spawned(23456), () => actor.stopped(), () => actor.notStarted(), () => f.claim.cancel()]) {
    assert.throws(action, error => {
      assert.equal((error as Error).message, 'Build workspace ownership changed or is unavailable')
      assert.ok((error as Error).cause instanceof Error, 'Host diagnostics retain the detailed cause separately')
      return true
    })
  }
})
