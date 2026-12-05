import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import { launcherOriginalThemeTokens, type LauncherThemeProjection } from '../src/launcher-theme.ts'
import { TOCKTEAM_SKINS, tockTeamSkin } from '../plugins/skins/src/skins.ts'
import { userRaycastImageTint } from '../src/user-raycast-image-tint.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { userRaycastUnhiddenAlert } from './fixtures/user-raycast-unhidden-alert.ts'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const { JSDOM } = require('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
const vector = (fill: string): string => `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><rect width="20" height="20" fill="${fill}"/></svg>`).toString('base64')}`
type Node = { type: string; props: Record<string, unknown>; children: Node[] }
const accessory = (tooltip?: string, extra: Record<string, unknown> = {}): Node => ({ type: 'raycast-grid-accessory', props: {
  kind: 'icon', iconLight: png, iconDark: png, iconMask: 'circle', ...(tooltip === undefined ? {} : { tooltip }), ...extra,
}, children: [] })
const tile = (id: string, props: Record<string, unknown>, children: Node[] = []): Node => ({ type: 'raycast-grid-item', props: { id, title: id, ...props }, children })
const frame = (items: Node[], props: Record<string, unknown> = {}): Node => ({ type: 'root', props: {}, children: [{ type: 'raycast-grid', props: { columns: 3, aspectRatio: '4/3', inset: 'md', ...props }, children: items }] })

async function setup(root: Node) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  const applyTheme = (projection: LauncherThemeProjection): void => {
    const tokens = projection.skinId === null ? launcherOriginalThemeTokens(projection.mode) : tockTeamSkin(projection.skinId)!.palettes[projection.mode].tokens
    document.documentElement.style.colorScheme = projection.mode
    if (projection.skinId === null) delete document.documentElement.dataset.tockteamSkin
    else document.documentElement.dataset.tockteamSkin = projection.skinId
    for (const [name, value] of Object.entries(tokens)) document.documentElement.style.setProperty(name, value)
  }
  applyTheme({ mode: 'dark', skinId: null, revision: 0 })
  let listener: ((message: UserRaycastMessage) => void) | undefined, revision = -1
  let sessionId = 'grid-session'
  const events: unknown[] = []
  const emit = (tree: Node, type: 'ready' | 'patch' = 'patch', nextSession = sessionId): void => {
    sessionId = nextSession; revision = type === 'ready' ? 0 : revision + 1
    listener?.({ type, extensionId: 'grid-accessory', sessionId, revision, root: tree })
  }
  const outcome = (message: string, succeeded = false, eventId = 'fixture-action'): void => listener?.({ type: 'outcome', extensionId: 'grid-accessory', sessionId, revision, eventId, succeeded, message })
  const bridge = {
    userRaycastState: async () => ({ installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false }),
    userRaycastOpen: async () => emit(root, 'ready'), userRaycastClose: async () => {}, userRaycastEvent: async (event: unknown) => { events.push(event) },
    onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element); await flush()
  document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  return { dom, document, view, events, emit, outcome, applyTheme, close: () => { view.dispose(); dom.window.close() } }
}

test('Grid image and color tiles keep their body geometry and show icon accessories in a conditional metadata footer', async () => {
  const tooltip = '<img src="https://example.invalid/" onerror="alert(1)">'
  const imageItem = tile('Image Tile', { contentLight: png, contentDark: png, subtitle: 'Image Caption' }, [accessory(tooltip)])
  const colorItem = tile('Color Tile', { contentColorLight: '#e00000', contentColorDark: '#0000ee', subtitle: 'Color Caption' }, [accessory()])
  const plainItem = tile('Plain Tile', { subtitle: 'Plain Caption' })
  const f = await setup(frame([imageItem, colorItem, plainItem]))
  try {
    const imageRow = f.document.querySelector<HTMLElement>('[data-item-id="Image Tile"]')!
    assert.ok(imageRow, 'the Grid image tile should render')
    const imageBody = imageRow.querySelector<HTMLElement>('[data-slot="grid-content"]')!
    assert.ok(imageBody.querySelector('img'), 'the image body should remain visible')
    assert.equal(imageBody.style.aspectRatio, '4/3'); assert.equal(imageBody.style.padding, '10%')
    assert.equal(imageRow.querySelector('[data-slot="item-title"]')?.textContent, 'Image Tile')
    assert.ok(imageRow.textContent?.includes('Image Caption'), 'the image caption should remain visible')

    const colorRow = f.document.querySelector<HTMLElement>('[data-item-id="Color Tile"]')!
    const colorBody = colorRow.querySelector<HTMLElement>('[data-slot="grid-content"]')!
    assert.ok(colorBody.querySelector('[role="img"]'), 'the color swatch body should remain visible')
    assert.equal(colorBody.style.aspectRatio, '4/3'); assert.equal(colorBody.style.padding, '10%')
    assert.equal(colorRow.querySelector('[data-slot="item-title"]')?.textContent, 'Color Tile')
    assert.ok(colorRow.textContent?.includes('Color Caption'), 'the color caption should remain visible')

    for (const [row, label, caption, tooltipText] of [[imageRow, 'Image Tile', 'Image Caption', tooltip], [colorRow, 'Color Tile', 'Color Caption', '']] as const) {
      const footer = row.querySelector<HTMLElement>('[data-slot="grid-item-metadata"]')
      assert.ok(footer, `${label}: accessory should create a metadata footer`)
      assert.equal(footer.getAttribute('role'), 'gridcell')
      assert.equal(footer.querySelectorAll('[role="gridcell"]').length, 0, `${label}: labels are not nested grid cells`)
      assert.ok(footer.textContent?.includes(label))
      assert.ok(footer.textContent?.includes(caption))
      const icon = footer.querySelector<HTMLElement>('[data-slot="grid-accessory"]')
      assert.ok(icon, `${label}: accessory should appear beside the text labels`)
      assert.equal(footer.lastElementChild, icon, `${label}: accessory sits to the right of the labels`)
      assert.equal(icon.style.width, '16px'); assert.equal(icon.style.height, '16px')
      const image = icon.querySelector<HTMLImageElement>('img')!
      assert.equal(image.style.objectFit, 'contain')
      assert.equal(image.src, png)
      assert.equal(image.alt, '')
      assert.ok(image.closest('[aria-hidden="true"]'), `${label}: helper image is decorative`)
      assert.equal(icon.querySelectorAll('button, a, input').length, 0, `${label}: accessory must not introduce an interactive control`)
      if (tooltipText) {
        assert.equal(icon.title, tooltipText, 'tooltip text remains literal')
        assert.equal(icon.getAttribute('role'), 'img')
        assert.equal(icon.getAttribute('aria-label'), tooltipText)
      } else assert.equal(icon.getAttribute('aria-hidden'), 'true', 'an icon without a tooltip is decorative')
    }

    const plainRow = f.document.querySelector<HTMLElement>('[data-item-id="Plain Tile"]')!
    assert.equal(plainRow.style.aspectRatio, '4/3')
    assert.equal(plainRow.style.padding, '10%')
    assert.equal(plainRow.querySelector('[data-slot="grid-item-metadata"]'), null, 'plain Grid tiles retain the legacy layout')
    assert.equal(plainRow.querySelector('[data-slot="grid-accessory"]'), null)
    assert.equal(plainRow.querySelector('[data-slot="item-title"]')?.textContent, 'Plain Tile')
    assert.equal(f.document.querySelector('script, iframe, svg'), null)
    assert.equal(f.document.querySelector('[data-item-id="Image Tile"]')?.getAttribute('data-item-id'), 'Image Tile')
  } finally { f.close() }
})

test('Grid accessory template and tint follow all eight palettes without replacing the focused tile or accessory', async () => {
  const icon = accessory('Palette Icon', {
    iconLight: vector('raycast-primary-text'), iconDark: vector('raycast-primary-text'),
    iconRenderingLight: 'template', iconRenderingDark: 'template',
    iconTintLight: 'raycast-blue', iconTintDark: 'raycast-red', iconTintAdjustContrast: true,
  })
  const f = await setup(frame([tile('Palette Tile', { contentLight: png, contentDark: png }, [icon])]))
  try {
    const row = f.document.querySelector<HTMLElement>('[data-item-id="Palette Tile"]')!
    const footer = row.querySelector<HTMLElement>('[data-slot="grid-item-metadata"]')!
    const slot = footer.querySelector<HTMLElement>('[data-slot="grid-accessory"]')!
    row.focus()
    const palettes = (['dark', 'light'] as const).flatMap(mode => [null, ...TOCKTEAM_SKINS.map(skin => skin.id)].map(skinId => ({ mode, skinId, revision: 0 })))
    assert.equal(palettes.length, 8)
    for (const palette of palettes) {
      f.applyTheme(palette)
      await flush()
      assert.equal(f.document.activeElement, row, `${palette.mode}/${palette.skinId}: keep tile focus`)
      assert.equal(f.document.querySelector('[data-item-id="Palette Tile"]'), row, `${palette.mode}/${palette.skinId}: keep the same tile node`)
      assert.equal(row.querySelector('[data-slot="grid-item-metadata"]'), footer)
      assert.equal(footer.querySelector('[data-slot="grid-accessory"]'), slot)
      const expectedTint = userRaycastImageTint(palette.mode === 'dark' ? 'raycast-red' : 'raycast-blue', palette)!
      const expected = f.document.createElement('span'); expected.style.backgroundColor = expectedTint
      assert.equal(slot.querySelector<HTMLElement>('[data-grid-image-tint]')?.style.backgroundColor, expected.style.backgroundColor)
      const image = slot.querySelector<HTMLImageElement>('img')!
      const svg = Buffer.from(image.src.split(',')[1]!, 'base64').toString('utf8')
      const expectedPaint = userRaycastImageTint('raycast-primary-text', palette)!
      assert.ok(svg.includes(`fill="${expectedPaint}"`), `${palette.mode}/${palette.skinId}: repaint template SVG`)
      assert.equal(slot.title, 'Palette Icon')
      assert.equal(slot.getAttribute('aria-label'), 'Palette Icon')
    }
  } finally { f.close() }
})

test('Grid accessory fallback survives palette-only repaint and ignores stale image failures after theme, patch, reopen, and disposal', async () => {
  const fallback = vector('#00ff00')
  const tileWith = (id: string, source = png): Node => tile(id, { contentLight: png, contentDark: png }, [accessory('Artwork', {
    iconLight: source, iconDark: source, iconFallbackLight: fallback, iconFallbackDark: fallback,
  })])
  const f = await setup(frame([tileWith('Fallback Tile')]))
  try {
    const getImage = () => f.document.querySelector<HTMLImageElement>('[data-item-id="Fallback Tile"] [data-slot="grid-accessory"] img')!
    const primary = getImage()
    primary.dispatchEvent(new f.dom.window.Event('error')); await flush()
    const fallbackImage = getImage()
    assert.notEqual(fallbackImage, primary)
    assert.match(fallbackImage.src, /^data:image\/svg\+xml;base64,/u)

    f.applyTheme({ mode: 'dark', skinId: TOCKTEAM_SKINS[0]!.id, revision: 1 }); await flush()
    assert.equal(getImage(), fallbackImage, 'palette-only repaint retains the fallback decode')
    f.applyTheme({ mode: 'light', skinId: null, revision: 2 }); await flush()
    const afterTheme = getImage()
    assert.notEqual(afterTheme, fallbackImage)
    fallbackImage.dispatchEvent(new f.dom.window.Event('error'))
    primary.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(getImage(), afterTheme, 'theme replacement retires older image callbacks')

    f.emit(frame([tileWith('Fallback Tile', vector('#123456'))]))
    const afterPatch = getImage()
    afterTheme.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(getImage(), afterPatch, 'same-session patch retires older image callbacks')

    f.emit(frame([tileWith('Fallback Tile', vector('#654321'))]), 'ready', 'grid-session-reopened')
    const afterReopen = getImage()
    afterPatch.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(getImage(), afterReopen, 'a new session retires old image callbacks')

    f.view.dispose()
    afterReopen.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(getImage(), afterReopen, 'view disposal retires pending image callbacks')
  } finally { f.close() }
})

test('malformed and extra Grid accessory leaves load no accessory image and recover without clearing unrelated feedback', async () => {
  const row = (...entries: Node[]): Node => tile('Checked Tile', { contentLight: png, contentDark: png }, entries)
  const root = (...entries: Node[]): Node => frame([row(...entries)])
  const malformed: Array<[string, Node[]]> = [
    ['wrong kind', [accessory(undefined, { kind: 'text' })]],
    ['unknown field', [accessory(undefined, { extra: 'not allowed' })]],
    ['remote source', [accessory(undefined, { iconLight: 'https://example.invalid/icon.png', iconDark: 'https://example.invalid/icon.png' })]],
    ['unsafe SVG', [accessory(undefined, { iconLight: vector('url(https://example.invalid/)'), iconDark: vector('url(https://example.invalid/)') })]],
    ['orphan tint', [accessory(undefined, { iconTintLight: 'raycast-red' })]],
    ['unknown rendering', [accessory(undefined, { iconRenderingLight: 'stretch' })]],
    ['nested child', [{ ...accessory(), children: [{ type: 'script', props: {}, children: [] }] }]],
    ['extra leaf', [accessory(), accessory()]],
  ]
  const f = await setup(root(accessory()))
  try {
    for (const [name, entries] of malformed) {
      f.emit(root(...entries)); await flush()
      const rowElement = f.document.querySelector<HTMLElement>('[data-item-id="Checked Tile"]')!
      assert.ok(rowElement.querySelector('[data-slot="grid-content"] img'), `${name}: body image still renders`)
      assert.equal(rowElement.querySelector('[data-slot="grid-accessory"] img'), null, `${name}: invalid accessory resources are never loaded`)
      assert.ok(rowElement.querySelector('[data-grid-accessory-error]'), `${name}: keep local accessory error feedback`)
      assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'An extension Grid accessory could not be displayed.', `${name}: report the owned error`)

      f.emit(root(accessory())); await flush()
      assert.ok(f.document.querySelector('[data-slot="grid-accessory"] img'), `${name}: valid patch restores the accessory image`)
      assert.equal(userRaycastUnhiddenAlert(f.document), null, `${name}: valid patch clears its own error`)
    }

    f.emit(root(accessory(undefined, { kind: 'text' }))); await flush()
    f.outcome('An extension Grid accessory could not be displayed.', false, 'unrelated-failure'); await flush()
    f.emit(root(accessory())); await flush()
    assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'An extension Grid accessory could not be displayed.', 'recovery must preserve an unrelated outcome with matching text')
  } finally { f.close() }
})

test('Grid accessory tiles keep selection and keyboard navigation while their own actions still run', async () => {
  const actions = (id: string): Node => ({
    type: 'raycast-action-panel', props: {}, children: [{ type: 'raycast-action', props: { title: `Open ${id}`, actionEventId: `open-${id}`,
      iconLight: png, iconDark: png, shortcut: JSON.stringify({ modifiers: ['cmd'], key: 'j' }), style: 'destructive',
    }, children: [] }],
  })
  const first = tile('First Tile', { contentLight: png, contentDark: png }, [accessory(), actions('first')])
  const second = tile('Second Tile', { contentLight: png, contentDark: png }, [accessory(), actions('second')])
  const f = await setup(frame([first, second], { selectedItemId: 'First Tile' }))
  try {
    const firstRow = f.document.querySelector<HTMLElement>('[data-item-id="First Tile"]')!
    const secondRow = f.document.querySelector<HTMLElement>('[data-item-id="Second Tile"]')!
    assert.equal(firstRow.getAttribute('aria-selected'), 'true')
    assert.equal(secondRow.getAttribute('aria-selected'), 'false')
    assert.equal(firstRow.querySelector('[data-slot="grid-accessory"] button'), null)
    firstRow.focus()
    const move = new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })
    firstRow.dispatchEvent(move); await flush()
    assert.equal(move.defaultPrevented, true)
    const selected = f.document.querySelector<HTMLElement>('[data-item-id="Second Tile"]')!
    assert.equal(f.document.querySelector('[data-item-id="First Tile"]')!.getAttribute('aria-selected'), 'false')
    assert.equal(selected.getAttribute('aria-selected'), 'true')
    assert.equal(selected.dataset.itemId, 'Second Tile', 'the row identity is unchanged by accessory selection')
    assert.equal(f.document.activeElement, selected, 'keyboard selection focuses the current tile after results repaint')
    const action = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open-second"]')!
    assert.equal(action.getAttribute('aria-label'), 'Open second')
    assert.equal(action.getAttribute('aria-description'), 'Destructive Action')
    assert.ok(action.querySelector('[data-slot="action-icon"] img'))
    assert.ok(selected.querySelector('[data-slot="grid-accessory"] img'))
    action.click(); await flush()
    assert.deepEqual(f.events, [{ sessionId: 'grid-session', revision: 0, eventId: 'open-second', kind: 'action' }])
    assert.equal(action.disabled, true)
    f.outcome('Action Failed', false, 'open-second'); await flush()
    assert.equal(action.disabled, false)
    assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'Action Failed')
    const shortcut = new f.dom.window.KeyboardEvent('keydown', { key: 'j', metaKey: true, bubbles: true, cancelable: true })
    action.dispatchEvent(shortcut); await flush()
    assert.equal(shortcut.defaultPrevented, true)
    assert.equal(f.events.length, 2)
    assert.equal(action.disabled, true)
    f.outcome('Action Complete', true, 'open-second'); await flush()
    assert.equal(action.disabled, false)
  } finally { f.close() }
})

test('a Grid accessory icon recovers when its other appearance decodes', async () => {
  const f = await setup(frame([tile('Recovery', { contentLight: png, contentDark: png }, [
    accessory('Artwork', { iconLight: vector('#247a98') }),
  ])]))
  try {
    const row = f.document.querySelector<HTMLElement>('[data-item-id="Recovery"]')!
    const icon = row.querySelector<HTMLElement>('[data-slot="grid-accessory"]')!
    row.focus()
    icon.querySelector('img')!.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'An extension Grid accessory could not be displayed.')

    f.applyTheme({ mode: 'light', skinId: null, revision: 1 })
    await flush()
    const image = icon.querySelector<HTMLImageElement>('img')
    assert.ok(image, 'the accessory must show its valid light icon while the Grid remains mounted')
    assert.match(Buffer.from(image.src.split(',')[1]!, 'base64').toString(), /#247a98/i)
    image.dispatchEvent(new f.dom.window.Event('load'))
    assert.equal(userRaycastUnhiddenAlert(f.document), null)
    assert.equal(icon.getAttribute('aria-label'), 'Artwork')
    assert.equal(f.document.activeElement, row)
  } finally { f.close() }
})
