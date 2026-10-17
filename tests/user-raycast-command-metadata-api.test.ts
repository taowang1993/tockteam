import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url)), react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())

const base = { native: async () => { throw Error('No native effects') }, selection: async () => '', toast: () => {} }
const update = (metadata: unknown): Promise<void> => {
  const method = (api as unknown as { updateCommandMetadata?: (metadata: unknown) => Promise<void> }).updateCommandMetadata
  assert.equal(typeof method, 'function', 'Public updateCommandMetadata is missing')
  return method!(metadata)
}
afterEach(() => api.configureCompatibility(base))

test('command metadata copies only subtitle string/null, preserves empty values and acknowledges its real provider', async () => {
  const seen: unknown[] = [], accepted = Promise.withResolvers<void>()
  api.configureCompatibility({ ...base, updateCommandMetadata: async (value: unknown) => { seen.push(value); await accepted.promise } } as any)
  const input = { subtitle: '  Owned 李  ' }, pending = update(input); input.subtitle = 'Changed'; let finished = false; void pending.then(() => { finished = true })
  await Promise.resolve(); assert.equal(finished, false); assert.deepEqual(seen, [{ subtitle: '  Owned 李  ' }]); assert.equal(Object.isFrozen(seen[0]), true)
  accepted.resolve(); await pending
  await update({ subtitle: '' }); await update({ subtitle: null }); await update({}); await update({ subtitle: undefined })
  assert.deepEqual(seen, [{ subtitle: '  Owned 李  ' }, { subtitle: '' }, { subtitle: null }])
})

test('invalid metadata cannot invoke accessors, coerce values, change namespace or reach its provider', async () => {
  let calls = 0, reads = 0
  api.configureCompatibility({ ...base, updateCommandMetadata: () => { calls++ } } as any)
  const getter = Object.defineProperty({}, 'subtitle', { enumerable: true, get() { reads++; return 'Never' } })
  for (const value of [null, [], 'subtitle', { subtitle: 0 }, { subtitle: false }, { subtitle: {} }, { subtitle: 'a\0b' }, { subtitle: '\ud800' }, { subtitle: '字'.repeat(171) }, { subtitle: 'x'.repeat(513) }, { subtitle: 'Safe', command: 'other' }, { subtitle: 'Safe', extensionName: 'other' }, getter, Object.create({ subtitle: 'Inherited' }), Object.defineProperty({}, 'subtitle', { value: 'Hidden' }), { [Symbol('metadata')]: 'Never' }]) await assert.rejects(async () => update(value), /Invalid command metadata/)
  assert.equal(reads, 0); assert.equal(calls, 0)
})

test('absent/refused providers and retired command owners never report success', async () => {
  api.configureCompatibility(base); await assert.rejects(async () => update({ subtitle: 'Unavailable' }), /not admitted|unsupported|unavailable/)
  api.configureCompatibility({ ...base, updateCommandMetadata: async () => { throw Error('Provider refused') } } as any); await assert.rejects(async () => update({ subtitle: 'Try' }), /Provider refused/)
  const result = Promise.withResolvers<void>(); api.configureCompatibility({ ...base, updateCommandMetadata: () => result.promise } as any)
  const pending = update({ subtitle: 'Old Owner' }); api.configureCompatibility(base); result.resolve(); await assert.rejects(pending, /no longer current/)
  let reads = 0
  for (const value of [Object.defineProperty({ ...base }, 'updateCommandMetadata', { get() { reads++; return () => {} } }), Object.assign(Object.create({ updateCommandMetadata: () => {} }), base), { ...base, updateCommandMetadata: 1 }]) assert.throws(() => api.configureCompatibility(value as any), /Invalid command metadata provider/)
  assert.equal(reads, 0)
})
