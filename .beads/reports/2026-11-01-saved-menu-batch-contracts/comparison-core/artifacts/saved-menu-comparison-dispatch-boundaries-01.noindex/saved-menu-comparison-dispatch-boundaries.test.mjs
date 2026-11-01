import assert from 'node:assert/strict'
import test from 'node:test'
import { runSavedMenuComparisonCases } from './saved-menu-comparison-dispatch.mjs'

const expectSameRejection = (promise, reason) => assert.rejects(promise, error => {
  assert.strictEqual(error, reason)
  return true
})

test('missing or nonfunction ports reject before invoking either callback', async () => {
  let calls = 0
  const runCase = () => { calls++ }
  const onCase = () => { calls++ }
  for (const ports of [
    {},
    { runCase, onCase: undefined },
    { runCase: undefined, onCase },
    { runCase: null, onCase },
    { runCase, onCase: false },
  ]) await assert.rejects(runSavedMenuComparisonCases(ports), TypeError)
  assert.equal(calls, 0)
})

test('before-case failure at the second case stops the loop and preserves sync and async reasons', async () => {
  for (const mode of ['throw', 'reject']) {
    const reason = new Error('before checkpoint failure')
    const trace = []
    const runCase = ({ round, comparator }) => {
      trace.push(`run:${round}:${comparator}`)
      return `${round}:${comparator}`
    }
    const onCase = event => {
      trace.push(`${event.stage}:${event.round}:${event.comparator}`)
      if (event.stage === 'before-case' && event.round === 0 && event.comparator === 'batched-node') {
        if (mode === 'throw') throw reason
        return Promise.reject(reason)
      }
    }
    await expectSameRejection(runSavedMenuComparisonCases({ runCase, onCase }), reason)
    assert.deepEqual(trace, [
      'before-case:0:current-node',
      'run:0:current-node',
      'after-case:0:current-node',
      'before-case:0:batched-node',
    ], `${mode} before-case failure prefix`)
  }
})

test('runCase failure at the second case skips its after checkpoint and all later cases', async () => {
  for (const mode of ['throw', 'reject']) {
    const reason = new Error('case failure')
    const trace = []
    const runCase = ({ round, comparator }) => {
      trace.push(`run:${round}:${comparator}`)
      if (round === 0 && comparator === 'batched-node') {
        if (mode === 'throw') throw reason
        return Promise.reject(reason)
      }
      return `${round}:${comparator}`
    }
    const onCase = event => { trace.push(`${event.stage}:${event.round}:${event.comparator}`) }
    await expectSameRejection(runSavedMenuComparisonCases({ runCase, onCase }), reason)
    assert.deepEqual(trace, [
      'before-case:0:current-node',
      'run:0:current-node',
      'after-case:0:current-node',
      'before-case:0:batched-node',
      'run:0:batched-node',
    ], `${mode} runCase failure prefix`)
  }
})

test('after-case failure at the second case stops before the third case', async () => {
  for (const mode of ['throw', 'reject']) {
    const reason = new Error('after checkpoint failure')
    const trace = []
    const runCase = ({ round, comparator }) => {
      trace.push(`run:${round}:${comparator}`)
      return `${round}:${comparator}`
    }
    const onCase = event => {
      trace.push(`${event.stage}:${event.round}:${event.comparator}`)
      if (event.stage === 'after-case' && event.round === 0 && event.comparator === 'batched-node') {
        if (mode === 'throw') throw reason
        return Promise.reject(reason)
      }
    }
    await expectSameRejection(runSavedMenuComparisonCases({ runCase, onCase }), reason)
    assert.deepEqual(trace, [
      'before-case:0:current-node',
      'run:0:current-node',
      'after-case:0:current-node',
      'before-case:0:batched-node',
      'run:0:batched-node',
      'after-case:0:batched-node',
    ], `${mode} after-case failure prefix`)
  }
})

test('case arguments and checkpoint event metadata are frozen', async () => {
  const reason = new Error('stop after observing frozen metadata')
  const trace = []
  const runCase = argument => {
    assert.equal(Object.isFrozen(argument), true)
    trace.push(`run:${argument.round}:${argument.comparator}`)
    return 'trusted value'
  }
  const onCase = event => {
    assert.equal(Object.isFrozen(event), true)
    trace.push(`${event.stage}:${event.round}:${event.comparator}`)
    if (event.stage === 'after-case') throw reason
  }
  await expectSameRejection(runSavedMenuComparisonCases({ runCase, onCase }), reason)
  assert.deepEqual(trace, [
    'before-case:0:current-node',
    'run:0:current-node',
    'after-case:0:current-node',
  ])
})
