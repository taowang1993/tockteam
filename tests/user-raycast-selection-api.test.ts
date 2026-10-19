import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())
const base = { native: async () => { throw Error('Native effects are prohibited') }, selection: async () => '', toast: () => {} }
afterEach(() => api.configureCompatibility(base))

test('getSelectedText preserves exact whitespace and Unicode returned by its configured provider', async () => {
  const text = '  Selected 李\n\tText  '
  let calls = 0
  api.configureCompatibility({ ...base, selection: async () => { calls++; return text } })
  assert.equal(await api.getSelectedText(), text)
  assert.equal(calls, 1)
})

test('getSelectedText accepts only nonempty well-formed text within its serialized UTF-8 bound', async () => {
  const maxAscii = 'x'.repeat(65534)
  assert.equal(Buffer.byteLength(JSON.stringify(maxAscii)), 65536)
  api.configureCompatibility({ ...base, selection: async () => maxAscii })
  assert.equal(await api.getSelectedText(), maxAscii)

  let calls = 0
  for (const invalid of ['', null, undefined, 1, {}, [], 'x'.repeat(65535), '李'.repeat(21845), '\ud800']) {
    api.configureCompatibility({ ...base, selection: async () => { calls++; return invalid as string } })
    await assert.rejects(api.getSelectedText(), /empty|invalid|oversized/i)
  }
  assert.equal(calls, 9)
})

test('getSelectedText retains its provider identity across a pending success', async () => {
  let finish!: (text: string) => void
  let started!: () => void
  const pendingProvider = new Promise<string>(resolve => { finish = resolve })
  const providerStarted = new Promise<void>(resolve => { started = resolve })
  api.configureCompatibility({ ...base, selection: () => { started(); return pendingProvider } })
  const pending = api.getSelectedText()
  await providerStarted
  api.configureCompatibility({ ...base, selection: async () => 'replacement' })
  finish('original provider result')
  await assert.rejects(pending, /no longer current/i)
})

test('getSelectedText reports provider failures unless its original owner became stale', async () => {
  api.configureCompatibility({ ...base, selection: async () => { throw Error('Selection provider refused') } })
  await assert.rejects(api.getSelectedText(), /Selection provider refused/)

  let fail!: (error: Error) => void
  let started!: () => void
  const pendingProvider = new Promise<string>((_, reject) => { fail = reject })
  const providerStarted = new Promise<void>(resolve => { started = resolve })
  api.configureCompatibility({ ...base, selection: () => { started(); return pendingProvider } })
  const pending = api.getSelectedText()
  await providerStarted
  api.configureCompatibility({ ...base, selection: async () => 'replacement' })
  fail(Error('Old provider failed'))
  await assert.rejects(pending, /no longer current/i)
})
