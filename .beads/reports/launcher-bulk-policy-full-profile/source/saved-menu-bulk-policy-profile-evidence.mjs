import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { dirname } from 'node:path'
import { SNAPSHOT_DEADLINE_LIMITS } from './saved-menu-snapshot-deadlines.mjs'
import { createSnapshotResourceBoundary } from './saved-menu-snapshot-resources.mjs'

export const profilePhase = 'bulk-policy-comparison'
export const profileFrameLimit = 65536
export const profileStdoutLimit = 2 * 1024 ** 2
export const profileStderrLimit = 8192
export const profileFrameCountLimit = 80
const names = ['current-node', 'batched-node', 'batched-native-four']
const sampleStages = ['before-group', 'before-kernel', 'after-kernel', 'after-group']
const resourceFields = ['availableMemory', 'constrainedMemory', 'freeMemory', 'totalMemory',
  'rss', 'heapTotal', 'heapUsed', 'external', 'arrayBuffers', 'diskFreeBytes']
const events = new Set(['fixture-root-selected', 'fixture-root-created', 'seed-progress', 'setup-heartbeat', 'setup-ready',
  'work-settled', 'fixture-disposal', 'resource-chunk', 'child-result'])
const sha = text => createHash('sha256').update(text).digest('hex')
const digest = /^[a-f0-9]{64}$/u
const mib = 1024 ** 2

export function validateProfileFrame(frame, identity) {
  assert.ok(frame && Object.getPrototypeOf(frame) === Object.prototype && events.has(frame.event))
  for (const [key, value] of Object.entries(identity)) assert.equal(frame[key], value)
}

function checkSetupPolicy(value) {
  assert.equal(value.enabled, true); assert.equal(value.thresholdBytes, mib)
  assert.ok(Number.isSafeInteger(value.attempts) && value.attempts > 0 && value.attempts <= 1000000)
  assert.equal(value.returnedUndefined, value.attempts); assert.equal(value.errors, 0); assert.equal(value.unknownOutcomes, 0)
  assert.match(value.eventSha256, digest)
}

function checkResourceEvidence(records, guard) {
  assert.ok(Number.isSafeInteger(guard.setupCurrentnessCalls) && guard.setupCurrentnessCalls > 0 && guard.setupCurrentnessCalls < 2048 * 128)
  assert.ok(records.length <= 2048)
  const stages = ['before-owner', 'before-fixture', ...Array(Math.floor(guard.setupCurrentnessCalls / 128)).fill('setup-current'),
    'after-inventory', 'before-parity']
  const addKernelStages = name => {
    for (let group = 0; group < 8; group++) for (const stage of sampleStages) stages.push(name + '-g' + group + '-' + stage)
  }
  for (const name of names) addKernelStages(name)
  stages.push('after-warmup')
  for (let round = 0; round < 3; round++) for (let index = 0; index < 3; index++) {
    stages.push('before-case')
    addKernelStages(names[(round + index) % 3])
    stages.push('after-case')
  }
  assert.deepEqual(records.map(row => row.stage), stages)
  let values
  const guardReplay = createSnapshotResourceBoundary({ readResources() { return values } })
  for (const row of records) {
    values = Object.fromEntries(resourceFields.map(name => [name, row[name]]))
    assert.deepEqual(guardReplay.check(row.stage), row)
  }
  assert.deepEqual(guard.resourceEvidence, { rows: records.length, sha256: sha(JSON.stringify(records)),
    passed: records.length, firstFailed: null })
  const deadline = guard.deadline
  assert.equal(deadline.stage, 'after-case'); assert.equal(deadline.phase, 'comparison'); assert.equal(deadline.passed, true)
  assert.equal(deadline.setupBudgetMs, SNAPSHOT_DEADLINE_LIMITS.setupMilliseconds)
  assert.equal(deadline.overallBudgetMs, SNAPSHOT_DEADLINE_LIMITS.overallMilliseconds)
  assert.ok(deadline.elapsedMs >= 0 && deadline.elapsedMs < deadline.overallBudgetMs)
}

function checkCaseEvidence(comparison, guard) {
  assert.equal(comparison.disposed, true); assert.equal(comparison.failed, false)
  assert.equal(comparison.parityComplete, true); assert.equal(comparison.startedCases, 12); assert.equal(comparison.timedCases, 9)
  const results = comparison.results, rows = [], boundaries = []
  assert.equal(results.length, 12)
  let nativeCalls = 0
  for (let index = 0; index < 12; index++) {
    const result = results[index], timed = index >= 3, round = Math.floor((index - 3) / 3)
    const name = names[timed ? (round + (index - 3) % 3) % 3 : index]
    assert.equal(result.comparator, name)
    assert.equal(result.completed, true); assert.equal(result.restoredButtons, 64)
    assert.equal(result.closedControllers, 64); assert.equal(result.runtimeCalls, 0)
    assert.match(result.signatureSha256, digest); assert.match(result.finalSignatureSha256, digest)
    assert.equal(result.signatureSha256, results[0].signatureSha256); assert.equal(result.finalSignatureSha256, results[0].finalSignatureSha256)
    assert.equal(result.completedGroups, 8); assert.equal(result.kernelCalls, 8)
    assert.equal(result.releasedGroups, name === 'current-node' ? 0 : 8)
    assert.equal(result.nativeCallStart, nativeCalls)
    if (name === 'batched-native-four') nativeCalls += 8
    assert.equal(result.nativeCallEnd, nativeCalls)
    if (timed) {
      assert.equal(result.row.round, round); assert.equal(result.row.comparator, name)
      rows.push(result.row)
      boundaries.push({ round, comparator: name, workReturned: true, passedBoundary: true })
    } else assert.equal(result.row, null)
  }
  assert.deepEqual(guard.caseBoundaries, boundaries)
  assert.equal(nativeCalls, 32)
  assert.equal(comparison.native.failed, false)
  assert.equal(comparison.native.calls.length, nativeCalls)
  for (const call of comparison.native.calls) {
    assert.equal(call.jobCount, 8)
    assert.equal(call.threadsStarted, 4); assert.equal(call.threadsJoined, 4); assert.equal(call.pendingThreads, 0)
    assert.ok(Number.isSafeInteger(call.peakActive) && call.peakActive >= 1 && call.peakActive <= 4)
    for (const value of [call.spanBytes, call.backingBytes]) assert.ok(Number.isSafeInteger(value) && value > 0 && value <= 136 * mib)
    assert.match(call.digestsSha256, digest)
  }
  return rows
}

/** Validate the complete child contract. Raw partial frames are retained by the caller even on failure. */
export function validateCompletedBulkPolicyChild({ frames, identity, cache, observedCreator }) {
  assert.ok(Array.isArray(frames) && frames.length <= profileFrameCountLimit)
  for (const frame of frames) validateProfileFrame(frame, identity)
  const one = event => {
    const chosen = frames.filter(frame => frame.event === event)
    assert.equal(chosen.length, 1, event)
    return chosen[0]
  }
  const selected = one('fixture-root-selected'), created = one('fixture-root-created'), ready = one('setup-ready')
  const settled = one('work-settled'), disposal = one('fixture-disposal'), final = one('child-result')
  const root = selected.fixtureRoot
  assert.equal(dirname(root), cache)
  assert.match(root.slice(cache.length + 1), /^tockteam-user-raycast-roster-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.noindex$/u)
  assert.equal(selected.attempted, false); assert.equal(selected.fixtureCreated, false)
  assert.deepEqual(created.creator, observedCreator)
  assert.equal(created.creator.path, root); assert.equal(created.creator.mode, 0o40700)
  for (const frame of [created, ready, settled, disposal]) assert.equal(frame.fixtureRoot, root)
  const indices = [selected, created, ready, settled, disposal, final].map(frame => frames.indexOf(frame))
  assert.ok(indices.every((index, i) => i === 0 || index > indices[i - 1]))
  assert.equal(final, frames.at(-1))
  const seed = frames.filter(frame => frame.event === 'seed-progress')
  assert.deepEqual(seed.map(frame => frame.keyedInstallations), [8, 16, 24, 32, 40, 48, 56, 64])
  assert.ok(seed.every(frame => frames.indexOf(frame) > indices[1] && frames.indexOf(frame) < indices[2]))
  assert.equal(ready.seedProgressCount, 8); assert.equal(ready.consoleRestored, true)
  assert.equal(settled.setupReady, true); assert.equal(settled.matrixFinished, true); assert.equal(settled.completedCases, 9)
  assert.equal(settled.workActive, false); assert.equal(settled.cleanupStarted, false); assert.equal(settled.progressDrainStarted, false)
  assert.equal(disposal.disposeAttempted, true); assert.equal(disposal.disposed, true); assert.equal(disposal.fixtureRemoved, true)
  assert.equal(disposal.progressDrainStarted, false); assert.deepEqual(disposal.cleanupFailures, [])
  assert.equal(final.success, true); assert.equal(final.failure, null)
  assert.deepEqual(final.addons, { cacheLoads: 1, cacheOpened: true, hashLoads: 1, hashOpened: true, refused: 0 })
  for (const key of ['comparisonPrepared', 'consoleRestored', 'drainSettled', 'ipcListenersRemoved']) assert.equal(final[key], true)
  for (const key of ['stopObserved', 'disconnectObserved', 'transportFailed']) assert.equal(final[key], false)
  for (const key of ['ownerChecks', 'resourceReads', 'clockReads']) assert.equal(settled[key], final[key])
  assert.equal(final.requestCallbacks, 19); assert.equal(final.requestSends, 19)
  assert.equal(final.controlCallbacks, 2); assert.equal(final.controlSends, 2)
  assert.deepEqual(final.clientSummary, { requestsAcknowledged: 19, lastCheckpointSequence: 18 })
  assert.equal(final.setupCalls, 1); assert.equal(final.nativeHashCalls, 32); assert.equal(final.measureCalls, 9); assert.equal(final.seedProgressCount, 8)

  const owner = final.owner, guard = final.guard, contract = final.contract
  assert.equal(owner.root, root)
  for (const key of ['attempted', 'fixtureCreated', 'ready', 'sealed', 'restored', 'disposed', 'removed',
    'fullBuilderImportAttempted', 'fullBuilderImported', 'completePriorReceipt']) assert.equal(owner[key], true)
  assert.equal(owner.phase, 'disposed'); assert.equal(owner.failed, false); assert.equal(owner.workActive, false)
  assert.equal(owner.openMenus, 0); assert.equal(owner.ports.digestCalls, 32); assert.equal(owner.ports.measureCalls, 9)
  assert.equal(owner.receiptSource, 'witness-complete')
  assert.match(owner.receiptSummary.sha256, digest)
  const totals = owner.receiptSummary.totals
  assert.ok(Number.isSafeInteger(totals.bytes) && totals.bytes > 0 && totals.bytes <= 5 * 1024 ** 3)
  assert.ok(Number.isSafeInteger(totals.files) && Number.isSafeInteger(totals.directories) && totals.files > 0 &&
    totals.directories > 0 && totals.files + totals.directories <= 100000)
  assert.equal(totals.symlinks, 0); assert.equal(owner.removedBytes, totals.bytes)
  assert.deepEqual(disposal.cleanup, { root, fixtureCreated: true, removed: true, bytes: totals.bytes })
  assert.equal(owner.witness.installed, false); assert.equal(owner.witness.restored, true); assert.equal(owner.witness.failed, false)
  for (const key of ['openDescriptors', 'openFileHandles', 'pendingOperations']) assert.equal(owner.witness[key], 0)
  checkSetupPolicy(ready.setupPolicy)
  for (const policy of [final.policyAtReady, owner.setupPolicy, owner.setupPolicySealed]) assert.deepEqual(policy, ready.setupPolicy)
  assert.equal(final.cacheCalls, ready.setupPolicy.attempts)

  assert.equal(contract.parityCases, 3); assert.equal(contract.timedCases, 9); assert.equal(contract.restores, 12)
  assert.equal(contract.restoredButtonsPerCase, 64); assert.equal(contract.simulatedControllersClosed, 768)
  assert.equal(contract.nativeDigestCalls, 32); assert.equal(contract.measureCalls, 9)
  for (const key of ['harnessDisposed', 'fixtureRemoved', 'witnessRestored', 'originalRecipePreserved']) assert.equal(contract[key], true)
  assert.equal(guard.phase, 'disposed'); assert.equal(guard.active, false); assert.equal(guard.failed, false)
  assert.equal(guard.parityComplete, true); assert.equal(guard.cleanupAttempted, true)
  assert.equal(guard.disposed, true); assert.equal(guard.completedCases, 9)
  const rows = checkCaseEvidence(owner.comparison, guard)

  const chunks = frames.filter(frame => frame.event === 'resource-chunk')
  assert.ok(chunks.length > 0 && chunks.length <= 32)
  const records = []
  for (const [index, chunk] of chunks.entries()) {
    assert.ok(frames.indexOf(chunk) > indices[4] && frames.indexOf(chunk) < indices[5])
    assert.equal(chunk.index, index)
    assert.ok(Array.isArray(chunk.records) && chunk.records.length > 0 && chunk.records.length <= 64)
    if (index < chunks.length - 1) assert.equal(chunk.records.length, 64)
    records.push(...chunk.records)
  }
  assert.equal(records.length, final.resourceReads)
  checkResourceEvidence(records, guard)
  return Object.freeze({ root, rows, resourceEvidence: guard.resourceEvidence, receiptSummary: owner.receiptSummary,
    setupPolicy: ready.setupPolicy, contract, creator: created.creator })
}
