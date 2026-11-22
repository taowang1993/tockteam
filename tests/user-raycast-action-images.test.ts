import assert from 'node:assert/strict'
import { userRaycastUnhiddenAlert } from './fixtures/user-raycast-unhidden-alert.ts'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import { launcherOriginalThemeTokens } from '../src/launcher-theme.ts'
import { TOCKTEAM_SKINS } from '../plugins/skins/src/skins.ts'
import { userRaycastImageTint } from '../src/user-raycast-image-tint.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const { JSDOM } = require('jsdom')
const flush = () => new Promise(resolve => setImmediate(() => setImmediate(resolve)))
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
const vector = (fill: string): string => `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><rect width="20" height="20" fill="${fill}"/></svg>`).toString('base64')}`
type Node = { type: string; props: Record<string, unknown>; children: Node[] }
const action = (id: string): Node => ({ type: 'raycast-action', props: {
  title: `Action ${id}`, actionEventId: id, style: 'destructive',
  shortcut: JSON.stringify({ modifiers: ['cmd'], key: 'j' }),
  iconLight: png, iconDark: png, iconMask: 'circle',
}, children: [] })
const actionPanel = (...actions: Node[]): Node => ({ type: 'raycast-action-panel', props: {}, children: actions })

async function setup(content: Node, run?: (event: unknown) => Promise<void> | void) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  const applyTheme = (mode: 'light' | 'dark', skinId: string | null = null): void => {
    const skin = skinId === null ? undefined : TOCKTEAM_SKINS.find(item => item.id === skinId)
    const tokens = skin ? skin.palettes[mode].tokens : launcherOriginalThemeTokens(mode)
    document.documentElement.style.colorScheme = mode
    if (skinId === null) delete document.documentElement.dataset.tockteamSkin
    else document.documentElement.dataset.tockteamSkin = skinId
    for (const [name, value] of Object.entries(tokens)) document.documentElement.style.setProperty(name, value)
  }
  applyTheme('dark')
  let listener: ((message: UserRaycastMessage) => void) | undefined
  let revision = 0
  const events: unknown[] = []
  const root = (node: Node): Node => ({ type: 'root', props: {}, children: [node] })
  const emit = (node: Node): void => listener?.({ type: 'patch', extensionId: 'action-images', sessionId: 'action-session', revision: ++revision, root: root(node) })
  const outcome = (message: string, succeeded = false, eventId = 'action'): void => listener?.({ type: 'outcome', extensionId: 'action-images', sessionId: 'action-session', revision, eventId, succeeded, message })
  const bridge = {
    userRaycastState: async () => ({ installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false }),
    userRaycastOpen: async () => listener?.({ type: 'ready', extensionId: 'action-images', sessionId: 'action-session', revision: 0, root: root(content) }),
    userRaycastClose: async () => {}, userRaycastEvent: async (event: unknown) => { events.push(event); await run?.(event) },
    onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element); await flush()
  document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  return { dom, document, view, events, applyTheme, emit, outcome, close: () => { view.dispose(); dom.window.close() } }
}

test('collection, Detail, and Form action icons render as decorative contained artwork without changing action semantics', async () => {
  const roots: Array<{ name: string; content: Node; id: string }> = [
    { name: 'selected collection row', id: 'row', content: { type: 'raycast-list', props: { selectedItemId: 'item' }, children: [{ type: 'raycast-list-item', props: { id: 'item', title: 'Selected Item' }, children: [actionPanel(action('row'))] }] } },
    { name: 'standalone Detail', id: 'detail', content: { type: 'raycast-detail', props: { markdown: 'Details' }, children: [actionPanel(action('detail'))] } },
    { name: 'Form', id: 'form', content: { type: 'raycast-form', props: { formId: 'form' }, children: [actionPanel(action('form'))] } },
  ]

  for (const fixture of roots) {
    const f = await setup(fixture.content)
    try {
      const control = f.document.querySelector<HTMLButtonElement>(`button[data-user-raycast-action="${fixture.id}"]`)
      assert.ok(control, `${fixture.name}: action button should render`)
      assert.equal(control.getAttribute('aria-label'), `Action ${fixture.id}`, `${fixture.name}: retain the exact accessible title`)
      const expectedShortcuts = fixture.id === 'form' ? 'Meta+Enter Meta+J' : 'Meta+J'
      assert.equal(control.getAttribute('aria-keyshortcuts'), expectedShortcuts, `${fixture.name}: retain the applicable shortcuts`)
      assert.equal(control.style.color, 'var(--dsw-alias-state-error-primary)', `${fixture.name}: retain destructive styling`)
      assert.equal(control.getAttribute('aria-description'), 'Destructive Action', `${fixture.name}: retain the destructive description`)
      assert.ok(control.textContent?.includes(`Action ${fixture.id}`), `${fixture.name}: keep the readable action title`)

      const icon = control.querySelector<HTMLElement>('[data-slot="action-icon"]')
      assert.ok(icon, `${fixture.name}: owning action icon container should render`)
      assert.equal(icon.style.width, '16px', `${fixture.name}: owning icon container is 16px wide`)
      assert.equal(icon.style.height, '16px', `${fixture.name}: owning icon container is 16px high`)
      assert.ok(icon.closest('[aria-hidden="true"]'), `${fixture.name}: artwork is decorative`)
      const image = icon.querySelector('img')
      assert.ok(image, `${fixture.name}: action icon artwork should render inside its button`)
      assert.equal(image.getAttribute('alt'), '', `${fixture.name}: artwork adds no accessible label`)
      assert.equal(image.style.objectFit, 'contain', `${fixture.name}: artwork is contained`)
      assert.equal(image.src, png, `${fixture.name}: use the inert supplied image data`)
      assert.equal(control.querySelectorAll('button').length, 0, `${fixture.name}: artwork adds no nested interactive control`)
      assert.equal(f.document.querySelector('svg, script, iframe, [data-user-raycast-action] img[alt]:not([alt=""])'), null, `${fixture.name}: no active markup or exposed image control`)
      assert.doesNotMatch(control.outerHTML, /(?:file:|https?:|\/Users\/|\.\.\/)/u, `${fixture.name}: do not expose a raw path or remote URL`)
    } finally { f.close() }
  }
})

test('action icon template and tint follow all eight theme palettes while the focused action stays in place', async () => {
  const template = vector('raycast-primary-text')
  const node = action('palette')
  Object.assign(node.props, {
    iconLight: template, iconDark: template,
    iconRenderingLight: 'template', iconRenderingDark: 'template',
    iconTintLight: '#202020', iconTintDark: '#202020', iconTintAdjustContrast: true,
  })
  const f = await setup({ type: 'raycast-detail', props: { markdown: 'Palette Actions' }, children: [actionPanel(node)] })
  try {
    const control = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="palette"]')!
    const icon = control.querySelector<HTMLElement>('[data-slot="action-icon"]')!
    control.focus()
    const palettes = (['dark', 'light'] as const).flatMap(mode => [null, ...TOCKTEAM_SKINS.map(skin => skin.id)].map(skinId => ({ mode, skinId })))
    assert.equal(palettes.length, 8, 'exercise both appearances across the built-in and TockTeam palettes')
    for (const palette of palettes) {
      f.applyTheme(palette.mode, palette.skinId)
      await flush()
      assert.equal(f.document.activeElement, control, `${palette.mode}/${palette.skinId}: preserve focus`)
      assert.equal(f.document.querySelector('[data-user-raycast-action="palette"]'), control, `${palette.mode}/${palette.skinId}: retain the action node`)
      assert.equal(control.querySelector('[data-slot="action-icon"]'), icon, `${palette.mode}/${palette.skinId}: retain the owning icon node`)
      const expected = userRaycastImageTint('#202020', { ...palette, revision: 0 })!
      const expectedColor = f.document.createElement('span'); expectedColor.style.backgroundColor = expected
      assert.equal(icon.querySelector<HTMLElement>('[data-grid-image-tint]')?.style.backgroundColor, expectedColor.style.backgroundColor, `${palette.mode}/${palette.skinId}: repaint the tint`)
      const image = icon.querySelector<HTMLImageElement>('img')!
      const svg = Buffer.from(image.src.split(',')[1]!, 'base64').toString('utf8')
      const templateColor = userRaycastImageTint('raycast-primary-text', { ...palette, revision: 0 })!
      assert.ok(svg.includes(`fill="${templateColor}"`), `${palette.mode}/${palette.skinId}: resolve the SVG template color`)
      assert.equal(control.getAttribute('aria-label'), 'Action palette')
      assert.equal(control.getAttribute('aria-description'), 'Destructive Action')
      assert.equal(control.querySelectorAll('button').length, 0)
    }
  } finally { f.close() }
})

test('an action icon shows its healthy appearance after an image error in the same command', async () => {
  const item = action('appearance')
  item.props.iconLight = vector('#247a98')
  const f = await setup({ type: 'raycast-detail', props: { markdown: 'Image Recovery' }, children: [actionPanel(item)] })
  try {
    const button = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="appearance"]')!
    button.focus()
    const first = button.querySelector<HTMLImageElement>('img')!
    first.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'This action icon cannot be displayed.')

    f.applyTheme('light')
    await flush()
    const stale = button.querySelector<HTMLImageElement>('img')
    assert.ok(stale, 'the other appearance must load without a patch or reopening the command')
    f.applyTheme('dark')
    await flush()
    stale.dispatchEvent(new f.dom.window.Event('load'))
    assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'This action icon cannot be displayed.')
    button.querySelector('img')!.dispatchEvent(new f.dom.window.Event('error'))

    f.applyTheme('light')
    await flush()
    const healthy = button.querySelector<HTMLImageElement>('img')!
    assert.match(Buffer.from(healthy.src.split(',')[1]!, 'base64').toString(), /#247a98/i)
    healthy.dispatchEvent(new f.dom.window.Event('load'))
    assert.equal(button.querySelector('[data-action-icon-error]'), null)
    assert.equal(userRaycastUnhiddenAlert(f.document), null)
    assert.equal(f.document.activeElement, button)
    assert.equal(f.events.length, 0)
  } finally { f.close() }
})

test('action icon fallback survives palette changes and stale decode errors after appearance, patch, and disposal', async () => {
  const fallback = vector('#00ff00'), node = action('fallback')
  Object.assign(node.props, { iconFallbackLight: fallback, iconFallbackDark: fallback })
  const root = (entry: Node): Node => ({ type: 'raycast-detail', props: { markdown: 'Fallback Action' }, children: [actionPanel(entry)] })
  const f = await setup(root(node))
  try {
    const control = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="fallback"]')!
    const icon = control.querySelector<HTMLElement>('[data-slot="action-icon"]')!
    const primary = icon.querySelector<HTMLImageElement>('img')!
    primary.dispatchEvent(new f.dom.window.Event('error'))
    await flush()
    const fallbackImage = icon.querySelector<HTMLImageElement>('img')!
    assert.notEqual(fallbackImage, primary)
    assert.match(fallbackImage.src, /^data:image\/svg\+xml;base64,/u)

    f.applyTheme('dark', TOCKTEAM_SKINS[0]!.id); await flush()
    assert.equal(icon.querySelector('img'), fallbackImage, 'palette-only repaint retains the loaded fallback')
    f.applyTheme('light'); await flush()
    const current = icon.querySelector<HTMLImageElement>('img')!
    assert.notEqual(current, fallbackImage, 'appearance replacement restores the current primary source')
    fallbackImage.dispatchEvent(new f.dom.window.Event('error'))
    primary.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(icon.querySelector('img'), current, 'retired decode failures cannot replace the current image')

    const replacement = action('fallback')
    Object.assign(replacement.props, { iconFallbackLight: fallback, iconFallbackDark: fallback })
    f.emit(root(replacement)); await flush()
    const replacementImage = f.document.querySelector<HTMLImageElement>('[data-user-raycast-action="fallback"] [data-slot="action-icon"] img')!
    current.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(f.document.querySelector('[data-user-raycast-action="fallback"] [data-slot="action-icon"] img'), replacementImage, 'same-session patches retire the previous decoder')

    f.view.dispose()
    replacementImage.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(f.document.querySelector('[data-user-raycast-action="fallback"] [data-slot="action-icon"] img'), replacementImage, 'disposal retires pending decodes')
  } finally { f.close() }
})

test('malformed action image packets fail locally, recover on a valid patch, and preserve separately owned feedback', async () => {
  const valid = action('invalid'), root = (entry: Node): Node => ({ type: 'raycast-detail', props: { markdown: 'Image Validation' }, children: [actionPanel(entry)] })
  const f = await setup(root(valid))
  try {
    const malformed: Array<[string, Record<string, unknown>]> = [
      ['missing source pair', { iconLight: png }],
      ['orphan tint fields', { iconLight: png, iconDark: png, iconTintLight: '#202020' }],
      ['remote source', { iconLight: 'https://example.invalid/icon.png', iconDark: 'https://example.invalid/icon.png' }],
      ['unknown rendering mode', { iconLight: png, iconDark: png, iconRenderingLight: 'stretch' }],
      ['fallback rendering mode without a matching fallback', { iconLight: png, iconDark: png, iconFallbackRenderingLight: 'template' }],
      ['malformed image data', { iconLight: 'data:image/png;base64,invalid', iconDark: png }],
    ]
    for (const [name, fields] of malformed) {
      const bad = action('invalid');
      for (const key of ['iconLight', 'iconDark', 'iconFallbackLight', 'iconFallbackDark', 'iconRenderingLight', 'iconRenderingDark', 'iconFallbackRenderingLight', 'iconFallbackRenderingDark', 'iconTintLight', 'iconTintDark', 'iconTintAdjustContrast', 'iconMask']) delete bad.props[key]
      Object.assign(bad.props, fields)
      f.emit(root(bad)); await flush()
      const control = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="invalid"]')
      assert.ok(control, `${name}: retain the action button`)
      assert.ok(control.querySelector('[data-action-icon-error]'), `${name}: show a local icon error marker`)
      assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'This action icon cannot be displayed.', `${name}: show owned feedback`)
      assert.equal(control.querySelector('img'), null, `${name}: do not load malformed content`)

      const recovered = action('invalid')
      f.emit(root(recovered)); await flush()
      assert.ok(f.document.querySelector('[data-user-raycast-action="invalid"] [data-slot="action-icon"] img'), `${name}: corrected patch restores the artwork`)
      assert.equal(userRaycastUnhiddenAlert(f.document), null, `${name}: valid patch clears its own feedback`)
    }

  } finally { f.close() }
})

test('the permitted template rendering mode accepts valid raster image resources', async () => {
  const permitted = action('raster-template')
  Object.assign(permitted.props, { iconRenderingLight: 'template', iconRenderingDark: 'template' })
  const f = await setup({ type: 'raycast-detail', props: { markdown: 'Classifier Compatibility' }, children: [actionPanel(permitted)] })
  try {
    const control = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="raster-template"]')!
    assert.ok(control.querySelector('[data-slot="action-icon"] img'))
    assert.equal(control.querySelector('[data-action-icon-error]'), null)
    assert.equal(userRaycastUnhiddenAlert(f.document), null)
  } finally { f.close() }
})

test('valid icon recovery does not clear identical feedback owned by an unrelated action outcome', async () => {
  const invalid = action('ownership')
  Object.assign(invalid.props, { iconLight: png })
  delete invalid.props.iconDark; delete invalid.props.iconMask
  const root = (entry: Node): Node => ({ type: 'raycast-detail', props: { markdown: 'Feedback Ownership' }, children: [actionPanel(entry)] })
  const f = await setup(root(invalid))
  try {
    await flush()
    assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'This action icon cannot be displayed.')
    f.outcome('This action icon cannot be displayed.', false, 'independent-failure'); await flush()
    f.emit(root(action('ownership'))); await flush()
    assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'This action icon cannot be displayed.', 'a valid patch must not clear identical feedback owned by an action outcome')
  } finally { f.close() }
})

test('action icons work with toolbar and selected Detail buttons, click and shortcut outcomes, and pending recovery', async () => {
  const toolbar = action('toolbar'), selected = action('selected-detail')
  const row: Node = { type: 'raycast-list-item', props: { id: 'item', title: 'Selected Item' }, children: [{ type: 'raycast-detail', props: { markdown: 'Selected Details' }, children: [actionPanel(selected)] }] }
  const collection: Node = { type: 'raycast-list', props: { isShowingDetail: true, selectedItemId: 'item' }, children: [row, actionPanel(toolbar)] }
  const f = await setup(collection)
  try {
    for (const id of ['toolbar', 'selected-detail']) {
      const control = f.document.querySelector<HTMLButtonElement>(`[data-user-raycast-action="${id}"]`)
      assert.ok(control, `${id}: action is visible`)
      assert.ok(control.querySelector('[data-slot="action-icon"] img'))
      assert.equal(control.getAttribute('aria-label'), `Action ${id}`)
      assert.equal(control.getAttribute('aria-description'), 'Destructive Action')
      assert.equal(control.querySelectorAll('button').length, 0)
    }
    assert.ok(f.document.querySelector('[aria-label="Extension Actions"] [data-user-raycast-action="toolbar"]'))
    assert.ok(f.document.querySelector('[aria-label="Selected Item Detail"] [data-user-raycast-action="selected-detail"]'))
  } finally { f.close() }

  const detail = { type: 'raycast-detail', props: { markdown: 'Interactive Actions' }, children: [actionPanel(action('interactive'))] } as Node
  const active = await setup(detail)
  try {
    const control = active.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="interactive"]')!
    control.click(); await flush()
    assert.equal(active.events.length, 1)
    assert.deepEqual(active.events[0], { sessionId: 'action-session', revision: 0, eventId: 'interactive', kind: 'action' })
    assert.equal(control.disabled, true, 'the action stays pending until its outcome arrives')
    assert.equal(control.getAttribute('aria-label'), 'Action interactive')
    assert.equal(control.style.color, 'var(--dsw-alias-state-error-primary)')
    active.outcome('Action Failed', false, 'interactive'); await flush()
    assert.equal(control.disabled, false, 'an outcome releases the pending action')
    assert.equal(userRaycastUnhiddenAlert(active.document)?.textContent, 'Action Failed')

    const shortcut = new active.dom.window.KeyboardEvent('keydown', { key: 'j', metaKey: true, bubbles: true, cancelable: true })
    control.dispatchEvent(shortcut); await flush()
    assert.equal(shortcut.defaultPrevented, true)
    assert.equal(active.events.length, 2, 'the shortcut reuses the visible button action')
    assert.equal(control.disabled, true)
    active.outcome('Action Complete', true, 'interactive'); await flush()
    assert.equal(control.disabled, false)
    assert.ok(Array.from(active.document.querySelectorAll('[role="status"]')).some(status => status.textContent === 'Action Complete'))
    assert.equal(control.getAttribute('aria-label'), 'Action interactive')
    assert.equal(control.getAttribute('aria-description'), 'Destructive Action')
    assert.equal(control.querySelectorAll('button').length, 0)
  } finally { active.close() }
})
