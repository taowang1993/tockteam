import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { chmodSync, constants, closeSync, fstatSync, lstatSync, openSync, readSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { userRaycastMacToolchain } from './user-raycast-applications-build.mjs'
import { hasOwnedChildRetired, spawnOwnedChild, watchTrackedChild } from './trusted-raycast-process.mjs'
import { observePackagedSystemUrl } from './raycast-system-url-delivery-proof.mjs'

const repo = dirname(import.meta.dirname)
const url = 'tockteam://extensions/Fixture%20Author/command-owner-proof/target?arguments=%7B%22query%22%3A%22%20%20Target%20%E6%9D%8E%20%20%22%7D&fallbackText=Fallback%20%E6%96%87&launchType=background'
const flag = '--tockteam-launcher-open-url-command-link-proof'
const sourcePaths = ['scripts/raycast-system-url-delivery-helper.mm', 'scripts/raycast-system-url-delivery-native.h', 'src/user-raycast-process-target.h'].map(path => join(repo, path))
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const directoryIdentity = stat => ['dev', 'ino', 'uid', 'mode'].map(key => String(stat[key]))
const fileIdentity = stat => [...directoryIdentity(stat), ...['size', 'mtimeNs', 'ctimeNs'].map(key => String(stat[key]))]

function privateRoot(root, expected) {
  const stat = lstatSync(root, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (Number(stat.mode) & 0o7777) === 0o700)
  assert.equal(realpathSync(root), root)
  if (expected) assert.deepEqual(directoryIdentity(stat), expected, 'Helper directory changed')
  return directoryIdentity(stat)
}

function pinnedFile(path, sha256, limit, executable = false, privateMode = true) {
  const before = lstatSync(path, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === BigInt(process.getuid())
    && before.size > 0n && before.size <= BigInt(limit), 'Invalid pinned helper file')
  if (privateMode) assert.equal(Number(before.mode) & 0o7777, executable ? 0o700 : 0o600)
  else assert.equal(Number(before.mode) & 0o022, 0)
  assert.equal(realpathSync(path), path)
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  let bytes
  try {
    assert.deepEqual(fileIdentity(fstatSync(fd, { bigint: true })), fileIdentity(before))
    const buffer = Buffer.alloc(Math.min(65_536, limit + 1)), chunks = []
    let total = 0
    for (;;) {
      const count = readSync(fd, buffer, 0, Math.min(buffer.length, limit + 1 - total), null)
      if (count === 0) break
      total += count
      assert.ok(total <= limit, 'Pinned helper file grew beyond its bound')
      chunks.push(Buffer.from(buffer.subarray(0, count)))
    }
    assert.equal(total, Number(before.size))
    bytes = Buffer.concat(chunks, total)
    assert.deepEqual(fileIdentity(fstatSync(fd, { bigint: true })), fileIdentity(before))
  } finally { closeSync(fd) }
  assert.deepEqual(fileIdentity(lstatSync(path, { bigint: true })), fileIdentity(before))
  if (sha256 !== undefined) assert.equal(hash(bytes), sha256, 'Pinned helper file changed')
  return bytes
}

async function runOwned(file, args, { root, input, signal, timeoutMs, outputLimit, onChild }) {
  signal?.throwIfAborted()
  const child = spawnOwnedChild(file, args, {
    cwd: root, detached: true, shell: false, stdio: [input ? 'pipe' : 'ignore', 'pipe', 'pipe'],
    env: { HOME: process.env.HOME, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C', TMPDIR: root, CLANG_MODULE_CACHE_PATH: join(root, 'modules') },
  })
  const retire = watchTrackedChild(child)
  let timer, onAbort, stdout = '', stderr = '', total = 0
  try {
    const completed = new Promise((resolve, reject) => {
      const collect = which => chunk => {
        total += chunk.length
        if (total > outputLimit) { reject(Error('Native helper output exceeded its bound')); return }
        if (which === 'stdout') stdout += chunk.toString('utf8')
        else stderr += chunk.toString('utf8')
      }
      child.stdout.on('data', collect('stdout')); child.stderr.on('data', collect('stderr'))
      child.once('error', reject)
      child.once('close', (code, closedSignal) => resolve({ code, signal: closedSignal, stdout, stderr, pid: child.pid }))
      if (input) { child.stdin.on('error', reject); child.stdin.end(input) }
    })
    void completed.catch(() => {})
    onChild?.(child)
    const result = await Promise.race([completed, new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error('Native helper timed out')), timeoutMs)
    }), ...(signal ? [new Promise((_, reject) => {
      if (signal.aborted) reject(signal.reason)
      else { onAbort = () => reject(signal.reason); signal.addEventListener('abort', onAbort, { once: true }) }
    })] : [])])
    return result
  } finally {
    clearTimeout(timer)
    if (onAbort) signal.removeEventListener('abort', onAbort)
    await retire(250)
    assert.equal(hasOwnedChildRetired(child, { group: true }), true, 'Original helper group did not retire')
  }
}

/** Build a separate first-party proof sender; never change the signed product. */
export async function buildSystemUrlDeliveryHelper(root) {
  assert.equal(process.platform, 'darwin')
  const rootIdentity = privateRoot(root)
  const sources = sourcePaths.map(path => ({ path, sha256: hash(pinnedFile(path, undefined, 65_536, false, false)) }))
  const [clang, sdk] = userRaycastMacToolchain()
  const executable = join(root, 'system-url-helper')
  assert.throws(() => lstatSync(executable), { code: 'ENOENT' })
  const compilation = await runOwned(clang + '++', [
    '-arch', 'arm64', '-arch', 'x86_64', '-mmacosx-version-min=12.0', '-isysroot', sdk,
    '-std=c++17', '-fobjc-arc', '-fblocks', '-O2', '-Wall', '-Wextra', '-I', join(repo, 'src'),
    '-framework', 'Foundation', '-framework', 'AppKit', '-framework', 'ApplicationServices', '-framework', 'CoreServices',
    sources[0].path, '-o', executable,
  ], { root, timeoutMs: 60_000, outputLimit: 1024 * 1024 })
  assert.equal(compilation.code, 0, 'Native helper compilation failed: ' + compilation.stderr)
  assert.equal(compilation.signal, null)
  for (const source of sources) pinnedFile(source.path, source.sha256, 65_536, false, false)
  privateRoot(root, rootIdentity)
  chmodSync(executable, 0o700)
  const bytes = pinnedFile(executable, undefined, 4 * 1024 * 1024, true)
  assert.equal(bytes.readUInt32BE(0), 0xcafebabe)
  assert.equal(bytes.readUInt32BE(4), 2)
  assert.deepEqual([bytes.readUInt32BE(8), bytes.readUInt32BE(28)].sort(), [0x1000007, 0x100000c])
  const proof = { kind: 'tockteam-system-url-delivery-helper-v1', root, rootIdentity, executable: { path: executable, sha256: hash(bytes), bytes: bytes.length }, sources, toolchain: { compiler: clang + '++', sdk }, compilation: { ...compilation, retired: true } }
  const proofPath = join(root, 'helper-proof.json')
  const proofBytes = Buffer.from(JSON.stringify(proof, null, 2) + '\n')
  writeFileSync(proofPath, proofBytes, { mode: 0o600, flag: 'wx' })
  return { path: proofPath, sha256: hash(proofBytes), proof }
}

export function readSystemUrlDeliveryHelper(proofPath, sha256) {
  assert.match(sha256, /^[a-f0-9]{64}$/u)
  const proof = JSON.parse(pinnedFile(proofPath, sha256, 64 * 1024).toString('utf8'))
  assert.equal(proof.kind, 'tockteam-system-url-delivery-helper-v1')
  assert.equal(proofPath, join(proof.root, 'helper-proof.json'))
  privateRoot(proof.root, proof.rootIdentity)
  assert.equal(proof.executable.path, join(proof.root, 'system-url-helper'))
  assert.match(proof.executable.sha256, /^[a-f0-9]{64}$/u)
  assert.equal(pinnedFile(proof.executable.path, proof.executable.sha256, 4 * 1024 * 1024, true).length, proof.executable.bytes)
  assert.ok(Array.isArray(proof.sources))
  assert.deepEqual(proof.sources.map(source => source.path), sourcePaths, 'Require the exact three first-party helper sources')
  for (const source of proof.sources) {
    assert.deepEqual(Object.keys(source).sort(), ['path', 'sha256'])
    assert.match(source.sha256, /^[a-f0-9]{64}$/u)
    pinnedFile(source.path, source.sha256, 65_536, false, false)
  }
  return Object.freeze({ proofPath, sha256, proof })
}

export async function invokeSystemUrlDeliveryHelper(helper, operation, request, { signal, onChild, onResult } = {}) {
  assert.ok(operation === 'inspect' || operation === 'deliver')
  assert.equal(request.approvedDelivery, true); assert.equal(request.url, url)
  const current = readSystemUrlDeliveryHelper(helper.proofPath, helper.sha256)
  assert.deepEqual(current.proof, helper.proof)
  const input = Buffer.from(JSON.stringify({ ...request, operation }))
  assert.ok(input.length <= 8192)
  const result = await runOwned(current.proof.executable.path, [], { root: current.proof.root, input, signal, timeoutMs: 5_000, outputLimit: 16 * 1024, onChild })
  onResult?.({ operation, ...result, retired: true })
  assert.equal(result.code, 0, 'Native helper refused: ' + result.stdout + result.stderr)
  assert.equal(result.signal, null); assert.equal(result.stderr, '')
  return JSON.parse(result.stdout)
}

export function encodeSystemUrlPermissionRequest(operation, request) {
  assert.ok(operation === 'inspect-permission' || operation === 'request-permission', 'Unknown permission operation')
  const field = operation === 'inspect-permission' ? 'receiver' : 'target'
  const record = (value, keys) => {
    assert.ok(value && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null), 'Permission input must be a plain record')
    assert.deepEqual(Reflect.ownKeys(value).sort(), keys.toSorted(), 'Unexpected permission input fields')
    for (const descriptor of Object.values(Object.getOwnPropertyDescriptors(value))) {
      assert.ok(Object.hasOwn(descriptor, 'value') && descriptor.enumerable, 'Permission input must contain only data fields')
    }
  }
  record(request, ['approvedPermissionPrompt', field])
  assert.equal(request.approvedPermissionPrompt, true, 'Dedicated permission-prompt approval is required')
  const target = request[field]
  const keys = ['pid', 'path', 'uid', 'parentPid', 'group', 'executablePath']
  if (field === 'target') keys.push('startedAt', 'parentStartedAt', 'bundleId')
  record(target, keys)
  for (const key of ['pid', 'parentPid', 'group']) assert.ok(Number.isSafeInteger(target[key]) && target[key] > 0 && target[key] <= 2147483647)
  assert.notEqual(target.pid, process.pid)
  assert.equal(target.group, target.pid); assert.equal(target.parentPid, process.pid)
  assert.equal(target.uid, process.getuid())
  const prefix = repo + '/.cache/raycast-installed-proof.noindex-'
  const suffix = '/transition.noindex/Applications/TockTeam Desktop.app'
  assert.ok(typeof target.path === 'string' && target.path.startsWith(prefix) && target.path.endsWith(suffix))
  assert.match(target.path.slice(prefix.length, -suffix.length), /^[A-Za-z0-9]{1,96}$/u)
  assert.equal(target.executablePath, target.path + '/Contents/MacOS/TockTeam Desktop')
  if (field === 'target') {
    for (const key of ['startedAt', 'parentStartedAt']) assert.ok(Number.isSafeInteger(target[key]) && target[key] > 0)
    assert.equal(target.bundleId, 'ai.deepseek.tockteam-desktop')
  }
  const input = Buffer.from(JSON.stringify({ operation, ...request }))
  assert.ok(input.length <= 8192)
  return input
}

/** Consent and delivery have separate approval, schemas and wait policies. */
export async function invokeSystemUrlPermissionHelper(helper, operation, request, { signal, onChild, onResult } = {}) {
  const input = encodeSystemUrlPermissionRequest(operation, request)
  const current = readSystemUrlDeliveryHelper(helper.proofPath, helper.sha256)
  assert.deepEqual(current.proof, helper.proof)
  const result = await runOwned(current.proof.executable.path, [], {
    root: current.proof.root, input, signal,
    timeoutMs: operation === 'request-permission' ? 120_000 : 5_000,
    outputLimit: 16 * 1024, onChild,
  })
  onResult?.({ operation, ...result, retired: true })
  assert.equal(result.code, 0, 'Permission helper refused: ' + result.stdout + result.stderr)
  assert.equal(result.signal, null); assert.equal(result.stderr, '')
  return JSON.parse(result.stdout)
}

/** A returned call is evidence of the query result, never of URL delivery. */
export async function runSystemUrlPermissionFlow({ approvedPermissionPrompt, receiver, requestPermission, assertReceiver, signal }) {
  assert.equal(approvedPermissionPrompt, true, 'Dedicated permission-prompt approval is required')
  assert.equal(typeof requestPermission, 'function'); assert.equal(typeof assertReceiver, 'function')
  const seed = {
    pid: receiver.pid, path: receiver.path, uid: process.getuid(), parentPid: process.pid,
    group: receiver.pid, executablePath: receiver.executable,
  }
  const inspectionRequest = { approvedPermissionPrompt, receiver: seed }
  encodeSystemUrlPermissionRequest('inspect-permission', inspectionRequest)
  const checkReceiver = async () => {
    signal?.throwIfAborted()
    await assertReceiver(receiver)
    signal?.throwIfAborted()
  }
  await checkReceiver()
  const inspected = await requestPermission('inspect-permission', inspectionRequest)
  assert.deepEqual(Object.keys(inspected).sort(), ['status', 'target'])
  assert.equal(inspected.status, 0)
  const permissionRequest = { approvedPermissionPrompt, target: inspected.target }
  const normalized = JSON.parse(encodeSystemUrlPermissionRequest('request-permission', permissionRequest).toString('utf8'))
  const target = Object.freeze(normalized.target)
  for (const [key, value] of Object.entries(seed)) assert.equal(target[key], value, 'Inspected receiver changed')
  await checkReceiver()
  const permission = await requestPermission('request-permission', { approvedPermissionPrompt, target })
  await checkReceiver()
  assert.deepEqual(Object.keys(permission).sort(), ['authorized', 'osStatus', 'permissionCalled', 'reason', 'status', 'targetAfter', 'targetBefore'])
  assert.equal(permission.status, 0); assert.equal(permission.reason, 'checked')
  assert.equal(permission.permissionCalled, true)
  assert.ok(Number.isInteger(permission.osStatus) && permission.osStatus >= -2147483648 && permission.osStatus <= 2147483647)
  assert.equal(permission.authorized, permission.osStatus === 0)
  assert.deepEqual(permission.targetBefore, target); assert.deepEqual(permission.targetAfter, target)
  return { target, permission }
}

/** The actual sender is injected so this orchestration can be checked without native calls. */
export async function runSystemUrlDeliveryFlow({ receiver, evaluateMain, deliver, assertReceiver, runFlow, signal, observationTimeoutMs = 10_000 }) {
  assert.ok(Number.isSafeInteger(receiver.pid) && receiver.pid > 1)
  assert.equal(receiver.executable, receiver.path + '/Contents/MacOS/TockTeam Desktop')
  assert.ok(Number.isSafeInteger(observationTimeoutMs) && observationTimeoutMs > 0 && observationTimeoutMs <= 10_000)
  const request = Object.freeze({ flag, url, nonce: randomBytes(32).toString('hex'), pid: receiver.pid, executable: receiver.executable })
  const checkReceiver = () => { signal?.throwIfAborted(); assertReceiver(receiver) }
  const observe = operation => evaluateMain(observePackagedSystemUrl, [operation, request], 'system-url-' + operation)
  const checkObservation = (value, armed, matching) => {
    for (const key of ['pid', 'executable', 'url', 'nonce']) assert.equal(value[key], request[key], 'URL observer identity changed')
    assert.equal(value.succeeded, true); assert.equal(value.armed, armed)
    if (matching !== undefined) {
      assert.equal(value.matchingEvents, matching); assert.equal(value.unexpectedEvents, 0); assert.equal(value.overflow, false)
    }
  }
  let armed = false, event, flow, succeeded = false
  const errors = []
  try {
    checkReceiver()
    armed = true
    const initial = await observe('arm')
    checkObservation(initial, true, 0)
    checkReceiver()
    const inspected = await deliver('inspect', { approvedDelivery: true, url, receiver: {
      pid: receiver.pid, path: receiver.path, uid: process.getuid(), parentPid: process.pid,
      group: receiver.pid, executablePath: receiver.executable,
    } })
    assert.equal(inspected.status, 0)
    const target = inspected.target
    assert.deepEqual(Object.keys(target).sort(), ['bundleId', 'executablePath', 'group', 'parentPid', 'parentStartedAt', 'path', 'pid', 'startedAt', 'uid'])
    for (const key of ['startedAt', 'parentStartedAt']) assert.ok(Number.isSafeInteger(target[key]) && target[key] > 0)
    assert.equal(target.pid, receiver.pid); assert.equal(target.group, receiver.pid)
    assert.equal(target.uid, process.getuid()); assert.equal(target.parentPid, process.pid)
    assert.equal(target.path, receiver.path); assert.equal(target.executablePath, receiver.executable)
    assert.equal(target.bundleId, 'ai.deepseek.tockteam-desktop')
    Object.freeze(target)
    checkReceiver()
    const delivery = await deliver('deliver', { approvedDelivery: true, url, target })
    assert.deepEqual(delivery, { status: 0 })
    const deadline = performance.now() + observationTimeoutMs
    let observation
    for (;;) {
      signal?.throwIfAborted()
      observation = await observe('read')
      checkObservation(observation, true)
      assert.equal(observation.unexpectedEvents, 0); assert.equal(observation.overflow, false)
      assert.ok(observation.matchingEvents === 0 || observation.matchingEvents === 1, 'Duplicate URL delivery')
      if (observation.matchingEvents === 1) break
      const remaining = deadline - performance.now()
      assert.ok(remaining > 0, 'Native URL event did not reach the receiver')
      await delay(Math.min(250, remaining), undefined, { signal })
    }
    event = { transport: 'macos-process-apple-event', url, pid: receiver.pid, executable: receiver.executable, nonce: request.nonce, target, delivery, observation }
    flow = await runFlow(event)
    checkReceiver()
    event.observation = await observe('read')
    checkObservation(event.observation, true, 1)
    succeeded = true
  } catch (error) { errors.push(error) }
  if (armed) {
    try { checkObservation(await observe('dispose'), false, succeeded ? 1 : undefined) }
    catch (error) { errors.push(error) }
  }
  if (errors.length === 1) throw errors[0]
  if (errors.length) throw new AggregateError(errors, 'URL flow or observer cleanup failed')
  return { event, flow }
}
