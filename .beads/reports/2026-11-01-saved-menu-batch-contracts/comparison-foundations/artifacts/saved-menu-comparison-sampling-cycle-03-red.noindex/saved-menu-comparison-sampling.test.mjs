import assert from 'node:assert/strict'
import test from 'node:test'
import { createSavedMenuComparisonSampler } from './saved-menu-comparison-sampling.mjs'

const comparators = ['current-node', 'batched-node', 'batched-native-four']
const ids = Array.from({ length: 9 }, (_, index) => `saved-install-${index}`)
const groups = [ids.slice(0, 8), ids.slice(8)]

function runComparator(comparator) {
  const trace = []
  const sampleEvents = []
  const clockValues = []
  const readValues = new Map(ids.map((id, index) => [id, Object.freeze({ savedId: index })]))
  const batchValues = groups.map((_, group) => Object.freeze({ batchResult: group }))
  const hashValues = groups.map((group, groupIndex) => Object.freeze(group.map((_, index) => `digest-${groupIndex}-${index}`)))
  const jobs = groups.map(group => group.map((_, index) => [Uint8Array.of(index + 1)]))
  const catalog = {
    savedMenuSnapshot(id) {
      assert.strictEqual(this, catalog, 'the original catalog method keeps its receiver')
      trace.push({ kind: 'read', group: Math.floor(ids.indexOf(id) / 8), id })
      return readValues.get(id)
    },
  }
  const boundSnapshotRead = catalog.savedMenuSnapshot.bind(catalog)
  let activeGroup = 0
  let clock = 0
  const sampler = createSavedMenuComparisonSampler({
    comparator,
    ids,
    sample: event => {
      sampleEvents.push(event)
      trace.push({ kind: 'sample', comparator: event.comparator, group: event.group, stage: event.stage })
    },
    now: () => {
      const value = clock++
      clockValues.push(value)
      trace.push({ kind: 'clock', group: activeGroup, value })
      return value
    },
  })
  const outputs = []

  for (let groupIndex = 0; groupIndex < groups.length; groupIndex++) {
    activeGroup = groupIndex
    const group = groups[groupIndex]
    if (comparator === 'current-node') {
      for (const id of group) outputs.push(sampler.currentSnapshot(id, boundSnapshotRead))
    } else {
      const hashValue = hashValues[groupIndex]
      const hashJobs = jobs[groupIndex]
      const result = sampler.batchSnapshots(group, receivedIds => {
        assert.strictEqual(receivedIds, group, 'batch reader receives the original group array')
        trace.push({ kind: 'read-batch', group: groupIndex, ids: receivedIds })
        const digests = sampler.hashBatch(hashJobs, receivedJobs => {
          assert.strictEqual(receivedJobs, hashJobs, 'hash adapter receives the original jobs array')
          trace.push({ kind: 'hash', group: groupIndex, jobCount: receivedJobs.length })
          return hashValue
        })
        assert.strictEqual(digests, hashValue, 'hash sampling preserves its own distinct result reference')
        return batchValues[groupIndex]
      })
      outputs.push(result)
    }
  }

  assert.equal(sampler.assertComplete(), undefined)
  const summary = sampler.snapshot()
  return { comparator, trace, sampleEvents, clockValues, outputs, readValues, batchValues, summary }
}

const sampleEvent = (comparator, group, stage) => ({ kind: 'sample', comparator, group, stage })
const clockEvent = (group, value) => ({ kind: 'clock', group, value })

function expectedTrace(comparator) {
  const trace = []
  for (let groupIndex = 0; groupIndex < groups.length; groupIndex++) {
    const group = groups[groupIndex]
    trace.push(sampleEvent(comparator, groupIndex, 'before-group'))
    if (comparator === 'current-node') {
      for (const id of group.slice(0, -1)) trace.push({ kind: 'read', group: groupIndex, id })
    } else {
      trace.push({ kind: 'read-batch', group: groupIndex, ids: group })
    }
    trace.push(sampleEvent(comparator, groupIndex, 'before-kernel'))
    trace.push(clockEvent(groupIndex, groupIndex * 2))
    if (comparator === 'current-node') trace.push({ kind: 'read', group: groupIndex, id: group.at(-1) })
    else trace.push({ kind: 'hash', group: groupIndex, jobCount: group.length })
    trace.push(clockEvent(groupIndex, groupIndex * 2 + 1))
    trace.push(sampleEvent(comparator, groupIndex, 'after-kernel'))
    trace.push(sampleEvent(comparator, groupIndex, 'after-group'))
  }
  return trace
}

function normalizedSampleClockTrace(trace) {
  return trace.filter(event => event.kind === 'sample' || event.kind === 'clock').map(event => {
    const { comparator: _comparator, ...normalized } = event
    return normalized
  })
}

test('all three comparators preserve opaque reads and share the exact synchronous sampling schedule', async () => {
  let microtaskRan = false
  queueMicrotask(() => { microtaskRan = true })
  const originalIds = [...ids]
  const runs = comparators.map(runComparator)

  for (const run of runs) {
    assert.deepEqual(run.trace, expectedTrace(run.comparator), `${run.comparator} read and sampling order`)
    assert.deepEqual(run.clockValues, [0, 1, 2, 3])
    assert.equal(run.sampleEvents.length, 8)
    assert.deepEqual(run.sampleEvents.map(({ comparator, group, stage }) => ({ comparator, group, stage })), [
      { comparator: run.comparator, group: 0, stage: 'before-group' },
      { comparator: run.comparator, group: 0, stage: 'before-kernel' },
      { comparator: run.comparator, group: 0, stage: 'after-kernel' },
      { comparator: run.comparator, group: 0, stage: 'after-group' },
      { comparator: run.comparator, group: 1, stage: 'before-group' },
      { comparator: run.comparator, group: 1, stage: 'before-kernel' },
      { comparator: run.comparator, group: 1, stage: 'after-kernel' },
      { comparator: run.comparator, group: 1, stage: 'after-group' },
    ])
    const summary = run.summary
    assert.deepEqual(summary, {
      comparator: run.comparator,
      expectedIds: 9,
      completedIds: 9,
      completedGroups: 2,
      kernelCalls: 2,
      trace: run.sampleEvents,
      kernelMs: [1, 1],
      failed: false,
    })
    assert.equal(Object.isFrozen(summary), true)
    assert.equal(Object.isFrozen(summary.trace), true)
    assert.equal(Object.isFrozen(summary.kernelMs), true)
    assert.ok(summary.trace.every(Object.isFrozen))
    assert.ok(run.sampleEvents.every(Object.isFrozen))
    if (run.comparator === 'current-node') {
      assert.equal(run.outputs.length, 9)
      for (let index = 0; index < ids.length; index++) assert.strictEqual(run.outputs[index], run.readValues.get(ids[index]))
    } else {
      assert.equal(run.outputs.length, 2)
      for (let group = 0; group < groups.length; group++) assert.strictEqual(run.outputs[group], run.batchValues[group])
    }
  }

  assert.deepEqual(normalizedSampleClockTrace(runs[0].trace), normalizedSampleClockTrace(runs[1].trace))
  assert.deepEqual(normalizedSampleClockTrace(runs[1].trace), normalizedSampleClockTrace(runs[2].trace))
  assert.deepEqual(ids, originalIds)
  assert.equal(microtaskRan, false, 'sampling and final reads complete before the queued microtask can run')
  await Promise.resolve()
  assert.equal(microtaskRan, true)
})
