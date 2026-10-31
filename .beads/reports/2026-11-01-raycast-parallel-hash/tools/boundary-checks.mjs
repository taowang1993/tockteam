import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { performance } from 'node:perf_hooks'
import { digestFiles } from '/Users/taowang/projects/tockteam/src/user-raycast-install.ts'
import { makeSmallCases, nodeDigest } from './parallel-hash-workload.mjs'

// Private experiment assertions only. No product regression or app acceptance.
export function runSmallChecks(native) {
  const rows = []
  const check = (name, body) => {
    const start = performance.now()
    try { body(); rows.push({ name, passed: true, elapsedMs: performance.now() - start }) }
    catch (error) { rows.push({ name, passed: false, elapsedMs: performance.now() - start, error: error.stack ?? String(error) }) }
  }
  const complete = (result, expected, workers) => {
    assert.deepEqual(Object.keys(result).sort(), ['backingBytes', 'digests', 'peakActive', 'pendingThreads', 'spanBytes', 'threadsJoined', 'threadsStarted'])
    assert.deepEqual(result.digests, expected)
    assert.equal(result.threadsStarted, workers)
    assert.equal(result.threadsJoined, workers)
    assert.equal(result.pendingThreads, 0)
    assert.ok(Number.isInteger(result.peakActive) && result.peakActive >= 1 && result.peakActive <= workers)
    assert.ok(Number.isSafeInteger(result.spanBytes) && result.spanBytes >= 0 && result.spanBytes <= 136 * 1024 * 1024)
    assert.ok(Number.isSafeInteger(result.backingBytes) && result.backingBytes >= 0 && result.backingBytes <= 136 * 1024 * 1024)
  }
  const refusal = (invoke, started = 0) => {
    let failure
    try { invoke() } catch (error) { failure = error }
    assert.ok(failure instanceof Error, 'Invalid or failed work must throw')
    assert.equal(Object.hasOwn(failure, 'digests'), false, 'No partial digests may escape')
    assert.equal(failure.threadsStarted, started)
    assert.equal(failure.threadsJoined, started)
    assert.equal(failure.pendingThreads, 0)
    assert.ok(failure.peakActive >= (started ? 1 : 0) && failure.peakActive <= started)
  }
  const empty = createHash('sha256').digest('hex')
  const cases = makeSmallCases()
  for (const item of cases) for (const workers of [1, 2, 4]) check(`${item.name}: framing parity and ${workers} joined threads`, () => {
    const expected = digestFiles(item.files)
    assert.equal(nodeDigest(item.spans), expected)
    complete(native.digestJobs([item.spans], workers), [expected], workers)
  })
  check('Independent jobs retain their requested order', () => {
    const input = [...cases].reverse()
    complete(native.digestJobs(input.map(item => item.spans), 4), input.map(item => digestFiles(item.files)), 4)
  })
  check('Known SHA256 vector and split offset byte views', () => {
    const source = Buffer.from([99, 97, 98, 99, 100])
    const parts = [source.subarray(1, 2), Buffer.alloc(0), source.subarray(2, 4)]
    complete(native.digestJobs([parts], 2), ['ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'], 2)
  })
  check('Eight jobs with512 empty spans meet exact count bounds', () => {
    const jobs = Array.from({ length: 8 }, () => Array.from({ length: 512 }, () => Buffer.alloc(0)))
    complete(native.digestJobs(jobs, 4), Array(8).fill(empty), 4)
  })
  check('Exact17MiB per job and136MiB aggregate are accepted without copies', () => {
    const bytes = Buffer.alloc(17 * 1024 * 1024, 71), expected = nodeDigest([bytes])
    const result = native.digestJobs(Array.from({ length: 8 }, () => [bytes]), 4)
    complete(result, Array(8).fill(expected), 4)
    assert.equal(result.spanBytes, 136 * 1024 * 1024)
    assert.equal(result.backingBytes, 17 * 1024 * 1024)
  })
  for (const workers of [0, -1, 5, 1.5, NaN, Infinity, '4', null, undefined]) check(`Invalid thread count ${String(workers)} is refused before threads`, () => refusal(() => native.digestJobs([[]], workers)))
  for (const args of [[], [[[]]], [[[]], 1, 1]]) check(`Exact arity is enforced for${args.length} arguments`, () => refusal(() => native.digestJobs(...args)))
  check('Thread count coercion never invokes user code', () => {
    let calls = 0
    refusal(() => native.digestJobs([[]], { valueOf() { ++calls; return 1 } }))
    assert.equal(calls, 0)
  })
  for (const jobs of [null, {}, [], Array.from({ length: 9 }, () => []), [null], [{}], [new Array(1)], new Array(1), [[new Uint16Array(1)]], [[new DataView(new ArrayBuffer(1))]], [[new Uint8ClampedArray(1)]], [[{ length: 1 }]], [['bytes']], [Array.from({ length: 513 }, () => Buffer.alloc(0))]]) check('Malformed or excessive job shape is refused before threads', () => refusal(() => native.digestJobs(jobs, 4)))
  check('One byte above the per-job limit is refused before threads', () => refusal(() => native.digestJobs([[Buffer.alloc(17 * 1024 * 1024 + 1)]], 4)))
  check('Narrow views cannot pin an oversized backing store', () => {
    const buffer = new ArrayBuffer(136 * 1024 * 1024 + 1)
    refusal(() => native.digestJobs([[new Uint8Array(buffer, 0, 1)]], 4))
  })
  for (const position of ['outer', 'inner', 'view']) check(`A ${position} proxy is refused without a trap call`, () => {
    let calls = 0
    const handler = { get() { ++calls; throw Error('Trap must not run') }, getOwnPropertyDescriptor() { ++calls; throw Error('Trap must not run') }, ownKeys() { ++calls; throw Error('Trap must not run') } }
    const view = Buffer.from('abc')
    const input = position === 'outer' ? new Proxy([[view]], handler) : position === 'inner' ? [new Proxy([view], handler)] : [[new Proxy(view, handler)]]
    refusal(() => native.digestJobs(input, 4))
    assert.equal(calls, 0)
  })
  check('A revoked proxy is refused before touching its target', () => {
    const proxy = Proxy.revocable([[]], {})
    proxy.revoke()
    refusal(() => native.digestJobs(proxy.proxy, 4))
  })
  for (const position of ['outer', 'inner']) check(`A ${position} accessor cannot detach an earlier byte span`, () => {
    let calls = 0
    const buffer = new ArrayBuffer(8), view = new Uint8Array(buffer)
    const parts = [view], input = [parts]
    Object.defineProperty(position === 'outer' ? input : parts, '1', { configurable: true, get() { ++calls; structuredClone(buffer, { transfer: [buffer] }); return view } })
    refusal(() => native.digestJobs(input, 4))
    assert.equal(calls, 0)
    assert.equal(buffer.byteLength, 8)
  })
  check('Inherited array entries do not replace missing own entries', () => {
    let calls = 0
    const proto = Object.create(Array.prototype)
    Object.defineProperty(proto, '0', { get() { ++calls; return Buffer.from('abc') } })
    const parts = new Array(1)
    Object.setPrototypeOf(parts, proto)
    refusal(() => native.digestJobs([parts], 4))
    assert.equal(calls, 0)
  })
  check('Fixed SharedArrayBuffer byte views are refused', () => refusal(() => native.digestJobs([[new Uint8Array(new SharedArrayBuffer(8))]], 4)))
  check('Shared Buffer views are refused', () => refusal(() => native.digestJobs([[Buffer.from(new SharedArrayBuffer(8))]], 4)))
  check('Growable shared backing stores are refused', () => refusal(() => native.digestJobs([[new Uint8Array(new SharedArrayBuffer(8, { maxByteLength: 16 }))]], 4)))
  check('Resizable ordinary backing stores are refused', () => refusal(() => native.digestJobs([[new Uint8Array(new ArrayBuffer(8, { maxByteLength: 16 }))]], 4)))
  check('Detached ordinary backing stores are refused', () => {
    const buffer = new ArrayBuffer(8), view = new Uint8Array(buffer)
    structuredClone(buffer, { transfer: [buffer] })
    refusal(() => native.digestJobs([[view]], 4))
  })
  check('Byte-view property getters cannot alter intrinsic memory bounds', () => {
    let calls = 0
    const view = Buffer.from('abc')
    for (const name of ['buffer', 'byteOffset', 'byteLength']) Object.defineProperty(view, name, { get() { ++calls; throw Error('Getter must not run') } })
    complete(native.digestJobs([[view]], 4), ['ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'], 4)
    assert.equal(calls, 0)
  })
  check('ArrayBuffer property getters cannot disguise a resizable backing', () => {
    let calls = 0
    const buffer = new ArrayBuffer(8, { maxByteLength: 16 })
    Object.defineProperty(buffer, 'resizable', { get() { ++calls; return false } })
    refusal(() => native.digestJobs([[new Uint8Array(buffer)]], 4))
    assert.equal(calls, 0)
  })
  for (const started of [0, 1, 2, 3]) check(`Injected start failure after${started} threads joins all of them`, () => refusal(() => native.digestJobsForTest([[Buffer.from('abc')], []], 4, started, -1), started))
  for (let index = 0; index < 8; ++index) check(`Injected hash failure in job${index} returns no partial array`, () => refusal(() => native.digestJobsForTest(Array.from({ length: 8 }, () => [Buffer.from('abc')]), 4, -1, index), 4))
  for (const controls of [[4, -1], [-2, -1], [-1, 1], [-1, -2], ['1', -1]]) check('Fault controls are validated before threads start', () => refusal(() => native.digestJobsForTest([[]], 4, ...controls)))
  check('A complete batch succeeds after all preceding refusal and failure cases', () => complete(native.digestJobs(cases.map(item => item.spans), 4), cases.map(item => digestFiles(item.files)), 4))
  return { scope: 'Private CPU prototype boundary and digest checks; no product regression, file-reader, restoration, app or UI acceptance', rows, checks: rows.length, passed: rows.filter(row => row.passed).length, failed: rows.filter(row => !row.passed).length }
}
