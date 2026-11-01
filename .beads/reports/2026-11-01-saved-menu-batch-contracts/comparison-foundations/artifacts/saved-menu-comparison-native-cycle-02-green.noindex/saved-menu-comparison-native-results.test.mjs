import assert from 'node:assert/strict'
import test from 'node:test'
import { createSavedMenuNativeHashBackend } from './saved-menu-comparison-native.mjs'

const hex = 'a'.repeat(64)
const jobs = () => [[Uint8Array.of(1)]]
const result = digests => ({ digests: digests ?? [hex], threadsStarted: 4, threadsJoined: 4,
  peakActive: 2, pendingThreads: 0, spanBytes: 1, backingBytes: 1 })
const capture = call => {
  try { return { threw: false, value: call() } } catch (reason) { return { threw: true, reason } }
}
const requireRejected = returned => {
  let calls = 0
  const backend = createSavedMenuNativeHashBackend({ digestJobs() { calls++; return returned } })
  const failure = capture(() => backend.hashBatch(jobs()))
  assert.equal(failure.threw, true)
  assert.ok(failure.reason instanceof TypeError)
  assert.equal(backend.snapshot().failed, true)
  assert.deepEqual(backend.snapshot().calls, [])
  const later = capture(() => backend.hashBatch(jobs()))
  assert.equal(later.threw, true)
  assert.strictEqual(later.reason, failure.reason)
  assert.equal(calls, 1)
}

test('native result records require exact own data without invoking getters or proxy traps', () => {
  let hooks = 0
  const accessorDigest = result()
  Object.defineProperty(accessorDigest, 'digests', { get() { hooks++; return [hex] } })
  const accessorStat = result()
  Object.defineProperty(accessorStat, 'threadsJoined', { get() { hooks++; return 4 } })
  const proxy = new Proxy(result(), { get(target, key) { hooks++; return Reflect.get(target, key) } })
  const symbol = result(); symbol[Symbol('unexpected')] = 1
  const extra = { ...result(), extra: 1 }
  const inherited = Object.create(result())
  const instance = Object.assign(new (class NativeResult {})(), result())
  for (const value of [accessorDigest, accessorStat, proxy, symbol, extra, inherited, instance, null, [], {}]) requireRejected(value)
  assert.equal(hooks, 0)
  const nullRecord = Object.assign(Object.create(null), result())
  assert.deepEqual(createSavedMenuNativeHashBackend({ digestJobs: () => nullRecord }).hashBatch(jobs()), [hex])
})

test('digest slots require exact dense own strings and do not depend on array prototype methods', () => {
  let hooks = 0
  const accessor = []
  Object.defineProperty(accessor, '0', { get() { hooks++; return hex } })
  accessor.length = 1
  const proxy = new Proxy([hex], { get(target, key) { hooks++; return Reflect.get(target, key) } })
  const extra = [hex]; extra.extra = 1
  const symbol = [hex]; symbol[Symbol('unexpected')] = 1
  for (const digests of [new Array(1), accessor, proxy, extra, symbol, [], [hex, hex], [0], ['A'.repeat(64)], ['a'.repeat(63)]]) {
    requireRejected(result(digests))
  }
  assert.equal(hooks, 0)
  const nullArray = Object.setPrototypeOf([hex], null)
  const accepted = createSavedMenuNativeHashBackend({ digestJobs: () => result(nullArray) }).hashBatch(jobs())
  assert.deepEqual(accepted, [hex])
  assert.equal(Object.isFrozen(accepted), true)
})

test('a native port cannot swallow an inner protocol failure or reenter another native call', () => {
  for (const validNested of [false, true]) {
    let backend, calls = 0, inner
    const input = jobs()
    backend = createSavedMenuNativeHashBackend({ digestJobs() {
      calls++
      if (calls === 1) inner = capture(() => backend.hashBatch(validNested ? input : []))
      return result()
    } })
    const outer = capture(() => backend.hashBatch(input))
    assert.equal(outer.threw, true)
    assert.ok(outer.reason instanceof TypeError)
    assert.equal(inner.threw, true)
    assert.strictEqual(outer.reason, inner.reason)
    assert.equal(calls, 1)
    assert.deepEqual(backend.snapshot().calls, [])
    assert.strictEqual(capture(() => backend.hashBatch(input)).reason, outer.reason)
    assert.equal(calls, 1)
  }
})

test('ordinary native Promise returns are refused and their rejected reasons are observed', async () => {
  for (const rejected of [false, true]) {
    const reason = new Error('fake native Promise failure')
    let returned, calls = 0
    const backend = createSavedMenuNativeHashBackend({ digestJobs() {
      calls++
      returned = rejected ? Promise.reject(reason) : Promise.resolve(result())
      return returned
    } })
    const failure = capture(() => backend.hashBatch(jobs()))
    returned.then(() => {}, () => {})
    assert.equal(failure.threw, true)
    assert.ok(failure.reason instanceof TypeError)
    await Promise.resolve()
    await Promise.resolve()
    assert.equal(backend.portRejection().observed, rejected)
    if (rejected) assert.strictEqual(backend.portRejection().reason, reason)
    assert.strictEqual(capture(() => backend.hashBatch(jobs())).reason, failure.reason)
    assert.equal(calls, 1)
  }
})

test('successful metadata and digests are detached frozen copies containing no submitted byte views', () => {
  const raw = result()
  const input = jobs()
  const backend = createSavedMenuNativeHashBackend({ digestJobs(actual, threads) {
    assert.strictEqual(actual, input)
    assert.equal(threads, 4)
    return raw
  } })
  const returned = backend.hashBatch(input)
  const snapshot = backend.snapshot()
  raw.digests[0] = 'b'.repeat(64)
  raw.spanBytes = 99
  assert.deepEqual(returned, [hex])
  assert.deepEqual(snapshot.calls[0].digests, [hex])
  assert.equal(snapshot.calls[0].spanBytes, 1)
  assert.ok(Object.isFrozen(snapshot) && Object.isFrozen(snapshot.calls) && Object.isFrozen(snapshot.calls[0]))
  assert.ok(Object.isFrozen(returned) && Object.isFrozen(snapshot.calls[0].digests))
  assert.equal(JSON.stringify(snapshot).includes('byteLength'), false)
  assert.equal(snapshot.calls[0].jobCount, 1)
})
