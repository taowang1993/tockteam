import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'
import { createUserRaycastBuildStorageOwner } from '../src/user-raycast-build-storage-owner.ts'
import { createUserRaycastBuildRecoveryOwner } from '../src/user-raycast-build-recovery-owner.ts'
import { createUserRaycastBuildStorageController } from '../src/user-raycast-build-storage-controller.ts'

test('the Host controller projects bounded metadata, measures with a fixed worker, and retires confirmed removal', async t => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'tockteam-storage-controller-')))
  let controller: ReturnType<typeof createUserRaycastBuildStorageController> | undefined
  t.after(async () => { await controller?.close(); rmSync(root, { recursive: true, force: true }) })
  const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid })
  const lease = store.create({ digest: 'd'.repeat(64), command: 'run', title: 'Controller Fixture' }); lease.release()
  writeFileSync(join(lease.workspace, 'data'), 'private data')
  const markerBytes = readFileSync(join(lease.workspace, '.tockteam-build-workspace.json')).length
  for (const name of ['build-storage-worker', 'build-recovery-worker']) {
    const entry = fileURLToPath(new URL(`../src/user-raycast-${name}.ts`, import.meta.url))
    const built = buildSync({ entryPoints: [entry], bundle: true, write: false, platform: 'node', format: 'esm', target: 'node24' }).outputFiles![0]!.contents
    writeFileSync(join(root, `${name}.mjs`), built, { flag: 'wx', mode: 0o600 })
  }
  const children: ChildProcess[] = []
  const probe = () => { throw Error('Released no-tool fixtures need no saved-PID query') }
  controller = createUserRaycastBuildStorageController({ store, probe, buildBusy: () => false,
    createMeasurementOwner: () => createUserRaycastBuildStorageOwner({ nodePath: process.execPath, workerPath: join(root, 'build-storage-worker.mjs'), registryRoot, temporaryRoot, store,
      launch: (file, args, options) => { const child = spawn(file, args, options); children.push(child); return child },
    }),
    createRecoveryOwner: () => createUserRaycastBuildRecoveryOwner({ nodePath: process.execPath, workerPath: join(root, 'build-recovery-worker.mjs'), registryRoot, temporaryRoot, store, probe,
      launch: (file, args, options) => { const child = spawn(file, args, options); children.push(child); return child },
    }),
  })
  const context = { isCurrent: () => true }
  const listing = controller.list(context)
  assert.equal(controller.busy, true, 'The complete operation is reserved before its first await')
  const page = await listing
  assert.equal(page.state, 'available'); assert.equal(page.entries.length, 1)
  assert.deepEqual(page.entries[0], { id: lease.id, state: 'known', title: 'Controller Fixture', command: 'run', createdAt: store.read(lease.id).createdAt, activity: 'released' })
  assert.equal(JSON.stringify(page).includes(lease.workspace), false)
  assert.equal(JSON.stringify(page).includes('ownerPid'), false)
  const sizes = await controller.measure(context, [lease.id])
  assert.deepEqual(sizes, [{ id: lease.id, state: 'measured', bytes: markerBytes + Buffer.byteLength('private data'), files: 2, directories: 1 }])
  assert.deepEqual(await controller.remove(context, lease.id), { id: lease.id, state: 'removed' })
  assert.equal(existsSync(lease.workspace), false); assert.equal(existsSync(join(registryRoot, 'entries', lease.id)), false)
  assert.equal(existsSync(join(registryRoot, `recovery-claim-${lease.id}.json`)), false)
  assert.equal(existsSync(join(registryRoot, `recovery-actor-${lease.id}`)), false)
  assert.equal((await controller.list(context)).entries.length, 0)
  assert.equal(children.length, 2); assert.ok(children.every(child => child.exitCode === 0))
  assert.equal(controller.busy, false)
})
