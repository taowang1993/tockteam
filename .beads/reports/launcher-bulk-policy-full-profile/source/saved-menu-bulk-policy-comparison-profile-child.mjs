import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { syncBuiltinESMExports } from 'node:module'
import { dirname, join } from 'node:path'
import { performance } from 'node:perf_hooks'
import * as consoleNamespace from 'node:console'
import { fileURLToPath } from 'node:url'
import { checkedFile, directoryPin } from './saved-menu-snapshot-custody-prepare.mjs'
import { SNAPSHOT_DEADLINE_LIMITS } from './saved-menu-snapshot-deadlines.mjs'
import { readSnapshotSystemResources } from './saved-menu-snapshot-system-sampler.mjs'
import { describeFullSetupFailure } from './saved-menu-full-setup-failure.mjs'
import { createSnapshotProgressClient } from './saved-menu-worker-progress.mjs'
import { createSavedMenuComparisonObserver } from './saved-menu-comparison-observer.mjs'
import { installBulkPolicyProfileAddonGate } from './saved-menu-bulk-policy-profile-addon-gate.mjs'
import { runBulkPolicyComparisonWork } from './saved-menu-bulk-policy-comparison-work.mjs'
import { profilePhase as phase, profileFrameLimit, profileFrameCountLimit, profileStdoutLimit } from './saved-menu-bulk-policy-profile-evidence.mjs'

const repo = '/Users/taowang/projects/tockteam'
const node = join(repo, '.stage/node-runtime/bin/node')
const cache = join(repo, '.cache')
const here = fileURLToPath(import.meta.url)
const identityKeys = ['phase', 'childPid', 'parentPid', 'ownerSha256', 'rootDev', 'rootIno', 'rootUid', 'channelId']
const sha = value => createHash('sha256').update(value).digest('hex')
const ownType = packet => Object.getOwnPropertyDescriptor(packet ?? {}, 'type')?.value

assert.equal(process.execPath, node)
assert.equal(process.version, 'v24.20.0')
assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53')
assert.equal(process.platform, 'darwin'); assert.equal(process.arch, 'arm64'); assert.equal(process.getuid(), 501)
assert.deepEqual(process.execArgv, []); assert.equal(process.argv[1], here); assert.equal(process.argv.length, 7)
const [scopePath, scopeSha256, directory, ownerSha256, channelId] = process.argv.slice(2)
for (const value of [scopeSha256, ownerSha256, channelId]) assert.match(value, /^[a-f0-9]{64}$/u)
assert.equal(dirname(scopePath), dirname(here)); assert.equal(dirname(directory), dirname(here))
const temporary = join(directory, 'child-tmp.noindex')
assert.deepEqual(Object.fromEntries(Object.entries(process.env)), {
  HOME: '/Users/taowang', PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C',
  NODE_DISABLE_COMPILE_CACHE: '1', __CF_USER_TEXT_ENCODING: '0x1F5:0x0:0x52',
  TMPDIR: temporary, TMP: temporary, TEMP: temporary,
})
assert.equal(process.cwd(), repo); assert.ok(process.connected && typeof process.send === 'function')
const selectedScope = checkedFile(scopePath, 65536)
assert.equal(selectedScope.sha256, scopeSha256)
const scope = JSON.parse(selectedScope.content)
assert.equal(scope.schema, 'bulk-policy-comparison-profile-scope/v1')
assert.equal(scope.directory, directory); assert.equal(scope.child.path, here)
const directoryIdentity = directoryPin(directory, true)
const temporaryIdentity = directoryPin(temporary, true)
const parentPid = process.ppid
const ownerFile = checkedFile(join(directory, 'owner.json'), 65536)
assert.equal(ownerFile.sha256, ownerSha256); assert.equal(Number(ownerFile.identity.mode), 0o100600)
assert.deepEqual(JSON.parse(ownerFile.content), {
  schema: 'bulk-policy-comparison-profile-owner/v1', phase, parentPid, scopeSha256, channelId, directoryIdentity, temporaryIdentity,
})
const identity = Object.freeze({ phase, childPid: process.pid, parentPid, ownerSha256, channelId,
  rootDev: String(directoryIdentity.dev), rootIno: String(directoryIdentity.ino), rootUid: String(directoryIdentity.uid) })

let failed = false, firstFailure, released = false, client, outcome, clientSummary = null, drainSettled = false
let transportFailed = false, stopObserved = false, disconnectObserved = false
let requestSends = 0, requestCallbacks = 0, controlSends = 0, controlCallbacks = 0
let fixture, fixtureRoot = null, setupCalls = 0, nativeHashCalls = 0, cacheCalls = 0, measureCalls = 0
let creatorReported = false, comparisonPrepared = false, seedProgressCount = 0, consoleBinding, consoleRestored = false, addons
let ownerChecks = 0, resourceReads = 0, clockReads = 0, emissionBytes = 0, emissionFrames = 0, outputBroken = false
let resolveRelease, rejectRelease
const release = new Promise((resolve, reject) => { resolveRelease = resolve; rejectRelease = reject })
release.then(() => undefined, () => undefined)
const remember = reason => { if (!failed) { failed = true; firstFailure = reason } }
function stop(reason) {
  remember(reason); transportFailed = true; rejectRelease(reason)
  if (client) client.abort(reason)
}
function sendIpc(packet, request, callback) {
  const count = request ? ++requestSends : ++controlSends
  assert.ok(count <= (request ? 19 : 2), 'Comparison send count exceeds its bound')
  let seen = false
  const accepted = process.send(packet, reason => {
    if (seen) { stop(new Error('Comparison child send callback repeated')); return }
    seen = true
    if (request) requestCallbacks++
    else controlCallbacks++
    callback(reason)
  })
  assert.equal(typeof accepted, 'boolean')
  return accepted
}
function sendControl(packet) {
  return new Promise((resolve, reject) => {
    sendIpc(packet, false, reason => reason == null ? resolve(undefined) : reject(reason))
  })
}
function emit(event, data) {
  assert.equal(outputBroken, false)
  const line = JSON.stringify({ event, ...identity, ...data }) + '\n', bytes = Buffer.byteLength(line)
  assert.ok(bytes <= profileFrameLimit && emissionFrames + 1 <= profileFrameCountLimit && emissionBytes + bytes <= profileStdoutLimit)
  emissionFrames++; emissionBytes += bytes
  process.stdout.write(line)
}
function onMessage(packet) {
  try {
    if (!released) {
      assert.deepEqual(packet, { type: 'captured', ...identity })
      if (failed) throw firstFailure
      client = createSnapshotProgressClient({ identity, send(packet, callback) { return sendIpc(packet, true, callback) } })
      released = true
      resolveRelease()
    } else if (ownType(packet) === 'stop') {
      assert.deepEqual(packet, { type: 'stop', ...identity })
      stopObserved = true
      stop(new Error('Parent stopped the comparison child'))
    } else client.receive(packet)
  } catch (reason) { stop(reason) }
}
function onDisconnect() {
  disconnectObserved = true
  const reason = new Error('Comparison parent disconnected before child retirement')
  stop(reason)
  client?.disconnect(reason)
}
process.on('message', onMessage); process.on('error', stop); process.on('disconnect', onDisconnect)
process.stdout.on('error', reason => { outputBroken = true; stop(reason); process.exitCode = 9 })
const fallback = setTimeout(() => stop(new Error('Comparison child reached its overall deadline')),
  SNAPSHOT_DEADLINE_LIMITS.overallMilliseconds)

function bridgeSeedLog(...args) {
  assert.ok(consoleBinding && !consoleRestored)
  assert.equal(args.length, 1)
  assert.ok(typeof args[0] === 'string' && Buffer.byteLength(args[0]) <= 128)
  const expected = (seedProgressCount + 1) * 8
  assert.ok(expected <= 64)
  assert.deepEqual(JSON.parse(args[0]), { event: 'seed-progress', keyedInstallations: expected })
  seedProgressCount++
  emit('seed-progress', { keyedInstallations: expected })
}
function installSeedBridge() {
  consoleBinding = Object.getOwnPropertyDescriptor(console, 'log')
  assert.ok(consoleBinding?.configurable && typeof consoleBinding.value === 'function')
  assert.strictEqual(consoleNamespace.log, consoleBinding.value)
  Object.defineProperty(console, 'log', { ...consoleBinding, value: bridgeSeedLog })
  syncBuiltinESMExports()
  assert.strictEqual(consoleNamespace.log, bridgeSeedLog)
}
function restoreSeedBridge() {
  if (consoleRestored || !consoleBinding) return
  assert.deepEqual(Object.getOwnPropertyDescriptor(console, 'log'), { ...consoleBinding, value: bridgeSeedLog })
  Object.defineProperty(console, 'log', consoleBinding)
  syncBuiltinESMExports()
  assert.deepEqual(Object.getOwnPropertyDescriptor(console, 'log'), consoleBinding)
  assert.strictEqual(consoleNamespace.log, consoleBinding.value)
  consoleRestored = true
}
function ensureCurrent() {
  if (failed) throw firstFailure
  assert.equal(process.ppid, parentPid); assert.equal(process.connected, true)
  assert.deepEqual(directoryPin(temporary, true), temporaryIdentity)
  ownerChecks++
  if (!creatorReported && fixture) {
    const state = fixture.snapshot()
    if (state.root !== null && fixtureRoot === null) {
      fixtureRoot = state.root
      emit('fixture-root-selected', { fixtureRoot, attempted: state.attempted, fixtureCreated: state.fixtureCreated })
    }
    if (state.fixtureCreated) {
      assert.equal(state.root, fixtureRoot)
      const creator = directoryPin(fixtureRoot, true)
      emit('fixture-root-created', { fixtureRoot, creator })
      creatorReported = true
    }
  }
  if (!comparisonPrepared && ownerChecks % 8192 === 0) {
    emit('setup-heartbeat', { ownerChecks, resourceReads, fixtureRoot })
  }
}


function summarizeOwner(state) {
  if (!state) return null
  const { comparison, ...owner } = state
  if (!comparison) return { ...owner, comparison: null }
  const { results, ...status } = comparison
  assert.ok(results.length <= 12)
  const lastNative = results.findLast(result => result.nativeStats)?.nativeStats
  if (lastNative) assert.ok(lastNative.calls.length <= 32)
  return { ...owner, comparison: {
    ...status,
    results: results.map(result => ({
      comparator: result.comparator, row: result.row, completed: result.completed,
      restoredButtons: result.restoredButtons, closedControllers: result.closedControllers, runtimeCalls: result.runtimeCalls,
      releasedGroups: result.releasedGroups ?? null, nativeCallStart: result.nativeCallStart ?? null, nativeCallEnd: result.nativeCallEnd ?? null,
      signatureSha256: result.signatures ? sha(JSON.stringify(result.signatures)) : null,
      finalSignatureSha256: result.finalSignatures ? sha(JSON.stringify(result.finalSignatures)) : null,
      completedGroups: result.sampling.completedGroups, kernelCalls: result.sampling.kernelCalls,
    })),
    native: lastNative ? { failed: lastNative.failed, calls: lastNative.calls.map(({ digests, ...call }) => ({
      ...call, digestsSha256: sha(JSON.stringify(digests)),
    })) } : null,
  } }
}

try {
  await sendControl({ type: 'listening', ...identity })
  await release
  ensureCurrent()
  addons = installBulkPolicyProfileAddonGate(scope.binaries)
  installSeedBridge()
  const { createFullSavedMenuBulkPolicyHarness } = await import('./saved-menu-comparison-full-harness-bulk-policy.mjs')
  addons.ensureCurrent()
  let digest
  outcome = await runBulkPolicyComparisonWork({
    createOwner(comparisonControls) {
      setupCalls++
      const setNoCache = addons.loadCache()
      function applyBulkNoCache(fd, dev, ino) {
        cacheCalls++
        return Reflect.apply(setNoCache, undefined, [fd, dev, ino])
      }
      const observer = createSavedMenuComparisonObserver({ ensureCurrent: comparisonControls.ensureCurrent, performance, setImmediate, clearImmediate })
      fixture = createFullSavedMenuBulkPolicyHarness({
        comparisonControls,
        digestJobs(jobs, threads) {
          assert.ok(comparisonPrepared && digest)
          assert.equal(threads, 4)
          nativeHashCalls++
          return Reflect.apply(digest, undefined, [jobs, threads])
        },
        measure(call) { measureCalls++; return observer.measure(call) },
      }, applyBulkNoCache)
      return fixture
    },
    readResources() { resourceReads++; return readSnapshotSystemResources(cache).values },
    now() { clockReads++; return performance.now() },
    ensureCurrent,
    prepareComparisons() {
      ensureCurrent()
      restoreSeedBridge()
      assert.equal(seedProgressCount, 8)
      digest = addons.loadHash()
      comparisonPrepared = true
      emit('setup-ready', { fixtureRoot, setupPolicy: fixture.snapshot().setupPolicySealed, seedProgressCount, consoleRestored })
    },
    request(stage, metadata) {
      assert.ok(comparisonPrepared)
      if (failed) throw firstFailure
      return client.request(stage, metadata)
    },
    onWorkSettled(note) {
      try { restoreSeedBridge() }
      finally { emit('work-settled', { ...note, fixtureRoot, consoleRestored, progressDrainStarted: false, ownerChecks, resourceReads, clockReads }) }
    },
  })
  if (outcome.failed) remember(outcome.firstFailure)
} catch (reason) { remember(reason) }
finally {
  try { restoreSeedBridge() } catch (reason) { remember(reason) }

  // Even on a guard refusal, work owns physical disposal before this transport drain.
  const state = outcome?.disposedOwner ?? null, guard = outcome?.guard ?? null
  const records = guard?.resources ?? []
  const resourceBytes = Buffer.from(JSON.stringify(records))
  const resourceEvidence = { rows: records.length, sha256: sha(resourceBytes),
    passed: records.filter(record => record.passed).length, firstFailed: records.find(record => !record.passed) ?? null }
  const cleanupFailures = (outcome?.cleanupFailures ?? []).map(describeFullSetupFailure)
  try {
    emit('fixture-disposal', { fixtureRoot, disposeAttempted: guard?.cleanupAttempted ?? false,
      disposed: guard?.disposed ?? false, fixtureRemoved: state?.removed ?? false, cleanup: outcome?.cleanup ?? null,
      cleanupFailures, progressDrainStarted: false })
    assert.ok(records.length <= 2048 && resourceBytes.length <= 2 * 1024 ** 2)
    for (let offset = 0; offset < records.length; offset += 64) {
      emit('resource-chunk', { index: offset / 64, records: records.slice(offset, offset + 64) })
    }
  } catch (reason) { remember(reason) }

  if (client) {
    try { clientSummary = await client.drain() } catch (reason) { remember(reason) }
    finally { drainSettled = true }
  }
  try {
    if (!failed) {
      addons.ensureCurrent()
      assert.deepEqual(addons.snapshot(), { cacheLoads: 1, cacheOpened: true, hashLoads: 1, hashOpened: true, refused: 0 })
      assert.deepEqual(clientSummary, { requestsAcknowledged: 19, lastCheckpointSequence: 18 })
      assert.equal(drainSettled, true); assert.equal(requestSends, 19); assert.equal(requestCallbacks, requestSends)
      assert.equal(controlSends, 1); assert.equal(controlCallbacks, controlSends)
      assert.equal(setupCalls, 1); assert.equal(cacheCalls, outcome.policyAtReady.attempts)
      assert.equal(nativeHashCalls, 32); assert.equal(measureCalls, 9)
      assert.equal(resourceReads, records.length); assert.equal(resourceEvidence.passed, records.length)
      assert.ok(state?.removed && guard?.disposed && outcome.contract && comparisonPrepared && consoleRestored)
    }
    if (released && process.connected) {
      await sendControl({ type: failed ? 'interrupted' : 'complete', ...identity, drainSettled,
        fixtureRemoved: state?.removed ?? false, requestsAcknowledged: clientSummary?.requestsAcknowledged ?? null })
      assert.equal(controlCallbacks, controlSends)
    } else if (!failed) throw new Error('Comparison outcome control cannot be retired')
  } catch (reason) { remember(reason) }

  clearTimeout(fallback)
  process.removeListener('message', onMessage); process.removeListener('error', stop); process.removeListener('disconnect', onDisconnect)
  const ipcListenersRemoved = !process.listeners('message').includes(onMessage) && !process.listeners('error').includes(stop) &&
    !process.listeners('disconnect').includes(onDisconnect)
  if (process.connected) {
    try { process.disconnect() } catch (reason) { remember(reason) }
  }
  process.exitCode = failed ? 9 : 0
  try {
    emit('child-result', { success: !failed, failure: failed ? describeFullSetupFailure(firstFailure) : null,
      owner: summarizeOwner(state), contract: outcome?.contract ?? null, policyAtReady: outcome?.policyAtReady ?? null,
      guard: guard ? { phase: guard.phase, active: guard.active, setupCurrentnessCalls: guard.setupCurrentnessCalls,
        completedCases: guard.completedCases, parityComplete: guard.parityComplete, failed: guard.failed,
        cleanupAttempted: guard.cleanupAttempted, disposed: guard.disposed, deadline: guard.deadline,
        caseBoundaries: guard.caseBoundaries, resourceEvidence } : null,
      resourceReads, clockReads, ownerChecks, setupCalls, cacheCalls, nativeHashCalls, measureCalls, addons: addons?.snapshot() ?? null,
      comparisonPrepared, seedProgressCount, consoleRestored, clientSummary, drainSettled,
      requestSends, requestCallbacks, controlSends, controlCallbacks, ipcListenersRemoved, stopObserved, disconnectObserved, transportFailed })
  } catch { process.exitCode = 9 }
}
