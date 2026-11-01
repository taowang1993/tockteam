import assert from 'node:assert/strict'
import test from 'node:test'
import { createFullSavedMenuHarness } from './saved-menu-comparison-full-harness.mjs'

test('The full harness rejects a measurement accessor before invoking any port', () => {
  let calls = 0
  const options = {
    comparisonControls: {
      sample() { calls++ },
      now() { calls++; return 0 },
      ensureCurrent() { calls++ },
    },
    digestJobs() { calls++; return undefined },
    get measure() { calls++; throw new Error('Measurement getter must not run') },
  }
  assert.throws(() => createFullSavedMenuHarness(options), TypeError)
  assert.equal(calls, 0)
})
