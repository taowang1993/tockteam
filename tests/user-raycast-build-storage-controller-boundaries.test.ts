import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { createUserRaycastBuildStorageController } from '../src/user-raycast-build-storage-controller.ts'
import type { UserRaycastBuildStorageOwner } from '../src/user-raycast-build-storage-owner.ts'
import type { UserRaycastBuildRecoveryOwner } from '../src/user-raycast-build-recovery-owner.ts'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

let sequence = 0
function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (error: unknown) => void
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}
function fixture(t: TestContext, released = true) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'tockteam-build-storage-controller-boundary-')))
  let controller: ReturnType<typeof createUserRaycastBuildStorageController> | undefined
  t.after(async () => { await controller?.close().catch(() => {}); rmSync(root, { recursive: true, force: true }) })
  const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid,
    randomId: () => (++sequence).toString(16).padStart(32, '0') })
  const lease = store.create({ digest: 'd'.repeat(64), command: 'build', title: 'Controller Boundary Fixture' })
  if (released) lease.release()
  const context = { isCurrent: () => true }
  const makeController = (options: {
    probe?: (query: Readonly<{ pid: number; group: boolean }>) => 'absent' | 'present' | 'unknown' | Promise<'absent' | 'present' | 'unknown'>
    buildBusy?: () => boolean
    measurement?: () => UserRaycastBuildStorageOwner
    recovery?: () => UserRaycastBuildRecoveryOwner
  } = {}) => {
    controller = createUserRaycastBuildStorageController({ store, probe: options.probe ?? (() => 'absent'),
      buildBusy: options.buildBusy ?? (() => false),
      createMeasurementOwner: options.measurement ?? (() => fakeMeasurementOwner()),
      createRecoveryOwner: options.recovery ?? (() => fakeRecoveryOwner()),
    })
    return controller
  }
  return { root, registryRoot, temporaryRoot, store, lease, context, makeController, controller: () => controller }
}
function fakeMeasurementOwner(methods: Partial<UserRaycastBuildStorageOwner> = {}): UserRaycastBuildStorageOwner {
  return { measure: async ids => Object.freeze(ids.map(id => Object.freeze({ id, state: 'limited' as const }))), close: async () => {}, ...methods }
}
function fakeRecoveryOwner(methods: Partial<UserRaycastBuildRecoveryOwner> = {}): UserRaycastBuildRecoveryOwner {
  return { admit: async () => { throw Error('Unused admission path') }, remove: async () => { throw Error('No removal behavior configured') }, close: async () => {}, ...methods }
}
const refused = /unavailable|busy|changed|canceled|unknown|ownership|Invalid/u

test('build activity blocks removal before claim or owner creation', async t => {
  const f = fixture(t); let recoveryFactories = 0
  const controller = f.makeController({ buildBusy: () => true, recovery: () => { recoveryFactories++; return fakeRecoveryOwner() } })
  await assert.rejects(controller.remove(f.context, f.lease.id), refused)
  assert.equal(recoveryFactories, 0)
  assert.equal(f.store.read(f.lease.id).id, f.lease.id)
  assert.equal(controller.busy, false)
})

test('present or unknown owner probes preserve the record without creating a recovery owner', async t => {
  for (const state of ['present', 'unknown'] as const) {
    const f = fixture(t, false); let recoveryFactories = 0, probes = 0
    const controller = f.makeController({ probe: () => { probes++; return state }, recovery: () => { recoveryFactories++; return fakeRecoveryOwner() } })
    await assert.rejects(controller.remove(f.context, f.lease.id), refused)
    assert.ok(probes > 0)
    assert.equal(recoveryFactories, 0)
    assert.equal(f.store.read(f.lease.id).id, f.lease.id)
    assert.equal(controller.busy, false)
  }
})

test('a changed record while the local presence probe is pending is rechecked before claim', async t => {
  const f = fixture(t, false), entered = deferred<void>(), finishProbe = deferred<'absent'>()
  let recoveryFactories = 0
  const controller = f.makeController({ probe: () => { entered.resolve(); return finishProbe.promise },
    recovery: () => { recoveryFactories++; return fakeRecoveryOwner() } })
  const removal = controller.remove(f.context, f.lease.id)
  await entered.promise
  writeFileSync(join(f.lease.workspace, '.tockteam-build-workspace.json'), 'changed during probe')
  finishProbe.resolve('absent')
  await assert.rejects(removal, refused)
  assert.equal(recoveryFactories, 0)
  assert.equal(controller.busy, false)
})

test('the operation reservation is synchronous and measure snapshots IDs until owner close completes', async t => {
  const f = fixture(t), entered = deferred<void>(), finishMeasure = deferred<readonly { id: string; state: 'limited' }[]>(),
    enteredClose = deferred<void>(), finishClose = deferred<void>()
  let received: readonly string[] = []
  const controller = f.makeController({ measurement: () => fakeMeasurementOwner({
    measure: async ids => { received = [...ids]; entered.resolve(); return finishMeasure.promise },
    close: async () => { enteredClose.resolve(); await finishClose.promise },
  }) })
  const ids = [f.lease.id]
  const measurement = controller.measure(f.context, ids)
  assert.equal(controller.busy, true)
  ids[0] = 'f'.repeat(32)
  await entered.promise
  await assert.rejects(controller.list(f.context), refused)
  finishMeasure.resolve([{ id: f.lease.id, state: 'limited' }])
  await enteredClose.promise
  let settled = false; void measurement.then(() => { settled = true }, () => { settled = true })
  await Promise.resolve(); assert.equal(settled, false)
  assert.equal(controller.busy, true)
  finishClose.resolve()
  assert.deepEqual(await measurement, [{ id: f.lease.id, state: 'limited' }])
  assert.deepEqual(received, [f.lease.id])
  assert.equal(controller.busy, false)
})

test('malformed measure selectors reject without constructing a worker owner or running getters', async t => {
  const f = fixture(t); let factories = 0, reads = 0
  const controller = f.makeController({ measurement: () => { factories++; return fakeMeasurementOwner() } })
  const accessor = Object.defineProperty([f.lease.id], 0, { enumerable: true, get() { reads++; return f.lease.id } })
  await assert.rejects(controller.measure(f.context, accessor), refused)
  await assert.rejects(controller.measure(f.context, []), refused)
  await assert.rejects(controller.measure(f.context, [f.lease.id, f.lease.id]), refused)
  assert.equal(reads, 0); assert.equal(factories, 0)
})

test('close aborts a pending presence classification without creating a recovery worker', async t => {
  const f = fixture(t, false), entered = deferred<void>(), lateProbe = deferred<'absent'>()
  let factories = 0
  const controller = f.makeController({ probe: () => { entered.resolve(); return lateProbe.promise }, recovery: () => { factories++; return fakeRecoveryOwner() } })
  const removal = controller.remove(f.context, f.lease.id), rejected = assert.rejects(removal, refused)
  await entered.promise
  await controller.close()
  lateProbe.resolve('absent')
  await rejected
  assert.equal(factories, 0); assert.equal(controller.busy, false)
})

test('confirmed removal retires its metadata and waits for owner disposal before publishing', async t => {
  const f = fixture(t), closing = deferred<void>(), enteredClose = deferred<void>()
  let ownerCloses = 0
  const controller = f.makeController({ recovery: () => fakeRecoveryOwner({
    remove: async claim => {
      const actor = claim.beginActor(); actor.spawned(23456); actor.stopped()
      rmSync(f.lease.workspace, { recursive: true })
      return { id: claim.id, actorId: actor.id, state: 'removed' }
    },
    close: async () => { ownerCloses++; enteredClose.resolve(); await closing.promise },
  }) })
  const removal = controller.remove(f.context, f.lease.id)
  await enteredClose.promise
  assert.equal(controller.busy, true)
  assert.equal(existsSync(join(f.registryRoot, 'entries', f.lease.id)), false, 'The trusted removed result already confirms actual-child closure')
  let settled = false; void removal.then(() => { settled = true }, () => { settled = true })
  await Promise.resolve(); assert.equal(settled, false)
  closing.resolve()
  assert.deepEqual(await removal, { id: f.lease.id, state: 'removed' })
  assert.equal(ownerCloses, 1); assert.equal(f.controller()!.busy, false)
  assert.throws(() => f.store.read(f.lease.id), refused)
})

test('failed owner close retains global busy state until controller close retries it', async t => {
  const f = fixture(t)
  let closes = 0
  const controller = f.makeController({ recovery: () => fakeRecoveryOwner({
    remove: async claim => {
      const actor = claim.beginActor(); actor.spawned(23456); actor.stopped(); rmSync(f.lease.workspace, { recursive: true })
      return { id: claim.id, actorId: actor.id, state: 'removed' }
    },
    close: async () => { if (++closes === 1) throw Error('Fixture close is uncertain') },
  }) })
  await assert.rejects(controller.remove(f.context, f.lease.id), /Fixture close is uncertain/u)
  assert.equal(controller.busy, true)
  await assert.rejects(controller.list(f.context), refused)
  assert.equal(existsSync(join(f.registryRoot, 'entries', f.lease.id)), false, 'Confirmed metadata retirement finishes even if later owner disposal fails')
  await controller.close()
  assert.equal(closes, 2)
  assert.equal(controller.busy, false)
})

test('a preserved removal cancels its claim and retains original workspace metadata', async t => {
  const f = fixture(t)
  const controller = f.makeController({ recovery: () => fakeRecoveryOwner({
    remove: async claim => {
      const actor = claim.beginActor(); actor.spawned(23456); actor.stopped()
      return { id: claim.id, actorId: actor.id, state: 'preserved', reason: 'limited' }
    },
  }) })
  const result = await controller.remove(f.context, f.lease.id)
  assert.deepEqual(result, { id: f.lease.id, state: 'preserved', reason: 'limited' })
  assert.equal(f.store.read(f.lease.id).id, f.lease.id)
  assert.equal(readFileSync(join(f.lease.workspace, '.tockteam-build-workspace.json')).length > 0, true)
  assert.equal(controller.busy, false)
})

test('stale caller after confirmed removal rejects projection but still retires the exact metadata', async t => {
  const f = fixture(t), current = { value: true }, context = { isCurrent: () => current.value }
  const controller = f.makeController({ recovery: () => fakeRecoveryOwner({
    remove: async claim => {
      const actor = claim.beginActor(); actor.spawned(23456); actor.stopped()
      rmSync(f.lease.workspace, { recursive: true }); current.value = false
      return { id: claim.id, actorId: actor.id, state: 'removed' }
    },
  }) })
  await assert.rejects(controller.remove(context, f.lease.id), refused)
  assert.equal(existsSync(join(f.registryRoot, 'entries', f.lease.id)), false)
  assert.equal(existsSync(join(f.registryRoot, `recovery-claim-${f.lease.id}.json`)), false)
  assert.equal(existsSync(join(f.registryRoot, `recovery-actor-${f.lease.id}`)), false)
})

test('an existing retained claim blocks this ID without creating another recovery owner', async t => {
  const f = fixture(t); let factories = 0
  const held = f.store.claimRecovery(f.store.inspectRecovery(f.lease.id))
  const controller = f.makeController({ recovery: () => { factories++; return fakeRecoveryOwner() } })
  await assert.rejects(controller.remove(f.context, f.lease.id), refused)
  assert.equal(factories, 0)
  assert.equal(f.store.read(f.lease.id).id, f.lease.id)
  held.cancel()
})
