import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createSnapshotResourceBoundary,
  SNAPSHOT_RESOURCE_LIMITS,
} from './saved-menu-snapshot-resources.mjs'

const GiB = 1024 ** 3
const MiB = 1024 ** 2
const fields = [
  'availableMemory', 'constrainedMemory', 'freeMemory', 'totalMemory', 'rss',
  'heapTotal', 'heapUsed', 'external', 'arrayBuffers', 'diskFreeBytes',
]

function resources(overrides = {}) {
  return {
    availableMemory: 4 * GiB,
    constrainedMemory: 4 * GiB,
    freeMemory: 512 * MiB,
    totalMemory: 8 * GiB,
    rss: 2 * GiB,
    heapTotal: 64 * MiB,
    heapUsed: 32 * MiB,
    external: 1 * MiB,
    arrayBuffers: 512 * 1024,
    diskFreeBytes: 12 * GiB,
    ...overrides,
  }
}

function boundary(reader) {
  return createSnapshotResourceBoundary({ readResources: reader })
}

test('resource policy limits and immutable snapshots preserve the sampled values', () => {
  assert.deepEqual(SNAPSHOT_RESOURCE_LIMITS, {
    minimumAvailableBytes: 4 * GiB,
    minimumFreeBytes: 512 * MiB,
    minimumTotalBytes: 8 * GiB,
    minimumNonzeroConstraintBytes: 4 * GiB,
    maximumRssBytes: 2 * GiB,
    minimumDiskFreeBytes: 12 * GiB,
  })
  assert.equal(Object.isFrozen(SNAPSHOT_RESOURCE_LIMITS), true)

  const input = resources({ constrainedMemory: 0 })
  const subject = boundary(() => input)
  const first = subject.check('before-allocation')
  assert.equal(first.passed, true)
  assert.equal(first.constrainedMemoryState, 'unknown-zero')
  assert.equal(Object.isFrozen(first), true)
  input.rss = 1
  assert.equal(first.rss, 2 * GiB)

  const snapshot = subject.snapshots()
  assert.equal(Object.isFrozen(snapshot), true)
  assert.deepEqual(snapshot, [first])
  assert.throws(() => snapshot.push(first), TypeError)
  assert.throws(() => { first.rss = 0 }, TypeError)

  const known = boundary(() => resources()).check('known-constraint')
  assert.equal(known.passed, true)
  assert.equal(known.constrainedMemoryState, 'known-or-invalid')
})

test('each resource floor refuses at one byte below and latches the first failure', () => {
  const cases = [
    ['availableMemory', 4 * GiB - 1],
    ['freeMemory', 512 * MiB - 1],
    ['totalMemory', 8 * GiB - 1],
    ['constrainedMemory', 4 * GiB - 1],
    ['rss', 2 * GiB + 1],
    ['diskFreeBytes', 12 * GiB - 1],
  ]
  for (const [field, value] of cases) {
    let reads = 0
    const subject = boundary(() => { reads++; return resources({ [field]: value }) })
    let original
    assert.throws(() => subject.check(`limit-${field.toLowerCase()}`), error => {
      original = error
      assert.equal(error.code, 'SNAPSHOT_RESOURCE_REFUSED')
      assert.equal(error.record[field], value)
      assert.equal(error.record.passed, false)
      assert.equal(error.record.rss, field === 'rss' ? value : 2 * GiB)
      assert.equal(error.record.totalMemory, field === 'totalMemory' ? value : 8 * GiB)
      assert.match(error.record.issues, /below|exceeds/u)
      return true
    })
    assert.throws(() => subject.check(`retry-${field.toLowerCase()}`), error => {
      assert.match(error.message, /failed/u)
      assert.equal(error.cause, original)
      return true
    })
    assert.equal(reads, 1)
    assert.equal(subject.snapshots().length, 1)
  }
})

test('resource values must be nonnegative safe integers', () => {
  const invalidValues = [
    Number.NaN, Number.POSITIVE_INFINITY, 1.5, -1,
    Number.MAX_SAFE_INTEGER + 1, 1n, '4096', undefined,
  ]
  for (const value of invalidValues) {
    let reads = 0
    const subject = boundary(() => { reads++; return resources({ heapUsed: value }) })
    assert.throws(() => subject.check('invalid-number'), error => {
      assert.equal(error.code, 'SNAPSHOT_RESOURCE_REFUSED')
      assert.equal(error.record.passed, false)
      assert.match(error.record.issues, /heapUsed must be a nonnegative safe integer/u)
      const sampled = typeof value === 'number' && Number.isFinite(value) ? value : null
      const evidence = typeof sampled === 'number' && Math.abs(sampled) > Number.MAX_SAFE_INTEGER ? String(sampled) : sampled
      assert.equal(error.record.heapUsed, evidence)
      return true
    })
    assert.equal(reads, 1)
  }
})

test('resource records reject malformed shapes without invoking accessors or proxy traps', () => {
  const missing = resources()
  delete missing.heapUsed
  const extra = { ...resources(), unexpected: 1 }
  const symbolKey = { ...resources(), [Symbol('extra')]: 1 }
  let getterCalls = 0
  const accessor = resources()
  Object.defineProperty(accessor, 'heapUsed', { enumerable: true, get() { getterCalls++; return 1 } })
  let toJSONCalls = 0
  const toJSON = { ...resources(), toJSON() { toJSONCalls++; return {} } }
  class ResourceRecord { constructor() { Object.assign(this, resources()) } }
  let proxyCalls = 0
  const proxied = new Proxy(resources(), {
    getPrototypeOf() { proxyCalls++; return Object.prototype },
    ownKeys() { proxyCalls++; return fields },
    getOwnPropertyDescriptor() { proxyCalls++; return { configurable: true, enumerable: true, value: 1 } },
  })
  const cases = [
    ['missing', missing], ['extra', extra], ['symbol-key', symbolKey],
    ['accessor', accessor], ['to-json', toJSON], ['class-instance', new ResourceRecord()],
    ['proxy', proxied], ['array', []], ['null', null],
  ]
  for (const [label, value] of cases) {
    const subject = boundary(() => value)
    assert.throws(() => subject.check(`shape-${label}`), error => {
      assert.equal(error.code, 'SNAPSHOT_RESOURCE_REFUSED')
      assert.equal(error.record.passed, false)
      assert.ok(error.record.issues.length > 0)
      return true
    })
  }
  assert.equal(getterCalls, 0)
  assert.equal(toJSONCalls, 0)
  assert.equal(proxyCalls, 0)
})

test('reader exceptions and promise results are recorded once, while invalid stages do not consume a read', () => {
  const cause = new Error('reader failed')
  let reads = 0
  const subject = boundary(() => { reads++; throw cause })
  assert.throws(() => subject.check('bad stage'), TypeError)
  assert.equal(reads, 0)
  assert.throws(() => subject.check('reader-stage'), error => {
    assert.equal(error.code, 'SNAPSHOT_RESOURCE_REFUSED')
    assert.equal(error.cause, cause)
    assert.equal(error.record.stage, 'reader-stage')
    assert.match(error.record.issues, /reader threw/u)
    return true
  })
  assert.throws(() => subject.check('no-retry'), error => error.cause?.code === 'SNAPSHOT_RESOURCE_REFUSED')
  assert.equal(reads, 1)
  assert.equal(subject.snapshots().length, 1)

  const promiseBoundary = boundary(() => Promise.resolve(resources()))
  assert.throws(() => promiseBoundary.check('promise-result'), error => {
    assert.equal(error.code, 'SNAPSHOT_RESOURCE_REFUSED')
    assert.match(error.record.issues, /plain own-data resource record/u)
    return true
  })
})

test('the 2048-record cap fails closed without a 2049th reader call', () => {
  let reads = 0
  const input = resources()
  const subject = boundary(() => { reads++; return input })
  for (let index = 0; index < 2048; index++) subject.check(`sample-${index}`)
  assert.equal(subject.snapshots().length, 2048)
  assert.equal(reads, 2048)
  assert.throws(() => subject.check('overflow'), /exceeds its bound/u)
  assert.equal(subject.snapshots().length, 2048)
  assert.equal(reads, 2048)
  assert.throws(() => subject.check('latched'), /failed/u)
  assert.equal(reads, 2048)
})
