import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { test, type TestContext } from 'node:test'
import { buildSync } from 'esbuild'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'
import { decodeUserRaycastBuildStorageFrame } from '../src/user-raycast-build-storage-protocol.ts'
import { createUserRaycastBuildRecoveryOwner, type UserRaycastBuildRecoveryOwner } from '../src/user-raycast-build-recovery-owner.ts'
import { encodeUserRaycastBuildRecoveryFrame, snapshotUserRaycastBuildRecoveryRequest, type UserRaycastBuildRecoveryRequest } from '../src/user-raycast-build-recovery-protocol.ts'

test('the cleanup owner records intent before launch and actual PID before GO, then acknowledges closure', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-recovery-owner-')), registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary')
  let close = async () => {}
  t.after(async () => { await close(); rmSync(root, { recursive: true, force: true }) })
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid })
  const lease = store.create({ digest: 'd'.repeat(64), command: 'run', title: 'Recovery Owner Fixture' })
  lease.release()
  const claim = store.claimRecovery(store.inspectRecovery(lease.id))
  const child = new EventEmitter() as ChildProcess
  Object.assign(child, { pid: 12345, exitCode: null, signalCode: null, stdin: new PassThrough(), stdout: new PassThrough(), stderr: new PassThrough() })
  let stopped = 0
  const owner = createUserRaycastBuildRecoveryOwner({ nodePath: process.execPath, workerPath: join(root, 'build-recovery-worker.mjs'), registryRoot, temporaryRoot, store,
    launch: () => {
      assert.equal(store.inspectRecoveryActor(lease.id, claim.nonce).actor.phase, 'pending')
      return child
    },
    stop: async (actual: ChildProcess) => { assert.equal(actual, child); stopped++ },
  })
  close = owner.close
  child.stdin!.once('data', (bytes: Buffer) => {
    const request = decodeUserRaycastBuildStorageFrame(bytes) as { nonce: string; actorId: string }
    const admitted = store.inspectRecoveryActor(lease.id, claim.nonce)
    assert.deepEqual(admitted.actor, { phase: 'running', id: request.actorId, pid: child.pid })
    const json = Buffer.from(JSON.stringify({ version: 1, nonce: request.nonce, id: lease.id, actorId: request.actorId, pid: child.pid, state: 'admitted' }))
    const response = Buffer.alloc(json.length + 4); response.writeUInt32BE(json.length); json.copy(response, 4)
    queueMicrotask(() => { (child.stdout! as PassThrough).write(response); Object.assign(child, { exitCode: 0 }); child.emit('close', 0) })
  })
  const result = await owner.admit(claim)
  const terminal = store.inspectRecoveryActor(lease.id, claim.nonce).actor
  assert.equal(terminal.phase, 'stopped'); assert.ok(terminal.phase === 'stopped')
  assert.deepEqual(result, { id: lease.id, actorId: terminal.id })
  assert.equal(stopped, 1)
  claim.cancel()
})

const tick = () => new Promise<void>(resolve => setImmediate(resolve))
function fakeChild() {
  const child = new EventEmitter() as ChildProcess
  Object.assign(child, { pid: 12345, exitCode: null, signalCode: null, stdin: new PassThrough(), stdout: new PassThrough(), stderr: new PassThrough() })
  return child
}
const closeChild = (child: ChildProcess) => { Object.assign(child, { exitCode: 0 }); child.emit('close', 0) }
function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-recovery-owner-boundary-')), registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary')
  const owners: UserRaycastBuildRecoveryOwner[] = []
  t.after(async () => { for (const owner of owners) await owner.close(); rmSync(root, { recursive: true, force: true }) })
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid })
  const lease = store.create({ digest: 'e'.repeat(64), command: 'run', title: 'Owner Failure Fixture' }); lease.release()
  const claim = store.claimRecovery(store.inspectRecovery(lease.id)), child = fakeChild()
  const owner = (extra: Partial<Parameters<typeof createUserRaycastBuildRecoveryOwner>[0]> = {}, defaultStop = false) => {
    const selected = createUserRaycastBuildRecoveryOwner({ nodePath: process.execPath, workerPath: join(root, 'build-recovery-worker.mjs'), registryRoot, temporaryRoot, store,
      launch: () => child, ...(defaultStop ? {} : { stop: async (actual: ChildProcess) => { assert.equal(actual, child); closeChild(child) } }), ...extra })
    owners.push(selected); return selected
  }
  return { root, registryRoot, temporaryRoot, store, lease, claim, child, owner }
}
function respond(child: ChildProcess, transform: (request: UserRaycastBuildRecoveryRequest) => unknown = request => ({ version: 1, nonce: request.nonce,
  id: request.pin.id, actorId: request.actorId, pid: child.pid, state: 'admitted' })) {
  child.stdin!.once('data', (bytes: Buffer) => {
    const request = snapshotUserRaycastBuildRecoveryRequest(decodeUserRaycastBuildStorageFrame(bytes))
    queueMicrotask(() => { (child.stdout! as PassThrough).write(encodeUserRaycastBuildRecoveryFrame(transform(request))); closeChild(child) })
  })
}

test('close owns preparation before its first await and leaves an unstarted claim cancellable', async t => {
  const f = fixture(t); let launches = 0
  const owner = f.owner({ launch: () => { launches++; return f.child } })
  const task = owner.admit(f.claim), rejected = assert.rejects(task, /canceled/u)
  await owner.close(); await rejected
  assert.equal(launches, 0); assert.equal(f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor.phase, 'none')
  await assert.rejects(owner.admit(f.claim), /unavailable|busy/u)
  f.claim.cancel()
})

test('a synchronous launch failure acknowledges no child without sending GO', async t => {
  const f = fixture(t), owner = f.owner({ launch: () => { throw Error('Fixture launch failed before returning a child') } })
  await assert.rejects(owner.admit(f.claim), /Fixture launch failed/u)
  assert.equal(f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor.phase, 'not-started')
  f.claim.cancel()
})

test('an uncertain started receipt with a returned child sends no GO and preserves its running evidence', async t => {
  const f = fixture(t); let requests = 0, notStarted = 0, stops = 0
  f.child.stdin!.on('data', () => { requests++ })
  const claim = Object.freeze({ ...f.claim, beginActor: () => {
    const actor = f.claim.beginActor()
    return Object.freeze({ ...actor, spawned: (pid: number) => { actor.spawned(pid); throw Error('Uncertain started acknowledgement') }, notStarted: () => { notStarted++; actor.notStarted() } })
  } })
  const owner = f.owner({ stop: async actual => { assert.equal(actual, f.child); stops++; closeChild(f.child) } })
  await assert.rejects(owner.admit(claim), /Uncertain started/u)
  assert.equal(requests, 0); assert.equal(stops, 1); assert.equal(notStarted, 0)
  assert.equal(f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor.phase, 'running')
  assert.throws(() => f.claim.cancel(), /ownership changed/u)
  await owner.close(); assert.equal(stops, 1)
})

test('workspace changes after launch cannot bypass stopping the retained child', async t => {
  const f = fixture(t); let stops = 0, requests = 0
  f.child.stdin!.on('data', () => { requests++ })
  const owner = f.owner({ launch: () => { writeFileSync(join(f.lease.workspace, '.tockteam-build-workspace.json'), 'changed'); return f.child },
    stop: async actual => { assert.equal(actual, f.child); stops++; closeChild(f.child) } })
  await assert.rejects(owner.admit(f.claim), /ownership changed/u)
  assert.equal(stops, 1); assert.equal(requests, 0); assert.equal(f.child.stdin!.destroyed, true)
})

test('missing pipes after a returned handle still stop it without falsely acknowledging no child', async t => {
  const f = fixture(t); let stops = 0
  Object.assign(f.child, { stdin: null })
  const owner = f.owner({ stop: async actual => { assert.equal(actual, f.child); stops++; closeChild(f.child) } })
  await assert.rejects(owner.admit(f.claim), /pipes are unavailable/u)
  assert.equal(stops, 1); assert.equal(f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor.phase, 'pending')
  assert.throws(() => f.claim.cancel(), /ownership changed/u)
})

test('failed stops retain the exact child for retries and keep the actor running until closure succeeds', async t => {
  const f = fixture(t); let stops = 0
  respond(f.child)
  const owner = f.owner({ stop: async actual => { assert.equal(actual, f.child); if (++stops < 3) throw Error('Fixture stop remains pending'); closeChild(f.child) } })
  await assert.rejects(owner.admit(f.claim), /stop remains pending/u)
  assert.equal(f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor.phase, 'running')
  await assert.rejects(owner.admit(f.claim), /unavailable|busy/u)
  await assert.rejects(owner.close(), /cleanup is still pending/u)
  await owner.close(); await owner.close()
  assert.equal(stops, 3); assert.equal(f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor.phase, 'stopped')
  f.claim.cancel()
})

test('close waits for the actual stop, closes pipes promptly and rejects concurrent work', async t => {
  const f = fixture(t), launched = Promise.withResolvers<void>(), stopping = Promise.withResolvers<void>(), releaseStop = Promise.withResolvers<void>()
  const owner = f.owner({ launch: () => { launched.resolve(); return f.child }, stop: async actual => { assert.equal(actual, f.child); stopping.resolve(); await releaseStop.promise; closeChild(f.child) } })
  const task = owner.admit(f.claim), rejected = assert.rejects(task, /canceled/u)
  await launched.promise
  await assert.rejects(owner.admit(f.claim), /unavailable|busy/u)
  let closed = false; const close = owner.close().then(() => { closed = true })
  await stopping.promise; await tick(); assert.equal(closed, false)
  assert.equal(f.child.stdin!.destroyed, true); assert.equal(f.child.stdout!.destroyed, true); assert.equal(f.child.stderr!.destroyed, true)
  assert.equal(f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor.phase, 'running')
  releaseStop.resolve(); await close; await rejected
  assert.equal(f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor.phase, 'stopped'); f.claim.cancel()
})

test('a changed workspace during asynchronous cleanup rejects the previous successful response', async t => {
  const f = fixture(t)
  respond(f.child)
  const owner = f.owner({ stop: async actual => { assert.equal(actual, f.child); await tick(); writeFileSync(join(f.lease.workspace, '.tockteam-build-workspace.json'), 'changed after response'); closeChild(f.child) } })
  await assert.rejects(owner.admit(f.claim), /ownership changed/u)
  assert.equal(existsSync(join(f.registryRoot, `recovery-actor-${f.lease.id}`, 'stopped.json')), true)
})

test('forged response correlations fail while the known child and actor still close', async t => {
  for (const edit of [
    (row: Record<string, unknown>) => { row.nonce = '0'.repeat(32) },
    (row: Record<string, unknown>) => { row.actorId = '0'.repeat(32) },
    (row: Record<string, unknown>) => { row.pid = 99 },
  ]) {
    const f = fixture(t)
    respond(f.child, request => { const row = { version: 1, nonce: request.nonce, id: request.pin.id, actorId: request.actorId, pid: f.child.pid, state: 'admitted' }; edit(row); return row })
    await assert.rejects(f.owner().admit(f.claim), /Invalid build recovery/u)
    assert.equal(f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor.phase, 'stopped'); f.claim.cancel()
  }
})

test('oversized output closes bounded pipes and retains a failed-stop handle for retry', async t => {
  const f = fixture(t); let stops = 0
  f.child.stdin!.once('data', () => queueMicrotask(() => (f.child.stdout! as PassThrough).write(Buffer.alloc(65_537))))
  const owner = f.owner({ stop: async actual => { assert.equal(actual, f.child); if (++stops === 1) throw Error('Fixture retained stop'); closeChild(f.child) } })
  await assert.rejects(owner.admit(f.claim), error => error instanceof AggregateError && error.errors.some(error => /output exceeded/u.test(String(error))))
  assert.equal(f.child.stdout!.destroyed, true); assert.equal(f.child.stderr!.destroyed, true)
  f.child.emit('error', Error('Late owned child error'))
  await owner.close(); assert.equal(stops, 2); f.claim.cancel()
})

test('an already-closed fixed worker is never signalled through any saved numeric identifier', async t => {
  const f = fixture(t), originalKill = process.kill, signals: unknown[] = []
  respond(f.child)
  const owner = f.owner({}, true)
  process.kill = ((pid: number, signal: unknown) => { signals.push({ pid, signal }); throw Error('No fixture PID may reach the OS') }) as typeof process.kill
  try { await owner.admit(f.claim); await owner.close(); assert.deepEqual(signals, []); f.claim.cancel() }
  finally { process.kill = originalKill }
})

test('a stop callback cannot acknowledge a running actor without the actual close event', async t => {
  const f = fixture(t); let stops = 0
  f.child.stdin!.once('data', () => queueMicrotask(() => f.child.emit('error', Error('Fixture child error before close'))))
  const owner = f.owner({ stop: async actual => { assert.equal(actual, f.child); if (++stops > 1) closeChild(f.child) } })
  await assert.rejects(owner.admit(f.claim), error => error instanceof AggregateError && error.errors.some(error => /has not closed/u.test(String(error))))
  assert.equal(f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor.phase, 'running')
  assert.throws(() => f.claim.cancel(), /ownership changed/u)
  await owner.close(); assert.equal(stops, 2)
  assert.equal(f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor.phase, 'stopped'); f.claim.cancel()
})

test('the Host deadline retires an actual unresponsive first-party child before rejecting', { timeout: 8_000 }, async t => {
  const f = fixture(t), children: ChildProcess[] = []
  writeFileSync(join(f.root, 'build-recovery-worker.mjs'), 'process.stdin.resume(); setInterval(() => {}, 1000)\n')
  const owner = f.owner({ milliseconds: 1, launch: (file, args, options) => {
    assert.equal(options.env.HOME, process.env.HOME); assert.equal(options.env.NODE_OPTIONS, undefined)
    assert.equal(options.env.DYLD_INSERT_LIBRARIES, undefined); assert.equal(options.shell, false)
    assert.equal(options.detached, true); assert.ok(args.includes('--max-old-space-size=64'))
    const child = spawn(file, args, options); children.push(child); return child
  } }, true)
  await assert.rejects(owner.admit(f.claim), /timed out/u)
  assert.equal(children.length, 1); assert.ok(children[0]!.exitCode !== null || children[0]!.signalCode !== null)
  const actor = f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor
  assert.ok(actor.phase === 'stopped'); assert.equal(actor.pid, children[0]!.pid)
  f.claim.cancel()
})

test('retained children keep an error listener alive through failed-stop retries', async t => {
  const f = fixture(t); let stops = 0
  f.child.stdin!.once('data', () => queueMicrotask(() => f.child.emit('error', Error('First owned child error'))))
  const owner = f.owner({ stop: async actual => {
    assert.equal(actual, f.child)
    if (++stops === 1) throw Error('Fixture stop awaits retry')
    if (stops === 2) assert.doesNotThrow(() => f.child.emit('error', Error('Repeated owned child error during retry')))
    closeChild(f.child)
  } })
  await assert.rejects(owner.admit(f.claim), AggregateError)
  await assert.rejects(owner.admit(f.claim), /unavailable|busy/u)
  assert.equal(f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor.phase, 'running')
  await owner.close()
  assert.equal(stops, 2); assert.equal(f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor.phase, 'stopped'); f.claim.cancel()
})

test('the actual packaged worker and owner complete the fresh admission and terminal journal flow', async t => {
  const f = fixture(t), children: ChildProcess[] = []
  const worker = buildSync({ entryPoints: [fileURLToPath(new URL('../src/user-raycast-build-recovery-worker.ts', import.meta.url))], bundle: true,
    platform: 'node', format: 'esm', target: 'node24', write: false }).outputFiles![0]!.contents
  writeFileSync(join(f.root, 'build-recovery-worker.mjs'), worker, { flag: 'wx', mode: 0o600 })
  const owner = f.owner({ launch: (file, args, options) => { const child = spawn(file, args, options); children.push(child); return child } }, true)
  const result = await owner.admit(f.claim)
  assert.equal(children.length, 1); assert.equal(children[0]!.exitCode, 0); assert.ok(Object.isFrozen(result))
  const actor = f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor
  assert.ok(actor.phase === 'stopped'); assert.equal(actor.pid, children[0]!.pid)
  assert.deepEqual(result, { id: f.lease.id, actorId: actor.id })
  assert.equal(existsSync(f.lease.workspace), true)
  f.claim.cancel(); await owner.close()
})
