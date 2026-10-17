import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const { JSDOM } = require('jsdom') as { JSDOM: new (html: string) => any }
let apiImport = 0
async function importApi(extensionId: string | undefined) {
  const previous = process.env.TOCKTEAM_USER_RAYCAST_ID
  if (extensionId === undefined) delete process.env.TOCKTEAM_USER_RAYCAST_ID
  else process.env.TOCKTEAM_USER_RAYCAST_ID = extensionId
  const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
  try { return await import(`../src/trusted-raycast-compat-api.ts?common-shortcuts-test=${apiImport++}`) }
  finally {
    hooks.deregister()
    if (previous === undefined) delete process.env.TOCKTEAM_USER_RAYCAST_ID
    else process.env.TOCKTEAM_USER_RAYCAST_ID = previous
  }
}

test('selected Keyboard.Shortcut.Common exposes all documented macOS and Windows tuples as immutable serializable data', async () => {
  const api = await importApi('common-shortcuts-test')
  const common = api.Keyboard.Shortcut.Common as Record<string, unknown>
  const expected = {
    Copy: { macOS: { modifiers: ['cmd', 'shift'], key: 'c' }, Windows: { modifiers: ['ctrl', 'shift'], key: 'c' } },
    CopyDeeplink: { macOS: { modifiers: ['cmd', 'shift'], key: 'c' }, Windows: { modifiers: ['ctrl', 'shift'], key: 'c' } },
    CopyName: { macOS: { modifiers: ['cmd', 'opt'], key: 'c' }, Windows: { modifiers: ['ctrl', 'alt'], key: 'c' } },
    CopyPath: { macOS: { modifiers: ['cmd', 'ctrl'], key: 'c' }, Windows: { modifiers: ['alt', 'shift'], key: 'c' } },
    Save: { macOS: { modifiers: ['cmd'], key: 's' }, Windows: { modifiers: ['ctrl'], key: 's' } },
    Duplicate: { macOS: { modifiers: ['cmd'], key: 'd' }, Windows: { modifiers: ['ctrl', 'shift'], key: 's' } },
    Edit: { macOS: { modifiers: ['cmd'], key: 'e' }, Windows: { modifiers: ['ctrl'], key: 'e' } },
    MoveDown: { macOS: { modifiers: ['cmd', 'opt'], key: 'arrowDown' }, Windows: { modifiers: ['ctrl', 'alt'], key: 'arrowDown' } },
    MoveUp: { macOS: { modifiers: ['cmd', 'opt'], key: 'arrowUp' }, Windows: { modifiers: ['ctrl', 'alt'], key: 'arrowUp' } },
    New: { macOS: { modifiers: ['cmd'], key: 'n' }, Windows: { modifiers: ['ctrl'], key: 'n' } },
    Open: { macOS: { modifiers: ['cmd'], key: 'o' }, Windows: { modifiers: ['ctrl'], key: 'o' } },
    OpenWith: { macOS: { modifiers: ['cmd', 'shift'], key: 'o' }, Windows: { modifiers: ['ctrl', 'shift'], key: 'o' } },
    Pin: { macOS: { modifiers: ['cmd'], key: '.' }, Windows: { modifiers: ['ctrl'], key: '.' } },
    Refresh: { macOS: { modifiers: ['cmd'], key: 'r' }, Windows: { modifiers: ['ctrl'], key: 'r' } },
    Remove: { macOS: { modifiers: ['ctrl'], key: 'x' }, Windows: { modifiers: ['ctrl'], key: 'd' } },
    RemoveAll: { macOS: { modifiers: ['ctrl', 'shift'], key: 'x' }, Windows: { modifiers: ['ctrl', 'alt'], key: 'd' } },
    ToggleQuickLook: { macOS: { modifiers: ['cmd'], key: 'y' }, Windows: { modifiers: ['ctrl'], key: 'y' } },
  }
  assert.deepEqual(common, expected)
  assert.equal(Object.keys(common).length, 17)
  assert.equal(Object.isFrozen(common), true)
  for (const entry of Object.values(common) as Array<Record<string, { modifiers: readonly string[]; key: string }>>) {
    assert.equal(Object.isFrozen(entry), true)
    for (const platform of [entry.macOS!, entry.Windows!]) {
      assert.equal(Object.isFrozen(platform), true)
      assert.equal(Object.isFrozen(platform.modifiers), true)
    }
  }
  assert.equal(Reflect.set(common.Copy as object, 'extra', true), false)
  const copy = common.Copy as { macOS: { modifiers: readonly string[]; key: string } }
  assert.equal(Reflect.set(copy.macOS as object, 'key', 'z'), false)
  assert.equal(Reflect.set(copy.macOS.modifiers as object, '0', 'ctrl'), false)
  assert.deepEqual(JSON.parse(JSON.stringify(common)), expected)
})

test('bundled Keyboard.Shortcut.Common retains exactly its prior six mutable shortcut values', async () => {
  const api = await importApi(undefined)
  const common = api.Keyboard.Shortcut.Common
  assert.deepEqual(common, {
    Copy: { modifiers: ['cmd'], key: 'c' },
    MoveUp: { modifiers: ['cmd', 'shift'], key: 'arrowup' },
    MoveDown: { modifiers: ['cmd', 'shift'], key: 'arrowdown' },
    New: { modifiers: ['cmd'], key: 'n' },
    Pin: { modifiers: ['cmd', 'shift'], key: 'p' },
    RemoveAll: { modifiers: ['cmd', 'shift'], key: 'backspace' },
  })
  assert.equal(Object.isFrozen(common), false)
  assert.equal(Object.isFrozen(common.Copy), false)
  assert.equal(Object.isFrozen(common.Copy.modifiers), false)
})

test('a selected-mode visible action dispatches Copy, Pin and Remove keys without taking unmodified editing keys', async () => {
  const api = await importApi('common-shortcuts-renderer-test')
  type Shortcut = { modifiers: readonly string[]; key: string }
  const common = api.Keyboard.Shortcut.Common as unknown as {
    Copy: { macOS: Shortcut; Windows: Shortcut }
    Pin: { macOS: Shortcut; Windows: Shortcut }
    Remove: { macOS: Shortcut; Windows: Shortcut }
  }
  type Node = { type: string; props: Record<string, unknown>; children: Node[] }
  const action = (name: string, id: string, shortcut: Shortcut): Node => ({
    type: 'raycast-action', props: { title: name, actionEventId: id, shortcut: JSON.stringify(shortcut) }, children: [],
  })
  const tree: Node = {
    type: 'root', props: { searchable: true, selectionEventId: 'selection-0' }, children: [{
      type: 'raycast-list', props: { filtering: true }, children: [{
        type: 'raycast-list-item', props: { title: 'Selected item', id: 'selected' }, children: [
          action('Copy', 'copy', common.Copy.macOS), action('Pin', 'pin', common.Pin.macOS), action('Remove', 'remove', common.Remove.macOS),
        ],
      }],
    }],
  }
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  Object.defineProperty(dom.window.navigator, 'platform', { value: 'MacIntel' })
  let listener: ((message: UserRaycastMessage) => void) | undefined, revision = -1
  const events: Array<{ eventId: string; revision: number; sessionId: string }> = []
  const emit = (root: unknown) => listener?.({ type: ++revision ? 'patch' : 'ready', extensionId: 'common-shortcuts', sessionId: 'session', revision, root })
  const bridge = {
    userRaycastState: async () => ({ installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false }),
    userRaycastOpen: async () => emit(tree), userRaycastEvent: async (event: typeof events[number]) => { events.push(event) },
    userRaycastClose: async () => {}, onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element)
  const flush = () => new Promise(resolve => setImmediate(resolve))
  const outcome = () => {
    const event = events.at(-1)!
    listener?.({ type: 'outcome', extensionId: 'common-shortcuts', sessionId: event.sessionId, revision: event.revision, eventId: event.eventId, succeeded: true, message: '' })
  }
  try {
    await flush()
    document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
    assert.equal(document.querySelector<HTMLButtonElement>('[aria-label="Copy"]')?.getAttribute('aria-keyshortcuts'), 'Meta+Shift+C')
    const search = document.querySelector<HTMLInputElement>('[aria-label="Search Extension"]')!
    const row = document.querySelector<HTMLElement>('[data-item-id="selected"]')!
    const key = async (value: string, modifiers: { metaKey?: boolean; ctrlKey?: boolean; shiftKey?: boolean } = {}, target: HTMLElement = row) => {
      const event = new dom.window.KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true, ...modifiers })
      target.focus(); target.dispatchEvent(event); await flush(); return event
    }
    for (const [value, modifiers, id] of [
      ['c', { metaKey: true, shiftKey: true }, 'copy'], ['.', { metaKey: true }, 'pin'], ['x', { ctrlKey: true }, 'remove'],
    ] as const) {
      const event = await key(value, modifiers)
      assert.equal(event.defaultPrevented, true)
      assert.equal(events.at(-1)?.eventId, id)
      outcome(); await flush()
    }
    const before = events.length, ordinary = await key('c', {}, search)
    assert.equal(ordinary.defaultPrevented, false)
    assert.equal(events.length, before)
  } finally { view.dispose(); dom.window.close() }
})
