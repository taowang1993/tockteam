import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { createSavedMenuComparisonHarness } from './saved-menu-comparison-harness.mjs'

// Lifecycle-port tests only. Actual reader/publication behavior has a separate real public-API selector.
const names = ['current-node', 'batched-node', 'batched-native-four']
const snapshot = () => ({ enabled: true, candidate: { extensionId: 'inert-fixture', digest: 'a'.repeat(64) },
  icon: Buffer.from([1]), records: [{ command: 'menu', digest: 'a'.repeat(64), launch: { arguments: { query: 'Saved' } }, button: { title: 'Saved One' } }] })
const fakeNative = jobs => {
  const buffers = new Set(), hash = spans => { const value = createHash('sha256'); for (const span of spans) value.update(span); return value.digest('hex') }
  let spanBytes = 0
  for (const spans of jobs) for (const span of spans) { buffers.add(span.buffer); spanBytes += span.byteLength }
  return { digests: jobs.map(hash), threadsStarted: 4, threadsJoined: 4, peakActive: 1, pendingThreads: 0,
    spanBytes, backingBytes: [...buffers].reduce((n, buffer) => n + buffer.byteLength, 0) }
}
function fixture(control = {}) {
  const state = { createdMenus: 0, closedMenus: 0, controllers: 0, closedControllers: 0, measured: 0, clock: 0 }
  class Catalog {
    constructor(hashBatch) { this.hashBatch = hashBatch }
    savedMenuSnapshot(id) { return id === 'legacy' ? undefined : snapshot() }
    *iterateSavedMenuSnapshots() {
      for (const id of ['legacy', 'one']) {
        const value = this.savedMenuSnapshot(id)
        if (value) yield { id, snapshot: value }
      }
    }
    savedMenuSnapshots(ids) {
      const jobs = ids.map(id => [Buffer.from(id)])
      try { this.hashBatch(jobs); return ids.map(() => ({ ok: true, snapshot: snapshot() })) }
      finally { for (const spans of jobs) spans.length = 0; jobs.length = 0 }
    }
  }
  const originalCatalog = new Catalog()
  const makeMenus = derived => options => {
    state.createdMenus++
    const ports = []
    return {
      async restore(isCurrent) {
        await Promise.resolve()
        for (const entry of options.catalog.iterateSavedMenuSnapshots()) {
          if (!isCurrent()) return false
          assert.equal(entry.id, 'one')
          await Promise.resolve()
        }
        if (derived) options.catalog.savedMenuSnapshots(['one'])
        else options.catalog.savedMenuSnapshot('one')
        if (!isCurrent()) return false
        const native = options.createNative()
        ports.push(native); state.controllers++
        native.update(JSON.stringify({ generation: randomUUID(), title: 'Saved One', rows: [] }))
        return true
      },
      close() {
        state.closedMenus++
        for (const port of ports) { port.close(); state.closedControllers++ }
        if (Object.hasOwn(control, 'closeFailure')) throw control.closeFailure
      },
    }
  }
  const options = { originalCatalog, createDerivedCatalog: ({ hashBatch }) => new Catalog(hashBatch),
    createOriginalMenus: makeMenus(false), createDerivedMenus: makeMenus(true), expectedIds: ['one'],
    expectedDiscovery: [{ id: 'legacy', absent: true }, { id: 'one', absent: false }],
    sample: control.sample ?? (() => undefined), now: () => state.clock++, ensureCurrent: control.ensureCurrent ?? (() => undefined),
    measure: async call => {
      state.measured++
      const value = await call()
      if (Object.hasOwn(control, 'measureFailure')) throw control.measureFailure
      return { value, wallMs: 1, maxEventLoopGapMs: 1, initialTimerLatenessMs: 1 }
    }, digestJobs: fakeNative }
  return { state, options, originalCatalog, control }
}
const rejected = async call => {
  let threw = false, error
  try { await call() } catch (value) { threw = true; error = value }
  assert.equal(threw, true, 'The operation must reject')
  return error
}

test('invalid ID and discovery inputs fail before any case can start', () => {
  const { options, state } = fixture()
  assert.throws(() => createSavedMenuComparisonHarness({ ...options, expectedIds: ['one', 'one'] }), TypeError)
  assert.throws(() => createSavedMenuComparisonHarness({ ...options, expectedIds: new Array(1) }), TypeError)
  assert.throws(() => createSavedMenuComparisonHarness({ ...options, expectedDiscovery: [{ id: 'other', absent: false }] }), TypeError)
  assert.equal(state.createdMenus, 0)
})

test('measured work requires successful parity and a fixed comparator order', async () => {
  const first = fixture(), h = createSavedMenuComparisonHarness(first.options)
  try {
    const error = await rejected(() => h.runCase({ round: 0, comparator: names[0] }))
    assert.strictEqual(await rejected(() => h.runParity()), error)
    assert.equal(h.snapshot().failed, true); assert.equal(h.snapshot().startedCases, 0)
  } finally { h.dispose() }
  const second = fixture(), other = createSavedMenuComparisonHarness(second.options)
  try {
    await other.runParity()
    await rejected(() => other.runCase({ round: 0, comparator: names[1] }))
    assert.equal(second.state.measured, 0); assert.equal(second.state.createdMenus, 3)
  } finally { other.dispose() }
})

test('currency guards must finish synchronously and ordinary rejected promises are observed', async () => {
  const fulfilled = fixture({ ensureCurrent: () => Promise.resolve(undefined) }), h = createSavedMenuComparisonHarness(fulfilled.options)
  try {
    assert.ok(await rejected(() => h.runParity()) instanceof TypeError)
    assert.equal(h.snapshot().failed, true); assert.equal(fulfilled.state.controllers, 0)
  } finally { h.dispose() }
  const reason = 0, pending = Promise.reject(reason)
  pending.catch(() => undefined) // Keep the RED selector clean even before the guard observer exists.
  const failed = fixture({ ensureCurrent: () => pending }), other = createSavedMenuComparisonHarness(failed.options)
  try {
    assert.ok(await rejected(() => other.runParity()) instanceof TypeError)
    await Promise.resolve()
    assert.deepEqual(other.portRejection(), { observed: true, reason })
  } finally { other.dispose() }
})

test('a zero-valued sampling failure fences later cases and closes the owned menu container', async () => {
  const { options, state } = fixture({ sample(event) { if (event.stage === 'before-kernel') throw 0 } })
  const h = createSavedMenuComparisonHarness(options)
  try {
    assert.strictEqual(await rejected(() => h.runParity()), 0)
    assert.strictEqual(await rejected(() => h.runCase({ round: 0, comparator: names[0] })), 0)
    assert.equal(state.createdMenus, 1); assert.equal(state.closedMenus, 1); assert.equal(state.controllers, 0)
    assert.equal(h.snapshot().results[0].completed, false)
  } finally { h.dispose() }
})

test('observer failure after publication still closes every simulated controller', async () => {
  const { options, state, control } = fixture(), h = createSavedMenuComparisonHarness(options)
  try {
    await h.runParity(); control.measureFailure = 0
    assert.strictEqual(await rejected(() => h.runCase({ round: 0, comparator: names[0] })), 0)
    assert.equal(state.controllers, 4); assert.equal(state.closedControllers, 4)
    assert.equal(state.createdMenus, 4); assert.equal(state.closedMenus, 4)
    assert.equal(h.snapshot().timedCases, 0); assert.equal(h.snapshot().results.length, 4)
    assert.equal(h.snapshot().results[3].completed, false)
  } finally { h.dispose() }
})

test('controller cleanup errors retain the original failure and never permit another case', async () => {
  const { options, control } = fixture(), h = createSavedMenuComparisonHarness(options)
  try {
    await h.runParity(); control.measureFailure = 0; control.closeFailure = new Error('Injected cleanup failure')
    const error = await rejected(() => h.runCase({ round: 0, comparator: names[0] }))
    assert.ok(error instanceof AggregateError); assert.strictEqual(error.cause, 0)
    assert.deepEqual(error.errors, [0, control.closeFailure])
    assert.strictEqual(await rejected(() => h.runCase({ round: 0, comparator: names[0] })), 0)
  } finally { h.dispose() }
})

test('disposal preserves a method changed outside the harness and otherwise restores exact descriptors', () => {
  const { options, originalCatalog } = fixture(), h = createSavedMenuComparisonHarness(options)
  const owned = Object.getOwnPropertyDescriptor(originalCatalog, 'savedMenuSnapshot'), iterate = originalCatalog.iterateSavedMenuSnapshots
  const foreign = () => undefined
  originalCatalog.savedMenuSnapshot = foreign
  assert.throws(() => h.dispose())
  assert.strictEqual(originalCatalog.savedMenuSnapshot, foreign)
  assert.strictEqual(originalCatalog.iterateSavedMenuSnapshots, iterate, 'A failed ownership check restores no other method')
  assert.equal(h.snapshot().disposed, false)
  Object.defineProperty(originalCatalog, 'savedMenuSnapshot', owned) // Both mutations belong to this inert test fixture.
  h.dispose(); h.dispose()
  assert.equal(Object.getOwnPropertyDescriptor(originalCatalog, 'savedMenuSnapshot'), undefined)
  assert.equal(Object.getOwnPropertyDescriptor(originalCatalog, 'iterateSavedMenuSnapshots'), undefined)
  assert.equal(h.snapshot().disposed, true)
})

test('an active case cannot be disposed and a completed matrix cannot grow', async () => {
  const { options, state } = fixture(), h = createSavedMenuComparisonHarness(options)
  try {
    const parity = h.runParity()
    assert.throws(() => h.dispose())
    await parity
    for (let round = 0; round < 3; round++) for (let order = 0; order < 3; order++) await h.runCase({ round, comparator: names[(round + order) % 3] })
    assert.equal(h.snapshot().timedCases, 9); assert.equal(h.snapshot().results.length, 12)
    await rejected(() => h.runCase({ round: 3, comparator: names[0] }))
    assert.equal(state.controllers, 12); assert.equal(state.closedControllers, 12); assert.equal(state.createdMenus, 12)
  } finally { h.dispose() }
})
