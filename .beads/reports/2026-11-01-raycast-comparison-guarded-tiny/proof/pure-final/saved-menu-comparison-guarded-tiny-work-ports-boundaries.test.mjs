import test from 'node:test'
import assert from 'node:assert/strict'
import { createGuardedTinyControlPorts } from './saved-menu-comparison-guarded-tiny-harness.mjs'

const names = ['sample', 'now', 'ensureCurrent']
const thenable = () => Object.defineProperty({}, 'then', { get() { throw Error('then getter read') } })
function controls(overrides = {}) {
  return Object.fromEntries(names.map(name => [name, overrides[name] ?? function control() {}]))
}
function portsFor(c = controls(), gate = () => true) { return createGuardedTinyControlPorts(c, gate) }

test('inactive gate refuses without callback and later admits work', () => {
  let active = false, called = 0
  const p = portsFor(controls({ sample() { called++ } }), () => active)
  assert.throws(() => p.sample('event'), /active/)
  assert.equal(called, 0); assert.equal(p.snapshot().calls.sample, 0)
  active = true; assert.equal(p.sample('event'), undefined)
  assert.equal(called, 1); assert.equal(p.snapshot().calls.sample, 1)
})

test('sample and currentness require undefined; clock accepts only finite nonnegative numbers', () => {
  for (const name of ['sample', 'ensureCurrent']) {
    const p = portsFor(controls({ [name]: () => null }))
    assert.throws(() => p[name](), TypeError)
  }
  for (const value of [NaN, Infinity, -1, null, '0', thenable()]) {
    const p = portsFor(controls({ now: () => value }))
    assert.throws(() => p.now(), TypeError)
  }
  for (const value of [0, 1.25]) assert.equal(portsFor(controls({ now: () => value })).now(), value)
})

test('native rejected promises from each callback are observed and refused synchronously', async () => {
  for (const name of names) {
    const reason = Error(name)
    const p = portsFor(controls({ [name]: () => Promise.reject(reason) }))
    assert.throws(() => p[name](), TypeError)
    await Promise.resolve()
    const state = p.snapshot()
    assert.equal(state.rejection.observed, true); assert.strictEqual(state.rejection.reason, reason)
    assert.equal(state.calls[name], 1)
  }
})

test('native rejected promise from gate is observed and callback counts stay zero', async () => {
  const reason = Error('gate')
  const p = portsFor(controls(), () => Promise.reject(reason))
  for (const name of names) assert.throws(() => name === 'sample' ? p.sample({}) : p[name](), TypeError)
  await Promise.resolve()
  assert.deepEqual(p.snapshot().calls, { sample: 0, now: 0, ensureCurrent: 0 })
  assert.equal(p.snapshot().rejection.observed, true); assert.strictEqual(p.snapshot().rejection.reason, reason)
})

test('thenable results are rejected without reading their then getter', () => {
  for (const name of [...names, 'gate']) {
    let touched = 0
    const value = Object.defineProperty({}, 'then', { get() { touched++; throw Error('then getter read') } })
    const p = portsFor(controls({ [name]: name === 'gate' ? undefined : () => value }), name === 'gate' ? () => value : () => true)
    assert.throws(() => name === 'gate' ? p.now() : p[name](), TypeError)
    assert.equal(touched, 0)
  }
})

test('gate and callback thrown values retain their original identity', () => {
  for (const name of names) {
    const error = { name }
    const p = portsFor(controls({ [name]: () => { throw error } }))
    assert.throws(() => name === 'sample' ? p.sample(1) : p[name](), value => value === error)
  }
  const error = { gate: true }, p = portsFor(controls(), () => { throw error })
  assert.throws(() => p.now(), value => value === error)
})

test('captures callback values but preserves original receiver', () => {
  const input = controls(), seen = []
  for (const name of names) input[name] = function callback(...args) { seen.push([this, name, args]); return name === 'now' ? 0 : undefined }
  const p = portsFor(input)
  for (const name of names) input[name] = () => { throw Error('replacement called') }
  p.sample('payload'); p.now(); p.ensureCurrent()
  assert.deepEqual(seen, names.map((name, i) => [input, name, i === 0 ? ['payload'] : []]))
})

test('rejects invalid gate functions, including proxy, async, generator, and bound forms', () => {
  const bad = [null, 1, async () => true, function* () {}, async function* () {}]
  bad.push(...bad.slice(2).map(fn => fn.bind(null)))
  let traps = 0
  bad.push(new Proxy(() => true, { getPrototypeOf() { traps++; throw Error('prototype trap') } }))
  for (const gate of bad) assert.throws(() => portsFor(controls(), gate), TypeError)
  assert.equal(traps, 0)
})
