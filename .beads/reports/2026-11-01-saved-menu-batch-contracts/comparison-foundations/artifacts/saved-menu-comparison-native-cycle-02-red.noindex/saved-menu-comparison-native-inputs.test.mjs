import assert from 'node:assert/strict'
import { types } from 'node:util'
import test from 'node:test'
import { createSavedMenuNativeHashBackend } from './saved-menu-comparison-native.mjs'

const hex = 'a'.repeat(64)
const capture = call => {
  try { return { threw: false, value: call() } } catch (error) { return { threw: true, error } }
}
const spansFor = (jobs, view) => Array.from({ length: jobs }, () => [view])
const totals = jobs => {
  let spanBytes = 0
  const buffers = new Set()
  for (const spans of jobs) for (const span of spans) { spanBytes += span.byteLength; buffers.add(span.buffer) }
  return { spanBytes, backingBytes: [...buffers].reduce((sum, buffer) => sum + buffer.byteLength, 0) }
}
const validResult = jobs => ({
  digests: jobs.map(() => hex), threadsStarted: 4, threadsJoined: 4, peakActive: 2, pendingThreads: 0,
  ...totals(jobs),
})
const backendFor = digestJobs => createSavedMenuNativeHashBackend({ digestJobs })

test('valid jobs preserve shared backing accounting and enforce the job and span-count bounds', () => {
  const shared = Uint8Array.of(7)
  const jobs = spansFor(8, shared).map(() => Array(512).fill(shared))
  let calls = 0
  const backend = backendFor((received, threads) => { calls++; assert.equal(threads, 4); return validResult(received) })
  const digests = backend.hashBatch(jobs)
  assert.deepEqual(digests, Array(8).fill(hex))
  assert.equal(calls, 1)
  assert.equal(backend.snapshot().calls[0].spanBytes, 4096)
  assert.equal(backend.snapshot().calls[0].backingBytes, 1)
  for (const invalid of [[], spansFor(9, shared)]) {
    let portCalls = 0
    const isolated = backendFor(() => { portCalls++; return validResult(invalid) })
    const failure = capture(() => isolated.hashBatch(invalid))
    assert.equal(failure.threw, true)
    assert.ok(failure.error instanceof TypeError)
    assert.equal(portCalls, 0)
    assert.strictEqual(capture(() => isolated.hashBatch(jobs)).error, failure.error)
    assert.equal(portCalls, 0)
  }
  const tooManySpans = [Array(513).fill(shared)]
  let portCalls = 0
  const isolated = backendFor(() => { portCalls++; return validResult(tooManySpans) })
  assert.ok(capture(() => isolated.hashBatch(tooManySpans)).error instanceof TypeError)
  assert.equal(portCalls, 0)
})

test('logical byte limits accept 17 MiB per job and 136 MiB per batch without large backing stores', () => {
  const view = new Uint8Array(64 * 1024)
  const exactJob = Array(272).fill(view)
  const oneJob = [exactJob]
  let calls = 0
  const backend = backendFor((jobs, threads) => { calls++; assert.equal(threads, 4); return validResult(jobs) })
  assert.deepEqual(backend.hashBatch(oneJob), [hex])
  assert.equal(backend.snapshot().calls[0].spanBytes, 17 * 1024 ** 2)
  assert.equal(backend.snapshot().calls[0].backingBytes, 64 * 1024)
  assert.equal(calls, 1)

  const overJob = [Array(273).fill(view)]
  const rejected = backendFor(() => { calls++; return validResult(overJob) })
  assert.ok(capture(() => rejected.hashBatch(overJob)).error instanceof TypeError)
  assert.equal(calls, 1, 'An over-limit job is rejected before the hash port')

  const eightJobs = Array.from({ length: 8 }, () => Array(272).fill(view))
  const batch = backendFor((jobs, threads) => { calls++; assert.equal(threads, 4); return validResult(jobs) })
  assert.deepEqual(batch.hashBatch(eightJobs), Array(8).fill(hex))
  assert.equal(batch.snapshot().calls[0].spanBytes, 136 * 1024 ** 2)
  assert.equal(batch.snapshot().calls[0].backingBytes, 64 * 1024)
  assert.equal(calls, 2)
})

test('non-data arrays and unsupported byte storage are refused before hooks or the port', () => {
  let traps = 0, getters = 0, portCalls = 0
  const view = Uint8Array.of(1)
  const accessorView = new Uint8Array(new ArrayBuffer(2), 0, 1)
  Object.defineProperties(accessorView, {
    buffer: { get() { getters++; throw new Error('must not invoke own view getter') } },
    byteLength: { get() { getters++; throw new Error('must not invoke own view getter') } },
    byteOffset: { get() { getters++; throw new Error('must not invoke own view getter') } },
  })
  const proxyJobs = new Proxy([[view]], { get() { traps++; throw new Error('proxy trap') } })
  const proxySpans = new Proxy([view], { get() { traps++; throw new Error('proxy trap') } })
  const proxyView = new Proxy(view, { get() { traps++; throw new Error('proxy trap') } })
  const sharedView = new Uint8Array(new SharedArrayBuffer(1))
  const resizable = new ArrayBuffer(1, { maxByteLength: 2 })
  assert.equal(types.isArrayBuffer(resizable), true)
  assert.equal(Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, 'resizable')?.get?.call(resizable), true)
  const detached = new ArrayBuffer(1)
  const detachedView = new Uint8Array(detached)
  structuredClone(detached, { transfer: [detached] })

  for (const jobs of [proxyJobs, [proxySpans], [[proxyView]], [[sharedView]], [[new Uint8Array(resizable)]], [[detachedView]]]) {
    const isolated = backendFor(() => { portCalls++; return validResult(jobs) })
    const failure = capture(() => isolated.hashBatch(jobs))
    assert.equal(failure.threw, true)
    assert.ok(failure.error instanceof TypeError)
  }
  const sparse = new Array(1)
  const accessorSlot = []
  Object.defineProperty(accessorSlot, '0', { get() { getters++; throw new Error('array getter') } })
  accessorSlot.length = 1
  for (const jobs of [[sparse], [accessorSlot]]) {
    const failure = capture(() => backendFor(() => { portCalls++; return validResult(jobs) }).hashBatch(jobs))
    assert.ok(failure.error instanceof TypeError)
  }
  assert.equal(traps, 0)
  assert.equal(getters, 0)
  assert.equal(portCalls, 0)

  const valid = backendFor(() => ({ digests: [hex], threadsStarted: 4, threadsJoined: 4, peakActive: 2,
    pendingThreads: 0, spanBytes: 1, backingBytes: 2 }))
  assert.deepEqual(valid.hashBatch([[accessorView]]), [hex], 'Intrinsic view accessors ignore shadowing own getters')
  assert.equal(getters, 0)
})

test('worker statistics must match exact safe bounded input totals and failures latch', () => {
  const view = Uint8Array.of(1)
  const jobs = [[view]]
  const mutations = [
    ['threadsStarted', 3], ['threadsJoined', 3], ['pendingThreads', 1],
    ...[0, 5, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, -1].map(value => ['peakActive', value]),
    ...[-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, 2].map(value => ['spanBytes', value]),
    ...[-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, 2].map(value => ['backingBytes', value]),
  ]
  for (const [field, value] of mutations) {
    let portCalls = 0
    const isolated = backendFor(input => {
      portCalls++
      const result = validResult(input)
      result[field] = value
      return result
    })
    const failure = capture(() => isolated.hashBatch(jobs))
    assert.equal(failure.threw, true, `${field}=${String(value)} is rejected`)
    assert.ok(failure.error instanceof TypeError)
    assert.equal(portCalls, 1)
    assert.strictEqual(capture(() => isolated.hashBatch(jobs)).error, failure.error)
    assert.equal(portCalls, 1)
  }
})

test('port exceptions and the 64-call observation cap retain the first failure without another port call', () => {
  for (const reason of [new Error('inert native port failure'), 0]) {
    let calls = 0
    const backend = backendFor(() => { calls++; throw reason })
    const first = capture(() => backend.hashBatch([[Uint8Array.of(1)]]))
    assert.equal(first.threw, true)
    assert.strictEqual(first.error, reason)
    assert.strictEqual(capture(() => backend.hashBatch([[Uint8Array.of(1)]])).error, reason)
    assert.equal(calls, 1)
  }

  let calls = 0
  const backend = backendFor(jobs => { calls++; return validResult(jobs) })
  for (let index = 0; index < 64; index++) backend.hashBatch([[Uint8Array.of(1)]])
  const snapshot = backend.snapshot()
  assert.equal(snapshot.calls.length, 64)
  assert.ok(Object.isFrozen(snapshot) && Object.isFrozen(snapshot.calls) && snapshot.calls.every(Object.isFrozen))
  assert.ok(snapshot.calls.every(row => Object.isFrozen(row.digests) && !Object.hasOwn(row, 'buffer')))
  assert.ok(snapshot.calls.every(row => Object.keys(row).sort().join(',') === 'backingBytes,digests,jobCount,peakActive,pendingThreads,spanBytes,threadsJoined,threadsStarted'))
  const overflow = capture(() => backend.hashBatch([[Uint8Array.of(1)]]))
  assert.equal(overflow.threw, true)
  assert.ok(overflow.error instanceof TypeError)
  assert.equal(calls, 64)
  assert.strictEqual(capture(() => backend.hashBatch([[Uint8Array.of(1)]])).error, overflow.error)
  assert.equal(calls, 64)

  let invalidCalls = 0
  for (const digestJobs of [null, async () => { invalidCalls++; return [] }]) {
    const invalid = capture(() => backendFor(digestJobs))
    assert.equal(invalid.threw, true)
    assert.ok(invalid.error instanceof TypeError)
  }
  assert.equal(invalidCalls, 0)
})
