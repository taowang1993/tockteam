import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'
import { createUserRaycastMediaQueries } from './fixtures/user-raycast-media-queries.ts'
const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))
type Node = { type: string; props: Record<string, unknown>; children: Node[] }
const option = (value: string, title: string, extra = {}): Node => ({ type: 'raycast-dropdown-item', props: { value, title, ...extra }, children: [] })
const accessory = (extra = {}, children = [option('en', 'English', { keywords: '["British"]' }), option('fr', 'French')]): Node => ({ type: 'raycast-dropdown', props: { fieldKind: 'dropdown', fieldEventId: 'filter-1', focusRequest: 0, value: 'fr', tooltip: 'Language', seedSelection: true, filtering: true, ...extra }, children })
const frame = (dropdown = accessory(), grid = false, rootProps = {}): Node => ({ type: 'root', props: { searchable: true, ...rootProps }, children: [{ type: grid ? 'raycast-grid' : 'raycast-list', props: { filtering: true }, children: [dropdown, { type: grid ? 'raycast-grid-item' : 'raycast-list-item', props: { id: 'row', title: 'A Result' }, children: [] }] }] })
async function setup(root = frame(), onEvent?: (event: UserRaycastEvent) => unknown) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  const events: UserRaycastEvent[] = []; let listener: ((message: UserRaycastMessage) => void) | undefined, revision = -1
  const emit = (tree: Node, sessionId = 'dropdown-session') => listener?.({ type: ++revision ? 'patch' : 'ready', extensionId: 'dropdown-fixture', sessionId, revision, root: tree })
  const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false }), userRaycastOpen: async () => emit(root),
    userRaycastEvent: async (event: UserRaycastEvent) => { events.push(event); await onEvent?.(event) }, userRaycastClose: async () => {}, onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element); const media = createUserRaycastMediaQueries(document); await flush()
  document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  const trigger = () => { const result = document.querySelector<HTMLButtonElement>('button[aria-haspopup="listbox"]'); assert.ok(result, 'Collection search accessory must be visible'); return result }
  const search = () => document.querySelector<HTMLInputElement>('input[aria-label="Search Language"]')!
  const choices = () => [...document.querySelectorAll<HTMLButtonElement>('[role="option"]')]
  const reopen = (tree: Node, sessionId: string): void => { revision = 0; listener?.({ type: 'ready', extensionId: 'dropdown-fixture', sessionId, revision, root: tree }) }
  return { dom, document, media, events, emit, reopen, view, trigger, search, choices,
    outcome: (event: UserRaycastEvent) => listener?.({ type: 'outcome', extensionId: 'dropdown-fixture', sessionId: event.sessionId!, revision: event.revision, eventId: event.eventId, succeeded: true, message: '' }),
    key: async (key: string, extra = {}) => { const event = new dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra }); document.activeElement!.dispatchEvent(event); await flush(); return event },
    query: (value: string) => { search().value = value; search().dispatchEvent(new dom.window.Event('input', { bubbles: true })) },
    close: () => { view.dispose(); dom.window.close() },
  }
}

test('an initially empty collection initializes its delayed filter before its first item exists', async () => {
  const empty = (extra = {}) => {
    const root = frame(accessory(extra))
    root.children[0]!.children = [root.children[0]!.children[0]!]
    return root
  }
  const f = await setup(empty({ value: '', seedSelection: false }))
  try {
    assert.equal(f.events.length, 0)
    f.emit(empty()); await flush()
    assert.deepEqual(f.events.filter(event => event.kind === 'fieldChanged').map(event => event.value), ['fr'])
  } finally { f.close() }
})

test('List and Grid display their filter, seed its owned choice once, and keep search independent', async () => {
  for (const grid of [false, true]) {
    const f = await setup(frame(accessory(), grid))
    try {
      assert.match(f.trigger().textContent!, /French/); assert.equal(f.trigger().getAttribute('aria-label'), 'Language')
      assert.deepEqual(f.events.filter(event => event.kind === 'fieldChanged').map(event => event.value), ['fr'])
      const seed = f.events.find(event => event.kind === 'fieldChanged')!
      assert.equal(seed.kind === 'fieldChanged' && seed.initialSelection, true)
      f.emit(frame(accessory(), grid)); await flush()
      assert.equal(f.events.filter(event => event.kind === 'fieldChanged').length, 1)
      f.trigger().click(); assert.equal(f.trigger().getAttribute('aria-expanded'), 'true'); assert.equal(f.document.activeElement, f.search())
      f.query('British'); await flush(); assert.deepEqual(f.choices().map(choice => choice.textContent), ['English'])
      assert.equal(f.document.querySelector<HTMLInputElement>('[aria-label="Search Extension"]')!.value, '')
      f.choices()[0]!.click(); await flush()
      const event = f.events.findLast(event => event.kind === 'fieldChanged')!; assert.equal(event.value, 'en'); assert.equal(event.sessionId, 'dropdown-session'); assert.equal(event.eventId, 'filter-1')
      assert.equal(Object.hasOwn(event, 'initialSelection'), false, 'User choices must keep ordinary revision checks')
      assert.equal(f.trigger().getAttribute('aria-expanded'), 'false'); assert.equal(f.document.activeElement, f.trigger())
    } finally { f.close() }
  }
})

test('the filter uses a decorative Lucide chevron and mutually exclusive Tailwind visibility states', async () => {
  const f = await setup(frame(accessory({ seedSelection: false })))
  try {
    const svg = f.trigger().querySelector('svg')
    assert.ok(svg, 'A Lucide chevron must replace the placeholder glyph')
    assert.equal(svg.getAttribute('aria-hidden'), 'true'); assert.equal(svg.getAttribute('stroke'), 'currentColor')
    for (const control of [f.trigger(), f.search()]) assert.equal(control.classList.contains('focus-visible:outline-foreground'), true, 'Filter focus must stay above 3:1 when the inherited brand ring does not')
    assert.equal(svg.querySelector('path')?.getAttribute('d'), 'm6 9 6 6 6-6')
    assert.equal(f.trigger().textContent, 'French')
    const panel = f.document.getElementById(f.trigger().getAttribute('aria-controls')!)!.parentElement!
    assert.equal(panel.style.display, ''); assert.equal(panel.style.position, ''); assert.equal(panel.classList.contains('fixed'), true)
    assert.equal(panel.classList.contains('box-border'), true, 'The measured popup width must include padding and borders without global Preflight')
    assert.equal(panel.classList.contains('hidden'), true); assert.equal(panel.classList.contains('flex'), false)
    f.trigger().click(); assert.equal(panel.classList.contains('flex'), true); assert.equal(panel.classList.contains('hidden'), false)
    const selected = f.choices().find(choice => choice.getAttribute('aria-selected') === 'true')!
    assert.ok(selected.querySelector('svg[aria-hidden="true"]'), 'Selected choices need a visible Lucide mark, not color alone')
    assert.equal(f.choices().every(choice => choice.classList.contains('border-0') && choice.classList.contains('box-border')), true, 'Native button borders must not turn every option into a raised button')
    f.trigger().click(); assert.equal(panel.classList.contains('hidden'), true); assert.equal(panel.classList.contains('flex'), false)
    assert.equal(panel.style.display, '')
  } finally { f.close() }
})

test('a replacement command never reuses a disposed filter with the same local handle or misses its initial callback', async () => {
  const f = await setup()
  try {
    const retired = f.trigger(); assert.equal(f.events.filter(event => event.kind === 'fieldChanged').length, 1)
    f.reopen(frame(accessory({ value: 'en' })), 'replacement-session'); await flush()
    assert.notEqual(f.trigger(), retired, 'The old field belongs to its old command even when local IDs match')
    assert.deepEqual(f.events.filter(event => event.kind === 'fieldChanged').map(event => [event.sessionId, event.value]), [['dropdown-session', 'fr'], ['replacement-session', 'en']])
    f.trigger().click(); assert.equal(f.trigger().getAttribute('aria-expanded'), 'true'); assert.equal(f.document.activeElement, f.search())
    retired.click(); assert.equal(f.trigger().getAttribute('aria-expanded'), 'true')
  } finally { f.close() }
})

test('an outside pointer dismisses the filter without stealing focus from its target', async () => {
  const f = await setup(frame(accessory({ seedSelection: false })))
  try {
    f.trigger().click()
    const target = f.document.querySelector<HTMLInputElement>('[aria-label="Search Extension"]')!
    target.dispatchEvent(new f.dom.window.MouseEvent('pointerdown', { bubbles: true })); target.focus()
    assert.equal(f.trigger().getAttribute('aria-expanded'), 'false'); assert.equal(f.document.activeElement, target)
    assert.equal(f.events.some(event => event.kind === 'action' || event.kind === 'fieldChanged'), false)
  } finally { f.close() }
})

test('closed filter panels remain hidden even when production flex styling overrides the hidden attribute', async () => {
  const f = await setup(frame(accessory({ seedSelection: false })))
  try {
    const style = f.document.createElement('style'); style.textContent = '.flex { display: flex; }'; f.document.head.append(style)
    const panel = f.document.getElementById(f.trigger().getAttribute('aria-controls')!)!.parentElement!
    assert.equal(f.dom.window.getComputedStyle(panel).display, 'none', 'A closed overlay must not intercept clicks')
    f.trigger().click(); assert.equal(f.dom.window.getComputedStyle(panel).display, 'flex')
    f.trigger().click(); assert.equal(f.dom.window.getComputedStyle(panel).display, 'none')
  } finally { f.close() }
})

test('controlled filters do not seed a callback and pending choices survive older patches until acknowledged', async () => {
  let release!: () => void
  const f = await setup(frame(accessory({ seedSelection: false })), event => event.kind === 'fieldChanged' ? new Promise<void>(resolve => { release = resolve }) : undefined)
  try {
    assert.equal(f.events.length, 0); f.trigger().click(); f.choices()[0]!.click(); await flush()
    assert.equal(f.events.filter(event => event.kind === 'fieldChanged').length, 1)
    f.emit(frame(accessory({ seedSelection: false }))); assert.match(f.trigger().textContent!, /English/)
    f.emit(frame(accessory({ seedSelection: false, value: 'en' }))); release(); await flush(); assert.match(f.trigger().textContent!, /English/)
  } finally { f.close() }
})

test('filter queries, focus and section identities survive loading patches without becoming main search edits', async () => {
  const section: Node = { type: 'raycast-section', props: { title: 'Languages' }, children: [option('en', 'English'), option('fr', 'French')] }
  const f = await setup(frame(accessory({ seedSelection: false, searchable: true, placeholder: 'Find a Language' }, [section])))
  try {
    f.trigger().click(); f.query('Fr'); await flush(); f.search().setSelectionRange(1, 1)
    assert.equal(f.search().placeholder, 'Find a Language')
    assert.deepEqual(f.events.filter(event => event.kind === 'fieldSearchChanged').map(event => event.value), ['Fr'])
    f.emit(frame(accessory({ seedSelection: false, searchable: true, isLoading: true }, [section]))); await flush()
    assert.equal(f.search().value, 'Fr'); assert.equal(f.document.activeElement, f.search()); assert.equal(f.search().selectionStart, 1)
    assert.ok(f.document.body.textContent!.includes('Loading Options…'))
    f.emit(frame(accessory({ seedSelection: false, searchable: true, filtering: false }, [section]))); await flush()
    assert.deepEqual(f.choices().map(choice => choice.textContent), ['English', 'French'])
    assert.equal(f.events.some(event => event.kind === 'searchChanged'), false)
  } finally { f.close() }
})

test('keyboard opening, selection, Escape and composition stay owned by the filter rather than collection navigation', async () => {
  const f = await setup(frame(accessory({ seedSelection: false })))
  try {
    f.document.querySelector<HTMLInputElement>('[aria-label="Search Extension"]')!.focus()
    const open = await f.key('p', { metaKey: true }); assert.equal(open.defaultPrevented, true); assert.equal(f.document.activeElement, f.search())
    const composing = await f.key('ArrowDown', { isComposing: true }); assert.equal(composing.defaultPrevented, false)
    await f.key('ArrowUp'); await f.key('Enter'); assert.equal(f.events.at(-1)?.value, 'en'); assert.equal(f.trigger().getAttribute('aria-expanded'), 'false')
    f.trigger().click(); f.query('Absent'); await flush(); assert.equal(f.choices().length, 0); assert.ok(f.document.body.textContent!.includes('No Matching Options'))
    await f.key('Escape'); assert.equal(f.search().value, ''); assert.equal(f.trigger().getAttribute('aria-expanded'), 'true')
    await f.key('Escape'); assert.equal(f.trigger().getAttribute('aria-expanded'), 'false'); assert.equal(f.document.activeElement, f.trigger())
    assert.equal(f.events.some(event => event.kind === 'action'), false)
  } finally { f.close() }
})

test('an absent collection choice keeps its value private and recovers its title when available', async () => {
  const value = JSON.stringify({ from: 'en', to: ['fr'] })
  const current = { value, seedSelection: false }
  const f = await setup(frame(accessory(current)))
  try {
    const select = f.trigger().closest('[data-slot="field"]')!.querySelector('select')!
    assert.equal(select.value, value)
    assert.equal(f.trigger().textContent, 'Selection Unavailable')
    f.trigger().click()
    assert.deepEqual(f.choices().map(choice => choice.textContent), ['English', 'French'])
    await f.key('Escape')
    f.emit(frame(accessory(current, [option(value, 'English to French')])))
    await flush()
    assert.equal(f.trigger().textContent, 'English to French')
    f.emit(frame(accessory(current)))
    await flush()
    assert.equal(f.trigger().textContent, 'English to French', 'keep the last known label while choices reload')
    assert.equal(select.value, value)
    assert.deepEqual(f.events.filter(event => event.kind === 'fieldChanged'), [])
  } finally { f.close() }
})

test('empty and literal option labels are honest, and detached filters cannot edit a replacement screen', async () => {
  const f = await setup(frame(accessory({ seedSelection: false, value: '' }, [])))
  try {
    f.trigger().click(); assert.ok(f.document.body.textContent!.includes('No Options')); assert.equal(f.events.length, 0)
    f.emit(frame(accessory({ seedSelection: false, value: 'literal' }, [option('literal', '<img src=x>')])))
    assert.equal(f.media.querySelector('img'), null); assert.match(f.trigger().textContent!, /<img src=x>/)
    const old = f.choices()[0]!, before = f.events.length
    f.emit(frame(accessory({ fieldEventId: 'filter-2', seedSelection: false }), false, { navigationKey: 1, navigationDepth: 1 })); old.click(); await flush()
    assert.equal(f.events.length, before); assert.equal(f.trigger().getAttribute('aria-expanded'), 'false')
  } finally { f.close() }
})

test('collection actions wait for filter edits without losing their live handle during an owned redraw', async () => {
  const root = frame(accessory({ seedSelection: false, searchable: true }))
  root.children[0]!.children.push({ type: 'raycast-action-panel', props: {}, children: [{ type: 'raycast-action', props: { title: 'Push Child', actionEventId: 'push' }, children: [] }] })
  let release!: () => void
  const f = await setup(root, event => event.kind === 'fieldSearchChanged' ? new Promise<void>(resolve => { release = resolve }) : undefined)
  try {
    f.trigger().click(); f.query('French'); await flush()
    const action = [...f.document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Push Child')!; action.click(); await flush()
    assert.equal(f.events.some(event => event.kind === 'action'), false)
    f.emit(root); release(); await flush(); await flush()
    assert.equal(f.events.filter(event => event.kind === 'action' && event.eventId === 'push').length, 1, 'The same current action must survive its own queued filter patch')
    f.outcome(f.events.findLast(event => event.kind === 'action')!); await flush()
    const count = f.events.length; action.click(); await flush(); assert.equal(f.events.length, count, 'An already detached button cannot borrow the surviving handle after acknowledgement')
  } finally { f.close() }
})

test('a queued collection action is refused if its handle, screen or owner retires during a filter edit', async () => {
  for (const retired of ['handle', 'screen', 'owner']) {
    const root = frame(accessory({ seedSelection: false, searchable: true }))
    root.children[0]!.children.push({ type: 'raycast-action-panel', props: {}, children: [{ type: 'raycast-action', props: { title: 'Push Child', actionEventId: 'push' }, children: [] }] })
    let release!: () => void
    const f = await setup(root, event => event.kind === 'fieldSearchChanged' ? new Promise<void>(resolve => { release = resolve }) : undefined)
    try {
      f.trigger().click(); f.query('French'); await flush()
      ;[...f.document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Push Child')!.click(); await flush()
      const next = structuredClone(root)
      if (retired === 'handle') next.children[0]!.children.pop()
      if (retired === 'screen') next.props.navigationKey = 1
      if (retired === 'owner') f.view.dispose(); else f.emit(next)
      release(); await flush(); await flush()
      assert.equal(f.events.some(event => event.kind === 'action'), false, retired)
    } finally { f.close() }
  }
})

test('a filter mounted during an action seeds its initial callback after that action is acknowledged', async () => {
  const root = frame(accessory({ seedSelection: false }))
  root.children[0]!.children.push({ type: 'raycast-action-panel', props: {}, children: [{ type: 'raycast-action', props: { title: 'Replace Filter', actionEventId: 'replace' }, children: [] }] })
  const f = await setup(root)
  try {
    const action = [...f.document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Replace Filter')!; action.click(); await flush()
    const event = f.events.find(event => event.kind === 'action')!; assert.ok(event)
    f.emit(frame(accessory({ fieldEventId: 'filter-2' }), true)); await flush(); assert.equal(f.events.some(event => event.kind === 'fieldChanged'), false)
    f.outcome(event); await flush(); assert.deepEqual(f.events.filter(event => event.kind === 'fieldChanged').map(event => event.value), ['fr'])
    f.outcome(event); await flush(); assert.equal(f.events.filter(event => event.kind === 'fieldChanged').length, 1)
  } finally { f.close() }
})

test('a rejected filter edit can recover without leaving its old failure message visible', async () => {
  let fail = true
  const f = await setup(frame(accessory({ seedSelection: false })), event => { if (fail && event.kind === 'fieldChanged') throw new Error('Choice Rejected') })
  try {
    f.trigger().click(); f.choices()[0]!.click(); await flush(); assert.ok(f.document.body.textContent!.includes('Choice Rejected'))
    fail = false; f.trigger().click(); f.choices()[1]!.click(); await flush(); assert.equal(f.document.body.textContent!.includes('Choice Rejected'), false)
  } finally { f.close() }
})

test('large filters have finite visible option pages and search the whole admitted choice list', async () => {
  const options = Array.from({ length: 131 }, (_, index) => option(`choice-${index}`, `Choice ${index}`))
  const f = await setup(frame(accessory({ seedSelection: false, value: 'choice-0' }, options)))
  try {
    f.trigger().click(); assert.equal(f.choices().length, 64, 'A filter must not mount every admitted option')
    const next = () => [...f.document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.getAttribute('aria-label') === 'Next Options')!
    next().click(); assert.equal(f.choices()[0]!.textContent, 'Choice 64'); next().click(); assert.equal(f.choices().length, 3)
    f.query('Choice 130'); await flush(); assert.equal(f.choices().length, 1); f.choices()[0]!.click(); await flush(); assert.equal(f.events.findLast(event => event.kind === 'fieldChanged')?.value, 'choice-130')
  } finally { f.close() }
})

test('pointer selection and paging retain the query as first responder during control updates', async () => {
  const options = Array.from({ length: 80 }, (_, index) => option(`choice-${index}`, `Choice ${index}`))
  const f = await setup(frame(accessory({ seedSelection: false, value: 'choice-0' }, options)))
  try {
    f.trigger().click()
    const next = [...f.document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.getAttribute('aria-label') === 'Next Options')!
    for (const control of [f.choices()[1]!, next]) {
      const down = new f.dom.window.MouseEvent('mousedown', { bubbles: true, cancelable: true }); control.dispatchEvent(down)
      assert.equal(down.defaultPrevented, true, 'Popup controls must not take focus before they redraw'); assert.equal(f.document.activeElement, f.search())
    }
  } finally { f.close() }
})

test('owned collection patches never detach the live filter or interrupt its focused query', async () => {
  const f = await setup(frame(accessory({ seedSelection: false })))
  try {
    f.trigger().click(); const query = f.search(), row = f.trigger().closest('[data-slot="field"]')!, removed: globalThis.Node[] = []
    const observer = new f.dom.window.MutationObserver((records: MutationRecord[]) => { for (const record of records) removed.push(...record.removedNodes) })
    observer.observe(f.view.element, { subtree: true, childList: true })
    f.emit(frame(accessory({ seedSelection: false, isLoading: true }))); await flush(); observer.disconnect()
    assert.equal(removed.includes(row), false, 'A focus restore after detach cannot preserve an active composition'); assert.equal(f.search(), query); assert.equal(f.document.activeElement, query)
  } finally { f.close() }
})

test('hover highlights a choice without detaching the pointer target or losing query focus', async () => {
  const f = await setup(frame(accessory({ seedSelection: false })))
  try {
    f.trigger().click(); const first = f.choices()[0]!
    first.dispatchEvent(new f.dom.window.Event('pointermove', { bubbles: true }))
    assert.equal(first.isConnected, true, 'Hover must not rebuild the option under the pointer'); assert.equal(f.choices()[0], first); assert.equal(f.document.activeElement, f.search())
    first.click(); await flush(); assert.equal(f.events.findLast(event => event.kind === 'fieldChanged')?.value, 'en')
  } finally { f.close() }
})

test('mounted Back restores the filter query without replaying its initial change callback', async () => {
  const f = await setup()
  try {
    f.trigger().click(); f.query('Fre'); await flush()
    const seeded = f.events.filter(event => event.kind === 'fieldChanged').length
    f.emit(frame(accessory({ fieldEventId: 'filter-2', seedSelection: false }), false, { navigationKey: 1, navigationDepth: 1 })); await flush()
    assert.equal(f.trigger().getAttribute('aria-expanded'), 'false')
    f.emit(frame()); await flush(); f.trigger().click()
    assert.equal(f.search().value, 'Fre'); assert.equal(f.events.filter(event => event.kind === 'fieldChanged').length, seeded)
  } finally { f.close() }
})

test('closing a view rejects late dropdown interactions without sending more events', async () => {
  const f = await setup(frame(accessory({ seedSelection: false })))
  f.trigger().click(); const option = f.choices()[0]!, before = f.events.length
  f.view.dispose(); option.click(); await flush(); assert.equal(f.events.length, before); f.dom.window.close()
})
