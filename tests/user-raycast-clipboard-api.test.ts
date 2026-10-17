import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { afterEach, test } from 'node:test'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())
type ReadOptions = { offset?: number | undefined }
type Content = { text: string; file?: string; html?: string }
const clipboard = api.Clipboard as unknown as { read: (options?: ReadOptions) => Promise<Content>; readText: (options?: ReadOptions) => Promise<string | undefined> }
const prohibited = async (): Promise<never> => { throw new Error('Native mutation/selection is prohibited') }
const base = { native: prohibited, selection: prohibited, toast: () => { throw new Error('Feedback is prohibited') } }
type Configuration = Parameters<typeof api.configureCompatibility>[0] & { clipboardRead?: (request: Readonly<{ kind: 'content' | 'text' }>) => unknown }
const configure = (provider?: Configuration['clipboardRead']) => api.configureCompatibility({ ...base, clipboardRead: provider } as Configuration)
afterEach(() => api.configureCompatibility(base))

test('Clipboard reads plain text and inert HTML/file data without borrowing a native action', async () => {
  assert.equal(typeof clipboard.read, 'function', 'The public Clipboard.read operation is required')
  assert.equal(typeof clipboard.readText, 'function', 'The public Clipboard.readText operation is required')
  const requests: object[] = [], supplied = { text: 'Fixture 字\nText', html: '<script>inert()</script><p>Fixture</p>', file: '/fixture/Note #1.md' }
  configure(request => { assert.equal(Object.isFrozen(request), true); requests.push(request); return request.kind === 'content' ? supplied : supplied.text })
  const result = await clipboard.read(), text = await clipboard.readText({ offset: 0 })
  assert.deepEqual(result, supplied); assert.equal(text, supplied.text)
  supplied.text = 'Changed after reply'
  assert.equal(result.text, 'Fixture 字\nText'); assert.notEqual(result, supplied)
  assert.deepEqual(requests, [{ kind: 'content' }, { kind: 'text' }])
})

test('an empty clipboard and an absent text format remain distinct truthful results', async () => {
  configure(request => request.kind === 'content' ? { text: '' } : null)
  assert.deepEqual(await clipboard.read({}), { text: '' }); assert.equal(await clipboard.readText(), undefined)
  configure(() => '')
  assert.equal(await clipboard.readText({ offset: undefined }), '')
})

test('invalid read options and unavailable history never reach a clipboard provider or execute getters', async () => {
  let calls = 0, getters = 0
  configure(() => { calls++; return { text: 'Private' } })
  const accessor = Object.defineProperty({}, 'offset', { enumerable: true, get() { getters++; return 0 } })
  const hidden = Object.defineProperty({}, 'offset', { value: 0 })
  const invalid = [null, 0, '0', [], { extra: true }, { [Symbol('offset')]: 0 }, accessor, hidden, Object.create({ offset: 0 }),
    ...[-1, 6, 0.5, NaN, Infinity, '0', false, null].map(offset => ({ offset }))]
  for (const options of invalid) {
    await assert.rejects(clipboard.read(options as ReadOptions), /Invalid Clipboard read options/)
    await assert.rejects(clipboard.readText(options as ReadOptions), /Invalid Clipboard read options/)
  }
  for (const offset of [1, 2, 3, 4, 5]) await assert.rejects(clipboard.read({ offset }), /Clipboard history is unavailable/)
  assert.equal(calls, 0); assert.equal(getters, 0)
})

test('invalid content is never converted, truncated, evaluated or accepted through provider getters', async () => {
  let getters = 0
  const accessor = Object.defineProperty({}, 'text', { enumerable: true, get() { getters++; return 'Unsafe' } })
  const hidden = Object.defineProperty({}, 'text', { value: 'Hidden' })
  for (const result of [null, undefined, '', [], {}, accessor, hidden, Object.create({ text: 'Inherited' }), { text: 'OK', extra: true },
    { text: 'OK', [Symbol('extra')]: true }, { text: 1 }, { text: '\ud800' }, { text: 'OK', html: undefined },
    { text: 'OK', html: 1 }, { text: 'OK', file: 'relative' }, { text: 'OK', file: '/x\0y' }, { text: 'OK', toJSON: () => ({ text: 'Replacement' }) }]) {
    configure(() => result)
    await assert.rejects(clipboard.read(), /invalid or oversized/)
  }
  for (const result of [undefined, 1, {}, ['Text'], '\ud800']) {
    configure(() => result)
    await assert.rejects(clipboard.readText(), /invalid or oversized/)
  }
  assert.equal(getters, 0)
})

test('clipboard replies obey a cumulative encoded 64 KiB bound without losing Unicode or escaping', async () => {
  const limit = 65536, overhead = Buffer.byteLength(JSON.stringify({ text: '' })), text = 'x'.repeat(limit - overhead)
  configure(() => ({ text }))
  assert.deepEqual(await clipboard.read(), { text })
  for (const result of [{ text: text+'x' }, { text, html: '' }, { text: '字'.repeat(21846) }, { text: '\0'.repeat(10923) }]) {
    configure(() => result)
    await assert.rejects(clipboard.read(), /invalid or oversized/)
  }
  const escaped = '"'.repeat(32767)
  assert.equal(Buffer.byteLength(JSON.stringify(escaped)), limit)
  configure(() => escaped); assert.equal(await clipboard.readText(), escaped)
  configure(() => escaped+'"'); await assert.rejects(clipboard.readText(), /invalid or oversized/)
})

test('missing and refused providers reject honestly and leave a subsequent read usable', async () => {
  configure()
  await assert.rejects(clipboard.read(), /unavailable/); await assert.rejects(clipboard.readText(), /unavailable/)
  configure(async () => { throw new Error('Fixture clipboard unavailable') })
  await assert.rejects(clipboard.read(), /^Error: Fixture clipboard unavailable$/)
  configure(() => ({ text: 'Recovered' })); assert.deepEqual(await clipboard.read(), { text: 'Recovered' })
})

test('provider setup rejects inherited, accessor or non-callable readers without replacing a valid delegate', async () => {
  let getters = 0
  configure(() => 'Original')
  const getter = Object.defineProperty({ ...base }, 'clipboardRead', { get() { getters++; return () => 'Wrong' } })
  for (const config of [getter, Object.assign(Object.create({ clipboardRead: () => 'Wrong' }), base), { ...base, clipboardRead: 1 }]) {
    assert.throws(() => api.configureCompatibility(config as Configuration), /Invalid Clipboard read provider/)
    assert.equal(await clipboard.readText(), 'Original')
  }
  const config: Configuration = { ...base, clipboardRead: () => 'Captured' }
  api.configureCompatibility(config); config.clipboardRead = () => 'Replaced'
  assert.equal(await clipboard.readText(), 'Captured'); assert.equal(getters, 0)
})

test('late clipboard success and failure cannot borrow a replacement command owner', async () => {
  for (const refused of [false, true]) {
    let resolve!: (value: unknown) => void, reject!: (reason: Error) => void
    configure(() => new Promise((yes, no) => { resolve = yes; reject = no }))
    const pending = clipboard.read().then(value => ({ value }), error => ({ error: String(error) }))
    configure(() => ({ text: 'New Owner' }))
    if (refused) reject(new Error('Old provider failure')); else resolve({ text: 'Old Owner' })
    assert.match((await pending as { error?: string }).error!, /no longer current/)
    assert.deepEqual(await clipboard.read(), { text: 'New Owner' })
  }
})

test('an owner retired during reply validation cannot publish clipboard data', async () => {
  const result = new Proxy({ text: 'Old Owner' }, { ownKeys(target) { configure(() => ({ text: 'New Owner' })); return Reflect.ownKeys(target) } })
  configure(() => result)
  await assert.rejects(clipboard.read(), /no longer current/)
  assert.deepEqual(await clipboard.read(), { text: 'New Owner' })
})
