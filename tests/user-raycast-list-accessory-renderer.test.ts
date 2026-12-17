import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import { launcherOriginalThemeTokens, type LauncherThemeProjection } from '../src/launcher-theme.ts'
import { TOCKTEAM_SKINS, tockTeamSkin } from '../plugins/skins/src/skins.ts'
import { userRaycastImageTint } from '../src/user-raycast-image-tint.ts'
import { formatUserRaycastAccessoryDate } from '../src/user-raycast-list-accessory-renderer.ts'
import { userRaycastUnhiddenAlert } from './fixtures/user-raycast-unhidden-alert.ts'
import { createUserRaycastMediaQueries } from './fixtures/user-raycast-media-queries.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
type Node = { type: string; props: Record<string, unknown>; children: Node[] }
const accessory = (props: Record<string, unknown>): Node => ({ type: 'raycast-list-accessory', props, children: [] })
const item = (id: string, children: Node[]): Node => ({ type: 'raycast-list-item', props: { id, title: id, subtitle: 'Hidden in Detail' }, children })
const frame = (items: Node[], detail = false): Node => ({ type: 'root', props: {}, children: [{ type: 'raycast-list', props: { isShowingDetail: detail }, children: items }] })
async function setup(root: Node) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  const applyTheme = (theme: LauncherThemeProjection): void => {
    document.documentElement.style.colorScheme = theme.mode
    if (theme.skinId === null) delete document.documentElement.dataset.tockteamSkin
    else document.documentElement.dataset.tockteamSkin = theme.skinId
    const tokens = theme.skinId === null ? launcherOriginalThemeTokens(theme.mode) : tockTeamSkin(theme.skinId)!.palettes[theme.mode].tokens
    for (const [name, value] of Object.entries(tokens)) document.documentElement.style.setProperty(name, value)
  }
  applyTheme({ mode: 'dark', skinId: null, revision: 0 })
  let listener: ((message: UserRaycastMessage) => void) | undefined, revision = -1
  const events: unknown[] = []
  const emit = (tree: Node) => listener?.({ type: ++revision ? 'patch' : 'ready', extensionId: 'accessories', sessionId: 'accessory-session', revision, root: tree })
  const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false }),
    userRaycastOpen: async () => emit(root), userRaycastClose: async () => {}, userRaycastEvent: async (event: unknown) => { events.push(event) },
    onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element); const media = createUserRaycastMediaQueries(document); await flush()
  document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  return { dom, document, media, view, emit, events, applyTheme,
    retire: () => listener?.({ type: 'retired', extensionId: 'accessories', sessionId: 'accessory-session', revision }),
    outcome: (message: string) => listener?.({ type: 'outcome', extensionId: 'accessories', sessionId: 'accessory-session', revision, eventId: 'fixture-action', succeeded: false, message }),
    close: () => { view.dispose(); dom.window.close() } }
}

test('List accessories keep literal labels, tags and artwork beside Detail while its subtitle is hidden', async () => {
  const literal = '<img src="https://example.invalid/" onerror="alert(1)">'
  const f = await setup(frame([item('Signal', [
    accessory({ kind: 'text', value: literal, tooltip: literal }),
    accessory({ kind: 'tag', value: 'Review' }),
    accessory({ kind: 'icon', iconLight: png, iconDark: png, iconMask: 'circle', tooltip: 'Approved Image' }),
    { type: 'raycast-detail', props: { markdown: 'Detail content' }, children: [] },
  ])], true))
  try {
    const row = f.document.querySelector<HTMLElement>('[data-item-id="Signal"]')!
    const cells = row.querySelectorAll<HTMLElement>('[data-slot="list-accessory"]')
    assert.equal(cells.length, 3, 'Supplied accessories must reach the visible row')
    assert.equal(cells[0]!.textContent, literal); assert.equal(cells[0]!.title, literal)
    assert.equal(cells[0]!.querySelector('img'), null)
    assert.equal(cells[1]!.textContent, 'Review'); assert.equal(cells[1]!.dataset.accessoryTag, 'true')
    const icon = cells[2]!.querySelector<HTMLElement>('[data-slot="accessory-icon"]')!
    assert.equal(icon.style.width, '16px'); assert.equal(icon.style.height, '16px')
    assert.equal(icon.querySelector('img')?.src, png); assert.equal(icon.querySelector('img')?.alt, '')
    assert.equal(cells[2]!.title, 'Approved Image')
    assert.equal(row.textContent?.includes('Hidden in Detail'), false)
    assert.ok(f.document.querySelector('[aria-label="Selected Item Detail"]')?.textContent?.includes('Detail content'))
    assert.equal(f.document.querySelector('script,iframe'), null)
    assert.equal(userRaycastUnhiddenAlert(f.document), null)
  } finally { f.close() }
})

test('accessory label and tag colors follow all eight appearances without replacing the focused row', async () => {
  const props = { kind: 'tag', value: 'Review', colorLight: '#202020', colorDark: '#c0c0c0', colorAdjustContrast: true }
  const f = await setup(frame([item('First', [accessory(props)]), item('Second', [accessory({ kind: 'text', value: 'Next' })])]))
  try {
    const row = f.document.querySelector<HTMLElement>('[data-item-id="First"]')!, signal = row.querySelector<HTMLElement>('[data-slot="list-accessory"]')!
    row.focus()
    for (const theme of (['dark', 'light'] as const).flatMap(mode => [null, ...TOCKTEAM_SKINS.map(skin => skin.id)].map(skinId => ({ mode, skinId, revision: 0 })))) {
      f.applyTheme(theme); await flush()
      const expected = f.document.createElement('span')
      expected.style.color = userRaycastImageTint({ light: '#202020', dark: '#c0c0c0', adjustContrast: true }, theme)!
      assert.equal(signal.style.color, expected.style.color)
      assert.ok(signal.style.backgroundColor.startsWith('color-mix('))
      assert.equal(row.querySelector('[data-slot="list-accessory"]'), signal)
      assert.equal(f.document.activeElement, row)
      assert.equal(signal.querySelector('button,a,input,select,[tabindex]'), null)
      assert.equal(userRaycastUnhiddenAlert(f.document), null)
    }
    row.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    assert.equal(f.document.activeElement?.getAttribute('data-item-id'), 'Second')
    const color = signal.style.color
    f.view.dispose(); f.applyTheme({ mode: 'dark', skinId: null, revision: 1 }); await flush()
    assert.equal(signal.style.color, color)
  } finally { f.close() }
})

test('one owned clock updates all relative dates and stops when dates leave the view or the view is disposed', async t => {
  const pending = new Map<number, () => void>(); let sequence = 0, now = Date.parse('2026-10-18T12:00:00.000Z')
  t.mock.method(Date, 'now', () => now)
  t.mock.method(globalThis, 'setInterval', ((callback: () => void, delay: number) => {
    assert.equal(delay, 60000); pending.set(++sequence, callback); return sequence
  }) as unknown as typeof setInterval)
  t.mock.method(globalThis, 'clearInterval', ((id: number | undefined) => { if (id !== undefined) pending.delete(id) }) as typeof clearInterval)
  const dates = frame([item('Dates', [accessory({ kind: 'date', value: new Date(now).toISOString() }), accessory({ kind: 'tag-date', value: new Date(now - 86400000).toISOString() })])])
  const f = await setup(dates)
  try {
    const labels = f.document.querySelectorAll('time'), row = f.document.querySelector<HTMLElement>('[data-item-id="Dates"]')!
    assert.equal(pending.size, 1); assert.equal(labels[0]!.textContent, 'now'); assert.equal(labels[1]!.textContent, '1d')
    assert.equal(labels[0]!.dateTime, '2026-10-18T12:00:00.000Z'); assert.ok(labels[0]!.getAttribute('aria-label'))
    row.focus(); now += 60000
    for (const callback of pending.values()) callback()
    assert.equal(labels[0]!.textContent, '1m'); assert.equal(f.document.activeElement, row)
    f.emit(frame([item('Plain', [accessory({ kind: 'text', value: 'No Clock' })])]))
    assert.equal(pending.size, 0)
    f.emit(dates); assert.equal(pending.size, 1)
    f.retire(); assert.equal(pending.size, 0)
  } finally { f.close() }
  const second = await setup(dates)
  try {
    assert.equal(pending.size, 1)
    const retained = second.document.querySelector('time')!, late = [...pending.values()][0]!
    second.view.dispose(); assert.equal(pending.size, 0)
    const value = retained.textContent; now += 86400000; late()
    assert.equal(retained.textContent, value)
  } finally { second.close() }
})

test('accessory date labels distinguish recent, past and future instants', () => {
  const now = Date.parse('2026-10-18T12:00:00Z')
  for (const [offset, expected] of [[0, 'now'], [-59999, 'now'], [-60000, '1m'], [-3600000, '1h'], [-86400000, '1d'], [-7 * 86400000, '1w'], [-30 * 86400000, '1mo'], [-365 * 86400000, '1y'], [7200000, 'in 2h']] as const) {
    assert.equal(formatUserRaycastAccessoryDate(new Date(now + offset).toISOString(), now), expected)
  }
})

test('accessory decode fallback retains labels and ignores failures from a replaced theme or disposed view', async () => {
  const svg = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1"/></svg>').toString('base64')}`
  const root = frame([item('Fallback', [accessory({ kind: 'text', value: 'Still Ready', iconLight: png, iconDark: png, iconFallbackDark: svg, iconFallbackRenderingDark: 'template' })])])
  const f = await setup(root)
  try {
    const row = f.document.querySelector<HTMLElement>('[data-item-id="Fallback"]')!, signal = row.querySelector('[data-slot="list-accessory"]')!
    row.focus()
    const primary = signal.querySelector('img')!
    primary.dispatchEvent(new f.dom.window.Event('error'))
    const alternative = signal.querySelector('img')!
    assert.notEqual(alternative, primary); assert.ok(signal.querySelector('[data-grid-image-tint]'))
    f.applyTheme({ mode: 'dark', skinId: TOCKTEAM_SKINS[0]!.id, revision: 0 }); await flush()
    assert.equal(signal.querySelector('img'), alternative)
    f.applyTheme({ mode: 'light', skinId: null, revision: 1 }); await flush()
    const current = signal.querySelector('img')!
    assert.equal(current.src, png); assert.equal(signal.querySelector('[data-grid-image-tint]'), null)
    alternative.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(signal.querySelector('img'), current); assert.equal(f.document.activeElement, row)
    assert.ok(signal.textContent?.includes('Still Ready')); assert.equal(userRaycastUnhiddenAlert(f.document), null)
    f.view.dispose(); current.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(signal.querySelector('img'), current)
  } finally { f.close() }
})

test('malformed accessory packets stay inert and recover without clearing unrelated action feedback', async () => {
  const good = frame([item('Visible', [accessory({ kind: 'text', value: 'Ready' })])]), f = await setup(good)
  try {
    const unsafe = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64')}`
    for (const props of [
      { kind: 'icon', iconLight: png }, { kind: 'icon', iconLight: 'https://example.invalid/image.png', iconDark: png },
      { kind: 'icon', iconLight: unsafe, iconDark: unsafe }, { kind: 'text', value: 'Bad', colorLight: 'url(https://example.invalid/)' },
      { kind: 'date', value: 'yesterday' }, { kind: 'text', value: 'Bad', actionEventId: 'action-0' },
    ]) {
      f.emit(frame([item('Visible', [accessory(props)])]))
      assert.equal(f.document.querySelector('[data-slot="item-title"]')?.textContent, 'Visible')
      assert.equal(f.media.querySelector('img,script,iframe'), null)
      assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'These item accessories cannot be displayed.')
      f.emit(good); assert.equal(userRaycastUnhiddenAlert(f.document), null)
    }
    const nested = accessory({ kind: 'text', value: 'Invalid Children' }); nested.children.push(accessory({ kind: 'text', value: 'Nested' }))
    for (const children of [[nested], Array.from({ length: 65 }, () => accessory({ kind: 'text', value: 'Overflow' }))]) {
      f.emit(frame([item('Visible', children)])); assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'These item accessories cannot be displayed.')
    }
    f.outcome('Action Was Refused'); f.emit(good)
    assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'Action Was Refused')
  } finally { f.close() }
})

test('invalid live accessory colors report owned feedback and recover on a valid patch', async () => {
  const root = frame([item('Color', [accessory({ kind: 'text', value: 'Keep Text', colorLight: 'raycast-red', colorDark: 'raycast-red', colorAdjustContrast: true })])]), f = await setup(root)
  const errors: string[] = []; f.dom.window.addEventListener('error', (event: ErrorEvent) => errors.push(event.message))
  try {
    f.document.documentElement.style.setProperty('--dsw-alias-label-primary', 'invalid'); await flush()
    assert.deepEqual(errors, []); assert.ok(f.document.querySelector('[data-slot="list-accessory"]')?.textContent?.includes('Keep Text'))
    assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'These item accessories cannot be displayed.')
    f.applyTheme({ mode: 'dark', skinId: null, revision: 1 }); f.emit(root); await flush()
    assert.equal(userRaycastUnhiddenAlert(f.document), null)
  } finally { f.close() }
})

test('accessory content preserves the selected row action and keyboard navigation', async () => {
  const action: Node = { type: 'raycast-action', props: { title: 'Run Selected', actionEventId: 'action-0' }, children: [] }
  const f = await setup(frame([item('First', [accessory({ kind: 'text', value: 'Ready' }), action]), item('Second', [accessory({ kind: 'tag', value: 'Next' })])]))
  try {
    const row = f.document.querySelector<HTMLElement>('[data-item-id="First"]')!
    row.focus(); row.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await flush()
    assert.equal(f.events.length, 1)
    assert.equal((f.events[0] as { eventId: string }).eventId, 'action-0')
    assert.equal((f.events[0] as { kind: string }).kind, 'action')
    assert.ok(f.document.querySelector('[data-item-id="First"]')?.textContent?.includes('Ready'))
    f.outcome('Action Complete')
    row.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    assert.equal(f.document.activeElement?.getAttribute('data-item-id'), 'Second')
    assert.equal(f.document.querySelectorAll('[data-slot="list-accessory"] button,[data-slot="list-accessory"] [tabindex]').length, 0)
  } finally { f.close() }
})

test('a List accessory icon recovers when its other appearance decodes', async () => {
  const light = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1" fill="#247a98"/></svg>').toString('base64')}`
  const f = await setup(frame([item('Recovery', [accessory({ kind: 'text', value: 'Available', iconLight: light, iconDark: png })])]))
  try {
    const row = f.document.querySelector<HTMLElement>('[data-item-id="Recovery"]')!
    const signal = row.querySelector<HTMLElement>('[data-slot="list-accessory"]')!
    row.focus()
    signal.querySelector('img')!.dispatchEvent(new f.dom.window.Event('error'))
    const message = 'These item accessories cannot be displayed.'
    assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, message)
    const fallback = signal.querySelector('[role="img"][aria-label="Unsupported Icon"]')
    assert.ok(fallback && !fallback.closest('[aria-hidden="true"]'), 'the decorative accessory exposes its failure placeholder')

    f.applyTheme({ mode: 'light', skinId: null, revision: 1 })
    await flush()
    const image = signal.querySelector<HTMLImageElement>('img')
    assert.ok(image, 'the accessory must show its valid light icon without changing the List row')
    assert.match(Buffer.from(image.src.split(',')[1]!, 'base64').toString(), /#247a98/i)
    f.outcome(message)
    image.dispatchEvent(new f.dom.window.Event('load'))
    assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, message, 'a matching message from an action remains owned by the action')
    assert.equal(signal.hasAttribute('data-list-accessory-error'), false)
    assert.ok(image.closest('[aria-hidden="true"]'), 'the recovered decorative accessory is hidden from assistive technology')
    assert.ok(signal.textContent?.includes('Available'))
    assert.equal(f.document.activeElement, row)
  } finally { f.close() }
})
