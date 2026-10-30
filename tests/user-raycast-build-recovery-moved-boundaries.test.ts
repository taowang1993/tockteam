import assert from 'node:assert/strict'
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

const refused = /Build workspace ownership changed or is unavailable/u
function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-recovery-moved-boundary-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid })
  const lease = store.create({ digest: 'b'.repeat(64), command: 'run', title: 'Moved Boundary Fixture' }); lease.release()
  const claim = store.claimRecovery(store.inspectRecovery(lease.id)), actor = claim.beginActor(); actor.spawned(12345)
  const original = store.inspectRecoveryActor(lease.id, claim.nonce), originalParent = dirname(lease.workspace)
  const parent = join(originalParent, `tockteam-raycast-quarantine-v1-${lease.id}-${actor.id}`)
  mkdirSync(parent, { mode: 0o700 })
  const stat = lstatSync(parent, { bigint: true }), proof = { dev: String(stat.dev), ino: String(stat.ino), birth: String(stat.birthtimeNs), uid: String(stat.uid), mode: String(stat.mode) }
  const placement = { parent, proof }, movedPath = join(parent, 'workspace')
  return { root, registryRoot, store, lease, claim, actor, original, originalParent, placement, movedPath }
}

test('moved assertions retain the original temporary parent identity when old-path absence is ambiguous', t => {
  const f = fixture(t)
  renameSync(f.lease.workspace, f.movedPath)
  const moved = f.store.inspectMovedRecoveryActor(f.original, f.placement)
  const displaced = join(f.root, 'displaced-parent')
  renameSync(f.originalParent, displaced); mkdirSync(f.originalParent, { mode: 0o700 })
  writeFileSync(join(f.originalParent, 'canary'), 'new parent must remain')
  assert.throws(() => moved.assertCurrent(), refused)
  assert.throws(() => f.store.inspectMovedRecoveryActor(f.original, f.placement), refused)
  assert.equal(readFileSync(join(f.originalParent, 'canary'), 'utf8'), 'new parent must remain')
  assert.equal(readFileSync(join(displaced, f.placement.parent.slice(f.originalParent.length + 1), 'workspace', '.tockteam-build-workspace.json')).length > 0, true)
})

test('original and moved admissions retain marker file identities across identical-byte replacements', t => {
  for (const when of ['before-move', 'after-move', 'after-binding']) {
    const f = fixture(t), originalMarker = join(f.lease.workspace, '.tockteam-build-workspace.json')
    const replace = (path: string) => { const bytes = readFileSync(path); renameSync(path, join(f.root, 'displaced-marker')); writeFileSync(path, bytes, { mode: 0o600 }); return bytes }
    if (when === 'before-move') {
      const bytes = replace(originalMarker)
      assert.throws(() => f.original.assertCurrent(), refused)
      renameSync(f.lease.workspace, f.movedPath)
      assert.throws(() => f.store.inspectMovedRecoveryActor(f.original, f.placement), refused)
      assert.deepEqual(readFileSync(join(f.movedPath, '.tockteam-build-workspace.json')), bytes)
    } else {
      renameSync(f.lease.workspace, f.movedPath)
      const moved = when === 'after-binding' ? f.store.inspectMovedRecoveryActor(f.original, f.placement) : undefined
      const bytes = replace(join(f.movedPath, '.tockteam-build-workspace.json'))
      assert.throws(() => moved ? moved.assertCurrent() : f.store.inspectMovedRecoveryActor(f.original, f.placement), refused)
      assert.deepEqual(readFileSync(join(f.movedPath, '.tockteam-build-workspace.json')), bytes)
    }
  }
})

test('identical claim or actor-file replacements cannot rebind an old running admission', t => {
  for (const actorFile of [false, true]) {
    const f = fixture(t)
    renameSync(f.lease.workspace, f.movedPath)
    const path = actorFile ? join(f.registryRoot, `recovery-actor-${f.lease.id}`, 'started.json') : join(f.registryRoot, `recovery-claim-${f.lease.id}.json`)
    const bytes = readFileSync(path); renameSync(path, join(f.root, 'displaced-evidence')); writeFileSync(path, bytes, { mode: 0o600 })
    assert.throws(() => f.store.inspectMovedRecoveryActor(f.original, f.placement), refused)
    assert.deepEqual(readFileSync(path), bytes)
  }
})

test('ordinary readers ignore extra relocation arguments and never adopt the moved root', t => {
  const f = fixture(t)
  renameSync(f.lease.workspace, f.movedPath)
  f.store.inspectMovedRecoveryActor(f.original, f.placement).assertCurrent()
  for (const method of [f.store.read, f.store.inspect, f.store.inspectRecovery, f.store.readActivity])
    assert.throws(() => Reflect.apply(method, undefined, [f.lease.id, { ...f.placement, actorId: f.actor.id }]), refused)
  assert.throws(() => Reflect.apply(f.store.inspectRecoveryActor, undefined, [f.lease.id, f.claim.nonce, { ...f.placement, actorId: f.actor.id }]), refused)
})

test('placement input is copied without evaluating accessors or retaining mutable caller proofs', t => {
  const f = fixture(t)
  renameSync(f.lease.workspace, f.movedPath)
  let reads = 0
  const accessor = Object.defineProperty({ proof: f.placement.proof }, 'parent', { enumerable: true, get() { reads++; return f.placement.parent } })
  assert.throws(() => f.store.inspectMovedRecoveryActor(f.original, accessor as never), refused); assert.equal(reads, 0)
  const moved = f.store.inspectMovedRecoveryActor(f.original, f.placement)
  f.placement.parent = join(f.root, 'unrelated'); f.placement.proof.ino = '0'
  moved.assertCurrent()
})

test('replaced quarantine parents and roots preserve both displaced data and new canaries', t => {
  for (const parentReplaced of [false, true]) {
    const f = fixture(t)
    renameSync(f.lease.workspace, f.movedPath)
    const moved = f.store.inspectMovedRecoveryActor(f.original, f.placement)
    const selected = parentReplaced ? f.placement.parent : f.movedPath, displaced = join(f.root, 'displaced')
    renameSync(selected, displaced); mkdirSync(selected, { mode: 0o700 })
    const canary = join(selected, 'canary'); writeFileSync(canary, 'keep replacement')
    assert.throws(() => moved.assertCurrent(), refused)
    assert.throws(() => f.store.inspectMovedRecoveryActor(f.original, f.placement), refused)
    assert.equal(readFileSync(canary, 'utf8'), 'keep replacement')
    const marker = join(displaced, ...(parentReplaced ? ['workspace'] : []), '.tockteam-build-workspace.json')
    assert.ok(readFileSync(marker).length > 0)
  }
})

test('incomplete fixture moves cannot be inferred from source absence or a matching parent name', t => {
  for (const renamed of [false, true]) {
    const f = fixture(t), marker = '.tockteam-build-workspace.json'
    const path = renamed ? join(f.placement.parent, 'partial') : f.lease.workspace
    if (renamed) renameSync(f.lease.workspace, path)
    const bytes = readFileSync(join(path, marker))
    assert.throws(() => f.store.inspectMovedRecoveryActor(f.original, f.placement), refused)
    assert.deepEqual(readFileSync(join(path, marker)), bytes)
  }
})
