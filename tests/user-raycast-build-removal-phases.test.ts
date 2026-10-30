import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

const refused = /Build workspace ownership changed or is unavailable/u
const markerName = '.tockteam-build-workspace.json'
type MovedAdmission = Readonly<{ info: unknown; pin: unknown; actor: unknown; assertCurrent(): void }>
type RemovalGuard = Readonly<{
  assertOriginal(): void
  moved(): MovedAdmission
  markerReady(): Readonly<{ path: string; proof: unknown }>
  empty(): void
  rootRemoved(): void
  parentRemoved(): void
  assertCurrent(): void
}>
type RemovalStore = Readonly<{
  beginRecoveryRemoval(original: object, placement: object): RemovalGuard
}>

let sequence = 0
function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-recovery-removal-phases-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid,
    randomId: () => (++sequence).toString(16).padStart(32, '0') })
  const lease = store.create({ digest: 'a'.repeat(64), command: 'build', title: 'Removal Phase Fixture' })
  lease.release()
  const claim = store.claimRecovery(store.inspectRecovery(lease.id)), actor = claim.beginActor()
  actor.spawned(45_678)
  const original = store.inspectRecoveryActor(lease.id, claim.nonce)
  const parent = join(dirname(lease.workspace), `tockteam-raycast-quarantine-v1-${lease.id}-${actor.id}`)
  mkdirSync(parent, { mode: 0o700 })
  const stat = lstatSync(parent, { bigint: true })
  const proof = { dev: String(stat.dev), ino: String(stat.ino), birth: String(stat.birthtimeNs), uid: String(stat.uid), mode: String(stat.mode) }
  const placement = { parent, proof }
  const movedPath = join(parent, 'workspace')
  const begin = (admission: object = original) => Reflect.apply((store as unknown as RemovalStore).beginRecoveryRemoval, store, [admission, placement]) as RemovalGuard
  return { root, registryRoot, temporaryRoot, store, lease, claim, actor, original, placement, parent, movedPath, begin }
}

test('a recovery-removal guard begins from the original running admission before any move', t => {
  const f = fixture(t)
  const beginRecoveryRemoval = (f.store as unknown as { beginRecoveryRemoval?: unknown }).beginRecoveryRemoval
  assert.ok(typeof beginRecoveryRemoval === 'function', 'the workspace store should expose the removal phase guard')
  const guard = Reflect.apply(beginRecoveryRemoval, f.store, [f.original, f.placement]) as RemovalGuard
  assert.ok(Object.isFrozen(guard))
  guard.assertOriginal(); guard.assertCurrent()
})

test('phase guard is monotonic, idempotent at its current phase, and never deletes fixture data', t => {
  const f = fixture(t), guard = f.begin(), canary = join(f.lease.workspace, 'canary')
  writeFileSync(canary, 'retain until the caller removes it')
  const before = readdirSync(f.lease.workspace).sort()
  assert.throws(() => guard.moved(), refused)
  assert.throws(() => guard.markerReady(), refused)
  assert.deepEqual(readdirSync(f.lease.workspace).sort(), before)
  guard.assertOriginal()

  renameSync(f.lease.workspace, f.movedPath)
  const moved = guard.moved()
  assert.ok(Object.isFrozen(moved)); moved.assertCurrent()
  const repeated = guard.moved()
  assert.deepEqual({ info: repeated.info, pin: repeated.pin, actor: repeated.actor }, { info: moved.info, pin: moved.pin, actor: moved.actor },
    'repeating the current phase returns an equivalent bound admission')
  assert.throws(() => guard.assertOriginal(), refused)
  assert.throws(() => guard.empty(), refused)
  assert.equal(readFileSync(join(f.movedPath, 'canary'), 'utf8'), 'retain until the caller removes it')
})

test('marker-last removal verifies the original marker before each caller-owned phase', t => {
  const f = fixture(t), guard = f.begin(), originalMarker = join(f.lease.workspace, markerName)
  const markerBytes = readFileSync(originalMarker)
  renameSync(f.lease.workspace, f.movedPath)
  const moved = guard.moved(); moved.assertCurrent()
  assert.throws(() => guard.empty(), refused)
  assert.deepEqual(readFileSync(join(f.movedPath, markerName)), markerBytes)

  const markerReady = guard.markerReady()
  assert.ok(Object.isFrozen(markerReady)); assert.equal(markerReady.path, join(f.movedPath, markerName))
  assert.deepEqual(readFileSync(markerReady.path), markerBytes)
  assert.deepEqual(guard.markerReady(), markerReady)
  unlinkSync(markerReady.path)
  guard.empty()
  assert.deepEqual(readdirSync(f.movedPath), [])
  rmdirSync(f.movedPath); guard.rootRemoved()
  assert.equal(existsSync(f.movedPath), false)
  rmdirSync(f.parent); guard.parentRemoved()
  assert.equal(existsSync(f.parent), false)
  guard.assertCurrent()
})

test('each phase rejects skips, stale original snapshots, and copied or foreign admissions', t => {
  const f = fixture(t), guard = f.begin()
  const copied = { ...f.original }
  assert.throws(() => f.begin(copied), refused)
  assert.throws(() => f.begin({ ...f.original }), refused)
  assert.throws(() => Reflect.apply((f.store as unknown as RemovalStore).beginRecoveryRemoval, f.store, [{ ...f.original }, f.placement]), refused)
  assert.throws(() => guard.rootRemoved(), refused)
  assert.throws(() => guard.parentRemoved(), refused)

  renameSync(f.lease.workspace, f.movedPath)
  const moved = guard.moved()
  assert.throws(() => f.begin(), refused)
  moved.assertCurrent()
  assert.throws(() => guard.assertOriginal(), refused)
  const ready = guard.markerReady()
  unlinkSync(ready.path)
  guard.empty()
  assert.throws(() => guard.markerReady(), refused)
  assert.throws(() => guard.moved(), refused)
})

test('a nonempty or replaced quarantine parent and a forged placement proof are refused', t => {
  const occupied = fixture(t), occupiedGuard = occupied.begin()
  const canary = join(occupied.parent, 'unowned-canary')
  writeFileSync(canary, 'preserve')
  renameSync(occupied.lease.workspace, occupied.movedPath)
  assert.throws(() => occupiedGuard.moved(), refused)
  assert.equal(readFileSync(canary, 'utf8'), 'preserve')
  assert.equal(existsSync(occupied.movedPath), true)

  const forged = fixture(t), badPlacement = { ...forged.placement, proof: { ...forged.placement.proof, ino: '0' } }
  assert.throws(() => Reflect.apply((forged.store as unknown as RemovalStore).beginRecoveryRemoval, forged.store, [forged.original, badPlacement]), refused)
  assert.equal(existsSync(forged.lease.workspace), true)
})

test('initial guard cannot infer an already moved root, and original path reappearance is refused', t => {
  const f = fixture(t)
  renameSync(f.lease.workspace, f.movedPath)
  assert.throws(() => f.begin(), refused)
  renameSync(f.movedPath, f.lease.workspace)
  const guard = f.begin()
  renameSync(f.lease.workspace, f.movedPath); guard.moved()
  mkdirSync(f.lease.workspace, { mode: 0o700 })
  writeFileSync(join(f.lease.workspace, 'replacement-canary'), 'preserve')
  assert.throws(() => guard.assertCurrent(), refused)
  assert.equal(readFileSync(join(f.lease.workspace, 'replacement-canary'), 'utf8'), 'preserve')
  assert.equal(existsSync(join(f.movedPath, markerName)), true)
})

test('extra entries block empty and parent-removed confirmations without being touched', t => {
  const f = fixture(t), guard = f.begin()
  renameSync(f.lease.workspace, f.movedPath); guard.moved()
  const marker = guard.markerReady(); unlinkSync(marker.path)
  const rootCanary = join(f.movedPath, 'foreign-canary')
  writeFileSync(rootCanary, 'keep')
  assert.throws(() => guard.empty(), refused)
  assert.equal(readFileSync(rootCanary, 'utf8'), 'keep')
  unlinkSync(rootCanary); guard.empty()
  rmdirSync(f.movedPath); guard.rootRemoved()
  const parentCanary = join(f.parent, 'foreign-canary')
  writeFileSync(parentCanary, 'keep')
  assert.throws(() => guard.parentRemoved(), refused)
  assert.equal(readFileSync(parentCanary, 'utf8'), 'keep')
  unlinkSync(parentCanary); rmdirSync(f.parent); guard.parentRemoved()
})

test('replacement quarantine root or parent invalidates the phase guard and preserves replacement data', t => {
  for (const replaceParent of [false, true]) {
    const f = fixture(t), guard = f.begin()
    renameSync(f.lease.workspace, f.movedPath); guard.moved()
    const target = replaceParent ? f.parent : f.movedPath
    const displaced = join(f.root, replaceParent ? 'displaced-parent' : 'displaced-root')
    renameSync(target, displaced); mkdirSync(target, { mode: 0o700 })
    const canary = join(target, 'replacement-canary'); writeFileSync(canary, 'preserve')
    assert.throws(() => guard.assertCurrent(), refused)
    assert.equal(readFileSync(canary, 'utf8'), 'preserve')
    assert.ok(existsSync(join(displaced, replaceParent ? 'workspace' : markerName)))
  }
})

test('full original metadata remains pinned through moved and marker-ready phases', t => {
  const f = fixture(t), guard = f.begin()
  renameSync(f.lease.workspace, f.movedPath); guard.moved()
  const namespace = join(f.registryRoot, 'identity.json')
  writeFileSync(namespace, Buffer.concat([readFileSync(namespace), Buffer.from('tamper')]))
  assert.throws(() => guard.assertCurrent(), refused)
  assert.ok(existsSync(join(f.movedPath, markerName)))
})

test('byte-identical entry, claim, and actor-file replacements do not inherit the removal guard', t => {
  for (const [name, path] of [
    ['entry', (f: ReturnType<typeof fixture>) => join(f.registryRoot, 'entries', f.lease.id, 'identity.json')],
    ['claim', (f: ReturnType<typeof fixture>) => join(f.registryRoot, `recovery-claim-${f.lease.id}.json`)],
    ['actor', (f: ReturnType<typeof fixture>) => join(f.registryRoot, `recovery-actor-${f.lease.id}`, 'started.json')],
  ] as const) {
    const f = fixture(t), guard = f.begin(), selected = path(f), bytes = readFileSync(selected), displaced = join(f.root, `displaced-${name}`)
    renameSync(selected, displaced); writeFileSync(selected, bytes, { mode: 0o600 })
    assert.throws(() => guard.assertCurrent(), refused, name)
    assert.deepEqual(readFileSync(selected), bytes, `${name} replacement must remain untouched`)
    assert.deepEqual(readFileSync(displaced), bytes)
  }
})
