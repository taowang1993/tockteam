import assert from 'node:assert/strict'
import { test } from 'node:test'
import { encodeSnapshotCheckpoint } from './saved-menu-snapshot-progress.mjs'

const ownerSha256 = 'a'.repeat(64)
const checkpoint = (overrides = {}) => ({
  sequence: 0,
  stage: 'setup',
  ownerSha256,
  metadata: { count: 1 },
  ...overrides,
})

test('flat plain and null-prototype scalar metadata encode exact copied JSON bytes', () => {
  const metadata = Object.create(null)
  metadata.label = 'ready'
  metadata.active = true
  metadata.ratio = 1.25
  metadata.optional = null
  const input = { sequence: 0, stage: 'setup', ownerSha256, metadata }
  const expected = Buffer.from(JSON.stringify({
    schemaVersion: 1,
    sequence: 0,
    stage: 'setup',
    ownerSha256,
    metadata: { label: 'ready', active: true, ratio: 1.25, optional: null },
  }, null, 2) + '\n')
  const first = encodeSnapshotCheckpoint(input)
  const second = encodeSnapshotCheckpoint(input)
  assert.deepEqual(first, expected)
  assert.deepEqual(second, expected)
  assert.equal(Object.getPrototypeOf(metadata), null)
  assert.deepEqual(Object.keys(metadata), ['label', 'active', 'ratio', 'optional'])
  assert.deepEqual([metadata.label, metadata.active, metadata.ratio, metadata.optional], ['ready', true, 1.25, null])

  const plain = checkpoint({ metadata: { value: 'plain' } })
  assert.deepEqual(encodeSnapshotCheckpoint(plain), Buffer.from(JSON.stringify({
    schemaVersion: 1, sequence: 0, stage: 'setup', ownerSha256, metadata: { value: 'plain' },
  }, null, 2) + '\n'))
})

test('sequence accepts both ends of its range and rejects invalid values', () => {
  for (const sequence of [0, 127]) assert.ok(Buffer.isBuffer(encodeSnapshotCheckpoint(checkpoint({ sequence }))))
  for (const sequence of [-1, 128, 1.5, NaN, Infinity]) {
    assert.throws(() => encodeSnapshotCheckpoint(checkpoint({ sequence })), TypeError)
  }
})

test('metadata field, UTF-8 string, and key bounds are enforced', () => {
  const fields48 = Object.fromEntries(Array.from({ length: 48 }, (_, index) => [`Field${index}`, index + 0.5]))
  assert.ok(Buffer.isBuffer(encodeSnapshotCheckpoint(checkpoint({ metadata: fields48 }))))
  const fields49 = { ...fields48, Field48: 48 }
  assert.throws(() => encodeSnapshotCheckpoint(checkpoint({ metadata: fields49 })), TypeError)

  assert.ok(Buffer.isBuffer(encodeSnapshotCheckpoint(checkpoint({ metadata: { text: 'x'.repeat(4096) } }))))
  assert.throws(() => encodeSnapshotCheckpoint(checkpoint({ metadata: { text: 'x'.repeat(4097) } })), TypeError)
  assert.ok(Buffer.isBuffer(encodeSnapshotCheckpoint(checkpoint({ metadata: { text: '李'.repeat(1365) + 'x' } }))))
  assert.throws(() => encodeSnapshotCheckpoint(checkpoint({ metadata: { text: '李'.repeat(1365) + 'xy' } })), TypeError)

  const key64 = 'A' + 'b'.repeat(63)
  assert.ok(Buffer.isBuffer(encodeSnapshotCheckpoint(checkpoint({ metadata: { [key64]: 'ok' } }))))
  const key65 = 'A' + 'b'.repeat(64)
  assert.throws(() => encodeSnapshotCheckpoint(checkpoint({ metadata: { [key65]: 'no' } })), TypeError)
  for (const key of ['1field', 'field_name', 'étiquette']) {
    assert.throws(() => encodeSnapshotCheckpoint(checkpoint({ metadata: { [key]: 'no' } })), TypeError)
  }
})

test('checkpoint outer keys, stage grammar, and owner digest are exact', () => {
  assert.throws(() => encodeSnapshotCheckpoint(checkpoint({ extra: true })), TypeError)
  const missing = checkpoint()
  delete missing.stage
  assert.throws(() => encodeSnapshotCheckpoint(missing), TypeError)

  assert.ok(Buffer.isBuffer(encodeSnapshotCheckpoint(checkpoint({ stage: 'a'.repeat(80) }))))
  for (const stage of ['', 'A', 'stage_name', 'a'.repeat(81)]) {
    assert.throws(() => encodeSnapshotCheckpoint(checkpoint({ stage })), TypeError)
  }
  assert.ok(Buffer.isBuffer(encodeSnapshotCheckpoint(checkpoint({ ownerSha256: 'f'.repeat(64) }))))
  for (const digest of ['A'.repeat(64), 'a'.repeat(63), 'a'.repeat(65)]) {
    assert.throws(() => encodeSnapshotCheckpoint(checkpoint({ ownerSha256: digest })), TypeError)
  }
})

test('unsupported metadata values are rejected before JSON serialization', () => {
  const unsupported = [
    Buffer.from([1, 2]),
    new Uint8Array([1, 2]),
    [1, 2],
    { nested: true },
    () => 'function',
    undefined,
    1n,
    Symbol('value'),
    NaN,
    Infinity,
    Number.MAX_SAFE_INTEGER + 1,
  ]
  for (const value of unsupported) {
    assert.throws(() => encodeSnapshotCheckpoint(checkpoint({ metadata: { value } })), TypeError)
  }
})

test('class instances, accessors, and symbol keys reject without invoking user code', () => {
  let getterCalls = 0
  let toJSONCalls = 0
  const accessorMetadata = {}
  Object.defineProperty(accessorMetadata, 'lazy', { enumerable: true, get() { getterCalls++; return 'value' } })
  assert.throws(() => encodeSnapshotCheckpoint(checkpoint({ metadata: accessorMetadata })), TypeError)

  const toJSONMetadata = { toJSON() { toJSONCalls++; return 'unexpected' } }
  assert.throws(() => encodeSnapshotCheckpoint(checkpoint({ metadata: toJSONMetadata })), TypeError)

  class MetadataRecord { constructor() { this.value = 'no' } }
  class CheckpointRecord { constructor() { Object.assign(this, checkpoint()) } }
  assert.throws(() => encodeSnapshotCheckpoint(checkpoint({ metadata: new MetadataRecord() })), TypeError)
  assert.throws(() => encodeSnapshotCheckpoint(new CheckpointRecord()), TypeError)

  const symbolMetadata = { value: true, [Symbol('hidden')]: false }
  assert.throws(() => encodeSnapshotCheckpoint(checkpoint({ metadata: symbolMetadata })), TypeError)
  const symbolOuter = checkpoint()
  symbolOuter[Symbol('hidden')] = false
  assert.throws(() => encodeSnapshotCheckpoint(symbolOuter), TypeError)

  let outerGetterCalls = 0
  const outerAccessor = checkpoint()
  Object.defineProperty(outerAccessor, 'stage', { enumerable: true, get() { outerGetterCalls++; return 'setup' } })
  assert.throws(() => encodeSnapshotCheckpoint(outerAccessor), TypeError)
  assert.deepEqual({ getterCalls, outerGetterCalls, toJSONCalls }, { getterCalls: 0, outerGetterCalls: 0, toJSONCalls: 0 })
})

test('outer and metadata proxies reject without invoking proxy traps', () => {
  let outerTraps = 0
  let metadataTraps = 0
  const trapsFor = counter => Object.fromEntries([
    'get', 'set', 'has', 'ownKeys', 'getOwnPropertyDescriptor', 'defineProperty', 'deleteProperty',
    'getPrototypeOf', 'setPrototypeOf', 'isExtensible', 'preventExtensions', 'apply', 'construct',
  ].map(name => [name, () => { counter.calls++ }]))
  const outerCounter = { calls: outerTraps }
  const outerProxy = new Proxy(checkpoint(), trapsFor(outerCounter))
  assert.throws(() => encodeSnapshotCheckpoint(outerProxy), TypeError)
  outerTraps = outerCounter.calls

  const metadataCounter = { calls: metadataTraps }
  const metadataProxy = new Proxy({ value: true }, trapsFor(metadataCounter))
  assert.throws(() => encodeSnapshotCheckpoint(checkpoint({ metadata: metadataProxy })), TypeError)
  metadataTraps = metadataCounter.calls
  assert.deepEqual({ outerTraps, metadataTraps }, { outerTraps: 0, metadataTraps: 0 })
})

