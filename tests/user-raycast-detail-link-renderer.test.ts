import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test, { type TestContext } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { userRaycastUnhiddenAlert } from './fixtures/user-raycast-unhidden-alert.ts'
const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
type Node = { type: string; props: Record<string, unknown>; children: Node[] }
const node = (type: string, props = {}, children: Node[] = []): Node => ({ type, props, children })
const detail = (title = 'Website', text = '<img>Literal Link') => node('raycast-detail', { markdown: '# Body' }, [node('raycast-detail-metadata', {}, [node('raycast-detail-link', { title, text, actionEventId: 'action-link' })])])
const tree = (selected = false, props = {}) => node('root', props, selected ? [node('raycast-list', { isShowingDetail: true, selectedItemId: 'first' }, [node('raycast-list-item', { id: 'first', title: 'First' }, [detail()]), node('raycast-list-item', { id: 'second', title: 'Second' }, [node('raycast-detail', { markdown: 'Second' })])])] : [detail()])
const flush = () => new Promise(resolve => setImmediate(resolve))
async function fixture(t: TestContext, selected = false) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let listener: ((message: UserRaycastMessage) => void) | undefined, revision = -1
  const events: Record<string, unknown>[] = [], emit = (root: Node) => listener?.({ type: ++revision ? 'patch' : 'ready', extensionId: 'link', sessionId: 'session', revision, root })
  const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false }), userRaycastOpen: async () => emit(tree(selected)), userRaycastClose: async () => {}, onUserRaycastView: (fn: typeof listener) => { listener = fn; return () => { listener = undefined } }, userRaycastEvent: async (event: Record<string, unknown>) => { events.push(event) } } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); t.after(() => { view.dispose(); dom.window.close() }); document.body.append(view.element); await flush(); document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  const control = () => document.querySelector<HTMLButtonElement>('[aria-label="Detail Metadata"] button')!
  return { dom, document, view, emit, events, control, outcome: (succeeded: boolean) => { const event = events.at(-1)!; listener?.({ type: 'outcome', extensionId: 'link', sessionId: 'session', revision: Number(event.revision), eventId: String(event.eventId), succeeded, message: succeeded ? '' : 'Browser rejected' }) } }
}
for (const selected of [false, true]) test(`Detail Metadata Link exposes a guarded link in ${selected ? 'selected' : 'standalone'} Detail`, async t => {
  const f = await fixture(t, selected), control = f.control()
  assert.ok(f.document.querySelector('section[aria-label="Detail Metadata"]'), 'Metadata has a named region')
  assert.ok(control, 'A metadata Link must expose an owned native button'); assert.equal(control.type, 'button'); assert.equal(control.tabIndex, 0); assert.equal(control.textContent, '<img>Literal Link')
  assert.equal(control.getAttribute('role'), 'link')
  assert.equal(f.document.querySelector('[aria-label="Detail Metadata"] a, [aria-label="Detail Metadata"] img, [aria-label="Detail Metadata"] [href], [aria-label="Detail Metadata"] script'), null)
  control.focus(); f.emit(tree(selected)); assert.equal(control.isConnected, false); assert.equal(f.document.activeElement, f.control())
  control.click(); await flush(); assert.deepEqual(f.events, [])
  f.control().click(); await flush(); assert.deepEqual(f.events, [{ sessionId: 'session', revision: 1, eventId: 'action-link', kind: 'action' }]); assert.equal(f.control().disabled, true)
  f.control().click(); await flush(); assert.equal(f.events.length, 1)
  f.outcome(false); assert.equal(f.control().disabled, false); assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'Browser rejected')
  f.control().click(); await flush(); f.outcome(true); assert.equal(f.control().disabled, false)
})
test('Detail Metadata Link has a visible name when the supplied link text is blank', async t => {
  const f = await fixture(t)
  for (const [title, text, expected] of [['Project Website', '', 'Project Website'], [' ', '\t', 'Open Link']]) {
    f.emit(node('root', {}, [detail(title, text)]))
    assert.equal(f.control().textContent, expected)
    assert.equal(f.control().getAttribute('role'), 'link')
    assert.equal(f.control().hasAttribute('href'), false)
  }
})
test('retired metadata Link controls cannot cross selection, screen or disposal ownership', async t => {
  const f = await fixture(t, true), old = f.control(); assert.ok(old, 'Selected Link must exist')
  f.document.querySelector<HTMLElement>('[data-item-id="second"]')!.click(); await flush(); assert.equal(old.isConnected, false); old.click(); await flush(); assert.deepEqual(f.events, [])
  f.emit(tree(false)); const beforeScreen = f.control(); assert.ok(beforeScreen); f.emit(tree(false, { navigationKey: 1, navigationDepth: 1 })); beforeScreen.click(); await flush(); assert.deepEqual(f.events, [])
  const beforeDispose = f.control(); f.view.dispose(); beforeDispose.click(); await flush(); assert.deepEqual(f.events, [])
})
