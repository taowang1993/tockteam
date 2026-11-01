import assert from 'node:assert/strict'
import { types } from 'node:util'
import { createSnapshotProgressClient } from './saved-menu-worker-progress.mjs'
import { runComparisonWorkerEvidence } from './saved-menu-comparison-worker.mjs'

const phase = 'ipc-proof'
const fields = ['phase', 'childPid', 'parentPid', 'ownerSha256', 'rootDev', 'rootIno', 'rootUid', 'channelId']
function ownRecord(value, names) {
  assert.ok(value && typeof value === 'object' && !types.isProxy(value))
  assert.ok(Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
  const descriptors = Object.getOwnPropertyDescriptors(value)
  assert.deepEqual(Reflect.ownKeys(descriptors).sort(), [...names].sort())
  return Object.fromEntries(names.map(name => {
    const descriptor = descriptors[name]
    assert.ok(descriptor && Object.hasOwn(descriptor, 'value'))
    return [name, descriptor.value]
  }))
}

// Closed first-party IPC fixture: synthetic row data only; no harness, fixture I/O, child spawning, resource/benchmark clock sampling, or addon loading.
assert.equal(process.execPath, '/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node')
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.deepEqual(process.execArgv, [])
assert.equal(process.argv.length, 5)
const [ownerSha256, channelId, mode] = process.argv.slice(2)
for (const value of [ownerSha256, channelId]) assert.match(value, /^[a-f0-9]{64}$/u)
assert.ok(['saved', 'owner-changed'].includes(mode))
assert.equal(process.env.NODE_DISABLE_COMPILE_CACHE, '1')
for (const key of ['NODE_OPTIONS', 'NODE_PATH', 'ELECTRON_RUN_AS_NODE', 'NODE_V8_COVERAGE', 'NODE_COMPILE_CACHE']) assert.equal(process.env[key], undefined)
assert.ok(typeof process.env.HOME === 'string' && process.env.HOME.length > 0)
assert.ok(typeof process.env.TMPDIR === 'string' && process.env.TMPDIR.length > 0)
assert.equal(process.env.TMP, process.env.TMPDIR); assert.equal(process.env.TEMP, process.env.TMPDIR)
assert.ok(typeof process.send === 'function' && process.connected === true)

let client, capturedIdentity, released = false, resolveRelease, rejectRelease
let disconnectObserved = false, parentStopObserved = false
let progressCallbacks = 0, controlCallbacks = 0, controlPending = 0, drainSettled = false
let failure, failed = false, success = false, summary = null
const acknowledgements = []
const release = new Promise((resolve, reject) => { resolveRelease = resolve; rejectRelease = reject })
release.then(() => undefined, () => undefined)
const stop = reason => {
  if (!failed) { failed = true; failure = reason }
  if (client) client.abort(reason)
  rejectRelease(reason)
}
const onMessage = packet => {
  try {
    if (!released) {
      const copy = ownRecord(packet, ['type', ...fields])
      assert.equal(copy.type, 'captured'); assert.equal(copy.phase, phase)
      assert.equal(copy.childPid, process.pid); assert.equal(copy.parentPid, process.ppid)
      assert.equal(copy.ownerSha256, ownerSha256); assert.equal(copy.channelId, channelId)
      assert.equal(copy.rootUid, String(process.getuid()))
      capturedIdentity = Object.freeze(Object.fromEntries(fields.map(field => [field, copy[field]])))
      client = createSnapshotProgressClient({ identity: capturedIdentity, send(request, callback) {
        return process.send(request, error => { progressCallbacks++; callback(error) })
      } })
      released = true; resolveRelease(capturedIdentity)
    } else {
      const descriptor = packet && typeof packet === 'object' && !types.isProxy(packet) ? Object.getOwnPropertyDescriptor(packet, 'type') : undefined
      if (descriptor && Object.hasOwn(descriptor, 'value') && descriptor.value === 'stop') {
        const copy = ownRecord(packet, ['type', ...fields])
        for (const field of fields) assert.equal(copy[field], capturedIdentity[field])
        parentStopObserved = true
        stop(new Error('Parent refused progress before acknowledgement'))
      } else client.receive(packet)
    }
  } catch (reason) { stop(reason) }
}
const onDisconnect = () => {
  disconnectObserved = true
  const reason = new Error('IPC proof parent disconnected')
  if (!failed) { failed = true; failure = reason }
  if (client) client.disconnect(reason)
  rejectRelease(reason)
}
const onError = reason => stop(reason)
process.on('message', onMessage); process.on('disconnect', onDisconnect); process.on('error', onError)
const fallback = setTimeout(() => {
  stop(new Error('IPC proof child deadline exceeded'))
  process.exitCode = 9
  if (process.connected) process.disconnect()
}, 8000)

function sendControl(packet) {
  let inCall = true, callbackSettled = false, hasFailure = false, reason
  let resolveSend, rejectSend
  const promise = new Promise((resolve, reject) => { resolveSend = resolve; rejectSend = reject })
  controlPending++
  const pump = () => {
    if (inCall) return
    if (hasFailure) rejectSend(reason)
    else if (callbackSettled) resolveSend()
  }
  try {
    const result = process.send(packet, error => {
      if (callbackSettled) { stop(new Error('IPC proof control callback repeated')); return }
      callbackSettled = true; controlCallbacks++; controlPending--
      if (error !== null && error !== undefined) { hasFailure = true; reason = error }
      pump()
    })
    if (typeof result !== 'boolean') throw new TypeError('Native IPC send must return a boolean')
  } catch (error) { hasFailure = true; reason = error }
  finally { inCall = false; pump() }
  return promise
}

try {
  await sendControl({ type: 'listening', phase, childPid: process.pid, parentPid: process.ppid, ownerSha256, channelId })
  await release
  if (failed) throw failure
  const comparison = await runComparisonWorkerEvidence({
    expectedButtons: 9,
    runParity: () => undefined,
    runCase: ({ round, comparator }) => ({ round, comparator, wallMs: 1, maxEventLoopGapMs: 1,
      restoredButtons: 9, closedControllers: 9, runtimeCalls: 0,
      nativeCallMs: comparator === 'batched-native-four' ? [1, 1] : [] }),
    async request(stage, metadata) {
      const acknowledgement = await client.request(stage, metadata)
      acknowledgements.push(acknowledgement)
      return acknowledgement
    },
  })
  assert.deepEqual(comparison, { completedCases: 9, workerFinished: true })
  summary = await client.drain(); drainSettled = true
  if (failed) throw failure
  await sendControl({ type: 'continued', phase, childPid: process.pid, parentPid: process.ppid, ownerSha256, channelId,
    summary, acknowledgements, progressCallbacks })
  if (failed) throw failure
  success = true; process.exitCode = 0
} catch (reason) {
  stop(reason)
  process.exitCode = mode === 'owner-changed' ? 7 : 9
} finally {
  if (client) {
    try { summary = await client.drain(); drainSettled = true }
    catch (reason) { drainSettled = true; if (!failed) { failed = true; failure = reason; process.exitCode = 9 } }
  }
  if (controlPending !== 0 || !drainSettled) { success = false; process.exitCode = 9 }
  clearTimeout(fallback)
  process.removeListener('message', onMessage); process.removeListener('disconnect', onDisconnect); process.removeListener('error', onError)
  if (process.connected) process.disconnect()
  process.stdout.write(JSON.stringify({ event: 'progress-ipc-child-result', phase, pid: process.pid, parentPid: process.ppid, mode,
    success, summary, acknowledgements, progressCallbacks, controlCallbacks, controlPending, drainSettled,
    disconnectObserved, parentStopObserved, listenerCleanupComplete: true, fullGoalComplete: false }) + '\n')
}
