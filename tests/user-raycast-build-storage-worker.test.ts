import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test, type TestContext } from 'node:test'
import { build, stop } from 'esbuild'
// @ts-expect-error The fixed first-party group helper operates only on this test's newly owned child.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'
import { decodeUserRaycastBuildStorageFrame, encodeUserRaycastBuildStorageFrame, snapshotUserRaycastBuildStorageResponse, USER_RAYCAST_BUILD_STORAGE_LIMITS } from '../src/user-raycast-build-storage-protocol.ts'

after(() => stop())
async function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-storage-wire-')), temporaryRoot = join(root, 'temporary'), registryRoot = join(root, 'registry'), workerPath = join(root, 'build-storage-worker.mjs')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid }), lease = store.create({ digest: 'f'.repeat(64), command: 'run', title: 'Worker Wire Fixture' })
  const children = new Set<ChildProcess>()
  const stops = new Map<ChildProcess, Promise<void>>()
  const retire = (child: ChildProcess): Promise<void> => {
    const pending = stops.get(child)
    if (pending) return pending
    const task = stopOwnedChild(child, 100, false).then(() => { children.delete(child) })
    stops.set(child, task)
    void task.catch(() => { stops.delete(child) })
    return task
  }
  t.after(async () => {
    for (const child of children) await retire(child)
    rmSync(root, { recursive: true, force: true })
  })
  await build({ entryPoints: [new URL('../src/user-raycast-build-storage-worker.ts', import.meta.url).pathname], outfile: workerPath,
    bundle: true, format: 'esm', platform: 'node', target: 'node24', logLevel: 'silent' })
  const request = { version: 1 as const, nonce: 'b'.repeat(32), registryRoot, temporaryRoot, targets: [store.inspect(lease.id).pin], limits: USER_RAYCAST_BUILD_STORAGE_LIMITS }
  const launch = () => {
    const env = Object.fromEntries(['HOME', 'TMPDIR', 'LANG', 'LC_ALL', 'LC_CTYPE', '__CF_USER_TEXT_ENCODING'].flatMap(key => process.env[key] === undefined ? [] : [[key, process.env[key]!]]))
    const child = spawn(process.execPath, ['--max-old-space-size=64', '--max-semi-space-size=4', workerPath], { detached: true, shell: false, env: { ...env, NODE_DISABLE_COMPILE_CACHE: '1' }, stdio: ['pipe', 'pipe', 'pipe'] })
    children.add(child)
    const chunks: Buffer[] = [], errors: Buffer[] = []; let bytes = 0, diagnostics = 0
    const done = new Promise<number | null>((resolve, reject) => {
      child.once('error', reject); child.once('close', resolve)
      child.stdout.on('data', (chunk: Buffer) => { bytes += chunk.length; if (bytes > 65_536) { child.stdout.destroy(); reject(Error('unexpected output overflow')) } else chunks.push(chunk) })
      child.stderr.on('data', (chunk: Buffer) => { diagnostics += chunk.length; if (diagnostics > 16_384) { child.stderr.destroy(); reject(Error('unexpected diagnostics overflow')) } else errors.push(chunk) })
      child.stdin.on('error', () => {})
    })
    void done.catch(() => {})
    const timer = setTimeout(() => { child.stdin.destroy(); void retire(child).catch(() => {}) }, 4_000)
    const finish = async () => {
      try {
        const code = await done
        await retire(child)
        assert.throws(() => process.kill(-child.pid!, 0), (error: NodeJS.ErrnoException) => error.code === 'ESRCH')
        return { code, output: Buffer.concat(chunks), diagnostic: Buffer.concat(errors) }
      } finally { clearTimeout(timer) }
    }
    return { child, finish }
  }
  return { root, workerPath, store, lease, request, launch }
}

test('worker accepts a split frame with a live parent pipe and returns only bounded opaque results', { timeout: 8_000 }, async t => {
  const f = await fixture(t), frame = encodeUserRaycastBuildStorageFrame(f.request), run = f.launch()
  run.child.stdin.write(frame.subarray(0, 3)); run.child.stdin.write(frame.subarray(3))
  const result = await run.finish()
  assert.equal(result.code, 0); assert.equal(result.diagnostic.length, 0)
  const response = snapshotUserRaycastBuildStorageResponse(decodeUserRaycastBuildStorageFrame(result.output), f.request)
  assert.equal(response.results[0]!.state, 'measured')
  assert.doesNotMatch(result.output.toString('utf8'), /(?:workspace|ownerPid|temporaryRoot|registryRoot|\/Users\/|\/private\/)/u)
})

test('parent pipe EOF cancels a complete request before a larger private tree finishes', { timeout: 8_000 }, async t => {
  const f = await fixture(t)
  for (let index = 0; index < 128; index++) writeFileSync(join(f.lease.workspace, `entry-${index}`), 'private')
  const run = f.launch(); run.child.stdin.end(encodeUserRaycastBuildStorageFrame(f.request))
  const result = await run.finish()
  assert.equal(result.code, 1); assert.equal(result.output.length, 0)
  assert.equal(readFileSync(join(f.lease.workspace, 'entry-0'), 'utf8'), 'private')
})

test('malformed, oversized and extra framed input exit without publishing metadata', { timeout: 8_000 }, async t => {
  const f = await fixture(t), frame = encodeUserRaycastBuildStorageFrame(f.request)
  for (const input of [Buffer.from([0xff, 0xff, 0xff, 0xff]), Buffer.concat([frame, frame]), Buffer.from([0, 0, 0, 1, 0x7b])]) {
    const run = f.launch(); run.child.stdin.write(input)
    const result = await run.finish()
    assert.equal(result.code, 1); assert.equal(result.output.length, 0); assert.equal(result.diagnostic.length, 0)
  }
})

test('an incomplete frame expires even while the parent retains the pipe', { timeout: 8_000 }, async t => {
  const f = await fixture(t), run = f.launch()
  run.child.stdin.write(Buffer.from([0, 0, 1]))
  const result = await run.finish()
  assert.equal(result.code, 1); assert.equal(result.output.length, 0)
})

test('a changed pin receives unavailable and an exhausted byte budget receives limited', { timeout: 8_000 }, async t => {
  const f = await fixture(t), wrong = { ...f.request, targets: [{ ...f.request.targets[0]!, recordDigest: '0'.repeat(64) }] }
  const first = f.launch(); first.child.stdin.write(encodeUserRaycastBuildStorageFrame(wrong))
  const changed = await first.finish()
  assert.equal(changed.code, 0)
  assert.deepEqual(snapshotUserRaycastBuildStorageResponse(decodeUserRaycastBuildStorageFrame(changed.output), wrong).results, [{ id: f.lease.id, state: 'unavailable' }])
  const small = { ...f.request, limits: { ...USER_RAYCAST_BUILD_STORAGE_LIMITS, bytes: 1 } }, second = f.launch()
  second.child.stdin.write(encodeUserRaycastBuildStorageFrame(small))
  const bounded = await second.finish()
  assert.equal(bounded.code, 0)
  assert.deepEqual(snapshotUserRaycastBuildStorageResponse(decodeUserRaycastBuildStorageFrame(bounded.output), small).results, [{ id: f.lease.id, state: 'limited' }])
})
