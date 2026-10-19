import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, test } from 'node:test'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())
const base = { native: async () => { throw new Error('Native clipboard mutation is not configured') }, selection: async () => '', toast: () => {} }
type ClipboardWrites = { clear: () => Promise<void>; copy: (content: unknown, options?: unknown) => Promise<void> }
const clipboard = api.Clipboard as unknown as ClipboardWrites
type Compatibility = Parameters<typeof api.configureCompatibility>[0]
const configureNative = (native: Compatibility['native']) => api.configureCompatibility({ ...base, native })
afterEach(() => api.configureCompatibility(base))

test('Clipboard.clear emits the canonical clear clipboard request', async () => {
  const effects: unknown[] = []
  api.configureCompatibility({ ...base, native: async request => { effects.push(request) } })
  assert.equal(typeof clipboard.clear, 'function', 'The public Clipboard.clear operation is required')
  await clipboard.clear()
  assert.deepEqual(effects, [{ kind: 'clipboard', clipboard: { kind: 'clear' } }])
})

test('Clipboard.copy keeps legacy strings and normalizes structured text, files, numbers and concealed options', async () => {
  const effects: unknown[] = []
  configureNative(async request => { effects.push(request) })
  await clipboard.copy('legacy plain text')
  await clipboard.copy(42)
  await clipboard.copy({ html: '<p>HTML only</p>' })
  await clipboard.copy({ text: 'Text 字', html: '<p>Text 字</p>' }, { transient: true })
  await clipboard.copy({ file: Buffer.from('relative/../fixture file.txt') }, { concealed: false, transient: true })
  await clipboard.copy({ file: new URL('file:///tmp/clipboard%20fixture.txt') })
  assert.deepEqual(effects, [
    { kind: 'copy', text: 'legacy plain text' },
    { kind: 'clipboard', clipboard: { kind: 'copy', content: { text: '42' }, concealed: false } },
    { kind: 'clipboard', clipboard: { kind: 'copy', content: { html: '<p>HTML only</p>' }, concealed: false } },
    { kind: 'clipboard', clipboard: { kind: 'copy', content: { text: 'Text 字', html: '<p>Text 字</p>' }, concealed: true } },
    { kind: 'clipboard', clipboard: { kind: 'copy', content: { file: resolve('fixture file.txt') }, concealed: false } },
    { kind: 'clipboard', clipboard: { kind: 'copy', content: { file: '/tmp/clipboard fixture.txt' }, concealed: false } },
  ])
})

test('legacy clipboard aliases preserve the public clear and plain-text operations', async () => {
  const aliases = api as unknown as { clearClipboard?: () => Promise<void>; copyTextToClipboard?: (text: string) => Promise<void> }
  const effects: unknown[] = []
  configureNative(async request => { effects.push(request) })
  assert.equal(typeof aliases.copyTextToClipboard, 'function')
  assert.equal(typeof aliases.clearClipboard, 'function')
  await aliases.copyTextToClipboard!('legacy alias')
  await aliases.clearClipboard!()
  assert.deepEqual(effects, [
    { kind: 'copy', text: 'legacy alias' },
    { kind: 'clipboard', clipboard: { kind: 'clear' } },
  ])
})

test('structured writes snapshot mutable content and options before awaiting native acceptance', async () => {
  let begin!: () => void, accept!: () => void
  const started = new Promise<void>(resolve => { begin = resolve })
  const accepted = new Promise<void>(resolve => { accept = resolve })
  let captured: unknown
  configureNative(async request => { captured = request; begin(); await accepted })
  const content = { text: 'before', html: '<p>before</p>' }, options = { transient: true }
  const pending = clipboard.copy(content, options)
  await started
  content.text = 'after'; content.html = '<p>after</p>'; options.transient = false
  assert.deepEqual(captured, { kind: 'clipboard', clipboard: { kind: 'copy', content: { text: 'before', html: '<p>before</p>' }, concealed: true } })
  accept()
  await pending
  const request = captured as { clipboard: { content: object } }
  assert.equal(Object.isFrozen(request), true)
  assert.equal(Object.isFrozen(request.clipboard), true)
  assert.equal(Object.isFrozen(request.clipboard.content), true)
})

test('invalid Clipboard.copy inputs and options never reach the native adapter or invoke getters', async () => {
  let calls = 0, getters = 0
  configureNative(async () => { calls++ })
  const accessorContent = Object.defineProperty({}, 'text', { enumerable: true, get() { getters++; return 'unsafe' } })
  const accessorOptions = Object.defineProperty({}, 'concealed', { enumerable: true, get() { getters++; return true } })
  const invalidContent: unknown[] = [
    NaN, Infinity, -Infinity, null, undefined, {}, [], { text: 1 },
    { text: 'ok', unknown: true }, { text: 'ok', html: undefined }, { text: 'ok', file: '/tmp/file' },
    { text: 'ok', [Symbol('unknown')]: 'x' }, accessorContent, Object.assign(Object.create({ text: 'inherited' }), {}),
    { file: 'https://example.invalid/file' }, { file: new URL('https://example.invalid/file') },
    { file: new URL('file:///tmp/file?query=not-allowed') }, { file: new URL('file:///tmp/file#fragment') },
    { file: 'x'.repeat(4097) }, { file: Buffer.from([0x66, 0x80]) }, { text: '\ud800' },
  ]
  for (const [index, content] of invalidContent.entries()) await assert.rejects(clipboard.copy(content), /clipboard|copy|content|path|number|argument|URL|scheme/i, `invalid content at index ${index}`)
  const invalidOptions: unknown[] = [null, false, [], { extra: true }, { concealed: 1 }, { transient: 'yes' },
    { concealed: true, extra: false }, accessorOptions, Object.assign(Object.create({ transient: true }), {})]
  for (const options of invalidOptions) await assert.rejects(clipboard.copy({ text: 'ok' }, options), /clipboard|copy|option|conceal|transient/i)
  assert.equal(calls, 0)
  assert.equal(getters, 0)
})

test('structured clipboard writes enforce the canonical encoded request bound', async () => {
  const effects: unknown[] = []
  configureNative(async request => { effects.push(request) })
  const envelope = { kind: 'copy', content: { text: '' }, concealed: false }
  const overhead = Buffer.byteLength(JSON.stringify(envelope))
  const maxText = 'x'.repeat(131072 - overhead)
  await clipboard.copy({ text: maxText })
  assert.equal(effects.length, 1)
  assert.equal(Buffer.byteLength(JSON.stringify((effects[0] as { clipboard: unknown }).clipboard)), 131072)
  await assert.rejects(clipboard.copy({ text: maxText + 'x' }), /bound|oversized|large|size/i)
  assert.equal(effects.length, 1)
})

test('CopyToClipboard snapshots its content and calls onCopy only after native acceptance', async () => {
  let begin!: () => void, accept!: () => void
  const started = new Promise<void>(resolve => { begin = resolve })
  const accepted = new Promise<void>(resolve => { accept = resolve })
  const effects: unknown[] = [], callbacks: unknown[] = []
  configureNative(async request => { effects.push(request); begin(); await accepted })
  const content = { text: 'before' }
  const action = api.Action.CopyToClipboard({ content, concealed: true, onCopy: (value: unknown) => callbacks.push(value) }) as unknown as { props: { onAction: () => Promise<void> } }
  const pending = action.props.onAction()
  await started
  content.text = 'after'
  assert.deepEqual(effects, [{ kind: 'clipboard', clipboard: { kind: 'copy', content: { text: 'before' }, concealed: true } }])
  assert.deepEqual(callbacks, [], 'The callback waits for native acceptance')
  accept()
  await pending
  assert.deepEqual(callbacks, [{ text: 'before' }])
  assert.equal(Object.isFrozen(callbacks[0]), true)
})

test('native refusal and stale command ownership cannot report a successful clipboard action', async () => {
  const callbacks: unknown[] = []
  configureNative(async () => { throw new Error('Clipboard was refused') })
  const refused = api.Action.CopyToClipboard({ content: { text: 'private' }, onCopy: (value: unknown) => callbacks.push(value) }) as unknown as { props: { onAction: () => Promise<void> } }
  await assert.rejects(refused.props.onAction(), /refused/)
  assert.deepEqual([...callbacks], [])

  configureNative((async () => false) as unknown as Compatibility['native'])
  const rejected = api.Action.CopyToClipboard({ content: { text: 'not accepted' }, onCopy: (value: unknown) => callbacks.push(value) }) as unknown as { props: { onAction: () => Promise<void> } }
  await assert.rejects(rejected.props.onAction(), /refus|accept|copy|clipboard/i)
  assert.deepEqual([...callbacks], [])

  let resolveEffect!: () => void
  let begin!: () => void
  const started = new Promise<void>(resolve => { begin = resolve })
  configureNative(() => new Promise<void>(resolve => { resolveEffect = resolve; begin() }))
  const stale = api.Action.CopyToClipboard({ content: { text: 'old owner' }, onCopy: (value: unknown) => callbacks.push(value) }) as unknown as { props: { onAction: () => Promise<void> } }
  const pending = stale.props.onAction()
  await started
  configureNative(async () => {})
  resolveEffect()
  await assert.rejects(pending, /clipboard|owner|current/i)
  assert.deepEqual([...callbacks], [])
})
