import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  USER_RAYCAST_BUILD_STORAGE_FRAME_BYTES,
  USER_RAYCAST_BUILD_STORAGE_LIMITS,
  decodeUserRaycastBuildStorageFrame,
  encodeUserRaycastBuildStorageFrame,
  snapshotUserRaycastBuildStorageLimits,
  snapshotUserRaycastBuildStorageRequest,
  snapshotUserRaycastBuildStorageResponse,
  type UserRaycastBuildStorageRequest,
} from '../src/user-raycast-build-storage-protocol.ts'

const invalid = /Invalid build storage measurement/u
const digest = (n: number) => n.toString(16).padStart(64, '0')
const pin = (n: number) => ({ id: n.toString(16).padStart(32, '0'), namespaceDigest: digest(n), recordDigest: digest(n + 100),
  root: { dev: '1', ino: String(n), birth: '3', uid: '501', mode: '448' } })
const request = (targets: unknown[] = [pin(1)], patch: Record<string, unknown> = {}) => ({ version: 1, nonce: 'c'.repeat(32),
  registryRoot: '/tmp/registry', temporaryRoot: '/tmp/builds', targets, limits: { ...USER_RAYCAST_BUILD_STORAGE_LIMITS }, ...patch })
const parsedRequest = () => snapshotUserRaycastBuildStorageRequest(request())
const frame = (json: string) => { const body = Buffer.from(json), result = Buffer.alloc(body.length + 4); result.writeUInt32BE(body.length); body.copy(result, 4); return result }

test('request snapshots accept bounded pins and detach and freeze every copied layer', () => {
  const targets = [pin(1), pin(2)], limits = { depth: 64, entries: 100_000, bytes: 1024, milliseconds: 30_000 }
  const source = request(targets, { limits })
  const copy = snapshotUserRaycastBuildStorageRequest(source)
  targets[0]!.root.ino = '999'; limits.bytes = 1; source.registryRoot = '/changed'
  assert.equal(copy.registryRoot, '/tmp/registry'); assert.equal(copy.targets[0]!.root.ino, '1'); assert.equal(copy.limits.bytes, 1024)
  assert.ok(Object.isFrozen(copy) && Object.isFrozen(copy.targets) && Object.isFrozen(copy.targets[0])
    && Object.isFrozen(copy.targets[0]!.root) && Object.isFrozen(copy.limits))
  const max = snapshotUserRaycastBuildStorageRequest(request(Array.from({ length: 32 }, (_, index) => pin(index + 1))))
  assert.equal(max.targets.length, 32)
  assert.throws(() => snapshotUserRaycastBuildStorageRequest(request(Array.from({ length: 33 }, (_, index) => pin(index + 1)))), invalid)
  assert.throws(() => snapshotUserRaycastBuildStorageRequest(request([pin(1), pin(1)])), invalid)
})

test('request validation rejects forged schemas, roots, identifiers, and digests', () => {
  const base = request()
  for (const patch of [
    { version: 2 }, { nonce: 'g'.repeat(32) }, { registryRoot: 'tmp/registry' }, { temporaryRoot: '/tmp/../outside' },
    { temporaryRoot: `/tmp/${'x'.repeat(4_097)}` }, { surprise: true },
    { targets: [{ ...pin(1), extra: true }] },
    { targets: [{ ...pin(1), id: 'bad' }] },
    { targets: [{ ...pin(1), namespaceDigest: 'A'.repeat(64) }] },
    { targets: [{ ...pin(1), root: { ...pin(1).root, mode: 'mode' } }] },
    { targets: [{ ...pin(1), root: { ...pin(1).root, extra: 'x' } }] },
  ]) assert.throws(() => snapshotUserRaycastBuildStorageRequest({ ...base, ...patch }), invalid)
})

test('request record accessors are rejected without invoking their getters', () => {
  const base = request(); let reads = 0
  const accessor = Object.defineProperty({ ...base }, 'registryRoot', { enumerable: true, get() { reads++; return '/tmp/registry' } })
  assert.throws(() => snapshotUserRaycastBuildStorageRequest(accessor), invalid)
  assert.equal(reads, 0)
})

test('request target arrays reject accessor elements without invoking them', () => {
  let reads = 0
  const targetAccessor = Object.defineProperty([], 0, { enumerable: true, get() { reads++; return pin(1) } })
  Object.defineProperty(targetAccessor, 'length', { value: 1 })
  assert.throws(() => snapshotUserRaycastBuildStorageRequest(request(targetAccessor)), invalid)
  assert.equal(reads, 0)
})

test('request target arrays that change length during inspection are refused', () => {
  const mutating = [pin(1), pin(2)]
  Object.defineProperty(mutating, 0, { enumerable: true, configurable: true, get() { mutating.length = 0; return pin(1) } })
  assert.throws(() => snapshotUserRaycastBuildStorageRequest(request(mutating)), invalid, 'An array that changes length during inspection is rejected')
})

test('limits require exact safe integer fields within each declared range', () => {
  const defaults = snapshotUserRaycastBuildStorageLimits()
  assert.deepEqual(defaults, USER_RAYCAST_BUILD_STORAGE_LIMITS); assert.equal(Object.isFrozen(defaults), true)
  const valid = { depth: 1, entries: 1, bytes: 1, milliseconds: 1 }
  assert.deepEqual(snapshotUserRaycastBuildStorageLimits(valid), valid)
  for (const field of ['depth', 'entries', 'bytes', 'milliseconds'] as const) {
    for (const value of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) assert.throws(() => snapshotUserRaycastBuildStorageLimits({ ...valid, [field]: value }), invalid)
  }
  for (const [field, value] of [['depth', 65], ['entries', 100_001], ['bytes', 1_099_511_627_777], ['milliseconds', 30_001]] as const)
    assert.throws(() => snapshotUserRaycastBuildStorageLimits({ ...valid, [field]: value }), invalid)
  assert.throws(() => snapshotUserRaycastBuildStorageLimits({ ...valid, extra: 1 }), invalid)
})

test('response snapshots preserve request ordering and bound measured counters', () => {
  const req = snapshotUserRaycastBuildStorageRequest(request([pin(1), pin(2), pin(3)], { limits: { depth: 4, entries: 10, bytes: 100, milliseconds: 5 } }))
  const source = { version: 1, nonce: req.nonce, results: [
    { id: req.targets[0]!.id, state: 'measured', bytes: 100, files: 9, directories: 1 },
    { id: req.targets[1]!.id, state: 'limited' }, { id: req.targets[2]!.id, state: 'unavailable' },
  ] }
  const original = structuredClone(source)
  const copy = snapshotUserRaycastBuildStorageResponse(source, req)
  source.results.reverse(); (source.results[0] as { state: string }).state = 'bad'
  assert.deepEqual(copy.results.map(row => row.id), req.targets.map(row => row.id))
  assert.ok(Object.isFrozen(copy) && Object.isFrozen(copy.results) && copy.results.every(Object.isFrozen))
  source.results = original.results
  for (const patch of [
    { nonce: 'd'.repeat(32) }, { results: [...source.results].reverse() },
    { results: [{ id: req.targets[1]!.id, state: 'limited' }, source.results[1], source.results[2]] },
    { results: [{ id: req.targets[0]!.id, state: 'measured', bytes: 101, files: 1, directories: 1 }, source.results[1], source.results[2]] },
    { results: [{ id: req.targets[0]!.id, state: 'measured', bytes: 1, files: 10, directories: 1 }, source.results[1], source.results[2]] },
    { results: [{ id: req.targets[0]!.id, state: 'measured', bytes: 1, files: 0, directories: 0 }, source.results[1], source.results[2]] },
    { results: [{ id: req.targets[0]!.id, state: 'measured', bytes: 1, files: 1, directories: 1, path: '/private' }, source.results[1], source.results[2]] },
  ]) assert.throws(() => snapshotUserRaycastBuildStorageResponse({ version: 1, nonce: req.nonce, results: source.results, ...patch }, req), invalid)
  assert.throws(() => snapshotUserRaycastBuildStorageResponse({ version: 1, nonce: req.nonce, results: [] }, req), invalid)
})

test('response arrays reject getters and sparse results before using any element', () => {
  const req = parsedRequest(), results = [{ id: req.targets[0]!.id, state: 'limited' }]
  let reads = 0
  Object.defineProperty(results, 0, { enumerable: true, get: () => { reads++; return { id: req.targets[0]!.id, state: 'limited' } } })
  assert.throws(() => snapshotUserRaycastBuildStorageResponse({ version: 1, nonce: req.nonce, results }, req), invalid)
  assert.equal(reads, 0)
  assert.throws(() => snapshotUserRaycastBuildStorageResponse({ version: 1, nonce: req.nonce, results: Array(1) }, req), invalid)
})

test('response totals respect the shared request entry and byte budgets', () => {
  const req = snapshotUserRaycastBuildStorageRequest(request([pin(1), pin(2)], { limits: { depth: 4, entries: 10, bytes: 100, milliseconds: 100 } }))
  const result = (bytes: number, files: number) => ({ version: 1, nonce: req.nonce,
    results: req.targets.map(pin => ({ id: pin.id, state: 'measured', bytes, files, directories: 1 })) })
  assert.throws(() => snapshotUserRaycastBuildStorageResponse(result(60, 1), req), invalid)
  assert.throws(() => snapshotUserRaycastBuildStorageResponse(result(10, 5), req), invalid)
  assert.equal(snapshotUserRaycastBuildStorageResponse(result(50, 4), req).results.length, 2)
})

test('frame encoding and decoding round-trip valid snapshots and reject malformed framing', () => {
  const req = parsedRequest(), encoded = encodeUserRaycastBuildStorageFrame(req)
  assert.equal(encoded.readUInt32BE(), encoded.length - 4); assert.deepEqual(decodeUserRaycastBuildStorageFrame(encoded), req)
  const response = snapshotUserRaycastBuildStorageResponse({ version: 1, nonce: req.nonce,
    results: [{ id: req.targets[0]!.id, state: 'measured', bytes: 8, files: 2, directories: 1 }] }, req)
  assert.deepEqual(decodeUserRaycastBuildStorageFrame(encodeUserRaycastBuildStorageFrame(response)), response)
  for (const value of [Buffer.alloc(0), Buffer.from([0, 0, 0]), encoded.subarray(0, -1), Buffer.concat([encoded, encoded])])
    assert.throws(() => decodeUserRaycastBuildStorageFrame(value), invalid)
  assert.throws(() => decodeUserRaycastBuildStorageFrame(Buffer.from([0, 0, 0, 0])))
  assert.throws(() => decodeUserRaycastBuildStorageFrame(frame('{"x": 1}')), invalid, 'JSON must use its canonical encoding')
  assert.throws(() => decodeUserRaycastBuildStorageFrame(frame('{broken')), SyntaxError)
  assert.throws(() => decodeUserRaycastBuildStorageFrame(Buffer.alloc(USER_RAYCAST_BUILD_STORAGE_FRAME_BYTES + 1)), invalid)
  assert.throws(() => encodeUserRaycastBuildStorageFrame({ payload: 'x'.repeat(USER_RAYCAST_BUILD_STORAGE_FRAME_BYTES) } as never), invalid)
})
