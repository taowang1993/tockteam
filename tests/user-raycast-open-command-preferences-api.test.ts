import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { afterEach, test } from 'node:test'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())
const base = { native: async () => { throw Error('Native effects prohibited') }, selection: async () => '', toast: () => {} }
const openCommandPreferences = () => {
  const method = (api as unknown as Record<string, unknown>).openCommandPreferences
  assert.equal(typeof method, 'function', 'the pinned SDK openCommandPreferences export is present')
  return method as (...args: unknown[]) => Promise<void>
}

afterEach(() => api.configureCompatibility(base))

test('openCommandPreferences returns a Promise and awaits the captured no-argument provider', async () => {
  const accepted = Promise.withResolvers<void>()
  const providerCalls: unknown[][] = []
  api.configureCompatibility({ ...base, openPreferences: async (...args: unknown[]) => { providerCalls.push(args); await accepted.promise } })

  const result = openCommandPreferences()()
  assert.ok(result instanceof Promise, 'The SDK method returns a Promise for Host completion')
  let finished = false
  void result.then(() => { finished = true })
  await Promise.resolve()
  assert.deepEqual(providerCalls, [[]], 'the current-command target comes from its owner, not caller arguments')
  assert.equal(finished, false)
  accepted.resolve()
  assert.equal(await result, undefined)
  assert.equal(finished, true)
})

test('openCommandPreferences rejects extra arguments before provider use', async () => {
  let calls = 0
  api.configureCompatibility({ ...base, openPreferences: () => { calls++ } })
  await assert.rejects(openCommandPreferences()('other-command'), /accepts no arguments/)
  assert.equal(calls, 0)
})

test('openCommandPreferences explicitly refuses when no preferences provider is configured', async () => {
  api.configureCompatibility(base)
  await assert.rejects(openCommandPreferences()(), error => error instanceof Error
    && error.message.includes('openCommandPreferences') && /not admitted|unavailable|unsupported/i.test(error.message))
})

test('openCommandPreferences preserves a current provider rejection', async () => {
  const failure = Error('Command preferences provider refused')
  api.configureCompatibility({ ...base, openPreferences: async () => { throw failure } })
  await assert.rejects(openCommandPreferences()(), error => error === failure)
})

test('openCommandPreferences rejects a late success from a replaced compatibility owner', async () => {
  const started = Promise.withResolvers<void>()
  const accepted = Promise.withResolvers<void>()
  api.configureCompatibility({ ...base, openPreferences: async () => { started.resolve(); await accepted.promise } })
  const pending = openCommandPreferences()()
  try {
    await started.promise
    api.configureCompatibility({ ...base, openPreferences: async () => {} })
    accepted.resolve()
    await assert.rejects(pending, /no longer current/)
  } finally {
    accepted.resolve()
    await pending.catch(() => {})
  }
})

test('openCommandPreferences refuses a late provider error from a replaced owner', async () => {
  const started = Promise.withResolvers<void>(), accepted = Promise.withResolvers<void>()
  const failure = Error('Retired command provider failure')
  api.configureCompatibility({ ...base, openPreferences: async () => { started.resolve(); await accepted.promise } })
  const pending = openCommandPreferences()()
  try {
    await started.promise
    api.configureCompatibility(base)
    accepted.reject(failure)
    await assert.rejects(pending, error => error instanceof Error && /no longer current/.test(error.message) && error !== failure)
  } finally { accepted.resolve(); await pending.catch(() => {}) }
})
