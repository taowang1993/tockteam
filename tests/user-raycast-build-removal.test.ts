import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { buildSync } from 'esbuild'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'
import { createUserRaycastBuildRecoveryOwner, type UserRaycastBuildRecoveryOwner } from '../src/user-raycast-build-recovery-owner.ts'

test('the actual fixed worker removes its claimed private tree and preserves symlink targets and unrelated folders', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-removal-'))
  let owner: UserRaycastBuildRecoveryOwner | undefined
  t.after(async () => { await owner?.close(); rmSync(root, { recursive: true, force: true }) })
  const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary'), workerPath = join(root, 'build-recovery-worker.mjs')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid })
  const lease = store.create({ digest: 'a'.repeat(64), command: 'run', title: 'Private Removal Fixture' }); lease.release()
  const nested = join(lease.workspace, 'nested'); mkdirSync(nested, { mode: 0o700 }); writeFileSync(join(nested, 'data'), 'temporary build data')
  const outside = join(root, 'outside-canary'); writeFileSync(outside, 'keep symlink target')
  symlinkSync(outside, join(nested, 'link'))
  const unrelated = join(dirname(lease.workspace), 'unrecognized-folder'); mkdirSync(unrelated, { mode: 0o700 }); writeFileSync(join(unrelated, 'canary'), 'keep unrelated folder')
  const worker = buildSync({ entryPoints: [fileURLToPath(new URL('../src/user-raycast-build-recovery-worker.ts', import.meta.url))], bundle: true,
    platform: 'node', format: 'esm', target: 'node24', write: false }).outputFiles![0]!.contents
  writeFileSync(workerPath, worker, { mode: 0o600, flag: 'wx' })
  const children: ChildProcess[] = [], claim = store.claimRecovery(store.inspectRecovery(lease.id))
  owner = createUserRaycastBuildRecoveryOwner({ nodePath: process.execPath, workerPath, registryRoot, temporaryRoot, store,
    launch: (file, args, options) => { const child = spawn(file, args, options); children.push(child); return child },
  })
  const result = await owner.remove(claim)
  assert.equal(result.id, lease.id); assert.equal(result.state, 'removed')
  assert.equal(children.length, 1); assert.equal(children[0]!.exitCode, 0)
  assert.equal(existsSync(lease.workspace), false)
  assert.equal(existsSync(join(dirname(lease.workspace), `tockteam-raycast-quarantine-v1-${lease.id}-${result.actorId}`)), false)
  assert.equal(readFileSync(outside, 'utf8'), 'keep symlink target')
  assert.equal(readFileSync(join(unrelated, 'canary'), 'utf8'), 'keep unrelated folder')
  claim.cancel()
})
