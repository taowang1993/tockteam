import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url)), react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())
const alerts = api as unknown as { Alert?: { ActionStyle: unknown }; AlertActionStyle?: unknown; confirmAlert?: (input: unknown) => Promise<boolean> }
const base = { native: async () => { throw Error('No native effects') }, selection: async () => '', toast: () => {} }
afterEach(() => api.configureCompatibility(base))

test('confirmation waits for the selected answer and its original callback while preserving literal text', async () => {
  assert.equal(typeof alerts.confirmAlert, 'function')
  assert.deepEqual(alerts.Alert?.ActionStyle, { Default: 'default', Cancel: 'cancel', Destructive: 'destructive' })
  assert.ok(Object.isFrozen(alerts.Alert)); assert.ok(Object.isFrozen(alerts.Alert!.ActionStyle)); assert.equal(alerts.AlertActionStyle, alerts.Alert!.ActionStyle)
  const answer = Promise.withResolvers<boolean>(), callback = Promise.withResolvers<void>(), seen: unknown[] = [], events: string[] = []
  api.configureCompatibility({ ...base, confirmAlert: async (request: unknown) => { seen.push(request); return answer.promise } } as any)
  let finished = false
  const input = { title: '  Remove 李?  ', message: 'Keep\nLiteral Text', rememberUserChoice: true, primaryAction: { title: 'Remove Item', style: 'destructive', onAction: async () => { events.push('primary'); await callback.promise } }, dismissAction: { title: 'Keep Item', onAction: () => events.push('dismiss') } }
  const pending = alerts.confirmAlert!(input).then(value => { finished = true; return value })
  input.title = 'Changed'; input.primaryAction.title = 'Changed Button'
  assert.deepEqual(seen, [{ title: '  Remove 李?  ', message: 'Keep\nLiteral Text', rememberUserChoice: true, primaryAction: { title: 'Remove Item', style: 'destructive' }, dismissAction: { title: 'Keep Item', style: 'cancel' } }])
  assert.ok(Object.isFrozen(seen[0])); assert.ok(Object.isFrozen((seen[0] as any).primaryAction))
  assert.deepEqual(events, []); await Promise.resolve(); assert.equal(finished, false)
  answer.resolve(true); await new Promise<void>(resolve => setImmediate(resolve)); assert.deepEqual(events, ['primary']); assert.equal(finished, false)
  callback.resolve(); assert.equal(await pending, true); assert.equal(finished, true)
})

test('alert icons capture the documented ImageLike data without borrowing mutable caller objects', async () => {
  const seen: any[] = []
  api.configureCompatibility({ ...base, confirmAlert: async (request: unknown) => { seen.push(request); return false } } as any)
  const icon = { source: { light: 'light.png', dark: 'dark.png' }, fallback: { light: 'sun.png', dark: 'moon.png' }, mask: 'circle', tintColor: { light: '#ffffff', dark: '#000000', adjustContrast: true } }
  assert.equal(await alerts.confirmAlert!({ title: 'Question', icon }), false)
  icon.source.dark = 'changed.png'; icon.tintColor.adjustContrast = false
  assert.deepEqual(seen[0].icon, { source: { light: 'light.png', dark: 'dark.png' }, fallback: { light: 'sun.png', dark: 'moon.png' }, mask: 'circle', tintColor: { light: '#ffffff', dark: '#000000', adjustContrast: true } })
  for (const value of [seen[0].icon, seen[0].icon.source, seen[0].icon.fallback, seen[0].icon.tintColor]) assert.ok(Object.isFrozen(value))
  await alerts.confirmAlert!({ title: 'File Icon', icon: { fileIcon: '/tmp/owned-example.txt' } })
  await alerts.confirmAlert!({ title: 'Built-in Icon', icon: 'Trash' })
  await alerts.confirmAlert!({ title: 'Optional Image Fields', icon: { source: 'asset.png', fallback: null, mask: null, tintColor: null } })
  assert.deepEqual(seen[1].icon, { fileIcon: '/tmp/owned-example.txt' }); assert.equal(seen[2].icon, 'Trash')
  let reads = 0
  const getter = Object.defineProperty({}, 'source', { enumerable: true, get() { reads++; return 'no.png' } })
  for (const value of [getter, { source: { light: 'only.png' } }, { source: 'valid.png', tintColor: { light: '#fff', dark: '#000', adjustContrast: 'true' } }, { fileIcon: '/tmp/file', path: '/tmp/other' }, { source: 'valid.png', mask: 'square' }, { source: 'valid.png', onLoad: () => {} }]) await assert.rejects(alerts.confirmAlert!({ title: 'Invalid Icon', icon: value }), /Invalid alert/i)
  assert.equal(reads, 0); assert.equal(seen.length, 4)
})

test('dismissal returns false, uses only the captured dismiss callback and supplies explicit defaults', async () => {
  const seen: unknown[] = [], events: string[] = []
  api.configureCompatibility({ ...base, confirmAlert: async (request: unknown) => { seen.push(request); return false } } as any)
  assert.equal(await alerts.confirmAlert!({ title: 'Default Question' }), false)
  assert.deepEqual(seen[0], { title: 'Default Question', message: '', primaryAction: { title: 'OK', style: 'default' }, dismissAction: { title: 'Cancel', style: 'cancel' }, rememberUserChoice: false })
  assert.equal(await alerts.confirmAlert!({ title: 'Dismiss', primaryAction: { title: 'Proceed', onAction: () => events.push('primary') }, dismissAction: { title: 'Stay Here', style: 'default', onAction: () => events.push('dismiss') } }), false)
  assert.deepEqual(events, ['dismiss'])
})

test('provider refusal, malformed answers and stale owners cannot invoke a confirmation callback', async () => {
  let callbacks = 0
  const input = { title: 'Question', primaryAction: { title: 'Continue', onAction: () => { callbacks++ } }, dismissAction: { title: 'Cancel', onAction: () => { callbacks++ } } }
  await assert.rejects(alerts.confirmAlert!(input), /not admitted|unavailable/)
  api.configureCompatibility({ ...base, confirmAlert: async () => { throw Error('Not Shown') } })
  await assert.rejects(alerts.confirmAlert!(input), /Not Shown/)
  for (const answer of [undefined, null, 0, 1, 'true', {}, []]) {
    api.configureCompatibility({ ...base, confirmAlert: async () => answer } as any)
    await assert.rejects(alerts.confirmAlert!(input), /Invalid alert answer/)
  }
  const answer = Promise.withResolvers<boolean>()
  api.configureCompatibility({ ...base, confirmAlert: () => answer.promise })
  const pending = alerts.confirmAlert!(input)
  api.configureCompatibility({ ...base, confirmAlert: async () => true }); answer.resolve(true)
  await assert.rejects(pending, /owner.*current/i); assert.equal(callbacks, 0)
})

test('confirmation awaits callback errors and rejects a callback completion that loses its owner', async () => {
  api.configureCompatibility({ ...base, confirmAlert: async () => true })
  await assert.rejects(alerts.confirmAlert!({ title: 'Question', primaryAction: { title: 'Continue', onAction: async () => { throw Error('Callback Failed') } } }), /Callback Failed/)
  const callback = Promise.withResolvers<void>(), started = Promise.withResolvers<void>()
  const pending = alerts.confirmAlert!({ title: 'Question', primaryAction: { title: 'Continue', onAction: async () => { started.resolve(); await callback.promise } } })
  await started.promise; api.configureCompatibility({ ...base, confirmAlert: async () => false }); callback.resolve()
  await assert.rejects(pending, /owner.*current/i)
})

test('alert registration and invalid input do not invoke provider or caller accessors', async () => {
  let reads = 0, calls = 0
  const original = { ...base, confirmAlert: async () => { calls++; return true } }
  api.configureCompatibility(original)
  for (const value of [Object.defineProperty({ ...base }, 'confirmAlert', { get() { reads++; return () => true } }), Object.assign(Object.create({ confirmAlert: () => true }), base), { ...base, confirmAlert: 1 }]) assert.throws(() => api.configureCompatibility(value as any), /Invalid alert provider/)
  const getter = Object.defineProperty({}, 'title', { enumerable: true, get() { reads++; return 'Never Read' } })
  for (const value of [undefined, null, [], true, { title: 1 }, { title: 'NUL\0' }, { title: '\ud800' }, getter, { title: 'Valid', rememberUserChoice: null }, { title: 'Valid', primaryAction: { title: 'Continue', onAction: 1 } }]) await assert.rejects(alerts.confirmAlert!(value), /Invalid alert/i)
  assert.equal(reads, 0); assert.equal(calls, 0)
  assert.equal(await alerts.confirmAlert!({ title: 'Original Provider Remains' }), true); assert.equal(calls, 1)
})

test('a caller proxy that replaces the owner during validation cannot open the retired provider', async () => {
  let originalCalls = 0, replacementCalls = 0
  api.configureCompatibility({ ...base, confirmAlert: async () => { originalCalls++; return true } })
  const input = new Proxy({ title: 'Original Question' }, { ownKeys(target) {
    api.configureCompatibility({ ...base, confirmAlert: async () => { replacementCalls++; return false } })
    return Reflect.ownKeys(target)
  } })
  await assert.rejects(alerts.confirmAlert!(input), /owner.*current/i)
  assert.equal(originalCalls, 0); assert.equal(replacementCalls, 0)
})
