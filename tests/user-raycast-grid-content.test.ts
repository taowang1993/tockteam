import assert from 'node:assert/strict'
import { userRaycastUnhiddenAlert } from './fixtures/user-raycast-unhidden-alert.ts'
import { createRequire, registerHooks } from 'node:module'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import { isUserRaycastGridColorProjection, isUserRaycastGridImageProjection, isUserRaycastRasterSource } from '../src/user-raycast-grid-content.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { launcherOriginalThemeTokens, type LauncherThemeProjection } from '../src/launcher-theme.ts'
import { TOCKTEAM_SKINS, tockTeamSkin } from '../plugins/skins/src/skins.ts'
import { userRaycastImageTint } from '../src/user-raycast-image-tint.ts'
import { decodeUserRaycastSVG } from '../src/user-raycast-grid-content.ts'
import { createUserRaycastMediaQueries } from './fixtures/user-raycast-media-queries.ts'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())
const { JSDOM } = require('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))
type Node = { type: string; props: Record<string, unknown>; children: Node[] }
const tile = (id: string, content: unknown, extra = {}): Node => {
  const previous = process.env.TOCKTEAM_USER_RAYCAST_ID
  process.env.TOCKTEAM_USER_RAYCAST_ID = 'grid-colors'
  try {
    const element = api.Grid.Item({ id, title: id, content, ...extra })!
    // Match the selected child's primitive-only wire projection; no extension code enters the view.
    const props = Object.fromEntries(Object.entries(element.props).filter(([, value]) => value === null || ['string', 'number', 'boolean'].includes(typeof value)))
    return { type: String(element.type), props, children: [] }
  } finally {
    if (previous === undefined) delete process.env.TOCKTEAM_USER_RAYCAST_ID
    else process.env.TOCKTEAM_USER_RAYCAST_ID = previous
  }
}
const frame = (items: Node[], props = {}): Node => ({ type: 'root', props: {}, children: [{ type: 'raycast-grid', props, children: items }] })
async function setup(root: Node, appearance?: LauncherThemeProjection) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  document.documentElement.style.colorScheme = 'dark'
  const applyTheme = (projection: LauncherThemeProjection): void => {
    const tokens = projection.skinId === null ? launcherOriginalThemeTokens(projection.mode) : tockTeamSkin(projection.skinId)!.palettes[projection.mode].tokens
    document.documentElement.style.colorScheme = projection.mode
    if (projection.skinId === null) delete document.documentElement.dataset.tockteamSkin
    else document.documentElement.dataset.tockteamSkin = projection.skinId
    for (const [name, value] of Object.entries(tokens)) document.documentElement.style.setProperty(name, value)
  }
  applyTheme(appearance ?? { mode: 'dark', skinId: null, revision: 0 })
  let listener: ((message: UserRaycastMessage) => void) | undefined, revision = -1
  const emit = (tree: Node) => listener?.({ type: ++revision ? 'patch' : 'ready', extensionId: 'grid-colors', sessionId: 'grid-session', revision, root: tree })
  const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false }),
    userRaycastOpen: async () => emit(root), userRaycastClose: async () => {}, userRaycastEvent: async () => {},
    onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element); const media = createUserRaycastMediaQueries(document); await flush()
  document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  return { dom, document, view, media, emit, applyTheme,
    outcome: (message: string) => listener?.({ type: 'outcome', extensionId: 'grid-colors', sessionId: 'grid-session', revision, eventId: 'fixture-action', succeeded: false, message }),
    close: () => { view.dispose(); dom.window.close() } }
}

test('public Grid color content paints tile-sized swatches, keeps captions outside the inset, and uses literal tooltips', async () => {
  const tooltip = '<img src="https://example.invalid/" onerror="alert(1)">'
  const f = await setup(frame([tile('Color Tile', { value: { color: '#ff0000' }, tooltip }, { subtitle: 'Caption' })], { columns: 3, aspectRatio: '4/3', inset: 'md' }))
  try {
    const row = f.document.querySelector<HTMLElement>('[data-item-id="Color Tile"]')!
    assert.ok(row, 'The public API tile must have reached the view')
    const content = row.querySelector<HTMLElement>('[data-slot="grid-content"]')!
    assert.ok(content, 'Grid color content must be visible, not silently discarded')
    assert.equal(content.style.aspectRatio, '4/3'); assert.equal(content.style.padding, '10%')
    const swatch = content.querySelector<HTMLElement>('[role="img"]')!
    assert.ok(swatch); assert.equal(swatch.style.backgroundColor, 'rgb(255, 0, 0)')
    assert.equal(swatch.style.width, '100%'); assert.equal(swatch.style.height, '100%')
    assert.equal(swatch.title, tooltip); assert.equal(swatch.getAttribute('aria-label'), tooltip)
    assert.equal(row.querySelector('[data-slot="item-title"]')?.textContent, 'Color Tile')
    assert.ok(row.textContent?.includes('Caption')); assert.equal(content.contains(row.querySelector('[data-slot="item-title"]')), false)
    assert.equal(f.media.querySelector('img, script, iframe, svg'), null)
  } finally { f.close() }
})

test('theme-aware Grid colors follow the actual appearance without replacing focus and stop observing after disposal', async () => {
  const f = await setup(frame([tile('Theme Tile', { color: { light: '#00ff00', dark: '#ff0000', adjustContrast: false } })]))
  try {
    const row = f.document.querySelector<HTMLElement>('[data-item-id="Theme Tile"]')!, swatch = row.querySelector<HTMLElement>('[role="img"]')!
    assert.equal(swatch.style.backgroundColor, 'rgb(255, 0, 0)'); row.focus()
    f.document.documentElement.style.colorScheme = 'light'; await flush()
    assert.equal(swatch.style.backgroundColor, 'rgb(0, 255, 0)'); assert.equal(f.document.activeElement, row)
    assert.equal(f.document.querySelector('[aria-selected="true"]'), row)
    f.view.dispose(); f.document.documentElement.style.colorScheme = 'dark'; await flush()
    assert.equal(swatch.style.backgroundColor, 'rgb(0, 255, 0)', 'A disposed view must not retain an appearance listener')
  } finally { f.close() }
})

test('Grid color tokens include RGB, HSL, OKLCH, named colors and both compatibility and SDK built-in names', async () => {
  const values = ['#f00', '#ff000080', 'rgb(255, 0, 0)', 'rgb(255 0 0 / 50%)', 'hsl(120, 100%, 50%)', 'oklch(0.7 0.15 30)', 'rebeccapurple', api.Color.Red, 'raycast-blue', api.Color.PrimaryText]
  const f = await setup(frame(values.map((color, index) => tile(`Color ${index}`, { color }))))
  try {
    const swatches = [...f.document.querySelectorAll<HTMLElement>('[data-slot="grid-content"] [role="img"]')]
    assert.equal(swatches.length, values.length)
    for (const swatch of swatches) assert.notEqual(swatch.style.backgroundColor, '')
    assert.equal(userRaycastUnhiddenAlert(f.document), null)
  } finally { f.close() }
})

test('secondary text Grid colors use the shared application color in both built-in names', async () => {
  const items = [api.Color.SecondaryText, 'raycast-secondary-text'].map((color, index) => tile(`Secondary ${index}`, { color }))
  for (const item of items) {
    assert.equal(item.props.contentColorLight, 'var(--dsw-alias-label-secondary)')
    assert.equal(item.props.contentColorDark, 'var(--dsw-alias-label-secondary)')
    assert.equal(isUserRaycastGridColorProjection(item.props), true)
  }
  const f = await setup(frame(items))
  try {
    const swatches = [...f.document.querySelectorAll<HTMLElement>('[data-slot="grid-content"] [role="img"]')]
    assert.equal(swatches.length, items.length)
    const expected = f.document.createElement('span'); expected.style.backgroundColor = userRaycastImageTint(api.Color.SecondaryText, { mode: 'dark', skinId: null, revision: 0 })!
    for (const swatch of swatches) assert.equal(swatch.style.backgroundColor, expected.style.backgroundColor)
    assert.equal(userRaycastUnhiddenAlert(f.document), null)
  } finally { f.close() }
})

test('color artwork uses section geometry without changing text-only legacy Grid layout', async () => {
  const override = { type: 'raycast-section', props: { title: 'Override', aspectRatio: '2/3', inset: 'sm' }, children: [tile('Override Color', { color: 'red' })] }
  const f = await setup(frame([override, tile('Inherited Color', { color: 'blue' }), { type: 'raycast-grid-item', props: { id: 'legacy', title: 'Legacy' }, children: [] }], { aspectRatio: '4/3', inset: 'lg' }))
  try {
    const contents = [...f.document.querySelectorAll<HTMLElement>('[data-slot="grid-content"]')]
    assert.equal(contents[0]!.style.aspectRatio, '2/3'); assert.equal(contents[0]!.style.padding, '5%')
    assert.equal(contents[1]!.style.aspectRatio, '4/3'); assert.equal(contents[1]!.style.padding, '15%')
    const legacy = f.document.querySelector<HTMLElement>('[data-item-id="legacy"]')!
    assert.equal(legacy.style.aspectRatio, '4/3'); assert.equal(legacy.style.padding, '15%'); assert.equal(legacy.querySelector('[data-slot="grid-content"]'), null)
  } finally { f.close() }
})

test('color content rejects resource expressions, oversized UTF-8 tooltips and invalid contrast data', () => {
  for (const color of ['url(https://example.invalid/)', 'var(--unknown)', 'var(--dsw-alias-label-secondary, red)', 'var(--dsw-alias-label-secondary);color:red', 'red;position:fixed', '<script>alert(1)</script>', '#nothex', 'x'.repeat(257), null, [], 123]) {
    assert.throws(() => tile('Invalid', { color }), /Grid color/)
  }
  for (const content of [
    { value: { color: 'red' }, tooltip: '界'.repeat(171) },
    { value: { color: 'red' }, tooltip: false },
    { color: 'red', script: 'Ignored properties are not admitted' },
    { color: { adjustContrast: true } },
    { color: { light: 'red', dark: 'blue', adjustContrast: 'true' } },
    { color: { light: 'red', dark: 'blue', adjustContrast: false, extra: true } },
  ]) assert.throws(() => tile('Invalid', content), /Grid (?:color|automatic)/)
  assert.ok(tile('Exact Tooltip', { value: { color: 'red' }, tooltip: '界'.repeat(170) + 'xx' }))
})

test('the shared Host admission rejects mixed image/color packets, missing variants and non-text or oversized data', () => {
  const valid = { contentColorLight: '#fff', contentColorDark: 'oklch(0.7 0.15 30)' }
  assert.equal(isUserRaycastGridColorProjection(valid), true)
  for (const props of [
    { contentColorLight: '#fff' }, { ...valid, contentColorDark: null }, { ...valid, contentColorDark: 'url(https://example.invalid/)' },
    { ...valid, contentDark: 'https://example.invalid/' }, { ...valid, contentLight: null },
    { ...valid, contentTooltip: false }, { ...valid, contentTooltip: '界'.repeat(171) },
  ]) assert.equal(isUserRaycastGridColorProjection(props), false)
})

test('the browser reports semantically invalid or forged colors explicitly instead of creating a resource or hiding an error', async () => {
  const invalid = { type: 'raycast-grid-item', props: { id: 'invalid', title: 'Invalid', contentColorLight: 'notacolor', contentColorDark: 'red' }, children: [] }
  const f = await setup(frame([invalid]))
  try {
    assert.match(userRaycastUnhiddenAlert(f.document)?.textContent ?? '', /cannot be displayed/)
    assert.equal(f.document.querySelector('[data-slot="grid-content"] [role="img"]'), null)
    f.emit(frame([{ ...invalid, props: { ...invalid.props, contentColorLight: 'url(https://example.invalid/)' } }]))
    assert.match(userRaycastUnhiddenAlert(f.document)?.textContent ?? '', /cannot be displayed/)
    assert.equal(f.media.querySelector('img, script, iframe, svg'), null)
  } finally { f.close() }
})

test('a corrected color patch clears its own display error without clearing unrelated action feedback', async () => {
  const invalid = { type: 'raycast-grid-item', props: { id: 'tile', title: 'Tile', contentColorLight: 'notacolor', contentColorDark: 'red' }, children: [] }
  const f = await setup(frame([invalid]))
  try {
    assert.match(userRaycastUnhiddenAlert(f.document)?.textContent ?? '', /cannot be displayed/)
    f.emit(frame([tile('tile', { color: 'blue' })])); await flush()
    assert.equal(userRaycastUnhiddenAlert(f.document), null, 'A corrected current color must clear only its own stale error')
    f.outcome('Owned action rejected'); f.emit(frame([tile('tile', { color: 'red' })])); await flush()
    assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'Owned action rejected')
  } finally { f.close() }
})

test('public Grid color swatches apply default dynamic contrast and retain an explicit opt-out', async () => {
  const theme = { mode: 'dark' as const, skinId: null, revision: 2 }, dynamic = { light: '#ffffff', dark: '#1b1b1b' }
  const f = await setup(frame([tile('Adjusted Swatch', { color: dynamic }), tile('Original Swatch', { color: { ...dynamic, adjustContrast: false } })]), theme)
  try {
    const adjusted = f.document.querySelector<HTMLElement>('[data-item-id="Adjusted Swatch"] [role="img"]')!
    const original = f.document.querySelector<HTMLElement>('[data-item-id="Original Swatch"] [role="img"]')!
    assert.ok(adjusted); assert.ok(original)
    const expected = f.document.createElement('span'); expected.style.backgroundColor = userRaycastImageTint(dynamic, theme)!
    assert.equal(adjusted.style.backgroundColor, expected.style.backgroundColor)
    assert.notEqual(adjusted.style.backgroundColor, 'rgb(27, 27, 27)')
    assert.equal(original.style.backgroundColor, 'rgb(27, 27, 27)')
    assert.equal(userRaycastUnhiddenAlert(f.document), null)
  } finally { f.close() }
})

test('Grid swatches keep every admitted color family, live palette, focus and opt-out across all eight appearances', async () => {
  const projections = (['dark', 'light'] as const).flatMap(mode => [null, ...TOCKTEAM_SKINS.map(skin => skin.id)].map(skinId => ({ mode, skinId, revision: 5 })))
  const values = ['#202020', 'rgba(50 50 50 / 0.1)', 'hsl(.5turn 60% 40%)', 'hwb(120 20% 30%)', 'lab(50% 20% -20%)',
    'lch(50% 30 200grad)', 'oklab(50% 20% -20%)', 'oklch(0.7 0.15 30)', api.Color.SecondaryText, 'transparent',
    { light: '#ffffff', dark: '#1b1b1b' }, { light: '#ffffff', dark: '#1b1b1b', adjustContrast: true },
    { light: '#ffffff', dark: '#1b1b1b', adjustContrast: null }, { light: '#ffffff', dark: '#1b1b1b', adjustContrast: false },
    { light: 'lab(50% 20% -20%)', dark: 'oklch(0.7 0.15 30)', adjustContrast: false },
    { light: '#abcdef' }, { dark: 'hwb(120 20% 30%)' }]
  const f = await setup(frame(values.map((color, i) => tile(`Swatch ${i}`, { color }))), projections[0])
  try {
    const rows = [...f.document.querySelectorAll<HTMLElement>('[data-item-id]')], swatches = rows.map(row => row.querySelector<HTMLElement>('[role="img"]')!)
    rows[0]!.focus()
    for (const projection of projections) {
      f.applyTheme(projection); await flush()
      for (const [i, value] of values.entries()) {
        const expected = f.document.createElement('span')
        if (typeof value === 'object' && value.adjustContrast === false) expected.style.backgroundColor = projection.mode === 'light' ? value.light! : value.dark!
        else {
          const color = typeof value === 'string' ? value : { light: value.light ?? value.dark!, dark: value.dark ?? value.light!, adjustContrast: value.adjustContrast }
          expected.style.backgroundColor = userRaycastImageTint(color, projection)!
        }
        assert.notEqual(expected.style.backgroundColor, '', 'The independent expectation must be a displayable color')
        assert.equal(swatches[i]!.style.backgroundColor, expected.style.backgroundColor, `${projection.mode}/${projection.skinId}/${i}`)
        assert.equal(rows[i]!.querySelector('[role="img"]'), swatches[i], 'Live color updates must not replace the current swatch')
      }
      assert.equal(f.document.activeElement, rows[0]); assert.equal(userRaycastUnhiddenAlert(f.document), null)
    }
    const retained = swatches[0]!.style.backgroundColor
    f.view.dispose(); f.applyTheme(projections[0]!); await flush()
    assert.equal(swatches[0]!.style.backgroundColor, retained)
  } finally { f.close() }
})

test('swatch contrast packets are bounded and owned while one-sided public colors stand in for either theme', async () => {
  let reads = 0
  const getter = Object.defineProperty({ dark: 'red' }, 'light', { enumerable: true, get: () => { reads++; return 'blue' } })
  for (const color of [getter, [], { light: 'red', dark: 'blue', [Symbol('extra')]: true },
    Object.assign(Object.create({ inherited: true }), { light: 'red', dark: 'blue' }), { light: '\ud800' }]) assert.throws(() => tile('Invalid', { color }), /Grid color/u)
  assert.equal(reads, 0)
  const dynamic = { light: '#123456', adjustContrast: false }, projected = tile('One Side', { color: dynamic }).props
  dynamic.light = 'red'
  assert.equal(projected.contentColorLight, '#123456'); assert.equal(projected.contentColorDark, '#123456'); assert.equal(projected.contentColorAdjustContrast, false)
  const tint = tile('One-Sided Tint', { source: 'owned.png', tintColor: { dark: 'red' } }).props
  assert.equal(tint.contentTintLight, 'red'); assert.equal(tint.contentTintDark, 'red'); assert.equal(tint.contentTintAdjustContrast, true)
  const valid = { contentColorLight: 'red', contentColorDark: 'blue', contentColorAdjustContrast: true }
  for (const invalid of [null, undefined, 'true', 1]) assert.equal(isUserRaycastGridColorProjection({ ...valid, contentColorAdjustContrast: invalid }), false)
  assert.equal(isUserRaycastGridColorProjection({ contentColorLight: 'red', contentColorDark: 'blue' }), true, 'Existing no-flag packets remain valid')
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
  assert.equal(isUserRaycastGridImageProjection({ contentLight: png, contentDark: png, contentColorAdjustContrast: true }), false)
  const f = await setup(frame([{ type: 'raycast-grid-item', props: { id: 'Orphan', title: 'Orphan', contentColorAdjustContrast: true }, children: [] }]))
  try { assert.equal(f.media.querySelector('[role="img"],img'), null); assert.match(userRaycastUnhiddenAlert(f.document)?.textContent ?? '', /cannot be displayed/u) } finally { f.close() }
})

test('a malformed live swatch palette has bounded feedback and a fresh valid render recovers', async () => {
  const theme = { mode: 'dark' as const, skinId: null, revision: 0 }, root = frame([tile('Swatch', { color: '#202020' })])
  const f = await setup(root, theme), errors: string[] = []
  f.dom.window.addEventListener('error', (event: ErrorEvent) => errors.push(event.message))
  try {
    const retained = f.document.querySelector<HTMLElement>('[data-grid-color-light]')!
    f.document.documentElement.style.setProperty('--dsw-alias-label-primary', 'invalid'); await flush()
    assert.deepEqual(errors, []); assert.match(userRaycastUnhiddenAlert(f.document)?.textContent ?? '', /cannot be displayed/u)
    assert.equal(f.document.querySelector('[role="img"]'), null)
    f.applyTheme(theme); f.emit(root); await flush()
    assert.equal(userRaycastUnhiddenAlert(f.document), null); assert.ok(f.document.querySelector('[role="img"]'))
    assert.equal(retained.isConnected, false)
    f.outcome('Owned action rejected'); f.emit(root); await flush()
    assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'Owned action rejected')
  } finally { f.close() }
})

test('Grid image tint colors paint the source and fallback with the live theme color policy', async () => {
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
  const theme: LauncherThemeProjection = { mode: 'dark', skinId: null, revision: 0 }
  const tint = { light: '#ffffff', dark: '#202020' }
  const f = await setup(frame([tile('Tinted Image', { source: png, fallback: png, tintColor: tint })]), theme)
  try {
    const row = f.document.querySelector<HTMLElement>('[data-item-id="Tinted Image"]')!
    const first = row.querySelector<HTMLImageElement>('img')!, paint = row.querySelector<HTMLElement>('[data-grid-image-tint]')!
    assert.ok(first); assert.ok(paint, 'An explicit tint must make raster content an alpha template')
    const expected = f.document.createElement('span'); expected.style.backgroundColor = userRaycastImageTint(tint, theme)!
    assert.equal(paint.style.backgroundColor, expected.style.backgroundColor)
    assert.notEqual(paint.style.backgroundColor, 'rgb(32, 32, 32)', 'Omitted adjustContrast uses the shared automatic adjustment')
    assert.equal(first.style.opacity, '0'); assert.equal(paint.style.maskMode, 'alpha')
    row.focus(); first.dispatchEvent(new f.dom.window.Event('error'))
    assert.notEqual(row.querySelector('img'), first)
    assert.equal(row.querySelector<HTMLElement>('[data-grid-image-tint]')!.style.backgroundColor, expected.style.backgroundColor)
    assert.equal(f.document.activeElement, row)
    assert.equal(userRaycastUnhiddenAlert(f.document), null)
  } finally { f.close() }
})

test('Grid tints keep source identity, fallback and focus during palette-only changes across all appearances', async () => {
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
  const projections = (['dark', 'light'] as const).flatMap(mode => [null, ...TOCKTEAM_SKINS.map(skin => skin.id)].map(skinId => ({ mode, skinId, revision: 4 })))
  const tints = ['#202020', api.Color.Red, api.Color.PrimaryText, api.Color.SecondaryText, 'rgba(40, 45, 50, 0.1)', 'transparent', '  HSL(200, 20%, 33%)  ', 'oklch(0.7 0.15 30)',
    { light: '#fff', dark: '#202020' }, { light: '#fff', dark: '#202020', adjustContrast: false },
    { light: '#fff', dark: '#202020', adjustContrast: true }, { light: '#fff', dark: '#202020', adjustContrast: null }]
  const f = await setup(frame(tints.map((tintColor, i) => tile(`Tint ${i}`, { source: png, fallback: png, tintColor }))), projections[0])
  try {
    const rows = [...f.document.querySelectorAll<HTMLElement>('[data-item-id]')]
    rows[0]!.focus()
    for (const projection of projections) {
      const previousMode = f.document.documentElement.style.colorScheme, previousImages = rows.map(row => row.querySelector('img'))
      f.applyTheme(projection); await flush()
      const images = rows.map(row => row.querySelector('img'))
      for (const [i, tint] of tints.entries()) {
        const paint = rows[i]!.querySelector<HTMLElement>('[data-grid-image-tint]')!, expected = f.document.createElement('span')
        expected.style.backgroundColor = userRaycastImageTint(tint, projection)!
        assert.equal(paint.style.backgroundColor, expected.style.backgroundColor, `${projection.mode}/${projection.skinId}/${i}`)
        if (projection.mode === previousMode) assert.equal(images[i], previousImages[i], 'A palette-only tint repaint must retain its pending image')
      }
      assert.equal(f.document.activeElement, rows[0])
      images[0]!.dispatchEvent(new f.dom.window.Event('error'))
      const fallback = rows[0]!.querySelector('img')!
      assert.notEqual(fallback, images[0])
      const alternate = projections.find(value => value.mode === projection.mode && value.skinId !== projection.skinId)!
      f.applyTheme(alternate); await flush()
      assert.equal(rows[0]!.querySelector('img'), fallback, 'Tint repaint must not restart the failed primary or current fallback')
      const expected = f.document.createElement('span'); expected.style.backgroundColor = userRaycastImageTint(tints[0]!, alternate)!
      assert.equal(rows[0]!.querySelector<HTMLElement>('[data-grid-image-tint]')!.style.backgroundColor, expected.style.backgroundColor)
      images[0]!.dispatchEvent(new f.dom.window.Event('error'))
      assert.equal(rows[0]!.querySelector('img'), fallback, 'A stale primary failure cannot replace the fallback')
      // A new owned render provides an independent primary for the next appearance.
      f.emit(frame(tints.map((tintColor, i) => tile(`Tint ${i}`, { source: png, fallback: png, tintColor })))); await flush()
      rows.splice(0, rows.length, ...f.document.querySelectorAll<HTMLElement>('[data-item-id]')); rows[0]!.focus()
    }
    const retained = rows[0]!.querySelector<HTMLElement>('[data-grid-image-tint]')!, color = retained.style.backgroundColor
    f.view.dispose(); f.applyTheme(projections[0]!); await flush()
    assert.equal(retained.style.backgroundColor, color)
  } finally { f.close() }
})

test('Grid tint data is complete, bounded and inert, with literal null and explicit false semantics', async () => {
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
  for (const tintColor of [null, undefined]) {
    const projected = tile('Original', { source: png, tintColor }).props
    assert.equal(Object.keys(projected).some(key => key.startsWith('contentTint')), false)
    const f = await setup(frame([{ type: 'raycast-grid-item', props: projected, children: [] }]))
    try { assert.ok(f.media.querySelector('img')); assert.equal(f.document.querySelector('[data-grid-image-tint]'), null) } finally { f.close() }
  }
  let reads = 0
  const getterTint = Object.defineProperty({ dark: 'red' }, 'light', { enumerable: true, get: () => { reads++; return 'blue' } })
  const invalid = ['url(https://example.invalid/)', 'var(--private)', 'red;background:url(https://example.invalid/)', 'x'.repeat(257), '\ud800', [], 4,
    {}, { adjustContrast: true }, { light: 'red', dark: 'blue', adjustContrast: 'false' }, { light: 'red', dark: 'blue', extra: true }, getterTint,
    Object.assign(Object.create({ inherited: true }), { light: 'red', dark: 'blue' }), Object.assign({ light: 'red', dark: 'blue' }, { [Symbol('extra')]: true })]
  for (const tintColor of invalid) assert.throws(() => tile('Invalid', { source: png, tintColor }), /Grid image/u)
  assert.equal(reads, 0)
  const dynamic = { light: 'red', dark: 'blue', adjustContrast: false }
  const props = tile('Snapshot', { source: png, tintColor: dynamic }).props; dynamic.dark = 'green'
  assert.equal(props.contentTintDark, 'blue'); assert.equal(props.contentTintAdjustContrast, false)
  const valid = { contentLight: png, contentDark: png, contentTintLight: 'red', contentTintDark: 'blue', contentTintAdjustContrast: true }
  assert.equal(isUserRaycastGridImageProjection(valid), true)
  for (const extra of [{ contentTintLight: null }, { contentTintDark: 'url(https://example.invalid/)' }, { contentTintAdjustContrast: null },
    { contentTintAdjustContrast: 'true' }, { contentTintAdjustContrast: undefined }]) assert.equal(isUserRaycastGridImageProjection({ ...valid, ...extra }), false)
  for (const [key, value] of Object.entries(valid).filter(([key]) => key.startsWith('contentTint'))) {
    assert.equal(isUserRaycastGridImageProjection({ contentLight: png, contentDark: png, [key]: value }), false)
    assert.equal(isUserRaycastGridColorProjection({ contentColorLight: 'red', contentColorDark: 'blue', [key]: value }), false)
  }
})

test('invalid live Grid tint palettes report bounded feedback and a valid current render recovers', async () => {
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
  const theme = { mode: 'dark' as const, skinId: null, revision: 0 }, root = frame([tile('Tint', { source: png, tintColor: 'red' })])
  const f = await setup(root, theme), errors: string[] = []
  f.dom.window.addEventListener('error', (event: ErrorEvent) => errors.push(event.message))
  try {
    const old = f.media.querySelector('img')!
    f.document.documentElement.style.setProperty('--dsw-alias-bg-overlay', 'invalid'); await flush()
    assert.deepEqual(errors, []); assert.match(userRaycastUnhiddenAlert(f.document)?.textContent ?? '', /cannot be displayed/u)
    old.dispatchEvent(new f.dom.window.Event('error')); assert.equal(f.media.querySelector('img'), null)
    f.applyTheme(theme); f.emit(root); await flush()
    assert.ok(f.document.querySelector('[data-grid-image-tint]')); assert.equal(userRaycastUnhiddenAlert(f.document), null)
    for (const bad of ['notacolor', 'hsl(1 2 / 3)']) {
      const props = tile('Unsupported', { source: png, tintColor: bad }).props
      f.emit(frame([{ type: 'raycast-grid-item', props, children: [] }])); await flush()
      assert.match(userRaycastUnhiddenAlert(f.document)?.textContent ?? '', /cannot be displayed/u)
      assert.equal(f.media.querySelector('img'), null, 'Unsupported color formats fail before a resource is loaded')
    }
  } finally { f.close() }
})

test('Grid raster artwork fills its content region, respects fit, and keeps captions outside the inset', async () => {
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
  const f = await setup(frame([tile('Raster Tile', { value: { source: png, mask: 'circle' }, tooltip: 'Literal Artwork' }, { subtitle: 'Caption' })], { columns: 3, aspectRatio: '4/3', fit: 'contain', inset: 'md' }))
  try {
    const row = f.document.querySelector<HTMLElement>('[data-item-id="Raster Tile"]')!
    const content = row.querySelector<HTMLElement>('[data-slot="grid-content"]')!
    assert.ok(content, 'Public Grid image content must reach the view')
    const image = content.querySelector<HTMLImageElement>('img')!
    assert.ok(image, 'Raster artwork must not be silently discarded')
    assert.equal(image.src, png); assert.equal(image.style.objectFit, 'contain')
    assert.equal(image.style.width, '100%'); assert.equal(image.style.height, '100%')
    assert.equal(image.style.borderRadius, '50%'); assert.equal(image.title, 'Literal Artwork')
    assert.equal(content.style.aspectRatio, '4/3'); assert.equal(content.style.padding, '10%')
    assert.equal(content.contains(row.querySelector('[data-slot="item-title"]')), false)
    assert.equal(userRaycastUnhiddenAlert(f.document), null)
  } finally { f.close() }
})

const rasterPNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
const rasterGIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

test('contained masks fit the decoded artwork and its tint, including a replacement with a different shape', async () => {
  const f = await setup(frame([
    tile('Portrait', { source: rasterPNG, mask: api.Image.Mask.RoundedRectangle }),
    tile('Landscape', { source: rasterPNG, fallback: rasterGIF, mask: api.Image.Mask.Circle, tintColor: '#2070cc' }),
  ], { aspectRatio: '3/2', fit: 'contain' }))
  try {
    // JSDOM does not decode images. Supply the dimensions delivered by the browser's load event.
    const decode = (image: HTMLImageElement, width: number, height: number) => {
      Object.defineProperties(image, { naturalWidth: { value: width }, naturalHeight: { value: height } })
      image.dispatchEvent(new f.dom.window.Event('load'))
    }
    const [portrait, primary] = f.media.querySelectorAll('img')
    decode(portrait!, 32, 64)
    assert.equal(portrait!.style.width, '50cqh', 'the rounded edge starts at the picture, inside the side gutters')
    assert.equal(portrait!.style.height, '200cqw')
    assert.equal(portrait!.style.maxHeight, '100%')
    assert.equal(portrait!.style.borderRadius, '12%')
    primary!.dispatchEvent(new f.dom.window.Event('error'))
    const fallback = f.media.querySelectorAll('img')[1]!
    assert.equal(fallback.src, rasterGIF)
    decode(fallback, 64, 32)
    decode(primary!, 32, 32)
    const paint = f.media.querySelector<HTMLElement>('[data-grid-image-tint]')!
    for (const layer of [fallback, paint]) {
      assert.equal(layer.style.width, '200cqh')
      assert.equal(layer.style.maxWidth, '100%')
      assert.equal(layer.style.height, '50cqw')
      assert.equal(layer.style.clipPath, 'circle(closest-side)')
      assert.equal(layer.style.margin, 'auto')
    }
    assert.equal(userRaycastUnhiddenAlert(f.document), null)
  } finally { f.close() }
})

test('image artwork follows live application appearance, section fit and disposal without replacing focus', async () => {
  const section = { type: 'raycast-section', props: { title: 'Images', fit: 'fill', inset: 'sm' }, children: [tile('Appearance', { source: { dark: rasterPNG, light: rasterGIF } })] }
  const f = await setup(frame([section], { fit: 'contain' }))
  try {
    const row = f.document.querySelector<HTMLElement>('[data-item-id="Appearance"]')!, image = row.querySelector<HTMLImageElement>('img')!
    assert.ok(image); assert.equal(image.src, rasterPNG); assert.equal(image.style.objectFit, 'cover')
    row.focus(); f.document.documentElement.style.colorScheme = 'light'; await flush()
    const light = row.querySelector<HTMLImageElement>('img')!
    assert.notEqual(light, image); assert.equal(light.src, rasterGIF); assert.equal(f.document.activeElement, row)
    assert.equal(row.querySelector<HTMLElement>('[data-slot="grid-content"]')!.style.padding, '5%')
    f.view.dispose(); f.document.documentElement.style.colorScheme = 'dark'; await flush()
    assert.equal(light.src, rasterGIF)
  } finally { f.close() }
})

test('image decode failure uses a bounded fallback once, then reports a recoverable display error', async () => {
  const f = await setup(frame([tile('Fallback', { source: rasterPNG, fallback: rasterGIF, mask: api.Image.Mask.RoundedRectangle })]))
  try {
    const image = f.media.querySelector<HTMLImageElement>('img')!
    assert.equal(image.style.borderRadius, '12%')
    image.dispatchEvent(new f.dom.window.Event('error'))
    const fallback = f.media.querySelector<HTMLImageElement>('img')!
    assert.notEqual(image, fallback); assert.equal(fallback.src, rasterGIF)
    fallback.dispatchEvent(new f.dom.window.Event('error'))
    assert.match(userRaycastUnhiddenAlert(f.document)?.textContent ?? '', /image cannot be displayed/)
    f.emit(frame([tile('Fallback', rasterGIF)])); await flush()
    assert.equal(userRaycastUnhiddenAlert(f.document), null)
    f.outcome('Unrelated action failed'); f.emit(frame([tile('Fallback', rasterPNG)])); await flush()
    assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'Unrelated action failed')
  } finally { f.close() }
})

test('public image forms and masks normalize without changing bundled projection or exposing executable resources', () => {
  assert.equal(api.ImageMask, api.Image.Mask)
  for (const content of [rasterPNG, { source: rasterPNG }, { source: { dark: rasterPNG } }, { source: { light: rasterPNG }, mask: null }, { value: rasterPNG, tooltip: '<script>literal</script>' }]) {
    const props = tile('Valid', content).props
    assert.equal(props.contentLight, rasterPNG); assert.equal(props.contentDark, rasterPNG)
    assert.equal(isUserRaycastGridImageProjection(props), true)
  }
  for (const content of [
    'data:image/svg+xml,<svg onload="alert(1)"/>', 'data:image/png;base64,AA==', { source: rasterPNG, mask: 'unknown' },
    { source: rasterPNG, tintColor: 'url(https://example.invalid/)' }, { source: rasterPNG, script: 'ignored' }, { source: { light: rasterPNG, extra: true } },
    { value: rasterPNG, tooltip: '界'.repeat(171) }, { value: rasterPNG, tooltip: false }, { fileIcon: 'outside/file' },
  ]) assert.throws(() => tile('Invalid', content), /Grid image/)
  assert.equal(isUserRaycastRasterSource(rasterGIF), true)
  assert.equal(isUserRaycastRasterSource(rasterGIF.replace('image/gif', 'image/png')), false)
  const oversizedDimensions = Buffer.from(rasterPNG.split(',')[1]!, 'base64'); oversizedDimensions.writeUInt32BE(4097, 16)
  assert.equal(isUserRaycastRasterSource(`data:image/png;base64,${oversizedDimensions.toString('base64')}`), false)
})

test('forged image packets cannot grant the browser file, remote, mixed color or markup authority', async () => {
  const valid = { contentLight: rasterPNG, contentDark: rasterGIF }
  for (const extra of [
    { contentLight: 'https://example.invalid/pixel.png' }, { contentDark: 'file:///private/secret.png' },
    { contentColorLight: 'red', contentColorDark: 'blue' }, { contentMask: 'url(https://example.invalid/)' },
    { contentFallbackDark: 'file:///private/secret.png' }, { contentTooltip: '界'.repeat(171) },
    { contentRenderingLight: 'original' }, { contentRenderingDark: true }, { contentFallbackRenderingDark: 'template' },
    { contentDarkExplicit: true }, { contentFallbackDarkExplicit: true },
  ]) {
    const props = { ...valid, ...extra }
    assert.equal(isUserRaycastGridImageProjection(props), false)
    assert.equal(isUserRaycastGridColorProjection(props), false)
    const f = await setup(frame([{ type: 'raycast-grid-item', props: { ...props, id: 'forged', title: 'Forged' }, children: [] }]))
    try {
      assert.equal(f.media.querySelector('img, svg, iframe, script'), null)
      assert.match(userRaycastUnhiddenAlert(f.document)?.textContent ?? '', /cannot be displayed/)
    } finally { f.close() }
  }
})

test('template image modes remain independent during fallback and live theme changes', async () => {
  const vector = `data:image/svg+xml,${encodeURIComponent('<svg width="24" height="24"><title>Literal &quot; ); text</title><rect width="24" height="24"/></svg>')}`
  const props = { id: 'Template', title: 'Template', contentLight: vector, contentDark: rasterPNG,
    contentRenderingLight: 'template', contentFallbackLight: rasterGIF, contentFallbackDark: vector, contentFallbackRenderingDark: 'template' }
  const f = await setup(frame([{ type: 'raycast-grid-item', props, children: [] }]))
  try {
    const row = f.document.querySelector<HTMLElement>('[data-item-id="Template"]')!
    const original = row.querySelector<HTMLImageElement>('img')!
    assert.equal(original.style.opacity, '')
    original.dispatchEvent(new f.dom.window.Event('error'))
    const fallback = row.querySelector<HTMLImageElement>('img')!
    const paint = row.querySelector<HTMLElement>('[data-grid-image-tint]')!
    assert.ok(paint, 'The built-in fallback uses an alpha mask in the active text color')
    assert.notEqual(fallback, original, 'Each image request has its own error listener')
    assert.equal(fallback.style.opacity, '0')
    assert.equal(paint.style.backgroundColor, 'var(--dsw-alias-label-primary)')
    assert.match(paint.style.maskImage, /^url\("data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+"\)$/u)
    original.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(f.document.querySelector('[data-grid-image-error]'), null, 'A late primary error cannot fail its replacement')
    row.focus(); f.document.documentElement.style.colorScheme = 'light'; await flush()
    const light = row.querySelector<HTMLImageElement>('img')!
    assert.notEqual(light, fallback)
    assert.equal(light.style.opacity, '0')
    assert.equal(f.document.activeElement, row)
    fallback.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(f.document.querySelector('[data-grid-image-error]'), null)
    light.dispatchEvent(new f.dom.window.Event('error'))
    const colorful = row.querySelector<HTMLImageElement>('img')!
    assert.equal(colorful.src, rasterGIF)
    assert.equal(colorful.style.opacity, '')
    assert.equal(row.querySelector('[data-grid-image-tint]'), null)
    f.document.documentElement.style.setProperty('--dsw-alias-label-primary', 'red'); await flush()
    assert.equal(row.querySelector('img'), colorful, 'A token-only appearance change must not restart a failed primary')
    f.view.dispose(); colorful.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(f.document.querySelector('[data-grid-image-error]'), null)
  } finally { f.close() }
})

test('SVG palette changes repaint the current Grid fallback across all eight appearances without losing focus', async () => {
  const primary = `data:image/svg+xml,${encodeURIComponent('<svg width="24" height="24"><rect width="24" height="24" fill="raycast-primary-text"/></svg>')}`
  const fallback = `data:image/svg+xml,${encodeURIComponent('<svg width="24" height="24"><circle cx="12" cy="12" r="8" fill="raycast-secondary-text" stroke="raycast-red"/><title>raycast-red</title></svg>')}`
  const projections: LauncherThemeProjection[] = ['light', 'dark'].flatMap(mode => [null, ...TOCKTEAM_SKINS.map(skin => skin.id)].map(skinId => ({ mode, skinId, revision: 3 } as LauncherThemeProjection)))
  const f = await setup(frame([tile('Palette', { source: primary, fallback })]), projections[0])
  try {
    const row = f.document.querySelector<HTMLElement>('[data-item-id="Palette"]')!
    row.focus()
    const first = row.querySelector<HTMLImageElement>('img')!
    assert.ok(decodeUserRaycastSVG(first.src)!.includes(`fill="${userRaycastImageTint('raycast-primary-text', projections[0]!)}"`))
    first.dispatchEvent(new f.dom.window.Event('error'))
    let previousMode = projections[0]!.mode
    for (const projection of projections) {
      f.applyTheme(projection); await flush()
      const image = row.querySelector<HTMLImageElement>('img')!
      const decoded = decodeUserRaycastSVG(image.src)!
      // A different light/dark source starts its own primary. Fail it to test the same selected fallback.
      if (decoded.includes('<rect')) {
        assert.notEqual(previousMode, projection.mode, 'A palette-only change must keep the selected fallback')
        image.dispatchEvent(new f.dom.window.Event('error'))
      }
      const selected = row.querySelector<HTMLImageElement>('img')!
      const selectedSVG = decodeUserRaycastSVG(selected.src)!
      assert.ok(selectedSVG.includes('<circle'))
      assert.ok(selectedSVG.includes(`fill="${userRaycastImageTint('raycast-secondary-text', projection)}"`))
      assert.ok(selectedSVG.includes(`stroke="${userRaycastImageTint('raycast-red', projection)}"`))
      assert.match(selectedSVG, /<title>raycast-red<\/title>/u)
      assert.equal(f.document.activeElement, row)
      assert.equal(row.querySelector('[data-grid-image-tint]'), null)
      previousMode = projection.mode
    }
    const current = row.querySelector('img')!
    f.document.documentElement.style.setProperty('--irrelevant-token', '1'); await flush()
    assert.equal(row.querySelector('img'), current, 'An unchanged resolved palette retains the selected fallback request')
    first.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(f.document.querySelector('[data-grid-image-error]'), null)
    f.view.dispose(); f.applyTheme(projections[0]!); await flush()
    assert.equal(row.querySelector('img'), current)
  } finally { f.close() }
})

test('a malformed live palette reports a bounded image failure without an uncaught view error', async () => {
  const source = `data:image/svg+xml,${encodeURIComponent('<svg width="24" height="24"><rect width="24" height="24" fill="raycast-primary-text"/></svg>')}`
  const f = await setup(frame([tile('Palette Failure', source)]), { mode: 'dark', skinId: null, revision: 0 })
  const errors: string[] = []
  f.dom.window.addEventListener('error', (event: ErrorEvent) => { errors.push(event.message); event.preventDefault() })
  try {
    f.document.documentElement.style.setProperty('--dsw-alias-label-primary', 'url(https://example.invalid/)'); await flush()
    assert.deepEqual(errors, [])
    assert.match(userRaycastUnhiddenAlert(f.document)?.textContent ?? '', /image cannot be displayed/iu)
    assert.equal(f.media.querySelector('img, svg, iframe, script'), null)
    f.applyTheme({ mode: 'dark', skinId: null, revision: 1 })
    f.emit(frame([tile('Palette Failure', source)])); await flush()
    assert.equal(userRaycastUnhiddenAlert(f.document), null)
    assert.ok(f.media.querySelector('img'))
  } finally { f.close() }
})

test('the browser refuses forged SVG resources and malformed markup before assigning an image source', async () => {
  for (const svg of ['<svg><use href="https://example.invalid/image.svg"/></svg>', '<svg><rect style="fill:url(https://example.invalid/paint.svg)"/></svg>', '<?xml-stylesheet href="https://example.invalid/paint.css"?><svg/>', '<svg><rect></path></svg>', '<svg width="4096" height="4096"/>']) {
    const source = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
    const f = await setup(frame([{ type: 'raycast-grid-item', props: { contentKind: 'image', contentLight: source, contentDark: source, id: 'forged-vector', title: 'Forged Vector' }, children: [] }]))
    try {
      assert.equal(f.media.querySelector('img, svg, iframe, script'), null)
      assert.match(userRaycastUnhiddenAlert(f.document)?.textContent ?? '', /cannot be displayed/)
    } finally { f.close() }
  }
})

test('a public Circle mask remains circular inside a non-square Grid content region', async () => {
  const f = await setup(frame([tile('Circle Artwork', { source: rasterPNG, mask: api.Image.Mask.Circle })], { columns: 3, aspectRatio: '4/3', fit: 'contain' }))
  try {
    const image = f.media.querySelector<HTMLImageElement>('[data-slot="grid-content"] img')!
    assert.ok(image)
    assert.equal(image.style.clipPath, 'circle(closest-side)', 'A percentage border radius alone creates an ellipse in a rectangular tile')
  } finally { f.close() }
})

test('safe inline SVG artwork is decoded as an image without inserting SVG nodes into the UI', async () => {
  const source = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80" viewBox="0 0 120 80"><rect width="120" height="80" fill="#647ee5"/></svg>').toString('base64')}`
  const f = await setup(frame([tile('Vector Artwork', { source })]))
  try {
    const image = f.media.querySelector<HTMLImageElement>('[data-slot="grid-content"] img')!
    assert.ok(image); assert.equal(image.src, source)
    assert.equal(f.document.querySelector('svg, script, iframe'), null)
    assert.equal(userRaycastUnhiddenAlert(f.document), null)
  } finally { f.close() }
})

test('existing bundled Grid images and non-color content keep their original projection', () => {
  const previous = process.env.TOCKTEAM_USER_RAYCAST_ID; delete process.env.TOCKTEAM_USER_RAYCAST_ID
  try {
    const projected = api.Grid.Item({ title: 'Legacy', content: { source: { light: 'Legacy Light', dark: 'Legacy Dark' } } })!
    assert.equal(projected.props.contentLight, 'Legacy Light'); assert.equal(projected.props.contentDark, 'Legacy Dark')
    assert.equal(Object.hasOwn(projected.props, 'contentColorLight'), false)
  } finally { if (previous !== undefined) process.env.TOCKTEAM_USER_RAYCAST_ID = previous }
  assert.equal(Object.hasOwn(tile('Image Remains Separate', { source: { light: 'Original Light', dark: 'Original Dark' } }).props, 'contentColorLight'), false)
})

test('a Grid image recovers when its other appearance decodes', async () => {
  const f = await setup(frame([tile('Appearance Recovery', { source: { dark: rasterPNG, light: rasterGIF } })]))
  try {
    const row = f.document.querySelector<HTMLElement>('[data-item-id="Appearance Recovery"]')!
    row.focus()
    const dark = row.querySelector<HTMLImageElement>('img')!
    dark.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'This Grid image cannot be displayed.')
    assert.equal(row.querySelector('[data-slot="grid-content"]')?.textContent, 'Unsupported Grid Image')

    f.applyTheme({ mode: 'light', skinId: null, revision: 1 })
    await flush()
    const light = row.querySelector<HTMLImageElement>('img')
    assert.ok(light, 'the valid light image must load without a new Grid frame from the extension')
    assert.equal(light.src, rasterGIF)
    dark.dispatchEvent(new f.dom.window.Event('load'))
    assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'This Grid image cannot be displayed.')
    light.dispatchEvent(new f.dom.window.Event('load'))
    assert.equal(userRaycastUnhiddenAlert(f.document), null)
    assert.equal(f.document.activeElement, row)
  } finally { f.close() }
})
