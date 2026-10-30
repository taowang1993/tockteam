import assert from 'node:assert/strict'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

const refused = /Build workspace ownership changed or is unavailable/u
let sequence = 0
function movedFixture(t: import('node:test').TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-recovery-moved-extra-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid,
    randomId: () => (++sequence).toString(16).padStart(32, '0') })
  const lease = store.create({ digest: 'c'.repeat(64), command: 'run', title: 'Moved Admission Boundary' }); lease.release()
  const claim = store.claimRecovery(store.inspectRecovery(lease.id)), actor = claim.beginActor(); actor.spawned(45678)
  const original = store.inspectRecoveryActor(lease.id, claim.nonce), originalParent = dirname(lease.workspace)
  const parent = join(originalParent, `tockteam-raycast-quarantine-v1-${lease.id}-${actor.id}`)
  mkdirSync(parent, { mode: 0o700 })
  const stat = lstatSync(parent, { bigint: true }), proof = { dev: String(stat.dev), ino: String(stat.ino), birth: String(stat.birthtimeNs), uid: String(stat.uid), mode: String(stat.mode) }
  const placement = { parent, proof }, movedPath = join(parent, 'workspace')
  renameSync(lease.workspace, movedPath)
  return { root, registryRoot, store, lease, claim, actor, original, originalParent, placement, movedPath }
}

test('a same-store running admission can verify its exact moved root while ordinary readers refuse it', t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-recovery-moved-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid })
  const lease = store.create({ digest: 'a'.repeat(64), command: 'run', title: 'Moved Root Fixture' }); lease.release()
  const claim = store.claimRecovery(store.inspectRecovery(lease.id)), actor = claim.beginActor(); actor.spawned(12345)
  const original = store.inspectRecoveryActor(lease.id, claim.nonce)
  writeFileSync(join(lease.workspace, 'canary'), 'preserve')
  const parent = join(dirname(lease.workspace), `tockteam-raycast-quarantine-v1-${lease.id}-${actor.id}`)
  mkdirSync(parent, { mode: 0o700 })
  const stat = lstatSync(parent, { bigint: true }), proof = Object.freeze({ dev: String(stat.dev), ino: String(stat.ino), birth: String(stat.birthtimeNs), uid: String(stat.uid), mode: String(stat.mode) })
  const movedPath = join(parent, 'workspace')
  renameSync(lease.workspace, movedPath)
  assert.throws(() => original.assertCurrent(), /ownership changed/u)
  assert.throws(() => store.read(lease.id), /ownership changed/u)
  const moved = store.inspectMovedRecoveryActor(original, { parent, proof })
  assert.equal(moved.info.workspace, movedPath); assert.deepEqual(moved.pin, original.pin)
  moved.assertCurrent(); assert.equal(readFileSync(join(movedPath, 'canary'), 'utf8'), 'preserve')
  assert.ok(Object.isFrozen(moved) && Object.isFrozen(moved.pin))
  actor.stopped(); claim.cancel()
})

test('a reappearing original path, including a dangling link, invalidates a bound moved admission', t => {
  for (const dangling of [false, true]) {
    const f = movedFixture(t), moved = f.store.inspectMovedRecoveryActor(f.original, f.placement)
    if (dangling) symlinkSync(join(f.root, 'absent-target'), f.lease.workspace)
    else { mkdirSync(f.lease.workspace, { mode: 0o700 }); writeFileSync(join(f.lease.workspace, 'canary'), 'keep') }
    assert.throws(() => moved.assertCurrent(), refused)
    assert.throws(() => f.store.inspectMovedRecoveryActor(f.original, f.placement), refused)
    if (!dangling) assert.equal(readFileSync(join(f.lease.workspace, 'canary'), 'utf8'), 'keep')
  }
})

test('foreign stores, copied admissions, pending and retired admissions cannot authorize relocation', t => {
  const f = movedFixture(t)
  assert.throws(() => f.store.inspectMovedRecoveryActor({ ...f.original }, f.placement), refused)
  assert.throws(() => f.store.inspectMovedRecoveryActor(f.original, { ...f.placement, proof: { ...f.placement.proof, ino: '0' } }), refused)
  assert.throws(() => f.store.inspectMovedRecoveryActor(f.original, { ...f.placement, proof: { ...f.placement.proof, dev: '0' } }), refused)
  const foreign = createUserRaycastBuildWorkspaceStore({ registryRoot: join(f.root, 'registry'), temporaryRoot: join(f.root, 'temporary'), ownerPid: process.pid })
  assert.throws(() => foreign.inspectMovedRecoveryActor(f.original, f.placement), refused)
  assert.throws(() => f.store.inspectMovedRecoveryActor(f.original, { ...f.placement, parent: join(f.root, 'wrong-parent') }), refused)

  // A pending actor has no relocation authority, even with the exact expected placement.
  const pendingRoot = mkdtempSync(join(tmpdir(), 'tockteam-recovery-moved-pending-'))
  t.after(() => rmSync(pendingRoot, { recursive: true, force: true }))
  const registryRoot = join(pendingRoot, 'registry'), temporaryRoot = join(pendingRoot, 'temporary')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const pendingStore = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid, randomId: () => (++sequence).toString(16).padStart(32, '0') })
  const lease = pendingStore.create({ digest: 'd'.repeat(64), command: 'run', title: 'Pending Moved Fixture' }); lease.release()
  const claim = pendingStore.claimRecovery(pendingStore.inspectRecovery(lease.id)), pendingActor = claim.beginActor()
  const pendingAdmission = pendingStore.inspectRecoveryActor(lease.id, claim.nonce)
  const parent = join(dirname(lease.workspace), `tockteam-raycast-quarantine-v1-${lease.id}-${pendingActor.id}`)
  mkdirSync(parent, { mode: 0o700 })
  const stat = lstatSync(parent, { bigint: true }), proof = { dev: String(stat.dev), ino: String(stat.ino), birth: String(stat.birthtimeNs), uid: String(stat.uid), mode: String(stat.mode) }
  renameSync(lease.workspace, join(parent, 'workspace'))
  assert.throws(() => pendingStore.inspectMovedRecoveryActor(pendingAdmission, { parent, proof }), refused)
  pendingActor.notStarted(); claim.cancel()

  const retired = movedFixture(t)
  retired.actor.stopped(); retired.claim.cancel()
  assert.throws(() => retired.store.inspectMovedRecoveryActor(retired.original, retired.placement), refused)
})

test('relocation parent must be the exact private directory and contain only the moved workspace', t => {
  const wrongName = movedFixture(t)
  const wrong = join(wrongName.originalParent, `wrong-${wrongName.lease.id}-${wrongName.actor.id}`)
  mkdirSync(wrong, { mode: 0o700 })
  const wrongStat = lstatSync(wrong, { bigint: true })
  const wrongProof = { dev: String(wrongStat.dev), ino: String(wrongStat.ino), birth: String(wrongStat.birthtimeNs), uid: String(wrongStat.uid), mode: String(wrongStat.mode) }
  assert.throws(() => wrongName.store.inspectMovedRecoveryActor(wrongName.original, { parent: wrong, proof: wrongProof }), refused)

  const extra = movedFixture(t)
  writeFileSync(join(extra.placement.parent, 'unowned-canary'), 'preserve')
  assert.throws(() => extra.store.inspectMovedRecoveryActor(extra.original, extra.placement), refused)
  assert.equal(readFileSync(join(extra.placement.parent, 'unowned-canary'), 'utf8'), 'preserve')

  const mode = movedFixture(t)
  chmodSync(mode.placement.parent, 0o755)
  assert.throws(() => mode.store.inspectMovedRecoveryActor(mode.original, mode.placement), refused)
})

test('a moved admission cannot be rebound as a new original and namespace changes remain visible', t => {
  const f = movedFixture(t), moved = f.store.inspectMovedRecoveryActor(f.original, f.placement)
  assert.throws(() => f.store.inspectMovedRecoveryActor(moved, f.placement), refused)
  const namespace = join(f.registryRoot, 'identity.json')
  writeFileSync(namespace, Buffer.concat([readFileSync(namespace), Buffer.from('tamper')]))
  assert.throws(() => moved.assertCurrent(), refused)
  assert.throws(() => f.store.inspectMovedRecoveryActor(f.original, f.placement), refused)
  assert.ok(existsSync(f.movedPath))
})
