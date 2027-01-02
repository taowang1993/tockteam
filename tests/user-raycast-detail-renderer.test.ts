import assert from 'node:assert/strict'
import { userRaycastUnhiddenAlert } from './fixtures/user-raycast-unhidden-alert.ts'
import { createRequire } from 'node:module'
import { test, type TestContext } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
console.log('TOCKTEAM_DETAIL_RENDERER_WORKER ' + JSON.stringify({ pid: process.pid, ppid: process.ppid }))
const flush = () => new Promise(resolve => setImmediate(resolve))
type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }
const node = (type: string, props = {}, children: Array<Node | string> = []): Node => ({ type, props, children })
const detail = (markdown: string, props = {}, children: Node[] = []) => node('raycast-detail', { markdown, ...props }, children)
const action = (title: string, id: string) => node('raycast-action-panel', {}, [node('raycast-action', { title, actionEventId: id })])
function assertDetailLoadingProgress(region: HTMLElement, document: Document): HTMLProgressElement {
  const progress = region.querySelector<HTMLProgressElement>('progress[aria-label="Loading Detail"]')
  assert.ok(progress, 'A loading Detail exposes an accessible native progress indicator')
  assert.equal(progress.hasAttribute('value'), false, 'The loading progress is indeterminate')
  const markdown = region.querySelector<HTMLElement>('[data-slot="detail-text"]')
  assert.ok(markdown, 'The Detail Markdown region remains present while loading')
  assert.ok(progress.compareDocumentPosition(markdown) & document.defaultView!.Node.DOCUMENT_POSITION_FOLLOWING,
    'The progress indicator appears before the Markdown')
  return progress
}
async function setup(t: TestContext, tree: Node, onEvent?: (event: Record<string, unknown>) => Promise<void>) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let listener: ((message: UserRaycastMessage) => void) | undefined, revision = -1
  const events: Record<string, unknown>[] = []
  const emit = (root: Node, sessionId = 'session') => listener?.({ type: ++revision ? 'patch' : 'ready', extensionId: 'detail', sessionId, revision, root })
  const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false }), userRaycastOpen: async () => emit(tree),
    userRaycastEvent: async (event: Record<string, unknown>) => { events.push(event); await onEvent?.(event) }, userRaycastClose: async () => {}, onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  t.after(() => { view.dispose(); dom.window.close() })
  document.body.append(view.element); await flush(); document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  return { dom, document, view, emit, events,
    ready: (root: Node, sessionId: string) => listener?.({ type: 'ready', extensionId: 'detail', sessionId, revision: ++revision, root }),
    outcome: (succeeded = true) => { const e = events.at(-1)!; listener?.({ type: 'outcome', extensionId: 'detail', sessionId: String(e.sessionId), revision: Number(e.revision), eventId: String(e.eventId), succeeded, message: succeeded ? '' : 'Action failed' }) },
  }
}

test('standalone Detail displays labeled CommonMark text, loading and session-owned actions without active HTML', async t => {
  const literal = '# Heading\n**Bold syntax** &amp; <script>alert(1)</script>\n![Image](https://example.invalid/image)'
  const f = await setup(t, node('root', {}, [detail(literal, { isLoading: true }, [action('Run Detail Action', 'detail-action')])]))
  const region = f.document.querySelector<HTMLElement>('[aria-label="Extension Detail"]')!
  assert.ok(region, 'Standalone Detail must not become an empty collection')
  assert.equal(region.getAttribute('aria-busy'), 'true')
  assertDetailLoadingProgress(region, f.document)
  assert.equal([...region.querySelectorAll('[role="status"]')].some(status => status.textContent === 'Loading…'), false,
    'Populated Markdown does not get an inline Loading status')
  assert.equal(region.querySelector('[data-slot="detail-format"]')?.textContent, 'Markdown')
  assert.equal(region.querySelector('h1')?.textContent, 'Heading')
  assert.equal(region.querySelector('strong')?.textContent, 'Bold syntax')
  assert.ok(region.querySelector('[data-slot="detail-text"]')?.textContent?.includes('<script>alert(1)</script>'))
  assert.equal(region.querySelector('[data-slot="detail-image-unavailable"]')?.textContent, 'Image Unavailable')
  assert.equal(region.querySelectorAll('script, img, a, iframe, svg').length, 0)
  const button = region.querySelector<HTMLButtonElement>('button')!
  assert.equal(button.textContent, 'Run Detail Action'); button.click(); await flush()
  assert.deepEqual(f.events[0], { sessionId: 'session', revision: 0, eventId: 'detail-action', kind: 'action' })
  f.outcome(); assert.equal(button.disabled, false)
})

test('standalone Detail keeps the empty loading fallback and removes progress when loading ends', async t => {
  const tree = (isLoading: boolean) => node('root', {}, [detail('', { isLoading }, [action('Run Empty Detail Action', 'empty-detail-action')])])
  const f = await setup(t, tree(true))
  const region = () => f.document.querySelector<HTMLElement>('[aria-label="Extension Detail"]')!
  const progress = assertDetailLoadingProgress(region(), f.document)
  const fallback = [...region().querySelectorAll<HTMLElement>('[role="status"]')].find(status => status.textContent === 'Loading…')
  assert.ok(fallback && !fallback.hidden, 'An empty loading Detail retains its readable Loading fallback')
  assert.equal(region().getAttribute('aria-busy'), 'true')
  const button = region().querySelector<HTMLButtonElement>('button')!
  button.click(); await flush()
  assert.deepEqual(f.events[0], { sessionId: 'session', revision: 0, eventId: 'empty-detail-action', kind: 'action' })
  f.outcome()

  f.emit(tree(false))
  assert.equal(progress.isConnected, false, 'The old progress element retires when loading ends')
  assert.equal(region().querySelector('progress'), null)
  assert.equal(region().getAttribute('aria-busy'), 'false')
  assert.equal([...region().querySelectorAll('[role="status"]')].some(status => status.textContent === 'Loading…'), false)
  assert.ok(region().querySelector('button'), 'Turning off loading does not retire Detail actions')
})

test('selected List.Item.Detail progress belongs to the selected pane and retires on selection change', async t => {
  const item = (id: string, isLoading: boolean) => node('raycast-list-item', { id, title: id }, [
    detail(`Markdown ${id}`, { isLoading }, [action(`Run ${id}`, `action-${id}`)]),
  ])
  const tree = (selectedItemId: string, firstLoading: boolean, secondLoading: boolean) => node('root', {}, [
    node('raycast-list', { isShowingDetail: true, selectedItemId }, [item('first', firstLoading), item('second', secondLoading)]),
  ])
  const f = await setup(t, tree('first', true, false))
  const pane = () => f.document.querySelector<HTMLElement>('[aria-label="Selected Item Detail"]')!
  const region = () => pane().querySelector<HTMLElement>('[aria-label="Extension Detail"]')!
  const progress = assertDetailLoadingProgress(region(), f.document)
  assert.equal(region().getAttribute('aria-busy'), 'true')
  assert.equal(region().querySelector('[data-slot="detail-text"]')?.textContent, 'Markdown first')
  const actionButton = region().querySelector<HTMLButtonElement>('button')!
  assert.ok(actionButton && !actionButton.disabled, 'Loading leaves the selected Detail action usable')
  actionButton.click(); await flush()
  assert.equal(f.events.at(-1)?.eventId, 'action-first')
  f.outcome()

  f.emit(tree('second', true, false))
  assert.equal(progress.isConnected, false, 'Selection replacement retires the old pane progress')
  assert.equal(pane().querySelector('[data-slot="detail-text"]')?.textContent, 'Markdown second')
  assert.equal(pane().querySelector('progress'), null, 'An idle selected Detail has no loading progress')
  assert.equal(pane().querySelector('[aria-label="Extension Detail"]')?.getAttribute('aria-busy'), 'false')
  assert.ok(pane().querySelector('button'), 'The replacement Detail keeps its own action')
})

test('Detail metadata shows ordered static labels, separators and literal tags without links or callbacks', async t => {
  const metadata = node('raycast-detail-metadata', {}, [
    node('raycast-detail-label', { title: 'Author', text: '<strong>Literal</strong> &amp;' }),
    node('raycast-detail-label', { title: 'No Value' }), node('raycast-detail-separator'),
    node('raycast-detail-tag-list', { title: 'Tags' }, [node('raycast-detail-tag', { text: '<img src="bad">' }), node('raycast-detail-tag', { text: '第二个' })]),
  ])
  const f = await setup(t, node('root', {}, [detail('Body', {}, [metadata])]))
  const panel = f.document.querySelector<HTMLElement>('[aria-label="Detail Metadata"]')!
  assert.ok(panel)
  assert.deepEqual([...panel.querySelectorAll('dt')].map(title => title.textContent), ['Author', 'No Value', 'Tags'])
  assert.equal(panel.querySelector('dd')?.textContent, '<strong>Literal</strong> &amp;')
  assert.equal(panel.querySelectorAll('hr').length, 1)
  assert.deepEqual([...panel.querySelectorAll('[role="listitem"]')].map(tag => tag.textContent), ['<img src="bad">', '第二个'])
  assert.equal(panel.querySelectorAll('a, img, script, button, [tabindex]').length, 0)
  assert.deepEqual(f.events, [])
})

test('Detail tag callbacks are accessible, pending, recoverable and literal while static tags stay inert', async t => {
  const tree = (text = 'Before') => node('root', {}, [detail(text, {}, [node('raycast-detail-metadata', {}, [node('raycast-detail-tag-list', { title: 'Tags' }, [
    node('raycast-detail-tag', { text: '<img src="bad">', actionEventId: 'action-tag' }), node('raycast-detail-tag', { text: 'Static' }),
  ])])])])
  const f = await setup(t, tree()), panel = () => f.document.querySelector<HTMLElement>('[aria-label="Detail Metadata"]')!
  const control = () => panel().querySelector<HTMLButtonElement>('button')!
  assert.ok(control(), 'A callback tag must be a native button')
  assert.equal(control().type, 'button'); assert.equal(control().tabIndex, 0)
  assert.equal(control().textContent, '<img src="bad">'); assert.equal(panel().querySelectorAll('img, script, a').length, 0)
  assert.equal(panel().querySelectorAll('button').length, 1); assert.equal(panel().querySelectorAll('[role="listitem"]').length, 2)
  control().focus(); assert.equal(f.document.activeElement, control())
  const old = control(); f.emit(tree('Patched'))
  assert.equal(old.isConnected, false); assert.equal(f.document.activeElement, control())
  old.click(); await flush(); assert.equal(f.events.length, 0)
  control().click(); await flush()
  assert.deepEqual(f.events, [{ sessionId: 'session', revision: 1, eventId: 'action-tag', kind: 'action' }]); assert.equal(control().disabled, true)
  control().click(); await flush(); assert.equal(f.events.length, 1)
  f.outcome(false); assert.equal(control().disabled, false); assert.equal(userRaycastUnhiddenAlert(f.document)!.textContent, 'Action failed')
  control().click(); await flush(); f.outcome(); assert.equal(control().disabled, false)
})

test('selected Detail tags cannot run after their pane, screen, session or view retires', async t => {
  const item = (id: string) => node('raycast-list-item', { id, title: id }, [detail(id, {}, [node('raycast-detail-metadata', {}, [node('raycast-detail-tag-list', { title: 'Tags' }, [node('raycast-detail-tag', { text: `Tag ${id}`, actionEventId: `tag-${id}` })])])])])
  const tree = (selectedItemId = 'first', props = {}) => node('root', props, [node('raycast-list', { isShowingDetail: true, selectedItemId }, [item('first'), item('second')])])
  const f = await setup(t, tree())
  const tag = () => f.document.querySelector<HTMLButtonElement>('[aria-label="Selected Item Detail"] [aria-label="Detail Metadata"] button')!
  assert.ok(tag()); const first = tag(); first.focus()
  f.document.querySelector<HTMLElement>('[data-item-id="second"]')!.click(); await flush()
  assert.equal(first.isConnected, false); assert.equal(tag().textContent, 'Tag second'); assert.notEqual(f.document.activeElement, tag())
  first.click(); await flush(); assert.equal(f.events.length, 0)
  tag().click(); await flush(); assert.equal(f.events.at(-1)?.eventId, 'tag-second'); f.outcome()
  const second = tag(); f.emit(tree('second', { navigationKey: 1, navigationDepth: 1 })); second.click(); await flush()
  assert.equal(f.events.length, 1)
  const oldSession = tag(); f.ready(tree(), 'replacement-session'); oldSession.click(); await flush(); assert.equal(f.events.length, 1)
  const disposed = tag(); f.view.dispose(); disposed.click(); await flush(); assert.equal(f.events.length, 1)
})

test('List displays only the selected row Detail when enabled and retires its old action controls', async t => {
  const item = (id: string, text: string) => node('raycast-list-item', { id, title: id }, [detail(text, {}, [action(`Run ${id}`, `action-${id}`)])])
  const tree = node('root', { selectionEventId: 'selection-0' }, [node('raycast-list', { isShowingDetail: true }, [item('first', 'First Detail'), item('second', 'Second Detail')])])
  const f = await setup(t, tree)
  const pane = () => f.document.querySelector<HTMLElement>('[aria-label="Selected Item Detail"]')!
  assert.ok(pane(), 'List.isShowingDetail must show its selected item detail')
  assert.equal(pane().querySelector('[data-slot="detail-text"]')?.textContent, 'First Detail')
  const retired = pane().querySelector<HTMLButtonElement>('button')!
  f.document.querySelector<HTMLElement>('[data-item-id="second"]')!.click(); await flush()
  assert.equal(pane().querySelector('[data-slot="detail-text"]')?.textContent, 'Second Detail')
  assert.equal(pane().textContent!.includes('First Detail'), false)
  const before = f.events.length; retired.click(); await flush(); assert.equal(f.events.length, before)
  pane().querySelector<HTMLButtonElement>('button')!.click(); await flush()
  assert.equal(f.events.at(-1)?.eventId, 'action-second'); f.outcome()
  f.emit(node('root', {}, [node('raycast-list', { isShowingDetail: false }, [item('first', 'Hidden Detail')])]))
  assert.equal(f.document.querySelector('[aria-label="Selected Item Detail"]'), null)
  assert.equal(f.document.body.textContent!.includes('Hidden Detail'), false)
})

for (const isShowingDetail of [false, true]) test(`the footer follows row actions without duplicating Detail actions when showing detail is ${isShowingDetail}`, async t => {
  const item = (id: string) => node('raycast-list-item', { id, title: id }, [detail(id, {}, [action(`Detail ${id}`, `detail-${id}`)]),
    node('raycast-section', {}, [detail('Nested', {}, [action(`Nested ${id}`, `nested-${id}`)])]), action(`Row ${id}`, `row-${id}`)])
  const f = await setup(t, node('root', {}, [node('raycast-list', { isShowingDetail }, [item('first'), item('second')])]))
  const primary = () => f.document.querySelector<HTMLButtonElement>('[data-slot="item-primary"]')!
  assert.equal(f.document.querySelector('[data-item-id] button'), null)
  assert.equal(primary().getAttribute('aria-label'), 'Row first')
  primary().click(); await flush()
  assert.equal(f.events.at(-1)?.eventId, 'row-first'); f.outcome()
  const pane = f.document.querySelector<HTMLElement>('[aria-label="Selected Item Detail"]')
  if (!isShowingDetail) {
    assert.equal(pane, null)
    assert.equal([...f.document.querySelectorAll('button')].some(button => /^Detail |^Nested /.test(button.textContent ?? '')), false)
    return
  }
  assert.deepEqual([...pane!.querySelectorAll('button')].map(button => button.textContent), ['Detail first'])
  assert.equal([...f.document.querySelectorAll('button')].filter(button => button.textContent === 'Detail first').length, 1)
  assert.equal([...f.document.querySelectorAll('button')].some(button => button.textContent === 'Detail second'), false)
  const retired = pane!.querySelector<HTMLButtonElement>('button')!
  f.document.querySelector<HTMLElement>('[data-item-id="second"]')!.click(); await flush()
  assert.equal(primary().getAttribute('aria-label'), 'Row second')
  assert.deepEqual([...pane!.querySelectorAll('button')].map(button => button.textContent), ['Detail second'])
  const before = f.events.length; retired.click(); await flush(); assert.equal(f.events.length, before)
  pane!.querySelector<HTMLButtonElement>('button')!.click(); await flush()
  assert.equal(f.events.at(-1)?.eventId, 'detail-second'); f.outcome()
})

test('Detail action failure recovers and loading/text patches retire old controls without leaking events', async t => {
  let failing = true
  const tree = (text: string, isLoading: boolean) => node('root', {}, [detail(text, { isLoading }, [action('Run', 'current-action')])])
  const f = await setup(t, tree('Before', true), async () => { if (failing) throw Error('Fixture action rejected') })
  const old = f.document.querySelector<HTMLButtonElement>('[aria-label="Extension Detail"] button')!
  old.click(); await flush()
  assert.equal(old.disabled, false); assert.match(userRaycastUnhiddenAlert(f.document)!.textContent!, /Fixture action rejected/)
  failing = false; f.emit(tree('After', false))
  const region = f.document.querySelector<HTMLElement>('[aria-label="Extension Detail"]')!
  assert.equal(region.getAttribute('aria-busy'), 'false'); assert.equal(region.querySelector('[data-slot="detail-text"]')?.textContent, 'After')
  const before = f.events.length; old.click(); await flush(); assert.equal(f.events.length, before)
  const current = region.querySelector<HTMLButtonElement>('button')!
  current.click(); await flush(); assert.equal(current.disabled, true); assert.equal(f.events.at(-1)?.revision, 1)
  f.outcome(false); assert.equal(current.disabled, false); assert.equal(userRaycastUnhiddenAlert(f.document)!.textContent, 'Action failed')
  current.click(); await flush(); f.outcome(); assert.equal(current.disabled, false)
})

test('a waiting Detail action cannot use its handle after queued selection replaces the visible detail', async t => {
  let release!: () => void
  const held = new Promise<void>(resolve => { release = resolve })
  const item = (id: string) => node('raycast-list-item', { id, title: id }, [detail(id, {}, [action(`Run ${id}`, `action-${id}`)])])
  const tree = (selectedItemId: string) => node('root', { selectionEventId: 'selection-0' }, [node('raycast-list', { isShowingDetail: true, selectedItemId }, [item('first'), item('second')])])
  const f = await setup(t, tree('first'), async event => { if (event.kind === 'selectionChanged' && event.value === 'first') await held })
  f.document.querySelector<HTMLButtonElement>('[aria-label="Selected Item Detail"] button')!.click(); await flush()
  assert.equal(f.events.some(event => event.kind === 'action'), false)
  f.emit(tree('second')); release(); await flush(); await flush()
  assert.equal(f.events.some(event => event.kind === 'action'), false)
  assert.equal(f.document.querySelector('[aria-label="Selected Item Detail"] [data-slot="detail-text"]')?.textContent, 'second')
  assert.match(userRaycastUnhiddenAlert(f.document)!.textContent!, /Detail action is no longer visible/)
})

test('standalone Detail uses its owning Back handle and ignores a replacement session or disposed view', async t => {
  const tree = node('root', { navigationKey: 1, navigationDepth: 1, navigationEventId: 'navigation-1' }, [detail('Child')])
  const f = await setup(t, tree)
  f.view.element.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await flush()
  assert.equal(f.events.at(-1)?.eventId, 'navigation-1'); f.outcome()
  f.emit(node('root', {}, [detail('Foreign')]), 'other-session')
  assert.equal(f.document.querySelector('[data-slot="detail-text"]')?.textContent, 'Child')
  f.view.dispose(); f.emit(node('root', {}, [detail('Disposed')]))
  assert.equal(f.document.querySelector('[data-slot="detail-text"]')?.textContent, 'Child')
})

const focusTree = (selected: boolean, text = 'Before', handle: string | null = 'focus-action', showing = true, itemId = 'first', props = {}) => {
  const pane = (id: string) => detail(text, { isLoading: text === 'Before' }, [node('raycast-detail-metadata', {}, [node('raycast-detail-label', { title: 'State', text })]),
    ...(handle ? [action('Run Focus Action', id === itemId ? handle : `unselected-${id}`)] : [])])
  return node('root', { searchable: selected, ...props }, selected ? [node('raycast-list', { isShowingDetail: showing, selectedItemId: itemId, filtering: true },
    ['first', 'second'].map(id => node('raycast-list-item', { id, title: id }, [pane(id), action(`Row ${id}`, `row-${id}`)])))] : [pane(itemId)])
}
const focusedDetail = (document: Document): HTMLButtonElement => {
  const control = document.querySelector<HTMLButtonElement>('[aria-label="Extension Detail"] button')!
  assert.ok(control?.isConnected && !control.disabled, 'Focus setup requires a connected enabled Detail action')
  control.focus(); assert.equal(document.activeElement, control, 'Initial Detail action focus must be established')
  return control
}
const replacedDetail = (document: Document, old: HTMLButtonElement): HTMLButtonElement => {
  const current = document.querySelector<HTMLButtonElement>('[aria-label="Extension Detail"] button')!
  assert.equal(old.isConnected, false, 'The old Detail action must actually retire')
  assert.ok(current?.isConnected && !current.disabled, 'The replacement Detail action must be connected and enabled')
  assert.equal(current.dataset.userRaycastAction, old.dataset.userRaycastAction, 'The action handle must stay stable')
  return current
}

for (const selected of [false, true]) test(`Detail focus survives ${selected ? 'selected-item' : 'standalone'} owned patches`, async t => {
  const f = await setup(t, focusTree(selected)), old = focusedDetail(f.document)
  f.emit(focusTree(selected, 'After'))
  const current = replacedDetail(f.document, old)
  assert.equal(f.document.querySelector('[data-slot="detail-text"]')?.textContent, 'After')
  assert.equal(f.document.querySelector('[aria-label="Extension Detail"]')?.getAttribute('aria-busy'), 'false')
  assert.equal(f.document.querySelector('[aria-label="Detail Metadata"] dd')?.textContent, 'After')
  assert.equal(f.document.activeElement, current, 'Owned Detail patch must preserve action focus')
})

test('Detail focus survives real local selected-pane repaint', async t => {
  const f = await setup(t, focusTree(true)), old = focusedDetail(f.document)
  const search = f.document.querySelector<HTMLInputElement>('[aria-label="Search Extension"]')!
  search.value = 'fir'; search.dispatchEvent(new f.dom.window.Event('input', { bubbles: true })); await flush()
  const current = replacedDetail(f.document, old)
  assert.equal(f.document.querySelector('[aria-selected="true"]')?.getAttribute('data-item-id'), 'first')
  assert.equal(f.document.querySelector('[data-item-id="second"]'), null, 'Native filtering must really repaint the rows')
  assert.equal(f.document.activeElement, current, 'Local Detail repaint must preserve action focus')
})

test('Detail patches preserve search focus and caret without stealing it', async t => {
  const f = await setup(t, focusTree(true)), search = f.document.querySelector<HTMLInputElement>('[aria-label="Search Extension"]')!
  search.value = 'fir'; search.dispatchEvent(new f.dom.window.Event('input', { bubbles: true })); await flush(); search.focus(); search.setSelectionRange(1, 2)
  const old = f.document.querySelector<HTMLButtonElement>('[aria-label="Extension Detail"] button')!
  f.emit(focusTree(true, 'After'))
  assert.equal(old.isConnected, false)
  const current = f.document.querySelector<HTMLInputElement>('[aria-label="Search Extension"]')!
  assert.equal(f.document.activeElement, current); assert.equal(current.selectionStart, 1); assert.equal(current.selectionEnd, 2)
})

test('Detail patches preserve focused rows without stealing focus', async t => {
  const f = await setup(t, focusTree(true)), row = f.document.querySelector<HTMLElement>('[data-item-id="first"]')!
  row.focus(); assert.equal(f.document.activeElement, row)
  f.emit(focusTree(true, 'After'))
  assert.equal(row.isConnected, false)
  assert.equal(f.document.activeElement, f.document.querySelector('[data-item-id="first"]'))
  assert.equal(f.document.querySelector('[data-item-id] button'), null)
  assert.equal(f.document.querySelector('[data-slot="item-primary"]')?.getAttribute('aria-label'), 'Row first')
})

test('Detail patches leave outside focus alone', async t => {
  const f = await setup(t, focusTree(false)), outside = f.document.createElement('input')
  f.document.body.append(outside); outside.focus(); assert.equal(f.document.activeElement, outside)
  const old = f.document.querySelector<HTMLButtonElement>('[aria-label="Extension Detail"] button')!
  f.emit(focusTree(false, 'After')); assert.equal(old.isConnected, false); assert.equal(f.document.activeElement, outside)
})

test('Detail restoration does not steal focus transferred during actual replacement', async t => {
  const f = await setup(t, focusTree(false)), old = focusedDetail(f.document), outside = f.document.createElement('input')
  f.document.body.append(outside)
  const rendered = old.closest<HTMLElement>('[aria-label="Extension Detail"]')!.parentElement!, replace = rendered.replaceChildren.bind(rendered)
  rendered.replaceChildren = (...nodes) => { replace(...nodes); outside.focus() }
  f.emit(focusTree(false, 'After')); replacedDetail(f.document, old); assert.equal(f.document.activeElement, outside)
})

for (const change of ['removed', 'handle', 'hidden', 'item', 'screen', 'session'] as const) test(`Detail focus is not restored across changed ${change} ownership`, async t => {
  const selected = change === 'hidden' || change === 'item', f = await setup(t, focusTree(selected)), old = focusedDetail(f.document)
  const next = focusTree(selected, 'After', change === 'removed' ? null : change === 'handle' ? 'replacement-action' : 'focus-action', change !== 'hidden', change === 'item' ? 'second' : 'first', change === 'screen' ? { navigationKey: 1, navigationDepth: 1 } : {})
  if (change === 'session') f.ready(next, 'replacement-session'); else f.emit(next)
  assert.equal(old.isConnected, false, 'Ownership change must actually retire the old action')
  if (change === 'removed' || change === 'hidden') assert.equal(f.document.querySelector('[aria-label="Extension Detail"] button'), null)
  else {
    const current = f.document.querySelector<HTMLButtonElement>('[aria-label="Extension Detail"] button')!
    assert.ok(current?.isConnected); assert.notEqual(f.document.activeElement, current)
    if (change === 'item') assert.equal(f.document.querySelector('[aria-selected="true"]')?.getAttribute('data-item-id'), 'second')
    if (change === 'handle') assert.equal(current.dataset.userRaycastAction, 'replacement-action')
  }
  assert.deepEqual(f.events, [])
})

test('Detail does not restore a disabled pending action after replacement', async t => {
  const f = await setup(t, focusTree(false)), old = focusedDetail(f.document)
  old.click(); await flush(); assert.equal(old.disabled, true); assert.equal(f.events.at(-1)?.kind, 'action')
  f.emit(focusTree(false, 'After'))
  const current = f.document.querySelector<HTMLButtonElement>('[aria-label="Extension Detail"] button')!
  assert.equal(old.isConnected, false); assert.ok(current.isConnected && current.disabled); assert.notEqual(f.document.activeElement, current)
  const before = f.events.length; current.click(); await flush(); assert.equal(f.events.length, before)
})

test('Detail does not restore focus if disposal occurs during actual replacement', async t => {
  const f = await setup(t, focusTree(false)), old = focusedDetail(f.document)
  const rendered = old.closest<HTMLElement>('[aria-label="Extension Detail"]')!.parentElement!, replace = rendered.replaceChildren.bind(rendered)
  rendered.replaceChildren = (...nodes) => { replace(...nodes); f.view.dispose() }
  f.emit(focusTree(false, 'After')); const current = replacedDetail(f.document, old)
  assert.notEqual(f.document.activeElement, current); current.click(); await flush(); assert.deepEqual(f.events, [])
})

test('Detail Markdown structure failures remain readable with owned controls and recover on a valid patch', async t => {
  const tree = (markdown: string) => node('root', {}, [detail(markdown, {}, [node('raycast-detail-metadata', {}, [node('raycast-detail-label', { title: 'State', text: 'Still Available' })]), action('Retry Detail', 'retry-detail')])])
  const f = await setup(t, tree('> '.repeat(40) + 'Deep'))
  const region = () => f.document.querySelector<HTMLElement>('[aria-label="Extension Detail"]')!
  assert.ok(region(), 'A rejected Markdown body must not remove its Detail and metadata')
  assert.equal(region().querySelector('[data-slot="detail-text"][role="alert"]')?.textContent, 'This Markdown could not be displayed.')
  assert.equal(region().querySelector('dd')?.textContent, 'Still Available')
  region().querySelector<HTMLButtonElement>('button')!.click(); await flush()
  assert.equal(f.events.at(-1)?.eventId, 'retry-detail'); f.outcome()
  f.emit(tree('# Recovered'))
  assert.equal(region().querySelector('h1')?.textContent, 'Recovered')
  assert.equal(region().querySelector('[data-slot="detail-text"][role="alert"]'), null)
  assert.equal(region().querySelector('dd')?.textContent, 'Still Available')
})
