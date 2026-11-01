import assert from 'node:assert/strict'
import test from 'node:test'
import { createFullSavedMenuWorkPorts } from './saved-menu-comparison-full-harness.mjs'

test('Full comparison backends refuse work before the owner becomes active', () => {
  const calls = { digest: 0, measure: 0, operation: 0, sample: 0, clock: 0, owner: 0 }
  const options = {
    comparisonControls: {
      sample() { calls.sample++ },
      now() { calls.clock++; return 0 },
      ensureCurrent() { calls.owner++ },
    },
    digestJobs() { calls.digest++; return undefined },
    measure(operation) { calls.measure++; return operation() },
  }
  const ports = createFullSavedMenuWorkPorts(options, () => false)
  assert.throws(() => ports.digestJobs([], 4), /active owned work/u)
  assert.throws(() => ports.measure(() => { calls.operation++ }), /active owned work/u)
  assert.deepEqual(calls, { digest: 0, measure: 0, operation: 0, sample: 0, clock: 0, owner: 0 })
})
