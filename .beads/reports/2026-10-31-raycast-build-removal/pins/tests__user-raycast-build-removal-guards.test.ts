import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

const source = { digest: 'e'.repeat(64), command: 'run', title: 'Private Removal Guard Fixture' }
let sequence = 0
type ActorState = 'none' | 'pending' | 'running' | 'stopped' | 'not-started'
function fixture(t: TestContext, actorState: ActorState = 'stopped') {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-removal-guard-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid,
    randomId: () => (++sequence).toString(16).padStart(32, '0') })
  const lease = store.create(source), tool = lease.beginTool('build')
  tool.spawned(23456); tool.stopped(); lease.release()
  const claim = store.claimRecovery(store.inspectRecovery(lease.id))
  const actor = actorState === 'none' ? undefined : claim.beginActor()
  if (actor && (actorState === 'running' || actorState === 'stopped')) actor.spawned(12345)
  if (actor && actorState === 'stopped') actor.stopped()
  if (actor && actorState === 'not-started') actor.notStarted()
  return { root, registryRoot, temporaryRoot, store, lease, claim, actor,
    claimPath: join(registryRoot, `recovery-claim-${lease.id}.json`), actorDirectory: join(registryRoot, `recovery-actor-${lease.id}`),
    quarantinePath: actor ? join(temporaryRoot, `tockteam-raycast-quarantine-v1-${lease.id}-${actor.id}`) : undefined }
}

test('a creator removal guard accepts only its stopped actor after the exact source path is absent', t => {
  const f = fixture(t)
  rmSync(f.lease.workspace, { recursive: true })
  assert.equal(f.claim.assertRemoved(), undefined)
  assert.equal(existsSync(f.lease.workspace), false)
  assert.equal(existsSync(f.quarantinePath!), false)
  assert.equal(existsSync(f.claimPath), true, 'The read-only assertion does not consume the claim')
})

test('removal proof is refused without a stopped actor and never changes caller files', t => {
  for (const phase of ['none', 'pending', 'running', 'not-started'] as const) {
    const f = fixture(t, phase)
    rmSync(f.lease.workspace, { recursive: true })
    assert.throws(() => f.claim.assertRemoved(), /ownership changed or is unavailable/u, `phase ${phase}`)
    assert.equal(existsSync(f.claimPath), true)
    assert.equal(existsSync(f.actorDirectory), true)
  }
})

test('a present source directory or dangling source link is not proof of removal', t => {
  const present = fixture(t)
  writeFileSync(join(present.lease.workspace, 'canary'), 'keep')
  assert.throws(() => present.claim.assertRemoved(), /ownership changed or is unavailable/u)
  assert.equal(readFileSync(join(present.lease.workspace, 'canary'), 'utf8'), 'keep')

  const dangling = fixture(t)
  rmSync(dangling.lease.workspace, { recursive: true })
  symlinkSync(join(dangling.root, 'absent-target'), dangling.lease.workspace)
  assert.throws(() => dangling.claim.assertRemoved(), /ownership changed or is unavailable/u)
  assert.equal(lstatSync(dangling.lease.workspace).isSymbolicLink(), true)
})

test('a file at the original parent path is an unknown location, not an absent workspace', t => {
  const f = fixture(t), oldParent = join(f.root, 'saved-temporary')
  renameSync(f.temporaryRoot, oldParent)
  writeFileSync(f.temporaryRoot, 'not a directory')
  assert.throws(() => f.claim.assertRemoved(), /ownership changed or is unavailable/u)
  assert.equal(readFileSync(f.temporaryRoot, 'utf8'), 'not a directory')
  assert.ok(existsSync(oldParent), 'The displaced private parent is left untouched')
})

test('quarantine residue of any kind prevents removal confirmation and is preserved', t => {
  for (const kind of ['directory', 'link', 'file'] as const) {
    const f = fixture(t)
    rmSync(f.lease.workspace, { recursive: true })
    if (kind === 'directory') { mkdirSync(f.quarantinePath!, { mode: 0o700 }); writeFileSync(join(f.quarantinePath!, 'canary'), 'keep') }
    else if (kind === 'link') symlinkSync(join(f.root, 'missing-quarantine-target'), f.quarantinePath!)
    else writeFileSync(f.quarantinePath!, 'unowned file')
    assert.throws(() => f.claim.assertRemoved(), /ownership changed or is unavailable/u)
    if (kind === 'directory') assert.equal(readFileSync(join(f.quarantinePath!, 'canary'), 'utf8'), 'keep')
    if (kind === 'link') assert.equal(lstatSync(f.quarantinePath!).isSymbolicLink(), true)
    if (kind === 'file') assert.equal(readFileSync(f.quarantinePath!, 'utf8'), 'unowned file')
  }
})

test('original temporary parent identity is pinned through removal confirmation', t => {
  const f = fixture(t), oldParent = join(f.root, 'old-temporary')
  rmSync(f.lease.workspace, { recursive: true })
  renameSync(f.temporaryRoot, oldParent)
  mkdirSync(f.temporaryRoot, { mode: 0o700 })
  writeFileSync(join(oldParent, 'canary'), 'preserve old parent')
  assert.throws(() => f.claim.assertRemoved(), /ownership changed or is unavailable/u)
  assert.equal(readFileSync(join(oldParent, 'canary'), 'utf8'), 'preserve old parent')
  assert.equal(existsSync(f.quarantinePath!), false)
})

test('original entry, activity, claim, and actor evidence changes invalidate a retained removal guard', t => {
  const paths = [
    (f: ReturnType<typeof fixture>) => join(f.registryRoot, 'entries', f.lease.id, 'identity.json'),
    (f: ReturnType<typeof fixture>) => join(f.registryRoot, 'entries', f.lease.id, 'tool-1-stopped.json'),
    (f: ReturnType<typeof fixture>) => f.claimPath,
    (f: ReturnType<typeof fixture>) => join(f.actorDirectory, 'stopped.json'),
  ]
  for (const target of paths) {
    const f = fixture(t)
    rmSync(f.lease.workspace, { recursive: true })
    const path = target(f), bytes = readFileSync(path), displaced = join(f.root, 'displaced-evidence')
    renameSync(path, displaced); writeFileSync(path, bytes, { mode: 0o600 })
    assert.throws(() => f.claim.assertRemoved(), /ownership changed or is unavailable/u)
    assert.deepEqual(readFileSync(path), bytes)
  }
})

test('a canceled claim cannot assert removal or allocate new evidence', t => {
  const f = fixture(t)
  f.claim.cancel()
  const namespacePath = join(f.registryRoot, 'identity.json'), before = readFileSync(namespacePath)
  assert.equal(existsSync(f.claimPath), false)
  assert.equal(existsSync(f.actorDirectory), false)
  assert.throws(() => f.claim.assertRemoved(), /ownership changed or is unavailable/u)
  assert.equal(existsSync(f.claimPath), false)
  assert.equal(existsSync(f.actorDirectory), false)
  assert.deepEqual(readFileSync(namespacePath), before)
})

test('a creator can confirm a stopped operation preserved the original tree without a holding directory', t => {
  const f = fixture(t), marker = join(f.lease.workspace, '.tockteam-build-workspace.json'), before = readFileSync(marker)
  f.claim.assertUnmoved()
  assert.deepEqual(readFileSync(marker), before); assert.equal(existsSync(f.claimPath), true)
  mkdirSync(f.quarantinePath!, { mode: 0o700 }); writeFileSync(join(f.quarantinePath!, 'canary'), 'preserve')
  assert.throws(() => f.claim.assertUnmoved(), /ownership changed or is unavailable/u)
  assert.equal(readFileSync(join(f.quarantinePath!, 'canary'), 'utf8'), 'preserve')
})

test('preservation confirmation requires the original marker file identity and stopped actor', t => {
  const pending = fixture(t, 'pending')
  assert.throws(() => pending.claim.assertUnmoved(), /ownership changed or is unavailable/u)
  const f = fixture(t), marker = join(f.lease.workspace, '.tockteam-build-workspace.json'), before = readFileSync(marker)
  renameSync(marker, join(f.root, 'displaced-marker')); writeFileSync(marker, before, { mode: 0o600 })
  assert.throws(() => f.claim.assertUnmoved(), /ownership changed or is unavailable/u)
  assert.deepEqual(readFileSync(marker), before)
})
