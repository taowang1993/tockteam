import assert from 'node:assert/strict'
import { test } from 'node:test'
import { action, actionPanelFixture, detail, flush, section } from './fixtures/user-raycast-action-panel.ts'

const visiblePanel = (document: Document): HTMLElement | null => {
  const panel = document.querySelector<HTMLElement>('[data-slot="action-panel"]')
  return panel && !panel.hidden ? panel : null
}

test('No Results Escape first clears the search and then closes only the action panel', async t => {
  const f = await actionPanelFixture(t, detail(action('copy', 'Copy Address')))
  f.open(); assert.ok(f.query())
  f.search('not-a-match')
  assert.equal(f.rows().length, 0)
  assert.equal(f.document.querySelector('[data-slot="action-panel"] [role="status"]')?.textContent, 'No Results')

  f.key('Escape')
  assert.equal(f.query().value, '')
  assert.ok(visiblePanel(f.document), 'first Escape clears the query while keeping the panel open')
  f.key('Escape')
  assert.equal(visiblePanel(f.document), null, 'second Escape closes the panel')
  assert.equal(f.key('Escape', { repeat: true }).defaultPrevented, false, 'repeated Escape remains native after dismissal')
  assert.equal(f.closed(), 0, 'closing the action panel does not close the extension view')
  assert.ok(f.document.querySelector('[aria-label="Extension Detail"]'), 'the current extension detail remains visible')
})

test('action panel keyboard handling leaves native editing, IME composition, and repeated shortcuts alone', async t => {
  const f = await actionPanelFixture(t, detail(action('copy', 'Copy Address')))
  const repeatedOpen = f.key('k', { metaKey: true, repeat: true }, f.view.element)
  assert.equal(repeatedOpen.defaultPrevented, false)
  assert.equal(visiblePanel(f.document), null)
  const composingOpen = f.key('k', { metaKey: true, isComposing: true }, f.view.element)
  assert.equal(composingOpen.defaultPrevented, false)
  assert.equal(visiblePanel(f.document), null)

  f.open()
  const input = f.query()
  assert.equal(input.maxLength, 256)
  f.search('x'.repeat(257))
  assert.equal(input.value.length, 256, 'search text is capped at the documented maximum')
  const edit = f.key('a', {}, input)
  assert.equal(edit.defaultPrevented, false, 'ordinary text editing remains native')
  const composingInput = f.key('Escape', { isComposing: true }, input)
  assert.equal(composingInput.defaultPrevented, false)
  assert.ok(visiblePanel(f.document), 'IME Escape does not dismiss the panel')
})

test('an action update preserves marked search text and uses the current action when composition commits', async t => {
  const f = await actionPanelFixture(t, detail(action('old', 'Open Current'), action('save', 'Save Entry')))
  f.open()
  f.search('Open')
  const search = f.query()
  search.dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
  f.search('にほん', true)
  search.setSelectionRange(1, 2)
  f.emit(detail(action('home', 'Open Home'), action('next', '日本語を開く')))

  assert.equal(f.query(), search)
  assert.equal(f.document.activeElement, search)
  assert.equal(search.value, 'にほん')
  assert.equal(search.selectionStart, 1)
  assert.equal(search.selectionEnd, 2)
  assert.deepEqual(f.rows().map(row => row.getAttribute('aria-label')), ['Open Home'])
  f.key('Enter', { isComposing: true })
  await flush()
  assert.deepEqual(f.events, [])

  f.search('日本', true)
  search.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { bubbles: true, data: '日本' }))
  assert.deepEqual(f.rows().map(row => row.getAttribute('aria-label')), ['日本語を開く'])
  f.key('Enter')
  await flush()
  assert.deepEqual(f.events, [{ sessionId: 'action-panel-session', revision: 2, eventId: 'next', kind: 'action' }])
})

test('detached action results cannot run after a view revision, selected row change, or screen change', async t => {
  const f = await actionPanelFixture(t, detail(action('old', 'Old Result')))
  f.open()
  const oldRevision = f.rows()[0]!
  f.emit(detail(action('new', 'New Result')))
  oldRevision.click(); await flush()
  assert.equal(f.events.length, 0, 'a retired revision cannot invoke its action')
  assert.equal(f.rows()[0]?.getAttribute('aria-label'), 'New Result')
  f.rows()[0]!.click(); await flush()
  assert.equal(f.events.at(-1)?.eventId, 'new')

  const item = (id: string) => ({
    type: 'raycast-list-item' as const, props: { id, title: id }, children: [action(`select-${id}`, `Select ${id}`)],
  })
  const list = { type: 'raycast-list' as const, props: { isShowingDetail: false }, children: [item('first'), item('second')] }
  f.emit(list)
  const firstAction = f.document.querySelector<HTMLButtonElement>('[data-slot="item-primary"][data-user-raycast-action="select-first"]')
  assert.ok(firstAction)
  f.document.querySelector<HTMLElement>('[data-item-id="second"]')!.click(); await flush()
  firstAction.click(); await flush()
  assert.equal(f.events.at(-1)?.eventId, 'new', 'a deselected row action cannot run')

  const screenAction = f.document.querySelector<HTMLButtonElement>('[data-slot="item-primary"][data-user-raycast-action="select-second"]')!
  f.emit(detail(action('next-screen', 'Next Screen')), { navigationKey: 1 })
  screenAction.click(); await flush()
  assert.equal(f.events.at(-1)?.eventId, 'new', 'an action from the previous screen cannot run')
  f.open()
  const oldOwner = f.rows()[0]!
  f.ready(detail(action('new-owner', 'New Owner')), {}, 'replacement-session')
  oldOwner.click(); await flush()
  assert.equal(f.events.at(-1)?.eventId, 'new', 'a result owned by the retired session cannot run')
  assert.equal(f.closed(), 0)
})

test('a held action cannot be duplicated or reopen the panel, and panel focus stays owned', async t => {
  let release!: () => void
  const held = new Promise<void>(resolve => { release = resolve })
  const f = await actionPanelFixture(t, detail(action('save', 'Save Result')), async () => held)
  f.open()
  const input = f.query()
  f.search('save')
  assert.equal(f.document.activeElement, input)
  const result = f.rows()[0]!
  result.click(); await flush()
  assert.equal(result.disabled, true)
  assert.equal(f.events.length, 1)
  const oldPanel = f.document.querySelector<HTMLElement>('[data-slot="action-panel"]')!
  assert.equal(visiblePanel(f.document), null, 'admitting an action closes the panel while it is pending')
  f.open()
  assert.equal(f.document.querySelector('[data-slot="action-panel"]'), oldPanel, 'pending work does not create another panel')
  assert.equal(visiblePanel(f.document), null, 'pending work cannot reopen the panel')
  assert.equal(f.events.length, 1, 'the held action is not duplicated')
  assert.equal(f.query().value, 'save')
  assert.notEqual(f.document.activeElement, input, 'focus moves to a safe control while the panel is closed')
  release(); await flush()
})

test('search preserves section boundaries while flattening nested groups and retaining loose actions', async t => {
  const content = detail(
    action('loose-before', 'Loose Before'),
    section('Files', action('open-file', 'Open File'), section('Nested', action('nested-file', 'Nested File')), section('', action('untitled-file', 'Untitled File'))),
    section('Empty Group'),
    action('loose-after', 'Loose After'),
  )
  const f = await actionPanelFixture(t, content)
  f.open()
  const panelElement = f.document.querySelector<HTMLElement>('[data-slot="action-panel"]')!
  assert.deepEqual([...panelElement.querySelectorAll('h3')].map(header => header.textContent), ['Files', 'Nested'])
  assert.deepEqual(f.rows().map(row => row.getAttribute('aria-label')), ['Loose Before', 'Open File', 'Nested File', 'Untitled File', 'Loose After'])
  f.search('nested')
  assert.deepEqual([...panelElement.querySelectorAll('h3')].map(header => header.textContent), ['Nested'])
  assert.deepEqual(f.rows().map(row => row.getAttribute('aria-label')), ['Nested File'])
  assert.equal(f.document.querySelector('[data-slot="action-panel"]')?.querySelectorAll('button[data-user-raycast-action]').length, 1)
})
