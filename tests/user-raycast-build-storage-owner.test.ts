import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import type { ChildProcess } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { lstatSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { after, test, type TestContext } from 'node:test'
import { build, stop } from 'esbuild'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'
import { createUserRaycastBuildStorageOwner, type UserRaycastBuildStorageOwner } from '../src/user-raycast-build-storage-owner.ts'
import { decodeUserRaycastBuildStorageFrame, encodeUserRaycastBuildStorageFrame, snapshotUserRaycastBuildStorageRequest, type UserRaycastBuildStorageRequest } from '../src/user-raycast-build-storage-protocol.ts'
import { hasOwnedChildRetired, spawnOwnedChild } from '../src/user-raycast-process.ts'

after(() => stop())
const tick = () => new Promise<void>(resolve => setImmediate(resolve))
function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-storage-owner-')), temporaryRoot = join(root, 'temporary'), registryRoot = join(root, 'registry')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid })
  const lease = store.create({ digest: 'd'.repeat(64), command: 'run', title: 'Storage Owner Fixture' }), owners: UserRaycastBuildStorageOwner[] = []
  t.after(async () => { for (const owner of owners) await owner.close(); rmSync(root, { recursive: true, force: true }) })
  const workerPath = join(root, 'build-storage-worker.mjs')
  const owner = (extra: Partial<Parameters<typeof createUserRaycastBuildStorageOwner>[0]> = {}) => {
    const owner = createUserRaycastBuildStorageOwner({ nodePath: process.execPath, workerPath, registryRoot, temporaryRoot, store, ...extra })
    owners.push(owner); return owner
  }
  return { root, temporaryRoot, registryRoot, store, lease, workerPath, owner }
}
function fakeChild() {
  const emitter = new EventEmitter() as ChildProcess
  Object.assign(emitter, { pid: 123, exitCode: null, signalCode: null, stdin: new PassThrough(), stdout: new PassThrough(), stderr: new PassThrough() })
  return emitter
}
function respond(child: ChildProcess, transform: (request: UserRaycastBuildStorageRequest) => unknown = request => ({ version: 1, nonce: request.nonce,
  results: request.targets.map(pin => ({ id: pin.id, state: 'measured', bytes: 1, files: 1, directories: 1 })) })) {
  child.stdin!.once('data', (chunk: Buffer) => {
    const request = snapshotUserRaycastBuildStorageRequest(decodeUserRaycastBuildStorageFrame(chunk))
    queueMicrotask(() => { (child.stdout! as PassThrough).write(encodeUserRaycastBuildStorageFrame(transform(request) as never)); child.emit('close', 0) })
  })
}

test('the real fixed worker counts a private recorded tree and retires before returning', { timeout: 10_000 }, async t => {
  const f = fixture(t), file = join(f.lease.workspace, 'file.txt'), nested = join(f.lease.workspace, 'source')
  mkdirSync(nested, { mode: 0o700 }); writeFileSync(file, 'five!'); writeFileSync(join(nested, 'leaf'), 'seven!!')
  await build({ entryPoints: [fileURLToPath(new URL('../src/user-raycast-build-storage-worker.ts', import.meta.url))], outfile: f.workerPath,
    bundle: true, format: 'esm', platform: 'node', target: 'node24', logLevel: 'silent' })
  const children: ChildProcess[] = []
  const owner = f.owner({ launch: (file, args, options) => {
    assert.equal(options.env.HOME, process.env.HOME)
    assert.equal(options.env.NODE_OPTIONS, undefined); assert.equal(options.env.DYLD_INSERT_LIBRARIES, undefined)
    assert.equal(options.detached, true); assert.equal(options.shell, false); assert.ok(args.includes('--max-old-space-size=64'))
    const child = spawnOwnedChild(file, args, options); children.push(child); return child
  } })
  const result = await owner.measure([f.lease.id])
  assert.deepEqual(result, [{ id: f.lease.id, state: 'measured', bytes: lstatSync(join(f.lease.workspace, '.tockteam-build-workspace.json')).size + 12, files: 3, directories: 2 }])
  assert.equal(children.length, 1); assert.equal(children[0]!.exitCode, 0)
  assert.equal(hasOwnedChildRetired(children[0]!), true)
  assert.equal(Object.isFrozen(result), true); assert.equal(Object.isFrozen(result[0]), true)
  await owner.close()
})

test('close owns preparation before the first await and rejects further work without spawning', async t => {
  const f = fixture(t); let launched = 0
  const owner = f.owner({ launch: () => { launched++; return fakeChild() }, stop: async () => {} })
  const task = owner.measure([f.lease.id]); const rejected = assert.rejects(task, /canceled/u)
  await owner.close(); await rejected
  assert.equal(launched, 0)
  await assert.rejects(owner.measure([f.lease.id]), /unavailable|busy/u)
})

test('invalid and unknown IDs never spawn and uncertain records stay unavailable', async t => {
  const f = fixture(t); let launched = 0
  const owner = f.owner({ launch: () => { launched++; return fakeChild() }, stop: async () => {} })
  for (const ids of [[], ['../outside'], [f.lease.id, f.lease.id], Array(33).fill(f.lease.id)]) await assert.rejects(owner.measure(ids))
  assert.deepEqual(await owner.measure(['f'.repeat(32)]), [{ id: 'f'.repeat(32), state: 'unavailable' }])
  assert.equal(launched, 0)
})

test('cancel waits for the actual child stop even after its folder marker changes', async t => {
  const f = fixture(t), child = fakeChild(), started = Promise.withResolvers<void>(), stopping = Promise.withResolvers<void>(), stopped = Promise.withResolvers<void>()
  const owner = f.owner({ launch: () => { started.resolve(); return child }, stop: async exact => { assert.equal(exact, child); stopping.resolve(); await stopped.promise } })
  const task = owner.measure([f.lease.id]); const rejected = assert.rejects(task, /canceled/u)
  await started.promise
  writeFileSync(join(f.lease.workspace, '.tockteam-build-workspace.json'), 'changed')
  let closed = false; const close = owner.close().then(() => { closed = true })
  await stopping.promise; await tick(); assert.equal(closed, false)
  assert.equal(child.stdin!.destroyed, true); assert.equal(child.stdout!.destroyed, true); assert.equal(child.stderr!.destroyed, true)
  stopped.resolve(); await close; await rejected
})

test('failed stops retain the exact child for close retries and block another scan', async t => {
  const f = fixture(t), child = fakeChild(); let stops = 0
  respond(child)
  const owner = f.owner({ launch: () => child, stop: async exact => { assert.equal(exact, child); if (++stops < 3) throw Error('retained stop failure') } })
  await assert.rejects(owner.measure([f.lease.id]), /retained stop failure/u)
  await assert.rejects(owner.measure([f.lease.id]), /unavailable|busy/u)
  await assert.rejects(owner.close(), /cleanup is still pending/u)
  await owner.close(); await owner.close()
  assert.equal(stops, 3)
})

test('oversized output closes both read pipes while a failed stop remains retained', async t => {
  const f = fixture(t), child = fakeChild(); let stops = 0
  child.stdin!.once('data', () => queueMicrotask(() => (child.stdout! as PassThrough).write(Buffer.alloc(65_537))))
  const owner = f.owner({ launch: () => child, stop: async () => { if (++stops === 1) throw Error('pending stop') } })
  await assert.rejects(owner.measure([f.lease.id]), error => error instanceof AggregateError && error.errors.some(row => /output exceeded/u.test(String(row))))
  assert.equal(child.stdout!.destroyed, true); assert.equal(child.stderr!.destroyed, true); assert.equal(child.stdout!.listenerCount('data'), 0)
  child.emit('error', Error('late owned error'))
  await owner.close()
})

test('forged responses are rejected and still stop the owned handle', async t => {
  const f = fixture(t), child = fakeChild(); let stops = 0
  respond(child, request => ({ version: 1, nonce: '0'.repeat(32), results: request.targets.map(pin => ({ id: pin.id, state: 'limited' })) }))
  const owner = f.owner({ launch: () => child, stop: async exact => { assert.equal(exact, child); stops++ } })
  await assert.rejects(owner.measure([f.lease.id]), /Invalid build storage/u)
  assert.equal(stops, 1)
})

test('ownership changed during cleanup cannot publish a successful measurement', async t => {
  const f = fixture(t), child = fakeChild()
  respond(child)
  const owner = f.owner({ launch: () => child, stop: async () => { writeFileSync(join(f.lease.workspace, '.tockteam-build-workspace.json'), 'changed during stop') } })
  assert.deepEqual(await owner.measure([f.lease.id]), [{ id: f.lease.id, state: 'unavailable' }])
})

test('target count is captured and bounded before inspecting proxy-backed input arrays', async t => {
  const f = fixture(t); let reads = 0, inspected = 0
  const ids = Array.from({ length: 33 }, (_, index) => index.toString(16).padStart(32, '0'))
  const proxy = new Proxy(ids, { get(target, key, receiver) { if (key === 'length') return ++reads < 3 ? 1 : 33; return Reflect.get(target, key, receiver) } })
  const owner = f.owner({ store: { inspect: () => { inspected++; throw Error('unknown') } } })
  await assert.rejects(owner.measure(proxy), /Invalid build storage targets/u)
  assert.equal(inspected, 0)
})

test('an already-closed fixed worker never receives signals through its former numeric group', async t => {
  const f = fixture(t), child = fakeChild(), originalKill = process.kill, signals: unknown[] = []
  child.stdin!.once('data', (chunk: Buffer) => {
    const request = snapshotUserRaycastBuildStorageRequest(decodeUserRaycastBuildStorageFrame(chunk))
    queueMicrotask(() => {
      (child.stdout! as PassThrough).write(encodeUserRaycastBuildStorageFrame({ version: 1, nonce: request.nonce, results: request.targets.map(pin => ({ id: pin.id, state: 'limited' })) }))
      Object.assign(child, { exitCode: 0 }); child.emit('close', 0)
    })
  })
  const owner = f.owner({ launch: () => child })
  // Purely local interception: no saved/fake numeric identifier reaches the operating system.
  process.kill = ((pid: number, signal: unknown) => {
    signals.push({ pid, signal })
    if (signal === 0) throw Object.assign(Error('absent fixture group'), { code: 'ESRCH' })
    return true
  }) as typeof process.kill
  try {
    assert.deepEqual(await owner.measure([f.lease.id]), [{ id: f.lease.id, state: 'limited' }])
    assert.deepEqual(signals, [])
    await owner.close()
  } finally { process.kill = originalKill }
})

test('the Host deadline stops an owned unresponsive first-party worker before returning', { timeout: 8_000 }, async t => {
  const f = fixture(t), children: ChildProcess[] = []
  writeFileSync(f.workerPath, 'process.stdin.resume(); setInterval(() => {}, 1000)\n')
  const owner = f.owner({ limits: { depth: 1, entries: 1, bytes: 1, milliseconds: 1 }, launch: (file, args, options) => {
    const child = spawnOwnedChild(file, args, options); children.push(child); return child
  } })
  await assert.rejects(owner.measure([f.lease.id]), /timed out/u)
  assert.equal(children.length, 1); assert.ok(children[0]!.signalCode !== null || children[0]!.exitCode !== null)
  assert.equal(hasOwnedChildRetired(children[0]!), true)
})

test('retained storage children keep an error listener alive through failed-stop retries', async t => {
  const f = fixture(t), child = fakeChild(); let stops = 0
  child.stdin!.once('data', () => queueMicrotask(() => child.emit('error', Error('First owned reader error'))))
  const owner = f.owner({ launch: () => child, stop: async actual => {
    assert.equal(actual, child)
    if (++stops === 1) throw Error('Fixture reader stop awaits retry')
    if (stops === 2) assert.doesNotThrow(() => child.emit('error', Error('Repeated owned reader error during retry')))
    Object.assign(child, { exitCode: 0 }); child.emit('close', 0)
  } })
  await assert.rejects(owner.measure([f.lease.id]), AggregateError)
  await assert.rejects(owner.measure([f.lease.id]), /unavailable|busy/u)
  await owner.close()
  assert.equal(stops, 2)
})
