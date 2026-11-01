import { createFullSavedMenuHarness } from './saved-menu-comparison-full-harness.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'

function makeCalls() {
  return { digest: 0, measure: 0, sample: 0, now: 0, ensureCurrent: 0, getter: 0 }
}

function controlsOnly(calls, prototype = Object.prototype) {
  const options = Object.create(prototype)
  options.comparisonControls = {
    sample() { calls.sample += 1 },
    now() { calls.now += 1 },
    ensureCurrent() { calls.ensureCurrent += 1 },
  }
  options.measure = async function measure() { calls.measure += 1 }
  return options
}

function validOptions(digestJobs, prototype = Object.prototype, calls = makeCalls()) {
  const options = controlsOnly(calls, prototype)
  options.digestJobs = digestJobs
  return { options, calls }
}

function assertUnused(calls) {
  assert.deepEqual(calls, {
    digest: 0,
    measure: 0,
    sample: 0,
    now: 0,
    ensureCurrent: 0,
    getter: 0,
  })
}

test('rejects non-object and non-plain options', () => {
  const customPrototype = {}
  const candidates = [
    undefined,
    null,
    false,
    0,
    '',
    Symbol('options'),
    1n,
    function optionsFunction() {},
    [],
    new Date(0),
    Object.create(customPrototype),
  ]
  for (const options of candidates) {
    assert.throws(() => createFullSavedMenuHarness(options), TypeError)
  }
})

test('rejects an options Proxy without triggering its traps', () => {
  let traps = 0
  const { options } = validOptions(function digestJobs() {})
  const proxy = new Proxy(options, {
    get() { traps += 1; throw new Error('get trap ran') },
    getPrototypeOf() { traps += 1; throw new Error('getPrototypeOf trap ran') },
    ownKeys() { traps += 1; throw new Error('ownKeys trap ran') },
    getOwnPropertyDescriptor() { traps += 1; throw new Error('descriptor trap ran') },
    has() { traps += 1; throw new Error('has trap ran') },
  })
  assert.throws(() => createFullSavedMenuHarness(proxy), TypeError)
  assert.equal(traps, 0)
})

test('requires an own data digestJobs property without evaluating accessors', () => {
  const missingCalls = makeCalls()
  assert.throws(() => createFullSavedMenuHarness(controlsOnly(missingCalls)), TypeError)
  assertUnused(missingCalls)

  const prior = Object.getOwnPropertyDescriptor(Object.prototype, 'digestJobs')
  let installed = false
  if (!prior) {
    Object.defineProperty(Object.prototype, 'digestJobs', {
      value: function inheritedDigestJobs() {},
      configurable: true,
      writable: true,
    })
    installed = true
  }
  try {
    const inheritedCalls = makeCalls()
    assert.throws(() => createFullSavedMenuHarness(controlsOnly(inheritedCalls)), TypeError)
    assertUnused(inheritedCalls)
  } finally {
    if (installed) delete Object.prototype.digestJobs
  }

  const accessorCalls = makeCalls()
  const accessorOptions = controlsOnly(accessorCalls)
  Object.defineProperty(accessorOptions, 'digestJobs', {
    configurable: true,
    enumerable: true,
    get() {
      accessorCalls.getter += 1
      throw new Error('digestJobs getter ran')
    },
  })
  assert.throws(() => createFullSavedMenuHarness(accessorOptions), TypeError)
  assertUnused(accessorCalls)
})

test('rejects a digest function Proxy without invoking traps or the function', () => {
  const calls = makeCalls()
  let traps = 0
  const digestProxy = new Proxy(function digestJobs() { calls.digest += 1 }, {
    getPrototypeOf() { traps += 1; throw new Error('getPrototypeOf trap ran') },
    apply() { traps += 1; throw new Error('apply trap ran') },
  })
  const { options } = validOptions(digestProxy, Object.prototype, calls)
  assert.throws(() => createFullSavedMenuHarness(options), TypeError)
  assert.equal(traps, 0)
  assertUnused(calls)
})

test('rejects generator and async-generator digests, including bound variants', () => {
  const syncGenerator = function* syncGenerator() {}
  const asyncGenerator = async function* asyncGenerator() {}
  const candidates = [
    syncGenerator,
    syncGenerator.bind(undefined),
    asyncGenerator,
    asyncGenerator.bind(undefined),
  ]
  for (const digestJobs of candidates) {
    const { options, calls } = validOptions(digestJobs)
    assert.throws(() => createFullSavedMenuHarness(options), TypeError)
    assertUnused(calls)
  }
})

test('rejects a bound async digest function', () => {
  const asyncDigest = async function asyncDigest() {}
  const { options, calls } = validOptions(asyncDigest.bind(undefined))
  assert.throws(() => createFullSavedMenuHarness(options), TypeError)
  assertUnused(calls)
})

test('accepts ordinary digest functions on plain and null-prototype options without invoking callbacks', () => {
  for (const prototype of [Object.prototype, null]) {
    const calls = makeCalls()
    const digestJobs = function digestJobs() { calls.digest += 1 }
    const { options } = validOptions(digestJobs, prototype, calls)
    assert.doesNotThrow(() => createFullSavedMenuHarness(options))
    assertUnused(calls)
  }
})
