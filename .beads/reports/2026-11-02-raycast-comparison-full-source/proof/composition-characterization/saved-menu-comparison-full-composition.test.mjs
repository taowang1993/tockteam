import assert from 'node:assert/strict'
import test from 'node:test'
import { createFullSavedMenuHarness } from './saved-menu-comparison-full-harness.mjs'

test('The full composition exposes deferred work and can dispose before setup without acquiring a fixture', async () => {
  let callbacks = 0
  const unexpected = () => { callbacks++; throw new Error('Deferred composition invoked a work callback') }
  const harness = createFullSavedMenuHarness({
    comparisonControls: { sample: unexpected, now: unexpected, ensureCurrent: unexpected },
    digestJobs: unexpected,
    measure: unexpected,
  })
  for (const name of ['setup', 'runParity', 'runCase', 'dispose']) assert.equal(typeof harness[name], 'function')
  assert.equal(callbacks, 0)
  assert.equal(harness.snapshot().setupStarted, false)
  assert.equal(harness.snapshot().fixtureCreated, false)
  assert.equal(harness.snapshot().fullBuilderImported, false)
  await assert.rejects(async () => harness.runParity(), /ready owned work/u)
  await assert.rejects(async () => harness.runCase({ round: 0, comparator: 'current-node' }), /ready owned work/u)
  const result = await harness.dispose()
  assert.equal(result.fixtureCreated, false)
  assert.equal(result.removed, false)
  assert.equal(Object.isFrozen(result), true)
  assert.strictEqual(await harness.dispose(), result)
  assert.equal(harness.snapshot().phase, 'disposed')
  assert.equal(harness.snapshot().setupStarted, false)
  assert.equal(harness.snapshot().fixtureCreated, false)
  assert.equal(harness.snapshot().fullBuilderImported, false)
  assert.equal(callbacks, 0)
})
