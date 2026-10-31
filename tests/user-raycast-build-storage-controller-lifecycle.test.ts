import assert from 'node:assert/strict'
import fs, { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { createUserRaycastBuildStorageController } from '../src/user-raycast-build-storage-controller.ts'
import type { UserRaycastBuildRecoveryOwner } from '../src/user-raycast-build-recovery-owner.ts'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

const refused = /unavailable|busy|ownership|cleanup|retirement|Fixture/u
function fixture(t: TestContext) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'tockteam-storage-controller-lifecycle-')))
  let controller: ReturnType<typeof createUserRaycastBuildStorageController> | undefined
  t.after(async () => { await controller?.close(); rmSync(root, { recursive: true, force: true }) })
  const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid })
  const lease = store.create({ digest: 'f'.repeat(64), command: 'run', title: 'Controller Lifecycle Fixture' }); lease.release()
  const context = { isCurrent: () => true }
  const create = (factory: () => UserRaycastBuildRecoveryOwner) => {
    controller = createUserRaycastBuildStorageController({ store, probe: () => 'absent', buildBusy: () => false,
      createRecoveryOwner: factory, createMeasurementOwner: () => { throw Error('Unused measurement owner') },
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
