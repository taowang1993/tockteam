import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createSnapshotResourceBoundary } from './saved-menu-snapshot-resources.mjs'

const tick = () => new Promise(resolve => setImmediate(resolve))
const refuse = boundary => {
  let observed
  assert.throws(() => boundary.check('before-owner'), error => {
    observed = error
    return error.code === 'SNAPSHOT_RESOURCE_REFUSED'
  })
  return observed
}

test('declared async readers are rejected before invocation', () => {
  let calls = 0
  const readResources = async () => { calls++;throw new Error('Must not start') }
  assert.throws(() => createSnapshotResourceBoundary({ readResources }), /synchronous resource reader/u)
  assert.equal(calls, 0)
})

test('an ordinary rejected Promise is observed and retained after synchronous refusal', async () => {
  const reason = new Error('Owned asynchronous reader failure')
  let calls = 0
  const boundary = createSnapshotResourceBoundary({ readResources: () => { calls++;return Promise.reject(reason) } })
  const failure = refuse(boundary)
  assert.equal(failure.record.promiseObservation, 'observed-native-promise')
  await tick()
  assert.equal(boundary.readerRejection().observed, true)
  assert.equal(boundary.readerRejection().reason, reason)
  assert.ok(Object.isFrozen(boundary.readerRejection()))
  assert.throws(() => boundary.check('no-retry'), error => error.cause === failure)
  assert.equal(calls, 1)
})

test('Promise observers do not re-assimilate fulfilled data or read a custom then getter', async () => {
  const value = {}
  const firstPromise = Promise.resolve(value)
  let valueThenCalls = 0, promiseThenCalls = 0
  Object.defineProperty(value, 'then', { get() { valueThenCalls++;throw new Error('Value then getter must remain untouched') } })
  const secondPromise = Promise.resolve('Ignored data')
  Object.defineProperty(secondPromise, 'then', { get() { promiseThenCalls++;throw new Error('Promise then getter must remain untouched') } })
  Object.freeze(secondPromise)
  for (const promise of [firstPromise, secondPromise]) {
    const boundary = createSnapshotResourceBoundary({ readResources: () => promise })
    assert.equal(refuse(boundary).record.promiseObservation, 'observed-native-promise')
    await tick()
    assert.equal(boundary.readerRejection().observed, false)
  }
  assert.deepEqual({ valueThenCalls, promiseThenCalls }, { valueThenCalls: 0, promiseThenCalls: 0 })
})

test('altered Promise constructors and subclasses are rejected without calling their getters', async () => {
  const promise = Promise.resolve('Ignored data')
  let constructorCalls = 0
  const getter = () => { constructorCalls++;throw new Error('Constructor getter must remain untouched') }
  Object.defineProperty(promise, 'constructor', { get: getter, configurable: true })
  class OtherPromise extends Promise {}
  for (const value of [promise, OtherPromise.resolve('Ignored data')]) {
    const boundary = createSnapshotResourceBoundary({ readResources: () => value })
    const failure = refuse(boundary)
    assert.equal(failure.record.promiseObservation, 'unsupported-shape')
    await tick()
    assert.equal(boundary.readerRejection().observed, false)
  }
  assert.equal(Object.getOwnPropertyDescriptor(promise, 'constructor').get, getter)
  assert.equal(constructorCalls, 0)
})

test('ordinary resource thenables are never assimilated', () => {
  const raw = { availableMemory: 8 * 1024 ** 3, constrainedMemory: 0, freeMemory: 1024 ** 3,
    totalMemory: 32 * 1024 ** 3, rss: 64 * 1024 ** 2, heapTotal: 8 * 1024 ** 2,
    heapUsed: 4 * 1024 ** 2, external: 1024, arrayBuffers: 512, diskFreeBytes: 24 * 1024 ** 3 }
  let thenCalls = 0
  Object.defineProperty(raw, 'then', { get() { thenCalls++;throw new Error('Thenable getter must remain untouched') } })
  const boundary = createSnapshotResourceBoundary({ readResources: () => raw })
  assert.equal(refuse(boundary).record.promiseObservation, 'not-a-promise')
  assert.equal(thenCalls, 0)
})
