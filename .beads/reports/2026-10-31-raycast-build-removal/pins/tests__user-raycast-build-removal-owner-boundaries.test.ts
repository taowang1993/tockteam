import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import type { ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { test, type TestContext } from 'node:test'
import { createUserRaycastBuildRecoveryOwner } from '../src/user-raycast-build-recovery-owner.ts'
import { decodeUserRaycastBuildRecoveryFrame, encodeUserRaycastBuildRecoveryFrame, type UserRaycastBuildRemovalRequest } from '../src/user-raycast-build-recovery-protocol.ts'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

let sequence = 0
function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-removal-owner-boundary-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid,
    randomId: () => (++sequence).toString(16).padStart(32, '0') })
  const lease = store.create({ digest: 'f'.repeat(64), command: 'remove', title: 'Removal Owner Fixture' }); lease.release()
  const claim = store.claimRecovery(store.inspectRecovery(lease.id)), child = fakeChild()
  let closeCalls = 0
  const owner = (options: Partial<Parameters<typeof createUserRaycastBuildRecoveryOwner>[0]> = {}) => createUserRaycastBuildRecoveryOwner({
    nodePath: process.execPath, workerPath: join(root, 'build-recovery-worker.mjs'), registryRoot, temporaryRoot, store,
    launch: () => child,
    stop: async actual => { assert.equal(actual, child); closeCalls++; closeChild(child) },
    ...options,
  })
  return { root, registryRoot, temporaryRoot, store, lease, claim, child, owner, closeCalls: () => closeCalls }
}
function fakeChild() {
  const child = new EventEmitter() as ChildProcess
  Object.assign(child, { pid: 23456, exitCode: null, signalCode: null, stdin: new PassThrough(), stdout: new PassThrough(), stderr: new PassThrough() })
  return child
}
function closeChild(child: ChildProcess) {
  if (child.exitCode !== null) return
  Object.assign(child, { exitCode: 0 }); child.emit('close', 0)
}
function reply(child: ChildProcess, transform: (request: UserRaycastBuildRemovalRequest) => unknown = request => ({
  version: 2, nonce: request.nonce, id: request.pin.id, actorId: request.actorId, pid: child.pid, state: 'removed',
}), beforeReply?: (request: UserRaycastBuildRemovalRequest) => void) {
  child.stdin!.once('data', (bytes: Buffer) => {
    const request = decodeUserRaycastBuildRecoveryFrame(bytes) as UserRaycastBuildRemovalRequest
    queueMicrotask(() => {
      beforeReply?.(request)
      ;(child.stdout as PassThrough).write(encodeUserRaycastBuildRecoveryFrame(transform(request)))
      closeChild(child)
    })
  })
}
const wrong = /Invalid build recovery worker message/u

test('a valid v2 removed reply is insufficient while the original workspace remains present', async t => {
  const f = fixture(t); reply(f.child)
  const owner = f.owner()
  await assert.rejects(owner.remove(f.claim), /ownership changed or is unavailable/u)
  const actor = f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor
  assert.equal(actor.phase, 'stopped')
  if (actor.phase === 'stopped') assert.equal(actor.pid, f.child.pid)
  assert.equal(existsSync(f.lease.workspace), true)
  f.claim.cancel(); await owner.close()
})

test('v1 tags and mismatched v2 nonce, actor, or PID never confirm removal and still stop the owned handle', async t => {
  const edits: ((request: UserRaycastBuildRemovalRequest, pid: number) => unknown)[] = [
    (request, pid) => ({ version: 1, nonce: request.nonce, id: request.pin.id, actorId: request.actorId, pid, state: 'removed' }),
    (request, pid) => ({ version: 2, nonce: '0'.repeat(32), id: request.pin.id, actorId: request.actorId, pid, state: 'removed' }),
    (request, pid) => ({ version: 2, nonce: request.nonce, id: request.pin.id, actorId: '0'.repeat(32), pid, state: 'removed' }),
    (request, pid) => ({ version: 2, nonce: request.nonce, id: request.pin.id, actorId: request.actorId, pid: pid + 1, state: 'removed' }),
  ]
  for (const edit of edits) {
    const f = fixture(t); reply(f.child, request => edit(request, f.child.pid!))
    const owner = f.owner()
    await assert.rejects(owner.remove(f.claim), wrong)
    const actor = f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor
    assert.equal(actor.phase, 'stopped')
    assert.equal(f.closeCalls(), 1)
    f.claim.cancel(); await owner.close()
  }
})

test('close before execution begins prevents launch and leaves the claim cancellable', async t => {
  const f = fixture(t); let launches = 0
  const owner = f.owner({ launch: () => { launches++; return f.child } })
  const task = owner.remove(f.claim), rejected = assert.rejects(task, /canceled/u)
  await owner.close(); await rejected
  assert.equal(launches, 0)
  assert.equal(f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor.phase, 'none')
  f.claim.cancel()
})

test('uncertain started acknowledgement sends no removal request or not-started event', async t => {
  const f = fixture(t); let requests = 0, noStart = 0, stops = 0
  f.child.stdin!.on('data', () => { requests++ })
  const claim = Object.freeze({ ...f.claim, beginActor: () => {
    const actor = f.claim.beginActor()
    return Object.freeze({ ...actor, spawned: (pid: number) => { actor.spawned(pid); throw Error('Fixture uncertain actor acknowledgement') }, notStarted: () => { noStart++; actor.notStarted() } })
  } })
  const owner = f.owner({ stop: async child => { stops++; closeChild(child) } })
  await assert.rejects(owner.remove(claim), /uncertain actor acknowledgement/u)
  assert.equal(requests, 0); assert.equal(noStart, 0); assert.equal(stops, 1)
  assert.equal(f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor.phase, 'running')
  assert.throws(() => f.claim.cancel(), /ownership changed or is unavailable/u)
  await owner.close()
})

test('failed stop retains the same fake handle for close retry without admitting another removal', async t => {
  const f = fixture(t); let stops = 0
  reply(f.child)
  const owner = f.owner({ stop: async child => {
    assert.equal(child, f.child)
    if (++stops === 1) throw Error('Fixture stop retry')
    closeChild(child)
  } })
  await assert.rejects(owner.remove(f.claim), /Fixture stop retry/u)
  assert.equal(f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor.phase, 'running')
  assert.doesNotThrow(() => f.child.emit('error', Error('Repeated fake child error during retained retry')))
  await assert.rejects(owner.remove(f.claim), /unavailable|busy/u)
  await owner.close()
  assert.equal(stops, 2)
  assert.equal(f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor.phase, 'stopped')
  f.claim.cancel()
})

test('cancel waits for the retained stop, closes pipes, and leaves actor evidence terminal', async t => {
  const f = fixture(t), controller = new AbortController(), received = Promise.withResolvers<void>(), stopping = Promise.withResolvers<void>(), releaseStop = Promise.withResolvers<void>()
  reply(f.child)
  const owner = f.owner({ launch: () => { received.resolve(); return f.child }, stop: async child => {
    assert.equal(child, f.child); stopping.resolve(); await releaseStop.promise; closeChild(child)
  } })
  const task = owner.remove(f.claim, controller.signal), rejected = assert.rejects(task, /canceled/u)
  await received.promise; await stopping.promise
  assert.equal(f.child.stdin!.destroyed, true); assert.equal(f.child.stdout!.destroyed, true); assert.equal(f.child.stderr!.destroyed, true)
  controller.abort(); releaseStop.resolve()
  await rejected
  assert.equal(existsSync(f.lease.workspace), true)
  assert.equal(f.store.inspectRecoveryActor(f.lease.id, f.claim.nonce).actor.phase, 'stopped')
  f.claim.cancel(); await owner.close()
})

test('source reappearance during asynchronous stop invalidates the removed reply and preserves the canary', async t => {
  const f = fixture(t), stopping = Promise.withResolvers<void>(), releaseStop = Promise.withResolvers<void>()
  reply(f.child, undefined, () => { rmSync(f.lease.workspace, { recursive: true }) })
  const owner = f.owner({ stop: async child => { assert.equal(child, f.child); stopping.resolve(); await releaseStop.promise; closeChild(child) } })
  const task = owner.remove(f.claim)
  await stopping.promise
  mkdirSync(f.lease.workspace, { mode: 0o700 }); writeFileSync(join(f.lease.workspace, 'canary'), 'preserve')
  releaseStop.resolve()
  await assert.rejects(task, /ownership changed or is unavailable/u)
  assert.equal(readFileSync(join(f.lease.workspace, 'canary'), 'utf8'), 'preserve')
  assert.equal(existsSync(join(f.registryRoot, `recovery-actor-${f.lease.id}`, 'stopped.json')), true)
  f.claim.cancel(); await owner.close()
})
