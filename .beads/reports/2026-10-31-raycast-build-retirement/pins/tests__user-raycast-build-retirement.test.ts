import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'
import { createUserRaycastBuildRecoveryOwner, type UserRaycastBuildRecoveryOwner } from '../src/user-raycast-build-recovery-owner.ts'

test('confirmed fixed-worker removal retires only its original entry, actor and claim metadata', async t => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'tockteam-build-retirement-')))
  let owner: UserRaycastBuildRecoveryOwner | undefined
  t.after(async () => { await owner?.close(); rmSync(root, { recursive: true, force: true }) })
  const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary'), workerPath = join(root, 'build-recovery-worker.mjs')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid })
  const lease = store.create({ digest: 'b'.repeat(64), command: 'run', title: 'Removal Retirement Fixture' }); lease.release()
  writeFileSync(join(lease.workspace, 'data'), 'private build data')
  const other = store.create({ digest: 'c'.repeat(64), command: 'keep', title: 'Unrelated Fixture' }); other.release()
  const otherSnapshot = store.inspectRecovery(other.id)
  const otherIdentity = join(registryRoot, 'entries', other.id, 'identity.json'), otherBytes = readFileSync(otherIdentity)
  const claim = store.claimRecovery(store.inspectRecovery(lease.id))
  const retire = Reflect.get(claim, 'retireRemoved')
  assert.equal(typeof retire, 'function', 'The creator-held claim exposes confirmed-removal metadata retirement')
  const worker = buildSync({ entryPoints: [fileURLToPath(new URL('../src/user-raycast-build-recovery-worker.ts', import.meta.url))], bundle: true,
    platform: 'node', format: 'esm', target: 'node24', write: false }).outputFiles![0]!.contents
  writeFileSync(workerPath, worker, { flag: 'wx', mode: 0o600 })
  const children: ChildProcess[] = []
  owner = createUserRaycastBuildRecoveryOwner({ nodePath: process.execPath, workerPath, registryRoot, temporaryRoot, store,
    probe: () => { throw Error('Released fixtures have no saved processes to probe') },
    launch: (file, args, options) => { const child = spawn(file, args, options); children.push(child); return child },
  })
  const removed = await owner.remove(claim)
  assert.equal(removed.state, 'removed'); assert.equal(children.length, 1); assert.equal(children[0]!.exitCode, 0)
  claim.assertRemoved()
  Reflect.apply(retire, claim, []); Reflect.apply(retire, claim, [])
  assert.equal(existsSync(join(registryRoot, 'entries', lease.id)), false)
  assert.equal(existsSync(join(registryRoot, `recovery-actor-${lease.id}`)), false)
  assert.equal(existsSync(join(registryRoot, `recovery-claim-${lease.id}.json`)), false)
  assert.equal(existsSync(join(registryRoot, `recovery-lock-${lease.id}`)), false)
  assert.deepEqual(readFileSync(otherIdentity), otherBytes); otherSnapshot.assertCurrent()
  const page = await store.list()
  assert.equal(page.state, 'available'); assert.deepEqual(page.entries.map(entry => entry.id), [other.id])
  assert.throws(() => claim.beginActor()); assert.throws(() => claim.assertRemoved())
})
