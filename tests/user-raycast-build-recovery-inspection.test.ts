import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'
import { classifyUserRaycastBuildRecovery } from '../src/user-raycast-build-recovery.ts'

const source = { digest: '9'.repeat(64), command: 'build', title: 'Recovery Inspection Fixture' }
let nextId = 0
function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-recovery-inspection-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const temporaryRoot = join(root, 'temporary'), registryRoot = join(root, 'registry')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const options = { registryRoot, temporaryRoot, ownerPid: process.pid, randomId: () => (++nextId).toString(16).padStart(32, '0') }
  const store = createUserRaycastBuildWorkspaceStore(options), lease = store.create(source)
  return { root, options, store, lease, entry: join(registryRoot, 'entries', lease.id), marker: join(lease.workspace, '.tockteam-build-workspace.json') }
}
const ownershipError = /Build workspace ownership changed or is unavailable/u

test('recovery inspection returns a frozen stable full-custody pin and journal digest', t => {
  const f = fixture(t), inspected = f.store.inspectRecovery(f.lease.id), ordinary = f.store.inspect(f.lease.id)
  assert.deepEqual(inspected.info, f.store.read(f.lease.id))
  assert.deepEqual(inspected.info, ordinary.info)
  assert.deepEqual(inspected.pin, ordinary.pin)
  assert.deepEqual(inspected.activity, f.store.readActivity(f.lease.id))
  assert.match(inspected.activityDigest, /^[a-f0-9]{64}$/u)
  assert.equal(Object.isFrozen(inspected), true)
  assert.equal(Object.isFrozen(inspected.info), true)
  assert.equal(Object.isFrozen(inspected.pin), true)
  assert.equal(Object.isFrozen(inspected.activity), true)
  assert.equal(Object.isFrozen(inspected.activity.tools), true)
  inspected.assertCurrent()
  const summary = (value: typeof inspected) => ({ info: value.info, pin: value.pin, activity: value.activity, activityDigest: value.activityDigest })
  const sameStore = f.store.inspectRecovery(f.lease.id), freshStore = createUserRaycastBuildWorkspaceStore(f.options).inspectRecovery(f.lease.id)
  assert.deepEqual(summary(sameStore), summary(inspected))
  assert.deepEqual(summary(freshStore), summary(inspected))
  sameStore.assertCurrent(); freshStore.assertCurrent()
})

test('each valid activity transition invalidates the preceding exact recovery snapshot', t => {
  const f = fixture(t), initial = f.store.inspectRecovery(f.lease.id)
  const writer = f.lease.beginTool('install')
  assert.throws(() => initial.assertCurrent(), ownershipError)
  const pending = f.store.inspectRecovery(f.lease.id)
  assert.equal(pending.activity.tools[0]?.phase, 'pending'); pending.assertCurrent()
  writer.spawned(12345)
  assert.throws(() => pending.assertCurrent(), ownershipError)
  const running = f.store.inspectRecovery(f.lease.id)
  assert.equal(running.activity.tools[0]?.phase, 'running'); running.assertCurrent()
  writer.stopped()
  assert.throws(() => running.assertCurrent(), ownershipError)
  const stopped = f.store.inspectRecovery(f.lease.id)
  assert.equal(stopped.activity.tools[0]?.phase, 'stopped'); stopped.assertCurrent()
  f.lease.release()
  assert.throws(() => stopped.assertCurrent(), ownershipError)
  const released = f.store.inspectRecovery(f.lease.id)
  assert.equal(released.activity.state, 'released'); released.assertCurrent()
})

test('deleted or malformed journal receipts cannot produce a recovery snapshot', t => {
  const f = fixture(t), writer = f.lease.beginTool('build'); writer.spawned(12345); writer.stopped(); f.lease.release()
  const stoppedPath = join(f.entry, 'tool-1-stopped.json'), saved = readFileSync(stoppedPath)
  rmSync(stoppedPath)
  assert.throws(() => f.store.inspectRecovery(f.lease.id), ownershipError)
  assert.deepEqual(f.store.readActivity(f.lease.id), { state: 'unknown', tools: [] })
  writeFileSync(stoppedPath, saved, { mode: 0o600 })
  const live = f.store.inspectRecovery(f.lease.id)
  const intentPath = join(f.entry, 'tool-1-intent.json'), intent = JSON.parse(readFileSync(intentPath, 'utf8')) as Record<string, unknown>
  const reordered = Buffer.from(`${JSON.stringify({ event: intent.event, stage: intent.stage, id: intent.id, workspace: intent.workspace, namespace: intent.namespace, kind: intent.kind, version: intent.version })}\n`)
  writeFileSync(intentPath, reordered)
  assert.deepEqual(f.store.readActivity(f.lease.id), live.activity, 'Property order does not change the public activity projection')
  assert.throws(() => live.assertCurrent(), ownershipError, 'A semantically equal but byte-different event must retire a pinned snapshot')
  assert.notEqual(f.store.inspectRecovery(f.lease.id).activityDigest, live.activityDigest)
  assert.deepEqual(readFileSync(intentPath), reordered)
})

test('advisory readiness across an awaited presence check cannot keep changed activity current', async t => {
  const f = fixture(t), snapshot = f.store.inspectRecovery(f.lease.id)
  const status = await classifyUserRaycastBuildRecovery({ ownerPid: snapshot.info.ownerPid, activity: snapshot.activity, probe: async (): Promise<'absent'> => {
    await new Promise<void>(resolve => setImmediate(resolve))
    const writer = f.lease.beginTool('build'); writer.notStarted()
    return 'absent'
  } })
  assert.equal(status, 'ready', 'The classifier reports only the snapshot it was given')
  assert.throws(() => snapshot.assertCurrent(), ownershipError)
  assert.equal(f.store.readActivity(f.lease.id).tools[0]?.phase, 'not-started')
})

test('paired base edits, unmatched marker bytes, namespace replacement and workspace replacement all retire the snapshot', t => {
  const f = fixture(t), inspected = f.store.inspectRecovery(f.lease.id), identityPath = join(f.entry, 'identity.json')
  const info = JSON.parse(readFileSync(identityPath, 'utf8')) as Record<string, unknown>
  info.title = 'Recovery Inspection FixturE'
  const changed = Buffer.from(`${JSON.stringify(info)}\n`)
  assert.equal(changed.length, readFileSync(identityPath).length)
  writeFileSync(identityPath, changed); writeFileSync(f.marker, changed)
  assert.throws(() => inspected.assertCurrent(), ownershipError)

  const g = fixture(t), old = g.store.inspectRecovery(g.lease.id), marker = readFileSync(g.marker)
  writeFileSync(g.marker, Buffer.from(marker.toString('utf8').replace('Recovery Inspection Fixture', 'Recovery Inspection Ficturz')))
  assert.throws(() => old.assertCurrent(), ownershipError)

  const h = fixture(t), namespacePin = h.store.inspectRecovery(h.lease.id), registryPath = join(h.root, 'registry'), savedRegistry = join(h.root, 'saved-registry')
  renameSync(registryPath, savedRegistry)
  assert.throws(() => namespacePin.assertCurrent(), ownershipError)
  assert.equal(readFileSync(join(savedRegistry, 'entries', h.lease.id, 'identity.json')).length > 0, true)

  const j = fixture(t), rootPin = j.store.inspectRecovery(j.lease.id), savedWorkspace = join(j.root, 'saved-workspace'), outside = join(j.root, 'outside')
  mkdirSync(outside, { mode: 0o700 }); writeFileSync(join(outside, 'canary'), 'do not follow')
  renameSync(j.lease.workspace, savedWorkspace); symlinkSync(outside, j.lease.workspace)
  assert.throws(() => rootPin.assertCurrent(), ownershipError)
  assert.equal(readFileSync(join(outside, 'canary'), 'utf8'), 'do not follow')
})

test('malformed IDs and absent registries fail without creating inspection state', t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-recovery-missing-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const temporaryRoot = join(root, 'temporary'), registryRoot = join(root, 'registry')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid })
  for (const id of ['', 'A'.repeat(32), 'a'.repeat(31), 'a'.repeat(33), '../' + 'a'.repeat(29), null, 1]) {
    assert.throws(() => store.inspectRecovery(id as never), ownershipError)
  }
  assert.equal(existsSync(registryRoot), false)
  assert.equal(lstatSync(temporaryRoot).isDirectory(), true)
  assert.throws(() => store.inspectRecovery('a'.repeat(32)), ownershipError)
  assert.equal(lstatSync(root).isDirectory(), true)
})
