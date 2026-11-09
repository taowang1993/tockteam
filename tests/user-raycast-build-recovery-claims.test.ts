import assert from 'node:assert/strict'
import type { ChildProcess } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { setTimeout as pause } from 'node:timers/promises'
import { hasOwnedChildRetired, spawnOwnedChild, stopOwnedChild } from '../src/user-raycast-process.ts'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

const source = { digest: '8'.repeat(64), command: 'build', title: 'Private Recovery Claim Fixture' }
let sequence = 0
function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-recovery-claims-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const temporaryRoot = join(root, 'temporary'), registryRoot = join(root, 'registry')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const options = { registryRoot, temporaryRoot, ownerPid: process.pid, randomId: () => (++sequence).toString(16).padStart(32, '0') }
  const store = createUserRaycastBuildWorkspaceStore(options), lease = store.create(source)
  const finish = () => { const writer = lease.beginTool('build'); writer.notStarted() }
  const claimPath = join(registryRoot, `recovery-claim-${lease.id}.json`), lockPath = join(registryRoot, `recovery-lock-${lease.id}`)
  return { root, options, store, lease, finish, claimPath, lockPath }
}
const ownershipError = /Build workspace ownership changed or is unavailable/u

test('one claim is frozen, exclusive, creator-owned and cancellable without touching workspace files', t => {
  const f = fixture(t); f.finish()
  const snapshot = f.store.inspectRecovery(f.lease.id), claim = f.store.claimRecovery(snapshot)
  assert.equal(claim.id, f.lease.id); assert.match(claim.nonce, /^[a-f0-9]{32}$/u)
  assert.equal(Object.isFrozen(claim), true); claim.assertCurrent()
  assert.equal(lstatSync(f.claimPath).isFile(), true)
  assert.equal(lstatSync(f.claimPath).mode & 0o777, 0o600)
  const sidecar = readFileSync(f.claimPath)
  assert.throws(() => f.store.claimRecovery(snapshot), ownershipError)

  const second = createUserRaycastBuildWorkspaceStore(f.options), otherSnapshot = second.inspectRecovery(f.lease.id)
  assert.throws(() => second.claimRecovery(otherSnapshot), ownershipError, 'A fresh store cannot adopt another owner’s claim')
  assert.deepEqual(readFileSync(f.claimPath), sidecar)

  claim.cancel(); claim.cancel()
  assert.equal(existsSync(f.claimPath), false)
  assert.throws(() => claim.assertCurrent(), ownershipError)
  const next = f.store.claimRecovery(f.store.inspectRecovery(f.lease.id))
  next.assertCurrent(); next.cancel()
})

test('cross-process recovery claim contention preserves the original lock and workspace', { timeout: 15_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-recovery-contention-'))
  const children: ChildProcess[] = []
  t.after(async () => {
    const stopped = await Promise.allSettled(children.map(child => stopOwnedChild(child, 250, false)))
    const errors = stopped.flatMap(result => result.status === 'rejected' ? [result.reason] : [])
    if (errors.length) throw new AggregateError(errors, 'Owned claim contenders did not stop')
    assert.ok(children.every(child => hasOwnedChildRetired(child)))
    rmSync(root, { recursive: true, force: true })
  })
  const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid })
  const lease = store.create(source)
  lease.release()
  const claimPath = join(registryRoot, 'recovery-claim-' + lease.id + '.json')
  const lockPath = join(registryRoot, 'recovery-lock-' + lease.id)
  const marker = join(lease.workspace, '.tockteam-build-workspace.json'), originalMarker = readFileSync(marker)
  const original = store.inspectRecovery(lease.id)

  const worker = `
    import assert from 'node:assert/strict'
    import { existsSync, writeFileSync } from 'node:fs'
    import { join } from 'node:path'
    import { setTimeout as pause } from 'node:timers/promises'
    import { createUserRaycastBuildWorkspaceStore } from ${JSON.stringify(new URL('../src/user-raycast-build-workspaces.ts', import.meta.url).href)}
    const [role, root, registryRoot, temporaryRoot, id] = process.argv.slice(1)
    const mark = name => writeFileSync(join(root, name), '', { flag: 'wx', mode: 0o600 })
    const present = name => existsSync(join(root, name))
    const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid, randomId: () => {
      mark(role + '-entered-lock')
      assert.equal(role, 'owner', 'The contender entered the owner’s lock')
      const cell = new Int32Array(new SharedArrayBuffer(4))
      const deadline = Date.now() + 8_000
      while (!present('release-lock') && Date.now() < deadline) Atomics.wait(cell, 0, 0, 10)
      assert.ok(present('release-lock'), 'The parent did not release the claim lock')
      return 'a'.repeat(32)
    } })
    const snapshot = store.inspectRecovery(id)
    assert.equal(snapshot.activity.state, 'released')
    mark(role + '-inspected')
    async function waitFor(name) {
      const deadline = Date.now() + 8_000
      while (!present(name) && Date.now() < deadline) await pause(5)
      assert.ok(present(name), 'Missing fixture signal ' + name)
    }
    await waitFor(role + '-proceed')
    if (role === 'contender') {
      assert.throws(() => store.claimRecovery(snapshot), /Build workspace ownership changed or is unavailable/u)
    } else {
      const claim = store.claimRecovery(snapshot)
      mark('owner-claimed')
      await waitFor('cancel-claim')
      claim.assertCurrent()
      claim.cancel()
    }
  `
  function launch(role: 'owner' | 'contender') {
    const child = spawnOwnedChild(process.execPath, ['--input-type=module', '-e', worker, role, root, registryRoot, temporaryRoot, lease.id], {
      cwd: root, env: { ...process.env, NODE_DISABLE_COMPILE_CACHE: '1' }, stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true,
    })
    children.push(child)
    let stderr = ''
    child.stderr?.setEncoding('utf8').on('data', chunk => { stderr = (stderr + chunk).slice(0, 8192) })
    const closed = once(child, 'close', { signal: t.signal }).then(([code, signal]) => {
      assert.deepEqual([code, signal], [0, null], stderr)
    })
    void closed.catch(() => {})
    return { child, closed }
  }
  const mark = (name: string) => writeFileSync(join(root, name), '', { flag: 'wx', mode: 0o600 })
  async function waitFor(name: string) {
    const path = join(root, name), deadline = Date.now() + 8_000
    while (!existsSync(path) && Date.now() < deadline) await pause(5, undefined, { signal: t.signal })
    assert.ok(existsSync(path), 'Missing fixture signal ' + name)
  }
  const lockIdentity = () => {
    const { dev, ino, mode, uid } = lstatSync(lockPath, { bigint: true })
    return { dev, ino, mode, uid }
  }

  const owner = launch('owner'), contender = launch('contender')
  await Promise.all([waitFor('owner-inspected'), waitFor('contender-inspected')])
  mark('owner-proceed')
  await waitFor('owner-entered-lock')
  const originalLock = lockIdentity()
  assert.equal(existsSync(claimPath), false)
  mark('contender-proceed')
  await contender.closed
  assert.equal(existsSync(join(root, 'contender-entered-lock')), false)
  assert.deepEqual(lockIdentity(), originalLock)
  assert.equal(existsSync(claimPath), false)
  assert.deepEqual(readFileSync(marker), originalMarker)
  original.assertCurrent()

  mark('release-lock')
  await waitFor('owner-claimed')
  const claim = JSON.parse(readFileSync(claimPath, 'utf8'))
  assert.deepEqual([claim.workspace, claim.nonce, claim.claimantPid], [lease.id, 'a'.repeat(32), owner.child.pid])
  assert.equal(existsSync(lockPath), false)
  mark('cancel-claim')
  await owner.closed
  assert.equal(existsSync(claimPath), false)
  assert.equal(existsSync(lockPath), false)
  assert.deepEqual(readFileSync(marker), originalMarker)
  const next = store.claimRecovery(store.inspectRecovery(lease.id))
  next.assertCurrent()
  next.cancel()
})

test('claims reject cloned, foreign, stale and pending recovery snapshots', t => {
  const f = fixture(t); f.finish()
  const snapshot = f.store.inspectRecovery(f.lease.id)
  assert.throws(() => f.store.claimRecovery({ ...snapshot }), ownershipError)
  const foreign = createUserRaycastBuildWorkspaceStore(f.options).inspectRecovery(f.lease.id)
  assert.throws(() => f.store.claimRecovery(foreign), ownershipError)

  const pendingFixture = fixture(t), pendingWriter = pendingFixture.lease.beginTool('install')
  assert.throws(() => pendingFixture.store.claimRecovery(pendingFixture.store.inspectRecovery(pendingFixture.lease.id)), ownershipError)
  pendingWriter.notStarted()
  const stale = pendingFixture.store.inspectRecovery(pendingFixture.lease.id)
  const newer = pendingFixture.lease.beginTool('build')
  assert.throws(() => pendingFixture.store.claimRecovery(stale), ownershipError)
  newer.notStarted()
})

test('a live claim fences its retained creator and cancel restores write authority', t => {
  const f = fixture(t); f.finish()
  const snapshot = f.store.inspectRecovery(f.lease.id), claim = f.store.claimRecovery(snapshot)
  assert.throws(() => f.lease.assertCurrent(), ownershipError)
  assert.throws(() => f.lease.beginTool('install'), ownershipError)
  assert.throws(() => f.lease.release(), ownershipError)
  assert.deepEqual(f.store.read(f.lease.id), snapshot.info, 'Ordinary reads remain available during a metadata-only claim')
  assert.deepEqual(f.store.readActivity(f.lease.id), snapshot.activity)
  claim.cancel()
  const writer = f.lease.beginTool('install'); writer.notStarted()
})

test('a pre-existing lock or claim sidecar is never adopted or removed', t => {
  const f = fixture(t); f.finish()
  mkdirSync(f.lockPath, { mode: 0o700 }); writeFileSync(join(f.lockPath, 'canary'), 'partial lock')
  assert.throws(() => f.store.claimRecovery(f.store.inspectRecovery(f.lease.id)), ownershipError)
  assert.equal(readFileSync(join(f.lockPath, 'canary'), 'utf8'), 'partial lock')
  rmSync(f.lockPath, { recursive: true })

  const stale = Buffer.from('unowned stale claim')
  writeFileSync(f.claimPath, stale, { mode: 0o600 })
  assert.throws(() => f.store.claimRecovery(f.store.inspectRecovery(f.lease.id)), ownershipError)
  assert.deepEqual(readFileSync(f.claimPath), stale)
})

test('tampered claim metadata refuses assertion and cancellation without overwriting the replacement', t => {
  const f = fixture(t); f.finish()
  const claim = f.store.claimRecovery(f.store.inspectRecovery(f.lease.id))
  const original = readFileSync(f.claimPath), tampered = Buffer.from(`${original.toString('utf8').trim()} `)
  writeFileSync(f.claimPath, tampered, { mode: 0o600 })
  assert.throws(() => claim.assertCurrent(), ownershipError)
  assert.throws(() => claim.cancel(), ownershipError)
  assert.deepEqual(readFileSync(f.claimPath), tampered)
})

test('cancel can release its exact claim after the workspace is replaced, while preserving the outside canary', t => {
  const f = fixture(t); f.finish()
  const claim = f.store.claimRecovery(f.store.inspectRecovery(f.lease.id)), outside = join(f.root, 'outside'), moved = join(f.root, 'moved-workspace')
  mkdirSync(outside, { mode: 0o700 }); writeFileSync(join(outside, 'canary'), 'not owned')
  renameSync(f.lease.workspace, moved); symlinkSync(outside, f.lease.workspace)
  assert.throws(() => claim.assertCurrent(), ownershipError)
  const sidecar = readFileSync(f.claimPath)
  claim.cancel()
  assert.equal(existsSync(f.claimPath), false)
  assert.deepEqual(readFileSync(join(outside, 'canary'), 'utf8'), 'not owned')
  assert.equal(readFileSync(join(moved, '.tockteam-build-workspace.json')).length > 0, true)
  assert.equal(sidecar.length > 0, true)
})

test('namespace replacement preserves the displaced claim and refuses cancellation', t => {
  const f = fixture(t); f.finish()
  const claim = f.store.claimRecovery(f.store.inspectRecovery(f.lease.id)), displaced = join(f.root, 'displaced-registry')
  const metadata = readFileSync(f.claimPath)
  renameSync(join(f.root, 'registry'), displaced)
  assert.throws(() => claim.assertCurrent(), ownershipError)
  assert.throws(() => claim.cancel(), ownershipError)
  assert.deepEqual(readFileSync(join(displaced, `recovery-claim-${f.lease.id}.json`)), metadata)
})
