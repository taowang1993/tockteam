import assert from 'node:assert/strict'
import test from 'node:test'
import { createSavedMenuComparisonSampler } from './saved-menu-comparison-sampling.mjs'

const comparators = ['current-node', 'batched-node', 'batched-native-four']
const id = 'saved-install-one'

function thrownBy(call) {
  try { call() } catch (error) { return { didThrow: true, error } }
  return { didThrow: false, error: undefined }
}

function makeCase(comparator, { failStage, operationReason }) {
  const events = []
  const ports = { read: 0, hash: 0, now: 0 }
  const secondary = new Error('secondary cleanup failure')
  const sampler = createSavedMenuComparisonSampler({
    comparator,
    ids: [id],
    sample(event) {
      events.push(event.stage)
      if (event.stage === failStage) throw operationReason
      if (event.stage === 'after-kernel' || event.stage === 'after-group') throw secondary
    },
    now() { ports.now++; return ports.now },
  })
  const read = value => {
    if (comparator === 'current-node') return sampler.currentSnapshot(id, () => { ports.read++; throw value })
    return sampler.batchSnapshots([id], () => sampler.hashBatch([[Uint8Array.of(1)]], () => {
      ports.hash++
      throw value
    }))
  }
  return { events, ports, sampler, read, secondary }
}

function attemptAgain(scenario) {
  if (scenario.sampler.snapshot().comparator === 'current-node') {
    return scenario.sampler.currentSnapshot(id, () => { scenario.ports.read++; return 'unexpected' })
  }
  return scenario.sampler.batchSnapshots([id], () => {
    scenario.ports.read++
    return scenario.sampler.hashBatch([[Uint8Array.of(1)]], () => { scenario.ports.hash++; return 'unexpected' })
  })
}

test('an operation failure survives kernel and group cleanup failures and fences all later work', () => {
  for (const comparator of comparators) {
    for (const operationReason of [new Error(`${comparator} operation failed`), 0]) {
      const scenario = makeCase(comparator, { failStage: undefined, operationReason })
      const actualReason = operationReason
      const run = () => {
        if (comparator === 'current-node') {
          return scenario.sampler.currentSnapshot(id, () => { scenario.ports.read++; throw actualReason })
        }
        return scenario.sampler.batchSnapshots([id], () => scenario.sampler.hashBatch([[Uint8Array.of(1)]], () => {
          scenario.ports.hash++
          throw actualReason
        }))
      }
      const thrown = thrownBy(run)
      assert.equal(thrown.didThrow, true, `${comparator} must retain the operation failure`)
      assert.strictEqual(thrown.error, actualReason)
      assert.deepEqual(scenario.events, ['before-group', 'before-kernel', 'after-kernel', 'after-group'])
      assert.equal(scenario.sampler.snapshot().failed, true)
      const before = { ...scenario.ports }
      const complete = thrownBy(() => scenario.sampler.assertComplete())
      assert.equal(complete.didThrow, true)
      assert.strictEqual(complete.error, actualReason)
      const retry = thrownBy(() => attemptAgain(scenario))
      assert.equal(retry.didThrow, true)
      assert.strictEqual(retry.error, actualReason)
      assert.deepEqual(scenario.ports, before, 'the failed sampler must not call ports again')
    }
  }
})

test('a before-kernel sampling failure skips the operation and still attempts group cleanup once', () => {
  for (const comparator of comparators) {
    const first = new Error(`${comparator} before-kernel failure`)
    const scenario = makeCase(comparator, { failStage: 'before-kernel', operationReason: first })
    const thrown = thrownBy(() => scenario.read(first))
    assert.equal(thrown.didThrow, true)
    assert.strictEqual(thrown.error, first)
    assert.deepEqual(scenario.events, ['before-group', 'before-kernel', 'after-group'])
    assert.equal(scenario.ports.read, 0)
    assert.equal(scenario.ports.hash, 0)
    assert.equal(scenario.sampler.snapshot().failed, true)
    const before = { ...scenario.ports }
    const complete = thrownBy(() => scenario.sampler.assertComplete())
    assert.equal(complete.didThrow, true)
    assert.strictEqual(complete.error, first)
    const retry = thrownBy(() => attemptAgain(scenario))
    assert.equal(retry.didThrow, true)
    assert.strictEqual(retry.error, first)
    assert.deepEqual(scenario.ports, before, 'cleanup failure must not permit a retry')
  }
})
