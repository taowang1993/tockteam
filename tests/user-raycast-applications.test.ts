import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { resolve } from 'node:path'
import type { PathLike } from 'node:fs'
import { MAX_USER_RAYCAST_APPLICATIONS, MAX_USER_RAYCAST_APPLICATION_BYTES } from '../src/user-raycast-contract.ts'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())
const prohibited = async (): Promise<never> => { throw Error('Native effects, selection and OS access are prohibited') }
const base = { native: prohibited, selection: prohibited, toast: () => { throw Error('Feedback is prohibited') } }

test('getApplications returns installed application metadata through the read provider, not a native effect', async () => {
  assert.equal(typeof api.getApplications, 'function', 'The documented application lookup API is required')
  const metadata = { name: 'Cobalt', path: '/fixture/Applications/Cobalt.app', localizedName: 'Cobalt Local', bundleId: 'com.example.cobalt', windowsAppId: 'example!Cobalt' }
  api.configureCompatibility({ ...base, applicationLookup: async (request: { kind: string }) => {
    assert.deepEqual(request, { kind: 'all' })
    return [metadata]
  } })
  assert.deepEqual(await api.getApplications(), [metadata])
})

type Provider = NonNullable<Parameters<typeof api.configureCompatibility>[0]['applicationLookup']>
const app = { name: 'Cobalt', path: '/fixture/Applications/Cobalt.app', bundleId: 'com.example.cobalt' }
const configure = (provider?: Provider): void => api.configureCompatibility({ ...base, ...(provider === undefined ? {} : { applicationLookup: provider }) })
afterEach(() => configure())

test('default application lookup returns complete metadata, not an empty or guessed name', async () => {
  assert.equal(typeof api.getDefaultApplication, 'function', 'The documented default application API is required')
  configure(async request => { assert.deepEqual(request, { kind: 'default', path: '/fixture/Document.md' }); return app })
  assert.deepEqual(await api.getDefaultApplication('/fixture/Document.md'), app)
})

test('frontmost application lookup returns complete metadata, not an empty or guessed name', async () => {
  assert.equal(typeof api.getFrontmostApplication, 'function', 'The documented frontmost application API is required')
  configure(async request => { assert.deepEqual(request, { kind: 'frontmost' }); return app })
  assert.deepEqual(await api.getFrontmostApplication(), app)
})

for (const [label, input] of [
  ['relative string', './Fixture #1.md'],
  ['relative filename with a colon', 'https:Fixture Notes.md'],
  ['file URL', new URL('file:///fixture/Fixture%20%231.md')],
  ['UTF-8 Buffer', Buffer.from('/fixture/字 #1.md')],
] as const) test(`application lookup privately canonicalizes a ${label}`, async () => {
  const expected = typeof input === 'string' ? resolve(input) : input instanceof URL ? '/fixture/Fixture #1.md' : input.toString('utf8')
  const requests: unknown[] = []
  configure(async request => { assert.equal(Object.isFrozen(request), true); requests.push(request); return request.kind === 'default' ? app : [app] })
  assert.deepEqual(await api.getApplications(input), [app])
  assert.deepEqual(await api.getDefaultApplication(input), app)
  assert.deepEqual(requests, [{ kind: 'suitable', path: expected }, { kind: 'default', path: expected }])
})

test('application lookups send web URLs as canonical URL targets through the read provider', async () => {
  const original = 'HTTPS://EXAMPLE.INVALID:443/entry?fixture=one#section'
  const url = 'https://example.invalid/entry?fixture=one#section'
  const requests: unknown[] = []
  configure(async request => {
    assert.equal(Object.isFrozen(request), true)
    requests.push(request)
    return request.kind === 'default' ? app : [app]
  })
  assert.deepEqual(await api.getApplications(original), [app])
  assert.deepEqual(requests, [{ kind: 'suitable', url }])
  assert.deepEqual(await api.getApplications(Buffer.from(original)), [app])
  assert.deepEqual(await api.getDefaultApplication(new URL(original)), app)
  assert.deepEqual(requests, [{ kind: 'suitable', url }, { kind: 'suitable', url }, { kind: 'default', url }])
})

test('application results and optional metadata are fresh data on every read', async () => {
  const supplied = { ...app, localizedName: 'Cobalt Local', windowsAppId: 'example!Cobalt' }, collection = [supplied]
  configure(async request => request.kind === 'all' ? collection : supplied)
  const first = await api.getApplications(), second = await api.getApplications(), direct = await api.getFrontmostApplication()
  assert.notEqual(first, collection); assert.notEqual(first, second); assert.notEqual(first[0], supplied); assert.notEqual(first[0], second[0]); assert.notEqual(direct, supplied)
  first[0]!.name = 'Changed'; first.splice(0); direct.path = '/fixture/Changed.app'
  assert.deepEqual(await api.getApplications(), collection)
  assert.deepEqual(await api.getDefaultApplication('/fixture/Document.md'), supplied)
  const nullPrototype = Object.assign(Object.create(null), app, { localizedName: undefined })
  configure(async () => [nullPrototype])
  assert.deepEqual(await api.getApplications(), [app])
})

test('empty application lists succeed but missing default and frontmost applications reject', async () => {
  configure(async () => [])
  assert.deepEqual(await api.getApplications(), []); assert.deepEqual(await api.getApplications('/fixture/Document.md'), [])
  for (const missing of [null, undefined]) {
    configure(async () => missing)
    await assert.rejects(api.getDefaultApplication('/fixture/Document.md'), /No default application/)
    await assert.rejects(api.getFrontmostApplication(), /No frontmost application/)
  }
})

test('unavailable or refusing providers never pretend to return apps', async () => {
  configure()
  await assert.rejects(api.getApplications(), /not admitted/)
  await assert.rejects(api.getDefaultApplication('/fixture/Document.md'), /not admitted/)
  await assert.rejects(api.getFrontmostApplication(), /not admitted/)
  const refusal = Error('Fixture application lookup refused')
  configure(async () => { throw refusal })
  await assert.rejects(api.getApplications(), error => error === refusal)
  await assert.rejects(api.getDefaultApplication('/fixture/Document.md'), error => error === refusal)
  await assert.rejects(api.getFrontmostApplication(), error => error === refusal)
})

test('invalid, lossy and oversized paths reject before the read provider is called', async () => {
  let calls = 0
  configure(async () => { calls++; return app })
  const invalid: unknown[] = ['', 42, null, {}, [], '/fixture/a\0b', '/fixture/\ud800', '/'+ '字'.repeat(1366), '/'+ './'.repeat(2100)+'Document.md',
    Buffer.from([0xff]), Buffer.alloc(4097, 46), new URL('ftp://example.invalid/file'), new URL('file://remote.invalid/file'),
    ' https://example.invalid/file', 'https:/example.invalid/file', String.raw`https:\example.invalid\file`, 'https://user:secret@example.invalid/file',
    'https://example.invalid/' + '字'.repeat(500), Buffer.concat([Buffer.from('https://example.invalid/'), Buffer.from([0xff])])]
  for (const input of invalid) {
    await assert.rejects(api.getApplications(input as PathLike))
    await assert.rejects(api.getDefaultApplication(input as PathLike))
  }
  await assert.rejects(api.getDefaultApplication(undefined as unknown as PathLike))
  assert.equal(calls, 0)
})

test('mutable Buffer and URL inputs cannot change an in-flight application request', async () => {
  for (const input of [Buffer.from('/fixture/Document.md'), new URL('file:///fixture/Document.md')]) {
    let release!: (value: unknown) => void
    const requests: unknown[] = []
    configure(async request => { requests.push(request); return new Promise(resolve => { release = resolve }) })
    const pending = api.getApplications(input)
    if (Buffer.isBuffer(input)) input.fill(46); else input.pathname = '/fixture/Changed.md'
    release([app]); assert.deepEqual(await pending, [app])
    assert.deepEqual(requests, [{ kind: 'suitable', path: '/fixture/Document.md' }])
  }
})

for (const [label, malformed] of [
  ['missing name', { path: app.path }], ['missing path', { name: app.name }],
  ['relative path', { ...app, path: 'Cobalt.app' }], ['noncanonical path', { ...app, path: '/fixture/../Cobalt.app' }],
  ['not an application bundle', { ...app, path: '/fixture/Document.md' }], ['empty name', { ...app, name: '' }],
  ['invalid Unicode', { ...app, name: '\ud800' }], ['oversized name', { ...app, name: '字'.repeat(86) }],
  ['invalid bundle ID', { ...app, bundleId: 'not an identifier' }], ['invalid optional metadata', { ...app, localizedName: null }],
  ['extra dispatch data', { ...app, args: ['unsafe'] }], ['custom prototype', Object.assign(Object.create({ inherited: true }), app)],
  ['symbol data', { ...app, [Symbol('private')]: true }], ['array object', [app.name, app.path]],
] as const) test(`malformed application metadata with ${label} is refused for every lookup`, async () => {
  configure(async request => request.kind === 'all' ? [malformed] : malformed)
  await assert.rejects(api.getApplications(), /invalid|oversized/)
  await assert.rejects(api.getDefaultApplication('/fixture/Document.md'), /invalid|oversized/)
  await assert.rejects(api.getFrontmostApplication(), /invalid|oversized/)
})

test('application result and array getters are rejected without being invoked', async () => {
  let reads = 0
  for (const field of ['name', 'path', 'localizedName']) {
    const supplied = { ...app }
    Object.defineProperty(supplied, field, { enumerable: true, get() { reads++; return field === 'path' ? app.path : app.name } })
    configure(async request => request.kind === 'all' ? [supplied] : supplied)
    await assert.rejects(api.getApplications(), /invalid/)
    await assert.rejects(api.getFrontmostApplication(), /invalid/)
  }
  const list = [app]
  Object.defineProperty(list, '0', { get() { reads++; return app } })
  configure(async () => list); await assert.rejects(api.getApplications(), /invalid/)
  assert.equal(reads, 0)
})

test('malformed or oversized collections reject instead of truncating or running serializers', async () => {
  let serialized = 0
  const extra = [app]; Object.assign(extra, { toJSON: () => { serialized++; return [] } })
  const symbol = [app]; Object.defineProperty(symbol, Symbol.iterator, { value: () => { throw Error('Must not iterate') } })
  const prototype = [app]; Object.setPrototypeOf(prototype, {})
  const large = Array.from({ length: 20 }, (_, index) => ({ name: 'Cobalt', path: '/'+ 'a'.repeat(3990)+index+'.app' }))
  assert.ok(Buffer.byteLength(JSON.stringify(large)) > MAX_USER_RAYCAST_APPLICATION_BYTES)
  for (const invalid of [null, undefined, {}, app, new Array(1), extra, symbol, prototype, Array(MAX_USER_RAYCAST_APPLICATIONS + 1).fill(app), large]) {
    configure(async () => invalid); await assert.rejects(api.getApplications(), /invalid|oversized/)
  }
  assert.equal(serialized, 0)
  const valid = { ...app, name: '字'.repeat(85) }
  configure(async () => [valid]); assert.deepEqual(await api.getApplications(), [valid])
})

test('reconfiguration retires pending results and pending failures even when the same provider object is reused', async () => {
  for (const fail of [false, true]) {
    let release!: (value?: unknown) => void
    const configuration = { ...base, applicationLookup: async () => new Promise((resolve, reject) => { release = fail ? reject : resolve }) }
    api.configureCompatibility(configuration)
    const pending = api.getApplications()
    api.configureCompatibility(configuration)
    release(fail ? Error('Retired provider diagnostics') : [app])
    await assert.rejects(pending, /no longer current/)
  }
})

test('rejected provider configuration leaves the previous lookup owner and delegates intact', async () => {
  let release!: (value: unknown) => void, reads = 0
  configure(async () => new Promise(resolve => { release = resolve }))
  const pending = api.getApplications()
  const accessor = { ...base }
  Object.defineProperty(accessor, 'applicationLookup', { get() { reads++; return async () => [] } })
  assert.throws(() => api.configureCompatibility(accessor), /Invalid application lookup provider/)
  const inherited = Object.assign(Object.create({ applicationLookup: async () => [] }), base)
  assert.throws(() => api.configureCompatibility(inherited), /Invalid application lookup provider/)
  assert.throws(() => api.configureCompatibility({ ...base, applicationLookup: 1 as unknown as Provider }), /Invalid application lookup provider/)
  release([app]); assert.deepEqual(await pending, [app]); assert.equal(reads, 0)
})
