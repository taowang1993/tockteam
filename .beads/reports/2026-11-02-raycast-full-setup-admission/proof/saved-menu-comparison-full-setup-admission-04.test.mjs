import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import promises from 'node:fs/promises'
import crypto from 'node:crypto'
import { syncBuiltinESMExports } from 'node:module'
import { types } from 'node:util'

const NativePromise = Promise, promisePrototype = Promise.prototype, promiseThen = Promise.prototype.then
const nativeSpecies = Object.getOwnPropertyDescriptor(NativePromise, Symbol.species)?.get
const apply = Reflect.apply

// Match the canonical snapshot observer: descriptors are inspected without reading then/constructor getters.
function observeNative(value, fulfilled, rejected) {
  assert.equal(types.isPromise(value), true, 'An ordinary native Promise is required')
  assert.strictEqual(Object.getPrototypeOf(value), promisePrototype)
  const constructor = Object.getOwnPropertyDescriptor(value, 'constructor') ?? Object.getOwnPropertyDescriptor(promisePrototype, 'constructor')
  const species = Object.getOwnPropertyDescriptor(NativePromise, Symbol.species)
  assert.ok(constructor && Object.hasOwn(constructor, 'value') && constructor.value === NativePromise)
  assert.ok(species && species.get === nativeSpecies && species.set === undefined && !Object.hasOwn(species, 'value'))
  return apply(promiseThen, value, [fulfilled, rejected])
}

const syncNames = [
  'mkdirSync', 'lstatSync', 'realpathSync', 'openSync', 'readFileSync', 'readdirSync',
  'writeFileSync', 'rmSync', 'unlinkSync', 'rmdirSync', 'chmodSync', 'fchmodSync',
  'fstatSync', 'readSync', 'closeSync', 'fsyncSync', 'renameSync', 'statSync', 'existsSync',
]
const promiseNames = ['mkdir', 'open', 'rename', 'chmod', 'rm']
const descriptors = [
  ...syncNames.map(name => [fs, name]),
  ...promiseNames.map(name => [promises, name]),
  [crypto, 'randomUUID'],
].map(([object, name]) => ({ object, name, descriptor: Object.getOwnPropertyDescriptor(object, name) }))

const installForbiddenCallGuards = state => {
  for (const { object, name, descriptor } of descriptors) {
    assert.equal(typeof descriptor?.value, 'function', `Expected ${name} to be a data function`)
    const target = descriptor.value
    const guarded = new Proxy(target, {
      apply(saved, receiver, args) {
        if (state.armed) {
          state.forbiddenCalls++
          throw new Error(`Forbidden setup-time native call: ${name}`)
        }
        return Reflect.apply(saved, receiver, args)
      },
    })
    Object.defineProperty(object, name, { ...descriptor, value: guarded })
  }
  syncBuiltinESMExports()
}

const restoreForbiddenCallGuards = () => {
  for (const { object, name, descriptor } of descriptors) Object.defineProperty(object, name, descriptor)
  syncBuiltinESMExports()
  for (const { object, name, descriptor } of descriptors) {
    assert.deepEqual(Object.getOwnPropertyDescriptor(object, name), descriptor, `${name} descriptor was not restored exactly`)
  }
}

test('full setup admission rejects falsy and truthy currentness denials before any native work', async () => {
  const state = { armed: false, forbiddenCalls: 0 }
  const pending = []
  const track = value => {
    if (types.isPromise(value)) pending.push(observeNative(value, () => undefined, () => undefined))
    return value
  }
  try {
    installForbiddenCallGuards(state)
    // Import once while the guards are installed but unarmed, so captured core bindings remain guarded.
    const { createFullSavedMenuHarness } = await import('./saved-menu-comparison-full-harness.mjs')
    state.armed = true

    for (const reason of [new Error('Controlled setup denial'), undefined, null, false, 0, '']) {
      let sampleCalls = 0, nowCalls = 0, digestCalls = 0, measureCalls = 0
      let ensureCalls = 0
      const comparisonControls = {
        sample() { sampleCalls++; throw new Error('Unexpected sample callback') },
        now() { nowCalls++; throw new Error('Unexpected clock callback') },
        ensureCurrent(...args) {
          ensureCalls++
          assert.strictEqual(this, comparisonControls)
          assert.deepEqual(args, [])
          throw reason
        },
      }
      const harness = createFullSavedMenuHarness({
        comparisonControls,
        digestJobs() { digestCalls++; throw new Error('Unexpected digest callback') },
        measure() { measureCalls++; throw new Error('Unexpected measure callback') },
      })

      assert.equal(harness.researchArtifact, true)
      assert.equal(Object.hasOwn(harness, 'sourcePreparationOnly'), false)
      assert.equal(Object.isFrozen(harness), true)
      const initial = harness.snapshot()
      assert.equal(initial.phase, 'new')
      assert.equal(initial.setupStarted, false)
      assert.equal(initial.workActive, false)
      assert.equal(initial.root, null)
      assert.equal(initial.fixtureCreated, false)
      assert.equal(initial.fullBuilderImportAttempted, false)
      assert.equal(initial.fullBuilderImported, false)

      const setupPromise = track(harness.setup())
      const setupState = harness.snapshot()
      assert.equal(setupState.phase, 'preparing')
      assert.equal(setupState.workActive, true)
      assert.equal(setupState.setupStarted, true)
      assert.equal(ensureCalls, 0)
      assert.equal(sampleCalls + nowCalls + digestCalls + measureCalls, 0)

      assert.throws(() => track(harness.dispose()))
      assert.equal(harness.snapshot().disposeAttempted, false)
      assert.throws(() => track(harness.setup()))
      assert.throws(() => track(harness.runParity()))
      assert.throws(() => track(harness.runCase({ round: 0, comparator: 'current-node' })))
      assert.equal(ensureCalls, 0)

      let settled = false
      let rejection
      const observedSetup = observeNative(
        setupPromise,
        () => { throw new Error('Setup unexpectedly fulfilled') },
        value => { settled = true; rejection = value },
      )
      await observedSetup
      assert.equal(settled, true)
      assert.strictEqual(rejection, reason)

      const failed = harness.snapshot()
      assert.equal(failed.phase, 'failed')
      assert.equal(failed.failed, true)
      assert.equal(failed.workActive, false)
      assert.equal(failed.setupStarted, true)
      assert.equal(failed.disposeAttempted, false)
      assert.equal(failed.root, null)
      assert.equal(failed.attempted, false)
      assert.equal(failed.fixtureCreated, false)
      assert.equal(failed.ready, false)
      assert.equal(failed.sealed, false)
      assert.equal(failed.fullBuilderImportAttempted, false)
      assert.equal(failed.fullBuilderImported, false)
      assert.equal(failed.completePriorReceipt, false)
      assert.equal(failed.receiptSource, null)
      assert.equal(failed.witness, null)
      assert.equal(failed.comparison, null)
      assert.equal(failed.openMenus, 0)
      assert.equal(failed.removed, false)
      assert.equal(failed.restored, false)
      assert.equal(ensureCalls, 1)
      assert.equal(sampleCalls, 0)
      assert.equal(nowCalls, 0)
      assert.equal(digestCalls, 0)
      assert.equal(measureCalls, 0)
      assert.equal(state.forbiddenCalls, 0)

      assert.throws(() => track(harness.setup()))
      assert.throws(() => track(harness.runParity()))
      assert.throws(() => track(harness.runCase({ round: 0, comparator: 'current-node' })))
      assert.equal(ensureCalls, 1)

      const disposal = track(harness.dispose())
      assert.throws(() => track(harness.dispose()), /already in progress/u)
      const result = await disposal
      assert.deepEqual(result, { root: null, fixtureCreated: false, removed: false, bytes: 0 })
      assert.equal(Object.isFrozen(result), true)
      assert.strictEqual(await track(harness.dispose()), result)
      assert.strictEqual(track(harness.dispose()), disposal)
      const disposed = harness.snapshot()
      assert.equal(disposed.phase, 'disposed')
      assert.equal(disposed.failed, true)
      assert.equal(disposed.disposeAttempted, true)
      assert.equal(disposed.root, null)
      assert.equal(disposed.attempted, false)
      assert.equal(disposed.fixtureCreated, false)
      assert.equal(disposed.ready, false)
      assert.equal(disposed.sealed, false)
      assert.equal(disposed.fullBuilderImportAttempted, false)
      assert.equal(disposed.fullBuilderImported, false)
      assert.equal(disposed.completePriorReceipt, false)
      assert.equal(disposed.receiptSource, null)
      assert.equal(disposed.witness, null)
      assert.equal(disposed.comparison, null)
      assert.equal(disposed.openMenus, 0)
      assert.equal(disposed.removed, false)
      assert.equal(disposed.restored, false)
      assert.equal(ensureCalls, 1)
      assert.equal(sampleCalls + nowCalls + digestCalls + measureCalls, 0)
      assert.equal(state.forbiddenCalls, 0)

      assert.throws(() => track(harness.setup()))
      assert.throws(() => track(harness.runParity()))
      assert.throws(() => track(harness.runCase({ round: 0, comparator: 'current-node' })))
      assert.throws(() => track(harness.contract()))
      assert.equal(ensureCalls, 1)
      assert.equal(state.forbiddenCalls, 0)
    }
  } finally {
    try {
      // Observe every returned native Promise immediately and retain the guards until all owned work settles.
      await Promise.all(pending)
    } finally {
      state.armed = false
      restoreForbiddenCallGuards()
    }
  }
})
