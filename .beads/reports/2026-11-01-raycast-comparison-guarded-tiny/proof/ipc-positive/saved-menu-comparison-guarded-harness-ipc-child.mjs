import assert from 'node:assert/strict'
import { types } from 'node:util'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { createGuardedSavedMenuComparison } from './saved-menu-comparison-guarded-harness.mjs'
import { createSnapshotProgressClient } from './saved-menu-worker-progress.mjs'
import { runComparisonWorkerEvidence } from './saved-menu-comparison-worker.mjs'
import { createTinySavedMenuHarness } from './saved-menu-comparison-guarded-tiny-harness.mjs'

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

// Closed guarded tiny-harness IPC fixture. Resource and observation clock ports are synthetic.
assert.equal(process.execPath, '/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node')
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.deepEqual(process.execArgv, [])
assert.equal(process.argv.length, 5)
const [ownerSha256, channelId, mode] = process.argv.slice(2)
for (const value of [ownerSha256, channelId]) assert.match(value, /^[a-f0-9]{64}$/u)
assert.ok(['saved', 'resource-refused'].includes(mode))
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
let fixture, guarded, harnessContract = null, fixtureState = null, guardContract = null
let temporaryIdentity, refuseResources = false, tick = 0, clockReads = 0, resourceReads = 0, ownerChecks = 0, paritySummary = null
const disposalCounterProofs = []
const guardNative = Object.freeze({ stat: fs.lstatSync, realpath: fs.realpathSync })
const fixtureCleanupFailures = []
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
}, 20000)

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


function boundedFailure(reason) {
  const text = types.isNativeError(reason) ? (typeof reason.stack === 'string' ? reason.stack : reason.message)
    : typeof reason === 'string' ? reason : 'Non-error rejection (' + typeof reason + ')'
  const bytes = Buffer.from(text)
  return { encoding: 'base64', prefixBase64: bytes.subarray(0, 4096).toString('base64'), bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'), truncated: bytes.length > 4096 }
}


function temporaryPin() {
  const path = process.env.TMPDIR, stat = guardNative.stat(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(stat.uid, process.getuid()); assert.equal(stat.mode & 0o777, 0o700); assert.equal(guardNative.realpath(path), path)
  return { path, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
}
const guardCounters = () => ({ resourceReads, clockReads, ownerChecks })
async function disposeGuarded() {
  if (!guarded) return
  assert.ok(disposalCounterProofs.length < 2)
  const before = guardCounters(), errors = []
  try { await guarded.dispose() } catch (reason) { errors.push(reason) }
  const after = guardCounters()
  try { assert.deepEqual(after, before, 'Cleanup must not call work-admission ports') } catch (reason) { errors.push(reason) }
  disposalCounterProofs.push({ before, after, passed: errors.length === 0 })
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Guarded fixture cleanup and policy separation failed', { cause: errors[0] })
}
function guardReport() {
  if (!guarded) return null
  const state = guarded.snapshot(), records = state.resources
  const sampleStages = Object.fromEntries(['current-node', 'batched-node', 'batched-native-four'].map(name => [name, 0]))
  for (const row of records) for (const name of Object.keys(sampleStages)) if (row.stage.startsWith(name + '-g')) sampleStages[name]++
  let failureCode = null
  if (state.firstFailure && typeof state.firstFailure === 'object' && !types.isProxy(state.firstFailure)) {
    const descriptor = Object.getOwnPropertyDescriptor(state.firstFailure, 'code')
    if (descriptor && Object.hasOwn(descriptor, 'value') && typeof descriptor.value === 'string') failureCode = descriptor.value
  }
  return { parityComplete: state.parityComplete, completedCases: state.completedCases, setupCurrentnessCalls: state.setupCurrentnessCalls, caseBoundaries: state.caseBoundaries,
    failed: state.failed, disposed: state.disposed, cleanupAttempted: state.cleanupAttempted, failureCode,
    firstFailureIdentityMatchesCaught: state.failed ? state.firstFailure === failure : null,
    cleanupFailure: state.cleanupFailure ? boundedFailure(state.cleanupFailure) : null,
    resourceReads, resourceSnapshotCount: records.length, resourcePassedCount: records.filter(row => row.passed).length,
    resourceHistorySha256: createHash('sha256').update(JSON.stringify(records)).digest('hex'),
    firstFailedResource: records.find(row => !row.passed) ?? null, sampleStages, deadline: state.deadline,
    resourceEvidenceIsSummary: true, resourceReaderIsSynthetic: true, observationClockIsSynthetic: true,
    disposalCounterProofs, parity: paritySummary, actualHostResourcesRead: false, nativeAddonLoaded: false, performanceMeasured: false }
}

try {
  await sendControl({ type: 'listening', phase, childPid: process.pid, parentPid: process.ppid, ownerSha256, channelId })
  await release
  if (failed) throw failure
  temporaryIdentity = temporaryPin()
  guarded = createGuardedSavedMenuComparison({
    createHarness(comparisonControls) { fixture = createTinySavedMenuHarness({ parentDirectory: process.env.TMPDIR, comparisonControls }); return fixture },
    readResources() {
      resourceReads++
      return { availableMemory: 4 * 1024 ** 3, constrainedMemory: 0, freeMemory: 512 * 1024 ** 2 - (refuseResources ? 1 : 0),
        totalMemory: 8 * 1024 ** 3, rss: 1024, heapTotal: 1024, heapUsed: 512, external: 0, arrayBuffers: 0, diskFreeBytes: 12 * 1024 ** 3 }
    },
    now() { clockReads++; return tick++ },
    ensureCurrent() { ownerChecks++; if (failed) throw failure; assert.deepEqual(temporaryPin(), temporaryIdentity) },
  })
  await guarded.setup()
  if (failed) throw failure
  const comparison = await runComparisonWorkerEvidence({
    expectedButtons: 9,
    async runParity() {
      const values = await guarded.runParity()
      paritySummary = values.map(value => ({ comparator: value.comparator, restoredButtons: value.restoredButtons,
        closedControllers: value.closedControllers, runtimeCalls: value.runtimeCalls }))
      if (mode === 'resource-refused') refuseResources = true
      return values
    },
    runCase: async event => (await guarded.runCase(event)).row,
    async request(stage, metadata) {
      const acknowledgement = await client.request(stage, metadata)
      acknowledgements.push(acknowledgement)
      return acknowledgement
    },
  })
  assert.deepEqual(comparison, { completedCases: 9, workerFinished: true })
  await disposeGuarded()
  harnessContract = fixture.contract()
  summary = await client.drain(); drainSettled = true
  if (failed) throw failure
  await sendControl({ type: 'continued', phase, childPid: process.pid, parentPid: process.ppid, ownerSha256, channelId,
    summary, acknowledgements, progressCallbacks })
  if (failed) throw failure
  success = true; process.exitCode = 0
} catch (reason) {
  stop(reason)
  process.exitCode = mode === 'resource-refused' && guarded?.snapshot().firstFailure === reason && reason?.code === 'SNAPSHOT_RESOURCE_REFUSED' ? 7 : 9
} finally {
  // Active work has settled before this point, including setup failures.
  if (guarded) {
    try { await disposeGuarded() }
    catch (reason) { fixtureCleanupFailures.push(reason); stop(reason); success = false; process.exitCode = 9 }
  }
  if (fixture) {
    try {
      const state = fixture.snapshot(), witness = state.witness
      fixtureState = { root: state.root, attempted: state.attempted, acknowledged: state.acknowledged,
        ready: state.ready, sealed: state.sealed, workActive: state.workActive, disposed: state.disposed,
        removed: state.removed, removedBytes: state.removedBytes, completePriorReceipt: state.completePriorReceipt,
        openMenus: state.openMenus, witness: witness ? { failed: witness.failed, restored: witness.restored,
          openDescriptors: witness.openDescriptors, openFileHandles: witness.openFileHandles,
          pendingOperations: witness.pendingOperations } : null,
        controlCalls: state.controlCalls, controlPromiseRejectionObserved: state.controlPromiseRejection.observed }
    } catch (reason) { fixtureCleanupFailures.push(reason); stop(reason); success = false; process.exitCode = 9 }
  }
  if (client) {
    try { summary = await client.drain(); drainSettled = true }
    catch (reason) {
      drainSettled = true; success = false
      if (!failed) { stop(reason); process.exitCode = 9 }
    }
  }
  try {
    guardContract = guardReport()
    if (mode === 'resource-refused' && process.exitCode === 7) {
      assert.equal(guardContract?.failureCode, 'SNAPSHOT_RESOURCE_REFUSED')
      assert.equal(guardContract.firstFailureIdentityMatchesCaught, true)
      assert.equal(fixtureCleanupFailures.length, 0)
      await sendControl({ type: 'interrupted', phase, childPid: process.pid, parentPid: process.ppid, ownerSha256, channelId })
    }
  } catch (reason) { fixtureCleanupFailures.push(reason); stop(reason); success = false; process.exitCode = 9 }
  if (controlPending !== 0 || !drainSettled) { stop(new Error('IPC child retirement remains unconfirmed')); success = false; process.exitCode = 9 }
  clearTimeout(fallback)
  process.removeListener('message', onMessage); process.removeListener('disconnect', onDisconnect); process.removeListener('error', onError)
  if (process.connected) process.disconnect()
  const result = JSON.stringify({ event: 'progress-ipc-child-result', phase, pid: process.pid, parentPid: process.ppid, mode,
    success, summary, acknowledgements, progressCallbacks, controlCallbacks, controlPending, drainSettled,
    disconnectObserved, parentStopObserved, listenerCleanupComplete: true, harnessContract, fixtureState, guardContract,
    failureReport: failed ? boundedFailure(failure) : null, fixtureCleanupFailureReports: fixtureCleanupFailures.map(boundedFailure),
    fullGoalComplete: false }) + '\n'
  assert.ok(Buffer.byteLength(result) <= 32768, 'IPC child result exceeds its reviewed output bound')
  process.stdout.write(result)
}
