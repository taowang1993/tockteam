import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { afterEach, test } from 'node:test'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())
const base = { native: async () => { throw Error('Native effects prohibited') }, selection: async () => '', toast: () => {} }
afterEach(() => api.configureCompatibility(base))

test('openExtensionPreferences returns a promise that waits for the captured Host provider', async () => {
  const accepted = Promise.withResolvers<void>()
  let calls = 0
  api.configureCompatibility({ ...base, openPreferences: async () => { calls++; await accepted.promise } })
  const open = api.openExtensionPreferences as unknown as () => unknown
  const result = open()
  assert.ok(result instanceof Promise, 'The SDK method returns a promise for Host completion')
  let finished = false
  void (result as Promise<void>).then(() => { finished = true })
  await Promise.resolve()
  assert.equal(calls, 1); assert.equal(finished, false)
  accepted.resolve()
  await result
  assert.equal(finished, true)
})

test('openExtensionPreferences rejects absent providers and extra arguments before dispatch', async () => {
  let calls = 0
  api.configureCompatibility(base)
  const open = api.openExtensionPreferences as unknown as (...args: unknown[]) => Promise<void>
  await assert.rejects(open(), /not admitted|unavailable|unsupported/i)
  api.configureCompatibility({ ...base, openPreferences: () => { calls++ } })
  await assert.rejects(open('unexpected'), /accepts no arguments/)
  assert.equal(calls, 0)
})

test('provider rejection is preserved while its configuration remains current', async () => {
  const failure = Error('Preferences window refused')
  api.configureCompatibility({ ...base, openPreferences: async () => { throw failure } })
  await assert.rejects(api.openExtensionPreferences(), error => error === failure)
})

test('invalid provider descriptors never run getters or replace the active owner', async () => {
  const started = Promise.withResolvers<void>(), accepted = Promise.withResolvers<void>()
  let calls = 0, getterCalls = 0
  api.configureCompatibility({ ...base, openPreferences: async () => { calls++; started.resolve(); await accepted.promise } })
  const pending = api.openExtensionPreferences()
  try {
    await started.promise
    const getter = Object.defineProperty({ ...base }, 'openPreferences', { enumerable: true, get() { getterCalls++; return () => {} } })
    const inherited = Object.assign(Object.create({ openPreferences: () => {} }), base)
    for (const invalid of [getter, inherited, { ...base, openPreferences: 1 }]) {
      assert.throws(() => api.configureCompatibility(invalid as unknown as Parameters<typeof api.configureCompatibility>[0]), /Invalid extension preferences provider/)
    }
    assert.equal(getterCalls, 0)
    accepted.resolve()
    await pending
    await api.openExtensionPreferences()
    assert.equal(calls, 2, 'rejected configurations leave the accepted provider installed')
  } finally { accepted.resolve(); await pending.catch(() => {}) }
})

test('accepted providers are captured, and replaced owners cannot publish completion', async () => {
  const calls: string[] = []
  const configuration = { ...base, openPreferences: () => { calls.push('captured') } }
  api.configureCompatibility(configuration)
  configuration.openPreferences = () => { calls.push('mutated') }
  await api.openExtensionPreferences()
  assert.deepEqual(calls, ['captured'])

  const started = Promise.withResolvers<void>(), accepted = Promise.withResolvers<void>()
  api.configureCompatibility({ ...base, openPreferences: async () => { started.resolve(); await accepted.promise } })
  const pending = api.openExtensionPreferences()
  try {
    await started.promise
    api.configureCompatibility({ ...base, openPreferences: () => {} })
    accepted.resolve()
    await assert.rejects(pending, /no longer current/)
  } finally { accepted.resolve(); await pending.catch(() => {}) }
})
