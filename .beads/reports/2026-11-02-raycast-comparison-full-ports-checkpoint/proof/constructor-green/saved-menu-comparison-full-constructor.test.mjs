import assert from 'node:assert/strict'
import test from 'node:test'
import { createFullSavedMenuHarness } from './saved-menu-comparison-full-harness.mjs'

test('The full-recipe harness rejects an asynchronous digest port before invoking work', () => {
  let calls = 0
  const comparisonControls = {
    sample() { calls++ },
    now() { calls++; return 0 },
    ensureCurrent() { calls++ },
  }
  const digestJobs = async () => { calls++; return undefined }
  const measure = async () => { calls++; return undefined }
  assert.throws(() => createFullSavedMenuHarness({ comparisonControls, digestJobs, measure }), TypeError)
  assert.equal(calls, 0)
})
