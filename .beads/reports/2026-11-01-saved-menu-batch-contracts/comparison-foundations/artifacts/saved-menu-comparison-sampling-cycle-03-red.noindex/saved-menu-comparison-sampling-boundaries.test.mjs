import assert from 'node:assert/strict'
import test from 'node:test'
import { createSavedMenuComparisonSampler } from './saved-menu-comparison-sampling.mjs'

const comparators = ['current-node', 'batched-node', 'batched-native-four']
const capture = call => {
  try { call() } catch (error) { return { threw: true, error } }
  return { threw: false, error: undefined }
}
const idsFor = count => Array.from({ length: count }, (_, index) => `install-${index}`)
const factory = (comparator, ids, ports = {}) => createSavedMenuComparisonSampler({
  comparator, ids,
  sample: Object.hasOwn(ports, 'sample') ? ports.sample : (() => {}),
  now: Object.hasOwn(ports, 'now') ? ports.now : (() => 0),
})

function completeRun(comparator, ids) {
  let reads = 0, hashes = 0, clock = 0
  const samples = []
  const sampler = factory(comparator, ids, {
    sample(event) { samples.push(event) },
    now() { return clock++ },
  })
  if (comparator === 'current-node') {
    for (const id of ids) sampler.currentSnapshot(id, value => { reads++; return { value } })
  } else {
    for (let start = 0; start < ids.length; start += 8) {
      const group = ids.slice(start, start + 8)
      sampler.batchSnapshots(group, batch => sampler.hashBatch(
        group.map(() => [Uint8Array.of(1)]), jobs => { hashes++; assert.equal(jobs.length, batch.length); return jobs },
      ))
      reads++
    }
  }
  assert.equal(sampler.assertComplete(), undefined)
  const state = sampler.snapshot()
  assert.equal(state.failed, false)
  assert.equal(state.completedIds, 64)
  assert.equal(state.completedGroups, 8)
  assert.equal(state.kernelCalls, 8)
  assert.deepEqual(state.kernelMs, Array(8).fill(1))
  assert.equal(state.trace.length, 32)
  assert.equal(samples.length, 32)
  assert.equal(clock, 16)
  assert.equal(comparator === 'current-node' ? reads : hashes, comparator === 'current-node' ? 64 : 8)
  return sampler
}

test('all comparator variants finish the maximum 64-ID schedule in eight groups', () => {
  const ids = idsFor(64)
  for (const comparator of comparators) completeRun(comparator, ids)
})

test('an incomplete assertion latches its error and fences later reads and completion checks', () => {
  for (const comparator of comparators) {
    let calls = 0
    const sampler = factory(comparator, idsFor(2), { sample() { calls++ }, now() { calls++; return 0 } })
    const first = capture(() => sampler.assertComplete())
    assert.equal(first.threw, true)
    const state = sampler.snapshot()
    assert.equal(state.failed, true)
    const before = calls
    const later = capture(() => comparator === 'current-node'
      ? sampler.currentSnapshot('install-0', () => { calls++; return 1 })
      : sampler.batchSnapshots(['install-0', 'install-1'], batch => sampler.hashBatch([[Uint8Array.of(1)], [Uint8Array.of(2)]], () => { calls++; return batch })))
    assert.equal(later.threw, true)
    assert.strictEqual(later.error, first.error)
    const again = capture(() => sampler.assertComplete())
    assert.strictEqual(again.error, first.error)
    assert.equal(calls, before)
  }
})

test('constructor validates IDs and synchronous ports, then keeps its own ID order', () => {
  const invalidIds = [[], idsFor(65), ['same', 'same'], ['ok', 1], new Array(1)]
  let callbacks = 0
  for (const ids of invalidIds) {
    const result = capture(() => factory('current-node', ids, { sample() { callbacks++ }, now() { callbacks++; return 0 } }))
    assert.equal(result.threw, true)
    assert.ok(result.error instanceof TypeError)
  }
  for (const ports of [{ sample: null }, { now: null }, { sample: async () => {} }, { now: async () => 0 }]) {
    const result = capture(() => factory('current-node', ['a'], ports))
    assert.equal(result.threw, true)
    assert.ok(result.error instanceof TypeError)
  }
  assert.equal(callbacks, 0)

  const mutableIds = ['a', 'b']
  const sampler = factory('current-node', mutableIds)
  mutableIds.reverse()
  assert.equal(sampler.currentSnapshot('a', () => 'first'), 'first')
  assert.equal(sampler.currentSnapshot('b', () => 'second'), 'second')
  assert.equal(sampler.assertComplete(), undefined)
})

test('invalid batch shapes, order, mode, and current IDs fail before the reader', () => {
  const malformed = [
    ['install-0'],
    ['install-1', 'install-0', ...idsFor(8).slice(2)],
    ['install-0', 'install-0', ...idsFor(8).slice(2)],
    idsFor(9),
    Object.assign(new Array(8), { 0: 'install-0', 1: 'install-1', 2: 'install-2', 3: 'install-3', 4: 'install-4', 5: 'install-5', 6: 'install-6' }),
  ]
  for (const batch of malformed) {
    let readerCalls = 0
    const sampler = factory('batched-node', idsFor(9))
    const failure = capture(() => sampler.batchSnapshots(batch, () => { readerCalls++; return null }))
    assert.equal(failure.threw, true)
    assert.equal(failure.error instanceof TypeError, true)
    assert.equal(readerCalls, 0)
    const retry = capture(() => sampler.batchSnapshots(idsFor(8), () => { readerCalls++; return null }))
    assert.strictEqual(retry.error, failure.error)
    assert.equal(readerCalls, 0)
  }

  for (const [comparator, invoke] of [
    ['current-node', sampler => sampler.currentSnapshot('wrong', () => { throw new Error('unexpected read') })],
    ['batched-node', sampler => sampler.currentSnapshot('install-0', () => { throw new Error('unexpected read') })],
    ['current-node', sampler => sampler.batchSnapshots(['install-0'], () => { throw new Error('unexpected batch read') })],
  ]) {
    const sampler = factory(comparator, ['install-0'])
    const failure = capture(() => invoke(sampler))
    assert.equal(failure.threw, true)
    assert.ok(failure.error instanceof TypeError)
    assert.equal(sampler.snapshot().failed, true)
  }
})

test('derived hash protocols fail-stop on missing, duplicate, outside, or wrong-sized work', () => {
  const scenarios = [
    (sampler, count) => sampler.batchSnapshots(['install-0'], () => { count(); return 'missing hash' }),
    (sampler, count) => sampler.batchSnapshots(['install-0'], () => {
      count()
      sampler.hashBatch([[Uint8Array.of(1)]], () => { count(); return 'first' })
      try { sampler.hashBatch([[Uint8Array.of(1)]], () => { count(); return 'second' }) } catch {}
      return 'swallowed protocol error'
    }),
    (sampler, count) => sampler.hashBatch([[Uint8Array.of(1)]], () => { count(); return 'outside' }),
    (sampler, count) => sampler.batchSnapshots(['install-0'], () => {
      count()
      return sampler.hashBatch([], () => { count(); return 'wrong size' })
    }),
  ]
  for (const scenario of scenarios) {
    let portCalls = 0
    const sampler = factory('batched-native-four', ['install-0'])
    const failure = capture(() => scenario(sampler, () => { portCalls++ }))
    assert.equal(failure.threw, true)
    assert.ok(failure.error instanceof Error)
    assert.equal(sampler.snapshot().failed, true)
    const before = portCalls
    const retry = capture(() => sampler.batchSnapshots(['install-0'], batch => {
      portCalls++
      return sampler.hashBatch([[Uint8Array.of(1)]], () => { portCalls++; return batch })
    }))
    assert.strictEqual(retry.error, failure.error)
    assert.equal(portCalls, before)
  }
})
