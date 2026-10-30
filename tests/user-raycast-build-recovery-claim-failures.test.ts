import assert from 'node:assert/strict'
import fs, { existsSync, fstatSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-recovery-claim-failure-')), temporaryRoot = join(root, 'temporary'), registryRoot = join(root, 'registry')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const options = { registryRoot, temporaryRoot, ownerPid: process.pid }, store = createUserRaycastBuildWorkspaceStore(options)
  const lease = store.create({ digest: '6'.repeat(64), command: 'run', title: 'Claim Failure Fixture' }), writer = lease.beginTool('build')
  writer.notStarted()
  const snapshot = () => store.inspectRecovery(lease.id), claim = () => store.claimRecovery(snapshot())
  return { root, options, store, lease, snapshot, claim, claimPath: join(registryRoot, `recovery-claim-${lease.id}.json`), lockPath: join(registryRoot, `recovery-lock-${lease.id}`) }
}
function failedRmdir(t: TestContext, lock: string, work: () => void) {
  const original = fs.rmdirSync
  const mock = t.mock.method(fs, 'rmdirSync', (path: fs.PathLike, options?: fs.RmDirOptions) => {
    if (String(path).endsWith(`/${lock.split('/').at(-1)}`)) throw Object.assign(Error('Private fixture lock cleanup failed'), { code: 'EIO' })
    return original(path, options)
  })
  syncBuiltinESMExports()
  try { work() } finally { mock.mock.restore(); syncBuiltinESMExports() }
}
function failedSync(t: TestContext, target: string, kind: 'file' | 'parent', work: () => void) {
  const original = fs.fsyncSync, parent = lstatSync(dirname(target), { bigint: true }); let hit = false
  const mock = t.mock.method(fs, 'fsyncSync', (fd: number) => {
    const opened = fstatSync(fd, { bigint: true })
    const selected = kind === 'file' ? opened.isFile() && existsSync(target) ? lstatSync(target, { bigint: true }) : undefined : parent
    if (!hit && selected && opened.dev === selected.dev && opened.ino === selected.ino) { hit = true; throw Object.assign(Error('Private fixture sync failed'), { code: 'EIO' }) }
    return original(fd)
  })
  syncBuiltinESMExports()
  try { work(); assert.equal(hit, true) } finally { mock.mock.restore(); syncBuiltinESMExports() }
}

test('a failed claim file or parent sync withholds the lease and preserves uncertain metadata', t => {
  for (const phase of ['file', 'parent'] as const) {
    const f = fixture(t)
    failedSync(t, f.claimPath, phase, () => assert.throws(() => f.claim()))
    const bytes = readFileSync(f.claimPath)
    assert.throws(() => f.lease.assertCurrent())
    const second = createUserRaycastBuildWorkspaceStore(f.options)
    assert.throws(() => second.claimRecovery(second.inspectRecovery(f.lease.id)))
    assert.deepEqual(readFileSync(f.claimPath), bytes)
  }
})

test('failed coordination cleanup never returns a new claim or adopts its leftover lock', t => {
  const f = fixture(t)
  failedRmdir(t, f.lockPath, () => assert.throws(() => f.claim()))
  const bytes = readFileSync(f.claimPath)
  assert.equal(existsSync(f.lockPath), true)
  assert.throws(() => f.claim()); assert.throws(() => f.lease.assertCurrent())
  assert.deepEqual(readFileSync(f.claimPath), bytes)
})

test('cancel cannot acknowledge success while its coordination cleanup remains uncertain', t => {
  const f = fixture(t), claim = f.claim()
  failedRmdir(t, f.lockPath, () => {
    assert.throws(() => claim.cancel())
    assert.equal(existsSync(f.claimPath), false)
    assert.equal(existsSync(f.lockPath), true)
    assert.throws(() => claim.cancel(), 'An interrupted cancellation must not silently acknowledge its leftover lock')
  })
  assert.throws(() => claim.assertCurrent())
})

test('retrying a removed claim sync never unlinks a newer claimant', t => {
  const f = fixture(t), first = f.claim()
  failedSync(t, f.claimPath, 'parent', () => assert.throws(() => first.cancel()))
  assert.equal(existsSync(f.claimPath), false)
  const second = f.claim(), bytes = readFileSync(f.claimPath)
  first.cancel(); first.cancel()
  assert.deepEqual(readFileSync(f.claimPath), bytes)
  second.assertCurrent(); second.cancel()
})

test('a byte-identical replacement claim is preserved because its original file identity changed', t => {
  const f = fixture(t), claim = f.claim(), original = readFileSync(f.claimPath), displaced = join(f.root, 'displaced-claim.json')
  renameSync(f.claimPath, displaced); writeFileSync(f.claimPath, original, { mode: 0o600 })
  assert.throws(() => claim.assertCurrent()); assert.throws(() => claim.cancel())
  assert.deepEqual(readFileSync(f.claimPath), original); assert.deepEqual(readFileSync(displaced), original)
})

test('an unknown lock blocks creator assertions and writes without changing activity', t => {
  const f = fixture(t), before = f.store.readActivity(f.lease.id)
  mkdirSync(f.lockPath, { mode: 0o700 }); writeFileSync(join(f.lockPath, 'canary'), 'uncertain lock')
  assert.throws(() => f.lease.assertCurrent()); assert.throws(() => f.lease.beginTool('install')); assert.throws(() => f.lease.release())
  assert.deepEqual(f.store.readActivity(f.lease.id), before)
  assert.equal(readFileSync(join(f.lockPath, 'canary'), 'utf8'), 'uncertain lock')
})

test('a known running snapshot is only metadata coordination and cancel restores its retained writer', t => {
  const f = fixture(t), writer = f.lease.beginTool('install')
  writer.spawned(23456) // Durable fake identifier only; no process is started or probed.
  const claim = f.claim(), before = f.store.readActivity(f.lease.id)
  assert.throws(() => writer.stopped())
  assert.deepEqual(f.store.readActivity(f.lease.id), before)
  claim.cancel(); writer.stopped()
  assert.equal(f.store.readActivity(f.lease.id).tools[1]?.phase, 'stopped')
})
