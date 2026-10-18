import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { afterEach, test } from 'node:test'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())
const base = { native: async () => { throw Error('Native effects prohibited') }, selection: async () => '', toast: () => {} }
type Configure = Parameters<typeof api.configureCompatibility>[0]
afterEach(() => api.configureCompatibility(base))

test('closeMainWindow waits for its captured provider with immutable default options', async () => {
  const accepted = Promise.withResolvers<void>(), started = Promise.withResolvers<void>()
  let received: unknown, finished = false
  const configured = { ...base, closeMainWindow: async (options: unknown) => { received = options; started.resolve(); await accepted.promise } }
  api.configureCompatibility(configured as unknown as Configure)
  const close = api.closeMainWindow as unknown as (...args: unknown[]) => Promise<void>
  const pending = close()
  try {
    assert.ok(pending instanceof Promise)
    await started.promise
    assert.deepEqual(received, { clearRootSearch: false, popToRootType: 'default' })
    assert.equal(Object.isFrozen(received), true)
    void pending.then(() => { finished = true })
    await Promise.resolve()
    assert.equal(finished, false)
    accepted.resolve(); await pending
    assert.equal(finished, true)
  } finally { accepted.resolve(); await pending.catch(() => {}) }
})

test('closeMainWindow snapshots options and accepts only one plain data argument', async () => {
  const seen: unknown[] = []
  api.configureCompatibility({ ...base, closeMainWindow: (options: unknown) => { seen.push(options) } } as unknown as Configure)
  const close = api.closeMainWindow as unknown as (...args: unknown[]) => Promise<void>
  const input = { clearRootSearch: true, popToRootType: 'suspended' }
  const work = close(input)
  input.clearRootSearch = false
  await work
  assert.deepEqual(seen, [{ clearRootSearch: true, popToRootType: 'suspended' }])
  assert.equal(Object.isFrozen(seen[0]), true)
  for (const invalid of [null, [], Object.assign(Object.create({ clearRootSearch: true }), { popToRootType: 'default' }),
    Object.defineProperty({ clearRootSearch: false, popToRootType: 'default' }, 'unused', { value: 1 }),
    { clearRootSearch: 1, popToRootType: 'default' }, { clearRootSearch: false, popToRootType: 'other' },
    Object.defineProperty({}, 'clearRootSearch', { enumerable: true, get() { throw Error('getter invoked') } }),
  ]) await assert.rejects(close(invalid), /options|invalid|argument/i)
  await assert.rejects(close(input, 'extra'), /one argument|arguments/i)
  assert.equal(seen.length, 1)
})

test('closeMainWindow rejects unavailable providers and preserves legitimate provider failure', async () => {
  const close = api.closeMainWindow as unknown as () => Promise<void>
  api.configureCompatibility(base)
  await assert.rejects(close(), /not admitted|unavailable|unsupported/i)
  const failure = Error('Window close refused')
  api.configureCompatibility({ ...base, closeMainWindow: async () => { throw failure } } as unknown as Configure)
  await assert.rejects(close(), error => error === failure)
})

test('invalid provider descriptors neither invoke getters nor replace an accepted provider', async () => {
  const started = Promise.withResolvers<void>(), accepted = Promise.withResolvers<void>()
  let calls = 0, getterCalls = 0
  api.configureCompatibility({ ...base, closeMainWindow: async () => { calls++; started.resolve(); await accepted.promise } } as unknown as Configure)
  const pending = (api.closeMainWindow as unknown as () => Promise<void>)()
  try {
    await started.promise
    const getter = Object.defineProperty({ ...base }, 'closeMainWindow', { enumerable: true, get() { getterCalls++; return () => {} } })
    const inherited = Object.assign(Object.create({ closeMainWindow: () => {} }), base)
    for (const invalid of [getter, inherited, { ...base, closeMainWindow: 1 }]) {
      assert.throws(() => api.configureCompatibility(invalid as unknown as Configure), /Invalid.*provider/i)
    }
    assert.equal(getterCalls, 0)
    accepted.resolve(); await pending
    await (api.closeMainWindow as unknown as () => Promise<void>)()
    assert.equal(calls, 2)
  } finally { accepted.resolve(); await pending.catch(() => {}) }
})

test('replaced owners cannot report completion from either provider outcome', async () => {
  for (const rejects of [false, true]) {
    const started = Promise.withResolvers<void>(), accepted = Promise.withResolvers<void>()
    api.configureCompatibility({ ...base, closeMainWindow: async () => { started.resolve(); await accepted.promise; if (rejects) throw Error('late provider rejection') } } as unknown as Configure)
    const pending = (api.closeMainWindow as unknown as () => Promise<void>)()
    try {
      await started.promise
      api.configureCompatibility({ ...base, closeMainWindow: () => {} } as unknown as Configure)
      accepted.resolve()
      await assert.rejects(pending, /no longer current|owner.*changed/i)
    } finally { accepted.resolve(); await pending.catch(() => {}) }
  }
})

test('option inspection cannot retarget the close request to a replacement owner', async () => {
  let calls = 0
  api.configureCompatibility({ ...base, closeMainWindow: () => { calls++ } } as unknown as Configure)
  const options = new Proxy({}, { getPrototypeOf: () => {
    api.configureCompatibility({ ...base, closeMainWindow: () => { calls++ } } as unknown as Configure)
    return Object.prototype
  } })
  await assert.rejects((api.closeMainWindow as unknown as (value: unknown) => Promise<void>)(options), /no longer current|owner.*changed/i)
  assert.equal(calls, 0, 'Neither the original nor the replacement provider receives a retargeted call')
})
