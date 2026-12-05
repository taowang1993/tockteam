import assert from 'node:assert/strict'
import { userRaycastUnhiddenAlert } from './fixtures/user-raycast-unhidden-alert.ts'
import { createUserRaycastMediaQueries } from './fixtures/user-raycast-media-queries.ts'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import { launcherOriginalThemeTokens, type LauncherThemeProjection } from '../src/launcher-theme.ts'
import { TOCKTEAM_SKINS, tockTeamSkin } from '../plugins/skins/src/skins.ts'
import { userRaycastImageTint } from '../src/user-raycast-image-tint.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())
const { JSDOM } = require('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
const vector = (fill: string): string => `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><rect width="20" height="20" fill="${fill}"/></svg>`).toString('base64')}`
type Node = { type: string; props: Record<string, unknown>; children: Node[] }
const item = (id: string, icon?: unknown): Node => {
  const previous = process.env.TOCKTEAM_USER_RAYCAST_ID
  process.env.TOCKTEAM_USER_RAYCAST_ID = 'list-images'
  try {
    const element = api.List.Item({ id, title: id, subtitle: 'Caption', icon })!
    const props = Object.fromEntries(Object.entries(element.props).filter(([, value]) => value === null || ['string', 'number', 'boolean'].includes(typeof value)))
    return { type: String(element.type), props, children: [] }
  } finally { if (previous === undefined) delete process.env.TOCKTEAM_USER_RAYCAST_ID; else process.env.TOCKTEAM_USER_RAYCAST_ID = previous }
}
const frame = (items: Node[]): Node => ({ type: 'root', props: {}, children: [{ type: 'raycast-list', props: {}, children: items }] })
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
  const emit = (tree: Node) => listener?.({ type: ++revision ? 'patch' : 'ready', extensionId: 'list-images', sessionId: 'list-session', revision, root: tree })
  const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false }),
    userRaycastOpen: async () => emit(root), userRaycastClose: async () => {}, userRaycastEvent: async () => {},
    onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element); const media = createUserRaycastMediaQueries(document); await flush()
  document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  return { dom, document, media, view, emit, applyTheme,
    outcome: (message: string) => listener?.({ type: 'outcome', extensionId: 'list-images', sessionId: 'list-session', revision, eventId: 'fixture-action', succeeded: false, message }),
    close: () => { view.dispose(); dom.window.close() } }
}

test('public List item icons use bounded leading artwork and literal tooltips without replacing row text', async () => {
  const tooltip = '<img src="https://example.invalid/" onerror="alert(1)">'
  const f = await setup(frame([item('Image Row', { value: { source: png, mask: api.Image.Mask.Circle }, tooltip }), item('Plain Row')]))
  try {
    const row = f.document.querySelector<HTMLElement>('[data-item-id="Image Row"]')!
    const icon = row.querySelector<HTMLElement>('[data-slot="item-icon"]')!
    assert.ok(icon, 'The public List.Item icon must reach the view')
    assert.equal(icon.style.width, '20px'); assert.equal(icon.style.height, '20px')
    const image = icon.querySelector('img')!
    assert.ok(image); assert.equal(image.src, png); assert.equal(image.title, tooltip); assert.equal(image.alt, tooltip)
    assert.equal(image.style.objectFit, 'contain'); assert.equal(image.style.clipPath, 'circle(closest-side)')
    assert.equal(row.querySelector('[data-slot="item-title"]')?.textContent, 'Image Row')
    assert.ok(row.textContent?.includes('Caption')); assert.equal(icon.contains(row.querySelector('[data-slot="item-title"]')), false)
    assert.equal(f.document.querySelector('[data-item-id="Plain Row"] [data-slot="item-icon"]'), null)
    assert.equal(f.document.querySelector('script,iframe'), null)
    assert.equal(userRaycastUnhiddenAlert(f.document), null)
  } finally { f.close() }
})

test('List icons retain the same focused row while tint and inline SVG palettes follow every appearance', async () => {
  const f = await setup(frame([item('Tint', { source: png, tintColor: '#202020' }), item('Palette', vector('raycast-primary-text'))]))
  try {
    const row = f.document.querySelector<HTMLElement>('[data-item-id="Tint"]')!, icon = row.querySelector('[data-slot="item-icon"]')!
    const palette = f.document.querySelector('[data-item-id="Palette"] [data-slot="item-icon"]')!
    const tinted = icon.querySelector<HTMLElement>('[data-grid-image-tint]')!, source = icon.querySelector('img')!
    row.focus()
    const projections = (['dark', 'light'] as const).flatMap(mode => [null, ...TOCKTEAM_SKINS.map(skin => skin.id)].map(skinId => ({ mode, skinId, revision: 0 })))
    for (const theme of projections) {
      f.applyTheme(theme); await flush()
      const expected = f.document.createElement('span'); expected.style.backgroundColor = userRaycastImageTint('#202020', theme)!
      assert.equal(icon.querySelector<HTMLElement>('[data-grid-image-tint]')!.style.backgroundColor, expected.style.backgroundColor)
      const svg = Buffer.from(palette.querySelector('img')!.src.split(',')[1]!, 'base64').toString('utf8')
      assert.ok(svg.includes(`fill="${userRaycastImageTint('raycast-primary-text', theme)}"`)); assert.ok(!svg.includes('raycast-primary-text'))
      assert.equal(f.document.activeElement, row); assert.equal(row.querySelector('[data-slot="item-icon"]'), icon)
      assert.equal(icon.querySelector('[data-grid-image-light]')?.getAttribute('aria-hidden'), 'true')
      assert.equal(icon.querySelector('img')!.alt, '')
      assert.equal(userRaycastUnhiddenAlert(f.document), null)
    }
    assert.equal(source.isConnected, false, 'A theme-variant change replaces its own decode, not the row')
    row.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    assert.equal(f.document.activeElement?.getAttribute('data-item-id'), 'Palette')
    const retained = f.document.querySelector<HTMLElement>('[data-item-id="Tint"] [data-grid-image-tint]')!, before = retained.style.backgroundColor
    assert.equal(retained.isConnected, true)
    assert.equal(tinted.isConnected, false)
    f.view.dispose(); f.applyTheme(projections[0]!); await flush()
    assert.equal(retained.style.backgroundColor, before)
  } finally { f.close() }
})

test('a bad live List tint palette reports owned feedback and recovers on a fresh valid render', async () => {
  const root = frame([item('Live Tint', { source: png, tintColor: '#202020' })]), f = await setup(root), errors: string[] = []
  f.dom.window.addEventListener('error', (event: ErrorEvent) => errors.push(event.message))
  try {
    const old = f.media.querySelector('img')!
    f.document.documentElement.style.setProperty('--dsw-alias-label-primary', 'invalid'); await flush()
    assert.deepEqual(errors, []); assert.equal(f.media.querySelector('img'), null)
    assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'This item icon cannot be displayed.')
    f.applyTheme({ mode: 'dark', skinId: null, revision: 1 }); f.emit(root); await flush()
    const current = f.media.querySelector('img')!
    assert.ok(current); assert.equal(userRaycastUnhiddenAlert(f.document), null)
    old.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(f.media.querySelector('img'), current)
  } finally { f.close() }
})

test('List fallback icons survive palette-only changes and ignore stale decode failures after theme replacement or disposal', async () => {
  const fallback = vector('#00ff00'), f = await setup(frame([item('Fallback', { source: png, fallback, tintColor: api.Color.Red })]))
  try {
    const row = f.document.querySelector<HTMLElement>('[data-item-id="Fallback"]')!, icon = row.querySelector('[data-slot="item-icon"]')!
    const primary = icon.querySelector('img')!
    primary.dispatchEvent(new f.dom.window.Event('error'))
    const shownFallback = icon.querySelector('img')!
    assert.notEqual(shownFallback, primary)
    const before = shownFallback.src
    f.applyTheme({ mode: 'dark', skinId: TOCKTEAM_SKINS[0]!.id, revision: 1 }); await flush()
    assert.equal(icon.querySelector('img'), shownFallback); assert.equal(shownFallback.src, before)
    f.applyTheme({ mode: 'light', skinId: null, revision: 2 }); await flush()
    const current = icon.querySelector('img')!
    assert.notEqual(current, shownFallback); assert.equal(current.src, png)
    shownFallback.dispatchEvent(new f.dom.window.Event('error')); primary.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(icon.querySelector('img'), current); assert.equal(userRaycastUnhiddenAlert(f.document), null)
    f.view.dispose(); current.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(icon.querySelector('img'), current)
  } finally { f.close() }
})

test('malformed private List icon packets fail locally and a corrected patch clears only its own feedback', async () => {
  const valid = item('Valid', png), f = await setup(frame([valid]))
  try {
    for (const props of [
      { iconLight: png }, { iconRenderingLight: 'template' }, { iconTooltip: 'Orphan' },
      { iconLight: 'https://example.invalid/x.png', iconDark: png },
      { iconLight: png, iconDark: png, iconTintLight: 'red' },
      { iconLight: png, iconDark: png, iconTintLight: 'url(https://example.invalid)', iconTintDark: 'red', iconTintAdjustContrast: true },
      { iconLight: vector('url(https://example.invalid)'), iconDark: png },
    ]) {
      f.emit(frame([{ type: 'raycast-list-item', props: { id: 'Bad', title: 'Bad', ...props }, children: [] }])); await flush()
      assert.equal(f.media.querySelector('img'), null); assert.ok(f.document.querySelector('[data-item-icon-error]'))
      assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'This item icon cannot be displayed.')
    }
    f.emit(frame([valid])); await flush()
    assert.ok(f.media.querySelector('[data-slot="item-icon"] img')); assert.equal(userRaycastUnhiddenAlert(f.document), null)
    f.outcome('Owned action rejected'); f.emit(frame([valid])); await flush()
    assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'Owned action rejected')
  } finally { f.close() }
})

test('optional List icon wrappers admit null values and bound their own tooltip descriptors', async () => {
  for (const icon of [undefined, null, { value: null, tooltip: 'Empty' }, { value: undefined, tooltip: 'Empty' }]) {
    const f = await setup(frame([item('Empty', icon)]))
    try {
      assert.equal(f.document.querySelector('[data-slot="item-icon"]'), null)
      assert.equal(userRaycastUnhiddenAlert(f.document), null)
    } finally { f.close() }
  }
  let reads = 0
  const getter = Object.defineProperty({ tooltip: 'Unsafe' }, 'value', { enumerable: true, get: () => { reads++; return png } })
  for (const icon of [getter, { value: null, tooltip: '界'.repeat(171) }, { value: png, tooltip: false }, { value: png, tooltip: 'Safe', extra: true },
    { color: 'red' }, { value: png, tooltip: 'Safe', [Symbol('extra')]: true }]) assert.throws(() => item('Invalid', icon), /icon|image/iu)
  assert.equal(reads, 0)
})

test('a List icon recovers when its other appearance decodes', async () => {
  const light = vector('#247a98')
  const f = await setup(frame([item('Appearance Recovery', { source: { dark: png, light } })]))
  try {
    const row = f.document.querySelector<HTMLElement>('[data-item-id="Appearance Recovery"]')!
    row.focus()
    row.querySelector('img')!.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'This item icon cannot be displayed.')
    const fallback = row.querySelector('[role="img"][aria-label="Unsupported Icon"]')
    assert.ok(fallback && !fallback.closest('[aria-hidden="true"]'), 'the decorative icon exposes its failure placeholder')

    f.applyTheme({ mode: 'light', skinId: null, revision: 1 })
    await flush()
    const image = row.querySelector<HTMLImageElement>('img')
    assert.ok(image, 'the mounted List row must show the valid light icon')
    assert.match(Buffer.from(image.src.split(',')[1]!, 'base64').toString(), /#247a98/i)
    image.dispatchEvent(new f.dom.window.Event('load'))
    assert.equal(userRaycastUnhiddenAlert(f.document), null)
    assert.ok(image.closest('[aria-hidden="true"]'), 'the recovered decorative icon is hidden from assistive technology')
    assert.equal(f.document.activeElement, row)
  } finally { f.close() }
})

test('recovering a List accessory keeps the remaining item icon error', async () => {
  const light = vector('#247a98')
  const row = item('Mixed Errors', { source: { dark: png, light } })
  row.children.push({ type: 'raycast-list-accessory', props: { kind: 'icon', iconLight: light, iconDark: png }, children: [] })
  const f = await setup(frame([row]))
  try {
    const icon = f.document.querySelector('[data-slot="item-icon"]')!
    const accessory = f.document.querySelector('[data-slot="list-accessory"]')!
    const error = () => userRaycastUnhiddenAlert(f.document)?.textContent
    icon.querySelector('img')!.dispatchEvent(new f.dom.window.Event('error'))
    accessory.querySelector('img')!.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(error(), 'These item accessories cannot be displayed.')

    f.applyTheme({ mode: 'light', skinId: null, revision: 1 })
    await flush()
    accessory.querySelector('img')!.dispatchEvent(new f.dom.window.Event('load'))
    assert.equal(error(), 'This item icon cannot be displayed.')
    icon.querySelector('img')!.dispatchEvent(new f.dom.window.Event('load'))
    assert.equal(error(), undefined)
  } finally { f.close() }
})
