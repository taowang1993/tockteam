import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { fileURLToPath } from 'node:url'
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
  const built = buildSync({ entryPoints: [fileURLToPath(new URL('../src/user-raycast-build-recovery-worker.ts', import.meta.url))], bundle: true,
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

type Probe = Parameters<typeof classifyUserRaycastBuildRecovery>[0]['probe']
function guardedFixture(t: TestContext, probe: Probe, omitReader = false) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-removal-readiness-boundary-'))
  let owner: UserRaycastBuildRecoveryOwner | undefined
  t.after(async () => { await owner?.close(); rmSync(root, { recursive: true, force: true }) })
  const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid })
  const lease = store.create({ digest: 'e'.repeat(64), command: 'run', title: 'Local Readiness Boundary' }), tool = lease.beginTool('build')
  const pid = 2_000_000_002; tool.spawned(pid)
  const claim = store.claimRecovery(store.inspectRecovery(lease.id)); let launches = 0
  owner = createUserRaycastBuildRecoveryOwner({ nodePath: process.execPath, workerPath: join(root, 'build-recovery-worker.mjs'), registryRoot, temporaryRoot,
    store: omitReader ? { inspectRecoveryActor: store.inspectRecoveryActor } : store, probe,
    launch: () => { launches++; throw Error('Unexpected cleanup launch bypassed readiness') },
  })
  return { root, registryRoot, store, lease, claim, pid, owner, launches: () => launches }
}

test('a live recorded group or an uncertain presence result refuses removal without launching', async t => {
  const queries: unknown[] = []
  const group = guardedFixture(t, query => { queries.push(query); return query.group ? 'present' : 'absent' })
  await assert.rejects(group.owner.remove(group.claim), /busy|unknown/u)
  assert.deepEqual(queries, [{ pid: process.pid, group: false }, { pid: group.pid, group: false }, { pid: group.pid, group: true }])
  assert.equal(group.launches(), 0); assert.equal(existsSync(group.lease.workspace), true); group.claim.cancel()
  for (const probe of [(() => 'unknown') as Probe, (() => { throw Error('Uncertain local presence') }) as Probe]) {
    const f = guardedFixture(t, probe)
    await assert.rejects(f.owner.remove(f.claim), /busy|unknown/u)
    assert.equal(f.launches(), 0); assert.equal(existsSync(f.lease.workspace), true); f.claim.cancel()
  }
})

test('a ready result across an await cannot keep changed original activity current', async t => {
  let f: ReturnType<typeof guardedFixture>, changed: Buffer | undefined
  f = guardedFixture(t, async query => {
    if (query.group) {
      const path = join(f.registryRoot, 'entries', f.lease.id, 'tool-1-started.json')
      changed = Buffer.from(`${JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(readFileSync(path, 'utf8'))).reverse()))}\n`)
      writeFileSync(path, changed)
    }
    return 'absent' as const
  })
  await assert.rejects(f.owner.remove(f.claim), /ownership changed/u)
  assert.equal(f.launches(), 0); assert.equal(existsSync(f.lease.workspace), true)
  assert.deepEqual(readFileSync(join(f.registryRoot, 'entries', f.lease.id, 'tool-1-started.json')), changed)
  f.claim.cancel()
})

test('close interrupts a pending readiness callback before any actor intent or child launch', async t => {
  const entered = Promise.withResolvers<void>(), pending = Promise.withResolvers<'absent'>()
  const f = guardedFixture(t, () => { entered.resolve(); return pending.promise })
  const task = f.owner.remove(f.claim), rejected = assert.rejects(task, /canceled/u)
  await entered.promise; await f.owner.close(); await rejected
  assert.equal(f.launches(), 0); assert.equal(existsSync(f.lease.workspace), true)
  assert.equal(f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor.phase, 'none'); f.claim.cancel()
})

test('removal cannot use a store without a fresh recovery reader', async t => {
  let queries = 0
  const f = guardedFixture(t, () => { queries++; return 'absent' }, true)
  await assert.rejects(f.owner.remove(f.claim), /recovery evidence is unavailable/u)
  assert.equal(queries, 0); assert.equal(f.launches(), 0); assert.equal(existsSync(f.lease.workspace), true); f.claim.cancel()
})

test('the fixed worker independently refuses live process metadata even after an optimistic Host probe', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-removal-worker-readiness-'))
  let owner: UserRaycastBuildRecoveryOwner | undefined
  t.after(async () => { await owner?.close(); rmSync(root, { recursive: true, force: true }) })
  const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary'), workerPath = join(root, 'build-recovery-worker.mjs')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid })
  const lease = store.create({ digest: 'd'.repeat(64), command: 'run', title: 'Independent Worker Readiness' })
  const claim = store.claimRecovery(store.inspectRecovery(lease.id)), witness = join(root, 'presence.json'), entry = join(root, 'entry.mjs')
  // Isolated first-party instrumentation: process metadata reaches only this child's local stub, never the OS.
  writeFileSync(entry, `import ${JSON.stringify(fileURLToPath(new URL('../src/user-raycast-build-recovery-worker.ts', import.meta.url)))};\nimport { writeFileSync } from 'node:fs';\nprocess.kill = (pid, signal) => { if (signal !== 0) throw Error('Only zero probes are allowed'); writeFileSync(${JSON.stringify(witness)}, JSON.stringify({pid,signal}), {flag:'wx',mode:0o600}); return true; };\n`)
  const built = buildSync({ entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', target: 'node24', write: false }).outputFiles![0]!.contents
  writeFileSync(workerPath, built, { flag: 'wx', mode: 0o600 })
  const children: ChildProcess[] = []
  owner = createUserRaycastBuildRecoveryOwner({ nodePath: process.execPath, workerPath, registryRoot, temporaryRoot, store, probe: () => 'absent',
    launch: (file, args, options) => { const child = spawn(file, args, options); children.push(child); return child },
  })
  await assert.rejects(owner.remove(claim), /worker failed/u)
  assert.deepEqual(JSON.parse(readFileSync(witness, 'utf8')), { pid: process.pid, signal: 0 })
  assert.equal(existsSync(lease.workspace), true); assert.equal(children.length, 1); assert.equal(children[0]!.exitCode, 1)
  const actor = store.inspectRecoveryActor(lease.id, claim.nonce).actor
  assert.ok(actor.phase === 'stopped')
  assert.equal(existsSync(join(temporaryRoot, `tockteam-raycast-quarantine-v1-${lease.id}-${actor.id}`)), false)
  claim.cancel()
})
