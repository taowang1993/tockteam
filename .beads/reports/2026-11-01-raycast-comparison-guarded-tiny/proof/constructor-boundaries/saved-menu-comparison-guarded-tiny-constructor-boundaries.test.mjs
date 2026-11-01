import test from 'node:test'
import assert from 'node:assert/strict'
import { createTinySavedMenuHarness } from './saved-menu-comparison-guarded-tiny-harness.mjs'

const parentDirectory = '/constructor-only-no-fixture-created.noindex'
const names = ['sample', 'now', 'ensureCurrent']
function ordinaryControls(proto = Object.prototype) {
  return Object.assign(Object.create(proto), Object.fromEntries(names.map(name => [name, function control() {}])))
}
function assertUnstarted(harness) {
  const state = harness.snapshot()
  for (const key of ['attempted', 'acknowledged', 'ready', 'workActive', 'removed', 'disposed']) assert.equal(state[key], false)
  assert.equal(state.witness, null)
  assert.equal(state.openMenus, 0)
  assert.deepEqual(state.controlCalls, { sample: 0, now: 0, ensureCurrent: 0 })
}
function construct(comparisonControls) {
  return createTinySavedMenuHarness({ parentDirectory, comparisonControls })
}

test('rejects invalid control containers and exact-key violations', () => {
  const inherited = Object.assign(Object.create({ ensureCurrent() {} }), { sample() {}, now() {} })
  for (const value of [null, [], inherited, { sample() {}, now() {} }, { sample() {}, now() {}, ensureCurrent() {}, extra() {} }])
    assert.throws(() => construct(value), TypeError)
  const symbolKeyed = { sample() {}, now() {}, ensureCurrent() {} }
  symbolKeyed[Symbol('extra')] = 1
  assert.throws(() => construct(symbolKeyed), TypeError)
})

test('rejects control-object proxies without invoking traps', () => {
  let traps = 0
  const proxy = new Proxy({}, { getPrototypeOf() { traps++; throw Error('prototype trap') }, ownKeys() { traps++; throw Error('keys trap') }, getOwnPropertyDescriptor() { traps++; throw Error('descriptor trap') } })
  assert.throws(() => construct(proxy), TypeError)
  assert.equal(traps, 0)
})

test('rejects accessors for each control without invoking getters', () => {
  for (const name of names) {
    let touched = 0
    const controls = ordinaryControls()
    Object.defineProperty(controls, name, { configurable: true, get() { touched++; throw Error('getter invoked') } })
    assert.throws(() => construct(controls), TypeError)
    assert.equal(touched, 0)
  }
})

test('rejects nonfunctions and plain thenables in every control slot', () => {
  for (const name of names) {
    for (const value of [null, 1, {}, { then() {} }]) {
      const controls = ordinaryControls(); controls[name] = value
      assert.throws(() => construct(controls), TypeError)
    }
  }
})

test('rejects async, generator, and async-generator functions, including bound versions, in every slot', () => {
  const invalid = [async function () {}, function* () {}, async function* () {}]
  for (const fn of [...invalid, ...invalid.map(fn => fn.bind(null))]) {
    for (const name of names) {
      const controls = ordinaryControls(); controls[name] = fn
      assert.throws(() => construct(controls), TypeError)
    }
  }
})

test('rejects proxied functions without invoking proxy traps', () => {
  let traps = 0
  const fn = new Proxy(function () {}, { getPrototypeOf() { traps++; throw Error('prototype trap') }, apply() { traps++; throw Error('apply trap') } })
  for (const name of names) {
    const controls = ordinaryControls(); controls[name] = fn
    assert.throws(() => construct(controls), TypeError)
  }
  assert.equal(traps, 0)
})

test('accepts plain, null-prototype, and bound ordinary synchronous controls without calling them', () => {
  let calls = 0
  const make = () => Object.fromEntries(names.map(name => [name, function control() { calls++ }]))
  const variants = [make(), Object.assign(Object.create(null), make()), Object.fromEntries(names.map(name => [name, (function control() { calls++ }).bind(null)]))]
  for (const controls of variants) {
    const harness = construct(controls)
    assertUnstarted(harness)
  }
  assert.equal(calls, 0)
})
