import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import(new URL('../src/trusted-raycast-compat-api.ts?launch-context-test', import.meta.url).href).finally(() => hooks.deregister())
const identity = { extensionName: 'context-fixture', entryPointName: 'show', entryPointMode: 'view' }
const base = { native: async () => { throw Error('Native effects prohibited') }, selection: async () => '', toast: () => {} }

test('the legacy SDK context retains immutable JSON launch data without inventing absent context', () => {
  api.configureCompatibility({ ...base, environment: identity })
  assert.equal(api.environment.launchContext, undefined)
  const context = { text: '  Étude 李 🙂  ', false: false, zero: 0, empty: '', values: [null, { value: 'Original' }] }
  const expected = JSON.parse(JSON.stringify(context))
  api.configureCompatibility({ ...base, environment: { ...identity, launchContext: context } })
  assert.deepEqual(api.environment.launchContext, expected)
  assert.notEqual(api.environment.launchContext, context)
  assert.equal(Object.isFrozen(api.environment.launchContext), true)
  assert.equal(Object.isFrozen(api.environment.launchContext.values), true)
  assert.equal(Object.isFrozen(api.environment.launchContext.values[1]), true)
  context.values[1] = { value: 'Changed' }
  assert.deepEqual(api.environment.launchContext, expected)
  assert.equal(Reflect.set(api.environment.launchContext, 'zero', 1), false)
  api.configureCompatibility({ ...base, environment: identity })
  assert.equal(api.environment.launchContext, undefined, 'The next command cannot borrow its predecessor context')
})

test('invalid context providers cannot invoke accessors or replace the active SDK capability', () => {
  const context = { safe: [false, { value: 'Kept' }] }
  const current = { ...base, cache: () => ({ get: () => 'Kept', set: () => {}, remove: () => false, clear: () => {}, subscribe: () => () => {} }), environment: { ...identity, launchContext: context } }
  api.configureCompatibility(current)
  const snapshot = api.environment.launchContext
  let reads = 0
  const getter = Object.defineProperty({ ...identity }, 'launchContext', { enumerable: true, get() { reads++; return {} } })
  const setter = Object.defineProperty({ ...identity }, 'launchContext', { set() { reads++ } })
  const inherited = Object.assign(Object.create({ launchContext: context }), identity)
  const nestedGetter = Object.defineProperty({}, 'value', { enumerable: true, get() { reads++; return 'Never' } })
  const early = Object.defineProperty({ ...identity, launchContext: null }, 'extensionName', { enumerable: true, get() { reads++; return 'Never' } })
  for (const environment of [getter, setter, inherited, early, ...[null, false, 1, '', [], { value: undefined }, nestedGetter, { value: '\ud800' }, { value: 'x'.repeat(32768) }].map(launchContext => ({ ...identity, launchContext }))]) {
    assert.throws(() => api.configureCompatibility({ ...current, cache: () => ({ get: () => 'Replaced' }), environment }), /Invalid command environment/)
    assert.equal(api.environment.launchContext, snapshot)
    assert.equal(new api.Cache().get('key'), 'Kept')
  }
  assert.equal(reads, 0)
  const own = Object.defineProperty({ ...identity }, 'launchContext', { value: context })
  api.configureCompatibility({ ...base, environment: own }); assert.deepEqual(api.environment.launchContext, context)
  api.configureCompatibility({ ...base, environment: { ...identity, launchContext: undefined } }); assert.equal(api.environment.launchContext, undefined)
})
