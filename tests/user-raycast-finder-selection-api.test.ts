import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())
const base = { native: async () => { throw Error('Native effects are prohibited') }, selection: async () => '', toast: () => {} }
const configure = (finderSelection?: () => unknown) => api.configureCompatibility({ ...base, ...(finderSelection ? { finderSelection } : {}) })
const getSelectedFinderItems = api.getSelectedFinderItems
afterEach(() => api.configureCompatibility(base))

test('getSelectedFinderItems returns copied path records that callers can edit', async () => {
  const source = [{ path: '/Users/tao/桌面/one.txt' }, { path: '/tmp/two' }]
  configure(async () => source)
  const result = await getSelectedFinderItems()
  assert.deepEqual(result, source)
  assert.notEqual(result, source)
  assert.notEqual(result[0], source[0])
  result[0]!.path = '/changed/by/caller'
  result.push({ path: '/caller/owned' })
  assert.deepEqual(source, [{ path: '/Users/tao/桌面/one.txt' }, { path: '/tmp/two' }])
})

test('an empty Finder selection is valid and a missing provider fails honestly', async () => {
  configure(async () => [])
  assert.deepEqual(await getSelectedFinderItems(), [])
  configure()
  await assert.rejects(getSelectedFinderItems(), /Finder selection.*unavailable|not configured|unsupported/i)
})

test('getSelectedFinderItems rejects malformed records without invoking accessors', async () => {
  let getters = 0
  const accessor = Object.defineProperty({}, 'path', { enumerable: true, get() { getters++; return '/tmp/unsafe' } })
  const invalid: unknown[] = [
    null, undefined, false, {}, 'path', [null], [{ path: 1 }], [{ path: '' }], [{ path: 'relative/file' }],
    [{ path: '/tmp/../private' }], [{ path: '/tmp//double' }], [{ path: '/tmp/./dot' }],
    [{ path: '/tmp/item', extra: true }], [accessor], [Object.assign(Object.create({ path: '/tmp/inherited' }), {})],
    [{ path: '/tmp/item', [Symbol('extra')]: true }],
  ]
  for (const value of invalid) {
    configure(async () => value)
    await assert.rejects(getSelectedFinderItems(), /Finder|selection|invalid|path/i)
  }
  assert.equal(getters, 0)
})

test('Finder result collections enforce count, per-path and encoded request bounds', async () => {
  const maximum = Array.from({ length: 256 }, (_, index) => ({ path: `/tmp/item-${index}` }))
  configure(async () => maximum)
  assert.deepEqual(await getSelectedFinderItems(), maximum)
  configure(async () => Array.from({ length: 257 }, (_, index) => ({ path: `/tmp/item-${index}` })))
  await assert.rejects(getSelectedFinderItems(), /Finder|selection|large|bound|invalid/i)
  configure(async () => [{ path: `/${'x'.repeat(4096)}` }])
  await assert.rejects(getSelectedFinderItems(), /Finder|selection|large|bound|invalid/i)
  configure(async () => [{ path: '/tmp/a' }, { path: '/tmp/a' }])
  await assert.rejects(getSelectedFinderItems(), /Finder|selection|duplicate|invalid/i)
  configure(async () => [{ path: `/tmp/${'x'.repeat(65536)}` }])
  await assert.rejects(getSelectedFinderItems(), /Finder|selection|large|bound|invalid/i)
  configure(async () => Array.from({ length: 64 }, (_, index) => ({ path: `/tmp/${index}-${'x'.repeat(1100)}` })))
  await assert.rejects(getSelectedFinderItems(), /invalid or oversized/i)
})

test('Finder selection ownership is checked after both provider success and failure', async () => {
  let finish!: (value: unknown) => void, started!: () => void
  const pending = new Promise<unknown>(resolve => { finish = resolve })
  const providerStarted = new Promise<void>(resolve => { started = resolve })
  configure(() => { started(); return pending })
  const read = getSelectedFinderItems()
  await providerStarted
  configure(async () => [{ path: '/tmp/new-owner' }])
  finish([{ path: '/tmp/old-owner' }])
  await assert.rejects(read, /no longer current/i)

  let reject!: (error: Error) => void, failedStarted!: () => void
  const failing = new Promise<unknown>((_, fail) => { reject = fail })
  const failureStarted = new Promise<void>(resolve => { failedStarted = resolve })
  configure(() => { failedStarted(); return failing })
  const oldFailure = getSelectedFinderItems()
  await failureStarted
  configure(async () => [])
  reject(Error('Old Finder provider error'))
  await assert.rejects(oldFailure, /no longer current/i)
})
