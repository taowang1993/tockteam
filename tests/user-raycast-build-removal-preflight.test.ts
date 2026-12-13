import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { buildSync } from 'esbuild'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'
import { createUserRaycastBuildRecoveryOwner, type UserRaycastBuildRecoveryOwner } from '../src/user-raycast-build-recovery-owner.ts'
import { USER_RAYCAST_BUILD_REMOVAL_LIMITS } from '../src/user-raycast-build-recovery-protocol.ts'
import type { UserRaycastBuildRemovalLimits } from '../src/user-raycast-build-recovery-protocol.ts'

let workerBundle: Uint8Array | undefined
function bundledWorker() {
  return workerBundle ??= buildSync({ entryPoints: [fileURLToPath(new URL('../src/user-raycast-build-recovery-worker.ts', import.meta.url))], bundle: true,
    platform: 'node', format: 'esm', target: 'node24', write: false }).outputFiles![0]!.contents
}
async function limitedFixture(t: import('node:test').TestContext, limits: UserRaycastBuildRemovalLimits, populate: (workspace: string) => void) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-removal-preflight-limit-'))
  let owner: UserRaycastBuildRecoveryOwner | undefined
  t.after(async () => { await owner?.close(); rmSync(root, { recursive: true, force: true }) })
  const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary'), workerPath = join(root, 'build-recovery-worker.mjs')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid })
  const lease = store.create({ digest: 'c'.repeat(64), command: 'run', title: 'Limited Removal Fixture' })
  populate(lease.workspace); lease.release()
  const claim = store.claimRecovery(store.inspectRecovery(lease.id)), children: ChildProcess[] = []
  writeFileSync(workerPath, bundledWorker(), { flag: 'wx', mode: 0o600 })
  let probeCalls = 0
  owner = createUserRaycastBuildRecoveryOwner({ nodePath: process.execPath, workerPath, registryRoot, temporaryRoot, store, removalLimits: limits,
    probe: () => { probeCalls++; throw Error('No saved process identifiers exist in this fixture') },
    launch: (file, args, options) => { const child = spawn(file, args, options); children.push(child); return child },
  })
  const marker = join(lease.workspace, '.tockteam-build-workspace.json'), identity = join(registryRoot, 'entries', lease.id, 'identity.json')
  const statKey = (path: string) => { const stat = lstatSync(path, { bigint: true }); return [stat.dev, stat.ino, stat.birthtimeNs, stat.size, stat.mtimeNs, stat.ctimeNs].map(String) }
  return { root, registryRoot, temporaryRoot, store, lease, claim, owner, children, marker, identity,
    markerBytes: readFileSync(marker), identityBytes: readFileSync(identity), markerStat: statKey(marker), identityStat: statKey(identity),
    activity: store.readActivity(lease.id), probeCalls: () => probeCalls }
}

async function assertLimitedPreserves(f: Awaited<ReturnType<typeof limitedFixture>>, canary: string) {
  const result = await f.owner!.remove(f.claim)
  assert.deepEqual(result, { id: f.lease.id, actorId: result.actorId, state: 'preserved', reason: 'limited' })
  assert.equal(readFileSync(canary, 'utf8'), 'preserve known workspace bytes')
  assert.deepEqual(readFileSync(f.marker), f.markerBytes); assert.deepEqual(readFileSync(f.identity), f.identityBytes)
  const statKey = (path: string) => { const stat = lstatSync(path, { bigint: true }); return [stat.dev, stat.ino, stat.birthtimeNs, stat.size, stat.mtimeNs, stat.ctimeNs].map(String) }
  assert.deepEqual(statKey(f.marker), f.markerStat); assert.deepEqual(statKey(f.identity), f.identityStat)
  assert.deepEqual(f.store.readActivity(f.lease.id), f.activity); assert.deepEqual(f.activity.tools, [])
  assert.equal(f.probeCalls(), 0, 'Released fixtures with no tool records require no saved-PID presence probes')
  assert.equal(existsSync(f.lease.workspace), true, 'A limited preflight leaves the source tree at its original path')
  assert.equal(f.children.length, 1); assert.equal(f.children[0]!.exitCode, 0)
  const actor = f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor
  assert.ok(actor.phase === 'stopped'); assert.equal(actor.id, result.actorId); assert.equal(actor.pid, f.children[0]!.pid)
  assert.equal(existsSync(join(dirname(f.lease.workspace), `tockteam-raycast-quarantine-v1-${f.lease.id}-${result.actorId}`)), false)
  f.claim.assertUnmoved()
  f.claim.cancel()
}

test('a known entry limit preserves the original tree before any holding-directory creation or move', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-removal-preflight-'))
  let owner: UserRaycastBuildRecoveryOwner | undefined
  t.after(async () => { await owner?.close(); rmSync(root, { recursive: true, force: true }) })
  const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary'), workerPath = join(root, 'build-recovery-worker.mjs')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid })
  const lease = store.create({ digest: 'b'.repeat(64), command: 'run', title: 'Preflight Fixture' })
  mkdirSync(join(lease.workspace, 'nested'), { mode: 0o700 }); writeFileSync(join(lease.workspace, 'nested', 'canary'), 'keep every byte'); lease.release()
  const claim = store.claimRecovery(store.inspectRecovery(lease.id)), children: ChildProcess[] = []
  const built = buildSync({ entryPoints: [fileURLToPath(new URL('../src/user-raycast-build-recovery-worker.ts', import.meta.url))], bundle: true,
    platform: 'node', format: 'esm', target: 'node24', write: false }).outputFiles![0]!.contents
  writeFileSync(workerPath, built, { flag: 'wx', mode: 0o600 })
  owner = createUserRaycastBuildRecoveryOwner({ nodePath: process.execPath, workerPath, registryRoot, temporaryRoot, store,
    removalLimits: { ...USER_RAYCAST_BUILD_REMOVAL_LIMITS, entries: 3 },
    launch: (file, args, options) => { const child = spawn(file, args, options); children.push(child); return child },
  })
  const result = await owner.remove(claim)
  assert.deepEqual(result, { id: lease.id, actorId: result.actorId, state: 'preserved', reason: 'limited' })
  assert.equal(readFileSync(join(lease.workspace, 'nested', 'canary'), 'utf8'), 'keep every byte')
  assert.equal(existsSync(join(dirname(lease.workspace), `tockteam-raycast-quarantine-v1-${lease.id}-${result.actorId}`)), false)
  assert.equal(children.length, 1); assert.equal(children[0]!.exitCode, 0)
  const actor = store.inspectRecoveryActor(lease.id, claim.nonce).actor
  assert.ok(actor.phase === 'stopped'); assert.equal(actor.id, result.actorId); assert.equal(actor.pid, children[0]!.pid)
  claim.assertUnmoved()
  claim.cancel()
})

test('byte, depth, directory, path and entry caps preserve private workspaces before holding creation', async t => {
  const caps: Array<[string, Partial<UserRaycastBuildRemovalLimits>]> = [
    ['bytes', { bytes: 1 }],
    ['depth', { depth: 1 }],
    ['directories', { directories: 1 }],
    ['path bytes', { pathBytes: 1 }],
    ['entries', { entries: 3 }],
  ]
  for (const [label, limit] of caps) await t.test(`${label} limit`, async childTest => {
    const f = await limitedFixture(childTest, { ...USER_RAYCAST_BUILD_REMOVAL_LIMITS, ...limit }, workspace => {
      mkdirSync(join(workspace, 'nested'), { mode: 0o700 })
      writeFileSync(join(workspace, 'nested', 'canary'), 'preserve known workspace bytes')
    })
    await assertLimitedPreserves(f, join(f.lease.workspace, 'nested', 'canary'))
  })
})
