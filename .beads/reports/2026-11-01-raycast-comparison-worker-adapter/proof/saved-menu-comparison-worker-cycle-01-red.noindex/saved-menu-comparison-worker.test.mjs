import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runComparisonWorkerEvidence } from './saved-menu-comparison-worker.mjs'

test('comparison worker completes parity before saving or running any case', async () => {
  const primary = new Error('Parity refused')
  let parityCalls = 0, caseCalls = 0, progressCalls = 0
  await assert.rejects(runComparisonWorkerEvidence({
    expectedButtons: 9,
    runParity() { parityCalls++; throw primary },
    runCase({ round, comparator }) {
      caseCalls++
      return { round, comparator, wallMs: 1, maxEventLoopGapMs: 1, restoredButtons: 9, closedControllers: 9,
        runtimeCalls: 0, nativeCallMs: comparator === 'batched-native-four' ? [1, 1] : [] }
    },
    request() { progressCalls++ },
  }), error => Object.is(error, primary))
  assert.equal(parityCalls, 1)
  assert.equal(caseCalls, 0)
  assert.equal(progressCalls, 0)
})
