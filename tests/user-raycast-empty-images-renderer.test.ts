import assert from 'node:assert/strict'
import { userRaycastUnhiddenAlert } from './fixtures/user-raycast-unhidden-alert.ts'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import { launcherOriginalThemeTokens, type LauncherThemeProjection } from '../src/launcher-theme.ts'
import { TOCKTEAM_SKINS, tockTeamSkin } from '../plugins/skins/src/skins.ts'
import { userRaycastImageTint } from '../src/user-raycast-image-tint.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const { JSDOM } = require('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
const vector = (fill: string): string => `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect width="128" height="128" fill="${fill}"/></svg>`).toString('base64')}`
type Node = { type: string; props: Record<string, unknown>; children: Node[] }
const action = (id: string, extra: Record<string, unknown> = {}): Node => ({ type: 'raycast-action', props: { title: 'Retry Search', actionEventId: id, ...extra }, children: [] })
const empty = (id: string, iconProps: Record<string, unknown> = { iconLight: png, iconDark: png }): Node => ({ type: 'raycast-empty', props: { title: 'No Colors Yet', description: 'Try a different search.', ...iconProps }, children: [
  { type: 'raycast-action-panel', props: {}, children: [action(id)] },
] })
const frame = (children: Node[], grid = false, props: Record<string, unknown> = {}): Node => ({ type: 'root', props: { searchable: true }, children: [{ type: grid ? 'raycast-grid' : 'raycast-list', props, children }] })

async function setup(root: Node, onEvent?: (event: UserRaycastEvent) => unknown) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  const applyTheme = (projection: LauncherThemeProjection): void => {
    const tokens = projection.skinId === null ? launcherOriginalThemeTokens(projection.mode) : tockTeamSkin(projection.skinId)!.palettes[projection.mode].tokens
    document.documentElement.style.colorScheme = projection.mode
    if (projection.skinId === null) delete document.documentElement.dataset.tockteamSkin
    else document.documentElement.dataset.tockteamSkin = projection.skinId
    for (const [name, value] of Object.entries(tokens)) document.documentElement.style.setProperty(name, value)
  }
  applyTheme({ mode: 'dark', skinId: null, revision: 0 })
  let listener: ((message: UserRaycastMessage) => void) | undefined, revision = -1, sessionId = 'session'
  const events: UserRaycastEvent[] = []
  const emit = (next: Node, type: 'ready' | 'patch' = 'patch', nextSession = sessionId) => {
    sessionId = nextSession; revision = type === 'ready' ? 0 : revision + 1
    listener?.({ type, extensionId: 'empty-images', sessionId, revision, root: next })
  }
  const bridge = {
    userRaycastState: async () => ({ installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false }),
    userRaycastOpen: async () => emit(root, 'ready'), userRaycastClose: async () => {}, userRaycastEvent: async (event: UserRaycastEvent) => { events.push(event); await onEvent?.(event) },
    onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element); await flush(); document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  return { dom, document, view, emit, events, applyTheme,
    outcome: (eventId: string, succeeded: boolean, message = '') => listener?.({ type: 'outcome', extensionId: 'empty-images', sessionId, revision, eventId, succeeded, message }),
    close: () => { view.dispose(); dom.window.close() } }
}

test('List and Grid EmptyView show centered artwork and their child action', async () => {
  for (const grid of [false, true]) {
    const f = await setup(frame([empty(`retry-${grid}`)], grid))
    try {
      const artwork = f.document.querySelector<HTMLElement>('[data-slot="empty-view-icon"]')
      assert.ok(artwork, 'EmptyView should render its centered declared icon')
      assert.equal(artwork!.style.width, '128px')
      assert.equal(artwork!.style.height, '128px')
      const emptyView = f.document.querySelector<HTMLElement>('[data-slot="empty-view"]')!
      assert.ok(emptyView.textContent?.includes('No Colors Yet'))
      assert.ok(emptyView.textContent?.includes('Try a different search.'), 'the description stays literal and visible')
      assert.equal(emptyView.querySelector<HTMLImageElement>('[data-slot="empty-view-icon"] img')?.alt, '')
      assert.equal(emptyView.querySelector<HTMLImageElement>('[data-slot="empty-view-icon"] img')?.title, '')
      assert.equal(emptyView.querySelector('[role="group"]')?.getAttribute('aria-label'), 'Empty View Actions')
      const results = f.document.querySelector('[aria-label="Extension Results"]')!
      assert.equal(results.firstElementChild, emptyView, 'EmptyView is the first direct child of the active collection results')
      const actionButton = [...f.document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Retry Search')
      assert.ok(actionButton, 'EmptyView child actions should remain available')
      actionButton!.click(); await flush()
      assert.ok(f.events.some(event => (event as { eventId?: string }).eventId === `retry-${grid}`))
    } finally { f.close() }
  }
})

test('EmptyView artwork is decorative, contained, masked, tinted and stable across all eight palettes', async () => {
  const root = frame([empty('palette', {
    iconLight: vector('raycast-primary-text'), iconDark: vector('raycast-primary-text'),
    iconRenderingLight: 'template', iconRenderingDark: 'template',
    iconTintLight: 'raycast-blue', iconTintDark: 'raycast-red', iconTintAdjustContrast: true,
    iconMask: 'circle', iconTooltip: 'Artwork <literal>',
  })])
  const f = await setup(root)
  try {
    const slot = f.document.querySelector<HTMLElement>('[data-slot="empty-view-icon"]')!
    const originalImage = slot.querySelector<HTMLImageElement>('img')!
    assert.ok(slot); assert.equal(slot.style.width, '128px'); assert.equal(slot.style.height, '128px')
    assert.equal(slot.getAttribute('aria-hidden'), 'true')
    assert.equal(originalImage.alt, '')
    assert.equal(originalImage.style.objectFit, 'contain')
    assert.equal(slot.querySelector<HTMLElement>('[data-grid-image-light]')?.style.clipPath, 'circle(closest-side)')
    assert.equal(slot.title, 'Artwork <literal>')
    assert.equal(f.document.querySelector('img[onerror],script,iframe'), null)
    f.applyTheme({ mode: 'dark', skinId: null, revision: 1 }); await flush()
    assert.equal(slot.querySelector('img'), originalImage, 'a repeated theme keeps the same decoded image')
    const palettes = (['dark', 'light'] as const).flatMap(mode => [null, ...TOCKTEAM_SKINS.map(skin => skin.id)].map(skinId => ({ mode, skinId, revision: 0 })))
    assert.equal(palettes.length, 8)
    for (const palette of palettes) {
      f.applyTheme(palette); await flush()
      assert.equal(f.document.querySelector('[data-slot="empty-view-icon"]'), slot, `${palette.mode}/${palette.skinId}: retain the artwork frame`)
      const image = slot.querySelector<HTMLImageElement>('img')!
      const tint = f.document.createElement('span')
      tint.style.backgroundColor = userRaycastImageTint(palette.mode === 'dark' ? 'raycast-red' : 'raycast-blue', palette)!
      assert.equal(slot.querySelector<HTMLElement>('[data-grid-image-tint]')?.style.backgroundColor, tint.style.backgroundColor)
      const svg = Buffer.from(image.src.split(',')[1]!, 'base64').toString('utf8')
      assert.ok(svg.includes(`fill="${userRaycastImageTint('raycast-primary-text', palette)}"`), `${palette.mode}/${palette.skinId}: template follows theme tokens`)
      assert.equal(f.document.activeElement, f.document.body)
      assert.equal(userRaycastUnhiddenAlert(f.document, '[role="alert"][aria-live="polite"]'), null)
    }
  } finally { f.close() }
})

test('EmptyView fallback artwork survives palette changes and stale decodes cannot affect patches, reopen, or disposal', async () => {
  const fallback = vector('#00ff00')
  const withFallback = (source = png): Node => empty('fallback', { iconLight: source, iconDark: source, iconFallbackLight: fallback, iconFallbackDark: fallback, iconMask: 'roundedRectangle' })
  const f = await setup(frame([withFallback()]))
  try {
    const image = () => f.document.querySelector<HTMLImageElement>('[data-slot="empty-view-icon"] img')!
    const primary = image(); assert.ok(primary, f.document.body.innerHTML)
    primary.dispatchEvent(new f.dom.window.Event('error')); await flush()
    const fallbackImage = image()
    assert.notEqual(fallbackImage, primary)
    assert.match(fallbackImage.src, /^data:image\/svg\+xml;base64,/u)
    f.applyTheme({ mode: 'dark', skinId: TOCKTEAM_SKINS[0]!.id, revision: 1 }); await flush()
    assert.equal(image(), fallbackImage)
    f.applyTheme({ mode: 'light', skinId: null, revision: 2 }); await flush()
    const afterTheme = image(); assert.notEqual(afterTheme, fallbackImage)
    fallbackImage.dispatchEvent(new f.dom.window.Event('error')); primary.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(image(), afterTheme)
    f.emit(frame([withFallback(vector('#123456'))])); await flush()
    const afterPatch = image(); afterTheme.dispatchEvent(new f.dom.window.Event('error')); assert.equal(image(), afterPatch)
    f.emit(frame([withFallback(vector('#654321'))]), 'ready', 'empty-images-reopened'); await flush()
    const afterReopen = image(); afterPatch.dispatchEvent(new f.dom.window.Event('error')); assert.equal(image(), afterReopen)
    f.view.dispose(); afterReopen.dispatchEvent(new f.dom.window.Event('error')); assert.equal(image(), afterReopen)
  } finally { f.close() }
})

test('EmptyView keeps title fallbacks, emoji artwork, and explicit null artwork semantics', async () => {
  const emoji = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><text x="8" y="64">🌈</text></svg>').toString('base64')}`
  const f = await setup(frame([{ type: 'raycast-empty', props: {}, children: [] }]))
  try {
    assert.match(f.document.querySelector('[data-slot="empty-view"]')?.textContent ?? '', /No items yet\./u)
    assert.equal(f.document.querySelector('[data-slot="empty-view-icon"]'), null, 'no normalized icon fields means the view has no artwork')
    f.emit(frame([{ type: 'raycast-empty', props: { iconLight: emoji, iconDark: emoji }, children: [] }])); await flush()
    const emojiImage = f.document.querySelector<HTMLImageElement>('[data-slot="empty-view-icon"] img')
    assert.ok(emojiImage, f.document.body.innerHTML); assert.equal(emojiImage!.alt, '')
    assert.match(Buffer.from(emojiImage!.src.split(',')[1]!, 'base64').toString(), /🌈/u)
    f.emit(frame([{ type: 'raycast-empty', props: { title: 'Search Empty' }, children: [] }])); await flush()
    assert.equal(f.document.querySelector('[data-slot="empty-view-icon"]'), null, 'an explicit null icon projects no art fields and stays art-free')
    assert.match(f.document.querySelector('[data-slot="empty-view"]')?.textContent ?? '', /Search Empty/u)
  } finally { f.close() }
})

test('query and loading transitions retire stale EmptyView image callbacks', async () => {
  const f = await setup(frame([empty('query', { iconLight: png, iconDark: png, iconFallbackLight: vector('#00ff00'), iconFallbackDark: vector('#00ff00') })]))
  try {
    const input = f.document.querySelector<HTMLInputElement>('input[aria-label="Search Extension"]')!
    const image = f.document.querySelector<HTMLImageElement>('[data-slot="empty-view-icon"] img')
    assert.ok(image, f.document.body.innerHTML)
    input.value = 'No Colors'; input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true })); await flush()
    image!.dispatchEvent(new f.dom.window.Event('error')); await flush()
    assert.equal(userRaycastUnhiddenAlert(f.document, '[role="alert"][aria-live="polite"]'), null, 'a pre-query decode cannot report a new error')
    const afterQuery = f.document.querySelector<HTMLImageElement>('[data-slot="empty-view-icon"] img')!
    f.emit(frame([empty('query', { iconLight: png, iconDark: png })], false, { isLoading: true })); await flush()
    assert.equal(f.document.querySelector('[data-slot="empty-view-icon"]'), null)
    afterQuery.dispatchEvent(new f.dom.window.Event('error')); await flush()
    assert.equal(userRaycastUnhiddenAlert(f.document, '[role="alert"][aria-live="polite"]'), null, 'loading retires image callbacks from the old empty state')
    assert.ok(f.document.querySelector('[data-slot="collection-loading"]'))
  } finally { f.close() }
})

test('EmptyView malformed icon packets never load and corrected patches clear only owned artwork feedback', async () => {
  const valid = empty('valid')
  const invalid: Array<[string, Record<string, unknown>]> = [
    ['missing appearance', { iconLight: png }],
    ['remote source', { iconLight: 'https://example.invalid/icon.png', iconDark: png }],
    ['unsafe SVG', { iconLight: vector('url(https://example.invalid/)'), iconDark: png }],
    ['invalid rendering mode', { iconLight: png, iconDark: png, iconRenderingLight: 'stretch', iconRenderingDark: 'stretch' }],
    ['orphan tint', { iconLight: png, iconDark: png, iconTintLight: 'raycast-blue' }],
  ]
  const f = await setup(frame([valid]))
  try {
    for (const [name, fields] of invalid) {
      const bad = empty('valid', fields); f.emit(frame([bad])); await flush()
      const owner = f.document.querySelector<HTMLElement>('[data-slot="empty-view"]')!
      assert.equal(owner.querySelector('[data-slot="empty-view-icon"] img'), null, `${name}: invalid resource is never loaded`)
      assert.ok(owner.matches('[data-empty-image-error]'), `${name}: mark the owning empty-view frame`)
      assert.equal(userRaycastUnhiddenAlert(f.document, '[role="alert"][aria-live="polite"]')?.textContent, 'Some empty view artwork could not be displayed.')
      f.emit(frame([valid])); await flush()
      assert.ok(f.document.querySelector('[data-slot="empty-view-icon"] img'))
      assert.equal(userRaycastUnhiddenAlert(f.document, '[role="alert"][aria-live="polite"]'), null)
    }
    f.emit(frame([empty('valid', { iconLight: png })])); await flush()
    f.outcome('unrelated', false, 'Some empty view artwork could not be displayed.'); await flush()
    f.emit(frame([valid])); await flush()
    assert.equal(userRaycastUnhiddenAlert(f.document, '[role="alert"][aria-live="polite"]')?.textContent, 'Some empty view artwork could not be displayed.', 'art recovery cannot clear identical action-owned feedback')
  } finally { f.close() }
})

test('malformed EmptyView metadata cannot expose its child actions in the browser', async () => {
  const f = await setup(frame([empty('valid')]))
  try {
    for (const props of [null, undefined, false, 0, '']) {
      const malformed = { ...empty('forged'), props } as unknown as Node
      f.emit(frame([malformed])); await flush()
      assert.equal(f.document.querySelector('[aria-label="Empty View Actions"]'), null, 'malformed metadata cannot be confused with an absent EmptyView')
      assert.match(f.document.querySelector('[data-slot="empty-view"]')!.textContent ?? '', /Empty View Unavailable/)
      assert.equal(f.document.querySelector('[data-slot="empty-view-icon"] img'), null)
    }
    assert.equal(f.events.some(event => event.kind === 'action'), false)
  } finally { f.close() }
})

test('List and Grid show EmptyView only for zero filtered rows while not loading', async () => {
  for (const grid of [false, true]) {
    const f = await setup(frame([empty('empty')], grid))
    try {
      assert.ok(f.document.querySelector('[data-slot="empty-view"]'))
      f.emit(frame([empty('empty'), { type: grid ? 'raycast-grid-item' : 'raycast-list-item', props: { id: 'row', title: 'A Result' }, children: [] }], grid)); await flush()
      assert.equal(f.document.querySelector('[data-slot="empty-view"]'), null, 'real rows replace EmptyView')
      f.emit(frame([empty('empty')], grid, { isLoading: true })); await flush()
      assert.equal(f.document.querySelector('[data-slot="empty-view"]'), null, 'loading hides EmptyView artwork and child actions')
      assert.ok(f.document.querySelector('[data-slot="collection-loading"]'))
      f.emit(frame([empty('empty')], grid)); await flush()
      assert.ok(f.document.querySelector('[data-slot="empty-view"]'), 'empty content returns when loading ends')
      assert.ok(f.document.querySelector('[data-user-raycast-action="empty"]'), 'the restored empty action is active')
    } finally { f.close() }
  }
})

test('EmptyView child actions retain click, keyboard shortcut, pending, outcome and retry behavior', async () => {
  const f = await setup(frame([empty('retry', {})]))
  try {
    const button = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="retry"]')!
    button.click(); await flush()
    assert.equal(f.events.at(-1)?.kind, 'action'); assert.equal(f.events.at(-1)?.eventId, 'retry')
    assert.equal(button.disabled, true, 'the pending action is disabled')
    f.outcome('retry', false, 'Search failed'); await flush()
    assert.equal(button.disabled, false, 'failure re-enables the same retry action')
    button.click(); await flush(); assert.equal(f.events.filter(event => event.eventId === 'retry').length, 2)
    f.outcome('retry', true); await flush()
    const shortcutAction = action('shortcut', { shortcut: JSON.stringify({ modifiers: ['cmd'], key: 'r' }) })
    f.emit(frame([{ ...empty('shortcut', {}), children: [{ type: 'raycast-action-panel', props: {}, children: [shortcutAction] }] }])); await flush()
    const control = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="shortcut"]')!
    const shortcut = new f.dom.window.KeyboardEvent('keydown', { key: 'r', metaKey: true, bubbles: true, cancelable: true })
    control.dispatchEvent(shortcut); await flush()
    assert.equal(shortcut.defaultPrevented, true)
    assert.equal(f.events.at(-1)?.eventId, 'shortcut')
  } finally { f.close() }
})

test('a pending EmptyView action cannot be reused after rows replace the empty projection', async () => {
  let release!: () => void
  const f = await setup(frame([empty('queued', {})]), () => new Promise<void>(resolve => { release = resolve }))
  try {
    const old = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="queued"]')!
    old.click(); await flush()
    assert.equal(old.disabled, true)
    f.emit(frame([{ type: 'raycast-list-item', props: { id: 'row', title: 'Result' }, children: [] }])); await flush()
    assert.equal(f.document.querySelector('[data-slot="empty-view"]'), null)
    assert.equal(f.document.querySelector('[data-user-raycast-action="queued"]'), null)
    release(); await flush()
    old.click(); await flush()
    assert.equal(f.events.filter(event => event.eventId === 'queued').length, 1, 'a retired pending action cannot enqueue again')
    assert.equal(f.document.querySelector('[data-item-id="row"]')?.textContent?.includes('Result'), true)
  } finally { f.close() }
})

test('EmptyView actions restore focus to the current handle after an owning patch', async () => {
  const f = await setup(frame([empty('focus', {})]))
  try {
    const old = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="focus"]')!
    old.focus()
    f.emit(frame([empty('focus', { iconLight: vector('#123456'), iconDark: vector('#123456') })])); await flush()
    const current = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="focus"]')!
    assert.notEqual(current, old)
    assert.equal(f.document.activeElement, current, 'a replacement action with the same owner handle receives its prior focus')
  } finally { f.close() }
})

test('Enter activates the first EmptyView action from collection search and leaves secondary buttons native', async () => {
  const view = empty('primary', {})
  view.children[0]!.children.push(action('secondary', { shortcut: JSON.stringify({ modifiers: ['cmd'], key: 's' }) }))
  const f = await setup(frame([view]))
  try {
    const input = f.document.querySelector<HTMLInputElement>('input[aria-label="Search Extension"]')!
    const enter = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    input.dispatchEvent(enter); await flush()
    assert.equal(enter.defaultPrevented, true)
    assert.equal(f.events.at(-1)?.eventId, 'primary', 'Enter from search activates the primary empty action')
    f.outcome('primary', true); await flush()
    const secondary = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="secondary"]')!
    secondary.focus()
    const nativeEnter = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    secondary.dispatchEvent(nativeEnter); await flush()
    assert.equal(nativeEnter.defaultPrevented, false, 'the row does not suppress the focused button native Enter')
    assert.equal(f.events.filter(event => event.eventId === 'secondary').length, 0, 'a synthetic keydown does not route through the primary action')
    secondary.click(); await flush()
    assert.equal(f.events.at(-1)?.eventId, 'secondary', 'the secondary button keeps its own action handle')
  } finally { f.close() }
})

test('EmptyView artwork recovers when its other appearance decodes', async () => {
  const f = await setup(frame([empty('recovery', { iconLight: vector('#247a98'), iconDark: png })]))
  try {
    const control = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="recovery"]')!
    const icon = f.document.querySelector<HTMLElement>('[data-slot="empty-view-icon"]')!
    control.focus()
    icon.querySelector('img')!.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'Some empty view artwork could not be displayed.')

    f.applyTheme({ mode: 'light', skinId: null, revision: 1 })
    await flush()
    const image = icon.querySelector<HTMLImageElement>('img')
    assert.ok(image, 'the empty view must show its valid light artwork without a new frame')
    assert.match(Buffer.from(image.src.split(',')[1]!, 'base64').toString(), /#247a98/i)
    image.dispatchEvent(new f.dom.window.Event('load'))
    assert.equal(userRaycastUnhiddenAlert(f.document), null)
    assert.equal(f.document.activeElement, control)
    assert.equal(f.events.length, 0)
  } finally { f.close() }
})
