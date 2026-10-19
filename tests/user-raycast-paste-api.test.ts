import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, test } from 'node:test'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())
const base = { native: async () => { throw new Error('Native paste effects are prohibited') }, selection: async () => '', toast: () => {} }
type Compatibility = Parameters<typeof api.configureCompatibility>[0]
type NativeRequest = Parameters<Compatibility['native']>[0]
type PasteClipboard = { paste: (content: unknown) => Promise<void> }
const clipboard = api.Clipboard as unknown as PasteClipboard
type PasteActionValue = { props: { title?: string; icon?: unknown; onAction: () => Promise<void> } }
const pasteText = (api as unknown as { pasteText: (content: unknown) => Promise<void> }).pasteText
afterEach(() => api.configureCompatibility(base))

test('Clipboard.paste sends normalized text to the paste native request', async () => {
  const effects: unknown[] = []
  api.configureCompatibility({ ...base, native: async (request: NativeRequest) => { effects.push(request) } } as unknown as Compatibility)
  assert.equal(typeof clipboard.paste, 'function', 'The public Clipboard.paste operation is required')
  await clipboard.paste('Paste me 李')
  assert.deepEqual(effects, [{ kind: 'paste', clipboard: { kind: 'copy', content: { text: 'Paste me 李' }, concealed: false } }])
})

test('Clipboard.paste normalizes text, numbers, HTML and file paths to paste-only requests', async () => {
  const effects: unknown[] = []
  api.configureCompatibility({ ...base, native: async (request: NativeRequest) => { effects.push(request) } } as unknown as Compatibility)
  await clipboard.paste('plain 李')
  await clipboard.paste(42)
  await clipboard.paste({ text: 'text', html: '<p>text</p>' })
  await clipboard.paste({ html: '<p>HTML only</p>' })
  await clipboard.paste({ file: Buffer.from('relative/../paste file.txt') })
  await clipboard.paste({ file: new URL('file:///tmp/paste%20fixture.txt') })
  assert.deepEqual(effects, [
    { kind: 'paste', clipboard: { kind: 'copy', content: { text: 'plain 李' }, concealed: false } },
    { kind: 'paste', clipboard: { kind: 'copy', content: { text: '42' }, concealed: false } },
    { kind: 'paste', clipboard: { kind: 'copy', content: { text: 'text', html: '<p>text</p>' }, concealed: false } },
    { kind: 'paste', clipboard: { kind: 'copy', content: { html: '<p>HTML only</p>' }, concealed: false } },
    { kind: 'paste', clipboard: { kind: 'copy', content: { file: resolve('paste file.txt') }, concealed: false } },
    { kind: 'paste', clipboard: { kind: 'copy', content: { file: '/tmp/paste fixture.txt' }, concealed: false } },
  ])
})

test('pasteText is an alias for the same paste-only clipboard operation', async () => {
  const effects: unknown[] = []
  api.configureCompatibility({ ...base, native: async (request: NativeRequest) => { effects.push(request) } } as unknown as Compatibility)
  assert.equal(typeof pasteText, 'function')
  await pasteText('alias text')
  assert.deepEqual(effects, [{ kind: 'paste', clipboard: { kind: 'copy', content: { text: 'alias text' }, concealed: false } }])
})

test('paste snapshots bounded content before native acknowledgement and detaches callback values', async () => {
  let begin!: () => void, accept!: () => void
  const started = new Promise<void>(resolve => { begin = resolve }), accepted = new Promise<void>(resolve => { accept = resolve })
  const effects: unknown[] = [], callbacks: unknown[] = []
  api.configureCompatibility({ ...base, native: async (request: NativeRequest) => { effects.push(request); begin(); await accepted } } as unknown as Compatibility)
  const buffer = Buffer.from('/tmp/before.txt'), content = { file: buffer }
  const action = api.Action.Paste({ content, onPaste: (value: unknown) => callbacks.push(value) }) as unknown as PasteActionValue
  const pending = action.props.onAction()
  await started
  buffer.write('/tmp/after.txt'); content.file = Buffer.from('/tmp/changed.txt')
  assert.deepEqual(effects, [{ kind: 'paste', clipboard: { kind: 'copy', content: { file: '/tmp/before.txt' }, concealed: false } }])
  assert.deepEqual(callbacks, [])
  accept()
  await pending
  assert.equal(callbacks.length, 1)
  const callback = callbacks[0] as unknown as { file: Buffer }
  assert.equal(Buffer.isBuffer(callback.file), true)
  assert.equal(callback.file.toString(), '/tmp/before.txt')
  assert.notEqual(callback.file, buffer)
  assert.equal(Object.isFrozen(callback), true)
})

test('PasteAction has the public default label and clipboard icon', () => {
  const action = api.Action.Paste({ content: 'hello' }) as unknown as PasteActionValue
  assert.equal(action.props.title, 'Paste in Active App')
  assert.equal(action.props.icon, api.Icon.Clipboard)
  assert.equal(api.PasteAction, api.Action.Paste)
})

test('PasteAction preserves a detached URL PathLike for its accepted callback', async () => {
  const url = new URL('file:///tmp/paste%20callback.txt'), callbacks: unknown[] = [], effects: unknown[] = []
  api.configureCompatibility({ ...base, native: async (request: NativeRequest) => { effects.push(request) } } as unknown as Compatibility)
  const action = api.PasteAction({ content: { file: url }, onPaste: (value: unknown) => callbacks.push(value) }) as unknown as PasteActionValue
  await action.props.onAction()
  assert.deepEqual(effects, [{ kind: 'paste', clipboard: { kind: 'copy', content: { file: '/tmp/paste callback.txt' }, concealed: false } }])
  const callback = callbacks[0] as { file: URL }
  assert.equal(callback.file instanceof URL, true)
  assert.equal(callback.file.href, url.href)
  assert.notEqual(callback.file, url)
})

test('paste rejects wrong arity and invalid or oversized content before native publication', async () => {
  let calls = 0, getters = 0
  api.configureCompatibility({ ...base, native: async () => { calls++ } } as unknown as Compatibility)
  const method = clipboard.paste as unknown as (...args: unknown[]) => Promise<void>
  await assert.rejects(method(), /paste.*argument|accepts.*one/i)
  await assert.rejects(method('one', 'two'), /paste.*argument|accepts.*one/i)
  const accessor = Object.defineProperty({}, 'text', { enumerable: true, get() { getters++; return 'unsafe' } })
  const inherited = Object.assign(Object.create({ text: 'inherited' }), {})
  const duplicate = new Proxy({ text: 'duplicate' }, { ownKeys() { return ['text', 'text'] } })
  for (const value of [null, undefined, false, {}, [], NaN, Infinity, { text: 'a', file: '/tmp/file' }, { text: 'ok', extra: true }, { text: 'ok', [Symbol('extra')]: true }, accessor, inherited, duplicate, { text: '\ud800' }, { file: 'https://invalid.example/file' }, { file: 'x'.repeat(4097) }, { text: 'x'.repeat(131073) }]) {
    await assert.rejects(clipboard.paste(value))
  }
  assert.equal(calls, 0)
  assert.equal(getters, 0)
})

test('PasteAction callbacks require an accepted effect and the same compatibility owner', async () => {
  const callbacks: unknown[] = []
  api.configureCompatibility({ ...base, native: (async () => false) as unknown as Compatibility['native'] } as unknown as Compatibility)
  const refused = api.Action.Paste({ content: { text: 'refused' }, onPaste: (value: unknown) => callbacks.push(value) }) as unknown as PasteActionValue
  await assert.rejects(refused.props.onAction(), /accept|paste|clipboard|refus/i)
  assert.equal(callbacks.length, 0)

  api.configureCompatibility({ ...base, native: async () => { throw Error('Paste refused by the Host') } } as unknown as Compatibility)
  const failed = api.Action.Paste({ content: 'throwing refusal', onPaste: (value: unknown) => callbacks.push(value) }) as unknown as PasteActionValue
  await assert.rejects(failed.props.onAction(), /Paste refused/)
  assert.equal(callbacks.length, 0)

  let finish!: () => void, started!: () => void
  const began = new Promise<void>(resolve => { started = resolve })
  api.configureCompatibility({ ...base, native: () => new Promise<void>(resolve => { finish = resolve; started() }) } as unknown as Compatibility)
  const stale = api.Action.Paste({ content: { text: 'old owner' }, onPaste: (value: unknown) => callbacks.push(value) }) as unknown as PasteActionValue
  const pending = stale.props.onAction()
  await began
  api.configureCompatibility({ ...base, native: async () => {} } as unknown as Compatibility)
  finish()
  await assert.rejects(pending, /paste|owner|current/i)
  assert.deepEqual(callbacks, [])
})

for (const [name, makeAction, content] of [['Paste', api.Action.Paste, { text: 'old action' }], ['Structured Copy', api.Action.CopyToClipboard, { text: 'old action' }], ['Plain Copy', api.Action.CopyToClipboard, 'old action']] as const) test(`${name} rechecks its owner at callback publication after the native write settles`, async () => {
  let callbacks = 0
  api.configureCompatibility({ ...base, native: () => Promise.resolve().then(() => {
    queueMicrotask(() => queueMicrotask(() => api.configureCompatibility({ ...base, native: async () => {} } as Compatibility)))
  }) } as Compatibility)
  const action = makeAction({ content, onPaste: () => { callbacks++ }, onCopy: () => { callbacks++ } }) as unknown as PasteActionValue
  await assert.rejects(action.props.onAction(), /owner|current/i)
  assert.equal(callbacks, 0)
})
