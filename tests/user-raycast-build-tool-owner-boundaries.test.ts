import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { test, type TestContext } from 'node:test'
import type { ChildProcess } from 'node:child_process'
import { createUserRaycastBuildToolOwner, type UserRaycastBuildToolRequest } from '../src/user-raycast-build-tools.ts'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

function workspace(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-owner-boundary-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const temporaryRoot = join(root, 'temporary'); mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot: join(root, 'registry'), temporaryRoot, ownerPid: process.pid })
  const lease = store.create({ digest: 'd'.repeat(64), command: 'build', title: 'Fake Tool Owner' })
  const request: UserRaycastBuildToolRequest = { stage: 'install', file: '/private/fake-tool', args: [], cwd: lease.workspace, env: {}, timeout: 5_000 }
  return { store, lease, request }
}
function fakeChild(pid: number | undefined) {
  return Object.assign(new EventEmitter(), { pid, exitCode: null as number | null, signalCode: null,
    stdout: new PassThrough(), stderr: new PassThrough() }) as unknown as ChildProcess & { stdout: PassThrough; stderr: PassThrough }
}
const tick = () => new Promise<void>(resolve => setImmediate(resolve))

test('a synchronous launch failure records not-started without attempting stop', async t => {
  const f = workspace(t), stops: ChildProcess[] = []
  const owner = createUserRaycastBuildToolOwner({ lease: f.lease, launch: () => { throw Error('launch failed before a child existed') }, stop: async child => { stops.push(child) } })
  await assert.rejects(owner.run(f.request), /launch failed before a child existed/u)
  assert.deepEqual(stops, [])
  assert.equal(f.store.readActivity(f.lease.id).tools[0]?.phase, 'not-started')
  await owner.close()
  assert.equal(f.store.readActivity(f.lease.id).state, 'released')
})

test('an asynchronous pre-PID child error is stopped before the intent becomes not-started', async t => {
  const f = workspace(t), child = fakeChild(undefined), events: string[] = []
  const owner = createUserRaycastBuildToolOwner({ lease: f.lease, launch: () => { queueMicrotask(() => child.emit('error', Error('early child error'))); return child },
    stop: async selected => { assert.equal(selected, child); events.push('stop'); assert.equal(f.store.readActivity(f.lease.id).tools[0]?.phase, 'pending') } })
  await assert.rejects(owner.run(f.request), /early child error/u)
  assert.deepEqual(events, ['stop'])
  assert.equal(f.store.readActivity(f.lease.id).tools[0]?.phase, 'not-started')
  await owner.close()
})

test('PID bookkeeping failure never prevents cleanup of the actual launched child', async t => {
  const child = fakeChild(456), events: string[] = []
  const lease = { workspace: '/private/fake', assertCurrent() {}, beginTool() { return { id: 'a'.repeat(32), spawned() { events.push('record-pid'); throw Error('journal write failed') }, stopped() { events.push('record-stopped') }, notStarted() { events.push('record-not-started') } } }, release() { events.push('release') } }
  const owner = createUserRaycastBuildToolOwner({ lease, launch: () => child, stop: async selected => { assert.equal(selected, child); events.push('stop') } })
  await assert.rejects(owner.run({ stage: 'build', file: 'fake', args: [], cwd: '/private/fake', env: {}, timeout: 1_000 }), /journal write failed/u)
  assert.deepEqual(events, ['record-pid', 'stop'])
  await owner.close()
  assert.deepEqual(events, ['record-pid', 'stop', 'release'])
})

test('failed stop retains the exact child for retry and a completed close is idempotent', async t => {
  const f = workspace(t), child = fakeChild(567), stops: ChildProcess[] = []
  const owner = createUserRaycastBuildToolOwner({ lease: f.lease, launch: () => { queueMicrotask(() => child.emit('close', 0, null)); return child },
    stop: async selected => { stops.push(selected); if (stops.length === 1) throw Error('stop failed once') } })
  await assert.rejects(owner.run(f.request), /stop failed once/u)
  assert.equal(stops[0], child)
  assert.equal(f.store.readActivity(f.lease.id).tools[0]?.phase, 'running')
  await owner.close()
  assert.deepEqual(stops, [child, child])
  assert.equal(f.store.readActivity(f.lease.id).tools[0]?.phase, 'stopped')
  assert.equal(f.store.readActivity(f.lease.id).state, 'released')
  await owner.close()
  assert.deepEqual(stops, [child, child])
})

test('close cancels and drains a live run before release, and overlapping runs are refused', async t => {
  const f = workspace(t), child = fakeChild(678)
  let releaseStop!: () => void, stopEntered!: () => void
  const entered = new Promise<void>(resolve => { stopEntered = resolve }), stopping = new Promise<void>(resolve => { releaseStop = resolve })
  const owner = createUserRaycastBuildToolOwner({ lease: f.lease, launch: () => child, stop: async selected => { assert.equal(selected, child); stopEntered(); await stopping } })
  const run = owner.run(f.request)
  await tick()
  await assert.rejects(owner.run({ ...f.request, stage: 'build' }), /unavailable or busy/u)
  let closed = false
  const close = owner.close().then(() => { closed = true })
  await entered
  await tick()
  assert.equal(closed, false, 'Close must wait for the actual child stop attempt')
  assert.equal(f.store.readActivity(f.lease.id).state, 'active')
  assert.equal(f.store.readActivity(f.lease.id).tools[0]?.phase, 'running')
  releaseStop()
  await assert.rejects(run, /canceled/u)
  await close
  assert.equal(f.store.readActivity(f.lease.id).tools[0]?.phase, 'stopped')
  assert.equal(f.store.readActivity(f.lease.id).state, 'released')
  await assert.rejects(owner.run(f.request), /unavailable or busy/u)
})

test('bounded output, timeout and caller cancellation all stop their fake children', async t => {
  const f = workspace(t), outputChild = fakeChild(789), outputStops: ChildProcess[] = []
  const outputOwner = createUserRaycastBuildToolOwner({ lease: f.lease, launch: () => outputChild, stop: async child => { outputStops.push(child) } })
  const outputRun = outputOwner.run(f.request)
  await tick()
  outputChild.stdout!.write(Buffer.alloc(128 * 1024 + 1))
  await assert.rejects(outputRun, /output exceeded its bound/u)
  assert.deepEqual(outputStops, [outputChild])
  assert.equal(f.store.readActivity(f.lease.id).tools[0]?.phase, 'stopped')
  await outputOwner.close()

  const timed = workspace(t), timeoutChild = fakeChild(845), timeoutStops: ChildProcess[] = []
  const timeoutOwner = createUserRaycastBuildToolOwner({ lease: timed.lease, launch: () => timeoutChild, stop: async child => { timeoutStops.push(child) } })
  await assert.rejects(timeoutOwner.run({ ...timed.request, timeout: 10 }), /canceled or timed out/u)
  assert.deepEqual(timeoutStops, [timeoutChild])
  assert.equal(timed.store.readActivity(timed.lease.id).tools[0]?.phase, 'stopped')
  await timeoutOwner.close()

  const g = workspace(t), cancelChild = fakeChild(890), cancelStops: ChildProcess[] = [], controller = new AbortController()
  const cancelOwner = createUserRaycastBuildToolOwner({ lease: g.lease, launch: () => cancelChild, stop: async child => { cancelStops.push(child) } })
  const canceled = cancelOwner.run({ ...g.request, signal: controller.signal })
  await tick(); controller.abort()
  await assert.rejects(canceled, /canceled/u)
  assert.deepEqual(cancelStops, [cancelChild])
  assert.equal(g.store.readActivity(g.lease.id).tools[0]?.phase, 'stopped')
  await cancelOwner.close()
})
