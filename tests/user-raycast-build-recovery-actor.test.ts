import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

const source = { digest: '8'.repeat(64), command: 'build', title: 'Private Recovery Actor Fixture' }
let sequence = 0
function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-recovery-actor-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const temporaryRoot = join(root, 'temporary'), registryRoot = join(root, 'registry')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid, randomId: () => (++sequence).toString(16).padStart(32, '0') })
  const lease = store.create(source)
  const writer = lease.beginTool('build'); writer.notStarted()
  const claim = store.claimRecovery(store.inspectRecovery(lease.id))
  return { root, registryRoot, store, lease, claim, actorDirectory: join(registryRoot, `recovery-actor-${lease.id}`) }
}

const ownershipError = /Build workspace ownership changed or is unavailable/u

test('recovery claims can begin one durable actor intent', t => {
  const f = fixture(t)
  const actor = f.claim.beginActor()
  assert.match(actor.id, /^[a-f0-9]{32}$/u)
  assert.equal(Object.isFrozen(actor), true)
  assert.equal(lstatSync(f.actorDirectory).mode & 0o777, 0o700)
  assert.deepEqual(readdirSync(f.actorDirectory), ['intent.json'])
  assert.equal(lstatSync(join(f.actorDirectory, 'intent.json')).mode & 0o777, 0o600)
  assert.throws(() => f.claim.beginActor(), ownershipError)
  assert.throws(() => f.claim.cancel(), ownershipError, 'An unconfirmed actor cannot be retired')
  f.claim.assertCurrent()
  actor.notStarted(); actor.notStarted()
  assert.equal(lstatSync(join(f.actorDirectory, 'not-started.json')).mode & 0o777, 0o600)
  assert.throws(() => actor.spawned(123), ownershipError)
  assert.throws(() => f.claim.beginActor(), ownershipError, 'Terminal actor metadata remains exclusive until claim cancellation')
  f.claim.cancel()
  assert.equal(existsSync(f.actorDirectory), false)
  assert.equal(existsSync(join(f.registryRoot, `recovery-claim-${f.lease.id}.json`)), false)
  assert.equal(existsSync(f.lease.workspace), true, 'Claim cancellation never removes the workspace')
  assert.throws(() => actor.notStarted(), ownershipError)
  assert.throws(() => f.claim.beginActor(), ownershipError)
})

test('running actor acknowledgements are terminal, exact and do not allow claim cancellation early', t => {
  const f = fixture(t), actor = f.claim.beginActor()
  for (const pid of [0, -1, 1.5, Number.NaN, 2_147_483_648, Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => actor.spawned(pid), ownershipError)
  }
  actor.spawned(12345)
  assert.throws(() => actor.spawned(12346), ownershipError)
  assert.throws(() => f.claim.cancel(), ownershipError, 'A running actor keeps its metadata claim active')
  assert.equal(lstatSync(join(f.actorDirectory, 'started.json')).mode & 0o777, 0o600)
  actor.stopped(); actor.stopped()
  assert.equal(lstatSync(join(f.actorDirectory, 'stopped.json')).mode & 0o777, 0o600)
  assert.throws(() => actor.notStarted(), ownershipError)
  assert.throws(() => f.claim.beginActor(), ownershipError)
  f.claim.assertCurrent()
  f.claim.cancel()
})

test('a stale workspace prevents actor admission and spawn but permits terminal metadata acknowledgement', t => {
  const f = fixture(t)
  const marker = join(f.lease.workspace, '.tockteam-build-workspace.json')
  writeFileSync(marker, Buffer.concat([readFileSync(marker), Buffer.from('tamper')]))
  assert.throws(() => f.claim.beginActor(), ownershipError)
  assert.deepEqual(readdirSync(f.actorDirectory), [])

  const g = fixture(t), actor = g.claim.beginActor()
  const gMarker = join(g.lease.workspace, '.tockteam-build-workspace.json')
  writeFileSync(gMarker, Buffer.concat([readFileSync(gMarker), Buffer.from('tamper')]))
  assert.throws(() => actor.spawned(23456), ownershipError, 'Spawn admission requires the original workspace pin')
  assert.deepEqual(readdirSync(g.actorDirectory), ['intent.json'])
  actor.notStarted()
  g.claim.cancel()
})

test('a redirected workspace blocks spawn while stopped acknowledgement and own metadata cancellation remain possible', t => {
  const f = fixture(t), actor = f.claim.beginActor()
  actor.spawned(34567)
  const moved = join(f.root, 'moved-workspace'), outside = join(f.root, 'outside-workspace')
  mkdirSync(outside, { mode: 0o700 }); writeFileSync(join(outside, 'canary'), 'preserve')
  renameSync(f.lease.workspace, moved); symlinkSync(outside, f.lease.workspace)
  assert.throws(() => actor.spawned(34568), ownershipError)
  assert.throws(() => f.claim.assertCurrent(), ownershipError)
  actor.stopped()
  f.claim.cancel()
  assert.equal(readFileSync(join(outside, 'canary'), 'utf8'), 'preserve')
  assert.ok(existsSync(join(moved, '.tockteam-build-workspace.json')))
  assert.equal(existsSync(f.actorDirectory), false)
})

test('unknown actor members refuse assertion and cancellation without deleting their canary', t => {
  const f = fixture(t), actor = f.claim.beginActor()
  actor.notStarted()
  const canary = join(f.actorDirectory, 'unexpected.json')
  writeFileSync(canary, 'unowned member', { mode: 0o600 })
  assert.throws(() => f.claim.assertCurrent(), ownershipError)
  assert.throws(() => f.claim.cancel(), ownershipError)
  assert.equal(readFileSync(canary, 'utf8'), 'unowned member')
})

test('edited or identically replaced actor receipts refuse assertion and cancellation', t => {
  for (const replaceIdentically of [false, true]) {
    const f = fixture(t), actor = f.claim.beginActor()
    actor.notStarted()
    const receipt = join(f.actorDirectory, 'not-started.json'), original = readFileSync(receipt)
    if (replaceIdentically) {
      const displaced = join(f.root, 'displaced-receipt')
      renameSync(receipt, displaced)
      writeFileSync(receipt, original, { mode: 0o600 })
    } else {
      writeFileSync(receipt, Buffer.concat([original, Buffer.from(' ')]), { mode: 0o600 })
    }
    assert.throws(() => f.claim.assertCurrent(), ownershipError)
    assert.throws(() => f.claim.cancel(), ownershipError)
    assert.ok(existsSync(receipt))
  }
})

test('a replaced actor directory and its canary are never adopted or removed', t => {
  const f = fixture(t), actor = f.claim.beginActor()
  actor.notStarted()
  const displaced = join(f.root, 'displaced-actor-directory')
  renameSync(f.actorDirectory, displaced)
  mkdirSync(f.actorDirectory, { mode: 0o700 })
  const canary = join(f.actorDirectory, 'canary')
  writeFileSync(canary, 'replacement directory', { mode: 0o600 })
  assert.throws(() => f.claim.assertCurrent(), ownershipError)
  assert.throws(() => f.claim.cancel(), ownershipError)
  assert.equal(readFileSync(canary, 'utf8'), 'replacement directory')
  assert.ok(existsSync(join(displaced, 'not-started.json')))
})
