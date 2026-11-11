import assert from 'node:assert/strict'
import { test } from 'node:test'
import { action, actionPanelFixture, detail, flush, panel, section } from './fixtures/user-raycast-action-panel.ts'

type Node = { type: string; props: Record<string, string | number | boolean | null | readonly string[]>; children: Array<Node | string> }
const submenu = (id: string, title: string, children: Node[], props: Node['props'] = {}): Node => ({
  type: 'raycast-action-submenu',
  props: { submenuEventId: id, title, filtering: true, keepSectionOrder: false, searchable: true, hasOnOpen: true, throttle: false, isLoading: false, autoFocus: false, shortcut: 'null', ...props },
  children,
})
const listboxOptions = (document: Document): HTMLButtonElement[] => {
  const listbox = document.querySelector<HTMLElement>('[data-slot="action-panel"] [role="listbox"][aria-label="Available Actions"]')
  return listbox ? [...listbox.querySelectorAll<HTMLButtonElement>('[role="option"]')] : []
}

test('a Detail submenu exposes only its container in the root panel and opens lazy children without action dispatch', async t => {
  const id = 'submenu-0'
  let f!: Awaited<ReturnType<typeof actionPanelFixture>>
  f = await actionPanelFixture(t, detail(section('Navigation', submenu(id, 'More', [action('nested-before-open', 'Nested Before Open')]))), async event => {
    if (event.kind === 'submenuOpened') f.emit(detail(section('Navigation', submenu(id, 'More', [action('loaded-child', 'Loaded Child')]))))
    else if (event.kind === 'action') f.outcome(String(event.eventId))
  })

  assert.equal(f.document.querySelector('[data-user-raycast-action="nested-before-open"]'), null, 'Detail children are not footer or primary actions')
  f.open()
  const initialOptions = listboxOptions(f.document)
  assert.deepEqual(initialOptions.map(option => option.getAttribute('aria-label')), ['More'], 'The root action panel contains only the submenu row')
  initialOptions[0]!.click()
  await flush()

  assert.deepEqual(f.events, [{ sessionId: 'action-panel-session', revision: 1, eventId: id, requestId: 'submenu-request-1', kind: 'submenuOpened' }])
  const loaded = f.document.querySelector<HTMLButtonElement>('[data-slot="action-panel"] [role="option"][aria-label="Loaded Child"]')
  assert.ok(loaded, 'The callback patch keeps the submenu path and exposes its lazy child')
  assert.equal(f.events.some(event => event.kind === 'action'), false, 'Opening a submenu does not dispatch an action')

  loaded.click()
  await flush()
  assert.deepEqual(f.events, [
    { sessionId: 'action-panel-session', revision: 1, eventId: id, requestId: 'submenu-request-1', kind: 'submenuOpened' },
    { sessionId: 'action-panel-session', revision: 2, eventId: 'loaded-child', kind: 'action' },
  ], 'Selecting a child uses the latest projected revision and its own action event')
})

test('an opened submenu search sends its callback query and retains the result path without collection search', async t => {
  const id = 'submenu-0', query = '懒加载 🔎'
  const makeList = (children: Node[]) => ({
    type: 'raycast-list', props: { selectedItemId: 'current', isShowingDetail: true }, children: [
      { type: 'raycast-list-item', props: { id: 'current', title: 'Current Item' }, children: [detail(section('Navigation', submenu(id, 'More', children)))] },
      panel(action('global-action', 'Global Action')),
    ],
  })
  let f!: Awaited<ReturnType<typeof actionPanelFixture>>
  f = await actionPanelFixture(t, makeList([action('initial-child', 'Initial Child')]), async event => {
    if (event.kind === 'submenuSearchChanged') f.emit(makeList([action('query-result', `Result: ${String(event.value)}`)]), { searchable: true })
    else if (event.kind === 'action') f.outcome(String(event.eventId))
  })
  f.emit(makeList([action('initial-child', 'Initial Child')]), { searchable: true })
  f.open()
  const more = f.document.querySelector<HTMLButtonElement>('[data-slot="action-panel"] [role="option"][aria-label="More"]')
  assert.ok(more)
  more.click()
  await flush()

  f.search(query)
  await flush()

  assert.deepEqual(f.events, [
    { sessionId: 'action-panel-session', revision: 2, eventId: id, requestId: 'submenu-request-1', kind: 'submenuOpened' },
    { sessionId: 'action-panel-session', revision: 2, eventId: id, requestId: 'submenu-request-2', kind: 'submenuSearchChanged', value: query },
  ])
  assert.equal(f.events.some(event => event.kind === 'searchChanged'), false, 'Submenu search never becomes collection search')
  assert.equal(f.query().value, query, 'The query survives the callback patch')
  const options = listboxOptions(f.document)
  assert.ok(options.some(option => option.getAttribute('aria-label') === `Result: ${query}`), 'The result remains in the open submenu path: '+JSON.stringify(options.map(option => option.getAttribute('aria-label'))))
  assert.ok(f.document.querySelector('[aria-label="Search Extension"]'), 'The surrounding collection search remains a separate control')
})

test('a late open callback cannot reopen a dismissed panel or flush its queued search', { timeout: 10000 }, async t => {
  const id = 'submenu-0'
  let started!: () => void
  let release!: () => void
  const callbackStarted = new Promise<void>(resolve => { started = resolve })
  const gate = new Promise<void>(resolve => { release = resolve })
  let f!: Awaited<ReturnType<typeof actionPanelFixture>>
  f = await actionPanelFixture(t, detail(submenu(id, 'More', [])), async event => {
    if (event.kind === 'submenuOpened') { started(); await gate }
  })
  try {
    f.open()
    const more = f.document.querySelector<HTMLButtonElement>('[data-slot="action-panel"] [role="option"][aria-label="More"]')
    assert.ok(more, 'The current submenu has an openable container row')
    more.click()
    await callbackStarted
    assert.deepEqual(f.events, [{ sessionId: 'action-panel-session', revision: 1, eventId: id, requestId: 'submenu-request-1', kind: 'submenuOpened' }])

    f.search('queued query')
    await flush()
    assert.equal(f.events.some(event => event.kind === 'submenuSearchChanged'), false, 'Search waits for the pending open callback')
    f.key('Escape')
    assert.equal(f.query().value, '', 'The first Escape clears the query')
    f.key('Escape') // Leave the submenu.
    f.key('Escape') // Close the root action panel.
    assert.equal(f.document.querySelector<HTMLButtonElement>('button[aria-label="Actions"]')?.getAttribute('aria-expanded'), 'false')
    const eventsAtClose = f.events.length

    f.emit(detail(submenu(id, 'More', [action('late-child', 'Late Child')])))
    release()
    await flush()

    assert.equal(f.document.querySelector<HTMLButtonElement>('button[aria-label="Actions"]')?.getAttribute('aria-expanded'), 'false')
    assert.deepEqual(f.events.slice(eventsAtClose).filter(event => event.kind === 'submenuSearchChanged'), [], 'A queued search is discarded after close')
    assert.equal(f.events.some(event => event.kind === 'submenuSearchChanged'), false)
  } finally {
    release()
  }
})

test('the shared callback queue stays bounded and Escape retires queued work before the next action', { timeout: 10000 }, async t => {
  let started!: () => void, release!: () => void
  const pending = new Promise<void>(resolve => { started = resolve }), gate = new Promise<void>(resolve => { release = resolve })
  let f!: Awaited<ReturnType<typeof actionPanelFixture>>
  f = await actionPanelFixture(t, detail(submenu('submenu-0', 'More', []), action('primary', 'Primary Action')), async event => {
    if (event.kind === 'submenuOpened') { started(); await gate }
    else if (event.kind === 'action') f.outcome(String(event.eventId))
  })
  try {
    f.open()
    const more = f.document.querySelector<HTMLButtonElement>('[data-slot="action-panel"] [role="option"][aria-label="More"]')
    assert.ok(more); more.click(); await pending
    for (let index = 0; index < 40; index++) f.search(`Query ${index}`)
    assert.equal(f.query().readOnly, true, 'The panel applies the existing shared 32-callback bound')
    assert.deepEqual(f.events.map(event => event.kind), ['submenuOpened'])
    f.key('Escape'); assert.equal(f.query().value, '', 'Escape can clear a query while the queue is full')
    f.key('Escape'); f.key('Escape')
    assert.equal(f.document.querySelector('button[aria-label="Actions"]')?.getAttribute('aria-expanded'), 'false')
    f.view.element.querySelector<HTMLButtonElement>('[data-user-raycast-action="primary"]')!.click()
    await flush()
    assert.deepEqual(f.events.map(event => event.kind), ['submenuOpened'], 'An action waits for the already admitted callback')
    release(); await flush()
    assert.deepEqual(f.events.map(event => [event.kind, event.eventId]), [['submenuOpened', 'submenu-0'], ['action', 'primary']], 'Retired search callbacks are discarded before the action is admitted')
  } finally { release() }
})
