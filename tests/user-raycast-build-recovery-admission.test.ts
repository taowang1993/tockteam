import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

const source = { digest: '8'.repeat(64), command: 'build', title: 'Private Recovery Admission Fixture' }
let sequence = 0
function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-recovery-admission-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const options = { registryRoot, temporaryRoot, ownerPid: process.pid, randomId: () => (++sequence).toString(16).padStart(32, '0') }
  const store = createUserRaycastBuildWorkspaceStore(options)
  const lease = store.create(source), tool = lease.beginTool('build')
  tool.spawned(12345); tool.stopped()
  const claim = store.claimRecovery(store.inspectRecovery(lease.id))
  return { root, registryRoot, temporaryRoot, options, store, lease, claim,
    claimPath: join(registryRoot, `recovery-claim-${lease.id}.json`), actorDirectory: join(registryRoot, `recovery-actor-${lease.id}`) }
}

const ownershipError = /Build workspace ownership changed or is unavailable/u
const jsonFile = (path: string) => JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
const writeJSON = (path: string, value: unknown) => writeFileSync(path, `${JSON.stringify(value)}\n`, { mode: 0o600 })

test('admission snapshots track actor lifecycle, pin evidence, and invalidate on every transition', t => {
  const f = fixture(t)
  const inspect = () => f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce)
  const none = inspect()
  assert.deepEqual(none.actor, { phase: 'none' })
  assert.equal(none.claimantPid, process.pid)
  assert.ok(Object.isFrozen(none) && Object.isFrozen(none.actor) && Object.isFrozen(none.pin) && Object.isFrozen(none.pin.files))
  assert.match(none.pin.evidenceDigest, /^[a-f0-9]{64}$/u)
  const fresh = createUserRaycastBuildWorkspaceStore(f.options).inspectRecoveryActor(f.lease.id, f.claim.nonce)
  assert.deepEqual({ info: fresh.info, claimantPid: fresh.claimantPid, actor: fresh.actor, pin: fresh.pin },
    { info: none.info, claimantPid: none.claimantPid, actor: none.actor, pin: none.pin })
  none.assertCurrent(); fresh.assertCurrent()

  const actor = f.claim.beginActor(), pending = inspect()
  assert.deepEqual(pending.actor, { phase: 'pending', id: actor.id })
  assert.notEqual(pending.pin.evidenceDigest, none.pin.evidenceDigest)
  assert.throws(() => none.assertCurrent(), ownershipError)
  assert.deepEqual(pending.pin.files.map(file => file.name), ['intent.json'])
  assert.equal(lstatSync(join(f.actorDirectory, 'intent.json')).mode & 0o777, 0o600)

  actor.spawned(12345)
  const running = inspect()
  assert.deepEqual(running.actor, { phase: 'running', id: actor.id, pid: 12345 })
  assert.throws(() => pending.assertCurrent(), ownershipError)
  actor.stopped()
  const stopped = inspect()
  assert.deepEqual(stopped.actor, { phase: 'stopped', id: actor.id, pid: 12345 })
  assert.throws(() => running.assertCurrent(), ownershipError)
  stopped.assertCurrent()
  f.claim.cancel()
})

test('pending actors have distinct admitted state and strict nonce and ID inputs', t => {
  const f = fixture(t), actor = f.claim.beginActor()
  const pending = f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce)
  assert.deepEqual(pending.actor, { phase: 'pending', id: actor.id })
  const absent = 'f'.repeat(32)
  assert.throws(() => f.store.inspectRecoveryActor(f.lease.id, 'bad'), ownershipError)
  assert.throws(() => f.store.inspectRecoveryActor('..', f.claim.nonce), ownershipError)
  assert.throws(() => f.store.inspectRecoveryActor(absent, f.claim.nonce), ownershipError)
  const emptyOptions = { ...f.options, registryRoot: join(f.root, 'not-created') }
  const emptyStore = createUserRaycastBuildWorkspaceStore(emptyOptions)
  assert.throws(() => emptyStore.inspectRecoveryActor(f.lease.id, f.claim.nonce), ownershipError)
  assert.equal(existsSync(emptyOptions.registryRoot), false, 'A refused lookup must not create missing registry storage')
  actor.notStarted(); f.claim.cancel()
})

test('admission rejects claim schema and correlation tampering without replacing the edited bytes', t => {
  for (const edit of [
    (row: Record<string, unknown>) => { row.version = 1 },
    (row: Record<string, unknown>) => { row.nonce = 'f'.repeat(32) },
    (row: Record<string, unknown>) => { row.claimantPid = 0 },
    (row: Record<string, unknown>) => { row.activityDigest = '0'.repeat(64) },
    (row: Record<string, unknown>) => { row.actorDirectory = { ...row.actorDirectory as Record<string, unknown>, ino: '0' } },
  ]) {
    const f = fixture(t), before = jsonFile(f.claimPath)
    edit(before); writeJSON(f.claimPath, before)
    const bytes = readFileSync(f.claimPath)
    assert.throws(() => f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce), ownershipError)
    assert.deepEqual(readFileSync(f.claimPath), bytes)
  }
})

test('admission rejects invalid actor journal events and leaves each damaged journal in place', t => {
  const mutations: ((f: ReturnType<typeof fixture>, actorId: string) => void)[] = [
    (f, actorId) => {
      const started = jsonFile(join(f.actorDirectory, 'started.json')); started.id = 'f'.repeat(32)
      writeJSON(join(f.actorDirectory, 'started.json'), started)
    },
    (f, actorId) => {
      const started = jsonFile(join(f.actorDirectory, 'started.json')); started.pid = 0
      writeJSON(join(f.actorDirectory, 'started.json'), started)
    },
    (f, actorId) => {
      const started = jsonFile(join(f.actorDirectory, 'started.json')); started.claim = 'f'.repeat(32)
      writeJSON(join(f.actorDirectory, 'started.json'), started)
    },
    (f, actorId) => {
      const intent = jsonFile(join(f.actorDirectory, 'intent.json')); intent.extra = true
      writeJSON(join(f.actorDirectory, 'intent.json'), intent)
    },
    (f, actorId) => unlinkSync(join(f.actorDirectory, 'intent.json')),
    (f, actorId) => {
      const intent = jsonFile(join(f.actorDirectory, 'intent.json'))
      writeJSON(join(f.actorDirectory, 'stopped.json'), { ...intent, event: 'stopped', pid: 12345 })
    },
    (f, actorId) => {
      const started = { ...jsonFile(join(f.actorDirectory, 'intent.json')), event: 'started', pid: 12345 }
      writeJSON(join(f.actorDirectory, 'started.json'), started)
      writeJSON(join(f.actorDirectory, 'not-started.json'), { ...started, event: 'not-started', pid: undefined })
    },
  ]
  for (const [index, mutate] of mutations.entries()) {
    const f = fixture(t), actor = f.claim.beginActor()
    if (index < 3) actor.spawned(12345)
    if (index === 3 || index === 4) actor.notStarted()
    mutate(f, actor.id)
    const before = readdirSync(f.actorDirectory).sort()
    assert.throws(() => f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce), ownershipError)
    assert.deepEqual(readdirSync(f.actorDirectory).sort(), before)
  }
})

test('retained admission detects byte changes and identical-byte replacement; fresh pins expose changed evidence', t => {
  for (const reorder of [false, true]) {
    const f = fixture(t), actor = f.claim.beginActor()
    actor.notStarted()
    const before = f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce), receipt = join(f.actorDirectory, 'not-started.json')
    const bytes = readFileSync(receipt), moved = join(f.root, 'old-receipt')
    if (reorder) {
      const decoded = jsonFile(receipt)
      const reordered = Object.fromEntries(Object.entries(decoded).reverse())
      writeJSON(receipt, reordered)
    } else {
      renameSync(receipt, moved); writeFileSync(receipt, bytes, { mode: 0o600 })
    }
    assert.throws(() => before.assertCurrent(), ownershipError)
    const fresh = f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce)
    if (reorder) {
      assert.notEqual(fresh.pin.evidenceDigest, before.pin.evidenceDigest)
    } else {
      assert.equal(fresh.pin.evidenceDigest, before.pin.evidenceDigest, 'Identical bytes retain the content digest')
      assert.notDeepEqual(fresh.pin.files, before.pin.files)
      assert.deepEqual(readFileSync(receipt), bytes)
    }
  }
})

test('fresh admission refuses a replaced actor directory and preserves its canary', t => {
  const f = fixture(t), actor = f.claim.beginActor()
  actor.notStarted()
  const displaced = join(f.root, 'displaced-actor')
  renameSync(f.actorDirectory, displaced); mkdirSync(f.actorDirectory, { mode: 0o700 })
  const canary = join(f.actorDirectory, 'canary'); writeFileSync(canary, 'preserve', { mode: 0o600 })
  assert.throws(() => f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce), ownershipError)
  assert.equal(readFileSync(canary, 'utf8'), 'preserve')
  assert.ok(existsSync(join(displaced, 'not-started.json')))
})

test('workspace and journal changes invalidate admission before actor data can be trusted', t => {
  const f = fixture(t), actor = f.claim.beginActor()
  const admission = f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce)
  const identityFile = join(f.lease.workspace, '.tockteam-build-workspace.json')
  writeFileSync(identityFile, Buffer.concat([readFileSync(identityFile), Buffer.from('changed')]))
  assert.throws(() => admission.assertCurrent(), ownershipError)
  assert.throws(() => f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce), ownershipError)
  actor.notStarted()
  f.claim.cancel()

  const g = fixture(t)
  const activityReceipt = join(g.registryRoot, 'entries', g.lease.id, 'tool-1-stopped.json')
  writeFileSync(activityReceipt, Buffer.concat([readFileSync(activityReceipt), Buffer.from('tamper')]))
  assert.throws(() => g.store.inspectRecoveryActor(g.lease.id, g.claim.nonce), ownershipError)
})

test('a fresh admission reader grants no creator handle and rejects a valid but unrelated nonce', t => {
  const f = fixture(t), reader = createUserRaycastBuildWorkspaceStore(f.options)
  const admission = reader.inspectRecoveryActor(f.lease.id, f.claim.nonce)
  assert.equal(Object.hasOwn(admission, 'beginActor'), false); assert.equal(Object.hasOwn(admission, 'cancel'), false)
  assert.throws(() => reader.claimRecovery(admission as never), ownershipError)
  assert.throws(() => reader.claimRecovery(reader.inspectRecovery(f.lease.id)), ownershipError)
  assert.throws(() => reader.inspectRecoveryActor(f.lease.id, 'f'.repeat(32)), ownershipError)
  assert.ok(Object.isFrozen(admission.pin.claim) && Object.isFrozen(admission.pin.actorDirectory))
  f.claim.cancel()
  assert.throws(() => admission.assertCurrent(), ownershipError)
})

test('base-pin mismatch, stopped-PID mismatch and unknown event names refuse without repairing evidence', t => {
  const edits: ((f: ReturnType<typeof fixture>) => void)[] = [
    f => {
      const claim = jsonFile(f.claimPath), pin = claim.pin as Record<string, unknown>
      pin.recordDigest = '0'.repeat(64); writeJSON(f.claimPath, claim)
    },
    f => {
      const actor = f.claim.beginActor(); actor.spawned(12345); actor.stopped()
      const path = join(f.actorDirectory, 'stopped.json'), event = jsonFile(path)
      event.pid = 23456; writeJSON(path, event)
    },
    f => writeFileSync(join(f.actorDirectory, 'unknown.json'), 'preserve', { mode: 0o600 }),
  ]
  for (const edit of edits) {
    const f = fixture(t); edit(f)
    const before = readdirSync(f.actorDirectory).sort(), claim = readFileSync(f.claimPath)
    assert.throws(() => f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce), ownershipError)
    assert.deepEqual(readFileSync(f.claimPath), claim); assert.deepEqual(readdirSync(f.actorDirectory).sort(), before)
  }
})
