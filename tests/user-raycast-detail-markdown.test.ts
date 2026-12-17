import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test, type TestContext } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import { renderUserRaycastDetailMarkdown } from '../src/user-raycast-detail-markdown.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))
type InertNode = { type: string; props: Record<string, unknown>; children: Array<InertNode | string> }
const node = (type: string, props = {}, children: Array<InertNode | string> = []): InertNode => ({ type, props, children })
async function show(t: TestContext, markdown: string) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let listener: ((message: UserRaycastMessage) => void) | undefined
  const tree = node('root', {}, [node('raycast-detail', { markdown })])
  const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false }),
    userRaycastOpen: async () => listener?.({ type: 'ready', extensionId: 'markdown-detail', sessionId: 'markdown-session', revision: 0, root: tree }),
    userRaycastEvent: async () => {}, userRaycastClose: async () => {}, onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  t.after(() => { view.dispose(); dom.window.close() })
  document.body.append(view.element); await flush(); document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  return document.querySelector<HTMLElement>('[aria-label="Extension Detail"]')!
}

test('Detail readers see a semantic CommonMark heading rather than literal heading marks', async t => {
  const region = await show(t, '# Heading\n\nA paragraph.')
  assert.ok(region)
  assert.equal(region.querySelector('h1')?.textContent, 'Heading')
  assert.equal(region.querySelector('[data-slot="detail-text"]')?.textContent?.includes('# Heading'), false)
})
test('Detail readers receive nested emphasis, literal inline code and a real hard line break', async t => {
  const region = await show(t, '**Bold _Nested_** and *Italic* with `literal <script>` &amp; escaped \\*star\\*.  \nNext line.')
  assert.ok(region, 'Supported inline CommonMark must not turn Detail into an error')
  assert.equal(region.querySelector('strong')?.textContent, 'Bold Nested')
  assert.equal(region.querySelector('strong em')?.textContent, 'Nested')
  assert.equal(region.querySelector('code')?.textContent, 'literal <script>')
  assert.equal(region.querySelector('br')?.nextSibling?.textContent, 'Next line.')
  assert.ok(region.querySelector('[data-slot="detail-text"]')?.textContent?.includes('& escaped *star*.'))
  assert.equal(region.querySelectorAll('script, img, a, iframe, svg').length, 0)
})
for (const [name, ending] of [['LF', '\n'], ['CRLF', '\r\n'], ['CR', '\r']] as const) {
  test(`Detail converts ${name} to a single space inside inline code`, async t => {
    const markdown = '`left  ' + ending + 'right`\n\n```\nleft  \nright\n```'
    const detail = await show(t, markdown)
    assert.equal(detail.querySelector('p > code')?.textContent, 'left   right')
    assert.equal(detail.querySelector('pre > code')?.textContent, 'left  \nright\n')
  })
}
test('Detail readers can follow quoted ordered lists with nested bullet items and the original start', async t => {
  const region = await show(t, '> 3. First\n>    - Nested\n> 4. Second')
  assert.ok(region)
  const list = region.querySelector('blockquote ol')!
  assert.ok(list); assert.equal(list.getAttribute('start'), '3')
  assert.equal(list.querySelectorAll(':scope > li').length, 2)
  assert.equal(list.querySelector('li ul > li')?.textContent, 'Nested')
  assert.equal(list.querySelector(':scope > li:last-child')?.textContent, 'Second')
})
test('Detail code fences and indented code stay literal beside semantic horizontal separators', async t => {
  const region = await show(t, '```html\n<script>alert(1)</script>\n*not emphasis*\n```\n\n---\n\n    first\n    second')
  assert.ok(region)
  assert.deepEqual([...region.querySelectorAll('pre > code')].map(code => code.textContent), ['<script>alert(1)</script>\n*not emphasis*\n', 'first\nsecond\n'])
  assert.equal(region.querySelectorAll('hr').length, 1)
  assert.equal(region.querySelectorAll('script, pre em, iframe, svg').length, 0)
})
test('Detail HTML-looking input stays visible literal text without any active element or handler', async t => {
  const markup = '<img src="https://example.invalid/x" onerror="alert(1)">\n<script>alert(2)</script>\n<iframe srcdoc="<script>alert(3)</script>"></iframe>'
  const region = await show(t, 'Before\n\n' + markup + '\n\nAfter')
  assert.ok(region)
  assert.ok(region.querySelector('[data-slot="detail-text"]')?.textContent?.includes(markup))
  assert.equal(region.querySelectorAll('script, img, a, iframe, svg, [onerror], [onclick], [srcdoc]').length, 0)
})
test('Detail Markdown enforces its 16 KiB byte allowance rather than only character length', t => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  t.after(() => dom.window.close())
  assert.equal(renderUserRaycastDetailMarkdown(document, 'a'.repeat(16384)).textContent, 'a'.repeat(16384))
  assert.equal(renderUserRaycastDetailMarkdown(document, '😀'.repeat(4096)).textContent, '😀'.repeat(4096))
  assert.throws(() => renderUserRaycastDetailMarkdown(document, 'a'.repeat(16385)), /Markdown.*byte limit/i)
  assert.throws(() => renderUserRaycastDetailMarkdown(document, '😀'.repeat(4097)), /Markdown.*byte limit/i)
})
test('Detail Markdown rejects tiny source that expands into excessive depth or node counts', t => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  t.after(() => dom.window.close())
  assert.throws(() => renderUserRaycastDetailMarkdown(document, '> '.repeat(40) + 'Deep'), /Markdown.*(?:depth|structure) limit/i)
  assert.throws(() => renderUserRaycastDetailMarkdown(document, '*x* '.repeat(900)), /Markdown.*(?:node|structure) limit/i)
  assert.ok(renderUserRaycastDetailMarkdown(document, '> '.repeat(4) + '*Readable*').querySelector('blockquote em'))
})
test('Text-only Markdown keeps link and image labels readable with explicit unavailable notices', async t => {
  const region = await show(t, '[Site](javascript:alert(1)) and [Reference][id] with <https://example.invalid>\n\n![Preview](https://example.invalid/image)\n\n[id]: https://example.invalid/ref "Title"')
  assert.ok(region)
  const content = region.querySelector('[data-slot="detail-text"]')!
  for (const text of ['Site', 'Reference', 'https://example.invalid', 'Preview']) assert.ok(content.textContent?.includes(text))
  assert.equal(content.querySelectorAll('[data-slot="detail-link-unavailable"]').length, 3)
  assert.equal(content.querySelector('[data-slot="detail-image-unavailable"]')?.textContent, 'Image Unavailable')
  assert.equal(content.querySelectorAll('a, img, iframe, script, svg, [href], [src], [tabindex]').length, 0)
})
test('Detail keeps tight and loose list paragraphs distinct and preserves a zero ordered start', t => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  t.after(() => dom.window.close())
  const tight = renderUserRaycastDetailMarkdown(document, '- First\n- Second')
  assert.equal(tight.querySelectorAll('li > p').length, 0)
  assert.deepEqual([...tight.querySelectorAll('li')].map(item => item.textContent), ['First', 'Second'])
  const loose = renderUserRaycastDetailMarkdown(document, '- First\n\n- Second')
  assert.equal(loose.querySelectorAll('li > p').length, 2)
  assert.equal(renderUserRaycastDetailMarkdown(document, '0. Start').querySelector('ol')?.getAttribute('start'), '0')
})
test('Detail keeps separate paragraphs in every item of a loose list', async t => {
  const detail = await show(t, '- First item\n- First paragraph\n\n  Second paragraph\n- Last item')
  const items = detail.querySelectorAll('ul > li')
  assert.deepEqual(Array.from(items, item => Array.from(item.querySelectorAll(':scope > p'), p => p.textContent)), [
    ['First item'], ['First paragraph', 'Second paragraph'], ['Last item'],
  ])
})
test('Detail keeps the outer list tight when only a nested list has separate paragraphs', async t => {
  const detail = await show(t, '- Outer item\n  1. First paragraph\n\n     Second paragraph\n- Last item')
  assert.equal(detail.querySelectorAll('ul > li > p').length, 0)
  assert.deepEqual(Array.from(detail.querySelectorAll('ul > li > ol > li > p'), p => p.textContent), [
    'First paragraph', 'Second paragraph',
  ])
})
test('Detail preserves all six heading levels, setext headings and an empty Markdown body', t => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  t.after(() => dom.window.close())
  for (let level = 1; level <= 6; level++) assert.equal(renderUserRaycastDetailMarkdown(document, '#'.repeat(level) + ' Heading').querySelector(`h${level}`)?.textContent, 'Heading')
  assert.equal(renderUserRaycastDetailMarkdown(document, 'Setext\n===').querySelector('h1')?.textContent, 'Setext')
  assert.equal(renderUserRaycastDetailMarkdown(document, 'Setext\n---').querySelector('h2')?.textContent, 'Setext')
  const empty = renderUserRaycastDetailMarkdown(document, '')
  assert.equal(empty.textContent, ''); assert.equal(empty.children.length, 0)
})
test('Reference images and empty code fences keep labels inert without exposing source attributes', t => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  t.after(() => dom.window.close())
  const body = renderUserRaycastDetailMarkdown(document, '![<b>Alt</b>][__proto__]\n\n[__proto__]: data:image/svg+xml,evil "<script>Title</script>"\n\n```html\n```')
  assert.ok(body.textContent?.includes('<b>Alt</b>'))
  assert.equal(body.querySelector('[data-slot="detail-image-unavailable"]')?.textContent, 'Image Unavailable')
  assert.equal(body.querySelector('pre > code')?.textContent, '')
  assert.equal(body.querySelectorAll('b, img, a, svg, script, [src], [href], [title], [style]').length, 0)
})
