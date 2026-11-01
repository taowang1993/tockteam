import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runComparisonWorkerEvidence } from './saved-menu-comparison-worker.mjs'

test('bound generator ports are rejected before parity, cases, or progress can run', async () => {
  let generatorBodyCalls = 0
  function* generator() { generatorBodyCalls++; yield undefined }
  async function* asyncGenerator() { generatorBodyCalls++; yield undefined }
  for (const field of ['runParity', 'runCase', 'request']) {
    for (const port of [generator.bind(null), asyncGenerator.bind(null), generator.bind(null).bind(null)]) {
      let calls = 0
      const config = {
        expectedButtons: 9,
        runParity() { calls++ },
        runCase({ round, comparator }) {
          calls++
          return { round, comparator, wallMs: 1, maxEventLoopGapMs: 1, restoredButtons: 9, closedControllers: 9,
            runtimeCalls: 0, nativeCallMs: comparator === 'batched-native-four' ? [1, 1] : [] }
        },
        request() { calls++ },
      }
      config[field] = port
      await assert.rejects(runComparisonWorkerEvidence(config), TypeError)
      assert.equal(calls, 0)
      assert.equal(generatorBodyCalls, 0)
    }
  }
})

test('bound ordinary and async function ports remain usable', async () => {
  const owner = { buttons: 9, parity: 0, cases: 0, requests: 0 }
  const result = await runComparisonWorkerEvidence({
    expectedButtons: 9,
    runParity: (async function () { this.parity++ }).bind(owner),
    runCase: (function ({ round, comparator }) {
      this.cases++
      return { round, comparator, wallMs: 1, maxEventLoopGapMs: 1, restoredButtons: this.buttons, closedControllers: this.buttons,
        runtimeCalls: 0, nativeCallMs: comparator === 'batched-native-four' ? [1, 1] : [] }
    }).bind(owner),
    request: (async function () { this.requests++ }).bind(owner),
  })
  assert.deepEqual(result, { completedCases: 9, workerFinished: true })
  assert.deepEqual(owner, { buttons: 9, parity: 1, cases: 9, requests: 19 })
})
