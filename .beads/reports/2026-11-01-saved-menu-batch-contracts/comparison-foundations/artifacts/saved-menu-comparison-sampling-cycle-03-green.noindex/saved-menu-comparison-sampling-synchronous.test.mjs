import assert from 'node:assert/strict'
import test from 'node:test'
import { createSavedMenuComparisonSampler } from './saved-menu-comparison-sampling.mjs'

const comparators = ['current-node', 'batched-node', 'batched-native-four']
const id = 'synchronous-install'
const jobs = [[Uint8Array.of(1)]]
const thrownBy = call => {
  try { return { threw: false, value: call() } } catch (reason) { return { threw: true, reason } }
}
const requireFailure = (sampler, result) => {
  assert.equal(result.threw, true)
  assert.ok(result.reason instanceof TypeError)
  assert.equal(sampler.snapshot().failed, true)
  const again = thrownBy(() => sampler.assertComplete())
  assert.equal(again.threw, true)
  assert.strictEqual(again.reason, result.reason)
}

test('unexpected native Promises are rejected synchronously and their rejections are observed', async () => {
  for (const comparator of comparators) {
    for (const target of ['sample', 'read', ...(comparator === 'current-node' ? [] : ['hash'])]) {
      for (const rejected of [false, true]) {
        const reason = new Error(`${comparator} ${target} rejection`)
        let returnedPromise
        const makePromise = () => (returnedPromise = rejected ? Promise.reject(reason) : Promise.resolve(undefined))
        let clock = 0, operationCalls = 0
        const sampler = createSavedMenuComparisonSampler({
          comparator, ids: [id],
          sample(event) { if (target === 'sample' && event.stage === 'before-kernel') return makePromise() },
          now: () => clock++,
        })
        const result = thrownBy(() => comparator === 'current-node'
          ? sampler.currentSnapshot(id, () => { operationCalls++; return target === 'read' ? makePromise() : { snapshot: true } })
          : sampler.batchSnapshots([id], () => {
            const value = sampler.hashBatch(jobs, () => { operationCalls++; return target === 'hash' ? makePromise() : ['digest'] })
            return target === 'read' ? makePromise() : value
          }))
        // Harness cleanup keeps a deliberately rejected RED input from becoming an unrelated runner error.
        if (returnedPromise) returnedPromise.then(() => {}, () => {})
        requireFailure(sampler, result)
        assert.equal(operationCalls, target === 'sample' ? 0 : 1)
        await Promise.resolve()
        await Promise.resolve()
        const observation = sampler.portRejection()
        assert.equal(observation.observed, rejected)
        if (rejected) assert.strictEqual(observation.reason, reason)
      }
    }
  }
})

test('invalid or decreasing clock values fail without numeric coercion', () => {
  for (const comparator of comparators) {
    for (const invalidAt of [0, 1]) {
      for (const bad of [NaN, Infinity, -1, '2', null, {}]) {
        let clock = 0, operations = 0
        const sampler = createSavedMenuComparisonSampler({ comparator, ids: [id], sample() {},
          now() { const position = clock++; return position === invalidAt ? bad : position + 5 },
        })
        const result = thrownBy(() => comparator === 'current-node'
          ? sampler.currentSnapshot(id, () => { operations++; return {} })
          : sampler.batchSnapshots([id], () => sampler.hashBatch(jobs, () => { operations++; return [] })))
        requireFailure(sampler, result)
        assert.equal(operations, invalidAt === 0 ? 0 : 1)
      }
    }
    let hooks = 0, clock = 0
    const coerced = { [Symbol.toPrimitive]() { hooks++; return 1 } }
    const sampler = createSavedMenuComparisonSampler({ comparator, ids: [id], sample() {}, now: () => clock++ ? coerced : 0 })
    requireFailure(sampler, thrownBy(() => comparator === 'current-node'
      ? sampler.currentSnapshot(id, () => ({}))
      : sampler.batchSnapshots([id], () => sampler.hashBatch(jobs, () => []))))
    assert.equal(hooks, 0)
    let backwards = 5
    const decreasing = createSavedMenuComparisonSampler({ comparator, ids: [id], sample() {}, now: () => backwards-- })
    requireFailure(decreasing, thrownBy(() => comparator === 'current-node'
      ? decreasing.currentSnapshot(id, () => ({}))
      : decreasing.batchSnapshots([id], () => decreasing.hashBatch(jobs, () => []))))
  }
})

test('a sampling port must return undefined and cannot execute thenable hooks', () => {
  for (const comparator of comparators) {
    for (const value of [0, false, {}, { get then() { throw Error('Then must not be read') } }]) {
      let operations = 0
      const sampler = createSavedMenuComparisonSampler({ comparator, ids: [id], sample() { return value }, now: () => 0 })
      const result = thrownBy(() => comparator === 'current-node'
        ? sampler.currentSnapshot(id, () => { operations++; return {} })
        : sampler.batchSnapshots([id], () => sampler.hashBatch(jobs, () => { operations++; return [] })))
      requireFailure(sampler, result)
      assert.equal(operations, 0)
    }
  }
})

test('nonterminal current reads cannot return a Promise before the terminal kernel pair', () => {
  const sampler = createSavedMenuComparisonSampler({ comparator: 'current-node', ids: ['first', 'second'], sample() {}, now: () => 0 })
  requireFailure(sampler, thrownBy(() => sampler.currentSnapshot('first', () => Promise.resolve({ snapshot: true }))))
})

test('a swallowed reentrant current read cannot advance the authenticated prefix', () => {
  let nestedReads = 0, nestedFailure
  const sampler = createSavedMenuComparisonSampler({ comparator: 'current-node', ids: ['first', 'second'], sample() {}, now: () => 0 })
  const result = thrownBy(() => sampler.currentSnapshot('first', () => {
    const nested = thrownBy(() => sampler.currentSnapshot('first', () => { nestedReads++; return {} }))
    nestedFailure = nested.reason
    return {}
  }))
  requireFailure(sampler, result)
  assert.strictEqual(result.reason, nestedFailure)
  assert.equal(nestedReads, 0)
})

test('a swallowed protocol error inside sampling cannot permit subsequent read or hash work', () => {
  for (const comparator of comparators) {
    for (const stage of ['before-group', 'before-kernel', 'after-kernel', 'after-group']) {
      let sampler, inner, operations = 0, clock = 0
      sampler = createSavedMenuComparisonSampler({ comparator, ids: [id],
        sample(event) {
          if (event.stage !== stage) return
          inner = thrownBy(() => sampler.hashBatch(jobs, () => { operations++; return [] })).reason
        },
        now: () => clock++,
      })
      const result = thrownBy(() => comparator === 'current-node'
        ? sampler.currentSnapshot(id, () => { operations++; return {} })
        : sampler.batchSnapshots([id], () => sampler.hashBatch(jobs, () => { operations++; return [] })))
      requireFailure(sampler, result)
      assert.strictEqual(result.reason, inner)
      assert.equal(operations, stage === 'before-group' || stage === 'before-kernel' ? 0 : 1)
    }
  }
})
