import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { buildSync } from 'esbuild'
// @ts-expect-error First-party exact-child test cleanup.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'
import { createUserRaycastBuildWorkspaceStore, type UserRaycastBuildRecoveryActorWriter, type UserRaycastBuildRecoveryClaim } from '../src/user-raycast-build-workspaces.ts'
import { decodeUserRaycastBuildRecoveryFrame, encodeUserRaycastBuildRecoveryFrame, snapshotUserRaycastBuildRecoveryResponse,
  USER_RAYCAST_BUILD_RECOVERY_FRAME_BYTES, type UserRaycastBuildRecoveryRequest } from '../src/user-raycast-build-recovery-protocol.ts'

type Closed = Readonly<{ code: number | null; signal: NodeJS.Signals | null }>
type RunningWorker = { child: ChildProcess; closed: Promise<Closed>; chunks: Buffer[]; stderr: Buffer[]; actor?: UserRaycastBuildRecoveryActorWriter; claim: UserRaycastBuildRecoveryClaim }
let sequence = 0
const id = () => (++sequence).toString(16).padStart(32, '0')
const waitClose = async (worker: RunningWorker, milliseconds = 5_000): Promise<Closed> => {
  let timer: ReturnType<typeof setTimeout> | undefined
  try { return await Promise.race([worker.closed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Private recovery worker did not close')), milliseconds) })]) }
  finally { clearTimeout(timer) }
}
const customFrame = (json: string): Buffer => { const bytes = Buffer.from(json), result = Buffer.alloc(bytes.length + 4); result.writeUInt32BE(bytes.length); bytes.copy(result, 4); return result }

function harness(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-recovery-worker-test-'))
  const workerPath = join(root, 'build-recovery-worker.mjs')
  const bundled = buildSync({ entryPoints: [fileURLToPath(new URL('../src/user-raycast-build-recovery-worker.ts', import.meta.url))], bundle: true,
    platform: 'node', format: 'esm', target: 'node24', write: false }).outputFiles![0]!.text
  writeFileSync(workerPath, bundled, { flag: 'wx', mode: 0o600 })
  const workers: RunningWorker[] = []
  t.after(async () => {
    const errors: unknown[] = []
    for (const worker of workers) {
      try { await stopOwnedChild(worker.child, 250, false); await waitClose(worker) } catch (error) { errors.push(error) }
    }
    if (errors.length) throw new AggregateError(errors, 'Preserving the private fixture because an owned child may still be running')
    rmSync(root, { recursive: true, force: true })
  })
  const createCase = (name: string, ownerPid = process.pid) => {
    const caseRoot = join(root, name), registryRoot = join(caseRoot, 'registry'), temporaryRoot = join(caseRoot, 'temporary')
    mkdirSync(temporaryRoot, { recursive: true, mode: 0o700 })
    const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid, randomId: id })
    const lease = store.create({ digest: 'a'.repeat(64), command: 'build', title: 'Private Worker Fixture' })
    lease.release()
    const claim = store.claimRecovery(store.inspectRecovery(lease.id))
    const actorDirectory = join(registryRoot, `recovery-actor-${lease.id}`)
    const start = (recordedPid?: number | ((actualPid: number) => number)): RunningWorker => {
      const actor = claim.beginActor()
      const child = spawn(process.execPath, ['--max-old-space-size=64', '--max-semi-space-size=4', workerPath], {
        cwd: root, env: { ...(process.env.HOME === undefined ? {} : { HOME: process.env.HOME }), NODE_DISABLE_COMPILE_CACHE: '1' }, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true,
      })
      // Retain the exact child and subscribe to close before recording or writing any request bytes.
      const worker: RunningWorker = { child, closed: Promise.resolve({ code: null, signal: null }), chunks: [], stderr: [], actor, claim }
      workers.push(worker)
      worker.closed = new Promise(resolve => child.once('close', (code, signal) => resolve({ code, signal })))
      child.stdout?.on('data', (chunk: Buffer) => worker.chunks.push(Buffer.from(chunk)))
      child.stderr?.on('data', (chunk: Buffer) => worker.stderr.push(Buffer.from(chunk)))
      child.on('error', () => {})
      child.stdin?.on('error', () => {})
      assert.ok(child.stdin && child.stdout && child.stderr, 'The retained worker must have its private pipes')
      assert.ok(Number.isSafeInteger(child.pid) && child.pid! > 0, 'The retained child must expose its own PID')
      const journalPid = typeof recordedPid === 'function' ? recordedPid(child.pid!) : recordedPid ?? child.pid!
      actor.spawned(journalPid)
      return worker
    }
    const request = (worker: RunningWorker, patch: Partial<UserRaycastBuildRecoveryRequest> = {}): UserRaycastBuildRecoveryRequest => {
      const admission = store.inspectRecoveryActor(lease.id, claim.nonce)
      return { version: 1, nonce: randomBytes(16).toString('hex'), registryRoot, temporaryRoot, actorId: worker.actor!.id,
        pin: admission.pin, milliseconds: 8_000, ...patch }
    }
    return { caseRoot, registryRoot, temporaryRoot, store, lease, claim, actorDirectory, start, request }
  }
  const send = (worker: RunningWorker, bytes: Buffer): void => {
    assert.equal(worker.child.stdin?.destroyed, false, 'Keep stdin open while the worker checks and replies')
    worker.child.stdin!.write(bytes)
    assert.equal(worker.child.stdin!.destroyed, false, 'The worker owns the response-side end of the live request pipe')
  }
  return { root, workerPath, bundled, createCase, send }
}

test('a pinned worker admits one unchanged running actor and leaves all workspace data present', async t => {
  const f = harness(t), c = f.createCase('valid'), worker = c.start(), request = c.request(worker)
  const before = c.store.inspectRecoveryActor(c.lease.id, c.claim.nonce)
  f.send(worker, encodeUserRaycastBuildRecoveryFrame(request))
  const closed = await waitClose(worker)
  assert.deepEqual(closed, { code: 0, signal: null })
  assert.equal(worker.child.stdin!.destroyed, true)
  const response = snapshotUserRaycastBuildRecoveryResponse(decodeUserRaycastBuildRecoveryFrame(Buffer.concat(worker.chunks)), request, worker.child.pid!)
  assert.deepEqual(response, { version: 1, nonce: request.nonce, id: c.lease.id, actorId: worker.actor!.id, pid: worker.child.pid, state: 'admitted' })
  const after = c.store.inspectRecoveryActor(c.lease.id, c.claim.nonce)
  assert.deepEqual(after.actor, { phase: 'running', id: worker.actor!.id, pid: worker.child.pid })
  after.assertCurrent()
  assert.deepEqual(after.pin, before.pin)
  assert.equal(existsSync(c.lease.workspace), true)
  assert.equal(existsSync(join(c.registryRoot, `recovery-claim-${c.lease.id}.json`)), true)
})

test('stale expected pins and replaced actor-file identities are refused without data removal', async t => {
  const f = harness(t)
  const stale = f.createCase('stale-pin'), staleWorker = stale.start(), staleRequest = stale.request(staleWorker)
  const modifiedPin = { ...staleRequest.pin, evidenceDigest: 'f'.repeat(64) }
  f.send(staleWorker, encodeUserRaycastBuildRecoveryFrame({ ...staleRequest, pin: modifiedPin }))
  assert.equal((await waitClose(staleWorker)).code, 1)
  assert.equal(staleWorker.chunks.length, 0); assert.equal(existsSync(stale.lease.workspace), true)

  const replaced = f.createCase('replaced-pin'), replacedWorker = replaced.start(), replacedRequest = replaced.request(replacedWorker)
  const startedPath = join(replaced.actorDirectory, 'started.json'), oldPath = join(replaced.caseRoot, 'old-started.json')
  const oldBytes = readFileSync(startedPath)
  renameSync(startedPath, oldPath); writeFileSync(startedPath, oldBytes, { mode: 0o600 })
  f.send(replacedWorker, encodeUserRaycastBuildRecoveryFrame(replacedRequest))
  assert.equal((await waitClose(replacedWorker)).code, 1)
  assert.equal(replacedWorker.chunks.length, 0); assert.equal(existsSync(replaced.lease.workspace), true)
})

test('wrong recorded actor PID and wrong claimant parent are refused without probing numeric metadata', async t => {
  const f = harness(t)
  const actorMismatch = f.createCase('actor-pid'), worker = actorMismatch.start(pid => pid === 2_147_483_647 ? pid - 1 : pid + 1)
  f.send(worker, encodeUserRaycastBuildRecoveryFrame(actorMismatch.request(worker)))
  assert.equal((await waitClose(worker)).code, 1)
  assert.equal(worker.chunks.length, 0)

  const otherOwner = process.pid === 2_147_483_647 ? process.pid - 1 : process.pid + 1
  const claimantMismatch = f.createCase('claimant-pid', otherOwner), otherWorker = claimantMismatch.start()
  f.send(otherWorker, encodeUserRaycastBuildRecoveryFrame(claimantMismatch.request(otherWorker)))
  assert.equal((await waitClose(otherWorker)).code, 1)
  assert.equal(otherWorker.chunks.length, 0)
})

test('wrong actor identifiers and nonmatching claim nonces are refused', async t => {
  const f = harness(t)
  const wrongActor = f.createCase('wrong-actor'), actorWorker = wrongActor.start(), actorRequest = wrongActor.request(actorWorker)
  f.send(actorWorker, encodeUserRaycastBuildRecoveryFrame({ ...actorRequest, actorId: 'f'.repeat(32) }))
  assert.equal((await waitClose(actorWorker)).code, 1); assert.equal(actorWorker.chunks.length, 0)

  const wrongNonce = f.createCase('wrong-nonce'), nonceWorker = wrongNonce.start(), nonceRequest = wrongNonce.request(nonceWorker)
  f.send(nonceWorker, encodeUserRaycastBuildRecoveryFrame({ ...nonceRequest, pin: { ...nonceRequest.pin, nonce: 'e'.repeat(32) } }))
  assert.equal((await waitClose(nonceWorker)).code, 1); assert.equal(nonceWorker.chunks.length, 0)
})

test('missing, extra, oversized, noncanonical, and trailing framed requests are refused', async t => {
  const f = harness(t)
  const sendBad = async (name: string, encode: (request: UserRaycastBuildRecoveryRequest) => Buffer) => {
    const c = f.createCase(name), worker = c.start(), request = c.request(worker)
    f.send(worker, encode(request))
    const closed = await waitClose(worker)
    assert.equal(closed.code, 1, name); assert.equal(worker.chunks.length, 0, name)
  }
  await sendBad('missing-fields', () => customFrame('{}'))
  await sendBad('extra-fields', request => customFrame(JSON.stringify({ ...request, extra: true })))
  await sendBad('noncanonical', request => customFrame(JSON.stringify(request).replace('"version":1', '"version": 1')))
  await sendBad('trailing-frame-data', request => Buffer.concat([encodeUserRaycastBuildRecoveryFrame(request), Buffer.from([0])]))
  await sendBad('oversized-frame', () => Buffer.alloc(USER_RAYCAST_BUILD_RECOVERY_FRAME_BYTES + 1))
  assert.doesNotMatch(f.bundled, /node:child_process|child_process|process\.fork|\bspawn\s*\(/u)
})

test('early EOF and no-GO startup terminate within their fixed bounds', async t => {
  const f = harness(t)
  const early = f.createCase('early-eof'), earlyWorker = early.start(), valid = encodeUserRaycastBuildRecoveryFrame(early.request(earlyWorker))
  earlyWorker.child.stdin!.write(valid.subarray(0, 8)); earlyWorker.child.stdin!.end()
  assert.equal((await waitClose(earlyWorker)).code, 1); assert.equal(earlyWorker.chunks.length, 0)

  const pending = f.createCase('no-go'), pendingWorker = pending.start(), began = Date.now()
  const closed = await waitClose(pendingWorker, 3_500)
  assert.equal(closed.code, 1); assert.equal(pendingWorker.chunks.length, 0)
  assert.ok(Date.now() - began < 3_500, 'Startup without GO is bounded by the worker startup deadline')
})

