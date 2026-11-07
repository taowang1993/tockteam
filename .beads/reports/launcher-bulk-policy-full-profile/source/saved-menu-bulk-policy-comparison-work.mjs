import assert from 'node:assert/strict'
import { createGuardedSavedMenuComparison } from './saved-menu-comparison-guarded-harness.mjs'
import { runComparisonWorkerEvidence } from './saved-menu-comparison-worker.mjs'
import { createSnapshotPromiseObserver } from './saved-menu-snapshot-port-promises.mjs'

function restoredSetupPolicy(state) {
  assert.equal(state.ready, true)
  assert.equal(state.sealed, true)
  assert.equal(state.restored, true)
  assert.equal(state.workActive, false)
  assert.equal(state.completePriorReceipt, true)
  const witness = state.witness
  assert.equal(witness.failed, false)
  assert.equal(witness.restored, true)
  assert.equal(witness.installed, false)
  for (const name of ['openDescriptors', 'openFileHandles', 'pendingOperations']) assert.equal(witness[name], 0)
  const policy = state.setupPolicySealed
  assert.ok(policy)
  assert.equal(policy.enabled, true)
  assert.equal(policy.thresholdBytes, 1024 ** 2)
  assert.ok(Number.isSafeInteger(policy.attempts) && policy.attempts > 0 && policy.attempts <= 1000000)
  assert.equal(policy.returnedUndefined, policy.attempts)
  assert.equal(policy.errors, 0)
  assert.equal(policy.unknownOutcomes, 0)
  assert.match(policy.eventSha256, /^[a-f0-9]{64}$/u)
  assert.deepEqual(state.setupPolicy, policy)
  return policy
}

/** First-party profile work only. The caller owns transport admission and drain after this returns. */
export async function runBulkPolicyComparisonWork({
  createOwner, readResources, now, ensureCurrent, prepareComparisons, request, onWorkSettled,
}) {
  let owner, policyAtReady = null, workerResult = null, disposedOwner = null, cleanup = null, contract = null
  let failed = false, firstFailure
  const cleanupFailures = [], notificationPromises = createSnapshotPromiseObserver()
  const remember = reason => { if (!failed) { failed = true; firstFailure = reason } }
  const guarded = createGuardedSavedMenuComparison({
    createHarness(comparisonControls) {
      owner = createOwner(comparisonControls)
      return owner
    },
    readResources, now, ensureCurrent,
  })

  try {
    await guarded.setup()
    policyAtReady = restoredSetupPolicy(owner.snapshot())
    // Transport handoff and hash-adapter admission precede untimed parity and every timed restore.
    await prepareComparisons()
    assert.deepEqual(restoredSetupPolicy(owner.snapshot()), policyAtReady, 'Setup policy changed before parity')
    workerResult = await runComparisonWorkerEvidence({
      expectedButtons: 64,
      runParity: () => guarded.runParity(),
      runCase: async event => (await guarded.runCase(event)).row,
      request,
    })
  } catch (reason) { remember(reason) }

  try {
    const state = guarded.snapshot()
    assert.equal(state.active, false, 'Owned work must settle before cleanup')
    const value = onWorkSettled(Object.freeze({
      setupReady: policyAtReady !== null, matrixFinished: workerResult?.workerFinished === true,
      completedCases: state.completedCases, workActive: state.active, cleanupStarted: false,
    }))
    if (value !== undefined) {
      notificationPromises.observe(value)
      throw new TypeError('Work-settled notification must return undefined synchronously')
    }
  } catch (reason) { remember(reason) }

  // Resource, clock, owner-currentness, or transport refusal cannot skip disposal.
  try { cleanup = await guarded.dispose() }
  catch (reason) { cleanupFailures.push(reason); remember(reason) }

  try {
    disposedOwner = owner ? owner.snapshot() : null
    if (policyAtReady !== null) assert.deepEqual(disposedOwner.setupPolicy, policyAtReady)
    if (!failed) {
      assert.deepEqual(workerResult, { completedCases: 9, workerFinished: true })
      assert.equal(disposedOwner.removed, true)
      contract = owner.contract()
    }
  } catch (reason) { remember(reason) }

  return Object.freeze({
    failed, firstFailure, policyAtReady, workerResult, cleanup, disposedOwner, contract,
    guard: guarded.snapshot(), cleanupFailures: Object.freeze(cleanupFailures),
    workSettledNotificationRejection: notificationPromises.snapshot(),
  })
}
