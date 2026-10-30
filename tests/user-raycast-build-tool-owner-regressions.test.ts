import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { test, type TestContext } from 'node:test'
import type { ChildProcess } from 'node:child_process'
import { createUserRaycastBuildToolOwner } from '../src/user-raycast-build-tools.ts'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'
import { buildUserRaycastSource } from '../src/user-raycast-source-build.ts'

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-tool-regression-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const temporaryRoot = join(root, 'temporary'); mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot: join(root, 'registry'), temporaryRoot, ownerPid: process.pid })
  const source = { digest: 'f'.repeat(64), command: 'build', title: 'Private Regression Fixture' }
  return { store, lease: store.create(source), other: store.create(source) }
}
function fakeChild() {
  return Object.assign(new EventEmitter(), { pid: 23456, exitCode: null, signalCode: null, stdout: new PassThrough(), stderr: new PassThrough() })
}

test('a durable owner rejects another workspace before recording intent or launching its tool', async t => {
  const f = fixture(t), child = fakeChild()
  let launches = 0, stops = 0
  const owner = createUserRaycastBuildToolOwner({ lease: f.lease, launch: () => {
    launches++; queueMicrotask(() => child.emit('close', 0, null)); return child as unknown as ChildProcess
  }, stop: async () => { stops++ } })
  await assert.rejects(owner.run({ stage: 'install', file: 'fake', args: [], cwd: f.other.workspace, env: {}, timeout: 1_000 }), /workspace/u)
  assert.equal(launches, 0)
  assert.equal(stops, 0)
  assert.deepEqual(f.store.readActivity(f.lease.id), { state: 'active', tools: [] })
  assert.deepEqual(f.store.readActivity(f.other.id), { state: 'active', tools: [] })
  await assert.rejects(buildUserRaycastSource({ source: 'never-read', candidate: {} as never, workspace: f.other.workspace, nodePath: process.execPath, tools: owner }), /workspace/u)
  assert.equal(existsSync(join(f.other.workspace, 'source')), false)
  symlinkSync(f.other.workspace, join(f.lease.workspace, 'source'))
  await assert.rejects(owner.run({ stage: 'build', file: 'fake', args: [], cwd: join(f.lease.workspace, 'source'), env: {}, timeout: 1_000 }), /workspace/u)
  assert.equal(launches, 0)
  assert.deepEqual(f.store.readActivity(f.lease.id), { state: 'active', tools: [] })
  await owner.close()
})

test('a failed stop retains child custody while closing output pipes instead of draining forever', async t => {
  const f = fixture(t), child = fakeChild()
  let stops = 0
  const owner = createUserRaycastBuildToolOwner({ lease: f.lease, launch: () => child as unknown as ChildProcess,
    stop: async () => { if (++stops === 1) throw Error('Private stop failed') } })
  const result = owner.run({ stage: 'build', file: 'fake', args: [], cwd: f.lease.workspace, env: {}, timeout: 1_000 })
  child.stdout.write(Buffer.alloc(128 * 1024 + 1))
  await assert.rejects(result, error => error instanceof AggregateError
    && error.errors.length === 2 && /output exceeded/u.test(String(error.errors[0])) && /Private stop failed/u.test(String(error.errors[1])))
  assert.equal(child.stdout.destroyed, true)
  assert.equal(child.stderr.destroyed, true)
  assert.equal(child.stdout.listenerCount('data'), 0)
  assert.equal(child.stderr.listenerCount('data'), 0)
  assert.equal(child.listenerCount('error'), 1, 'Keep error custody while the child may still be alive')
  assert.equal(f.store.readActivity(f.lease.id).tools[0]?.phase, 'running')
  await owner.close()
  assert.equal(stops, 2)
  assert.equal(child.listenerCount('error'), 0)
  assert.equal(f.store.readActivity(f.lease.id).state, 'released')
})

test('an ambiguous PID acknowledgement preserves durable running state while still stopping the actual child', async t => {
  const f = fixture(t), child = fakeChild()
  let stops = 0
  const lease = { ...f.lease, beginTool: (stage: 'install' | 'build') => {
    const writer = f.lease.beginTool(stage)
    return { ...writer, spawned: (pid: number) => { writer.spawned(pid); throw Error('Private acknowledgement failed') } }
  } }
  const owner = createUserRaycastBuildToolOwner({ lease, launch: () => child as unknown as ChildProcess, stop: async () => { stops++ } })
  await assert.rejects(owner.run({ stage: 'install', file: 'fake', args: [], cwd: f.lease.workspace, env: {}, timeout: 1_000 }), /acknowledgement failed/u)
  assert.equal(stops, 1)
  assert.equal(f.store.readActivity(f.lease.id).tools[0]?.phase, 'running')
  await assert.rejects(owner.close(), /ownership changed/u)
  assert.equal(stops, 1, 'A confirmed stopped child must not be signaled again to repair bookkeeping')
  assert.equal(f.store.readActivity(f.lease.id).state, 'active')
})

test('changed workspace custody cannot bypass stopping and cannot cause an already stopped child to be retried', async t => {
  const f = fixture(t), child = fakeChild()
  let stops = 0
  const marker = join(f.lease.workspace, '.tockteam-build-workspace.json'), changed = 'Private replacement metadata\n'
  const owner = createUserRaycastBuildToolOwner({ lease: f.lease, launch: () => {
    queueMicrotask(() => { writeFileSync(marker, changed); child.emit('close', 0, null) }); return child as unknown as ChildProcess
  }, stop: async selected => { assert.equal(selected, child); stops++ } })
  await assert.rejects(owner.run({ stage: 'build', file: 'fake', args: [], cwd: f.lease.workspace, env: {}, timeout: 1_000 }), /ownership changed/u)
  assert.equal(stops, 1)
  await assert.rejects(buildUserRaycastSource({ source: 'never-read', candidate: {} as never, workspace: f.lease.workspace, nodePath: process.execPath, tools: owner }), /ownership changed/u)
  await assert.rejects(owner.close(), /ownership changed/u)
  assert.equal(stops, 1)
})

test('a failed close retains the same child for a later close retry', async t => {
  const f = fixture(t), child = fakeChild(), stops: ChildProcess[] = []
  const owner = createUserRaycastBuildToolOwner({ lease: f.lease, launch: () => {
    queueMicrotask(() => child.emit('close', 0, null)); return child as unknown as ChildProcess
  }, stop: async selected => { stops.push(selected); if (stops.length < 3) throw Error('Private stop remains unconfirmed') } })
  await assert.rejects(owner.run({ stage: 'build', file: 'fake', args: [], cwd: f.lease.workspace, env: {}, timeout: 1_000 }), /unconfirmed/u)
  await assert.rejects(owner.close(), AggregateError)
  assert.equal(f.store.readActivity(f.lease.id).tools[0]?.phase, 'running')
  await owner.close()
  assert.deepEqual(stops, [child, child, child])
  assert.equal(f.store.readActivity(f.lease.id).state, 'released')
  await owner.close()
  assert.equal(stops.length, 3)
})
