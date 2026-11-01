import assert from 'node:assert/strict'
import { AssertionError } from 'node:assert'
import fsPromises from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { installFixtureFileHandleHooks } from './saved-menu-fixture-file-handle-hooks.mjs'

const workBase = fileURLToPath(new URL('.', import.meta.url))
const names = ['writeFile', 'sync', 'close']

function descriptor(handle, name) { return Object.getOwnPropertyDescriptor(handle, name) }
function sameDescriptor(actual, expected) {
  if (actual === undefined || expected === undefined) return actual === expected
  return Object.hasOwn(actual, 'value') && Object.hasOwn(expected, 'value') &&
    actual.value === expected.value && actual.writable === expected.writable &&
    actual.enumerable === expected.enumerable && actual.configurable === expected.configurable
}

async function withClosedHandles(count, callback) {
  const records = []
  const hooks = []
  let primary
  let failed = false
  const cleanupErrors = []
  const context = {
    records,
    install(options) {
      const manager = installFixtureFileHandleHooks(options)
      hooks.push(manager)
      return manager
    },
    expectThrow(call, predicate = error => error instanceof TypeError || error instanceof Error) {
      let returned
      try { returned = call() } catch (error) {
        assert.ok(predicate(error))
        return error
      }
      if (returned && typeof returned.restore === 'function') {
        hooks.push(returned)
        try { returned.restore() } catch (cleanupError) {
          throw new AggregateError([new AssertionError({ message: 'Expected rejection', operator: 'throws' }), cleanupError], 'Unexpected acceptance and cleanup failed')
        }
      }
      throw new AssertionError({ message: 'Expected operation to throw', operator: 'throws' })
    },
  }
  try {
    for (let index = 0; index < count; index++) {
      const handle = await fsPromises.open(workBase, 'r')
      const record = {
        handle,
        original: { writeFile: handle.writeFile, sync: handle.sync, close: handle.close },
        own: Object.fromEntries(names.map(name => [name, descriptor(handle, name)])),
        prototype: Object.getPrototypeOf(handle),
      }
      record.prototypeDescriptors = Object.fromEntries(names.map(name => [name, descriptor(record.prototype, name)]))
      records.push(record)
      await Reflect.apply(record.original.close, handle, [])
      assert.equal(handle.fd, -1, 'Handle is closed before any hook behavior check')
    }
    await callback(context)
  } catch (error) {
    failed = true
    primary = error
  } finally {
    for (const manager of hooks.toReversed()) {
      try {
        if (manager.restore() !== true) cleanupErrors.push(new Error('FileHandle hook restore was not confirmed'))
      } catch (error) { cleanupErrors.push(error) }
    }
    for (const record of records.toReversed()) {
      try {
        await Reflect.apply(record.original.close, record.handle, [])
        if (record.handle.fd !== -1) cleanupErrors.push(new Error('Original close did not leave the handle closed'))
      } catch (error) { cleanupErrors.push(error) }
    }
    for (const record of records) {
      try {
        assert.equal(record.handle.fd, -1)
        assert.strictEqual(Object.getPrototypeOf(record.handle), record.prototype)
        for (const name of names) {
          assert.deepEqual(descriptor(record.handle, name), record.own[name], `Restored own ${name} descriptor`)
          assert.deepEqual(descriptor(record.prototype, name), record.prototypeDescriptors[name], `Restored prototype ${name} descriptor`)
        }
      } catch (error) { cleanupErrors.push(error) }
    }
  }
  if (failed && cleanupErrors.length) throw new AggregateError([primary, ...cleanupErrors], 'FileHandle boundary and cleanup failed', { cause: primary })
  if (failed) throw primary
  if (cleanupErrors.length === 1) throw cleanupErrors[0]
  if (cleanupErrors.length > 1) throw new AggregateError(cleanupErrors, 'FileHandle boundary cleanup failed', { cause: cleanupErrors[0] })
}

function overrideSet(record, calls = []) {
  const overrides = Object.create(null)
  for (const name of names) {
    const original = record.original[name]
    overrides[name] = function (...args) {
      calls.push(name)
      return Reflect.apply(original, this, args)
    }
  }
  return overrides
}

function optionsFor(record, overrides = overrideSet(record)) {
  return Object.assign(Object.create(null), { handle: record.handle, overrides })
}

function installedDescriptor(record, name, replacement) {
  return { ...(record.own[name] ?? record.prototypeDescriptors[name]), value: replacement }
}

function assertBaseline(record) {
  assert.equal(record.handle.fd, -1)
  assert.strictEqual(Object.getPrototypeOf(record.handle), record.prototype)
  for (const name of names) {
    assert.deepEqual(descriptor(record.handle, name), record.own[name])
    assert.deepEqual(descriptor(record.prototype, name), record.prototypeDescriptors[name])
    assert.strictEqual(record.handle[name], record.original[name])
  }
}

test('FileHandle hook boundary controls preserve one-handle ownership', async t => {
  await t.test('installs only own shadows and restores the actual closed handle exactly', async () => {
    await withClosedHandles(1, ({ records, install }) => {
      const [record] = records
      const calls = []
      const overrides = overrideSet(record, calls)
      const manager = install(optionsFor(record, overrides))
      const snapshot = manager.snapshot()
      assert.deepEqual(snapshot, { installed: true, restored: false, methodNames: names })
      assert.ok(Object.isFrozen(manager) && Object.isFrozen(snapshot) && Object.isFrozen(snapshot.methodNames))
      assert.equal(manager.verify(), true)
      assert.strictEqual(Object.getPrototypeOf(record.handle), record.prototype)
      for (const name of names) assert.deepEqual(descriptor(record.handle, name), installedDescriptor(record, name, overrides[name]))
      for (const name of names) assert.deepEqual(descriptor(record.prototype, name), record.prototypeDescriptors[name])
      assert.deepEqual(calls, [], 'The manager does not invoke replacement methods')
      assert.equal(manager.restore(), true)
      assert.equal(manager.restore(), true)
      assert.deepEqual(manager.snapshot(), { installed: false, restored: true, methodNames: names })
      assert.ok(Object.isFrozen(manager.snapshot()))
      assertBaseline(record)

      const asyncOverrides = Object.create(null)
      const asyncCalls = []
      for (const name of names) asyncOverrides[name] = async function replacement(...args) {
        asyncCalls.push(name)
        return Reflect.apply(record.original[name], this, args)
      }
      const asyncManager = install(optionsFor(record, asyncOverrides))
      assert.equal(asyncManager.verify(), true)
      assert.deepEqual(asyncCalls, [], 'Shape validation does not invoke async replacements')
      for (const name of names) assert.strictEqual(record.handle[name], asyncOverrides[name])
      assert.equal(asyncManager.restore(), true)
      assertBaseline(record)
    })
  })

  await t.test('rejects malformed batches without invoking accessors or proxy traps', async () => {
    await withClosedHandles(1, ({ records, expectThrow }) => {
      const [record] = records
      const valid = overrideSet(record)
      let getterCalls = 0
      let proxyTraps = 0
      const bad = []
      bad.push(['missing options', () => installFixtureFileHandleHooks(undefined)])
      bad.push(['null handle', () => installFixtureFileHandleHooks({ handle: null, overrides: valid })])
      class Options { constructor() { this.handle = record.handle; this.overrides = valid } }
      bad.push(['class options', () => installFixtureFileHandleHooks(new Options())])
      bad.push(['missing overrides', () => installFixtureFileHandleHooks({ handle: record.handle })])
      bad.push(['extra option field', () => installFixtureFileHandleHooks({ handle: record.handle, overrides: valid, extra: true })])
      const symbolOptions = { handle: record.handle, overrides: valid }
      symbolOptions[Symbol('extra')] = 1
      bad.push(['symbol option key', () => installFixtureFileHandleHooks(symbolOptions)])
      bad.push(['nested accessor', () => installFixtureFileHandleHooks({ handle: record.handle, get overrides() { getterCalls++; return valid } })])
      const accessorOverrides = { writeFile: valid.writeFile, sync: valid.sync, close: valid.close }
      Object.defineProperty(accessorOverrides, 'sync', { configurable: true, enumerable: true, get() { getterCalls++; return valid.sync } })
      bad.push(['override accessor', () => installFixtureFileHandleHooks({ handle: record.handle, overrides: accessorOverrides })])
      const symbolOverrides = { ...valid }
      symbolOverrides[Symbol('extra')] = function () {}
      bad.push(['symbol override key', () => installFixtureFileHandleHooks({ handle: record.handle, overrides: symbolOverrides })])
      bad.push(['missing selected method', () => installFixtureFileHandleHooks({ handle: record.handle, overrides: { writeFile: valid.writeFile, sync: valid.sync } })])
      bad.push(['extra selected method', () => installFixtureFileHandleHooks({ handle: record.handle, overrides: { ...valid, extra() {} } })])
      bad.push(['unknown selected method', () => installFixtureFileHandleHooks({ handle: record.handle, overrides: { writeFile: valid.writeFile, sync: valid.sync, unknown() {} } })])
      const proxyOptions = new Proxy({ handle: record.handle, overrides: valid }, {
        getPrototypeOf() { proxyTraps++; return Object.prototype },
        ownKeys() { proxyTraps++; return ['handle', 'overrides'] },
        getOwnPropertyDescriptor() { proxyTraps++; return { configurable: true, enumerable: true, value: record.handle, writable: true } },
      })
      bad.push(['proxy options', () => installFixtureFileHandleHooks(proxyOptions)])
      const proxyOverrides = new Proxy(valid, { ownKeys() { proxyTraps++; return Reflect.ownKeys(valid) } })
      bad.push(['proxy override record', () => installFixtureFileHandleHooks({ handle: record.handle, overrides: proxyOverrides })])
      const proxyHandle = new Proxy(record.handle, { getPrototypeOf() { proxyTraps++; return record.prototype } })
      bad.push(['proxy handle', () => installFixtureFileHandleHooks({ handle: proxyHandle, overrides: valid })])
      const proxyFunction = new Proxy(function replacement() {}, { apply() { proxyTraps++; return undefined } })
      bad.push(['proxy method', () => installFixtureFileHandleHooks({ handle: record.handle, overrides: { ...valid, writeFile: proxyFunction } })])
      function *generator() {}
      bad.push(['generator method', () => installFixtureFileHandleHooks({ handle: record.handle, overrides: { ...valid, sync: generator } })])
      bad.push(['bound generator method', () => installFixtureFileHandleHooks({ handle: record.handle, overrides: { ...valid, close: generator.bind(null) } })])
      const handleAccessor = Object.create(record.prototype)
      Object.defineProperty(handleAccessor, 'close', { configurable: true, get() { getterCalls++; return record.original.close } })
      bad.push(['handle method accessor', () => installFixtureFileHandleHooks({ handle: handleAccessor, overrides: valid }), error => error instanceof Error])
      const proxyPrototype = new Proxy(record.prototype, { getOwnPropertyDescriptor() { proxyTraps++; return undefined } })
      bad.push(['proxy prototype', () => installFixtureFileHandleHooks({ handle: Object.create(proxyPrototype), overrides: valid }), error => error instanceof Error])
      const nonextensible = Object.create(record.prototype)
      Object.defineProperty(nonextensible, 'close', record.own.close)
      Object.preventExtensions(nonextensible)
      bad.push(['nonextensible method target', () => installFixtureFileHandleHooks({ handle: nonextensible, overrides: valid }), error => error instanceof Error])

      for (const [label, call, predicate] of bad) {
        expectThrow(call, predicate ?? (error => error instanceof TypeError))
        assert.equal(getterCalls, 0, `${label} does not invoke accessors`)
        assert.equal(proxyTraps, 0, `${label} does not invoke proxy traps`)
        assertBaseline(record)
      }
    })
  })

  await t.test('same-handle nesting is refused while disjoint owners can coexist', async () => {
    await withClosedHandles(2, ({ records, install, expectThrow }) => {
      const [firstRecord, secondRecord] = records
      const firstOptions = optionsFor(firstRecord)
      const first = install(firstOptions)
      expectThrow(() => installFixtureFileHandleHooks(firstOptions))
      for (const name of names) assert.strictEqual(firstRecord.handle[name], firstOptions.overrides[name])

      const secondOptions = optionsFor(secondRecord)
      const second = install(secondOptions)
      assert.equal(first.verify(), true)
      assert.equal(second.verify(), true)
      assert.equal(first.restore(), true)
      assertBaseline(firstRecord)
      for (const name of names) assert.strictEqual(secondRecord.handle[name], secondOptions.overrides[name])
      assert.equal(second.restore(), true)
      assertBaseline(secondRecord)

      const reinstalled = install(firstOptions)
      assert.equal(reinstalled.verify(), true)
      assert.equal(reinstalled.restore(), true)
      assertBaseline(firstRecord)
    })
  })

  await t.test('foreign own and prototype mutations refuse transitions without partial restore', async () => {
    const cases = [
      { kind: 'own-value', target: 'own', name: 'writeFile' },
      { kind: 'own-flag', target: 'own', name: 'sync' },
      { kind: 'prototype-value', target: 'prototype', name: 'writeFile' },
      { kind: 'prototype-flag', target: 'prototype', name: 'sync' },
      { kind: 'handle-prototype', target: 'identity', name: null },
    ]
    for (const item of cases) {
      await withClosedHandles(1, ({ records, install, expectThrow }) => {
        const [record] = records
        const overrides = overrideSet(record)
        const manager = install(optionsFor(record, overrides))
        const descriptorTarget = item.target === 'prototype' ? record.prototype : record.handle
        const before = item.name ? descriptor(descriptorTarget, item.name) : undefined
        const injectedValue = function foreign() {}
        const injectedDescriptor = item.name === null ? undefined
          : item.kind.endsWith('value') ? { ...before, value: injectedValue } : { ...before, writable: !before.writable }
        const injectedPrototype = item.target === 'identity' ? Object.create(record.prototype) : undefined
        let injected = false
        let failed = false
        let primary
        try {
          if (item.target === 'identity') Object.setPrototypeOf(record.handle, injectedPrototype)
          else Object.defineProperty(descriptorTarget, item.name, injectedDescriptor)
          injected = true
          expectThrow(() => manager.verify(), error => error instanceof Error)
          expectThrow(() => manager.restore(), error => error instanceof Error)
          for (const name of names.filter(name => item.target !== 'own' || name !== item.name)) {
            assert.strictEqual(record.handle[name], overrides[name], `${name} shadow remains installed`)
          }
          if (item.target === 'own') {
            assert.deepEqual(descriptor(record.handle, item.name), injectedDescriptor)
            for (const name of names.filter(name => name !== item.name)) assert.deepEqual(descriptor(record.handle, name), installedDescriptor(record, name, overrides[name]))
          } else if (item.target === 'prototype') {
            assert.deepEqual(descriptor(record.prototype, item.name), injectedDescriptor)
            for (const name of names) assert.deepEqual(descriptor(record.handle, name), installedDescriptor(record, name, overrides[name]))
          } else assert.strictEqual(Object.getPrototypeOf(record.handle), injectedPrototype)
          for (const name of names.filter(name => name !== item.name)) {
            if (descriptor(record.handle, name)) assert.deepEqual(descriptor(record.handle, name), installedDescriptor(record, name, overrides[name]))
          }
        } catch (error) {
          failed = true
          primary = error
        } finally {
          const cleanupErrors = []
          try {
            if (injected) {
              if (item.target === 'identity') {
                if (Object.getPrototypeOf(record.handle) === injectedPrototype) Object.setPrototypeOf(record.handle, record.prototype)
                else cleanupErrors.push(new Error('Injected handle prototype no longer matches'))
              } else {
                const current = descriptor(descriptorTarget, item.name)
                if (sameDescriptor(current, injectedDescriptor)) Object.defineProperty(descriptorTarget, item.name, before)
                else cleanupErrors.push(new Error(`Injected ${item.target} descriptor no longer matches`))
              }
            }
          } catch (error) { cleanupErrors.push(error) }
          try { manager.restore() } catch (error) { cleanupErrors.push(error) }
          try { assertBaseline(record) } catch (error) { cleanupErrors.push(error) }
          if (failed && cleanupErrors.length) throw new AggregateError([primary, ...cleanupErrors], 'Foreign FileHandle mutation and cleanup failed', { cause: primary })
          if (!failed && cleanupErrors.length) throw new AggregateError(cleanupErrors, 'Foreign FileHandle cleanup failed', { cause: cleanupErrors[0] })
        }
        if (failed) throw primary
      })
    }
  })

  await t.test('a restored old handle cannot change a newer owner snapshot or bindings', async () => {
    await withClosedHandles(1, ({ records, install }) => {
      const [record] = records
      const old = install(optionsFor(record))
      assert.equal(old.restore(), true)
      const currentOptions = optionsFor(record)
      const current = install(currentOptions)
      assert.equal(old.restore(), true)
      assert.deepEqual(old.snapshot(), { installed: false, restored: true, methodNames: names })
      assert.equal(current.verify(), true)
      for (const name of names) assert.strictEqual(record.handle[name], currentOptions.overrides[name])
      assert.equal(current.restore(), true)
      assertBaseline(record)
    })
  })
})
