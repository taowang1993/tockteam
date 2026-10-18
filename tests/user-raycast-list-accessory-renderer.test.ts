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
  document.body.append(view.element); await flush()
  document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  return { dom, document, view, emit, events, applyTheme, close: () => { view.dispose(); dom.window.close() } }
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
    assert.equal(f.document.querySelector('script,iframe,[role="alert"]'), null)
  } finally { f.close() }
})
