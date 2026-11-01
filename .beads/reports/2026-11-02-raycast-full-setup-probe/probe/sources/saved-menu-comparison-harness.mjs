import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { createSavedMenuComparisonSampler } from './saved-menu-comparison-sampling.mjs'
import { createSavedMenuNativeHashBackend } from './saved-menu-comparison-native.mjs'
import { createSnapshotPromiseObserver } from './saved-menu-snapshot-port-promises.mjs'

const comparators = ['current-node', 'batched-node', 'batched-native-four']
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const sync = call => typeof call === 'function' && !types.isAsyncFunction(call)
function dense(values, maximum) {
  if (types.isProxy(values) || !Array.isArray(values) || values.length < 1 || values.length > maximum) throw new TypeError('Bounded dense arrays are required')
  return Array.from({ length: values.length }, (_, index) => {
    const slot = Object.getOwnPropertyDescriptor(values, String(index))
    if (!slot || !Object.hasOwn(slot, 'value')) throw new TypeError('Own array data is required')
    return slot.value
  })
}
function idsOf(value, maximum) {
  const ids = dense(value, maximum)
  if (ids.some(id => typeof id !== 'string' || !id || id.length > 256) || new Set(ids).size !== ids.length) throw new TypeError('Unique bounded string IDs are required')
  return ids
}
const time = value => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new TypeError('Finite nonnegative observations are required')
  return value
}
const nodeHash = jobs => jobs.map(spans => {
  const hash = createHash('sha256')
  for (const span of spans) hash.update(span)
  return hash.digest('hex')
})

/** Trusted first-party ports only; this module never loads an addon or reads host resources/clocks. */
export function createSavedMenuComparisonHarness({ originalCatalog, createDerivedCatalog, createOriginalMenus, createDerivedMenus,
  expectedIds, expectedDiscovery, sample, now, measure, ensureCurrent, digestJobs }) {
  const ids = Object.freeze(idsOf(expectedIds, 64))
  const discovery = Object.freeze(dense(expectedDiscovery, 65).map(item => {
    if (!item || types.isProxy(item)) throw new TypeError('Own discovery data is required')
    const id = Object.getOwnPropertyDescriptor(item, 'id'), absent = Object.getOwnPropertyDescriptor(item, 'absent')
    if (!id || !absent || !Object.hasOwn(id, 'value') || !Object.hasOwn(absent, 'value') ||
        typeof id.value !== 'string' || !id.value || id.value.length > 256 || typeof absent.value !== 'boolean') throw new TypeError('Invalid discovery data')
    return Object.freeze({ id: id.value, absent: absent.value })
  }))
  if (new Set(discovery.map(item => item.id)).size !== discovery.length || ids.some(id => !discovery.some(item => item.id === id && !item.absent))) throw new TypeError('Discovery must include every final installation')
  if (![createDerivedCatalog, createOriginalMenus, createDerivedMenus, sample, now, ensureCurrent].every(sync) || typeof measure !== 'function') throw new TypeError('Explicit first-party comparison ports are required')
  const native = createSavedMenuNativeHashBackend({ digestJobs })
  const guards = createSnapshotPromiseObserver()
  let active, failed = false, firstFailure, disposed = false, parityStarted = false, parityComplete = false
  let startedCases = 0, timedCases = 0, baseline
  const results = [], patches = [], generations = new Set()
  const remember = error => { if (!failed) { failed = true; firstFailure = error }; return firstFailure }
  const usable = () => { if (disposed) throw new Error('Comparison harness is disposed'); if (failed) throw firstFailure }
  const runFor = comparator => {
    usable()
    if (!active || active.comparator !== comparator || active.settled) throw new Error('Comparison port has no active owner')
    return active
  }
  const fence = run => { assert.ok(run.finalMicrotaskQueued && !run.finalMicrotaskRan, 'Final authentication and publication cannot yield') }
  const checkCurrent = () => {
    const result = ensureCurrent()
    if (guards.observe(result) !== 'not-a-promise' || result !== undefined) throw new TypeError('Currency guards must finish synchronously and return undefined')
    if (failed) throw firstFailure
  }
  const current = () => { checkCurrent(); return true }
  const finalSignature = (run, id, value) => {
    fence(run)
    assert.equal(id, ids[run.finalSignatures.length])
    assert.ok(value?.enabled && !value.error && value.icon && Array.isArray(value.records))
    assert.equal(value.records.filter(record => record.button).length, 1, 'The comparison fixture has one saved button per installation')
    const text = JSON.stringify({ id, extensionId: value.candidate.extensionId, digest: value.candidate.digest,
      ownerOrAuthorName: value.ownerOrAuthorName, enabled: value.enabled, records: value.records, iconSha256: sha(value.icon) })
    assert.ok(Buffer.byteLength(text) <= 524288)
    run.finalSignatures.push(sha(text))
    return value
  }
  const hashBatch = comparator => jobs => {
    const run = runFor(comparator)
    assert.ok(run.discoveryFinished && !run.discovering && !run.pendingRelease)
    run.pendingRelease = { jobs, spans: [...jobs] }
    return run.sampler.hashBatch(jobs, comparator === 'batched-node' ? nodeHash : native.hashBatch)
  }
  const catalogs = {
    'current-node': originalCatalog,
    'batched-node': createDerivedCatalog({ hashBatch: hashBatch('batched-node') }),
    'batched-native-four': createDerivedCatalog({ hashBatch: hashBatch('batched-native-four') }),
  }
  assert.equal(new Set(Object.values(catalogs)).size, 3, 'Each comparator owns a distinct catalog')
  for (const [comparator, catalog] of Object.entries(catalogs)) {
    if (!catalog || types.isProxy(catalog) || !Object.isExtensible(catalog)) throw new TypeError('Owned extensible catalogs are required')
    for (const name of ['savedMenuSnapshot', 'iterateSavedMenuSnapshots', ...(comparator === 'current-node' ? [] : ['savedMenuSnapshots'])]) {
      if (!sync(catalog[name]) || Object.getOwnPropertyDescriptor(catalog, name)?.configurable === false) throw new TypeError('Catalog methods must be replaceable owned functions')
    }
  }
  const patch = (catalog, name, replacement) => {
    const descriptor = Object.getOwnPropertyDescriptor(catalog, name)
    Object.defineProperty(catalog, name, { value: replacement, configurable: true, writable: true, enumerable: true })
    patches.push({ catalog, name, descriptor, replacement })
  }
  for (const [comparator, catalog] of Object.entries(catalogs)) {
    const read = catalog.savedMenuSnapshot.bind(catalog), iterate = catalog.iterateSavedMenuSnapshots.bind(catalog)
    patch(catalog, 'iterateSavedMenuSnapshots', function* () {
      const run = runFor(comparator)
      assert.ok(!run.discovering && !run.discoveryFinished)
      run.discovering = true
      try {
        yield* iterate()
        assert.equal(run.discoveryReads.length, discovery.length)
        assert.strictEqual(active, run)
        run.discoveryFinished = true
      } finally { run.discovering = false }
    })
    patch(catalog, 'savedMenuSnapshot', id => {
      const run = runFor(comparator)
      if (!run.discoveryFinished) {
        assert.equal(run.discovering, true)
        const expected = discovery[run.discoveryReads.length]
        assert.ok(expected); assert.equal(id, expected.id)
        const value = read(id)
        assert.equal(value === undefined, expected.absent)
        run.discoveryReads.push(Object.freeze({ id, absent: value === undefined }))
        return value
      }
      assert.equal(run.discovering, false); assert.equal(comparator, 'current-node')
      return run.sampler.currentSnapshot(id, requested => finalSignature(run, requested, read(requested)))
    })
    if (comparator === 'current-node') continue
    const batch = catalog.savedMenuSnapshots.bind(catalog)
    patch(catalog, 'savedMenuSnapshots', batchIds => {
      const run = runFor(comparator)
      assert.ok(run.discoveryFinished && !run.discovering)
      return run.sampler.batchSnapshots(batchIds, values => {
        try {
          const outcomes = batch(values)
          assert.equal(outcomes.length, values.length)
          outcomes.forEach((outcome, index) => { assert.equal(outcome.ok, true); finalSignature(run, values[index], outcome.snapshot) })
          return outcomes
        } finally {
          const pending = run.pendingRelease
          run.pendingRelease = undefined
          if (pending) {
            assert.equal(pending.jobs.length, 0, 'The emitter releases every submitted jobs array')
            assert.ok(pending.spans.every(spans => spans.length === 0), 'The emitter releases every submitted span array')
            run.releasedGroups++
          }
        }
      })
    })
  }

  async function perform(comparator, round, measured) {
    usable()
    if (active || startedCases >= 12) throw remember(new Error('Comparison case count or ownership is invalid'))
    startedCases++
    const run = { comparator, discoveryReads: [], discovering: false, discoveryFinished: false, finalSignatures: [],
      finalMicrotaskQueued: false, finalMicrotaskRan: false, settled: false, ports: [], errors: [], runtimeCalls: 0, releasedGroups: 0 }
    run.sampler = createSavedMenuComparisonSampler({ comparator, ids,
      sample(event) {
        if (!run.finalMicrotaskQueued) {
          assert.equal(event.stage, 'before-group'); assert.equal(event.group, 0)
          run.finalMicrotaskQueued = true
          queueMicrotask(() => { run.finalMicrotaskRan = true })
        }
        fence(run)
        return sample(event)
      },
      now() { fence(run); return now() },
    })
    active = run
    const nativeStart = native.snapshot().calls.length
    const errors = []
    let menus, observation, value
    try {
      checkCurrent()
      const createMenus = comparator === 'current-node' ? createOriginalMenus : createDerivedMenus
      const runtime = kind => () => { run.runtimeCalls++; throw new Error('Comparison must not invoke ' + kind) }
      menus = createMenus({ catalog: catalogs[comparator], icon: bytes => bytes,
        createNative() {
          fence(run)
          const port = { closes: 0, payload: undefined }; run.ports.push(port)
          assert.ok(run.ports.length <= ids.length)
          return { update(text) {
            if (!run.settled) fence(run)
            assert.ok(typeof text === 'string' && Buffer.byteLength(text) <= 524288)
            const { generation, ...payload } = JSON.parse(text)
            assert.match(generation, /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/u)
            if (port.generation === undefined) { assert.equal(generations.has(generation), false); generations.add(generation); port.generation = generation }
            else assert.equal(generation, port.generation)
            port.payload = sha(JSON.stringify(payload))
          }, close() { port.closes++; assert.equal(port.closes, 1) } }
        },
        open: runtime('open'), send: runtime('send'), onTracking: runtime('tracking'), onError: error => { run.errors.push(error) },
      })
      if (measured) { observation = await measure(() => menus.restore(current)); value = observation.value }
      else value = await menus.restore(current)
      assert.equal(value, true); assert.equal(run.finalMicrotaskQueued, true); assert.equal(run.finalMicrotaskRan, true)
      run.sampler.assertComplete()
      assert.equal(run.discoveryFinished, true); assert.deepEqual(run.discoveryReads, discovery)
      assert.equal(run.errors.length, 0); assert.equal(run.runtimeCalls, 0); assert.equal(run.ports.length, ids.length)
      assert.equal(run.finalSignatures.length, ids.length)
      assert.equal(run.releasedGroups, comparator === 'current-node' ? 0 : Math.ceil(ids.length / 8))
      assert.equal(native.snapshot().calls.length - nativeStart, comparator === 'batched-native-four' ? Math.ceil(ids.length / 8) : 0)
    } catch (error) { remember(error); errors.push(error) }
    finally {
      run.settled = true
      try { if (menus) menus.close() } catch (error) { remember(error); errors.push(error) }
      active = undefined
    }
    try {
      assert.ok(run.ports.every(port => port.closes === 1 && typeof port.payload === 'string'))
      if (failed && errors.length === 0) throw firstFailure
    } catch (error) { remember(error); errors.push(error) }
    if (errors.length) {
      results.push(Object.freeze({ comparator, row: null, completed: false, restoredButtons: run.ports.length,
        closedControllers: run.ports.filter(port => port.closes === 1).length, runtimeCalls: run.runtimeCalls,
        sampling: run.sampler.snapshot(), nativeStats: comparator === 'batched-native-four' ? native.snapshot() : null }))
      if (errors.length === 1) throw errors[0]
      throw new AggregateError(errors, 'Comparison and controller cleanup failed', { cause: errors[0] })
    }
    const signatures = Object.freeze(run.ports.map(port => port.payload)), finalSignatures = Object.freeze([...run.finalSignatures])
    try {
      if (baseline) { assert.deepEqual(signatures, baseline.signatures); assert.deepEqual(finalSignatures, baseline.finalSignatures) }
      else baseline = { signatures, finalSignatures }
      if (measured) { time(observation.wallMs); time(observation.maxEventLoopGapMs) }
    } catch (error) { throw remember(error) }
    const sampling = run.sampler.snapshot()
    const row = measured ? Object.freeze({ round, comparator, wallMs: observation.wallMs, maxEventLoopGapMs: observation.maxEventLoopGapMs,
      restoredButtons: run.ports.length, closedControllers: run.ports.length, runtimeCalls: run.runtimeCalls,
      nativeCallMs: Object.freeze(comparator === 'batched-native-four' ? [...sampling.kernelMs] : []) }) : null
    const result = Object.freeze({ comparator, row, completed: true, restoredButtons: run.ports.length, closedControllers: run.ports.length,
      runtimeCalls: run.runtimeCalls, signatures, finalSignatures, sampling, discoveryReads: Object.freeze([...run.discoveryReads]),
      releasedGroups: run.releasedGroups, nativeCallStart: nativeStart, nativeCallEnd: native.snapshot().calls.length,
      nativeStats: comparator === 'batched-native-four' ? native.snapshot() : null })
    results.push(result)
    return result
  }

  return Object.freeze({
    async runParity() {
      usable()
      if (parityStarted || active || timedCases) throw remember(new Error('Parity runs exactly once before measured cases'))
      parityStarted = true
      const parity = []
      for (const comparator of comparators) parity.push(await perform(comparator, undefined, false))
      parityComplete = true
      return Object.freeze(parity)
    },
    async runCase({ round, comparator }) {
      usable()
      if (!parityComplete || active || timedCases >= 9 || round !== Math.floor(timedCases / 3) ||
          comparator !== comparators[(Math.floor(timedCases / 3) + timedCases % 3) % 3]) throw remember(new Error('Measured comparison requires complete parity and the fixed rotation'))
      const result = await perform(comparator, round, true)
      timedCases++
      return result
    },
    snapshot: () => Object.freeze({ parityComplete, timedCases, startedCases, failed, disposed, results: Object.freeze([...results]) }),
    portRejection: guards.snapshot,
    dispose() {
      if (disposed) return
      if (active) throw new Error('Cannot dispose an active comparison')
      for (const { catalog, name, replacement } of patches) assert.strictEqual(Object.getOwnPropertyDescriptor(catalog, name)?.value, replacement, 'A catalog method changed outside its owner')
      for (const { catalog, name, descriptor } of [...patches].reverse()) {
        if (descriptor) Object.defineProperty(catalog, name, descriptor)
        else delete catalog[name]
      }
      disposed = true
    },
  })
}
