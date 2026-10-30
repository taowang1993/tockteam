import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'
import type { UserRaycastExtensionAppearanceUpdate } from '../src/user-raycast-extension-appearance-contract.ts'
import type { UserRaycastSymbolCatalogPage, UserRaycastSymbolCatalogRequest } from '../src/user-raycast-symbol-picker-contract.ts'
import type { LauncherExtensionAppearance } from '../src/launcher-extension-appearances.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = async () => { for (let i = 0; i < 8; i++) await new Promise<void>(resolve => setImmediate(resolve)) }
const id = 'a'.repeat(64), digest = 'b'.repeat(64), extensionId = 'active-icon-fixture', sessionId = 'active-icon-session'
const imageUrl = 'data:image/png;base64,AAAA'
const icon = { symbol: 'sparkles', tint: 'green' as const }

function state(appearance: LauncherExtensionAppearance | null = null): UserRaycastStatus {
  return {
    digest, installed: true, enabled: true, hasPrevious: false, selectedId: id,
    launch: { digest, command: 'run', title: 'Active Icon Fixture', arguments: [] },
    installations: [{ id, digest, installed: true, enabled: true, hasPrevious: false,
      extension: { digest, command: 'run', extensionId, title: 'Active Icon Fixture' } }],
    extensionAppearance: appearance,
  }
}

function page(request: UserRaycastSymbolCatalogRequest): UserRaycastSymbolCatalogPage {
  const all = [
    { name: 'sparkles', label: 'Sparkles', categories: ['suggested'] },
    { name: 'star', label: 'Star', categories: ['suggested'] },
  ]
  const symbols = request.query ? all.filter(item => item.name.includes(request.query)) : all
  return { request, source: 'suggested', categories: [{ id: 'suggested', title: 'Suggested' }, { id: 'all', title: 'All Symbols' }],
    symbols, total: symbols.length, hasMore: false }
}

test('editing an extension icon leaves the active SDK view and session intact', async t => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let current = state(), listener: ((message: UserRaycastMessage) => void) | undefined
  let opened = 0, closes = 0, enableMutations = 0, actionEvents = 0
  const saved: UserRaycastExtensionAppearanceUpdate[] = []
  const bridge = {
    userRaycastState: async () => current,
    userRaycastOpen: async () => {
      opened++
      listener?.({ type: 'ready', extensionId, sessionId, revision: 0, root: { type: 'root', props: { searchable: true }, children: [
        { type: 'raycast-list', props: {}, children: [{ type: 'raycast-list-item', props: { title: 'Pinned Item', keywords: 'pinned' }, children: [] }] },
      ] } })
    },
    userRaycastEvent: async () => { actionEvents++ },
    userRaycastClose: async () => { closes++ },
    userRaycastMutate: async (action: string) => { if (action === 'enable' || action === 'disable') enableMutations++; return current },
    userRaycastSymbolCatalog: async (request: UserRaycastSymbolCatalogRequest) => page(request),
    userRaycastSymbolPreview: async (appearance: typeof icon) => ({ appearance, imageUrl }),
    userRaycastExtensionAppearanceUpdate: async (request: UserRaycastExtensionAppearanceUpdate) => {
      saved.push(request); current = state(request.appearance); return current
    },
    onUserRaycastView: (callback: (message: UserRaycastMessage) => void) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element)
  t.after(() => { view.dispose(); dom.window.close() })

  await flush()
  document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="open"]')!.click()
  await flush()
  assert.equal(opened, 1)
  assert.match(view.element.textContent ?? '', /Pinned Item/)
  const listNode = document.querySelector('[role="grid"]')
  assert.ok(listNode)
  const search = document.querySelector<HTMLInputElement>('[aria-label="Search Extension"]')
  assert.ok(search)
  search.value = 'pinned'
  search.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  await flush()
  const eventsBeforeIconEdit = actionEvents
  const sessionBefore = document.querySelector('[role="grid"]')

  const section = document.querySelector<HTMLElement>('[aria-label="Extension Icon"]')
  assert.ok(section && !section.hidden)
  const find = (label: string) => {
    const button = [...section.querySelectorAll<HTMLButtonElement>('button')].find(candidate => candidate.getAttribute('aria-label') === label || candidate.textContent === label)
    assert.ok(button, `button ${label} exists`); return button
  }
  const waitFor = async (predicate: () => boolean, message: string) => {
    const deadline = Date.now() + 2_000
    while (!predicate() && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
    assert.ok(predicate(), message)
  }

  find('Sparkles').click()
  await waitFor(() => section.querySelector<HTMLImageElement>('img')?.hidden === false, 'symbol preview should be ready')
  find('Color Green').click()
  await waitFor(() => section.querySelector<HTMLImageElement>('img')?.hidden === false, 'tinted preview should be ready')
  await waitFor(() => !find('Save Icon').disabled, 'icon choice should become saveable after the extension open settles')
  find('Save Icon').click()
  await waitFor(() => saved.length === 1 && current.extensionAppearance?.symbol === 'sparkles', 'icon save should settle')

  assert.deepEqual(saved[0], { id, digest, appearance: icon, previousAppearance: null })
  assert.equal(current.extensionAppearance?.symbol, 'sparkles')
  assert.equal(document.querySelector('[role="grid"]'), sessionBefore, 'the SDK List DOM node is retained')
  assert.equal(document.querySelector<HTMLInputElement>('[aria-label="Search Extension"]'), search, 'the SDK search field node is retained')
  assert.equal(search.value, 'pinned')
  assert.match(view.element.textContent ?? '', /Pinned Item/)

  find('Use Original').click()
  await waitFor(() => saved.length === 2 && current.extensionAppearance === null, 'reset should settle')
  assert.deepEqual(saved[1], { id, digest, appearance: null, previousAppearance: icon })
  assert.equal(document.querySelector('[role="grid"]'), sessionBefore, 'reset keeps the same SDK List node')
  assert.equal(document.querySelector<HTMLInputElement>('[aria-label="Search Extension"]'), search)
  assert.equal(search.value, 'pinned')
  assert.equal(opened, 1, 'icon edits do not reopen the extension')
  assert.equal(closes, 0, 'icon edits do not close the extension')
  assert.equal(enableMutations, 0, 'icon edits do not change enablement')
  assert.equal(actionEvents, eventsBeforeIconEdit, 'icon edits do not send SDK actions or field events')
})
