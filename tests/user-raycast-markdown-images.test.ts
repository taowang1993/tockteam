import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { parseUserRaycastDetailContent, readUserRaycastMarkdownImages } from '../src/user-raycast-detail-content.ts'
import { userRaycastMarkdownImageTarget } from '../src/user-raycast-markdown-image.ts'
import { createUserRaycastMarkdownImageResources } from '../src/user-raycast-markdown-image-resources.ts'

const data = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
const row = (index = 0) => ({ type: 'raycast-detail-markdown-image', props: { index, status: 'ready', source: data }, children: [] as unknown[] })

test('image parsing shares the displayed tree, first definition and visible source order with links', () => {
  const content = parseUserRaycastDetailContent([
    '![Inline](a.png "Literal <b>Title</b>") [![Linked][logo]](https://example.invalid/link)', '',
    '| One |', '| --- |', '| ![Visible](https://image.invalid/visible) | ![Clipped](https://image.invalid/clipped) |', '',
    '[logo]: first.png', '[logo]: second.png', '', '`![Code](code.png)`', '', '<img src="https://image.invalid/html">',
  ].join('\n'))
  assert.deepEqual(content.images.map(image => image.target.source), ['a.png', 'first.png', 'https://image.invalid/visible'])
  assert.deepEqual(content.images.map(image => content.imageIndexes.get(image.node)), [0, 1, 2])
  assert.equal(content.images[0]!.title, 'Literal <b>Title</b>')
  assert.deepEqual(content.links.map(link => link.url), ['https://example.invalid/link'])
  assert.equal(parseUserRaycastDetailContent('![Bad][logo]\n\n[logo]: javascript:alert(1)\n[logo]: good.png').images.length, 0)
})

test('positive finite pixel hints support fractions, exponents and the last valid duplicate', () => {
  for (const source of ['https://image.invalid/a', 'a.png', data]) {
    assert.deepEqual(userRaycastMarkdownImageTarget(`${source}?raycast-width=12.5&raycast-height=2e2&raycast-width=-1&raycast-height=NaN`)?.size, { width: 12.5, height: 200 })
    assert.deepEqual(userRaycastMarkdownImageTarget(`${source}?raycast-width=12&raycast-width=18&raycast-width=nope`)?.size, { width: 18 })
    for (const invalid of ['0', '-2', 'NaN', 'Infinity', '1e999', '12px', '50%', '0x10', '']) assert.deepEqual(userRaycastMarkdownImageTarget(`${source}?raycast-width=${encodeURIComponent(invalid)}`)?.size, {}, invalid)
  }
  assert.equal(userRaycastMarkdownImageTarget('https://image.invalid/a?token=123&raycast-width=4')?.source, 'https://image.invalid/a?token=123&raycast-width=4')
  assert.equal(userRaycastMarkdownImageTarget(`${data}?raycast-height=20`)?.source, data)
  assert.equal(userRaycastMarkdownImageTarget('a.png?raycast-width=20')?.source, 'a.png')
  assert.deepEqual(userRaycastMarkdownImageTarget('https://image.invalid/a#?raycast-width=20')?.size, {})
})

test('unsafe URLs and unadmitted data remain inert instead of gaining a private resource occurrence', () => {
  for (const source of ['javascript:alert(1)', 'https://u:p@image.invalid/a', '//image.invalid/a', 'file://host/path', 'data:text/html,hello', 'data:image/png;base64,AA==', 'a\\b.png', 'bad\0.png', `https://image.invalid/${'x'.repeat(4096)}`]) {
    assert.equal(userRaycastMarkdownImageTarget(source), undefined, source)
  }
  assert.equal(parseUserRaycastDetailContent('![Bad](javascript:alert(1)) ![Mail](mailto:hi@example.invalid)').images.length, 0)
})

test('private image rows are complete indexed data leaves, without getters or hidden fields', () => {
  assert.deepEqual(readUserRaycastMarkdownImages([row()], 1), [{ status: 'ready', source: data }])
  assert.deepEqual(readUserRaycastMarkdownImages([{ type: row().type, props: { index: 0, status: 'loading' }, children: [] }], 1), [{ status: 'loading' }])
  const hidden = row(); Object.defineProperty(hidden.props, 'url', { value: 'https://image.invalid' })
  const symbol = row(); Object.defineProperty(symbol, Symbol('action'), { value: 'action-1' })
  const childSymbol = row(); Object.defineProperty(childSymbol.children, Symbol('action'), { value: row() })
  let calls = 0
  const getter: unknown[] = []; Object.defineProperty(getter, '0', { enumerable: true, get() { calls++; return row() } })
  const propGetter = { type: row().type, props: { get index() { calls++; return 0 }, status: 'ready', source: data }, children: [] }
  const cases: Array<[unknown, number]> = [
    [[], 1], [[row()], 0], [[row(1)], 1], [[row()], -1], [[row()], 0.5], [new Array(1), 1], [getter, 1], [[propGetter], 1],
    [[{ ...row(), props: { ...row().props, actionEventId: 'action-1' } }], 1], [[{ ...row(), children: [row()] }], 1],
    [[{ ...row(), props: { index: 0, status: 'loading', source: data } }], 1], [[{ ...row(), props: { index: 0, status: 'ready', source: 'https://image.invalid/a' } }], 1],
    [[hidden], 1], [[symbol], 1], [[childSymbol], 1],
  ]
  for (const [value, count] of cases) assert.equal(readUserRaycastMarkdownImages(value, count), undefined)
  assert.equal(calls, 0)
})

test('Markdown asset resolution stays within approved assets and does not recognize icon names as file data', () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-markdown-assets-')), assets = join(root, 'assets')
  const resources = createUserRaycastMarkdownImageResources(assets, () => {})
  const read = (source: string) => { const target = userRaycastMarkdownImageTarget(source)!; resources.read(target); resources.commit([target]); return resources.read(target) }
  try {
    mkdirSync(assets); writeFileSync(join(assets, 'space name.png'), Buffer.from(data.split(',')[1]!, 'base64'))
    writeFileSync(join(root, 'outside.png'), Buffer.from(data.split(',')[1]!, 'base64'))
    symlinkSync(join(root, 'outside.png'), join(assets, 'linked.png'))
    assert.deepEqual(read('space%20name.png?raycast-width=12'), { status: 'ready', source: data })
    assert.deepEqual(read('assets/space%20name.png'), { status: 'ready', source: data })
    assert.equal(read(pathToFileURL(join(assets, 'space name.png')).href).status, 'ready')
    for (const source of ['../outside.png', '%2e%2e/outside.png', 'linked.png', 'Star', pathToFileURL(join(root, 'outside.png')).href]) assert.equal(read(source).status, 'unavailable', source)
  } finally { resources.close(); rmSync(root, { recursive: true, force: true }); assert.equal(resources.read(userRaycastMarkdownImageTarget(data)!).status, 'unavailable') }
})
