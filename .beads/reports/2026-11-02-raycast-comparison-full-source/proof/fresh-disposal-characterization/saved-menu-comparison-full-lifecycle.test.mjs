import assert from 'node:assert/strict'
import test from 'node:test'
import { createFullSavedMenuHarness } from './saved-menu-comparison-full-harness.mjs'

test('A fresh full harness can be disposed without starting setup or invoking work controls', async () => {
  let calls = 0
  const unexpected = () => { calls++; throw new Error('A preparation-only lifecycle must not invoke work') }
  const harness = createFullSavedMenuHarness({
    comparisonControls: { sample: unexpected, now: unexpected, ensureCurrent: unexpected },
    digestJobs: unexpected,
    measure: unexpected,
  })
  const initial = harness.snapshot()
  assert.equal(initial.phase, 'new')
  assert.equal(initial.workActive, false)
  assert.equal(initial.disposeAttempted, false)
  assert.equal(calls, 0)
  const first = await harness.dispose()
  const again = await harness.dispose()
  assert.strictEqual(again, first)
  const final = harness.snapshot()
  assert.equal(final.phase, 'disposed')
  assert.equal(final.workActive, false)
  assert.equal(final.disposeAttempted, true)
  assert.equal(final.setupStarted, false)
  assert.equal(final.fixtureCreated, false)
  assert.equal(calls, 0)
})
