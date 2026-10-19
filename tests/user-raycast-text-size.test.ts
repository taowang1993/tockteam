import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import(new URL('../src/trusted-raycast-compat-api.ts?text-size-test', import.meta.url).href).finally(() => hooks.deregister())
const base = { native: async () => { throw Error('Native effects prohibited') }, selection: async () => '', toast: () => {} }

test('text size retains a validated immutable command snapshot until reconfiguration', () => {
  const supplied = { extensionName: 'text-size-fixture', entryPointName: 'show', entryPointMode: 'view', textSize: 'medium' }
  api.configureCompatibility({ ...base, environment: supplied })
  assert.equal(api.environment.textSize, 'medium')
  supplied.textSize = 'large'
  assert.equal(api.environment.textSize, 'medium', 'A running command must not follow a mutable provider')
  api.configureCompatibility({ ...base, environment: supplied })
  assert.equal(api.environment.textSize, 'large', 'Reconfiguration adopts the newly validated provider')
  assert.equal(Object.isFrozen(api.environment), true)
  assert.equal(Reflect.set(api.environment, 'textSize', false), false, 'The command snapshot is immutable')
})

test('missing text size stays explicit and invalid or accessor metadata cannot replace its provider', async () => {
  const environment = { extensionName: 'text-size-fixture', entryPointName: 'show', entryPointMode: 'view' }
  const stored = new Map<string, string>()
  const discarded = new Map<string, string>()
  const cacheProvider = (values: Map<string, string>) => Object.assign(() => ({
    get: (key: string) => values.get(key),
    set: (key: string, value: string) => { values.set(key, value) },
    remove: (key: string) => values.delete(key),
    clear: () => { values.clear() },
    subscribe: () => () => {},
  }), { options: true as const })
  let activeNativeCalls = 0
  let rejectedNativeCalls = 0
  const activeNative = async () => { activeNativeCalls++ }
  const rejectedNative = async () => { rejectedNativeCalls++ }
  api.configureCompatibility({ ...base, environment: { ...environment, textSize: 'medium' }, native: activeNative, cache: cacheProvider(stored) })
  const cache = new api.Cache()
  cache.set('retained', 'value')

  const invalidValues = [null, false, 0, '', 'small', 'MEDIUM', {}, []]
  for (const textSize of invalidValues) {
    assert.throws(() => api.configureCompatibility({ ...base, native: rejectedNative, cache: cacheProvider(discarded), environment: { ...environment, textSize } }), /Invalid command environment/)
    assert.equal(api.environment.textSize, 'medium', 'A rejected configuration preserves the active size')
  }

  let getterReads = 0
  let setterCalls = 0
  const accessor = Object.defineProperty({ ...environment }, 'textSize', {
    enumerable: true,
    get() { getterReads++; throw Error('Text-size accessor must not run') },
    set() { setterCalls++ },
  })
  const inheritedUndefined = Object.assign(Object.create({ textSize: undefined }), environment)
  const inheritedValid = Object.assign(Object.create({ textSize: 'large' }), environment)
  for (const candidate of [accessor, inheritedUndefined, inheritedValid]) {
    assert.throws(() => api.configureCompatibility({ ...base, native: rejectedNative, cache: cacheProvider(discarded), environment: candidate }), /Invalid command environment/)
    assert.equal(api.environment.textSize, 'medium', 'Invalid metadata cannot replace the previous snapshot')
  }
  assert.equal(getterReads, 0)
  assert.equal(setterCalls, 0)
  await api.Clipboard.copy('still active')
  assert.equal(activeNativeCalls, 1, 'Failed configuration leaves the existing native delegate active')
  assert.equal(rejectedNativeCalls, 0)
  assert.equal(new api.Cache().get('retained'), 'value', 'Failed configuration leaves the existing cache provider active')
  assert.equal(discarded.size, 0)

  api.configureCompatibility({ ...base, environment })
  assert.throws(() => api.environment.textSize, /environment.textSize is not admitted/)
  api.configureCompatibility({ ...base, environment: { ...environment, textSize: undefined } })
  assert.throws(() => api.environment.textSize, /environment.textSize is not admitted/)
  api.configureCompatibility(base)
  assert.throws(() => api.environment.textSize, /environment.textSize is not admitted/)
})

test('non-enumerable own text size is admitted as a copied snapshot', () => {
  const supplied = Object.defineProperty({ extensionName: 'text-size-fixture', entryPointName: 'show', entryPointMode: 'view' }, 'textSize', {
    configurable: true,
    enumerable: false,
    writable: true,
    value: 'large',
  })
  api.configureCompatibility({ ...base, environment: supplied })
  assert.equal(api.environment.textSize, 'large')
  Object.defineProperty(supplied, 'textSize', { value: 'medium' })
  assert.equal(api.environment.textSize, 'large', 'The admitted value is copied out of the provider')
})
