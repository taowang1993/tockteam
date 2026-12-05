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

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
const vector = (fill: string): string => `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><rect width="20" height="20" fill="${fill}"/></svg>`).toString('base64')}`
type Node = { type: string; props: Record<string, unknown>; children: Node[] }
const option = (value: string, title: string, extra: Record<string, unknown> = {}): Node => ({ type: 'raycast-dropdown-item', props: { value, title, ...extra }, children: [] })
const accessory = (grid: boolean, extra: Record<string, unknown> = {}): Node => ({
  type: 'raycast-dropdown',
  props: { fieldKind: 'dropdown', fieldEventId: `${grid ? 'grid' : 'list'}-filter`, focusRequest: 0, value: 'image', tooltip: 'Filter by Type', seedSelection: false, filtering: true, ...extra },
  children: [
    option('image', 'Images', { iconLight: png, iconDark: png, iconTooltip: 'Image Type' }),
    option('plain', 'Plain Text'),
  ],
})
const frame = (grid = false, extra: Record<string, unknown> = {}): Node => ({
  type: 'root', props: { searchable: true }, children: [{ type: grid ? 'raycast-grid' : 'raycast-list', props: { filtering: true }, children: [accessory(grid, extra)] }],
})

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
  let listener: ((message: UserRaycastMessage) => void) | undefined, revision = -1
  const events: UserRaycastEvent[] = []
  const emit = (tree: Node, type: 'ready' | 'patch' = 'patch', sessionId = 'dropdown-images-session'): void => {
    revision = type === 'ready' ? 0 : revision + 1
    listener?.({ type, extensionId: 'dropdown-images-fixture', sessionId, revision, root: tree })
  }
  const bridge = {
    userRaycastState: async () => ({ installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false }),
    userRaycastOpen: async () => emit(root, 'ready'), userRaycastClose: async () => {},
    userRaycastEvent: async (event: UserRaycastEvent) => { events.push(event); await onEvent?.(event) },
    onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element); await flush()
  document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  return {
    dom, document, events, view, emit,
    applyTheme,
    trigger: () => { const button = document.querySelector<HTMLButtonElement>('button[aria-haspopup="listbox"]'); assert.ok(button); return button },
    choices: () => [...document.querySelectorAll<HTMLButtonElement>('[role="option"]')],
    search: () => document.querySelector<HTMLInputElement>('input[aria-label="Search Filter by Type"]')!,
    query: (value: string) => { const search = document.querySelector<HTMLInputElement>('input[aria-label="Search Filter by Type"]')!; search.value = value; search.dispatchEvent(new dom.window.Event('input', { bubbles: true })) },
    outcome: (message: string) => listener?.({ type: 'outcome', extensionId: 'dropdown-images-fixture', sessionId: 'dropdown-images-session', revision, eventId: 'unrelated', succeeded: false, message }),
    close: () => { view.dispose(); dom.window.close() },
  }
}

test('List and Grid filter choices render optional icons beside unchanged labels', async () => {
  for (const grid of [false, true]) {
    const f = await setup(frame(grid))
    try {
      const trigger = f.trigger()
      const selectedIcon = trigger.querySelector<HTMLElement>('[data-slot="dropdown-icon"]')
      assert.ok(selectedIcon, 'the selected filter choice shows its decorative icon in the trigger')
      assert.equal(selectedIcon.style.width, '16px')
      assert.equal(selectedIcon.style.height, '16px')
      assert.equal(selectedIcon.getAttribute('aria-hidden'), 'true')
      assert.equal(trigger.textContent, 'Images', 'the selected control keeps its original accessible label text')
      assert.equal(trigger.getAttribute('aria-label'), 'Filter by Type')

      trigger.click()
      const choices = f.choices()
      assert.deepEqual(choices.map(choice => choice.textContent), ['Images', 'Plain Text'])
      const icon = choices[0]!.querySelector<HTMLElement>('[data-slot="dropdown-icon"]')
      assert.ok(icon, 'the visible choice shows its decorative icon')
      assert.equal(icon.style.width, '16px')
      assert.equal(icon.style.height, '16px')
      assert.equal(icon.getAttribute('aria-hidden'), 'true')
      assert.equal(icon.querySelector('img')?.alt, '')
      assert.equal(icon.title, 'Image Type')
      assert.equal(choices[0]!.getAttribute('aria-label'), null)
      assert.equal(userRaycastUnhiddenAlert(f.document, '[role="alert"][aria-live="polite"]'), null)
    } finally { f.close() }
  }
})

test('dropdown template and tint icons follow all eight palettes without disturbing focused filter controls', async () => {
  const themed = (value: string, title: string): Node => option(value, title, {
    iconLight: vector('raycast-primary-text'), iconDark: vector('raycast-primary-text'),
    iconRenderingLight: 'template', iconRenderingDark: 'template',
    iconTintLight: 'raycast-blue', iconTintDark: 'raycast-red', iconTintAdjustContrast: true,
    iconTooltip: `${title} artwork`,
  })
  const root = frame(false)
  root.children[0]!.children[0]!.children = [themed('image', 'Images'), option('plain', 'Plain Text')]
  const f = await setup(root)
  try {
    const trigger = f.trigger()
    trigger.click()
    const search = f.search(), oldChoice = f.choices()[0]!
    search.focus(); search.value = 'Images'; search.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    await flush()
    assert.equal(oldChoice.isConnected, false, 'query changes retire the previous option controls')
    const choice = f.choices()[0]!
    const choiceIcon = choice.querySelector<HTMLElement>('[data-slot="dropdown-icon"]')!
    const triggerIcon = trigger.querySelector<HTMLElement>('[data-slot="dropdown-icon"]')!
    const palettes = (['dark', 'light'] as const).flatMap(mode => [null, ...TOCKTEAM_SKINS.map(skin => skin.id)].map(skinId => ({ mode, skinId, revision: 0 })))
    assert.equal(palettes.length, 8)
    for (const palette of palettes) {
      f.applyTheme(palette); await flush()
      const theme = palette
      for (const icon of [choiceIcon, triggerIcon]) {
        assert.equal(icon.isConnected, true, `${palette.mode}/${palette.skinId}: keep icon container`)
        const image = icon.querySelector<HTMLImageElement>('img')!
        const svg = Buffer.from(image.src.split(',')[1]!, 'base64').toString('utf8')
        assert.ok(svg.includes(`fill="${userRaycastImageTint('raycast-primary-text', theme)}"`), `${palette.mode}/${palette.skinId}: repaint template SVG`)
        const expectedTint = f.document.createElement('span')
        expectedTint.style.backgroundColor = userRaycastImageTint(palette.mode === 'dark' ? 'raycast-red' : 'raycast-blue', theme)!
        assert.equal(icon.querySelector<HTMLElement>('[data-grid-image-tint]')?.style.backgroundColor, expectedTint.style.backgroundColor)
        assert.equal(image.alt, '')
      }
      assert.equal(f.document.activeElement, search, `${palette.mode}/${palette.skinId}: keep filter query focused`)
      assert.equal(userRaycastUnhiddenAlert(f.document, '[role="alert"][aria-live="polite"]'), null)
    }
    assert.equal(f.trigger(), trigger)
    assert.equal(f.choices()[0], choice)
    assert.equal(trigger.textContent, 'Images')
  } finally { f.close() }
})

test('fallback dropdown icons promote on failure and stale decodes cannot change patches, queries, paging, reopen, or disposal', async () => {
  const fallback = vector('#00ff00')
  const imageChoice = (value: string, title: string): Node => option(value, title, { iconLight: png, iconDark: png, iconFallbackLight: fallback, iconFallbackDark: fallback, iconTooltip: title })
  const root = frame(false)
  root.children[0]!.children[0]!.props.value = 'choice-0'
  root.children[0]!.children[0]!.children = [imageChoice('choice-0', 'Choice 0'), ...Array.from({ length: 69 }, (_, index) => option(`choice-${index + 1}`, `Choice ${index + 1}`))]
  const f = await setup(root)
  try {
    const trigger = f.trigger(), primary = trigger.querySelector<HTMLImageElement>('[data-slot="dropdown-icon"] img')!
    assert.ok(primary)
    primary.dispatchEvent(new f.dom.window.Event('error')); await flush()
    const shownFallback = trigger.querySelector<HTMLImageElement>('[data-slot="dropdown-icon"] img')!
    assert.notEqual(shownFallback, primary)
    assert.match(shownFallback.src, /^data:image\/svg\+xml;base64,/u)
    assert.equal(trigger.textContent, 'Choice 0')

    trigger.click()
    const search = f.search(); search.value = 'Choice'; search.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    const staleChoiceIcon = f.choices()[0]!.querySelector<HTMLImageElement>('[data-slot="dropdown-icon"] img')!
    const patched = frame(false)
    patched.children[0]!.children[0]!.children = [imageChoice('image', 'Images'), option('plain', 'Plain Text')]
    f.emit(patched); await flush()
    const current = f.trigger().querySelector<HTMLImageElement>('[data-slot="dropdown-icon"] img')!
    shownFallback.dispatchEvent(new f.dom.window.Event('error')); staleChoiceIcon.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(f.trigger().querySelector('img'), current, 'retired fallback and choice callbacks cannot repaint the patched filter')
    assert.equal(userRaycastUnhiddenAlert(f.document, '[role="alert"][aria-live="polite"]'), null)

    f.emit(root); await flush()
    f.query('Choice'); await flush()
    const choiceWithImage = f.choices()[0]!
    const pageNext = [...f.document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.getAttribute('aria-label') === 'Next Options')
    assert.ok(pageNext)
    pageNext.click(); await flush()
    assert.equal(f.choices().length, 6)
    assert.equal(f.choices()[0]!.textContent, 'Choice 64')
    choiceWithImage.querySelector('img')?.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(f.trigger().getAttribute('aria-expanded'), 'true')

    const retired = f.trigger().querySelector<HTMLImageElement>('img')!
    f.emit(patched, 'ready', 'dropdown-images-reopened'); await flush()
    const reopened = f.trigger().querySelector<HTMLImageElement>('img')!
    retired.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(f.trigger().querySelector('img'), reopened)
    f.view.dispose(); reopened.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(f.trigger().querySelector('img'), reopened, 'disposal retires pending decode callbacks')
  } finally { f.close() }
})

test('invalid dropdown icon pairs never load, and a corrected patch clears only its own error revision', async () => {
  const valid = option('image', 'Images', { iconLight: png, iconDark: png })
  const invalid: Array<[string, Record<string, unknown>]> = [
    ['missing normalized appearance', { iconLight: png }],
    ['remote source', { iconLight: 'https://example.invalid/icon.png', iconDark: png }],
    ['unsafe SVG', { iconLight: vector('url(https://example.invalid/)'), iconDark: png }],
    ['unknown rendering pair', { iconLight: png, iconDark: png, iconRenderingLight: 'stretch', iconRenderingDark: 'stretch' }],
    ['orphan tint', { iconLight: png, iconDark: png, iconTintLight: 'raycast-blue' }],
  ]
  const f = await setup(frame())
  try {
    for (const [name, props] of invalid) {
      const bad = option('image', 'Images', props), tree = frame()
      tree.children[0]!.children[0]!.children = [bad, option('plain', 'Plain Text')]
      f.emit(tree); await flush()
      const errorFrame = f.document.querySelector('[data-dropdown-icon-error="true"]')
      assert.ok(errorFrame, `${name}: mark the invalid icon owner`)
      assert.equal(errorFrame!.querySelector('img'), null, `${name}: do not create an image that could load`)
      assert.equal(userRaycastUnhiddenAlert(f.document, '[role="alert"][aria-live="polite"]')?.textContent, 'Some filter icons could not be displayed.')
      const corrected = frame()
      corrected.children[0]!.children[0]!.children = [valid, option('plain', 'Plain Text')]
      f.emit(corrected); await flush()
      assert.equal(f.document.querySelector('[data-dropdown-icon-error="true"]'), null)
      assert.equal(userRaycastUnhiddenAlert(f.document, '[role="alert"][aria-live="polite"]'), null)
      assert.ok(f.document.querySelector('[data-slot="dropdown-icon"] img'))
    }
    const bad = option('image', 'Images', { iconLight: png })
    const tree = frame(); tree.children[0]!.children[0]!.children = [bad]
    f.emit(tree); await flush()
    f.outcome('Some filter icons could not be displayed.'); await flush()
    const corrected = frame(); corrected.children[0]!.children[0]!.children = [valid]
    f.emit(corrected); await flush()
    assert.equal(userRaycastUnhiddenAlert(f.document, '[role="alert"][aria-live="polite"]')?.textContent, 'Some filter icons could not be displayed.', 'matching text from an unrelated action outcome remains owned by that outcome')
  } finally { f.close() }
})

test('dropdown icon updates preserve pending field acknowledgement, search ownership, and accessible choice names', async () => {
  let acknowledge!: () => void
  const f = await setup(frame(false, { seedSelection: false }), event => event.kind === 'fieldChanged' ? new Promise<void>(resolve => { acknowledge = resolve }) : undefined)
  try {
    const trigger = f.trigger()
    trigger.click()
    assert.equal(trigger.getAttribute('aria-expanded'), 'true')
    assert.deepEqual(f.choices().map(choice => choice.textContent), ['Images', 'Plain Text'])
    const choice = f.choices()[1]!
    assert.equal(choice.getAttribute('aria-label'), null)
    choice.click(); await flush()
    assert.equal(f.events.filter(event => event.kind === 'fieldChanged').length, 1)
    assert.equal(f.events.find(event => event.kind === 'fieldChanged')?.value, 'plain')
    assert.equal(f.trigger().textContent, 'Plain Text', 'the control displays its optimistic choice while waiting for acknowledgement')
    assert.equal(f.trigger().getAttribute('aria-label'), 'Filter by Type')
    assert.equal(f.trigger().querySelector('[data-slot="dropdown-icon"]'), null, 'a plain option omits the decorative icon')
    assert.equal(typeof acknowledge, 'function', 'selection callback remains owned by the filter control')
    f.emit(frame(false, { value: 'image', seedSelection: false })); await flush()
    assert.equal(f.trigger().textContent, 'Plain Text', 'older patches cannot overwrite the unacknowledged filter choice')
    f.emit(frame(false, { value: 'plain', seedSelection: false })); acknowledge(); await flush()
    assert.equal(f.trigger().textContent, 'Plain Text')
    assert.equal(f.trigger().getAttribute('aria-expanded'), 'false')
    assert.equal(f.document.querySelector<HTMLInputElement>('[aria-label="Search Extension"]')?.value, '')
    f.trigger().click()
    assert.equal(f.document.activeElement, f.search(), 'keyboard selection starts in the filter search field')
    for (const key of ['ArrowDown', 'Enter']) {
      f.document.activeElement!.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      await flush()
    }
    assert.equal(f.events.filter(event => event.kind === 'fieldChanged').length, 2)
    assert.equal(f.events.findLast(event => event.kind === 'fieldChanged')?.value, 'image')
    assert.equal(f.trigger().textContent, 'Images')
    assert.ok(f.trigger().querySelector('[data-slot="dropdown-icon"] img'))
    acknowledge(); await flush()
  } finally { f.close() }
})

test('filter dropdown artwork recovers when its other appearance decodes', async () => {
  const initial = frame()
  initial.children[0]!.children[0]!.children[0]!.props.iconLight = vector('#247a98')
  const f = await setup(initial)
  try {
    const trigger = f.trigger()
    trigger.click()
    const search = f.search()
    await flush()
    assert.equal(f.document.activeElement, search)
    const eventsBeforeTheme = f.events.length
    const option = f.choices()[0]!
    const descendants = [trigger, option]
    const alert = () => userRaycastUnhiddenAlert(f.document, '[role="alert"][aria-live="polite"]')
    for (const target of descendants) target.querySelector('img')!.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(alert()?.textContent, 'Some filter icons could not be displayed.')

    f.applyTheme({ mode: 'light', skinId: null, revision: 1 })
    await flush()
    const images = descendants.map(target => target.querySelector<HTMLImageElement>('img'))
    for (const image of images) {
      assert.ok(image, 'the trigger and open option must show the valid light icon')
      assert.match(Buffer.from(image.src.split(',')[1]!, 'base64').toString(), /#247a98/i)
    }
    images[0]!.dispatchEvent(new f.dom.window.Event('load'))
    assert.equal(alert()?.textContent, 'Some filter icons could not be displayed.', 'the still-loading option retains its error')
    images[1]!.dispatchEvent(new f.dom.window.Event('load'))
    assert.equal(alert(), null)
    assert.equal(f.choices()[0], option)
    assert.equal(f.document.activeElement, search)
    assert.equal(f.events.length, eventsBeforeTheme)
  } finally { f.close() }
})

test('a filter redraw retires the previous choice artwork error', async () => {
  let acknowledgeFocus!: () => void
  const focusAcknowledgement = new Promise<void>(resolve => { acknowledgeFocus = resolve })
  const initial = frame()
  initial.children[0]!.children[0]!.children[0]!.props.iconLight = vector('#247a98')
  const f = await setup(initial, event => event.kind === 'fieldFocused' ? focusAcknowledgement : undefined)
  try {
    f.trigger().click()
    await flush()
    const oldImage = f.trigger().querySelector('img')!
    const alert = () => userRaycastUnhiddenAlert(f.document, '[role="alert"][aria-live="polite"]')
    oldImage.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(alert()?.textContent, 'Some filter icons could not be displayed.')

    f.applyTheme({ mode: 'light', skinId: null, revision: 1 })
    acknowledgeFocus()
    await flush()
    const replacement = f.trigger().querySelector('img')
    assert.ok(replacement)
    assert.notEqual(replacement, oldImage)
    assert.match(Buffer.from(replacement.src.split(',')[1]!, 'base64').toString(), /#247a98/i)
    assert.equal(alert(), null)
    assert.equal(f.document.activeElement, f.search())
  } finally { acknowledgeFocus(); f.close() }
})
