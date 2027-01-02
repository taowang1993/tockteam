import assert from 'node:assert/strict'
import { userRaycastUnhiddenAlert } from './fixtures/user-raycast-unhidden-alert.ts'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import { createUserRaycastMediaQueries } from './fixtures/user-raycast-media-queries.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))
type Node = { type: string; props: Record<string, unknown>; children: Node[] }
const item = (title: string, extra = {}, grid = false): Node => ({ type: grid ? 'raycast-grid-item' : 'raycast-list-item', props: { title, ...extra }, children: [] })
const section = (title: string, children: Node[]): Node => ({ type: 'raycast-section', props: { title }, children })
const frame = (children: Node[], props = {}, grid = false) => ({ type: 'root', props: { searchable: true }, children: [{ type: grid ? 'raycast-grid' : 'raycast-list', props: { filtering: true, ...props }, children }] })
async function setup(tree: unknown, onEvent?: (event: { kind: string; value?: string | null }) => Promise<void>) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let listener: ((message: UserRaycastMessage) => void) | undefined, revision = -1
  const events: Array<{ kind: string; value?: string | null; eventId: string; revision: number; sessionId: string }> = []
  const emit = (root: unknown) => listener?.({ type: ++revision ? 'patch' : 'ready', extensionId: 'collections', sessionId: 'session', revision, root })
  const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false }), userRaycastOpen: async () => emit(tree),
    userRaycastEvent: async (event: typeof events[number]) => { events.push(event); await onEvent?.(event) }, userRaycastClose: async () => {}, onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element); const media = createUserRaycastMediaQueries(document); await flush(); document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  const input = () => document.querySelector<HTMLInputElement>('[aria-label="Search Extension"]')!
  return { dom, document, view, media, emit, events, input,
    receive: (message: UserRaycastMessage) => listener?.(message),
    button: (name: string) => [...document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.getAttribute('aria-label') === name || button.textContent === name)!,
    outcome: () => { const event = events.at(-1)!; listener?.({ type: 'outcome', extensionId: 'collections', sessionId: event.sessionId, revision: event.revision, eventId: event.eventId, succeeded: true, message: '' }) },
    search: (value: string) => { input().value = value; input().dispatchEvent(new dom.window.Event('input', { bubbles: true })) },
    names: () => [...document.querySelectorAll<HTMLElement>('li > span:first-child')].map(node => node.textContent),
    close: () => { view.dispose(); dom.window.close() },
  }
}

test('List and Grid show the declared search hint without losing drafts or treating it as HTML', async () => {
  for (const grid of [false, true]) {
    const f = await setup(frame([item('Cobalt')], { searchBarPlaceholder: 'Search Applications…' }, grid))
    try {
      assert.equal(f.input().placeholder, 'Search Applications…')
      f.input().focus(); f.search('Co')
      f.emit(frame([item('Cobalt')], { searchBarPlaceholder: '<img>Literal Hint' }, grid))
      assert.equal(f.input().placeholder, '<img>Literal Hint'); assert.equal(f.input().value, 'Co'); assert.equal(f.media.querySelector('img'), null)
      f.emit(frame([item('Cobalt')], {}, grid)); assert.equal(f.input().placeholder, '')
    } finally { f.close() }
  }
})

test('List and Grid expose collection-wide actions even without rows and preserve pending acknowledgements', async () => {
  for (const grid of [false, true]) {
    const actions = (id: string): Node => ({ type: 'raycast-action-panel', props: {}, children: [{ type: 'raycast-action', props: { title: 'Try Again', shortcut: JSON.stringify({ modifiers: ['cmd'], key: 'r' }), actionEventId: id }, children: [] }] })
    const f = await setup(frame([actions('retry-1')], {}, grid))
    try {
      const control = f.button('Try Again'); assert.ok(control, 'Empty collections must expose their own actions')
      assert.equal(control.getAttribute('aria-keyshortcuts'), 'Meta+R'); control.click(); await flush()
      assert.equal(f.events.at(-1)?.eventId, 'retry-1'); assert.equal(control.disabled, true)
      f.emit(frame([actions('retry-2')], {}, grid)); assert.equal(f.button('Try Again').disabled, true)
      f.outcome(); assert.equal(f.button('Try Again').disabled, false)
      const count = f.events.length; control.click(); await flush(); assert.equal(f.events.length, count, 'Detached controls cannot borrow a new projection')
      f.button('Try Again').click(); await flush(); assert.equal(f.events.at(-1)?.eventId, 'retry-2')
    } finally { f.close() }
  }
})

test('Grid displays declared columns and tile aspect ratios rather than a vertical list', async () => {
  const f = await setup(frame([item('First', { id: 'first' }, true), item('Second', { id: 'second' }, true)], { columns: 3, aspectRatio: '4/3' }, true))
  try {
    const grid = f.document.querySelector<HTMLElement>('ul[role="grid"]')!
    assert.equal(grid.style.gridTemplateColumns, 'repeat(3, minmax(0, 1fr))')
    for (const row of grid.querySelectorAll<HTMLElement>('[data-item-id]')) assert.equal(row.style.aspectRatio, '4/3')
    assert.deepEqual(f.names(), ['First', 'Second'])
  } finally { f.close() }
})

test('Grid sections override root geometry and use their declared content insets', async () => {
  const override = { ...section('Override', [item('First', { id: 'first' }, true)]), props: { title: 'Override', columns: 2, aspectRatio: '2/3', inset: 'sm' } }
  const inherited = section('Inherited', [item('Second', { id: 'second' }, true)])
  const f = await setup(frame([override, inherited], { columns: 3, aspectRatio: '4/3', inset: 'lg' }, true))
  try {
    const grids = [...f.document.querySelectorAll<HTMLElement>('ul[role="grid"]')]
    assert.equal(grids[0]!.style.gridTemplateColumns, 'repeat(2, minmax(0, 1fr))')
    assert.equal(grids[1]!.style.gridTemplateColumns, 'repeat(3, minmax(0, 1fr))')
    const first = grids[0]!.querySelector<HTMLElement>('[data-item-id]')!, second = grids[1]!.querySelector<HTMLElement>('[data-item-id]')!
    assert.equal(first.style.aspectRatio, '2/3'); assert.equal(first.style.padding, '5%')
    assert.equal(second.style.aspectRatio, '4/3'); assert.equal(second.style.padding, '15%')
  } finally { f.close() }
})

test('Grid defaults, legacy item sizes and invalid geometry remain bounded while List layout stays unchanged', async () => {
  const f = await setup(frame([item('Tile', { id: 'tile' }, true)], {}, true))
  try {
    for (const [props, columns] of [[{}, 5], [{ columns: 0 }, 1], [{ columns: 99 }, 8], [{ columns: 2.5 }, 5], [{ columns: '3' }, 5], [{ itemSize: 'small' }, 8], [{ itemSize: 'medium' }, 5], [{ itemSize: 'large' }, 3], [{ itemSize: 'small', columns: 2 }, 2]] as const) {
      f.emit(frame([item('Tile', { id: 'tile' }, true)], props, true))
      assert.equal(f.document.querySelector<HTMLElement>('ul[role="grid"]')!.style.gridTemplateColumns, `repeat(${columns}, minmax(0, 1fr))`)
    }
    const ratioValue = (value: string) => { const [width, height = 1] = value.split('/').map(Number); return width! / height }
    for (const ratio of ['1', '3/2', '2/3', '4/3', '3/4', '16/9', '9/16']) {
      f.emit(frame([item('Tile', { id: 'tile' }, true)], { aspectRatio: ratio }, true))
      assert.equal(ratioValue(f.document.querySelector<HTMLElement>('[data-item-id]')!.style.aspectRatio), ratioValue(ratio))
    }
    for (const [inset, padding] of [['zero', '0%'], ['sm', '5%'], ['md', '10%'], ['lg', '15%'], ['lg;position:fixed', '0%']] as const) {
      f.emit(frame([item('Tile', { id: 'tile' }, true)], { inset }, true))
      assert.equal(f.document.querySelector<HTMLElement>('[data-item-id]')!.style.padding, padding)
    }
    f.emit(frame([item('Tile', { id: 'tile' }, true)], { aspectRatio: '1;display:none', inset: 'zero' }, true))
    const tile = f.document.querySelector<HTMLElement>('[data-item-id]')!
    assert.equal(ratioValue(tile.style.aspectRatio), 1); assert.equal(tile.style.padding, '0%'); assert.equal(tile.style.display, '')
    f.emit(frame([item('Row', { id: 'row' })], { columns: 3, aspectRatio: '4/3', inset: 'lg' }))
    assert.equal(f.document.querySelector<HTMLElement>('ul[role="grid"]')!.style.gridTemplateColumns, '')
    assert.equal(f.document.querySelector<HTMLElement>('[data-item-id]')!.style.aspectRatio, '')
  } finally { f.close() }
})

test('Grid selection follows visual rows and horizontal keys while preserving search-caret and modified-key ownership', async () => {
  const root = { ...frame(Array.from({ length: 8 }, (_, index) => item(`Tile ${index}`, { id: `tile-${index}` }, true)), { columns: 3, selectedItemId: 'tile-1' }, true), props: { searchable: true, selectionEventId: 'selection-0' } }
  const f = await setup(root)
  try {
    const selected = () => f.document.querySelector<HTMLElement>('[aria-selected="true"]')!.dataset.itemId
    const key = async (name: string, extra = {}) => { const event = new f.dom.window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...extra }); f.document.activeElement!.dispatchEvent(event); await flush(); return event }
    f.input().focus(); await key('ArrowDown'); assert.equal(selected(), 'tile-4'); assert.equal(f.document.activeElement, f.input())
    f.document.querySelector<HTMLElement>('[data-item-id="tile-4"]')!.focus()
    await key('ArrowRight'); assert.equal(selected(), 'tile-5'); assert.equal((f.document.activeElement as HTMLElement).dataset.itemId, 'tile-5')
    await key('ArrowLeft'); assert.equal(selected(), 'tile-4')
    await key('ArrowDown'); assert.equal(selected(), 'tile-7'); await key('ArrowDown'); assert.equal(selected(), 'tile-7')
    await key('ArrowUp'); assert.equal(selected(), 'tile-4'); await key('ArrowUp'); assert.equal(selected(), 'tile-1'); await key('ArrowUp'); assert.equal(selected(), 'tile-1')
    assert.equal((await key('ArrowDown', { shiftKey: true })).defaultPrevented, false); assert.equal(selected(), 'tile-1')
    f.input().focus(); f.search('Tile'); await flush(); f.input().setSelectionRange(2, 2)
    const before = selected(); assert.equal((await key('ArrowRight')).defaultPrevented, false); assert.equal(selected(), before); assert.equal(f.input().selectionStart, 2)
    assert.equal((await key('ArrowDown', { isComposing: true })).defaultPrevented, false); assert.equal(selected(), before)
  } finally { f.close() }
})

test('Grid keyboard geometry follows each section and the actually displayed rows across finite pages and mounted Back', async () => {
  const tiles = Array.from({ length: 80 }, (_, index) => item(`Tile ${index}`, { id: `tile-${index}` }, true))
  const root = { ...frame(tiles, { columns: 3, selectedItemId: 'tile-63' }, true), props: { searchable: true, selectionEventId: 'selection-0' } }
  const f = await setup(root)
  try {
    const selected = () => f.document.querySelector<HTMLElement>('[aria-selected="true"]')!.dataset.itemId
    const key = async (name: string) => { f.input().focus(); f.input().dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: name, bubbles: true })); await flush() }
    await key('ArrowDown'); assert.equal(selected(), 'tile-64'); assert.equal(f.names()[0], 'Tile 64')
    await key('ArrowDown'); assert.equal(selected(), 'tile-67')
    f.emit({ ...frame([item('Child', { id: 'child' })]), props: { searchable: true, navigationKey: 1, navigationDepth: 1, navigationEventId: 'navigation-1', searchText: '', selectionEventId: 'selection-1' } }); await flush()
    f.emit(root); await flush(); assert.equal(selected(), 'tile-67'); assert.equal(f.names()[0], 'Tile 64')
    await key('ArrowUp'); assert.equal(selected(), 'tile-64'); await key('ArrowUp'); assert.equal(selected(), 'tile-63'); assert.equal(f.names()[0], 'Tile 0')
    const first = { ...section('First', tiles.slice(0, 5)), props: { title: 'First', columns: 3 } }
    const second = { ...section('Second', tiles.slice(5, 10)), props: { title: 'Second', columns: 2 } }
    f.emit({ ...frame([first, second], { selectedItemId: 'tile-4' }, true), props: { searchable: true, selectionEventId: 'selection-2' } }); await flush()
    await key('ArrowUp'); assert.equal(selected(), 'tile-1'); await key('ArrowDown'); assert.equal(selected(), 'tile-4')
    await key('ArrowDown'); assert.equal(selected(), 'tile-6'); await key('ArrowDown'); assert.equal(selected(), 'tile-8')
    f.search('Missing'); await flush(); assert.equal(f.document.querySelector('[aria-selected="true"]'), null)
    await key('ArrowDown'); assert.equal(f.document.querySelector('[aria-selected="true"]'), null)
  } finally { f.close() }
})

test('List retains single-row selection and leaves modified editor keys untouched', async () => {
  const f = await setup({ ...frame([item('First', { id: 'first' }), item('Second', { id: 'second' })]), props: { searchable: true, selectionEventId: 'selection-0' } })
  try {
    f.input().focus()
    const modified = new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', shiftKey: true, bubbles: true, cancelable: true })
    f.input().dispatchEvent(modified); await flush()
    assert.equal(modified.defaultPrevented, false); assert.equal(f.document.querySelector<HTMLElement>('[aria-selected="true"]')!.dataset.itemId, 'first')
    f.input().dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); await flush()
    assert.equal(f.document.querySelector<HTMLElement>('[aria-selected="true"]')!.dataset.itemId, 'second')
  } finally { f.close() }
})

test('native List and Grid filtering matches title, subtitle and keywords while preserving search focus and caret', async () => {
  for (const grid of [false, true]) {
    const f = await setup(frame([item('Windows', { subtitle: 'Desktop' }, grid), item('Linux', { keywords: '["GNU","Unix"]' }, grid)], {}, grid))
    try {
      assert.deepEqual(f.names(), ['Windows', 'Linux'])
      const input = f.input(); input.focus(); f.search('wn'); input.setSelectionRange(1, 1)
      assert.deepEqual(f.names(), ['Windows']); assert.equal(f.input(), input); assert.equal(f.document.activeElement, input); assert.equal(input.selectionStart, 1)
      f.search('GNU'); assert.deepEqual(f.names(), ['Linux'])
      f.search('Desktop'); assert.deepEqual(f.names(), ['Windows'])
      assert.equal(f.events.at(-1)?.kind, 'searchChanged'); assert.equal(f.events.at(-1)?.value, 'Desktop')
    } finally { f.close() }
  }
})

test('custom filtering retains extension results while explicit native filtering and empty states are truthful', async () => {
  const empty: Node = { type: 'raycast-empty', props: { title: 'Nothing Found', description: 'Try another query.' }, children: [] }
  const f = await setup(frame([item('Server Result'), empty], { filtering: false }))
  try {
    f.search('Unrelated'); assert.deepEqual(f.names(), ['Server Result'])
    f.emit(frame([item('Server Result'), empty], { filtering: true })); assert.deepEqual(f.names(), [])
    assert.ok(f.document.body.textContent?.includes('Nothing Found')); assert.ok(f.document.body.textContent?.includes('Try another query.'))
    f.emit(frame([], { isLoading: true })); assert.equal(f.document.querySelector('[data-slot="collection-loading"]')?.textContent, 'Loading…'); assert.equal(f.document.querySelector<HTMLElement>('[data-slot="collection-loading"]')?.hidden, false)
    assert.equal(f.document.body.textContent?.includes('No Matching Items'), false)
  } finally { f.close() }
})

test('an extension that filters remotely distinguishes a miss from an empty initial list', async () => {
  const f = await setup(frame([], { filtering: false }))
  try {
    const message = () => f.document.querySelector('[aria-label="Extension Results"]')?.textContent ?? ''
    assert.match(message(), /No items yet\./)
    f.search('Empty')
    f.emit(frame([], { filtering: false, isLoading: true }))
    assert.doesNotMatch(message(), /No Matching Items|No items yet/)
    f.emit(frame([], { filtering: false }))
    assert.match(message(), /No Matching Items/)
    f.emit(frame([item('Server Result')], { filtering: false }))
    assert.deepEqual(f.names(), ['Server Result'])
    f.search('')
    f.emit(frame([], { filtering: false }))
    assert.match(message(), /No items yet\./)
  } finally { f.close() }
})

test('matching sections disappear when empty, rank by matching items, and can preserve their declared order', async () => {
  const children = [section('First Section', [item('Windows Terminal')]), section('Second Section', [item('win')]), section('No Match', [item('Banana')])]
  const f = await setup(frame(children))
  try {
    const headings = () => [...f.document.querySelectorAll('[data-slot="collection-section"]')].map(node => node.textContent)
    assert.deepEqual(headings(), ['First Section', 'Second Section', 'No Match'])
    f.search('win'); assert.deepEqual(headings(), ['Second Section', 'First Section']); assert.deepEqual(f.names(), ['win', 'Windows Terminal'])
    f.emit(frame(children, { keepSectionOrder: true })); assert.deepEqual(headings(), ['First Section', 'Second Section'])
  } finally { f.close() }
})

test('bounded result pages reach later items without lifting projection limits and retire their old action handles', async () => {
  const children = Array.from({ length: 80 }, (_, index) => ({ ...item(`Row ${index}`), children: [{ type: 'raycast-action', props: { title: `Run ${index}`, actionEventId: `action-${index}` }, children: [] }] }))
  const f = await setup(frame(children))
  try {
    assert.equal(f.names().length, 64); assert.equal(f.names()[0], 'Row 0')
    const next = f.document.querySelector<HTMLButtonElement>('[aria-label="Next Results"]')!; assert.ok(next); next.focus(); next.click(); await flush()
    assert.equal(f.document.activeElement, f.document.querySelector('[aria-label="Previous Results"]'), 'Keyboard paging must not drop focus onto the document')
    assert.equal(f.names().length, 16); assert.equal(f.names()[0], 'Row 64')
    assert.equal(f.document.querySelector('[data-user-raycast-action="action-0"]'), null)
    f.document.querySelectorAll<HTMLElement>('[data-item-id]')[15]!.click()
    f.document.querySelector<HTMLButtonElement>('[data-slot="item-primary"][data-user-raycast-action="action-79"]')!.click(); await flush(); assert.equal(f.events.at(-1)?.eventId, 'action-79')
  } finally { f.close() }
})

test('paging focuses the first selected item when the next paging control is outside the viewport', async () => {
  for (const grid of [false, true]) {
    const items = Array.from({ length: 80 }, (_, index) => item(`Row ${index}`, { id: `row-${index}` }, grid))
    const root = (id: string) => ({
      ...frame(items, { selectedItemId: id }, grid),
      props: { searchable: true, selectionEventId: 'selection-0' },
    })
    const f = await setup(root('row-0'))
    try {
      const viewport = f.input().parentElement!
      const { DOMRect, HTMLElement } = f.dom.window
      const originalRect = HTMLElement.prototype.getBoundingClientRect
      viewport.getBoundingClientRect = () => new DOMRect(0, 100, 900, 797)
      HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
        return this.closest('nav[aria-label="Result Pages"]')
          ? new DOMRect(0, 1970 - viewport.scrollTop, 100, 32)
          : originalRect.call(this)
      }
      const selected = () => f.document.querySelector<HTMLElement>('[data-item-id][aria-selected="true"]')!
      for (const [name, id] of [['Next Results', 'row-64'], ['Previous Results', 'row-0']] as const) {
        const control = f.button(name)
        control.focus()
        viewport.scrollTop = 1130
        control.click()
        await flush()
        assert.equal(selected().dataset.itemId, id)
        assert.ok(f.document.activeElement === selected(), 'Focus must move to the selected item instead of a clipped paging button')
        assert.equal(viewport.scrollTop, 0)
        f.emit(root(id))
        assert.ok(f.document.activeElement === selected(), 'An acknowledged selection patch must retain the new row focus')
        assert.equal(viewport.scrollTop, 0)
      }
    } finally { f.close() }
  }
})

test('returning to a mounted collection restores its page while a new screen or new query starts at the beginning', async () => {
  const root = frame(Array.from({ length: 80 }, (_, index) => item(`Row ${index}`))), f = await setup(root)
  try {
    f.document.querySelector<HTMLButtonElement>('[aria-label="Next Results"]')!.click(); await flush(); assert.equal(f.names()[0], 'Row 64')
    f.emit({ ...frame([item('Child')]), props: { searchable: true, navigationKey: 1, navigationDepth: 1, navigationEventId: 'navigation-1', searchText: '' } })
    assert.deepEqual(f.names(), ['Child'])
    f.emit({ ...root, props: { searchable: true, navigationKey: 0, navigationDepth: 0, searchText: '' } }); assert.equal(f.names()[0], 'Row 64')
    f.search('Row 7'); assert.equal(f.names()[0], 'Row 7')
    f.search(''); assert.equal(f.names()[0], 'Row 0')
  } finally { f.close() }
})

test('pending collection actions disable editing and re-enable new projected controls after their owned outcome', async () => {
  const rows = [ { ...item('Root'), children: [{ type: 'raycast-action', props: { title: 'Update', actionEventId: 'update' }, children: [] }] } ]
  const f = await setup(frame(rows))
  try {
    f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="update"]')!.click(); await flush()
    assert.equal(f.input().disabled, true, 'A busy Host cannot accept an unowned query echo')
    f.emit(frame(rows)); const action = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="update"]')!
    assert.equal(action.disabled, true); f.outcome(); assert.equal(action.disabled, false); assert.equal(f.input().disabled, false)
  } finally { f.close() }
})

test('a clipped command reports its finite compatibility limit rather than promising all results', async () => {
  const f = await setup({ ...frame([item('First')]), props: { searchable: true, collectionLimited: true, collectionItemLimit: 256 } })
  try {
    assert.ok(f.document.body.textContent?.includes('256-item compatibility limit'))
    f.emit(frame([item('First')])); assert.equal(f.document.body.textContent?.includes('compatibility limit'), false)
  } finally { f.close() }
})

test('selected item IDs, clicks and filtered row identity changes report the visible selection and null without stealing search focus', async () => {
  const root = { ...frame([item('First', { id: 'first' }), item('Second', { id: 'second' })], { selectedItemId: 'second' }), props: { searchable: true, selectionEventId: 'selection-0' } }
  const f = await setup(root)
  try {
    const selected = () => f.document.querySelector('[role="row"][aria-selected="true"]')?.getAttribute('data-item-id') ?? null
    assert.ok(f.document.querySelector('[role="grid"] [role="row"] [role="gridcell"]'), 'Each selectable result exposes its content as grid cells')
    assert.equal(selected(), 'second'); assert.equal(f.events.at(-1)?.kind, 'selectionChanged'); assert.equal(f.events.at(-1)?.value, 'second')
    f.document.querySelector<HTMLElement>('[data-item-id="first"]')!.click(); await flush(); assert.equal(selected(), 'first'); assert.equal(f.events.at(-1)?.value, 'first')
    const search = f.input(); search.focus(); f.search('Second'); await flush(); assert.equal(selected(), 'second'); assert.equal(f.events.at(-1)?.value, 'second'); assert.equal(f.document.activeElement, search)
    f.search('Missing'); await flush(); assert.equal(selected(), null); assert.equal(f.events.at(-1)?.value, null)
    f.search(''); await flush()
    f.emit({ ...frame([item('Replacement', { id: 'replacement' })]), props: { searchable: true, selectionEventId: 'selection-1' } }); await flush()
    assert.equal(selected(), 'replacement'); assert.equal(f.events.at(-1)?.value, 'replacement', 'Replacing row zero must report its new string ID')
    assert.equal(f.document.activeElement, f.input())
  } finally { f.close() }
})

test('keyboard selection reaches later pages and a mounted screen restores its selected item and page', async () => {
  const rows = Array.from({ length: 80 }, (_, index) => item(`Row ${index}`, { id: `row-${index}` }))
  const root = { ...frame(rows, { selectedItemId: 'row-63' }), props: { searchable: true, selectionEventId: 'selection-0' } }, f = await setup(root)
  try {
    const selected = () => f.document.querySelector('[role="row"][aria-selected="true"]')?.getAttribute('data-item-id')
    assert.equal(selected(), 'row-63')
    f.input().focus(); f.input().dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); await flush()
    assert.equal(selected(), 'row-64'); assert.equal(f.names()[0], 'Row 64'); assert.equal(f.document.activeElement, f.input())
    f.emit({ ...frame([item('Child', { id: 'child' })]), props: { searchable: true, navigationKey: 1, navigationDepth: 1, navigationEventId: 'navigation-1', searchText: '', selectionEventId: 'selection-1' } }); await flush()
    f.emit(root); await flush(); assert.equal(selected(), 'row-64'); assert.equal(f.names()[0], 'Row 64')
    f.input().dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Home', bubbles: true })); await flush(); assert.equal(selected(), 'row-0'); assert.equal(f.names()[0], 'Row 0')
    f.input().dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'End', bubbles: true })); await flush(); assert.equal(selected(), 'row-79')
  } finally { f.close() }
})

test('a selected item arriving after an empty frame applies its original ID seed, and changed IDs select their matching row', async () => {
  const props = { selectedItemId: 'second' }, rootProps = { searchable: true, selectionEventId: 'selection-0' }, f = await setup({ ...frame([], props), props: rootProps })
  try {
    assert.equal(f.events.at(-1)?.value, null)
    f.emit({ ...frame([item('First', { id: 'first' }), item('Second', { id: 'second' })], props), props: { ...rootProps, selectionEventId: 'selection-1' } }); await flush()
    const selected = () => f.document.querySelector('[aria-selected="true"]')?.getAttribute('data-item-id')
    assert.equal(selected(), 'second'); assert.equal(f.events.at(-1)?.value, 'second')
    f.emit({ ...frame([item('First', { id: 'first' }), item('Second', { id: 'second' })], { selectedItemId: 'first' }), props: { ...rootProps, selectionEventId: 'selection-2' } }); await flush()
    assert.equal(selected(), 'first'); assert.equal(f.events.at(-1)?.value, 'first')
  } finally { f.close() }
})

test('List and Grid keep the latest keyboard selection when an older callback echoes its item', async () => {
  for (const grid of [false, true]) {
    let releaseSecond!: () => void
    const held = new Promise<void>(resolve => { releaseSecond = resolve })
    const rows = ['first', 'second', 'third', 'fourth'].map(id => item(id, { id }, grid))
    const root = (selectedItemId: string, selectionEventId: string) => ({
      ...frame(rows, { selectedItemId, columns: 1 }, grid),
      props: { searchable: true, selectionEventId },
    })
    let afterEcho: string | undefined, afterIndependent: string | undefined
    const f = await setup(root('first', 'selection-0'), async event => {
      if (event.kind !== 'selectionChanged' || event.value !== 'second' || afterEcho !== undefined) return
      await held
      f.emit(root('second', 'selection-1'))
      afterEcho = selected()
      f.emit(root('fourth', 'selection-2'))
      afterIndependent = selected()
    })
    const selected = () => f.document.querySelector<HTMLElement>('[data-item-id][aria-selected="true"]')?.dataset.itemId
    const down = () => f.input().dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    try {
      f.input().focus(); down(); await flush()
      assert.equal(f.events.at(-1)?.value, 'second')
      down(); assert.equal(selected(), 'third')
      releaseSecond(); await flush()
      assert.equal(afterEcho, 'third', 'The older callback must leave the newest keyboard selection visible')
      assert.equal(afterIndependent, 'fourth', 'An independent programmatic selection still applies during the callback')
      assert.deepEqual(f.events.map(event => event.value), ['first', 'second', 'third', 'fourth'])
    } finally { releaseSecond(); f.close() }
  }
})

test('page boundaries stay disabled after owned patches and action pending recovery', async () => {
  const rows = Array.from({ length: 80 }, (_, index) => item(`Row ${index}`, { id: `row-${index}` }))
  rows[0]!.children.push({ type: 'raycast-action', props: { title: 'Update', actionEventId: 'update' }, children: [] })
  const root = frame(rows), f = await setup(root)
  try {
    assert.equal(f.button('Previous Results').disabled, true)
    f.button('Update').click(); await flush(); assert.equal(f.button('Next Results').disabled, true)
    f.outcome(); assert.equal(f.button('Previous Results').disabled, true, 'Action recovery must preserve the first-page boundary'); assert.equal(f.button('Next Results').disabled, false)
    f.button('Next Results').click(); await flush(); assert.equal(f.button('Next Results').disabled, true)
    f.emit(root); await flush(); assert.equal(f.button('Next Results').disabled, true)
    f.button('Previous Results').click(); await flush(); assert.equal(f.button('Previous Results').disabled, true)
  } finally { f.close() }
})

test('selection backlog stops at 32 accepted callbacks and re-enables search without dropping them', async () => {
  let release!: () => void
  const held = new Promise<void>(resolve => { release = resolve })
  const root = { ...frame(Array.from({ length: 80 }, (_, index) => item(`Row ${index}`, { id: `row-${index}` }))), props: { searchable: true, selectionEventId: 'selection-0' } }
  const f = await setup(root, async event => { if (event.kind === 'selectionChanged') await held })
  try {
    const search = f.input(); search.focus()
    for (let index = 0; index < 40; index++) search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await flush(); assert.equal(search.disabled, true); assert.equal(f.events.length, 1)
    assert.equal(f.document.querySelector('[aria-selected="true"]')?.getAttribute('data-item-id'), 'row-31')
    release(); await flush(); await flush(); assert.equal(f.events.length, 32); assert.equal(f.events.at(-1)?.value, 'row-31'); assert.equal(search.disabled, false)
  } finally { release(); f.close() }
})

test('focused rows keep keyboard focus across selection and owned patches', async () => {
  const root = { ...frame([item('First', { id: 'first' }), item('Second', { id: 'second' })]), props: { searchable: true, selectionEventId: 'selection-0' } }, f = await setup(root)
  try {
    f.document.querySelector<HTMLElement>('[data-item-id="first"]')!.focus()
    f.document.activeElement!.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); await flush()
    assert.equal((f.document.activeElement as HTMLElement).dataset.itemId, 'second')
    f.emit({ ...root, props: { searchable: true, selectionEventId: 'selection-1' } }); await flush()
    assert.equal((f.document.activeElement as HTMLElement).dataset.itemId, 'second')
  } finally { f.close() }
})

test('selection failures are visible and acknowledged callbacks finish before item actions', async () => {
  let release!: () => void, blocked = false
  const held = new Promise<void>(resolve => { release = resolve })
  const root = { ...frame([item('First', { id: 'first' }), { ...item('Second', { id: 'second' }), children: [{ type: 'raycast-action', props: { title: 'Run', actionEventId: 'run' }, children: [] }] }]), props: { searchable: true, selectionEventId: 'selection-0' } }
  const f = await setup(root, async event => { if (event.kind === 'selectionChanged' && event.value === 'first') throw Error('Rejected Selection'); if (blocked && event.kind === 'selectionChanged') await held })
  try {
    assert.match(userRaycastUnhiddenAlert(f.document)?.textContent ?? '', /Rejected Selection/)
    blocked = true; f.document.querySelector<HTMLElement>('[data-item-id="second"]')!.click(); await flush()
    f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="run"]')!.click(); await flush()
    assert.equal(f.events.some(event => event.kind === 'action'), false)
    blocked = false; release(); await flush(); await flush(); assert.equal(f.events.at(-1)?.kind, 'action')
  } finally { release(); f.close() }
})

for (const keep of [true, false]) test(`Grid retains only a still-owned queued action when a new primary appears (retained: ${keep})`, async () => {
  const action = (id: string) => ({ type: 'raycast-action', props: { title: id, actionEventId: id }, children: [] })
  const tree = (update: boolean) => ({
    ...frame([item('A', { id: 'a' }, true), {
      ...item('B', { id: 'b' }, true), children: update ? [action('decoy'), ...(keep ? [action('intended')] : [])] : [action('intended')],
    }], {}, true),
    props: { searchable: true, selectionEventId: 'selection-0' },
  })
  const hold = Promise.withResolvers<void>()
  const f = await setup(tree(false), async event => { if (event.kind === 'selectionChanged' && event.value === 'b') await hold.promise })
  try {
    f.document.querySelector<HTMLElement>('[data-item-id="b"]')!.click()
    await flush()
    const original = f.button('intended')
    original.click()
    await flush()
    assert.equal(f.events.some(event => event.kind === 'action'), false)
    f.emit(tree(true))
    assert.ok(f.button('decoy'))
    assert.equal(original.isConnected, false)
    hold.resolve()
    await flush()
    assert.deepEqual(f.events.filter(event => event.kind === 'action').map(event => [event.eventId, event.revision]), keep ? [['intended', 1]] : [])
    if (keep) {
      assert.equal(f.button('Actions').disabled, true)
      assert.equal(f.button('decoy').disabled, true)
      f.outcome()
      assert.equal(f.button('Actions').disabled, false)
    }
  } finally { hold.resolve(); f.close() }
})

test('the collection stylesheet preserves the selected fill in the built-in appearance', async () => {
  const { buildTailwindCss } = await import('../scripts/tailwind.mjs'), { fileURLToPath } = await import('node:url')
  const css = await buildTailwindCss(fileURLToPath(new URL('../', import.meta.url)), [{ base: fileURLToPath(new URL('../src', import.meta.url)), pattern: 'user-raycast-renderer.ts', negated: false }])
  assert.ok(css.includes('.p-2'), 'Row padding must not rely on a different component declaring that class')
  assert.match(css, /background-color:var\(--dsw-alias-bg-layer-3,color-mix\(in srgb,\s*CanvasText 16%,\s*Canvas\)\)/iu,
    'The selected fill must resolve when the built-in appearance omits the skin layer')
  assert.ok(css.includes('.text-accent-foreground'), 'Selection text retains its semantic color')
  assert.ok(css.includes('.grid{display:grid}') && css.includes('.text-center') && css.includes('.justify-center'), 'Grid tile layout must be discoverable from this renderer source alone')
})

test('feedback layout preserves a visible selected row without jumping a manually scrolled-away selection', async () => {
  const root = { ...frame([item('First', { id: 'first' })]), props: { searchable: true, selectionEventId: 'selection-0' } }, f = await setup(root)
  try {
    const row = f.document.querySelector<HTMLElement>('[aria-selected="true"]')!, viewport = f.input().parentElement!
    let scrolled = 0, visible = true
    viewport.getBoundingClientRect = () => ({ top: 100, bottom: 900 } as DOMRect)
    row.getBoundingClientRect = () => ({ top: visible ? 844 : 944, bottom: visible ? 900 : 1000 } as DOMRect)
    row.scrollIntoView = () => { scrolled++ }
    f.outcome(); assert.equal(scrolled, 1, 'An action status can shrink the viewport and must preserve a visible selection')
    visible = false; f.outcome(); assert.equal(scrolled, 1, 'A scrolled-away selection must not jump back merely because feedback changes')
  } finally { f.close() }
})

test('selected row scrolling follows changed and keyboard selection without stealing mounted Back scroll state', async () => {
  const rows = [item('First', { id: 'first' }), item('Second', { id: 'second' })], root = { ...frame(rows, { selectedItemId: 'second' }), props: { searchable: true, selectionEventId: 'selection-0' } }, f = await setup(root)
  const calls: Array<{ id: string | undefined; block: string }> = []
  try {
    f.dom.window.HTMLElement.prototype.scrollIntoView = function (options: ScrollIntoViewOptions) { calls.push({ id: this.dataset.itemId, block: String(options.block) }) }
    f.emit({ ...root, props: { ...root.props, selectionEventId: 'selection-1' } }); await flush()
    f.emit({ ...frame(rows, { selectedItemId: 'first' }), props: { ...root.props, selectionEventId: 'selection-2' } }); await flush()
    assert.equal(calls.at(-1)?.id, 'first'); assert.equal(calls.at(-1)?.block, 'nearest')
    f.input().focus(); f.input().dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); await flush(); assert.equal(calls.at(-1)?.id, 'second')
    f.emit({ ...frame([item('Child', { id: 'child' })]), props: { searchable: true, navigationKey: 1, navigationDepth: 1, navigationEventId: 'navigation-1', searchText: '', selectionEventId: 'selection-3' } }); await flush(); assert.equal(calls.at(-1)?.id, 'child')
    const before = calls.length; f.emit({ ...root, props: { ...root.props, selectionEventId: 'selection-4' } }); await flush()
    assert.equal(calls.length, before, 'Mounted Back retains its saved scroll rather than forcing a highlight jump')
  } finally { f.close() }
})

test('a successful collection retry clears only its acknowledged error, not the pending or later failure', async () => {
  let release!: () => void
  const held = new Promise<void>(resolve => { release = resolve })
  const root = { ...frame([item('First', { id: 'first' }), item('Second', { id: 'second' }), item('Third', { id: 'third' })]), props: { searchable: true, selectionEventId: 'selection-0' } }
  const f = await setup(root, async event => { if (event.kind !== 'selectionChanged') return; if (event.value === 'first') throw Error('Initial Selection Rejected'); if (event.value === 'second') await held; if (event.value === 'third') throw Error('Later Selection Rejected') })
  try {
    assert.match(userRaycastUnhiddenAlert(f.document)?.textContent ?? '', /Initial Selection Rejected/)
    f.document.querySelector<HTMLElement>('[data-item-id="second"]')!.click(); await flush()
    assert.match(userRaycastUnhiddenAlert(f.document)?.textContent ?? '', /Initial Selection Rejected/, 'A pending retry must not claim success')
    release(); await flush(); await flush(); assert.equal(userRaycastUnhiddenAlert(f.document), null, 'Only a completed current-screen retry clears the old error')
    f.document.querySelector<HTMLElement>('[data-item-id="third"]')!.click(); await flush(); assert.match(userRaycastUnhiddenAlert(f.document)?.textContent ?? '', /Later Selection Rejected/)
  } finally { release(); f.close() }
})

test('a foreign outcome and a retry that finishes on another screen leave collection feedback intact', async () => {
  let release!: () => void
  const held = new Promise<void>(resolve => { release = resolve })
  const root = { ...frame([item('First', { id: 'first' }), item('Second', { id: 'second' })]), props: { searchable: true, selectionEventId: 'selection-0' } }
  const f = await setup(root, async event => {
    if (event.kind !== 'selectionChanged') return
    if (event.value === 'first') throw Error('Initial Selection Rejected')
    if (event.value === 'second') await held
  })
  const feedback = () => userRaycastUnhiddenAlert(f.document)?.textContent ?? ''
  try {
    assert.match(feedback(), /Initial Selection Rejected/)
    f.document.querySelector<HTMLElement>('[data-item-id="second"]')!.click()
    await flush()
    const pending = f.events.at(-1)!
    assert.deepEqual([pending.kind, pending.value], ['selectionChanged', 'second'])
    f.receive({ type: 'outcome', extensionId: 'collections', sessionId: 'other-session', revision: pending.revision, eventId: pending.eventId, succeeded: true })
    assert.match(feedback(), /Initial Selection Rejected/)

    const nested = frame([item('Nested', { id: 'nested' })])
    f.emit({ ...nested, props: { ...nested.props, navigationKey: 1, navigationDepth: 1, navigationEventId: 'navigation-1' } })
    assert.deepEqual(f.names(), ['Nested'])
    assert.match(feedback(), /Initial Selection Rejected/)
    release()
    await flush()
    assert.match(feedback(), /Initial Selection Rejected/)
  } finally { release(); f.close() }
})

test('composition owns its draft until completion and malformed inert keyword strings cannot break browsing', async () => {
  const f = await setup(frame([item('Windows', { keywords: '{broken' }), item('Linux', { keywords: '[1,"Unix"]' })]))
  try {
    const search = f.input(); search.focus(); search.value = 'Unix'
    search.dispatchEvent(new f.dom.window.InputEvent('input', { bubbles: true, isComposing: true }))
    assert.deepEqual(f.names(), ['Windows', 'Linux']); assert.equal(f.events.length, 0)
    search.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { bubbles: true }))
    assert.deepEqual(f.names(), ['Linux']); assert.equal(f.events.at(-1)?.value, 'Unix'); assert.equal(f.document.activeElement, search)
  } finally { f.close() }
})

for (const grid of [false, true]) test(`${grid ? 'Grid' : 'List'} keeps the focused secondary action when its image finishes loading`, async () => {
  const { fileIconPNG } = await import('./fixtures/user-raycast-file-icon.ts')
  const tree = (state: 'loading' | 'unavailable') => frame([{
    ...item('Example', { id: 'sample' }, grid),
    children: [
      { type: 'raycast-action', props: { title: 'Preview', actionEventId: 'preview' }, children: [] },
      { type: 'raycast-action', props: { title: 'Inspect', actionEventId: 'inspect', iconStateLight: state,
        iconStateDark: state, iconFallbackLight: fileIconPNG, iconFallbackDark: fileIconPNG }, children: [] },
    ],
  }], {}, grid)
  const f = await setup(tree('loading'))
  try {
    f.document.querySelector<HTMLButtonElement>('button[aria-label="Actions"]')!.click()
    const control = () => f.document.querySelector<HTMLButtonElement>('[data-slot="action-panel"] [data-user-raycast-action="inspect"]')!
    control().focus()
    assert.equal(f.document.activeElement, control())
    f.emit(tree('unavailable')); await flush()
    assert.equal(control().querySelector('img')?.getAttribute('src'), fileIconPNG)
    assert.equal(f.document.activeElement, control(), 'the second action must keep focus when its fallback appears')
    control().click(); await flush()
    assert.deepEqual(f.events.filter(event => event.kind === 'action').map(event => [event.eventId, event.revision]), [['inspect', 1]])
  } finally { f.close() }
})

test('collection updates cannot transfer keyboard focus to a different row action or command session', async () => {
  const row = (id: string, action: string): Node => ({
    ...item(id, { id }),
    children: [{ type: 'raycast-action', props: { title: 'Inspect', actionEventId: action }, children: [] }],
  })
  const first = row('A', 'one'), second = row('B', 'two')
  const tree = frame([first, second], { selectedItemId: 'A' })
  const f = await setup(tree)
  try {
    const action = (id: string) => f.document.querySelector<HTMLButtonElement>(`[data-user-raycast-action="${id}"]`)!
    const selected = () => f.document.querySelector('[data-item-id][aria-selected="true"]')
    action('one').focus()
    f.emit(frame([second, first], { selectedItemId: 'A' })); await flush()
    assert.equal(f.document.activeElement, action('one'), 'focus follows the selected item when rows move')
    f.emit(frame([first, second], { selectedItemId: 'B' })); await flush()
    assert.equal(f.document.activeElement, selected(), 'a new selection takes precedence over the old action')
    action('two').focus()
    f.emit(frame([row('A', 'two'), row('B', 'new')], { selectedItemId: 'B' })); await flush()
    assert.equal(f.document.activeElement, selected(), 'neither a reused handle nor a matching label owns the old focus')
    action('new').focus()
    f.receive({ type: 'ready', extensionId: 'collections', sessionId: 'reopened', revision: 0,
      root: frame([row('B', 'new')], { selectedItemId: 'B' }) })
    await flush()
    assert.notEqual(f.document.activeElement, action('new'), 'reopening a command retires the old focus owner')
    assert.equal(f.events.filter(event => event.kind === 'action').length, 0)
  } finally { f.close() }
})

type Appearance = 'light' | 'dark'

async function appearanceIcon(missing: Appearance) {
  const { fileIconPNG } = await import('./fixtures/user-raycast-file-icon.ts')
  const { UserRaycastIcon } = await import('../src/user-raycast-image-constants.ts')
  const { userRaycastImageResourceTarget } = await import('../src/user-raycast-image-resource-target.ts')
  const { createUserRaycastMarkdownImageResources } = await import('../src/user-raycast-markdown-image-resources.ts')
  const { projectUserRaycastGridImage } = await import('../src/user-raycast-grid-content.ts')
  const { projectUserRaycastItemIcon, userRaycastItemIconContent } = await import('../src/user-raycast-item-icon.ts')
  const source = { light: { fileIcon: '/fixture/Amber.app' }, dark: { fileIcon: '/fixture/Slate.app' } }
  const fallback = { light: UserRaycastIcon.Checkmark, dark: UserRaycastIcon.Star }
  const mask = missing === 'dark' ? 'circle' : 'roundedRectangle'
  const spec = { source, fallback, mask, tintColor: { light: '#1a5889', dark: '#d38a52', adjustContrast: false } }
  const fields = projectUserRaycastItemIcon(spec)
  assert.deepEqual(userRaycastItemIconContent(fields), projectUserRaycastGridImage(spec))
  const calls: string[] = []
  const resources = createUserRaycastMarkdownImageResources('/fixture', () => {}, {
    fetch: async () => { throw Error('Unexpected network request') },
    fileIcon: async path => { calls.push(path); return path === source[missing].fileIcon ? undefined : fileIconPNG },
  })
  try {
    const plans = [source.light, source.dark, fallback.light, fallback.dark].map(value => userRaycastImageResourceTarget(value, '/fixture'))
    const results = await resources.resolve(plans.map(p => p.target), new AbortController().signal)
    assert.deepEqual(calls.sort(), [source.light.fileIcon, source.dark.fileIcon])
    // Supply the resolved packet at the renderer boundary without running a child or a native reader.
    const icon: Record<string, unknown> = { iconMask: fields.iconMask, iconTintLight: fields.iconTintLight,
      iconTintDark: fields.iconTintDark, iconTintAdjustContrast: fields.iconTintAdjustContrast }
    for (const [i, suffix] of ['Light', 'Dark', 'FallbackLight', 'FallbackDark'].entries()) {
      const result = results[i]!
      if (result.status === 'ready') icon['icon' + suffix] = result.source
      else icon['iconState' + suffix] = result.status
    }
    icon.iconFallbackRenderingLight = plans[2]!.rendering
    icon.iconFallbackRenderingDark = plans[3]!.rendering
    assert.equal(icon.iconFallbackRenderingLight, 'template')
    assert.equal(icon.iconFallbackRenderingDark, 'template')
    assert.notEqual(icon.iconFallbackLight, icon.iconFallbackDark)
    assert.ok(!JSON.stringify(icon).includes('/fixture/'))
    return { icon, fileIconPNG, mask }
  } finally { resources.close() }
}

for (const grid of [false, true]) for (const empty of [false, true]) for (const missing of ['dark', 'light'] as const) {
  test(`${grid ? 'Grid' : 'List'} ${empty ? 'empty view' : 'row'} recovers shared icons when the ${missing} file lookup fails`, async () => {
    const { userRaycastItemIconContent } = await import('../src/user-raycast-item-icon.ts')
    const { launcherOriginalThemeTokens } = await import('../src/launcher-theme.ts')
    const { icon, fileIconPNG, mask } = await appearanceIcon(missing)
    const healthy = missing === 'dark' ? 'light' : 'dark'
    const fallback = (mode: Appearance) => mode === 'dark' ? icon.iconFallbackDark : icon.iconFallbackLight
    const tree = (props: Record<string, unknown>) => {
      const filter: Node = { type: 'raycast-dropdown', props: { fieldKind: 'dropdown', fieldEventId: 'filter', value: 'image',
        tooltip: 'Filter by Type', focusRequest: 0, seedSelection: false, filtering: true },
        children: [{ type: 'raycast-dropdown-item', props: { value: 'image', title: 'Images', ...props }, children: [] }] }
      const action: Node = { type: 'raycast-action', props: { title: 'Inspect', actionEventId: 'inspect', ...props }, children: [] }
      const accessory: Node = { type: grid ? 'raycast-grid-accessory' : 'raycast-list-accessory', props: { kind: 'icon', tooltip: 'Sample', ...props }, children: [] }
      const entry: Node = empty
        ? { type: 'raycast-empty', props: { title: 'No Images', ...props }, children: [action] }
        : { ...item('Sample', { id: 'example', ...(grid ? userRaycastItemIconContent(props) : props) }, grid), children: [accessory, action] }
      return frame([filter, entry], {}, grid)
    }
    const f = await setup(tree({ iconStateLight: 'loading', iconStateDark: 'loading' }))
    try {
      const { document, dom } = f
      const theme = async (mode: Appearance) => {
        const style = document.documentElement.style
        style.colorScheme = mode
        for (const [key, value] of Object.entries(launcherOriginalThemeTokens(mode))) style.setProperty(key, value)
        await flush()
      }
      const images = () => [...document.querySelectorAll<HTMLElement>('[data-grid-image-light]')]
      const trigger = () => document.querySelector<HTMLButtonElement>('button[aria-haspopup="listbox"]')!
      const alert = () => userRaycastUnhiddenAlert(document)?.textContent ?? ''
      const inspect = (mode: Appearance, expected: unknown) => {
        const search = document.activeElement as HTMLInputElement
        assert.equal(search.getAttribute('aria-label'), 'Search Filter by Type')
        assert.equal(search.value, 'Ima')
        assert.equal(trigger().getAttribute('aria-expanded'), 'true')
        const slots = images().map(image => image.closest<HTMLElement>('[data-slot]')?.dataset.slot)
        const content = empty ? ['empty-view-icon'] : grid ? ['grid-content', 'grid-accessory'] : ['item-icon', 'accessory-icon']
        assert.deepEqual(slots.sort(), [...content, 'action-icon', 'dropdown-icon', 'dropdown-icon'].sort())
        for (const frame of images()) {
          const image = frame.querySelector('img')!, paint = frame.querySelector<HTMLElement>('[data-grid-image-tint]')!
          assert.equal(image.src, expected)
          assert.equal(frame.style.borderRadius, mask === 'circle' ? '50%' : '12%')
          assert.equal(image.style.borderRadius, frame.style.borderRadius)
          assert.equal(paint.style.backgroundColor, mode === 'light' ? 'rgb(26, 88, 137)' : 'rgb(211, 138, 82)')
          assert.equal(paint.style.maskImage, `url("${image.src}")`)
          assert.equal(paint.style.maskMode, 'alpha')
        }
      }
      await theme(missing)
      trigger().click(); await flush()
      const search = document.activeElement as HTMLInputElement
      search.value = 'Ima'; search.dispatchEvent(new dom.window.Event('input', { bubbles: true })); await flush()
      assert.equal(images().length, empty ? 4 : 5)
      assert.ok(images().every(image => image.dataset.gridImageState === 'loading'))
      const eventCount = f.events.length
      f.emit(tree(icon)); await flush()
      inspect(missing, fallback(missing))
      const stale = images().map(image => image.querySelector('img')!)
      await theme(healthy)
      for (const image of stale) { assert.equal(image.isConnected, false); image.dispatchEvent(new dom.window.Event('error')) }
      inspect(healthy, fileIconPNG)
      assert.equal(alert(), '')
      for (const frame of images()) frame.querySelector('img')!.dispatchEvent(new dom.window.Event('error'))
      inspect(healthy, fallback(healthy))
      for (const frame of images()) frame.querySelector('img')!.dispatchEvent(new dom.window.Event('error'))
      assert.ok(images().every(image => image.dataset.gridImageState === 'unavailable'))
      assert.ok(alert())
      await theme(missing)
      inspect(missing, fallback(missing))
      const recovering = images().reverse()
      for (const [index, image] of recovering.entries()) {
        image.querySelector('img')!.dispatchEvent(new dom.window.Event('load'))
        assert.equal(Boolean(alert()), index < recovering.length - 1, 'feedback stays until all affected placements recover')
      }
      await theme(healthy)
      inspect(healthy, fileIconPNG)
      assert.equal(f.events.length, eventCount)
    } finally { f.close() }
  })
}

for (const grid of [false, true]) test(`${grid ? 'Grid' : 'List'} keeps collection action focus scoped to its toolbar on an image patch`, async () => {
  const { fileIconPNG } = await import('./fixtures/user-raycast-file-icon.ts')
  const tree = (id: string, ready: boolean, moved = false) => {
    const inspect: Node = { type: 'raycast-action', props: { title: 'Inspect', actionEventId: id,
      ...(ready ? { iconLight: fileIconPNG, iconDark: fileIconPNG } : { iconStateLight: 'loading', iconStateDark: 'loading' }) }, children: [] }
    const first: Node = { type: 'raycast-action', props: { title: 'Reload', actionEventId: 'reload' }, children: [] }
    const menu: Node = { type: 'raycast-action-panel', props: {}, children: moved ? [first] : [first, inspect] }
    const row = { ...item('Example', { id: 'sample' }, grid), children: moved ? [inspect] : [] }
    return frame(grid || moved ? [row, menu] : [menu], {}, grid)
  }
  const f = await setup(tree('inspect', false))
  try {
    const control = () => f.document.querySelector<HTMLButtonElement>('[aria-label="Extension Actions"] [data-user-raycast-action="inspect"]')!
    const old = control()
    old.focus()
    f.emit(tree('inspect', true)); await flush()
    assert.equal(control().querySelector('img')?.getAttribute('src'), fileIconPNG)
    assert.equal(f.document.activeElement, control(), 'a late image must preserve the focused collection action')
    old.click(); await flush()
    assert.equal(f.events.length, 0)
    f.emit(tree('inspect', true, true)); await flush()
    const rowAction = f.document.querySelector('[data-slot="item-primary"][data-user-raycast-action="inspect"]')
    assert.ok(rowAction)
    assert.notEqual(f.document.activeElement, rowAction, 'the same handle in a row is a different focus owner')
    f.emit(tree('inspect', true)); await flush()
    control().focus()
    f.emit(tree('replace', true)); await flush()
    assert.notEqual(f.document.activeElement, f.button('Inspect'), 'a matching label cannot claim focus')
    f.emit(tree('inspect', false)); await flush()
    control().focus()
    f.emit(tree('inspect', true)); await flush()
    assert.equal(f.document.activeElement, control())
    control().click(); await flush()
    assert.deepEqual(f.events.filter(event => event.kind === 'action').map(event => [event.eventId, event.revision]), [['inspect', 6]])
  } finally { f.close() }
})

for (const grid of [false, true]) {
  test(`${grid ? 'Grid' : 'List'} keeps the unfinished search composition on a same-screen results patch`, async () => {
    const tree = (label: string) => frame([
      item('日本 ' + label, { id: 'jp' }, grid), item('Other ' + label, { id: 'other' }, grid),
    ], { searchBarPlaceholder: label }, grid)
    const f = await setup(tree('First'))
    try {
      const input = f.input()
      input.focus()
      input.dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
      input.value = 'にほ'
      input.dispatchEvent(new f.dom.window.InputEvent('input', { bubbles: true, isComposing: true }))
      input.setSelectionRange(1, 2)
      f.emit(tree('Second')); f.emit(tree('Third'))
      assert.equal(f.input(), input, 'replacing the focused input cancels the active composition')
      assert.equal(f.document.activeElement, input)
      assert.equal(input.placeholder, 'Third')
      assert.equal(input.value, 'にほ')
      assert.deepEqual([input.selectionStart, input.selectionEnd], [1, 2])
      assert.deepEqual(f.names(), ['日本 Third', 'Other Third'])
      assert.equal(f.events.length, 0)
      input.value = '日本'
      input.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { bubbles: true, data: '日本' }))
      await flush()
      assert.deepEqual(f.names(), ['日本 Third'], 'the active query must filter the latest results')
      assert.deepEqual(f.events.map(e => [e.kind, e.value, e.revision]), [['searchChanged', '日本', 2]])
      f.search('Other'); await flush()
      assert.deepEqual(f.names(), ['Other Third'])
      assert.equal(f.events.length, 2, 'old input listeners must be retired')
    } finally { f.close() }
  })
}

test('Search Extension keeps unmarked input private until composition ends', async () => {
  const f = await setup(frame([item('日本'), item('Another')]))
  try {
    const input = f.input()
    input.focus()
    input.dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
    f.search('にほ')
    assert.equal(f.events.length, 0, 'the extension cannot observe a partial draft')
    assert.deepEqual(f.names(), ['日本', 'Another'])
    input.value = '日本'
    input.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { bubbles: true, data: '日本' }))
    await flush()
    assert.deepEqual(f.events.map(e => e.value), ['日本'])
  } finally { f.close() }
})

test('Search Extension commits a composition once when a final input event follows', async () => {
  const f = await setup(frame([item('日本'), item('Other')]))
  try {
    const input = f.input()
    input.focus()
    input.dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
    input.value = '日本'
    input.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { bubbles: true, data: '日本' }))
    f.search('日本')
    await flush()
    assert.deepEqual(f.events.map(e => e.value), ['日本'])
    f.search('Other')
    await flush()
    assert.deepEqual(f.events.map(e => e.value), ['日本', 'Other'])
  } finally { f.close() }
})

test('an explicit search reset, new screen or new session retires an unfinished composition', async () => {
  for (const transition of ['clear', 'push', 'reopen']) {
    const tree = frame([item('First')])
    const f = await setup(tree)
    try {
      const stale = f.input()
      stale.focus()
      stale.dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
      stale.value = '旧'
      if (transition === 'reopen') f.receive({ type: 'ready', extensionId: 'collections', sessionId: 'other', revision: 0, root: tree })
      else f.emit({ ...tree, props: { ...tree.props, searchText: '', ...(transition === 'clear' ? { searchRequest: 1 } : { navigationKey: 1, navigationDepth: 1 }) } })
      assert.equal(stale.isConnected, false)
      stale.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { bubbles: true, data: '旧' }))
      assert.equal(f.input().value, '')
      f.search('First')
      await flush()
      assert.deepEqual(f.events.map(e => e.value), ['First'])
    } finally { f.close() }
  }
})

test('Search Extension keeps a composing input event across a patch and clears the committed query once', async () => {
  const root = frame([item('日本'), item('Other')])
  const f = await setup(root)
  try {
    const input = f.input()
    input.focus()
    input.value = 'に'
    input.dispatchEvent(new f.dom.window.InputEvent('input', { bubbles: true, isComposing: true }))
    f.emit(root)
    assert.equal(f.input(), input)
    const escape = () => {
      const event = new f.dom.window.KeyboardEvent('keydown', { key: 'Escape', cancelable: true, bubbles: true })
      input.dispatchEvent(event)
      return event.defaultPrevented
    }
    assert.equal(escape(), false)
    input.value = '日本'
    input.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { bubbles: true }))
    await flush()
    assert.equal(escape(), true)
    await flush()
    assert.equal(input.value, '')
    assert.deepEqual(f.events.map(e => e.value), ['日本', ''])
  } finally { f.close() }
})
