import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { freemem, totalmem } from 'node:os'
import { syncBuiltinESMExports } from 'node:module'
import * as processNamespace from 'node:process'
import * as consoleNamespace from 'node:console'
import { performance } from 'node:perf_hooks'
import { types } from 'node:util'
import { createGuardedSavedMenuComparison } from './saved-menu-comparison-guarded-harness.mjs'
import { createFullSetupProgressCoalescer } from './saved-menu-full-setup-progress.mjs'
import { describeFullSetupFailure as boundedFailure } from './saved-menu-full-setup-failure.mjs'
import { SNAPSHOT_DEADLINE_LIMITS } from './saved-menu-snapshot-deadlines.mjs'
import { createSnapshotProgressClient } from './saved-menu-worker-progress.mjs'

// Closed setup/disposal probe. Syntax/source preparation is not permission to launch it.
const phase = 'full-setup-probe'
const identityFields = ['phase', 'childPid', 'parentPid', 'ownerSha256', 'rootDev', 'rootIno', 'rootUid', 'channelId']
const cache = '/Users/taowang/projects/tockteam/.cache'
const native = Object.freeze({ stat: fs.lstatSync, realpath: fs.realpathSync, statfs: fs.statfsSync })
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
function ownRecord(value, names) {
  assert.ok(value && typeof value === 'object' && !types.isProxy(value))
  assert.ok([Object.prototype, null].includes(Object.getPrototypeOf(value)))
  const descriptors = Object.getOwnPropertyDescriptors(value)
  assert.deepEqual(Reflect.ownKeys(descriptors).sort(), [...names].sort())
  return Object.fromEntries(names.map(name => {
    assert.ok(Object.hasOwn(descriptors[name], 'value'))
    return [name, descriptors[name].value]
  }))
}

assert.equal(process.execPath, '/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node')
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.deepEqual(process.execArgv, [])
assert.equal(process.argv.length, 4)
const [ownerSha256, channelId] = process.argv.slice(2)
for (const value of [ownerSha256, channelId]) assert.match(value, /^[a-f0-9]{64}$/u)
assert.equal(process.env.NODE_DISABLE_COMPILE_CACHE, '1')
for (const key of ['NODE_OPTIONS', 'NODE_PATH', 'ELECTRON_RUN_AS_NODE', 'NODE_V8_COVERAGE', 'NODE_COMPILE_CACHE']) assert.equal(process.env[key], undefined)
assert.ok(typeof process.env.HOME === 'string' && process.env.HOME.length > 0)
assert.ok(typeof process.env.TMPDIR === 'string' && process.env.TMPDIR.length > 0)
assert.equal(process.env.TMP, process.env.TMPDIR); assert.equal(process.env.TEMP, process.env.TMPDIR)
assert.ok(typeof process.send === 'function' && process.connected === true)

let client, progress, identity, released = false, resolveRelease, rejectRelease
let failed = false, firstFailure, transportFailed = false, disconnectObserved = false, parentStopObserved = false
let createFullSavedMenuHarness, guarded, fixture, temporaryIdentity, selectedFixtureRoot = null
let setupSucceeded = false, disposalResult = null, fixtureState = null, guardState = null
let ownerChecks = 0, resourceReads = 0, clockReads = 0, unexpectedDigestCalls = 0, unexpectedMeasureCalls = 0
let progressCallbacks = 0, progressPending = 0, controlCallbacks = 0, controlPending = 0
let coalescerDrainSettled = false, clientDrainSettled = false, clientDrainedSuccessfully = false, clientSummary = null
let resourceEvidence = null, success = false, unexpectedAddonLoads = 0
let consoleDescriptor, consoleBridgeInstalled = false, consoleBridgeRestored = false, seedProgressCount = 0
// This private child retains the refusal through natural process exit, including late callbacks.
// The statically imported work helpers have a reviewed Node-core-only closure.
const dlopenDescriptor = Object.getOwnPropertyDescriptor(process, 'dlopen')
assert.ok(dlopenDescriptor && Object.hasOwn(dlopenDescriptor, 'value') && typeof dlopenDescriptor.value === 'function')
const refuseAddon = function () {
  unexpectedAddonLoads++
  throw new Error('Native addons are forbidden in the setup-only probe')
}
Object.defineProperty(process, 'dlopen', { value: refuseAddon, enumerable: dlopenDescriptor.enumerable,
  writable: false, configurable: false })
syncBuiltinESMExports()
function nativeAddonGuardCurrent() {
  const descriptor = Object.getOwnPropertyDescriptor(process, 'dlopen')
  assert.strictEqual(descriptor.value, refuseAddon); assert.equal(descriptor.writable, false)
  assert.equal(descriptor.configurable, false); assert.strictEqual(processNamespace.dlopen, refuseAddon)
}
nativeAddonGuardCurrent()
const cleanupFailures = [], disposalCounterProofs = []
const release = new Promise((resolve, reject) => { resolveRelease = resolve; rejectRelease = reject })
release.then(() => undefined, () => undefined)
const remember = reason => { if (!failed) { failed = true; firstFailure = reason } }
const stopTransport = reason => {
  remember(reason); transportFailed = true
  if (client) client.abort(reason)
  rejectRelease(reason)
}
const envelope = record => ({ ...record, phase, childPid: process.pid, parentPid: process.ppid, ownerSha256, channelId })
function emit(record) {
  const text = JSON.stringify(envelope(record)) + '\n'
  assert.ok(Buffer.byteLength(text) <= 65536, 'Setup probe output frame exceeds its bound')
  // At most32 bounded resource frames plus the small locator/disposal/final frames.
  // No child write goes into the separate parent-owned progress directory.
  process.stdout.write(text)
}
function bridgeConsoleLog(...args) {
  assert.equal(consoleBridgeInstalled, true); assert.equal(consoleBridgeRestored, false)
  assert.equal(args.length, 1); assert.ok(typeof args[0] === 'string' && Buffer.byteLength(args[0]) <= 128)
  const record = ownRecord(JSON.parse(args[0]), ['event', 'keyedInstallations'])
  assert.equal(record.event, 'seed-progress')
  assert.ok(seedProgressCount < 8); assert.equal(record.keyedInstallations, (seedProgressCount + 1) * 8)
  seedProgressCount++
  emit({ event: 'full-setup-seed-progress', keyedInstallations: record.keyedInstallations })
  progress.observe('seed-progress', { keyedInstallations: record.keyedInstallations,
    fixtureRoot: selectedFixtureRoot, ownerChecks, resourceReads })
  return undefined
}
function installConsoleBridge() {
  assert.equal(consoleBridgeInstalled, false)
  consoleDescriptor = Object.getOwnPropertyDescriptor(console, 'log')
  assert.ok(consoleDescriptor && Object.hasOwn(consoleDescriptor, 'value') &&
    typeof consoleDescriptor.value === 'function' && consoleDescriptor.configurable === true)
  assert.strictEqual(consoleNamespace.log, consoleDescriptor.value)
  Object.defineProperty(console, 'log', { ...consoleDescriptor, value: bridgeConsoleLog })
  consoleBridgeInstalled = true
  syncBuiltinESMExports()
  assert.strictEqual(consoleNamespace.log, bridgeConsoleLog)
}
function restoreConsoleBridge() {
  if (!consoleBridgeInstalled) { consoleBridgeRestored = true; return }
  assert.deepEqual(Object.getOwnPropertyDescriptor(console, 'log'), { ...consoleDescriptor, value: bridgeConsoleLog })
  Object.defineProperty(console, 'log', consoleDescriptor)
  syncBuiltinESMExports()
  assert.deepEqual(Object.getOwnPropertyDescriptor(console, 'log'), consoleDescriptor)
  assert.strictEqual(consoleNamespace.log, consoleDescriptor.value)
  consoleBridgeRestored = true
}

function temporaryPin() {
  const path = process.env.TMPDIR, stat = native.stat(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(stat.uid, process.getuid()); assert.equal(stat.mode & 0o777, 0o700)
  assert.equal(native.realpath(path), path)
  return { path, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
}
function sendControl(packet) {
  let inCall = true, callbackSettled = false, hasFailure = false, reason
  let resolveSend, rejectSend
  const promise = new Promise((resolve, reject) => { resolveSend = resolve; rejectSend = reject })
  controlPending++
  const pump = () => {
    if (inCall) return
    if (hasFailure) rejectSend(reason)
    else if (callbackSettled) resolveSend(undefined)
  }
  try {
    const result = process.send(packet, error => {
      if (callbackSettled) { stopTransport(new Error('Setup control callback repeated')); return }
      callbackSettled = true; controlCallbacks++; controlPending--
      if (error !== null && error !== undefined) { hasFailure = true; reason = error }
      pump()
    })
    if (typeof result !== 'boolean') throw new TypeError('Native control send must return a boolean')
  } catch (error) { hasFailure = true; reason = error }
  finally { inCall = false; pump() }
  // A synchronous send failure does not certify retirement of a native callback.
  return promise
}
function sendProgress(packet, callback) {
  let callbackSettled = false
  progressPending++
  return process.send(packet, error => {
    if (callbackSettled) { stopTransport(new Error('Setup progress callback repeated')); return }
    callbackSettled = true; progressCallbacks++; progressPending--
    callback(error)
  })
}
const onMessage = packet => {
  try {
    if (!released) {
      const copy = ownRecord(packet, ['type', ...identityFields])
      assert.equal(copy.type, 'captured'); assert.equal(copy.phase, phase)
      assert.equal(copy.childPid, process.pid); assert.equal(copy.parentPid, process.ppid)
      assert.equal(copy.ownerSha256, ownerSha256); assert.equal(copy.channelId, channelId)
      assert.equal(copy.rootUid, String(process.getuid()))
      identity = Object.freeze(Object.fromEntries(identityFields.map(key => [key, copy[key]])))
      client = createSnapshotProgressClient({ identity, send: sendProgress })
      // The pinned client returns ordinary native Promises with the captured shape.
      progress = createFullSetupProgressCoalescer({ request(stage, metadata) { return client.request(stage, metadata) } })
      released = true; resolveRelease(identity)
    } else {
      const descriptor = packet && typeof packet === 'object' && !types.isProxy(packet) ? Object.getOwnPropertyDescriptor(packet, 'type') : undefined
      if (descriptor && Object.hasOwn(descriptor, 'value') && descriptor.value === 'stop') {
        const copy = ownRecord(packet, ['type', ...identityFields])
        for (const key of identityFields) assert.equal(copy[key], identity[key])
        parentStopObserved = true
        stopTransport(new Error('Parent stopped the setup probe'))
      } else client.receive(packet)
    }
  } catch (reason) { stopTransport(reason) }
}
const onDisconnect = () => {
  disconnectObserved = true; transportFailed = true
  const reason = new Error('Setup probe parent disconnected')
  remember(reason)
  if (client) client.disconnect(reason)
  rejectRelease(reason)
}
const onError = reason => stopTransport(reason)
const onOutputError = reason => { stopTransport(reason); process.exitCode = 9 }
// Retain this private-process safety listener through the final stdout flush.
process.stdout.on('error', onOutputError)
process.on('message', onMessage); process.on('disconnect', onDisconnect); process.on('error', onError)
const fallback = setTimeout(() => {
  stopTransport(new Error('Setup probe overall deadline exceeded'))
  process.exitCode = 9
  // Work must settle and physical cleanup must run before any progress drain.
  // The parent independently enforces the deadline if this process cannot yield.
}, SNAPSHOT_DEADLINE_LIMITS.overallMilliseconds)

const counters = () => ({ resourceReads, clockReads, ownerChecks })
async function disposeFixture() {
  if (!guarded) return
  const before = counters(), errors = []
  try { disposalResult = (await guarded.dispose()) ?? null } catch (reason) { errors.push(reason) }
  const after = counters()
  try { assert.deepEqual(after, before, 'Disposal must not call work-admission ports') } catch (reason) { errors.push(reason) }
  disposalCounterProofs.push({ before, after, passed: errors.length === 0 })
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Setup fixture disposal failed', { cause: errors[0] })
}
function reportFixture() {
  if (!fixture) return null
  const state = fixture.snapshot(), witness = state.witness, comparison = state.comparison
  return { root: state.root, attempted: state.attempted, fixtureCreated: state.fixtureCreated,
    ready: state.ready, sealed: state.sealed, restored: state.restored, workActive: state.workActive,
    disposed: state.disposed, failed: state.failed, removed: state.removed, removedBytes: state.removedBytes,
    fullBuilderImportAttempted: state.fullBuilderImportAttempted, fullBuilderImported: state.fullBuilderImported,
    completePriorReceipt: state.completePriorReceipt, receiptSource: state.receiptSource, receiptSummary: state.receiptSummary,
    openMenus: state.openMenus,
    witness: witness ? { failed: witness.failed, restored: witness.restored, openDescriptors: witness.openDescriptors,
      openFileHandles: witness.openFileHandles, pendingOperations: witness.pendingOperations } : null,
    comparison: comparison ? { disposed: comparison.disposed, failed: comparison.failed, parityComplete: comparison.parityComplete,
      startedCases: comparison.startedCases, timedCases: comparison.timedCases, resultCount: comparison.results.length } : null,
    ports: { digestCalls: state.ports.digestCalls, measureCalls: state.ports.measureCalls, controlCalls: state.ports.control.calls } }
}
function reportGuard() {
  if (!guarded) return null
  const state = guarded.snapshot(), records = state.resources, bytes = Buffer.from(JSON.stringify(records))
  assert.ok(records.length <= 2048 && bytes.length <= 2 * 1024 ** 2)
  resourceEvidence = { records: records.length, passed: records.filter(row => row.passed).length,
    sha256: sha(bytes), bytes: bytes.length, firstFailed: records.find(row => !row.passed) ?? null }
  return { phase: state.phase, active: state.active, failed: state.failed,
    firstFailureIdentityMatchesCaught: state.failed ? state.firstFailure === firstFailure : null,
    parityComplete: state.parityComplete, completedCases: state.completedCases, setupCurrentnessCalls: state.setupCurrentnessCalls,
    disposed: state.disposed, cleanupAttempted: state.cleanupAttempted,
    cleanupFailure: state.cleanupAttempted && !state.disposed ? boundedFailure(state.cleanupFailure) : null,
    deadline: state.deadline, resourceEvidence, resourceReaderIsSynthetic: false, observationClockIsSynthetic: false,
    actualHostResourcesRead: resourceReads > 0, resourceReads, clockReads, ownerChecks, disposalCounterProofs }
}
function emitResourceEvidence() {
  if (!guarded) return
  const records = guarded.snapshot().resources
  for (let offset = 0, chunkIndex = 0; offset < records.length; offset += 64, chunkIndex++) {
    emit({ event: 'full-setup-resource-chunk', chunkIndex, records: records.slice(offset, offset + 64) })
  }
}
function assertComplete() {
  nativeAddonGuardCurrent(); assert.equal(unexpectedAddonLoads, 0)
  assert.equal(consoleBridgeInstalled, true); assert.equal(consoleBridgeRestored, true); assert.equal(seedProgressCount, 8)
  assert.equal(failed, false); assert.equal(transportFailed, false); assert.equal(setupSucceeded, true)
  assert.equal(cleanupFailures.length, 0); assert.equal(disposalCounterProofs.length, 1)
  assert.equal(disposalCounterProofs[0].passed, true)
  assert.equal(fixtureState?.ready, true); assert.equal(fixtureState.sealed, true)
  assert.equal(fixtureState.fixtureCreated, true); assert.equal(fixtureState.failed, false)
  assert.equal(fixtureState.fullBuilderImportAttempted, true); assert.equal(fixtureState.fullBuilderImported, true)
  assert.equal(fixtureState.restored, true); assert.equal(fixtureState.disposed, true); assert.equal(fixtureState.workActive, false)
  assert.equal(fixtureState.removed, true); assert.equal(fixtureState.completePriorReceipt, true)
  assert.equal(fixtureState.openMenus, 0); assert.equal(fixtureState.witness?.failed, false)
  assert.equal(fixtureState.witness.restored, true); assert.equal(fixtureState.witness.openDescriptors, 0)
  assert.equal(fixtureState.witness.openFileHandles, 0); assert.equal(fixtureState.witness.pendingOperations, 0)
  assert.equal(fixtureState.comparison?.disposed, true); assert.equal(fixtureState.comparison.failed, false)
  assert.equal(fixtureState.comparison.parityComplete, false); assert.equal(fixtureState.comparison.startedCases, 0)
  assert.equal(fixtureState.comparison.timedCases, 0); assert.equal(fixtureState.comparison.resultCount, 0)
  assert.equal(fixtureState.ports.digestCalls, 0); assert.equal(fixtureState.ports.measureCalls, 0)
  assert.equal(unexpectedDigestCalls, 0); assert.equal(unexpectedMeasureCalls, 0)
  assert.equal(guardState?.failed, false); assert.equal(guardState.disposed, true)
  assert.equal(guardState.parityComplete, false); assert.equal(guardState.completedCases, 0)
  assert.equal(progress.snapshot().failed, false); assert.equal(progress.snapshot().drained, true)
  assert.equal(progress.snapshot().inFlight, false); assert.equal(progress.snapshot().queued, false)
  assert.equal(coalescerDrainSettled, true); assert.equal(clientDrainSettled, true); assert.equal(clientDrainedSuccessfully, true)
  assert.equal(progress.snapshot().requestsCompleted, clientSummary.requestsAcknowledged)
  assert.equal(progressCallbacks, clientSummary.requestsAcknowledged)
  assert.equal(progressPending, 0); assert.equal(controlPending, 0)
}

try {
  await sendControl(envelope({ type: 'listening' }))
  await release
  if (failed) throw firstFailure
  temporaryIdentity = temporaryPin()
  progress.observe('setup-start', { fixtureRoot: null, setupOnly: true })
  installConsoleBridge()
  // The process-wide native-addon refusal is already installed before this import.
  const fullModule = await import('./saved-menu-comparison-full-harness.mjs')
  createFullSavedMenuHarness = fullModule.createFullSavedMenuHarness
  nativeAddonGuardCurrent()
  guarded = createGuardedSavedMenuComparison({
    createHarness(comparisonControls) {
      fixture = createFullSavedMenuHarness({
        comparisonControls,
        digestJobs() { unexpectedDigestCalls++; throw new Error('Native digest jobs are forbidden in the setup probe') },
        measure() { unexpectedMeasureCalls++; throw new Error('Measurements are forbidden in the setup probe') },
      })
      return fixture
    },
    readResources() {
      resourceReads++
      const memory = process.memoryUsage(), disk = native.statfs(cache, { bigint: true })
      return { availableMemory: process.availableMemory(), constrainedMemory: process.constrainedMemory(),
        freeMemory: freemem(), totalMemory: totalmem(), rss: memory.rss, heapTotal: memory.heapTotal,
        heapUsed: memory.heapUsed, external: memory.external, arrayBuffers: memory.arrayBuffers,
        diskFreeBytes: Number(disk.bavail * disk.bsize) }
    },
    now() { clockReads++; return performance.now() },
    ensureCurrent() {
      ownerChecks++
      if (failed) throw firstFailure
      assert.deepEqual(temporaryPin(), temporaryIdentity)
      progress.throwIfFailed()
      if (!selectedFixtureRoot && fixture) {
        const state = fixture.snapshot()
        if (state.root !== null) {
          selectedFixtureRoot = state.root
          emit({ event: 'full-setup-root-selected', fixtureRoot: selectedFixtureRoot,
            attempted: state.attempted, fixtureCreated: state.fixtureCreated, cleanupAuthority: false })
          progress.observe('fixture-root-selected', { fixtureRoot: selectedFixtureRoot, ownerChecks, resourceReads })
        }
      }
      if (ownerChecks % 8192 === 0) progress.observe('setup-heartbeat', { fixtureRoot: selectedFixtureRoot, ownerChecks, resourceReads })
      return undefined
    },
  })
  await guarded.setup()
  if (failed) throw firstFailure
  progress.throwIfFailed()
  setupSucceeded = true
  progress.observe('setup-ready', { fixtureRoot: selectedFixtureRoot, ownerChecks, resourceReads, setupReady: true })
} catch (reason) { remember(reason) }
finally {
  // Restore the narrow recipe-log bridge independently; failure cannot skip fixture disposal.
  try { restoreConsoleBridge() } catch (reason) { remember(reason) }
  // Setup has settled. This non-awaiting frame separates work and cleanup deadlines.
  try { emit({ event: 'full-setup-work-settled', setupSucceeded, fixtureRoot: selectedFixtureRoot,
    workActive: guarded?.snapshot().active ?? false, cleanupStarted: false, progressDrainStarted: false,
    seedProgressCount, consoleBridgeInstalled, consoleBridgeRestored }) }
  catch (reason) { remember(reason) }
  // Physical fixture disposal is deliberately before any IPC drain.
  try { await disposeFixture() } catch (reason) { cleanupFailures.push(reason); remember(reason) }
  try { fixtureState = reportFixture(); guardState = reportGuard() }
  catch (reason) { cleanupFailures.push(reason); remember(reason) }
  try {
    emit({ event: 'full-setup-fixture-disposal', setupSucceeded, fixtureState, disposalResult,
      cleanupFailureReports: cleanupFailures.map(boundedFailure), progressDrainStarted: false, cleanupAuthority: false })
    emitResourceEvidence()
  } catch (reason) { remember(reason) }
  if (progress) {
    try {
      progress.throwIfFailed()
      progress.observe('setup-disposed', { fixtureRoot: selectedFixtureRoot,
        setupReady: setupSucceeded, fixtureRemoved: fixtureState?.removed === true, cleanupFailed: cleanupFailures.length > 0 })
    } catch (reason) { remember(reason) }
    try { await progress.drain() } catch (reason) { remember(reason) }
    finally { coalescerDrainSettled = true }
  } else coalescerDrainSettled = true
  if (client) {
    try { clientSummary = await client.drain(); clientDrainedSuccessfully = true }
    catch (reason) { remember(reason) }
    finally { clientDrainSettled = true }
  } else clientDrainSettled = true
  if (!failed) { try { assertComplete() } catch (reason) { remember(reason) } }
  if (identity && process.connected && controlPending === 0) {
    try {
      await sendControl({ type: failed ? 'setup-interrupted' : 'setup-complete', ...identity,
        setupSucceeded, fixtureRemoved: fixtureState?.removed === true, coalescerDrainSettled, clientDrainSettled,
        clientDrainedSuccessfully, requestsAcknowledged: clientSummary?.requestsAcknowledged ?? null,
        progressCallbacks, progressPending, controlPending })
    } catch (reason) { remember(reason) }
  } else remember(new Error('Setup outcome control message could not be retired'))
  if (!failed) { try { assertComplete(); success = true } catch (reason) { remember(reason) } }
  process.exitCode = success ? 0 : 9
  clearTimeout(fallback)
  process.removeListener('message', onMessage); process.removeListener('disconnect', onDisconnect); process.removeListener('error', onError)
  const ipcListenerCleanupComplete = !process.listeners('message').includes(onMessage) &&
    !process.listeners('disconnect').includes(onDisconnect) && !process.listeners('error').includes(onError)
  if (process.connected) process.disconnect()
  emit({ event: 'full-setup-probe-child-result', success, setupSucceeded,
    fixtureState, guardState, disposalResult, resourceEvidence,
    progress: progress?.snapshot() ?? null, clientSummary, coalescerDrainSettled, clientDrainSettled, clientDrainedSuccessfully,
    progressCallbacks, progressPending, controlCallbacks, controlPending, ipcListenerCleanupComplete,
    disconnectObserved, parentStopObserved, transportFailed,
    failureReport: failed ? boundedFailure(firstFailure) : null, cleanupFailureReports: cleanupFailures.map(boundedFailure),
    unexpectedDigestCalls, unexpectedMeasureCalls, unexpectedAddonLoads,
    seedProgressCount, consoleBridgeInstalled, consoleBridgeRestored,
    nativeAddonGuardRetainedUntilExit: true, outputErrorGuardRetainedUntilExit: true, comparisonInvoked: false, nativeAddonLoaded: false,
    performanceMeasured: false, fixtureSeedClockNotSeparatelyInstrumented: true, fullGoalComplete: false })
}
