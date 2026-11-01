import assert from 'node:assert/strict'
import { AssertionError } from 'node:assert'
import fsDefault, * as fsNamespace from 'node:fs'
import promisesDefault, * as promiseNamespace from 'node:fs/promises'
import { syncBuiltinESMExports } from 'node:module'
import { test } from 'node:test'
import { installFixtureFsHooks } from './saved-menu-fixture-fs-hooks.mjs'

const syncNames = ['mkdirSync', 'chmodSync', 'openSync', 'fchmodSync', 'writeFileSync', 'fsyncSync', 'closeSync', 'renameSync', 'unlinkSync', 'rmdirSync', 'rmSync']
const promiseNames = ['mkdir', 'open', 'rename', 'chmod', 'rm']
const planes = [
  { object: fsDefault, exports: fsNamespace, names: syncNames },
  { object: promisesDefault, exports: promiseNamespace, names: promiseNames },
]
const baseline = () => planes.flatMap(({ object, exports, names }) => names.map(name => ({
  object, exports, name,
  descriptor: Object.getOwnPropertyDescriptor(object, name),
  exportValue: exports[name],
})))
const originalBindings = baseline()

function assertBaseline() {
  for (const row of originalBindings) {
    assert.deepEqual(Object.getOwnPropertyDescriptor(row.object, row.name), row.descriptor, `${row.name} default descriptor restored`)
    assert.strictEqual(row.exports[row.name], row.exportValue, `${row.name} live namespace restored`)
  }
  assert.strictEqual(fsDefault.promises, promisesDefault)
}

function overrides(names, calls, object) {
  const value = Object.create(null)
  for (const name of names) {
    const original = object[name]
    value[name] = function override(...args) { calls.push(name); return Reflect.apply(original, object, args) }
  }
  return value
}

function installOptions(syncCalls = [], promiseCalls = []) {
  return {
    syncOverrides: overrides(syncNames, syncCalls, fsDefault),
    promiseOverrides: overrides(promiseNames, promiseCalls, promisesDefault),
  }
}

async function withHooks(t, options, callback) {
  let hooks
  let primary
  let failed = false
  const cleanupErrors = []
  try {
    hooks = installFixtureFsHooks(options)
    await callback(hooks)
  } catch (error) {
    failed = true
    primary = error
  } finally {
    if (hooks && hooks.snapshot().installed) {
      try {
        if (hooks.restore() !== true) cleanupErrors.push(new Error('Fixture hook restore was not confirmed'))
      } catch (error) { cleanupErrors.push(error) }
    }
    try { assertBaseline() } catch (error) { cleanupErrors.push(error) }
  }
  if (failed && cleanupErrors.length) throw new AggregateError([primary, ...cleanupErrors], 'Hook boundary and cleanup failed', { cause: primary })
  if (failed) throw primary
  if (cleanupErrors.length === 1) throw cleanupErrors[0]
  if (cleanupErrors.length > 1) throw new AggregateError(cleanupErrors, 'Hook boundary cleanup failed', { cause: cleanupErrors[0] })
}

function assertInstalledDescriptor(object, name, original, replacement) {
  const current = Object.getOwnPropertyDescriptor(object, name)
  assert.ok(current && Object.hasOwn(current, 'value'))
  assert.strictEqual(current.value, replacement)
  for (const flag of ['writable', 'enumerable', 'configurable']) assert.equal(current[flag], original[flag], `${name}.${flag} is preserved`)
}

function expectThrow(call, predicate = error => error instanceof Error) {
  let thrown = false
  let returned
  try { returned = call() } catch (error) {
    thrown = true
    assert.ok(predicate(error), `Unexpected thrown value: ${String(error)}`)
  }
  if (!thrown) {
    const failure = new AssertionError({ message: 'Expected the operation to throw', operator: 'throws' })
    // A missing rejection must not leak the unexpectedly accepted batch.
    try { if (returned && typeof returned.restore === 'function') returned.restore() } catch (cleanupError) {
      throw new AggregateError([failure, cleanupError], 'Unexpected acceptance and cleanup failed', { cause: failure })
    }
    throw failure
  }
}

test('fixture filesystem hook boundaries preserve binding ownership and reject invalid batches', async t => {
  await t.test('all selected bindings install as one preserved batch and restore exactly', async () => {
    assertBaseline()
    const syncCalls = []
    const promiseCalls = []
    const options = Object.assign(Object.create(null), installOptions(syncCalls, promiseCalls))
    const before = baseline()
    await withHooks(t, options, hooks => {
      const snapshot = hooks.snapshot()
      assert.deepEqual(snapshot, { installed: true, restored: false, syncNames, promiseNames })
      assert.ok(Object.isFrozen(hooks) && Object.isFrozen(snapshot) && Object.isFrozen(snapshot.syncNames) && Object.isFrozen(snapshot.promiseNames))
      assert.strictEqual(hooks.verify(), true)
      for (const [index, row] of before.entries()) {
        const replacement = index < syncNames.length
          ? options.syncOverrides[row.name]
          : options.promiseOverrides[row.name]
        assertInstalledDescriptor(row.object, row.name, row.descriptor, replacement)
        assert.strictEqual(row.exports[row.name], replacement, `${row.name} live ESM binding is updated`)
      }
      assert.strictEqual(fsDefault.promises, promisesDefault)
      assert.deepEqual(syncCalls, [])
      assert.deepEqual(promiseCalls, [])
      assert.equal(hooks.restore(), true)
      assert.equal(hooks.restore(), true)
      assert.deepEqual(hooks.snapshot(), { installed: false, restored: true, syncNames, promiseNames })
      assert.ok(Object.isFrozen(hooks.snapshot()))
    })
  })

  await t.test('invalid input matrix leaves every selected binding untouched and invokes no traps', () => {
    assertBaseline()
    const invalid = []
    const goodSync = overrides(['mkdirSync'], [], fsDefault)
    const goodPromise = overrides(['mkdir'], [], promisesDefault)
    invalid.push(['undefined options', () => installFixtureFsHooks(undefined)])
    invalid.push(['array options', () => installFixtureFsHooks([])])
    invalid.push(['mixed valid and invalid planes', () => installFixtureFsHooks({ syncOverrides: goodSync, promiseOverrides: { mkdir: 1 } })])
    invalid.push(['missing plane', () => installFixtureFsHooks({ syncOverrides: goodSync })])
    invalid.push(['extra option', () => installFixtureFsHooks({ syncOverrides: goodSync, promiseOverrides: goodPromise, extra: true })])
    const symbolOptions = { syncOverrides: goodSync, promiseOverrides: goodPromise }
    symbolOptions[Symbol('extra')] = true
    invalid.push(['symbol option', () => installFixtureFsHooks(symbolOptions)])
    let getterCalls = 0
    const accessorOptions = { syncOverrides: goodSync, get promiseOverrides() { getterCalls++; return goodPromise } }
    invalid.push(['accessor option', () => installFixtureFsHooks(accessorOptions)])
    class OptionRecord { constructor() { this.syncOverrides = goodSync; this.promiseOverrides = goodPromise } }
    invalid.push(['class options', () => installFixtureFsHooks(new OptionRecord())])
    let proxyTraps = 0
    const proxied = new Proxy({ syncOverrides: goodSync, promiseOverrides: goodPromise }, {
      getPrototypeOf() { proxyTraps++; return Object.prototype },
      ownKeys() { proxyTraps++; return ['syncOverrides', 'promiseOverrides'] },
      getOwnPropertyDescriptor() { proxyTraps++; return { configurable: true, enumerable: true, value: goodSync, writable: true } },
    })
    invalid.push(['proxy options', () => installFixtureFsHooks(proxied)])
    const proxyFunction = new Proxy(function replacement() {}, { apply() { proxyTraps++; return undefined } })
    invalid.push(['proxy function', () => installFixtureFsHooks({ syncOverrides: { mkdirSync: proxyFunction }, promiseOverrides: goodPromise })])
    function *generatorReplacement() {}
    invalid.push(['generator replacement', () => installFixtureFsHooks({ syncOverrides: { mkdirSync: generatorReplacement }, promiseOverrides: goodPromise })])
    invalid.push(['async sync replacement', () => installFixtureFsHooks({ syncOverrides: { mkdirSync: async function replacement() {} }, promiseOverrides: goodPromise })])
    invalid.push(['bound async sync replacement', () => installFixtureFsHooks({ syncOverrides: { mkdirSync: (async function replacement() {}).bind(null) }, promiseOverrides: goodPromise })])
    invalid.push(['bound sync generator replacement', () => installFixtureFsHooks({ syncOverrides: { mkdirSync: generatorReplacement.bind(null) }, promiseOverrides: goodPromise })])
    invalid.push(['promise generator replacement', () => installFixtureFsHooks({ syncOverrides: goodSync, promiseOverrides: { mkdir: generatorReplacement } })])
    invalid.push(['bound promise generator replacement', () => installFixtureFsHooks({ syncOverrides: goodSync, promiseOverrides: { mkdir: generatorReplacement.bind(null) } })])
    invalid.push(['unknown sync field', () => installFixtureFsHooks({ syncOverrides: { readFileSync() {} }, promiseOverrides: goodPromise })])
    invalid.push(['unknown promise field', () => installFixtureFsHooks({ syncOverrides: goodSync, promiseOverrides: { readFile() {} } })])
    const accessorOverrides = { get mkdirSync() { getterCalls++; return goodSync.mkdirSync } }
    invalid.push(['accessor override', () => installFixtureFsHooks({ syncOverrides: accessorOverrides, promiseOverrides: goodPromise })])
    invalid.push(['empty batch', () => installFixtureFsHooks({ syncOverrides: {}, promiseOverrides: {} })])
    const syncProxy = new Proxy({ mkdirSync: function replacement() {} }, {
      getPrototypeOf() { proxyTraps++; return null }, ownKeys() { proxyTraps++; return ['mkdirSync'] },
    })
    invalid.push(['proxy override record', () => installFixtureFsHooks({ syncOverrides: syncProxy, promiseOverrides: goodPromise })])

    for (const [label, run] of invalid) {
      expectThrow(run, error => error instanceof TypeError)
      assert.equal(getterCalls, 0, `${label} does not invoke accessors`)
      assert.equal(proxyTraps, 0, `${label} does not invoke proxy traps`)
      assertBaseline()
    }
  })

  await t.test('nested installation is refused and reinstallation works after restore', async () => {
    assertBaseline()
    const firstOptions = installOptions()
    const secondOptions = installOptions()
    await withHooks(t, firstOptions, async first => {
      expectThrow(() => installFixtureFsHooks(secondOptions))
      assert.equal(first.verify(), true)
      for (const row of baseline()) {
        if (row.object === fsDefault) assert.strictEqual(row.object[row.name], firstOptions.syncOverrides[row.name])
        else assert.strictEqual(row.object[row.name], firstOptions.promiseOverrides[row.name])
      }
      assert.equal(first.restore(), true)
      await withHooks(t, secondOptions, second => {
        assert.equal(second.verify(), true)
        assert.equal(second.restore(), true)
      })
    })
  })

  for (const plane of ['sync', 'promise']) {
    await t.test(`foreign ${plane} value and descriptor changes refuse whole-batch transition`, async () => {
      for (const mutation of ['value', 'flag']) {
        assertBaseline()
        const options = installOptions()
        const hooks = installFixtureFsHooks(options)
        const object = plane === 'sync' ? fsDefault : promisesDefault
        const selectedName = plane === 'sync' ? 'mkdirSync' : 'mkdir'
        const before = Object.getOwnPropertyDescriptor(object, selectedName)
        const injectedValue = function foreign() {}
        const injected = mutation === 'value'
          ? { ...before, value: injectedValue }
          : { ...before, writable: !before.writable }
        let primary
        let failed = false
        let injectedStillOwned = false
        try {
          Object.defineProperty(object, selectedName, injected)
          injectedStillOwned = true
          syncBuiltinESMExports()
          for (const method of [() => hooks.verify(), () => hooks.restore()]) expectThrow(method)
          const current = Object.getOwnPropertyDescriptor(object, selectedName)
          assert.deepEqual(current, injected)
          assert.strictEqual((plane === 'sync' ? fsNamespace : promiseNamespace)[selectedName], injected.value)
          for (const row of baseline()) {
            if (row.object === object && row.name === selectedName) continue
            const activeReplacement = row.object === fsDefault ? options.syncOverrides[row.name] : options.promiseOverrides[row.name]
            assert.strictEqual(row.object[row.name], activeReplacement, `${row.name} remains installed after refusal`)
            const original = originalBindings.find(item => item.object === row.object && item.name === row.name)
            assertInstalledDescriptor(row.object, row.name, original.descriptor, activeReplacement)
            assert.strictEqual(row.exports[row.name], activeReplacement)
          }
        } catch (error) {
          failed = true
          primary = error
        } finally {
          const cleanupErrors = []
          try {
            const current = Object.getOwnPropertyDescriptor(object, selectedName)
            if (injectedStillOwned && current && current.value === injected.value && current.writable === injected.writable &&
                current.enumerable === injected.enumerable && current.configurable === injected.configurable) {
              Object.defineProperty(object, selectedName, before)
              syncBuiltinESMExports()
            } else if (!injectedStillOwned) {
              // If mutation failed before ownership was established, leave the binding alone.
            } else cleanupErrors.push(new Error('Injected foreign binding no longer matches the test-owned descriptor'))
          } catch (error) { cleanupErrors.push(error) }
          try { if (hooks.snapshot().installed) hooks.restore() } catch (error) { cleanupErrors.push(error) }
          try { assertBaseline() } catch (error) { cleanupErrors.push(error) }
          if (failed && cleanupErrors.length) throw new AggregateError([primary, ...cleanupErrors], 'Foreign binding assertion and cleanup failed', { cause: primary })
          if (!failed && cleanupErrors.length) throw new AggregateError(cleanupErrors, 'Foreign binding cleanup failed', { cause: cleanupErrors[0] })
        }
        if (failed) throw primary
      }
    })
  }

  await t.test('an old restored handle cannot disturb a newer owner', async () => {
    assertBaseline()
    const oldOptions = installOptions()
    const currentOptions = installOptions()
    await withHooks(t, oldOptions, async old => {
      assert.equal(old.restore(), true)
      await withHooks(t, currentOptions, current => {
        assert.equal(old.restore(), true)
        assert.equal(current.verify(), true)
        for (const row of baseline()) {
          const replacement = row.object === fsDefault ? currentOptions.syncOverrides[row.name] : currentOptions.promiseOverrides[row.name]
          assert.strictEqual(row.object[row.name], replacement)
        }
        assert.equal(current.restore(), true)
      })
      assert.deepEqual(old.snapshot(), { installed: false, restored: true, syncNames, promiseNames })
    })
    assertBaseline()
  })
})
