import assert from 'node:assert/strict'
import test from 'node:test'
import { createGuardedSavedMenuComparison } from './saved-menu-comparison-guarded-harness.mjs'
import { createSavedMenuComparisonSampler } from './saved-menu-comparison-sampling.mjs'

const names = ['current-node', 'batched-node', 'batched-native-four']
const stages = ['before-group', 'before-kernel', 'after-kernel', 'after-group']
const healthy = () => ({ availableMemory: 4 * 1024 ** 3, constrainedMemory: 0, freeMemory: 512 * 1024 ** 2,
  totalMemory: 8 * 1024 ** 3, rss: 1024, heapTotal: 1024, heapUsed: 512, external: 0, arrayBuffers: 0, diskFreeBytes: 12 * 1024 ** 3 })

function rig(overrides = {}) {
  let controls, factories = 0, cleanups = 0
  const caseCalls = []
  const fixture = {
    async setup() { return await overrides.setup?.(controls) },
    async runParity() { return await overrides.runParity?.(controls) },
    async runCase(event) { caseCalls.push(event); return overrides.runCase ? await overrides.runCase(controls, event) : event },
    async dispose() { cleanups++; return await overrides.dispose?.() },
  }
  const wrapper = createGuardedSavedMenuComparison({
    createHarness(ports) { factories++; controls = ports; return fixture },
    readResources: overrides.readResources ?? healthy,
    now: overrides.now ?? (() => 0),
    ensureCurrent: overrides.ensureCurrent ?? (() => undefined),
  })
  return { wrapper, controls: () => controls, factories: () => factories, cleanups: () => cleanups, caseCalls }
}

test('resource sampling occurs at setup call128 and after inventory while every call checks currency', async () => {
  let readings = 0, owners = 0
  const r = rig({
    readResources() { readings++; return healthy() },
    ensureCurrent() { owners++ },
    async setup(ports) {
      assert.equal(readings, 2)
      const initialOwners = owners
      for (let i = 0; i < 127; i++) ports.ensureCurrent()
      assert.equal(readings, 2); assert.equal(owners, initialOwners + 127)
      ports.ensureCurrent()
      assert.equal(readings, 3); assert.equal(owners, initialOwners + 128)
    },
  })
  await r.wrapper.setup()
  assert.equal(readings, 4)
  assert.equal(r.wrapper.snapshot().setupCurrentnessCalls, 128)
  assert.equal(r.wrapper.snapshot().resources.at(-1).stage, 'after-inventory')
  await r.wrapper.dispose()
})

test('actual sampler emits identical guard observations for all comparators through the fixed rotation', async () => {
  let clock = 0
  const ids = Array.from({ length: 64 }, (_, i) => 'id-' + i)
  function sample(ports, comparator) {
    const sampler = createSavedMenuComparisonSampler({ comparator, ids, sample: ports.sample, now: ports.now })
    if (comparator === 'current-node') for (const id of ids) sampler.currentSnapshot(id, value => value)
    else for (let from = 0; from < ids.length; from += 8) sampler.batchSnapshots(ids.slice(from, from + 8), values => {
      const hashes = sampler.hashBatch(values.map(() => []), jobs => jobs.map(() => 'synthetic-digest'))
      assert.equal(hashes.length, values.length)
      return values
    })
    sampler.assertComplete()
    return sampler.snapshot()
  }
  const r = rig({ now: () => clock++, runParity: ports => names.map(name => sample(ports, name)),
    runCase(ports, event) { sample(ports, event.comparator); return event } })
  await r.wrapper.setup(); await r.wrapper.runParity()
  for (let round = 0; round < 3; round++) for (let order = 0; order < 3; order++) {
    const event = { round, comparator: names[(round + order) % 3] }
    assert.deepEqual(await r.wrapper.runCase(event), event)
  }
  const snapshot = r.wrapper.snapshot()
  assert.equal(snapshot.completedCases, 9); assert.equal(snapshot.parityComplete, true); assert.equal(snapshot.failed, false)
  assert.equal(snapshot.resources.length, 407)
  assert.ok(snapshot.caseBoundaries.every(row => row.workReturned && row.passedBoundary))
  for (const comparator of names) for (let group = 0; group < 8; group++) for (const stage of stages) {
    const matching = snapshot.resources.filter(row => row.stage === comparator + '-g' + group + '-' + stage)
    assert.equal(matching.length, 4); assert.ok(matching.every(row => row.passed))
  }
  await r.wrapper.dispose()
})

test('setup deadline refusal retains its error and cleanup remains available', async () => {
  let clock = 0, parityCalls = 0, failure
  const r = rig({ now: () => clock, setup: () => { clock = 45 * 60_000 }, runParity: () => parityCalls++ })
  await assert.rejects(r.wrapper.setup(), error => { failure = error; return error.code === 'SNAPSHOT_DEADLINE_EXCEEDED' })
  await assert.rejects(r.wrapper.runParity(), error => error === failure)
  await r.wrapper.dispose()
  assert.equal(parityCalls, 0); assert.equal(r.cleanups(), 1)
})

test('overall deadline at the next case prevents work and does not guard cleanup', async () => {
  let clock = 0, failure
  const r = rig({ now: () => clock })
  await r.wrapper.setup(); await r.wrapper.runParity(); clock = 60 * 60_000
  await assert.rejects(r.wrapper.runCase({ round: 0, comparator: names[0] }), error => {
    failure = error; return error.code === 'SNAPSHOT_DEADLINE_EXCEEDED'
  })
  assert.equal(r.caseCalls.length, 0)
  await r.wrapper.dispose()
  assert.equal(r.cleanups(), 1); assert.strictEqual(r.wrapper.snapshot().firstFailure, failure)
})

test('ordinary rejecting Promise returns from synchronous guard ports are observed and refused', async () => {
  for (const key of ['readResources', 'now', 'ensureCurrent']) {
    const reason = Error(key)
    const r = rig({ [key]: () => Promise.reject(reason) })
    await assert.rejects(r.wrapper.setup())
    assert.equal(r.factories(), 0)
    await r.wrapper.dispose()
  }
})

test('guard thenables are rejected without touching their then accessors', async () => {
  let getters = 0
  const value = Object.defineProperty({}, 'then', { get() { getters++; throw Error('Must not read then') } })
  for (const key of ['readResources', 'now', 'ensureCurrent']) {
    const r = rig({ [key]: () => value })
    await assert.rejects(r.wrapper.setup())
    await r.wrapper.dispose()
  }
  assert.equal(getters, 0)
})

test('resource callback reentry poisons the outer call even when its error is swallowed', async () => {
  let controls, reenter = false, original
  const r = rig({ readResources() {
    if (reenter) { try { controls.ensureCurrent() } catch (error) { original = error } }
    return healthy()
  }, runParity(ports) {
    controls = ports; reenter = true
    ports.sample({ comparator: names[0], group: 0, stage: stages[0] })
  } })
  await r.wrapper.setup()
  await assert.rejects(r.wrapper.runParity(), error => error === original && /reenter/u.test(error.message))
  assert.strictEqual(r.wrapper.snapshot().firstFailure, original)
  await r.wrapper.dispose(); assert.equal(r.cleanups(), 1)
})

test('sample getters, proxies and invalid fields are rejected without callbacks or traps', async () => {
  let touched = 0
  const invalid = [
    Object.defineProperty({ comparator: names[0], stage: stages[0] }, 'group', { get() { touched++; return 0 } }),
    new Proxy({}, { ownKeys() { touched++; throw Error('trap') }, getPrototypeOf() { touched++; throw Error('trap') } }),
    { comparator: names[0], group: 8, stage: stages[0] },
    { comparator: names[0], group: 0, stage: 'unknown' },
    { comparator: names[0], group: 0, stage: stages[0], extra: true },
  ]
  for (const event of invalid) {
    const r = rig({ runParity: ports => ports.sample(event) })
    await r.wrapper.setup(); await assert.rejects(r.wrapper.runParity()); await r.wrapper.dispose()
  }
  assert.equal(touched, 0)
})

test('incorrect rotation and case comparator sampling fail before the next fixture work', async () => {
  const wrong = rig()
  await wrong.wrapper.setup(); await wrong.wrapper.runParity()
  await assert.rejects(wrong.wrapper.runCase({ round: 0, comparator: names[1] }))
  assert.equal(wrong.caseCalls.length, 0); await wrong.wrapper.dispose()
  const r = rig({ runCase: ports => ports.sample({ comparator: names[1], group: 0, stage: stages[0] }) })
  await r.wrapper.setup(); await r.wrapper.runParity()
  await assert.rejects(r.wrapper.runCase({ round: 0, comparator: names[0] }))
  assert.equal(r.wrapper.snapshot().completedCases, 0); await r.wrapper.dispose()
})

test('post-case resource failure retains returned-work metadata and leaves the case incomplete', async () => {
  let low = false, original
  const r = rig({ readResources() { const value = healthy(); if (low) value.freeMemory--; return value },
    runCase() { low = true; return { result: 'already-returned' } } })
  await r.wrapper.setup(); await r.wrapper.runParity()
  await assert.rejects(r.wrapper.runCase({ round: 0, comparator: names[0] }), error => {
    original = error; return error.code === 'SNAPSHOT_RESOURCE_REFUSED'
  })
  const snapshot = r.wrapper.snapshot()
  assert.equal(snapshot.completedCases, 0); assert.equal(snapshot.resources.at(-1).stage, 'after-case')
  assert.equal(snapshot.resources.at(-1).passed, false)
  assert.deepEqual(snapshot.caseBoundaries, [{ round: 0, comparator: names[0], workReturned: true, passedBoundary: false }])
  await r.wrapper.dispose(); await assert.rejects(r.wrapper.runParity(), error => error === original)
})

test('owner failure precedes fixture creation and retains its original identity', async () => {
  const reason = Error('Owner changed'), r = rig({ ensureCurrent() { throw reason } })
  await assert.rejects(r.wrapper.setup(), error => error === reason)
  assert.equal(r.factories(), 0); assert.equal(r.wrapper.snapshot().resources.length, 0)
  await r.wrapper.dispose(); assert.strictEqual(r.wrapper.snapshot().firstFailure, reason)
})

test('cleanup failure stays separate, repeats without rerunning cleanup, and cannot replace work failure', async () => {
  const original = Error('work'), cleanup = Error('cleanup')
  const r = rig({ runParity() { throw original }, dispose() { throw cleanup } })
  await r.wrapper.setup(); await assert.rejects(r.wrapper.runParity(), error => error === original)
  await assert.rejects(r.wrapper.dispose(), error => error === cleanup)
  await assert.rejects(r.wrapper.dispose(), error => error === cleanup)
  assert.equal(r.cleanups(), 1)
  assert.strictEqual(r.wrapper.snapshot().firstFailure, original); assert.strictEqual(r.wrapper.snapshot().cleanupFailure, cleanup)
  await assert.rejects(r.wrapper.runCase({ round: 0, comparator: names[0] }), error => error === original)
})

test('pending work rejects concurrent disposal and still cleans after that work settles', async () => {
  let release
  const r = rig({ setup: () => new Promise(resolve => { release = resolve }) })
  const pending = r.wrapper.setup()
  await assert.rejects(r.wrapper.dispose(), /active/u)
  assert.equal(r.cleanups(), 0)
  release(); await pending; await r.wrapper.dispose(); await r.wrapper.dispose()
  assert.equal(r.cleanups(), 1); assert.equal(r.wrapper.snapshot().disposed, true); assert.equal(r.wrapper.snapshot().failed, false)
})
