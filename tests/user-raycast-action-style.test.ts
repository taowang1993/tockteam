import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test, type TestContext } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { createUserRaycastMediaQueries } from './fixtures/user-raycast-media-queries.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(() => setImmediate(resolve)))
type Node = { type: string; props: Record<string, unknown>; children: Node[] }
const action = (style: unknown = 'destructive'): Node => ({ type: 'raycast-action', props: { title: 'Caution Action', style, actionEventId: 'caution', shortcut: JSON.stringify({ modifiers: ['cmd'], key: 'j' }) }, children: [] })
const detail = (style?: unknown): Node => ({ type: 'raycast-detail', props: { markdown: 'Action Styles' }, children: [{ type: 'raycast-action-panel', props: {}, children: [action(style)] }] })
const detailAction = (node: Node): Node => node.children[0]!.children[0]!
async function fixture(t: TestContext, content: Node, run?: (event: unknown) => Promise<void>) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let listener: ((message: UserRaycastMessage) => void) | undefined
  const events: unknown[] = []
  const message = (revision: number, node = content) => listener?.({ type: revision === 0 ? 'ready' : 'patch', extensionId: 'style-fixture', sessionId: 'session', revision, root: { type: 'root', props: { searchable: false }, children: [node] } } as UserRaycastMessage)
  const bridge = { userRaycastState: async () => ({ digest: 'a'.repeat(64), installed: true, enabled: true, hasPrevious: false }), userRaycastOpen: async () => message(0), userRaycastClose: async () => {}, userRaycastEvent: async (event: unknown) => { events.push(event); if (run) await run(event); else setImmediate(() => listener?.({ type: 'outcome', extensionId: 'style-fixture', sessionId: 'session', revision: 0, eventId: 'caution', succeeded: true, message: '' })) }, onUserRaycastView: (callback: (message: UserRaycastMessage) => void) => { listener = callback; return () => { listener = undefined } } } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element); const media = createUserRaycastMediaQueries(document)
  t.after(() => { view.dispose(); dom.window.close() }); await flush(); document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  const control = () => document.querySelector<HTMLButtonElement>('[data-user-raycast-action="caution"]')!
  return { dom, document, view, media, message, events, control }
}

test('a destructive action uses the shared caution color and an accessible non-color description', async t => {
  const f = await fixture(t, detail())
  assert.equal(f.control().style.color, 'var(--dsw-alias-state-error-primary)')
  assert.equal(f.control().getAttribute('aria-description'), 'Destructive Action')
  assert.equal(f.control().getAttribute('aria-label'), 'Caution Action')
  assert.equal(f.control().getAttribute('aria-keyshortcuts'), 'Meta+J')
  assert.deepEqual(f.events, [], 'a presentation change must not activate an action')
})

for (const type of ['raycast-form', 'raycast-list', 'raycast-grid']) test(`${type} actions use the same caution presentation without automatic dispatch`, async t => {
  const content: Node = type === 'raycast-form' ? { type, props: { formId: 'form' }, children: [action()] } : { type, props: { selectedItemId: 'item' }, children: [{ type: type === 'raycast-list' ? 'raycast-list-item' : 'raycast-grid-item', props: { id: 'item', title: 'Item' }, children: [action()] }] }
  const f = await fixture(t, content)
  assert.ok(f.control())
  assert.equal(f.control().style.color, 'var(--dsw-alias-state-error-primary)')
  assert.equal(f.control().getAttribute('aria-description'), 'Destructive Action')
  assert.equal(f.control().getAttribute('aria-label'), 'Caution Action')
  assert.deepEqual(f.events, [])
})

test('a selected List detail preserves caution presentation and literal labels', async t => {
  const content: Node = { type: 'raycast-list', props: { isShowingDetail: true, selectedItemId: 'item' }, children: [{ type: 'raycast-list-item', props: { id: 'item', title: 'Item' }, children: [detail()] }] }
  const actionNode = detailAction(content.children[0]!.children[0]!)
  actionNode.props.title = '<img src=x> Caution'
  const f = await fixture(t, content)
  assert.equal(f.control().getAttribute('aria-label'), '<img src=x> Caution')
  assert.equal(f.control().style.color, 'var(--dsw-alias-state-error-primary)')
  assert.equal(f.media.querySelector('img, script'), null)
  assert.ok(f.control().closest('[aria-label="Selected Item Detail"]'))
})

test('regular, omitted and malformed styles cannot inject styling or leave a stale caution description', async t => {
  const f = await fixture(t, detail()), previous = f.control()
  const styles: unknown[] = ['regular', undefined, null, 1, false, 'Destructive', '<style>body{display:none}</style>', 'red; background:url(file:///private)', 'var(--custom)', 'destructive '.repeat(1024)]
  for (const [index, style] of styles.entries()) {
    const node = detail(); if (style === undefined) delete detailAction(node).props.style; else detailAction(node).props.style = style
    f.message(index + 1, node)
    assert.equal(f.control().style.color, '')
    assert.equal(f.control().getAttribute('aria-description'), null)
    assert.equal(f.control().getAttribute('aria-label'), 'Caution Action')
    assert.equal(f.control().getAttribute('aria-keyshortcuts'), 'Meta+J')
    assert.equal(f.media.querySelector('style, img, script'), null)
  }
  previous.click(); await flush(); assert.deepEqual(f.events, [], 'a replaced Detail action must remain retired')
  f.control().click(); await flush(); assert.equal(f.events.length, 1)
})

test('a caution action retains its appearance through pending, error and recovery without gaining a new action path', async t => {
  let release: (() => void) | undefined, fail = true
  const f = await fixture(t, detail(), async () => { if (fail) { await new Promise<void>(resolve => { release = resolve }); throw Error('Intentional Caution Failure') } })
  t.after(() => release?.())
  f.control().click(); await flush()
  assert.equal(f.control().disabled, true); assert.equal(f.events.length, 1)
  assert.equal(f.control().getAttribute('aria-description'), 'Destructive Action')
  f.control().click(); await flush(); assert.equal(f.events.length, 1)
  release!(); await flush(); assert.match(f.view.element.textContent ?? '', /Intentional Caution Failure/)
  assert.equal(f.control().disabled, false); assert.equal(f.control().style.color, 'var(--dsw-alias-state-error-primary)')
  fail = false
  const event = new f.dom.window.KeyboardEvent('keydown', { key: 'j', metaKey: true, bubbles: true, cancelable: true }); f.control().dispatchEvent(event); await flush()
  assert.equal(event.defaultPrevented, true)
  assert.deepEqual(f.events.at(-1), { sessionId: 'session', revision: 0, eventId: 'caution', kind: 'action' })
  assert.equal(f.events.length, 2); assert.equal(f.control().style.color, 'var(--dsw-alias-state-error-primary)')
})
