import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url)), react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())
const hudApi = api as unknown as { PopToRootType?: unknown; showHUD: (title: unknown, options?: unknown) => Promise<void> }
const base = { native: async () => { throw Error('No native effects') }, selection: async () => '', toast: () => {} }
type Options = Readonly<{ clearRootSearch: boolean; popToRootType: 'default' | 'immediate' | 'suspended' }>
const configure = (hud?: (title: string, options: Options) => void | Promise<void>) => api.configureCompatibility({ ...base, hud } as any)
afterEach(() => api.configureCompatibility(base))

test('HUD exposes exact close behavior values and snapshots explicit options without changing title text', async () => {
  assert.deepEqual(hudApi.PopToRootType, { Default: 'default', Immediate: 'immediate', Suspended: 'suspended' })
  assert.ok(Object.isFrozen(hudApi.PopToRootType))
  const seen: unknown[] = [], hold = Promise.withResolvers<void>()
  configure(async (title, options) => { seen.push({ title, options }); assert.ok(Object.isFrozen(options)); await hold.promise })
  const input = { clearRootSearch: true, popToRootType: 'suspended' }, pending = hudApi.showHUD('  Saved 李  ', input)
  input.clearRootSearch = false; input.popToRootType = 'immediate'
  assert.deepEqual(seen, [{ title: '  Saved 李  ', options: { clearRootSearch: true, popToRootType: 'suspended' } }])
  hold.resolve(); await pending
  await hudApi.showHUD(''); await hudApi.showHUD('Default', { clearRootSearch: undefined, popToRootType: undefined })
  await hudApi.showHUD('Immediate', { popToRootType: 'immediate' })
  assert.deepEqual(seen.slice(1), [
    { title: '', options: { clearRootSearch: false, popToRootType: 'default' } },
    { title: 'Default', options: { clearRootSearch: false, popToRootType: 'default' } },
    { title: 'Immediate', options: { clearRootSearch: false, popToRootType: 'immediate' } },
  ])
})

test('showHUD waits for the captured presentation provider and propagates refusal', async () => {
  const shown = Promise.withResolvers<void>(), started = Promise.withResolvers<void>()
  configure(async () => { started.resolve(); await shown.promise })
  let finished = false
  const pending = hudApi.showHUD('Wait for Presentation').then(() => { finished = true })
  await started.promise; await Promise.resolve(); assert.equal(finished, false)
  shown.resolve(); await pending; assert.equal(finished, true)
  configure(async () => { throw Error('HUD Not Shown') })
  await assert.rejects(hudApi.showHUD('Refused'), /HUD Not Shown/)
})

test('invalid HUD titles and options never reach a provider or invoke input accessors', async () => {
  let calls = 0, reads = 0
  configure(() => { calls++ })
  for (const title of [undefined, null, 42, {}, ['Title'], 'x'.repeat(513), 'a\0b', '\ud800']) await assert.rejects(hudApi.showHUD(title), /Invalid.*HUD/i)
  const getter = Object.defineProperty({}, 'clearRootSearch', { enumerable: true, get() { reads++; return true } })
  for (const options of [null, [], true, 'default', { clearRootSearch: null }, { clearRootSearch: 'true' }, { popToRootType: null }, { popToRootType: 'Default' }, { popToRootType: 0 }, { clearRootSearch: true, owner: 1 }, getter, Object.create({ popToRootType: 'immediate' }), Object.defineProperty({}, 'clearRootSearch', { value: true }), { [Symbol('options')]: true }]) await assert.rejects(hudApi.showHUD('Safe Title', options), /Invalid.*HUD/i)
  assert.equal(reads, 0); assert.equal(calls, 0)
})

test('HUD provider registration and completion cannot borrow a replacement owner', async () => {
  configure(); await assert.rejects(hudApi.showHUD('Unavailable'), /not admitted|unavailable/)
  const shown = Promise.withResolvers<void>(); configure(() => shown.promise)
  const pending = hudApi.showHUD('Original Owner'); configure(() => {})
  shown.resolve(); await assert.rejects(pending, /no longer current|owner/i)
  let reads = 0
  for (const value of [Object.defineProperty({ ...base }, 'hud', { get() { reads++; return () => {} } }), Object.assign(Object.create({ hud: () => {} }), base), { ...base, hud: 1 }]) assert.throws(() => api.configureCompatibility(value as any), /Invalid HUD provider/)
  assert.equal(reads, 0)
})
