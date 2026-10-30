import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { buildSync } from 'esbuild'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'
import { classifyUserRaycastBuildRecovery } from '../src/user-raycast-build-recovery.ts'
import { createUserRaycastBuildRecoveryOwner, type UserRaycastBuildRecoveryOwner } from '../src/user-raycast-build-recovery-owner.ts'

test('removal refuses a still-present recorded build tool before launching any cleanup child', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-removal-readiness-'))
  let owner: UserRaycastBuildRecoveryOwner | undefined
  t.after(async () => { await owner?.close(); rmSync(root, { recursive: true, force: true }) })
  const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary'), workerPath = join(root, 'build-recovery-worker.mjs')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid })
  const lease = store.create({ digest: 'f'.repeat(64), command: 'run', title: 'Readiness Fixture' }), tool = lease.beginTool('build')
  const toolPid = 2_000_000_001
  tool.spawned(toolPid)
  const claim = store.claimRecovery(store.inspectRecovery(lease.id)), children: ChildProcess[] = [], queries: unknown[] = []
  const probe: Parameters<typeof classifyUserRaycastBuildRecovery>[0]['probe'] = query => {
    queries.push(query)
    return query.pid === toolPid ? 'present' : 'absent'
  }
  const built = buildSync({ entryPoints: [new URL('../src/user-raycast-build-recovery-worker.ts', import.meta.url).pathname], bundle: true,
    platform: 'node', format: 'esm', target: 'node24', write: false }).outputFiles![0]!.contents
  writeFileSync(workerPath, built, { flag: 'wx', mode: 0o600 })
  owner = createUserRaycastBuildRecoveryOwner({ nodePath: process.execPath, workerPath, registryRoot, temporaryRoot, store, ...{ probe },
    launch: (file, args, options) => { const child = spawn(file, args, options); children.push(child); return child },
  })
  // The fake numeric metadata reaches only this local callback, never an OS probe.
  await assert.rejects(owner.remove(claim), /busy|unknown|unavailable/u)
  assert.equal(children.length, 0); assert.equal(existsSync(lease.workspace), true)
  assert.deepEqual(queries, [{ pid: process.pid, group: false }, { pid: toolPid, group: false }])
  claim.cancel()
})
