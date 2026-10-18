import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import { launcherOriginalThemeTokens, type LauncherThemeProjection } from '../src/launcher-theme.ts'
import { TOCKTEAM_SKINS, tockTeamSkin } from '../plugins/skins/src/skins.ts'
import { userRaycastImageTint } from '../src/user-raycast-image-tint.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(() => setImmediate(resolve)))
const pixelDataURI = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
const vector = (fill: string): string => `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><rect width="20" height="20" fill="${fill}"/></svg>`).toString('base64')}`
type Node = { type: string; props: Record<string, unknown>; children: Node[] }
const node = (type: string, props: Record<string, unknown> = {}, children: Node[] = []): Node => ({ type, props, children })
const imageRow = (index: number, status: 'ready' | 'loading' | 'unavailable' = 'ready', source = pixelDataURI, extra: Record<string, unknown> = {}, children: Node[] = []): Node =>
  node('raycast-detail-markdown-image', { index, status, ...(status === 'ready' ? { source } : {}), ...extra }, children)
const linkRow = (index: number, actionEventId = `action-${index}`): Node => node('raycast-detail-markdown-link', { index, actionEventId })
const detail = (markdown: string, ...children: Node[]): Node => node('raycast-detail', { markdown }, children)
const root = (...children: Node[]): Node => node('root', {}, children)
const readyImages = (count: number, sources: string[] = []): Node[] => Array.from({ length: count }, (_, index) => imageRow(index, 'ready', sources[index] ?? pixelDataURI))

async function setup(tree: Node) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  const applyTheme = (projection: LauncherThemeProjection): void => {
    const tokens = projection.skinId === null ? launcherOriginalThemeTokens(projection.mode) : tockTeamSkin(projection.skinId)!.palettes[projection.mode].tokens
    document.documentElement.style.colorScheme = projection.mode
    if (projection.skinId === null) delete document.documentElement.dataset.tockteamSkin
    else document.documentElement.dataset.tockteamSkin = projection.skinId
    for (const [name, value] of Object.entries(tokens)) document.documentElement.style.setProperty(name, value)
  }
  applyTheme({ mode: 'dark', skinId: null, revision: 0 })
  let listener: ((message: UserRaycastMessage) => void) | undefined, revision = -1, sessionId = 'markdown-images-session'
  const events: Array<Record<string, unknown>> = []
  const emit = (next: Node, type: 'ready' | 'patch' = 'patch', nextSession = sessionId): void => {
    sessionId = nextSession; revision = type === 'ready' ? 0 : revision + 1
    listener?.({ type, extensionId: 'markdown-images', sessionId, revision, root: next })
  }
  const bridge = {
    userRaycastState: async () => ({ installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false }),
    userRaycastOpen: async () => emit(tree, 'ready'), userRaycastClose: async () => {},
    userRaycastEvent: async (event: Record<string, unknown>) => { events.push(event) },
    onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element); await flush()
  document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  return { dom, document, view, events, emit, applyTheme, close: () => { view.dispose(); dom.window.close() } }
}

test('a public standalone Detail renders an admitted Markdown image from its private image packet', async () => {
  const markdown = `![Logo](${pixelDataURI}?raycast-width=12.5)`
  const f = await setup(root(detail(markdown, imageRow(0, 'ready', pixelDataURI))))
  try {
    const region = f.document.querySelector<HTMLElement>('[aria-label="Extension Detail"]')!
    const rendered = region.querySelector<HTMLImageElement>('[data-slot="detail-markdown-image"] img')
    assert.ok(rendered, 'a valid ready private image packet should replace the unavailable Markdown image notice')
    assert.equal(rendered!.alt, 'Logo')
    assert.equal(rendered!.src, pixelDataURI, 'only the admitted inline resource reaches img.src')
    assert.equal(rendered!.style.width, '12.5px', 'positive fractional pixel hints are honored')
    assert.equal(rendered!.style.height, 'auto', 'an omitted dimension retains its natural aspect ratio')
    assert.equal(rendered!.style.maxWidth, '100%')
    const frame = rendered!.closest<HTMLElement>('[data-slot="detail-markdown-image"]')!
    assert.equal(frame.style.display, 'inline-block')
    assert.equal(frame.style.maxWidth, '100%')
    assert.equal(frame.title, '')
    assert.equal(region.querySelectorAll('a, [href], iframe, script').length, 0)
  } finally { f.close() }
})

test('inline, first-definition reference, linked, and table images retain source order and literal labels', async () => {
  const markdown = [
    `![Inline](<${pixelDataURI}?raycast-width=24>)`,
    '',
    '![Reference][logo] and [![Linked mark](https://images.example.test/linked.png "Literal <title>")](https://example.test/open)',
    '',
    '| Artwork | Note |',
    '| --- | --- |',
    `| ![Table](<${pixelDataURI}?raycast-height=18>) | visible |`,
    '',
    `[logo]: <${pixelDataURI}?raycast-width=32> "first title"`,
    '[logo]: https://images.example.test/ignored.png "later definition"',
  ].join('\n')
  const f = await setup(root(detail(markdown, ...readyImages(4), linkRow(0))))
  try {
    const region = f.document.querySelector<HTMLElement>('[aria-label="Extension Detail"]')!
    const images = [...region.querySelectorAll<HTMLImageElement>('[data-slot="detail-markdown-image"] img')]
    assert.equal(images.length, 4)
    assert.deepEqual(images.map(image => image.alt), ['Inline', 'Reference', 'Linked mark', 'Table'])
    assert.deepEqual(images.map(image => image.style.width), ['24px', '32px', 'auto', 'auto'])
    assert.deepEqual(images.map(image => image.style.height), ['auto', 'auto', 'auto', '18px'])
    assert.ok(images[0]!.closest('[data-slot="detail-markdown-table"]') === null)
    assert.ok(images[3]!.closest('[data-slot="detail-markdown-table"]'))
    const linked = region.querySelector<HTMLButtonElement>('[role="link"][data-user-raycast-action="action-0"]')
    assert.ok(linked, 'a Markdown link around an image remains an owned button link')
    assert.equal(linked!.querySelector('img')?.alt, 'Linked mark')
    assert.equal(linked!.querySelector('img')?.title, 'Literal <title>')
    assert.equal(region.querySelectorAll('a, [href], [src^="https://"], iframe').length, 0, 'remote Markdown sources never become browser navigation or image sources')
  } finally { f.close() }
})

test('loading and unavailable image packets keep accessible, inert Markdown labels', async () => {
  const markdown = '![Loading mark](assets/loading.png) and ![Missing mark](assets/missing.png)'
  const f = await setup(root(detail(markdown, imageRow(0, 'loading'), imageRow(1, 'unavailable'))))
  try {
    const region = f.document.querySelector<HTMLElement>('[aria-label="Extension Detail"]')!
    const loading = region.querySelector<HTMLElement>('[data-slot="detail-markdown-image-loading"]')!
    assert.equal(loading.textContent, 'Loading Image…')
    assert.equal(loading.getAttribute('role'), 'status')
    assert.ok(loading.parentElement?.textContent?.includes('Loading mark'))
    const unavailable = region.querySelector<HTMLElement>('[data-slot="detail-image-unavailable"]')!
    assert.equal(unavailable.textContent, 'Image Unavailable')
    assert.ok(unavailable.parentElement?.textContent?.includes('Missing mark'))
    assert.equal(region.querySelectorAll('img, [src], [href], a').length, 0)
  } finally { f.close() }
})

test('a current image decode failure replaces only its own Markdown artwork with an unavailable notice', async () => {
  const f = await setup(root(detail('Before ![Logo](assets/logo.png) after', imageRow(0))))
  try {
    const region = f.document.querySelector<HTMLElement>('[aria-label="Extension Detail"]')!
    const frame = region.querySelector<HTMLElement>('[data-slot="detail-markdown-image"]')!
    const image = frame.querySelector<HTMLImageElement>('img')!
    image.dispatchEvent(new f.dom.window.Event('error')); await flush()
    assert.equal(region.querySelector('[data-slot="detail-markdown-image"]'), null)
    assert.equal(region.querySelector('[data-slot="detail-image-unavailable"]')?.textContent, 'Logo Image Unavailable')
    assert.equal(region.textContent?.includes('Before'), true)
    assert.equal(region.textContent?.includes('after'), true)
    assert.equal(region.querySelectorAll('a, [href], iframe, script').length, 0)
  } finally { f.close() }
})

test('private image packets must match image count, source order, closed fields, and empty descendants', async () => {
  const markdown = '![First](assets/first.png) ![Second](assets/second.png)'
  const valid = readyImages(2)
  const hostileChild = node('raycast-action', { title: 'Injected', actionEventId: 'action-9' })
  const cases: Array<[string, Node[]]> = [
    ['missing image row', [imageRow(0)]],
    ['extra image row', [...valid, imageRow(2)]],
    ['wrong image index', [imageRow(0), imageRow(4)]],
    ['extra packet property', [imageRow(0, 'ready', pixelDataURI, { url: 'https://example.test/image.png' }), imageRow(1)]],
    ['nested descendant', [imageRow(0, 'ready', pixelDataURI, {}, [hostileChild]), imageRow(1)]],
    ['unsafe data source', [imageRow(0, 'ready', 'data:image/svg+xml,<svg onload=alert(1)>'), imageRow(1)]],
  ]
  const f = await setup(root(detail(markdown, ...valid)))
  try {
    for (const [label, rows] of cases) {
      f.emit(root(detail(markdown, ...rows))); await flush()
      const region = f.document.querySelector<HTMLElement>('[aria-label="Extension Detail"]')!
      assert.equal(region.querySelectorAll('[data-slot="detail-markdown-image"] img').length, 0, `${label}: reject the full malformed private packet`)
      assert.equal(region.querySelectorAll('[data-slot="detail-image-unavailable"]').length, 2, `${label}: keep both authored labels and explicit unavailable notices`)
      assert.equal(region.querySelector('[data-user-raycast-action="action-9"]'), null, `${label}: private descendants cannot expose actions`)
      assert.equal(region.querySelectorAll('[src], [href], a, iframe, script').length, 0)
    }
  } finally { f.close() }
})

test('selected-row Detail images retire stale decode callbacks when the selected item changes', async () => {
  const item = (id: string, source: string): Node => node('raycast-list-item', { id, title: id }, [detail(`![${id}](${source})`, imageRow(0, 'ready', pixelDataURI))])
  const tree = root(node('raycast-list', { isShowingDetail: true, selectedItemId: 'first' }, [item('first', 'assets/first.png'), item('second', 'assets/second.png')]))
  const f = await setup(tree)
  try {
    const pane = () => f.document.querySelector<HTMLElement>('[aria-label="Selected Item Detail"]')!
    const firstFrame = pane().querySelector<HTMLElement>('[data-slot="detail-markdown-image"]')!
    const firstImage = firstFrame.querySelector<HTMLImageElement>('img')!
    f.document.querySelector<HTMLElement>('[data-item-id="second"]')!.click(); await flush()
    const secondFrame = pane().querySelector<HTMLElement>('[data-slot="detail-markdown-image"]')!
    assert.notEqual(secondFrame, firstFrame)
    assert.equal(firstFrame.isConnected, false)
    firstImage.dispatchEvent(new f.dom.window.Event('error')); await flush()
    assert.equal(secondFrame.querySelector('img')?.alt, 'second')
    assert.equal(pane().querySelectorAll('[data-slot="detail-image-unavailable"]').length, 0)
  } finally { f.close() }
})

test('same-screen patches, reopened sessions, and disposal fence stale image decode failures', async () => {
  const tree = (alt: string, source = pixelDataURI): Node => root(detail(`![${alt}](${source})`, imageRow(0, 'ready', source)))
  const f = await setup(tree('Initial'))
  try {
    const initialFrame = f.document.querySelector<HTMLElement>('[data-slot="detail-markdown-image"]')!
    const initialImage = initialFrame.querySelector<HTMLImageElement>('img')!
    f.emit(tree('Patched')); await flush()
    const patchedFrame = f.document.querySelector<HTMLElement>('[data-slot="detail-markdown-image"]')!
    initialImage.dispatchEvent(new f.dom.window.Event('error')); await flush()
    assert.equal(patchedFrame.querySelector('img')?.alt, 'Patched')
    assert.equal(f.document.querySelectorAll('[data-slot="detail-image-unavailable"]').length, 0)

    const patchedImage = patchedFrame.querySelector<HTMLImageElement>('img')!
    f.emit(tree('Reopened'), 'ready', 'markdown-images-reopened'); await flush()
    const reopenedFrame = f.document.querySelector<HTMLElement>('[data-slot="detail-markdown-image"]')!
    patchedImage.dispatchEvent(new f.dom.window.Event('error')); await flush()
    assert.equal(reopenedFrame.querySelector('img')?.alt, 'Reopened')
    const reopenedImage = reopenedFrame.querySelector<HTMLImageElement>('img')!
    f.view.dispose()
    reopenedImage.dispatchEvent(new f.dom.window.Event('error')); await flush()
    assert.equal(reopenedFrame.querySelector('img'), reopenedImage, 'disposed view callbacks cannot replace its image')
    assert.equal(reopenedFrame.querySelector('[data-slot="detail-image-unavailable"]'), null)
  } finally { f.close() }
})

test('SVG image resources repaint from the current palette without changing Markdown labels', async () => {
  const template = vector('raycast-primary-text')
  const markdown = '![Palette mark](assets/palette.svg)'
  const f = await setup(root(detail(markdown, imageRow(0, 'ready', template))))
  try {
    const region = f.document.querySelector<HTMLElement>('[aria-label="Extension Detail"]')!
    const frame = region.querySelector<HTMLElement>('[data-slot="detail-markdown-image"]')!
    const originalImage = frame.querySelector<HTMLImageElement>('img')!
    assert.equal(originalImage.alt, 'Palette mark')
    assert.equal(originalImage.style.objectFit, 'contain')
    const palettes = (['dark', 'light'] as const).flatMap(mode => [null, ...TOCKTEAM_SKINS.map(skin => skin.id)].map(skinId => ({ mode, skinId, revision: 0 })))
    assert.equal(palettes.length, 8)
    for (const palette of palettes) {
      f.applyTheme(palette); await flush()
      assert.equal(region.querySelector('[data-slot="detail-markdown-image"]'), frame)
      const image = frame.querySelector<HTMLImageElement>('img')!
      const source = Buffer.from(image.src.split(',')[1]!, 'base64').toString('utf8')
      assert.ok(source.includes(`fill="${userRaycastImageTint('raycast-primary-text', palette)}"`), `${palette.mode}/${palette.skinId}: SVG paint follows the active palette`)
      assert.ok(image.alt === 'Palette mark')
    }
    assert.ok(originalImage !== null)
    assert.equal(region.querySelector('[data-slot="detail-image-unavailable"]'), null)
    assert.equal(region.querySelectorAll('a, [href], iframe, script').length, 0)
  } finally { f.close() }
})
