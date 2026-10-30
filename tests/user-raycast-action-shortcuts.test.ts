import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test, type TestContext } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { userRaycastCommonShortcuts } from '../src/user-raycast-common-shortcuts.ts'
import { createUserRaycastMediaQueries } from './fixtures/user-raycast-media-queries.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(() => setImmediate(resolve)))
type Node = { type: string; props: Record<string, unknown>; children: Node[] }
const action = (id: string, shortcut: unknown, title = id): Node => ({ type: 'raycast-action', props: { title, actionEventId: id, shortcut: typeof shortcut === 'string' ? shortcut : JSON.stringify(shortcut) }, children: [] })
const detail = (...actions: Node[]): Node => ({ type: 'raycast-detail', props: { markdown: 'Keyboard Actions' }, children: [{ type: 'raycast-action-panel', props: {}, children: actions }] })
async function fixture(t: TestContext, content: Node, run?: (event: any) => Promise<void>, rootProps: Record<string, unknown> = { searchable: false }) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let listener: ((message: UserRaycastMessage) => void) | undefined
  const events: any[] = [], message = (type: 'ready' | 'patch', revision: number, node = content, sessionId = 'session') => listener?.({ type, extensionId: 'keyboard-fixture', sessionId, revision, root: { type: 'root', props: rootProps, children: [node] } })
  const outcome = (succeeded = true, eventId = 'action', message = '') => listener?.({ type: 'outcome', extensionId: 'keyboard-fixture', sessionId: 'session', revision: 9, eventId, succeeded, message })
  const bridge = { userRaycastState: async () => ({ digest: 'a'.repeat(64), installed: true, enabled: true, hasPrevious: false }), userRaycastOpen: async () => message('ready', 7), userRaycastClose: async () => {}, userRaycastEvent: async (event: any) => { events.push(event); if (run) await run(event); else setImmediate(() => outcome(true, event.eventId)) }, onUserRaycastView: (callback: (message: UserRaycastMessage) => void) => { listener = callback; return () => { listener = undefined } } } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element); const media = createUserRaycastMediaQueries(document); t.after(() => { view.dispose(); dom.window.close() }); await flush()
  document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  const key = (key: string, options: KeyboardEventInit = {}, target: Element = view.element) => { const event = new dom.window.KeyboardEvent('keydown', { bubbles: true, cancelable: true, key, ...options }); target.dispatchEvent(event); return event as KeyboardEvent }
  return { dom, document, view, media, events, message, outcome, key }
}

test('a modified shortcut activates its visible action using the current session and revision', async t => {
  const f = await fixture(t, detail(action('action-1', { modifiers: ['ctrl', 'opt'], key: 'k' }, 'Run Current')))
  const event = f.key('k', { ctrlKey: true, altKey: true })
  await flush()
  assert.deepEqual(f.events, [{ sessionId: 'session', revision: 7, eventId: 'action-1', kind: 'action' }])
  assert.equal(event.defaultPrevented, true)
  const button = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="action-1"]')!
  assert.equal(button.getAttribute('aria-keyshortcuts'), 'Control+Alt+K')
  assert.equal(button.getAttribute('aria-label'), 'Run Current')
  assert.equal(button.querySelector('kbd')?.getAttribute('aria-hidden'), 'true')
  assert.match(f.view.element.textContent ?? '', /Action Complete/)
})

test('documented command gestures work from primary search without taking native editing or browser zoom', async t => {
  const names = ['Copy', 'CopyPath', 'Pin', 'Remove', 'MoveUp', 'ToggleQuickLook'] as const
  const item: Node = { type: 'raycast-list-item', props: { id: 'selected', title: 'Selected Item' }, children: [] }
  const panel: Node = { type: 'raycast-action-panel', props: {}, children: [
    ...names.map(name => action(name, userRaycastCommonShortcuts[name])),
    ...['a', 'c', 'v', 'x', 'z', '+', '-', '0'].map(key => action(`reserved-${key}`, { modifiers: ['cmd'], key })),
    action('reserved-redo', { modifiers: ['cmd', 'shift'], key: 'z' }), action('reserved-paste-style', { modifiers: ['cmd', 'shift'], key: 'v' }),
  ] }
  const f = await fixture(t, { type: 'raycast-list', props: {}, children: [item, panel] }, undefined, { searchable: true })
  const search = f.document.querySelector<HTMLInputElement>('[aria-label="Search Extension"]')!; search.focus()
  for (const [key, options, name] of [
    ['C', { metaKey: true, shiftKey: true }, 'Copy'], ['c', { metaKey: true, ctrlKey: true }, 'CopyPath'], ['.', { metaKey: true }, 'Pin'],
    ['x', { ctrlKey: true }, 'Remove'], ['ArrowUp', { metaKey: true, altKey: true }, 'MoveUp'], ['y', { metaKey: true }, 'ToggleQuickLook'],
  ] as const) {
    const event = f.key(key, options, search); await flush()
    assert.equal(search.isConnected, true); assert.equal(f.document.querySelector('[aria-label="Search Extension"]'), search)
    assert.equal(event.defaultPrevented, true, `${name}: ${f.document.querySelector(`[data-user-raycast-action="${name}"]`)?.getAttribute('aria-keyshortcuts')}`); assert.equal(f.events.at(-1)?.eventId, name); assert.equal(f.document.activeElement, search)
  }
  const before = f.events.length
  for (const key of ['a', 'c', 'v', 'x', 'z', '+', '-', '0']) assert.equal(f.key(key, { metaKey: true }, search).defaultPrevented, false, key)
  for (const key of ['z', 'v']) assert.equal(f.key(key, { metaKey: true, shiftKey: true }, search).defaultPrevented, false, key)
  assert.equal(f.key('ArrowLeft', { metaKey: true }, search).defaultPrevented, false)
  await flush(); assert.equal(f.events.length, before)
})

test('platform editing stays native while non-editing Copy commands work in a focused form field', async t => {
  const field: Node = { type: 'raycast-text-field', props: { id: 'name', title: 'Name', fieldKind: 'text', fieldEventId: 'name', value: '' }, children: [] }
  const form: Node = { type: 'raycast-form', props: { formId: 'form' }, children: [field,
    action('Copy', userRaycastCommonShortcuts.Copy), action('CopyPath', userRaycastCommonShortcuts.CopyPath),
    action('select-all', { modifiers: ['cmd'], key: 'a' }), action('cocoa-end', { modifiers: ['ctrl'], key: 'e' }),
  ] }
  const f = await fixture(t, form), input = f.document.querySelector<HTMLInputElement>('[aria-label="Name"]')!
  for (const [key, options, id] of [['C', { metaKey: true, shiftKey: true }, 'Copy'], ['c', { metaKey: true, ctrlKey: true }, 'CopyPath']] as const) {
    assert.equal(f.key(key, options, input).defaultPrevented, true); await flush(); assert.equal(f.events.at(-1)?.eventId, id)
  }
  const before = f.events.length
  assert.equal(f.key('a', { metaKey: true }, input).defaultPrevented, false); assert.equal(f.key('e', { ctrlKey: true }, input).defaultPrevented, false)
  Object.defineProperty(f.dom.window.navigator, 'platform', { value: 'Win32', configurable: true }); f.message('patch', 8, form)
  assert.equal(f.key('C', { ctrlKey: true, shiftKey: true }, input).defaultPrevented, true); await flush(); assert.equal(f.events.at(-1)?.eventId, 'Copy')
  assert.equal(f.events.length, before + 1)
})

test('browser zoom gestures remain native even if a visible action binds them', async t => {
  const f = await fixture(t, detail(...['+', '=', '-', '0'].map(key => action(key, { modifiers: ['cmd'], key }))))
  for (const key of ['+', '=', '-', '0']) assert.equal(f.key(key, { metaKey: true }).defaultPrevented, false, key)
  await flush(); assert.deepEqual(f.events, [])
})

test('malformed shortcuts remain inert without breaking the visible action or injecting markup', async t => {
  const invalid: unknown[] = [null, 'bad JSON', [], {}, { key: 'j', modifiers: [] }, { key: 'j', modifiers: ['other'] }, { key: 'j', modifiers: ['cmd', 'cmd'] }, { key: 'j', modifiers: ['opt', 'alt'] }, { key: 'j', modifiers: ['cmd', 'windows'] }, { key: 'j', modifiers: ['cmd'], extra: true }, { key: '<img src=x>', modifiers: ['cmd'] }, { key: 'constructor', modifiers: ['cmd'] }, { key: '__proto__', modifiers: ['cmd'] }, { key: 'toString', modifiers: ['cmd'] }, { key: 'f1', modifiers: ['cmd'] }, { key: '💡', modifiers: ['cmd'] }, { key: 1, modifiers: ['cmd'] }, { key: 'j', modifiers: 'cmd' }, { macOS: null, Windows: { key: 'j', modifiers: ['cmd'] } }, ' '.repeat(2049)]
  for (const [index, shortcut] of invalid.entries()) {
    const f = await fixture(t, detail(action(`invalid-${index}`, shortcut, '<img> Literal Action')))
    const button = f.document.querySelector<HTMLButtonElement>(`[data-user-raycast-action="invalid-${index}"]`)
    assert.ok(button, `invalid shortcut ${index} must not remove the action`)
    assert.equal(button.hasAttribute('aria-keyshortcuts'), false)
    assert.equal(button.textContent, '<img> Literal Action')
    assert.equal(f.media.querySelector('img,script'), null)
    const event = f.key('j', { metaKey: true }); await flush()
    assert.equal(event.defaultPrevented, false); assert.deepEqual(f.events, [])
    button.click(); await flush(); assert.equal(f.events.length, 1)
  }
})

test('documented special keys and modifier aliases use native key names without replay', async t => {
  const pairs = [['return','Enter'], ['enter','Enter'], ['delete','Backspace'], ['backspace','Backspace'], ['deleteForward','Delete'], ['tab','Tab'], ['arrowUp','ArrowUp'], ['arrowDown','ArrowDown'], ['arrowLeft','ArrowLeft'], ['arrowRight','ArrowRight'], ['pageUp','PageUp'], ['pageDown','PageDown'], ['home','Home'], ['end','End'], ['space',' '], ['escape','Escape'], ['\\','\\'], ['@','@']]
  const f = await fixture(t, detail())
  for (const [index, [declared, pressed]] of pairs.entries()) {
    f.message('patch', index + 8, detail(action('special', { modifiers: ['cmd'], key: declared })))
    const event = f.key(pressed!, { metaKey: true }); await flush()
    assert.equal(event.defaultPrevented, true, declared); assert.equal(f.events.length, index + 1, declared)
    assert.deepEqual(f.events.at(-1), { sessionId: 'session', revision: index + 8, eventId: 'special', kind: 'action' })
  }
  for (const [index, modifier] of ['alt', 'windows', 'shift'].entries()) {
    f.message('patch', index + 40, detail(action('alias', { modifiers: [modifier], key: 'j' })))
    const event = f.key('J', { altKey: modifier === 'alt', metaKey: modifier === 'windows', shiftKey: modifier === 'shift' }); await flush()
    assert.equal(event.defaultPrevented, true); assert.equal(f.events.at(-1).eventId, 'alias')
  }
  f.message('patch', 50, detail(action('option-character', { modifiers: ['opt'], key: 'k' })))
  f.key('˚', { altKey: true, code: 'KeyK' }); await flush(); assert.equal(f.events.at(-1).eventId, 'option-character')
})

test('the current platform branch supplies the shortcut and its accessible hint', async t => {
  const shortcut = { macOS: { modifiers: ['cmd'], key: 'j' }, Windows: { modifiers: ['ctrl'], key: 'w' } }
  const f = await fixture(t, detail(action('platform', shortcut)))
  assert.equal(f.document.querySelector('[aria-keyshortcuts]')?.getAttribute('aria-keyshortcuts'), 'Meta+J')
  f.key('w', { ctrlKey: true }); await flush(); assert.equal(f.events.length, 0)
  f.key('j', { metaKey: true }); await flush(); assert.equal(f.events.length, 1)
  Object.defineProperty(f.dom.window.navigator, 'platform', { value: 'Win32', configurable: true })
  f.message('patch', 8, detail(action('platform', shortcut)))
  assert.equal(f.document.querySelector('[aria-keyshortcuts]')?.getAttribute('aria-keyshortcuts'), 'Control+W')
  assert.equal(f.document.querySelector('kbd')?.textContent, 'Ctrl+W')
  f.key('j', { metaKey: true }); await flush(); assert.equal(f.events.length, 1)
  f.key('w', { ctrlKey: true }); await flush(); assert.equal(f.events.length, 2)
  f.message('patch', 9, detail(action('older-windows', { macOS: { modifiers: ['cmd'], key: 'j' }, windows: { modifiers: ['ctrl'], key: 'l' } })))
  f.key('l', { ctrlKey: true }); await flush(); assert.equal(f.events.at(-1).eventId, 'older-windows')
})

test('mismatched, composing, repeated, prevented, AltGraph, disabled and hidden shortcuts do not run', async t => {
  const f = await fixture(t, detail(action('guarded', { modifiers: ['ctrl', 'opt'], key: 'k' })))
  for (const options of [{}, { ctrlKey: true }, { ctrlKey: true, altKey: true, metaKey: true }, { ctrlKey: true, altKey: true, shiftKey: true }, { ctrlKey: true, altKey: true, repeat: true }, { ctrlKey: true, altKey: true, isComposing: true }]) assert.equal(f.key('k', options).defaultPrevented, false)
  const prevented = new f.dom.window.KeyboardEvent('keydown', { key: 'k', ctrlKey: true, altKey: true, bubbles: true, cancelable: true }); prevented.preventDefault(); f.view.element.dispatchEvent(prevented)
  const altGraph = new f.dom.window.KeyboardEvent('keydown', { key: 'k', ctrlKey: true, altKey: true, bubbles: true, cancelable: true }); Object.defineProperty(altGraph, 'getModifierState', { value: (name: string) => name === 'AltGraph' }); f.view.element.dispatchEvent(altGraph)
  const button = f.document.querySelector<HTMLButtonElement>('[aria-keyshortcuts]')!
  button.disabled = true; assert.equal(f.key('k', { ctrlKey: true, altKey: true }).defaultPrevented, false); button.disabled = false
  button.parentElement!.hidden = true; assert.equal(f.key('k', { ctrlKey: true, altKey: true }).defaultPrevented, false); button.parentElement!.hidden = false
  const outside = f.document.createElement('input'); f.document.body.append(outside); f.key('k', { ctrlKey: true, altKey: true }, outside)
  await flush(); assert.deepEqual(f.events, [])
  f.key('k', { ctrlKey: true, altKey: true }); await flush(); assert.equal(f.events.length, 1)
})

for (const type of ['raycast-list', 'raycast-grid']) test(`${type} shortcuts run only for the current selected visible item`, async t => {
  const item = (id: string): Node => ({ type: type === 'raycast-grid' ? 'raycast-grid-item' : 'raycast-list-item', props: { id, title: id }, children: [{ type: 'raycast-action-panel', props: {}, children: [action(id, { modifiers: ['cmd'], key: 'j' })] }] })
  const f = await fixture(t, { type, props: { selectedItemId: 'second' }, children: [item('first'), item('second')] })
  f.key('j', { metaKey: true }); await flush(); assert.equal(f.events.at(-1).eventId, 'second')
  f.document.querySelector<HTMLElement>('[data-item-id="first"]')!.click()
  f.key('j', { metaKey: true }); await flush(); assert.equal(f.events.at(-1).eventId, 'first')
  assert.equal(f.events.length, 2)
})

test('replacement, session ownership and disposal retire the old keyboard target', async t => {
  const shortcut = { modifiers: ['cmd'], key: 'j' }, f = await fixture(t, detail(action('old', shortcut)))
  const old = f.document.querySelector<HTMLButtonElement>('[aria-keyshortcuts]')!
  f.message('patch', 8, detail(action('current', shortcut)))
  f.key('j', { metaKey: true }, old); await flush(); assert.equal(f.events.length, 0)
  f.key('j', { metaKey: true }); await flush(); assert.deepEqual(f.events.at(-1), { sessionId: 'session', revision: 8, eventId: 'current', kind: 'action' })
  f.message('ready', 0, detail(action('next-session', shortcut)), 'next-session')
  f.key('j', { metaKey: true }); await flush(); assert.deepEqual(f.events.at(-1), { sessionId: 'next-session', revision: 0, eventId: 'next-session', kind: 'action' })
  f.view.dispose(); f.key('j', { metaKey: true }); await flush(); assert.equal(f.events.length, 2)
})

test('a pending shortcut runs once and a rejected action can recover through the same control', async t => {
  let settle: (() => void) | undefined, rejected = false
  const f = await fixture(t, detail(action('waiting', { modifiers: ['cmd'], key: 'j' })), async () => {
    if (rejected) throw new Error('Shortcut Failed')
    await new Promise<void>(resolve => { settle = resolve })
  })
  t.after(() => settle?.())
  f.key('j', { metaKey: true }); f.key('j', { metaKey: true }); await flush()
  assert.equal(f.events.length, 1); assert.equal(f.document.querySelector<HTMLButtonElement>('[aria-keyshortcuts]')!.disabled, true)
  settle!(); await flush(); f.outcome(false, 'waiting', 'Intentional Callback Failure')
  assert.equal(f.document.querySelector<HTMLButtonElement>('[aria-keyshortcuts]')!.disabled, false)
  rejected = true; f.key('j', { metaKey: true }); await flush(); assert.equal(f.events.length, 2); assert.match(f.view.element.textContent ?? '', /Shortcut Failed/)
  assert.equal(f.document.querySelector<HTMLButtonElement>('[aria-keyshortcuts]')!.disabled, false)
})

test('native typing and editing stay with fields while a Form shortcut drains the queued edit', async t => {
  const shortcuts = [{ modifiers: ['shift'], key: 'k' }, { modifiers: ['cmd'], key: 'a' }, { modifiers: ['cmd'], key: 'arrowLeft' }, { modifiers: ['cmd'], key: 'return' }, { modifiers: ['cmd'], key: 'j' }]
  const form = (value = ''): Node => ({ type: 'raycast-form', props: { formId: 'form' }, children: [{ type: 'raycast-text-field', props: { id: 'name', title: 'Name', fieldKind: 'text', fieldEventId: 'field-name', value }, children: [] }, ...shortcuts.map((shortcut, index) => action(`form-${index}`, shortcut))] })
  let release: (() => void) | undefined
  const f = await fixture(t, form(), async event => { if (event.kind === 'fieldChanged') await new Promise<void>(resolve => { release = resolve }) })
  t.after(() => release?.())
  const input = f.document.querySelector<HTMLInputElement>('[aria-label="Name"]')!
  await flush()
  const baseline = f.events.length
  assert.deepEqual(f.events.map(event => event.kind), ['fieldFocused'])
  assert.equal(f.events[0].eventId, 'field-name', 'The open form reports its initial field focus')
  for (const [key, options] of [['K',{ shiftKey: true }], ['a',{ metaKey: true }], ['ArrowLeft',{ metaKey: true }]] as const) assert.equal(f.key(key, options, input).defaultPrevented, false)
  await flush(); assert.equal(f.events.length, baseline, 'Native editing keys do not dispatch form events')
  input.value = 'Edited'; input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true })); await flush()
  assert.equal(f.events.length, baseline + 1); assert.equal(f.events[baseline].kind, 'fieldChanged')
  f.key('j', { metaKey: true }, input); await flush(); assert.equal(f.events.length, baseline + 1, 'action must wait for the field')
  f.message('patch', 8, form('Edited')); release!(); await flush()
  assert.deepEqual(f.events.at(-1), { sessionId: 'session', revision: 8, eventId: 'form-4', kind: 'action' })
  assert.deepEqual(f.events.slice(baseline).map(event => event.kind), ['fieldChanged', 'action'])
  f.outcome(); assert.equal(f.document.querySelector<HTMLInputElement>('[aria-label="Name"]')!.value, 'Edited')
  f.key('Enter', { metaKey: true }, input); await flush(); assert.equal(f.events.at(-1).eventId, 'form-3', 'explicit shortcut must precede the first-action Form fallback')
})

test('a detached or inert Form cannot activate an otherwise current shortcut', async t => {
  const f = await fixture(t, { type: 'raycast-form', props: { formId: 'form' }, children: [action('owned-form', { modifiers: ['cmd'], key: 'j' })] })
  f.view.element.remove(); const detached = f.key('j', { metaKey: true }); await flush()
  assert.equal(detached.defaultPrevented, false); assert.equal(f.events.length, 0)
  f.document.body.append(f.view.element); f.view.element.setAttribute('inert', '')
  const inert = f.key('j', { metaKey: true }); await flush(); assert.equal(inert.defaultPrevented, false); assert.equal(f.events.length, 0)
  f.view.element.removeAttribute('inert'); f.key('j', { metaKey: true }); await flush(); assert.equal(f.events.length, 1)
})
