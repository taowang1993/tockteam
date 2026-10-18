import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { build, stop } from 'esbuild'
import { parseUserRaycastDetailContent, readUserRaycastMarkdownLinkHandles } from '../src/user-raycast-detail-content.ts'

after(() => stop())
const row = (index: number, actionEventId = `action-${index}`) => ({ type: 'raycast-detail-markdown-link', props: { index, actionEventId }, children: [] as unknown[] })

test('CommonMark links resolve in source order with first-definition ownership and literal titles', () => {
  const source = '[Inline](HTTP://EXAMPLE.INVALID/one "<b>Title</b>") [Use][ID] <https://example.invalid/auto> [Use][id] [Proto][__proto__]\n\n[id]: https://example.invalid/first "First"\n[ID]: https://example.invalid/ignored\n[__proto__]: https://example.invalid/proto'
  const content = parseUserRaycastDetailContent(source)
  assert.deepEqual(content.links.map(link => [link.url, link.title]), [
    ['HTTP://EXAMPLE.INVALID/one', '<b>Title</b>'], ['https://example.invalid/first', 'First'], ['https://example.invalid/auto', null], ['https://example.invalid/first', 'First'], ['https://example.invalid/proto', null],
  ])
  assert.deepEqual(content.links.map(link => content.linkIndexes.get(link.node)), [0, 1, 2, 3, 4])
  assert.deepEqual(readUserRaycastMarkdownLinkHandles(content.links.map((_link, index) => row(index)), 5), ['action-0', 'action-1', 'action-2', 'action-3', 'action-4'])
})

test('unsafe destinations, definitions without uses, literal HTML, code and images allocate no web-link occurrence', () => {
  const source = '[JS](javascript:alert(1)) [Mail](mailto:test@example.invalid) [File](file:///tmp/a) [Cred](https://u:p@example.invalid) [Relative](/path) ![Image](https://example.invalid/image) `<https://example.invalid/code>`\n\n<a href="https://example.invalid/html">HTML</a>\n\n[unused]: https://example.invalid/unused\n\n[Long](https://example.invalid/' + 'a'.repeat(4096) + ')'
  assert.equal(parseUserRaycastDetailContent(source).links.length, 0)
  assert.equal(parseUserRaycastDetailContent('[Bad][id]\n\n[id]: javascript:alert(1)\n[id]: https://example.invalid/second').links.length, 0, 'a later safe definition cannot replace the first unsafe target')
  assert.equal(parseUserRaycastDetailContent('[Escaped](https://example.invalid/one\\(two\\))').links[0]?.url, 'https://example.invalid/one(two)')
})

test('Detail content preserves exact byte, depth, node and 256-link boundaries', () => {
  assert.equal(parseUserRaycastDetailContent('😀'.repeat(4096)).links.length, 0)
  assert.throws(() => parseUserRaycastDetailContent('😀'.repeat(4097)), /byte limit/)
  assert.throws(() => parseUserRaycastDetailContent('> '.repeat(40) + 'Deep'), /structure limit/)
  assert.throws(() => parseUserRaycastDetailContent('*x* '.repeat(900)), /structure limit/)
  assert.equal(parseUserRaycastDetailContent('[x](https://a.test) '.repeat(256)).links.length, 256)
  assert.throws(() => parseUserRaycastDetailContent('[x](https://a.test) '.repeat(257)), /link limit/)
})

test('private Markdown link admission requires complete closed rows, exact indices and unique handles', () => {
  assert.deepEqual(readUserRaycastMarkdownLinkHandles([], 0), [])
  assert.deepEqual(readUserRaycastMarkdownLinkHandles([row(0, 'action-12'), row(1, 'action-2')], 2), ['action-12', 'action-2'])
  const nullProto = Object.assign(Object.create(null), row(0))
  assert.deepEqual(readUserRaycastMarkdownLinkHandles([nullProto], 1), ['action-0'])
  for (const [name, rows, count] of [
    ['missing', [], 1], ['extra', [row(0)], 0], ['negative count', [], -1], ['overflow count', [], 257],
    ['wrong index', [row(1)], 1], ['noninteger index', [row(0.5)], 1], ['string index', [{ ...row(0), props: { index: '0', actionEventId: 'action-0' } }], 1],
    ['duplicate handle', [row(0), row(1, 'action-0')], 2], ['bad handle', [row(0, 'action-00')], 1], ['oversized handle', [row(0, 'action-' + '1'.repeat(17))], 1],
    ['wrong type', [{ ...row(0), type: 'raycast-detail-link' }], 1], ['extra row field', [{ ...row(0), url: 'https://example.invalid' }], 1],
    ['extra prop', [{ ...row(0), props: { ...row(0).props, url: 'https://example.invalid' } }], 1], ['child', [{ ...row(0), children: ['Injected'] }], 1],
    ['null props', [{ ...row(0), props: null }], 1], ['sparse rows', new Array(1), 1],
  ] as const) assert.equal(readUserRaycastMarkdownLinkHandles(rows, count), undefined, name)
  let called = 0
  const getter = { get index() { called++; return 0 }, actionEventId: 'action-0' }
  assert.equal(readUserRaycastMarkdownLinkHandles([{ ...row(0), props: getter }], 1), undefined)
  assert.equal(called, 0, 'private fields are data, never invoked getters')
})

test('the document content parser and renderer do not import Host, filesystem or icon resources', async () => {
  const result = await build({ entryPoints: ['src/user-raycast-detail-content.ts', 'src/user-raycast-detail-markdown.ts'], outdir: '/tmp/tockteam-raycast-markdown-unused', bundle: true, platform: 'browser', format: 'esm', write: false, metafile: true, logLevel: 'silent' })
  const inputs = Object.keys(result.metafile!.inputs)
  assert.equal(inputs.some(input => /user-raycast-(?:child|manager|image-assets|builtin-images|native)/.test(input)), false)
  assert.deepEqual([...new Set(Object.values(result.metafile!.outputs).flatMap(output => output.imports.filter(entry => entry.external).map(entry => entry.path)))], [])
})
