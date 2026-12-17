import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test, type TestContext } from 'node:test'
import type { UserRaycastFieldNode } from '../src/launcher-user-raycast-fields.ts'
import { createUserRaycastActionPanel } from '../src/user-raycast-action-panel.ts'

type FieldNode = UserRaycastFieldNode
type CallbackRequest = Readonly<{ node: FieldNode; kind: 'open' | 'search'; query?: string }>
type CallRecord = Readonly<{ kind: 'open' | 'search'; id: string; query: string | undefined; current: boolean }>
type Hooks = Readonly<{
  decorate?: (control: HTMLButtonElement, node: FieldNode) => void
  submenu?: (request: CallbackRequest, current: () => boolean) => void | Promise<void>
}>
type TestDocument = Document & { defaultView: any }
type Panel = ReturnType<typeof createUserRaycastActionPanel>
type Fixture = Readonly<{
  dom: any
  document: TestDocument
  panel: Panel
  events: CallRecord[]
  currents: Array<() => boolean>
  invoked: string[]
  decorations: Array<[string, string]>
}>

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const pause = (): Promise<void> => new Promise(resolve => setImmediate(resolve))
const delay = (milliseconds: number): Promise<void> => new Promise(resolve => setTimeout(resolve, milliseconds))
const action = (id: string, title: string, props: Record<string, string | number | boolean | null | readonly string[]> = {}): FieldNode => ({ type: 'raycast-action', props: { actionEventId: id, title, ...props }, children: [] })
const section = (title: string, ...children: Array<FieldNode | string>): FieldNode => ({ type: 'raycast-action-section', props: { title }, children })
const submenu = (id: string, title: string, ...children: Array<FieldNode | string>): FieldNode => ({
  type: 'raycast-action-submenu',
  props: { title, submenuEventId: id, filtering: true, keepSectionOrder: false, searchable: false, hasOnOpen: true, throttle: false, isLoading: false, autoFocus: false },
  children,
})

function fixture(root: FieldNode, hooks: Hooks = {}): Fixture {
  const dom = new JSDOM('<!doctype html><html><body></body></html>')
  const document = dom.window.document as TestDocument
  const events: CallRecord[] = [], currents: Array<() => boolean> = [], invoked: string[] = [], decorations: Array<[string, string]> = []
  const panel = createUserRaycastActionPanel(document, {
    create(node, current) {
      const control = document.createElement('button')
      control.textContent = String(node.props.title ?? 'Run Action')
      control.setAttribute('aria-label', control.textContent)
      control.dataset.userRaycastAction = String(node.props.actionEventId)
      control.addEventListener('click', () => { if (current()) invoked.push(String(node.props.actionEventId)) })
      return control
    },
    decorate(control, node) {
      decorations.push([control.textContent, node.type])
      control.dataset.decorated = 'true'
      hooks.decorate?.(control, node)
    },
    async submenu(request, current) {
      const record: CallRecord = { kind: request.kind, id: String(request.node.props.submenuEventId), query: request.query, current: current() }
      events.push(record); currents.push(current)
      await hooks.submenu?.(request, current)
    },
    retire() {}, restoreFocus() {}, changed() {},
  })
  document.body.append(panel.element)
  panel.update([{ node: root }], 'owner-1')
  return { dom, document, panel, events, currents, invoked, decorations }
}

const panelElement = (document: Document): HTMLElement => document.querySelector<HTMLElement>('[data-slot="action-panel"]')!
const visibleLabels = (panel: ParentNode): Array<string | null> => [...panel.querySelectorAll('button')]
  .filter(button => !button.closest('[hidden]'))
  .map(button => button.getAttribute('aria-label') ?? button.textContent)
const button = (panel: ParentNode, selector: string): HTMLButtonElement => panel.querySelector<HTMLButtonElement>(selector)!
const input = (panel: ParentNode, selector: string): HTMLInputElement => panel.querySelector<HTMLInputElement>(selector)!
const key = (document: TestDocument, target: EventTarget, name: string, options: KeyboardEventInit = {}): boolean => target.dispatchEvent(new document.defaultView.KeyboardEvent('keydown', {
  key: name, bubbles: true, cancelable: true, ...options,
}))
const setSearch = (document: TestDocument, input: HTMLInputElement, value: string, options: InputEventInit = {}): boolean => {
  input.value = value
  return input.dispatchEvent(new document.defaultView.InputEvent('input', { bubbles: true, ...options }))
}

test('interactive submenus open a nested list without flattening their children into root actions', async (t: TestContext) => {
  const f = fixture({ type: 'raycast-action-panel', props: {}, children: [
    section('Static Group', action('static', 'Static Action'), submenu('submenu-1', 'More Tools', action('child', 'Nested Action'))),
    action('root', 'Root Action'),
  ] })
  t.after(() => { f.panel.dispose(); f.dom.window.close() })
  assert.equal(f.panel.toggle(), true)
  const panel = panelElement(f.document)
  assert.deepEqual(visibleLabels(panel), ['Static Action', 'More Tools', 'Root Action'])
  assert.equal(f.events.length, 0, 'rendering or focusing a submenu must not invoke onOpen')

  button(panel, 'button[aria-label="More Tools"]').click()
  await pause()
  assert.deepEqual(visibleLabels(panel), ['Back', 'Nested Action'])
  assert.deepEqual(f.events, [{ kind: 'open', id: 'submenu-1', query: undefined, current: true }])

  button(panel, 'button[aria-label="Back"]').click()
  await pause()
  assert.deepEqual(visibleLabels(panel), ['Static Action', 'More Tools', 'Root Action'])
  button(panel, 'button[aria-label="More Tools"]').click()
  await pause()
  assert.equal(f.events.filter(event => event.kind === 'open').length, 2, 'reopening invokes onOpen again')
  assert.deepEqual(visibleLabels(panel), ['Back', 'Nested Action'])
  key(f.document, panel, 'Escape')
  assert.deepEqual(visibleLabels(panel), ['Static Action', 'More Tools', 'Root Action'], 'Escape pops one submenu level')
  key(f.document, panel, 'Escape')
  assert.equal(f.panel.opened, false, 'Escape at the root closes the action panel')
})

test('a lazy loading submenu stays enterable without an onOpen callback, then keeps its stable path across patches', async (t: TestContext) => {
  const id = 'loading-tools'
  const root = (children: Array<FieldNode | string>): FieldNode => ({ type: 'raycast-action-panel', props: {}, children: [submenu(id, 'Loading Tools', ...children)] })
  const f = fixture(root([]))
  t.after(() => { f.panel.dispose(); f.dom.window.close() })
  f.panel.update([{ node: { ...root([]), children: [{ ...submenu(id, 'Loading Tools'), props: { ...submenu(id, 'Loading Tools').props, hasOnOpen: false, isLoading: true } }] } }], 'owner-1')
  f.panel.toggle()
  const panel = panelElement(f.document)
  const row = button(panel, 'button[aria-label="Loading Tools"]')
  assert.ok(row, 'an empty, loading submenu is still a visible row')
  assert.equal(f.events.length, 0, 'a submenu without a callback can still open without manufacturing an event')
  row.click(); await pause()
  assert.deepEqual(visibleLabels(panel), ['Back'])
  assert.equal(panel.querySelector('[role="status"]')?.textContent, 'Loading…')
  assert.equal(panel.querySelector('[role="listbox"]')?.getAttribute('aria-busy'), 'true')
  assert.equal(panel.querySelector('[role="status"]')?.textContent, 'Loading…')

  f.panel.update([{ node: root([action('loaded', 'Loaded Child')]) }], 'owner-1')
  assert.deepEqual(visibleLabels(panel), ['Back', 'Loaded Child'], 'same-context patches retain the open submenu path')
  assert.equal(f.events.length, 0)
})

test('submenu callback currentness survives same-path patches but expires immediately on pop and reopen', async (t: TestContext) => {
  const id = 'stable-tools', makeRoot = (title: string): FieldNode => ({ type: 'raycast-action-panel', props: {}, children: [submenu(id, 'Tools', action('child', title))] })
  const f = fixture(makeRoot('First Child'))
  t.after(() => { f.panel.dispose(); f.dom.window.close() })
  f.panel.toggle(); button(panelElement(f.document), 'button[aria-label="Tools"]').click(); await pause()
  const firstCurrent = f.currents[0]!
  assert.equal(firstCurrent(), true)
  f.panel.setBlocked(true)
  assert.equal(firstCurrent(), true, 'temporary queue backpressure does not expire an admitted callback path')
  f.panel.setBlocked(false)
  f.panel.update([{ node: makeRoot('Patched Child') }], 'owner-1')
  assert.equal(firstCurrent(), true, 'a paint-only update with the same stable path does not retire the callback route')
  assert.deepEqual(visibleLabels(panelElement(f.document)), ['Back', 'Patched Child'])

  key(f.document, panelElement(f.document), 'Escape')
  assert.equal(firstCurrent(), false, 'popping invalidates the old callback before returning')
  button(panelElement(f.document), 'button[aria-label="Tools"]').click(); await pause()
  assert.equal(f.currents.length, 2)
  assert.equal(f.currents[0]!(), false, 'reopening the same ID does not revive an older generation')
  assert.equal(f.currents[1]!(), true)

  f.panel.update([{ node: makeRoot('New Owner Child') }], 'owner-2')
  assert.equal(f.currents[1]!(), false, 'a command-context change retires the current route')
  assert.equal(f.panel.opened, false)
})

test('removing the open submenu truncates the path and invalidates its callback owner', async (t: TestContext) => {
  const id = 'removable', root = (include: boolean): FieldNode => ({ type: 'raycast-action-panel', props: {}, children: include ? [submenu(id, 'Removable', action('child', 'Child'))] : [action('root', 'Root Action')] })
  const f = fixture(root(true))
  t.after(() => { f.panel.dispose(); f.dom.window.close() })
  f.panel.toggle(); button(panelElement(f.document), 'button[aria-label="Removable"]').click(); await pause()
  const current = f.currents[0]!
  f.panel.update([{ node: root(false) }], 'owner-1')
  assert.equal(current(), false)
  assert.equal(f.panel.opened, true, 'the root panel remains open after a nested owner disappears')
  assert.deepEqual(visibleLabels(panelElement(f.document)), ['Root Action'])
})

test('local filtering honors filtering and section-order props independently of callback search', async (t: TestContext) => {
  const makeRoot = (): FieldNode => ({ type: 'raycast-action-panel', props: {}, children: [submenu('filter', 'Filter',
    section('Earlier Group', action('loose', 'Needle in a Long Title')),
    section('Later Group', action('exact', 'needle'), { type: 'ignored-wrapper', props: {}, children: [action('third', 'Other Needle')] }),
  )] })
  const f = fixture(makeRoot())
  t.after(() => { f.panel.dispose(); f.dom.window.close() })
  f.panel.update([{ node: { ...makeRoot(), children: [{ ...submenu('filter', 'Filter',
    section('Earlier Group', action('loose', 'Needle in a Long Title')),
    section('Later Group', action('exact', 'needle'), { type: 'ignored-wrapper', props: {}, children: [action('third', 'Other Needle')] }),
  ), props: { ...submenu('filter', 'Filter').props, keepSectionOrder: true } }] } }], 'owner-1')
  f.panel.toggle(); button(panelElement(f.document), 'button[aria-label="Filter"]').click(); await pause()
  const search = input(panelElement(f.document), 'input[aria-label="Search Filter"]')
  setSearch(f.document, search, 'needle')
  assert.deepEqual([...panelElement(f.document).querySelectorAll('[role="group"]')].map(group => group.getAttribute('aria-label')), ['Earlier Group', 'Later Group'], 'keepSectionOrder preserves source section order')
  f.panel.update([{ node: { ...makeRoot(), children: [{ ...submenu('filter', 'Filter',
    section('Earlier Group', action('loose', 'Needle in a Long Title')),
    section('Later Group', action('exact', 'needle'), { type: 'ignored-wrapper', props: {}, children: [action('third', 'Other Needle')] }),
  ), props: { ...submenu('filter', 'Filter').props, keepSectionOrder: false } }] } }], 'owner-1')
  assert.deepEqual([...panelElement(f.document).querySelectorAll('[role="group"]')].map(group => group.getAttribute('aria-label')), ['Later Group', 'Earlier Group'], 'without keepSectionOrder, the strongest matching section ranks first')
  assert.deepEqual(f.events, [{ kind: 'open', id: 'filter', query: undefined, current: true }], 'local filtering works even though searchable is false')

  f.panel.update([{ node: { ...makeRoot(), children: [{ ...submenu('filter', 'Filter',
    section('Earlier Group', action('loose', 'Needle in a Long Title')),
    section('Later Group', action('exact', 'needle'), { type: 'ignored-wrapper', props: {}, children: [action('third', 'Other Needle')] }),
  ), props: { ...submenu('filter', 'Filter').props, filtering: false, searchable: true, keepSectionOrder: true } }] } }], 'owner-1')
  setSearch(f.document, search, 'unmatched')
  assert.deepEqual([...panelElement(f.document).querySelectorAll('[role="option"]')].map(option => option.getAttribute('aria-label')), ['Needle in a Long Title', 'needle', 'Other Needle'], 'filtering=false retains every declared item in source order')
  assert.deepEqual(f.events.at(-1), { kind: 'search', id: 'filter', query: 'unmatched', current: true }, 'search callback remains independent from local filtering')
  const firstSearchCurrent = f.currents.at(-1)
  assert.ok(firstSearchCurrent)
  setSearch(f.document, search, 'another query')
  assert.equal(firstSearchCurrent(), true, 'a search callback remains current while its submenu route remains open')
  setSearch(f.document, search, 'unmatched')
  assert.equal(firstSearchCurrent(), true, 'search query edits do not retire the current route')
})

test('search debounce emits only the latest Unicode query and pop clears queued work', { timeout: 5_000 }, async (t: TestContext) => {
  const f = fixture({ type: 'raycast-action-panel', props: {}, children: [submenu('searchable', 'Searchable', action('child', 'Child'))] })
  t.after(() => { f.panel.dispose(); f.dom.window.close() })
  const root = { type: 'raycast-action-panel', props: {}, children: [{ ...submenu('searchable', 'Searchable', action('child', 'Child')), props: { ...submenu('searchable', 'Searchable').props, searchable: true, throttle: true } }] }
  f.panel.update([{ node: root }], 'owner-1')
  f.panel.toggle(); button(panelElement(f.document), 'button[aria-label="Searchable"]').click(); await pause()
  const search = input(panelElement(f.document), 'input[aria-label="Search Searchable"]')
  setSearch(f.document, search, 'old')
  setSearch(f.document, search, '懒加载 🔎')
  assert.equal(f.events.filter(event => event.kind === 'search').length, 0, 'throttled callbacks wait for the debounce interval')
  await delay(300)
  assert.deepEqual(f.events.at(-1), { kind: 'search', id: 'searchable', query: '懒加载 🔎', current: true })

  setSearch(f.document, search, 'discard me')
  f.panel.setBlocked(true)
  const eventCount = f.events.length
  key(f.document, panelElement(f.document), 'Escape')
  assert.equal(search.value, '', 'Escape clears query before leaving the submenu')
  assert.equal(f.events.length, eventCount, 'clearing while blocked does not enqueue another search callback')
  assert.equal(f.currents[0]?.(), true, 'clearing a query does not retire an admitted callback route')
  assert.equal(button(panelElement(f.document), 'button[aria-label="Back"]').disabled, false, 'Back remains available during queue backpressure')
  button(panelElement(f.document), 'button[aria-label="Back"]').click()
  assert.equal(f.currents[0]?.(), false, 'popping retires the queued route immediately')
  key(f.document, panelElement(f.document), 'Escape')
  assert.equal(f.panel.opened, false, 'Escape can close the root panel while blocked')
  await delay(300)
  assert.equal(f.events.some(event => event.query === 'discard me'), false, 'pop clears unsent debounce work')
})

test('IME input is committed once at composition end and close clears a pending debounce', { timeout: 5_000 }, async (t: TestContext) => {
  const root = { type: 'raycast-action-panel', props: {}, children: [{ ...submenu('ime', 'IME Search', action('child', 'Child')), props: { ...submenu('ime', 'IME Search').props, searchable: true, throttle: true } }] }
  const f = fixture(root)
  t.after(() => { f.panel.dispose(); f.dom.window.close() })
  f.panel.toggle(); button(panelElement(f.document), 'button[aria-label="IME Search"]').click(); await pause()
  const search = input(panelElement(f.document), 'input[aria-label="Search IME Search"]')
  search.dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
  setSearch(f.document, search, 'にほん', { isComposing: true })
  assert.equal(f.events.filter(event => event.kind === 'search').length, 0)
  search.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { bubbles: true }))
  await delay(300)
  assert.equal(f.events.filter(event => event.kind === 'search').length, 1)
  assert.equal(f.events.at(-1)!.query, 'にほん')

  setSearch(f.document, search, 'queued')
  f.panel.close(false)
  await delay(300)
  assert.equal(f.events.some(event => event.query === 'queued'), false)
})

test('autoFocus selects the submenu row without opening it; loading and decoration remain accessible', async (t: TestContext) => {
  const root = { type: 'raycast-action-panel', props: {}, children: [{
    ...submenu('focus', 'Focused Tools', action('child', 'Child')),
    props: { ...submenu('focus', 'Focused Tools').props, autoFocus: true, isLoading: true, icon: 'star', shortcut: '{"key":"t"}' },
  }, action('root-action', 'Root Action')] }
  const f = fixture(root)
  t.after(() => { f.panel.dispose(); f.dom.window.close() })
  f.panel.toggle()
  const panel = panelElement(f.document), row = button(panel, 'button[aria-label="Focused Tools"]')
  assert.equal(f.document.activeElement, row, 'the preferred submenu row receives focus on parent open')
  assert.equal(row.getAttribute('aria-selected'), 'true')
  assert.equal(input(panel, 'input[aria-label="Search Actions"]').getAttribute('aria-activedescendant'), row.id)
  assert.equal(row.dataset.decorated, 'true')
  assert.ok(f.decorations.some(([, type]) => type === 'raycast-action-submenu'))
  assert.equal(f.events.length, 0, 'autoFocus never invokes onOpen')
  const ordinary = button(panel, 'button[data-user-raycast-action="root-action"]')
  assert.equal(ordinary.dataset.decorated, undefined, 'ordinary actions retain the renderer-owned single decoration pass')
  key(f.document, row, 'ArrowDown')
  assert.equal(f.document.activeElement, ordinary, 'arrow navigation moves DOM focus along with selection')
  assert.equal(ordinary.getAttribute('aria-selected'), 'true')
  key(f.document, ordinary, 'ArrowUp')
  assert.equal(f.document.activeElement, row)
  row.click(); await pause()
  assert.equal(panel.querySelector('[role="listbox"]')?.getAttribute('aria-busy'), 'true')
  assert.equal(panel.querySelector('[role="status"]')?.textContent, 'Loading…')
})

test('a submenu shortcut opens only its route and rejects blocked, repeated, composing, or unmatched keys', async (t: TestContext) => {
  const parent = submenu('parent', 'Parent Tools')
  const child = submenu('child-submenu', 'Child Tools', action('action', 'Action'))
  parent.props.shortcut = 'p'; parent.children.push(child); child.props.shortcut = 'c'
  const root: FieldNode = { type: 'raycast-action-panel', props: {}, children: [parent] }
  const f = fixture(root)
  t.after(() => { f.panel.dispose(); f.dom.window.close() })
  const match = (shortcut: unknown, event: KeyboardEvent) => shortcut === event.key
  const event = (keyName: string, options: KeyboardEventInit = {}): KeyboardEvent => new f.dom.window.KeyboardEvent('keydown', { key: keyName, bubbles: true, cancelable: true, ...options })
  assert.equal(f.panel.invokeSubmenuShortcut(event('x'), match), false)
  assert.equal(f.panel.opened, false, 'an unmatched shortcut does not open the panel')
  assert.equal(f.panel.invokeSubmenuShortcut(event('p', { repeat: true }), match), false)
  assert.equal(f.panel.invokeSubmenuShortcut(event('p', { isComposing: true }), match), false)
  f.panel.setBlocked(true)
  assert.equal(f.panel.invokeSubmenuShortcut(event('p'), match), false)
  f.panel.setBlocked(false)

  assert.equal(f.panel.invokeSubmenuShortcut(event('c', { metaKey: true }), match), true)
  await pause(); await pause()
  assert.equal(f.panel.opened, true)
  assert.deepEqual(visibleLabels(panelElement(f.document)), ['Back', 'Action'])
  assert.deepEqual(f.events.map(item => item.id), ['parent', 'child-submenu'])
  assert.equal(f.invoked.length, 0, 'a submenu shortcut never dispatches a nested action')
})

test('a pending nested shortcut stops when its current route is closed', { timeout: 5_000 }, async (t: TestContext) => {
  let notifyStarted!: () => void, release!: () => void
  const started = new Promise<void>(resolve => { notifyStarted = resolve })
  const pending = new Promise<void>(resolve => { release = resolve })
  const parent = submenu('parent', 'Parent Tools')
  const child = submenu('child-submenu', 'Child Tools', action('action', 'Action'))
  parent.props.shortcut = 'p'; parent.children.push(child); child.props.shortcut = 'c'
  const root: FieldNode = { type: 'raycast-action-panel', props: {}, children: [parent] }
  const f = fixture(root, { submenu: async request => { if (request.node.props.submenuEventId === 'parent') { notifyStarted(); await pending } } })
  t.after(() => { release(); f.panel.dispose(); f.dom.window.close() })
  const event = (keyName: string): KeyboardEvent => new f.dom.window.KeyboardEvent('keydown', { key: keyName, bubbles: true, cancelable: true })
  assert.equal(f.panel.invokeSubmenuShortcut(event('c'), (shortcut: unknown, keyEvent: KeyboardEvent) => shortcut === keyEvent.key), true)
  await started
  f.panel.close(false)
  release()
  await pause(); await pause()
  assert.deepEqual(f.events.map(item => item.id), ['parent'], 'a late callback cannot continue opening a new or retired route')
  assert.equal(f.panel.opened, false)
})

test('removing the searched submenu discards its composition and restores the parent query', t => {
  const root = (...children: FieldNode[]): FieldNode => ({ type: 'raycast-action-panel', props: {}, children })
  const more = submenu('more', 'Continue Later', action('child', 'Child Action'))
  more.props.searchable = true
  const f = fixture(root(more))
  t.after(() => { f.panel.dispose(); f.dom.window.close() })
  f.panel.toggle()
  const panel = panelElement(f.document), search = input(panel, 'input[role="combobox"]')
  setSearch(f.document, search, 'Continue')
  button(panel, 'button[aria-label="Continue Later"]').click()
  search.dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
  setSearch(f.document, search, 'にほん', { isComposing: true })

  f.panel.update([{ node: root(action('continue', 'Continue Task'), action('stop', 'Stop')) }], 'owner-1')
  assert.equal(search.getAttribute('aria-label'), 'Search Actions')
  assert.equal(search.value, 'Continue')
  assert.equal(f.document.activeElement, search)
  assert.deepEqual(visibleLabels(panel), ['Continue Task'])
  search.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { bubbles: true, data: 'にほん' }))
  key(f.document, search, 'Enter')
  assert.deepEqual(f.invoked, ['continue'])
})

test('closing during composition lets a reopened submenu accept ordinary search input', async (t: TestContext) => {
  const node = submenu('submenu-0', 'More', action('child', 'Child'))
  node.props.searchable = true
  const f = fixture({ type: 'raycast-action-panel', props: {}, children: [node] })
  t.after(() => { f.panel.dispose(); f.dom.window.close() })
  f.panel.toggle(); button(panelElement(f.document), 'button[aria-label="More"]').click(); await pause()
  input(panelElement(f.document), 'input[role="combobox"]').dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
  f.panel.close(false)
  f.panel.toggle(); button(panelElement(f.document), 'button[aria-label="More"]').click(); await pause()
  setSearch(f.document, input(panelElement(f.document), 'input[role="combobox"]'), 'Ordinary Search')
  assert.equal(f.events.at(-1)?.kind, 'search')
  assert.equal(f.events.at(-1)?.query, 'Ordinary Search')
})

test('removing the focused action from a submenu without search returns focus to Back', async (t: TestContext) => {
  const node = submenu('live-tools', 'Live Tools', action('original', 'Original Action'))
  Object.assign(node.props, { filtering: false, searchable: false })
  const root: FieldNode = { type: 'raycast-action-panel', props: {}, children: [node] }
  const f = fixture(root)
  t.after(() => { f.panel.dispose(); f.dom.window.close() })

  f.panel.toggle()
  const dialog = panelElement(f.document)
  button(dialog, 'button[aria-label="Live Tools"]').click()
  await pause()
  const original = button(dialog, 'button[data-user-raycast-action="original"]')
  assert.equal(f.document.activeElement, original)

  const updated = { ...root, children: [{ ...node, children: [action('replacement', 'Replacement Action')] }] }
  f.panel.update([{ node: updated }], 'owner-1')
  const back = button(dialog, 'button[aria-label="Back"]')
  assert.equal(f.document.activeElement, back)
  assert.deepEqual(visibleLabels(dialog), ['Back', 'Replacement Action'])
  original.click()
  assert.deepEqual(f.invoked, [])
  assert.equal(key(f.document, back, 'Escape'), false)
  assert.equal(f.panel.opened, true)
  assert.equal(f.document.activeElement, button(dialog, 'button[aria-label="Live Tools"]'))
})

test('an empty submenu without search focuses Back so Escape can return to its parent', async (t: TestContext) => {
  const node = submenu('submenu-0', 'Loading Tools')
  Object.assign(node.props, { filtering: false, searchable: false, hasOnOpen: false, isLoading: true })
  const f = fixture({ type: 'raycast-action-panel', props: {}, children: [node] })
  t.after(() => { f.panel.dispose(); f.dom.window.close() })
  f.panel.toggle()
  const row = button(panelElement(f.document), 'button[aria-label="Loading Tools"]')
  row.focus(); row.click(); await pause()
  const back = button(panelElement(f.document), 'button[aria-label="Back"]')
  assert.equal(f.document.activeElement, back, 'Back owns focus when the submenu has no search or child controls')
  assert.equal(input(panelElement(f.document), 'input[role="combobox"]').hidden, true)
  key(f.document, back, 'Escape')
  assert.ok(button(panelElement(f.document), 'button[aria-label="Loading Tools"]'))
  assert.equal(f.panel.opened, true)
  assert.deepEqual(f.events, [])
})

test('closing skips a previously focused control that became disabled', (t: TestContext) => {
  for (const tag of ['input', 'textarea', 'select', 'button', 'fieldset'] as const) {
    const f = fixture({ type: 'raycast-action-panel', props: {}, children: [action('action-0', 'Run Action')] })
    t.after(() => { f.panel.dispose(); f.dom.window.close() })
    const previous = f.document.createElement(tag === 'fieldset' ? 'input' : tag)
    const group = f.document.createElement('fieldset')
    group.append(previous); f.document.body.prepend(group); previous.focus()
    assert.equal(f.document.activeElement, previous)
    f.panel.toggle()
    if (tag === 'fieldset') group.disabled = true
    else previous.disabled = true
    f.panel.close()
    assert.equal(f.document.activeElement, f.panel.element.querySelector('button[aria-label="Actions"]'), `A disabled ${tag} cannot retain return-focus ownership`)
  }
})

function dynamicTools(t: TestContext, initial: FieldNode) {
  const root = (child: FieldNode): FieldNode => ({ type: 'raycast-action-panel', props: {}, children: [child] })
  const f = fixture(root(initial))
  t.after(() => { f.panel.dispose(); f.dom.window.close() })
  f.panel.toggle()
  const panel = panelElement(f.document)
  button(panel, 'button[aria-label="Tools"]').click()
  const back = button(panel, 'button[aria-label="Back"]'), search = input(panel, 'input[role="combobox"]')
  return { ...f, back, search, dialog: panel, replace: (next: FieldNode) => f.panel.update([{ node: root(next) }], 'owner-1') }
}

function toolsWithoutSearch(...children: FieldNode[]): FieldNode {
  const tools = submenu('tools', 'Tools', ...children)
  tools.props.filtering = false
  return tools
}

for (const arrow of ['ArrowDown', 'ArrowUp']) test('dynamic submenu lets ' + arrow + ' enter newly loaded choices from Back', t => {
  const loading = toolsWithoutSearch()
  loading.props.isLoading = true
  const f = dynamicTools(t, loading)
  assert.equal(f.document.activeElement, f.back)
  key(f.document, f.back, arrow)
  assert.equal(f.document.activeElement, f.back)
  f.replace(toolsWithoutSearch(action('first', 'First'), action('last', 'Last')))
  assert.equal(f.document.activeElement, f.back)
  f.panel.setBlocked(true)
  key(f.document, f.back, arrow)
  f.panel.setBlocked(false)
  key(f.document, f.back, arrow, { isComposing: true })
  key(f.document, f.back, arrow, { metaKey: true })
  assert.equal(f.document.activeElement, f.back)
  const target = arrow === 'ArrowDown' ? 'first' : 'last'
  assert.equal(key(f.document, f.back, arrow), false)
  const entry = button(f.dialog, '[data-user-raycast-action="' + target + '"]')
  assert.equal(f.document.activeElement, entry)
  assert.equal(entry.getAttribute('aria-selected'), 'true')
  assert.deepEqual(f.invoked, [])
  entry.click()
  assert.deepEqual(f.invoked, [target])
})

test('dynamic submenu returns focus to Back when an update hides its active search', t => {
  const f = dynamicTools(t, submenu('tools', 'Tools', action('one', 'One')))
  assert.equal(f.document.activeElement, f.search)
  f.search.dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
  setSearch(f.document, f.search, '継続', { isComposing: true })
  f.replace(toolsWithoutSearch(action('two', 'Two')))
  assert.equal(f.search.hidden, true)
  assert.equal(f.document.activeElement, f.back)
  f.search.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { bubbles: true }))
  assert.deepEqual(f.events.map(event => event.kind), ['open'])
  key(f.document, f.back, 'Escape')
  assert.deepEqual(visibleLabels(f.dialog), ['Tools'])
})

test('dynamic submenu discards a hidden query so one Escape returns to the parent', t => {
  const f = dynamicTools(t, submenu('tools', 'Tools', action('one', 'One')))
  setSearch(f.document, f.search, 'One')
  f.back.focus()
  f.replace(toolsWithoutSearch(action('two', 'Two')))
  assert.deepEqual(visibleLabels(f.dialog), ['Back', 'Two'])
  key(f.document, f.back, 'Escape')
  assert.deepEqual(visibleLabels(f.dialog), ['Tools'])
  assert.equal(f.document.activeElement, button(f.dialog, '[aria-label="Tools"]'))
})

test('dynamic submenu cancels a queued query when search disappears and returns', async t => {
  const tools = submenu('tools', 'Tools', action('one', 'One'))
  Object.assign(tools.props, { searchable: true, throttle: true })
  const f = dynamicTools(t, tools)
  setSearch(f.document, f.search, 'Old')
  f.replace(toolsWithoutSearch())
  f.replace(tools)
  await delay(320)
  assert.deepEqual(f.events.map(event => event.kind), ['open'])
  assert.equal(f.search.value, '')
  assert.deepEqual(visibleLabels(f.dialog), ['Back', 'One'])
  f.search.focus()
  setSearch(f.document, f.search, 'One')
  await delay(320)
  assert.deepEqual(f.events.map(event => event.query), [undefined, 'One'])
})

test('dynamic submenu ignores pointer movement from a retired result', t => {
  const f = dynamicTools(t, submenu('tools', 'Tools', action('one', 'One')))
  const old = button(f.dialog, '[data-user-raycast-action="one"]')
  f.replace(submenu('tools', 'Tools', action('two', 'Two')))
  assert.equal(old.isConnected, false)
  old.dispatchEvent(new f.dom.window.Event('pointermove', { bubbles: true }))
  key(f.document, f.search, 'Enter')
  assert.deepEqual(f.invoked, ['two'])
})

test('dynamic submenu keeps a visible local filter but retires a removed search callback', async t => {
  const local = submenu('tools', 'Tools', action('one', 'One'), action('two', 'Two'))
  const remote = { ...local, props: { ...local.props, searchable: true, throttle: true } }
  const f = dynamicTools(t, remote)
  setSearch(f.document, f.search, 'Two')
  f.replace(local)
  f.replace(remote)
  await delay(320)
  assert.deepEqual(f.events.map(event => event.kind), ['open'])
  assert.equal(f.document.activeElement, f.search)
  assert.equal(f.search.value, 'Two')
  assert.deepEqual(visibleLabels(f.dialog), ['Back', 'Two'])
})

test('clearing a parent filter keeps the selected action on the restored submenu button', async t => {
  const f = fixture({ type: 'raycast-action-panel', props: {}, children: [
    action('first', 'Overview'), submenu('more', 'More Tools', action('child', 'Nested Tool')), action('last', 'Last'),
  ] })
  t.after(() => { f.panel.dispose(); f.dom.window.close() })
  f.panel.toggle()
  const panel = panelElement(f.document), search = input(panel, '[aria-label="Search Actions"]')
  setSearch(f.document, search, 'more')
  key(f.document, search, 'Enter')
  await pause()
  key(f.document, search, 'Escape')
  const old = button(panel, '[aria-label="More Tools"]')
  assert.equal(f.document.activeElement, old)
  key(f.document, old, 'Escape')
  const restored = button(panel, '[aria-label="More Tools"]')
  assert.equal(search.value, '')
  assert.equal(f.document.activeElement, restored)
  assert.equal(restored.getAttribute('aria-selected'), 'true')
  assert.equal(search.getAttribute('aria-activedescendant'), restored.id)
  key(f.document, restored, 'ArrowDown')
  assert.equal(f.document.activeElement, button(panel, '[aria-label="Last"]'))
  assert.deepEqual(f.invoked, [])
})

test('moving the pointer past a keyboard focused option leaves the Return target selected', t => {
  const f = fixture({ type: 'raycast-action-panel', props: {}, children: [action('one', 'One'), action('two', 'Two')] })
  t.after(() => { f.panel.dispose(); f.dom.window.close() })
  f.panel.toggle()
  const panel = panelElement(f.document), search = input(panel, '[aria-label="Search Actions"]')
  const first = button(panel, '[aria-label="One"]'), second = button(panel, '[aria-label="Two"]')
  key(f.document, search, 'ArrowDown')
  second.focus()
  first.dispatchEvent(new f.dom.window.Event('pointermove', { bubbles: true }))
  assert.equal(f.document.activeElement, second)
  assert.equal(search.getAttribute('aria-activedescendant'), second.id)
  assert.equal(second.getAttribute('aria-selected'), 'true')
  assert.equal(first.getAttribute('aria-selected'), 'false')
  first.focus()
  assert.equal(search.getAttribute('aria-activedescendant'), first.id)
  assert.deepEqual(f.invoked, [])
})

test('hovering while search has focus still chooses the pointed action for Return', t => {
  const f = fixture({ type: 'raycast-action-panel', props: {}, children: [action('one', 'One'), action('two', 'Two')] })
  t.after(() => { f.panel.dispose(); f.dom.window.close() })
  f.panel.toggle()
  const panel = panelElement(f.document), search = input(panel, '[aria-label="Search Actions"]')
  const second = button(panel, '[aria-label="Two"]')
  second.dispatchEvent(new f.dom.window.Event('pointermove', { bubbles: true }))
  assert.equal(f.document.activeElement, search)
  assert.equal(search.getAttribute('aria-activedescendant'), second.id)
  key(f.document, search, 'Enter')
  assert.deepEqual(f.invoked, ['two'])
})
