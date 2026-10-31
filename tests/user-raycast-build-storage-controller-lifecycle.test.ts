import assert from 'node:assert/strict'
import fs, { existsSync, fstatSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { createUserRaycastBuildStorageController } from '../src/user-raycast-build-storage-controller.ts'
import type { UserRaycastBuildRecoveryOwner } from '../src/user-raycast-build-recovery-owner.ts'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

const refused = /unavailable|busy|ownership|cleanup|retirement|Fixture/u
function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(yes => { resolve = yes })
  return { promise, resolve }
}
function fixture(t: TestContext, released = true) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'tockteam-storage-controller-lifecycle-')))
  let controller: ReturnType<typeof createUserRaycastBuildStorageController> | undefined
  t.after(async () => { await controller?.close(); rmSync(root, { recursive: true, force: true }) })
  const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid })
  const lease = store.create({ digest: 'f'.repeat(64), command: 'run', title: 'Controller Lifecycle Fixture' })
  if (released) lease.release()
  const context = { isCurrent: () => true }
  const create = (factory: () => UserRaycastBuildRecoveryOwner, overrides: Partial<Pick<Parameters<typeof createUserRaycastBuildStorageController>[0], 'probe' | 'buildBusy' | 'createMeasurementOwner'>> = {}) => {
    controller = createUserRaycastBuildStorageController({ store, probe: () => 'absent', buildBusy: () => false,
      createRecoveryOwner: factory, createMeasurementOwner: () => { throw Error('Unused measurement owner') },
      ...overrides,
    })
    return controller
  }
  return { root, registryRoot, temporaryRoot, store, lease, context, create, entry: join(registryRoot, 'entries', lease.id),
    actorDirectory: join(registryRoot, `recovery-actor-${lease.id}`), claimPath: join(registryRoot, `recovery-claim-${lease.id}.json`) }
}
const contents = (path: string) => readdirSync(path).sort().map(name => [name, readFileSync(join(path, name))])

test('failed unmoved cancellation never retries past a newly appeared holding path', async t => {
  for (const result of ['preserved', 'release'] as const) for (const retry of ['remove', 'close'] as const) await t.test(`${result} followed by ${retry}`, async t => {
    const f = fixture(t)
    let actorId = '', factories = 0
    const controller = f.create(() => {
      factories++
      return {
        admit: async () => { throw Error('Unused admission') }, close: async () => {},
        remove: async claim => {
          const actor = claim.beginActor(); actor.spawned(23456); actor.stopped(); actorId = actor.id
          if (result === 'release') throw Error('Fixture worker declined before any move')
          return { id: claim.id, actorId, state: 'preserved', reason: 'limited' }
        },
      }
    })
    const nativeUnlink = fs.unlinkSync
    let unlinks = 0
    try {
      fs.unlinkSync = path => {
        if (String(path).startsWith(f.actorDirectory + '/') && ++unlinks === 2) throw Error('Fixture actor cancellation interruption')
        nativeUnlink(path)
      }
      syncBuiltinESMExports()
      await assert.rejects(controller.remove(f.context, f.lease.id), refused)
    } finally { fs.unlinkSync = nativeUnlink; syncBuiltinESMExports() }
    assert.equal(unlinks, 2); assert.equal(readdirSync(f.actorDirectory).length, 2)
    const claim = readFileSync(f.claimPath), actors = contents(f.actorDirectory), entry = contents(f.entry)
    const holding = join(f.temporaryRoot, `tockteam-raycast-quarantine-v1-${f.lease.id}-${actorId}`)
    mkdirSync(holding, { mode: 0o700 }); writeFileSync(join(holding, 'canary'), 'preserve newly appeared holding')
    if (retry === 'remove') await assert.rejects(controller.remove(f.context, f.lease.id), refused)
    else await controller.close()
    assert.deepEqual(readFileSync(f.claimPath), claim, 'The original claim fence remains')
    assert.deepEqual(contents(f.actorDirectory), actors); assert.deepEqual(contents(f.entry), entry)
    assert.equal(readFileSync(join(holding, 'canary'), 'utf8'), 'preserve newly appeared holding')
    assert.equal(existsSync(f.lease.workspace), true); assert.equal(factories, 1)
  })
})

test('confirmed removed metadata can retry a failed sync through its original claim without a second worker', async t => {
  const f = fixture(t)
  let factories = 0, removedFile = '', injected = false
  const controller = f.create(() => {
    factories++
    return {
      admit: async () => { throw Error('Unused admission') }, close: async () => {},
      remove: async claim => {
        const actor = claim.beginActor(); actor.spawned(23456); actor.stopped()
        rmSync(f.lease.workspace, { recursive: true })
        return { id: claim.id, actorId: actor.id, state: 'removed' }
      },
    }
  })
  const unlink = fs.unlinkSync, sync = fs.fsyncSync
  try {
    fs.unlinkSync = path => { unlink(path); if (String(path).startsWith(f.entry + '/')) removedFile = String(path) }
    fs.fsyncSync = fd => {
      if (removedFile && !injected) {
        const opened = fstatSync(fd, { bigint: true }), entry = lstatSync(f.entry, { bigint: true })
        if (opened.dev === entry.dev && opened.ino === entry.ino) { injected = true; throw Error('Fixture metadata sync failure') }
      }
      sync(fd)
    }
    syncBuiltinESMExports()
    await assert.rejects(controller.remove(f.context, f.lease.id), refused)
  } finally { fs.unlinkSync = unlink; fs.fsyncSync = sync; syncBuiltinESMExports() }
  assert.equal(injected, true); assert.equal(existsSync(removedFile), false); assert.equal(existsSync(f.claimPath), true)
  assert.equal(controller.busy, false)
  assert.deepEqual(await controller.remove(f.context, f.lease.id), { id: f.lease.id, state: 'removed' })
  assert.equal(factories, 1); assert.equal(existsSync(f.entry), false); assert.equal(existsSync(f.claimPath), false)
})

test('an unknown moved result keeps its claim and refuses another removal while inventory stays readable', async t => {
  const f = fixture(t)
  let factories = 0, holding = ''
  const controller = f.create(() => {
    factories++
    return {
      admit: async () => { throw Error('Unused admission') }, close: async () => {},
      remove: async claim => {
        const actor = claim.beginActor(); actor.spawned(23456); actor.stopped()
        holding = join(f.temporaryRoot, `tockteam-raycast-quarantine-v1-${f.lease.id}-${actor.id}`)
        mkdirSync(holding, { mode: 0o700 }); renameSync(f.lease.workspace, join(holding, 'workspace'))
        throw Error('Fixture uncertain move outcome')
      },
    }
  })
  await assert.rejects(controller.remove(f.context, f.lease.id), /uncertain move/u)
  const claim = readFileSync(f.claimPath), actors = contents(f.actorDirectory)
  assert.deepEqual((await controller.list(f.context)).entries, [{ id: f.lease.id, state: 'unknown' }])
  await assert.rejects(controller.remove(f.context, f.lease.id), refused)
  await controller.close()
  assert.equal(factories, 1); assert.deepEqual(readFileSync(f.claimPath), claim); assert.deepEqual(contents(f.actorDirectory), actors)
  assert.equal(existsSync(join(holding, 'workspace', '.tockteam-build-workspace.json')), true)
})

test('a recovery owner factory failure releases its unstarted claim before a later explicit retry', async t => {
  const f = fixture(t)
  let factories = 0
  const controller = f.create(() => {
    if (++factories === 1) throw Error('Fixture recovery owner construction failed')
    return {
      admit: async () => { throw Error('Unused admission') }, close: async () => {},
      remove: async claim => {
        const actor = claim.beginActor(); actor.spawned(23456); actor.stopped()
        return { id: claim.id, actorId: actor.id, state: 'preserved', reason: 'limited' }
      },
    }
  })
  await assert.rejects(controller.remove(f.context, f.lease.id), /construction failed/u)
  assert.equal(existsSync(f.claimPath), false); assert.equal(existsSync(f.actorDirectory), false)
  assert.deepEqual(await controller.remove(f.context, f.lease.id), { id: f.lease.id, state: 'preserved', reason: 'limited' })
  assert.equal(factories, 2); assert.equal(existsSync(f.entry), true)
})

test('build and caller changes during pre-claim classification prevent claim creation', async t => {
  for (const changed of ['build', 'caller'] as const) await t.test(changed, async t => {
    const f = fixture(t, false), entered = deferred<void>(), probe = deferred<'absent'>()
    let build = false, current = true, factories = 0
    const controller = f.create(() => { factories++; throw Error('The factory must not run') }, {
      buildBusy: () => build, probe: () => { entered.resolve(); return probe.promise },
    })
    const removal = controller.remove({ isCurrent: () => current }, f.lease.id)
    await entered.promise
    if (changed === 'build') build = true
    else current = false
    probe.resolve('absent')
    await assert.rejects(removal, refused)
    assert.equal(factories, 0); assert.equal(existsSync(f.claimPath), false); assert.equal(existsSync(f.actorDirectory), false)
  })
})

test('shutdown coalesces owner disposal while draining a canceled measurement', async t => {
  const f = fixture(t), entered = deferred<void>(), reading = deferred<readonly { id: string; state: 'limited' }[]>(),
    enteredClose = deferred<void>(), stopped = deferred<void>()
  let closes = 0
  const controller = f.create(() => { throw Error('Unused recovery owner') }, { createMeasurementOwner: () => ({
    measure: async () => { entered.resolve(); return reading.promise },
    close: async () => { closes++; reading.resolve([{ id: f.lease.id, state: 'limited' }]); enteredClose.resolve(); await stopped.promise },
  }) })
  const measurement = controller.measure(f.context, [f.lease.id]), rejected = assert.rejects(measurement, refused)
  await entered.promise
  const first = controller.close(), second = controller.close()
  try {
    assert.equal(first, second); await enteredClose.promise
    assert.equal(closes, 1); assert.equal(controller.busy, true)
  } finally { stopped.resolve() }
  await Promise.all([first, second, rejected]); assert.equal(controller.busy, false)
})

test('inventory pagination stays at thirty-two opaque rows and never projects host evidence', async t => {
  const f = fixture(t)
  for (let index = 0; index < 33; index++) {
    const lease = f.store.create({ digest: 'a'.repeat(64), command: 'run', title: `Private Fixture ${index}` }); lease.release()
  }
  const controller = f.create(() => { throw Error('Inventory does not construct a recovery worker') })
  const first = await controller.list(f.context)
  assert.equal(first.entries.length, 32); assert.equal(typeof first.next, 'string')
  const second = await controller.list(f.context, first.next)
  assert.equal(second.entries.length, 2); assert.equal(second.next, undefined)
  assert.equal(new Set([...first.entries, ...second.entries].map(row => row.id)).size, 34)
  for (const row of [...first.entries, ...second.entries]) {
    assert.equal(row.state, 'known')
    assert.deepEqual(Object.keys(row).sort(), ['activity', 'command', 'createdAt', 'id', 'state', 'title'])
  }
  const serialized = JSON.stringify([first, second])
  assert.equal(serialized.includes(f.root), false); assert.equal(serialized.includes('ownerPid'), false); assert.equal(serialized.includes('digest'), false)
})
