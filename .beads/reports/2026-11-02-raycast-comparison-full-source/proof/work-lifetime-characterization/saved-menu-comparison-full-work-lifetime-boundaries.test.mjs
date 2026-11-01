import { createFullSavedMenuLifetime } from './saved-menu-comparison-full-harness.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'

function deferred() {
  let resolve
  const promise = new Promise(done => { resolve = done })
  return { promise, resolve }
}

async function assertRejectedSame(promise, expected) {
  let didReject = false
  let caught
  try {
    await promise
  } catch (reason) {
    didReject = true
    caught = reason
  }
  assert.strictEqual(didReject, true)
  assert.strictEqual(caught, expected)
}

test('preparation owns work until settlement and cannot be replayed', async () => {
  const lifetime = createFullSavedMenuLifetime()
  const held = deferred()
  const entered = deferred()
  const preparedValue = {}
  let setupCalls = 0
  let blockedSetupCalls = 0
  let blockedWorkCalls = 0
  let blockedDisposeCalls = 0

  const preparation = lifetime.prepare(function setup() {
    setupCalls += 1
    entered.resolve()
    return held.promise
  })
  assert.strictEqual(lifetime.canCall(), true)
  assert.strictEqual(lifetime.snapshot().phase, 'preparing')
  assert.strictEqual(lifetime.snapshot().workActive, true)
  assert.throws(() => lifetime.work(() => { blockedWorkCalls += 1 }), /ready owned work/)
  assert.throws(() => lifetime.dispose(() => { blockedDisposeCalls += 1 }), /work is active/)
  assert.strictEqual(lifetime.snapshot().disposeAttempted, false)
  assert.throws(() => lifetime.prepare(() => { blockedSetupCalls += 1 }), /fresh owner/)
  assert.strictEqual(blockedSetupCalls, 0)
  assert.strictEqual(blockedWorkCalls, 0)
  assert.strictEqual(blockedDisposeCalls, 0)

  await entered.promise
  assert.strictEqual(setupCalls, 1)
  held.resolve(preparedValue)
  assert.strictEqual(await preparation, preparedValue)
  assert.strictEqual(lifetime.snapshot().phase, 'ready')
  assert.strictEqual(lifetime.canCall(), false)
  assert.throws(() => lifetime.prepare(() => { blockedSetupCalls += 1 }), /fresh owner/)
  assert.strictEqual(setupCalls, 1)
  assert.strictEqual(blockedSetupCalls, 0)
})

test('working holds ownership, blocks overlapping operations, and restores ready state', async () => {
  const lifetime = createFullSavedMenuLifetime()
  let setupCalls = 0
  await lifetime.prepare(() => { setupCalls += 1 })

  const held = deferred()
  const entered = deferred()
  const workValue = {}
  let workCalls = 0
  let blockedWorkCalls = 0
  let blockedSetupCalls = 0
  let blockedDisposeCalls = 0
  const work = lifetime.work(function runWork() {
    workCalls += 1
    entered.resolve()
    return held.promise
  })

  assert.strictEqual(lifetime.canCall(), true)
  assert.strictEqual(lifetime.snapshot().phase, 'working')
  assert.strictEqual(lifetime.snapshot().workActive, true)
  assert.throws(() => lifetime.work(() => { blockedWorkCalls += 1 }), /ready owned work/)
  assert.throws(() => lifetime.prepare(() => { blockedSetupCalls += 1 }), /fresh owner/)
  assert.throws(() => lifetime.dispose(() => { blockedDisposeCalls += 1 }), /work is active/)
  assert.strictEqual(lifetime.snapshot().disposeAttempted, false)
  assert.strictEqual(blockedWorkCalls, 0)
  assert.strictEqual(blockedSetupCalls, 0)
  assert.strictEqual(blockedDisposeCalls, 0)

  await entered.promise
  assert.strictEqual(workCalls, 1)
  held.resolve(workValue)
  assert.strictEqual(await work, workValue)
  assert.strictEqual(lifetime.snapshot().phase, 'ready')
  assert.strictEqual(lifetime.canCall(), false)
  assert.strictEqual(setupCalls, 1)
  assert.strictEqual(workCalls, 1)
})

test('rejects malformed operations before phase changes and accepts bound async functions', async () => {
  let invalidCalls = 0
  let proxyTraps = 0
  const syncGenerator = function* syncGenerator() { invalidCalls += 1 }
  const asyncGenerator = async function* asyncGenerator() { invalidCalls += 1 }
  const proxyOperation = new Proxy(function operation() { invalidCalls += 1 }, {
    getPrototypeOf() { proxyTraps += 1; throw new Error('prototype trap ran') },
    apply() { proxyTraps += 1; throw new Error('apply trap ran') },
  })
  const invalidOperations = [
    undefined,
    null,
    0,
    'not an operation',
    {},
    syncGenerator,
    syncGenerator.bind(undefined),
    asyncGenerator,
    asyncGenerator.bind(undefined),
    proxyOperation,
  ]
  const lifetime = createFullSavedMenuLifetime()

  for (const operation of invalidOperations) {
    assert.throws(() => lifetime.prepare(operation), TypeError)
    assert.strictEqual(lifetime.snapshot().phase, 'new')
    assert.strictEqual(lifetime.canCall(), false)
  }
  assert.strictEqual(proxyTraps, 0)
  assert.strictEqual(invalidCalls, 0)

  const preparedValue = {}
  let asyncCalls = 0
  const ordinaryAsync = async function operation() {
    asyncCalls += 1
    return preparedValue
  }
  const boundAsync = ordinaryAsync.bind(undefined)
  assert.strictEqual(await lifetime.prepare(boundAsync), preparedValue)
  assert.strictEqual(asyncCalls, 1)
  assert.strictEqual(lifetime.snapshot().phase, 'ready')

  for (const operation of invalidOperations) {
    assert.throws(() => lifetime.work(operation), TypeError)
    assert.strictEqual(lifetime.snapshot().phase, 'ready')
    assert.strictEqual(lifetime.canCall(), false)
    assert.throws(() => lifetime.dispose(operation), TypeError)
    assert.strictEqual(lifetime.snapshot().phase, 'ready')
    assert.strictEqual(lifetime.snapshot().disposeAttempted, false)
  }
  assert.strictEqual(proxyTraps, 0)
  assert.strictEqual(invalidCalls, 0)
})

test('preserves falsy preparation, work, and cleanup failures and caches failed disposal', async () => {
  const reasons = [undefined, null, 0, '']
  for (let index = 0; index < reasons.length; index += 1) {
    const workReason = reasons[index]
    const cleanupReason = reasons[(index + 1) % reasons.length]
    for (const failureKind of ['prepare', 'work']) {
      const lifetime = createFullSavedMenuLifetime()
      let prepareCalls = 0
      let workCalls = 0
      let cleanupCalls = 0
      let failedOperation

      if (failureKind === 'prepare') {
        failedOperation = lifetime.prepare(function failPreparation() {
          prepareCalls += 1
          throw workReason
        })
      } else {
        await lifetime.prepare(() => undefined)
        failedOperation = lifetime.work(function failWork() {
          workCalls += 1
          throw workReason
        })
      }
      await assertRejectedSame(failedOperation, workReason)
      assert.strictEqual(prepareCalls, failureKind === 'prepare' ? 1 : 0)
      assert.strictEqual(workCalls, failureKind === 'work' ? 1 : 0)
      const failedState = lifetime.snapshot()
      assert.strictEqual(failedState.phase, 'failed')
      assert.strictEqual(failedState.workActive, false)
      assert.strictEqual(failedState.failed, true)
      assert.strictEqual(lifetime.canCall(), false)

      const disposal = lifetime.dispose(function failCleanup() {
        cleanupCalls += 1
        throw cleanupReason
      })
      await assertRejectedSame(disposal, cleanupReason)

      const repeated = lifetime.dispose(() => { cleanupCalls += 1 })
      assert.strictEqual(repeated, disposal)
      await assertRejectedSame(repeated, cleanupReason)
      assert.strictEqual(cleanupCalls, 1)

      const state = lifetime.snapshot()
      assert.strictEqual(state.phase, 'dispose-failed')
      assert.strictEqual(state.workActive, false)
      assert.strictEqual(state.disposeAttempted, true)
      assert.strictEqual(state.failed, true)
      assert.strictEqual(lifetime.canCall(), false)
    }
  }
})

test('disposal blocks work and reentry, then returns its cached Promise and value', async () => {
  const lifetime = createFullSavedMenuLifetime()
  await lifetime.prepare(() => undefined)

  const held = deferred()
  const entered = deferred()
  const cleanupValue = {}
  let cleanupCalls = 0
  let callbackPhase
  let callbackCanCall
  let blockedPrepareCalls = 0
  let blockedWorkCalls = 0
  let reentrantDisposeCalls = 0
  let concurrentPrepareCalls = 0
  let concurrentWorkCalls = 0
  let concurrentDisposeCalls = 0

  const disposal = lifetime.dispose(function cleanup() {
    cleanupCalls += 1
    callbackPhase = lifetime.snapshot().phase
    callbackCanCall = lifetime.canCall()
    assert.throws(() => lifetime.prepare(() => { blockedPrepareCalls += 1 }), /fresh owner/)
    assert.throws(() => lifetime.work(() => { blockedWorkCalls += 1 }), /ready owned work/)
    assert.throws(() => lifetime.dispose(() => { reentrantDisposeCalls += 1 }), /already in progress/)
    entered.resolve()
    return held.promise
  })

  assert.strictEqual(lifetime.snapshot().phase, 'disposing')
  assert.strictEqual(lifetime.canCall(), false)
  assert.throws(() => lifetime.prepare(() => { concurrentPrepareCalls += 1 }), /fresh owner/)
  assert.throws(() => lifetime.work(() => { concurrentWorkCalls += 1 }), /ready owned work/)
  assert.throws(() => lifetime.dispose(() => { concurrentDisposeCalls += 1 }), /already in progress/)
  assert.strictEqual(blockedPrepareCalls, 0)
  assert.strictEqual(blockedWorkCalls, 0)
  assert.strictEqual(reentrantDisposeCalls, 0)
  assert.strictEqual(concurrentPrepareCalls, 0)
  assert.strictEqual(concurrentWorkCalls, 0)
  assert.strictEqual(concurrentDisposeCalls, 0)

  await entered.promise
  assert.strictEqual(cleanupCalls, 1)
  assert.strictEqual(callbackPhase, 'disposing')
  assert.strictEqual(callbackCanCall, false)
  assert.strictEqual(blockedPrepareCalls, 0)
  assert.strictEqual(blockedWorkCalls, 0)
  assert.strictEqual(reentrantDisposeCalls, 0)

  held.resolve(cleanupValue)
  assert.strictEqual(await disposal, cleanupValue)
  assert.strictEqual(lifetime.snapshot().phase, 'disposed')
  assert.strictEqual(lifetime.canCall(), false)

  let replayCalls = 0
  const repeated = lifetime.dispose(() => { replayCalls += 1 })
  assert.strictEqual(repeated, disposal)
  assert.strictEqual(await repeated, cleanupValue)
  assert.strictEqual(cleanupCalls, 1)
  assert.strictEqual(replayCalls, 0)
})
