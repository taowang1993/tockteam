import assert from 'node:assert/strict'
import { userRaycastUnhiddenAlert } from './fixtures/user-raycast-unhidden-alert.ts'
import { test } from 'node:test'
import { launcherOriginalThemeTokens } from '../src/launcher-theme.ts'
import { action, actionPanelFixture, detail, flush, panel, section } from './fixtures/user-raycast-action-panel.ts'

test('Cmd+K opens current actions with fuzzy title search, sections and all actions beyond the old footer limit', async t => {
  const f = await actionPanelFixture(t, detail(action('first', 'Copy Address'), section('Files', ...Array.from({ length: 20 }, (_, index) => action('file-'+index, 'Open Document '+index)))))
  assert.equal(f.open().defaultPrevented, true)
  assert.ok(f.query(), 'The action panel has its own editable search field')
  assert.equal(f.document.activeElement, f.query())
  assert.equal(f.rows().length, 21)
  assert.ok(f.query().compareDocumentPosition(f.rows()[0]!) & f.dom.window.Node.DOCUMENT_POSITION_FOLLOWING,
    'The extension filter must appear above the first action')
  assert.equal(f.document.querySelector('[data-slot="action-panel"] h3')?.textContent, 'Files')
  f.search('od19')
  assert.equal(f.rows().length, 1)
  assert.equal(f.rows()[0]?.getAttribute('aria-label'), 'Open Document 19')
  f.key('Enter'); await flush()
  assert.deepEqual(f.events, [{ sessionId: 'action-panel-session', revision: 1, eventId: 'file-19', kind: 'action' }])
})

test('Cmd+K belongs to the action panel and Return keeps the first Detail action as the primary action', async t => {
  const f = await actionPanelFixture(t, detail(action('primary', 'Primary Action', { shortcut: JSON.stringify({ modifiers: ['cmd'], key: 'k' }) }), action('second', 'Second Action')))
  f.open(); await flush(); assert.equal(f.events.length, 0)
  assert.equal(f.rows().length, 2)
  f.key('Escape'); assert.equal(f.closed(), 0)
  f.key('Enter', {}, f.view.element); await flush()
  assert.equal(f.events.at(-1)?.eventId, 'primary')
})

for (const grid of [false, true]) test(`${grid ? 'Grid' : 'List'} shows only the selected item’s primary action in the footer and routes secondary shortcuts`, async t => {
  const item = (id: string) => ({
    type: grid ? 'raycast-grid-item' : 'raycast-list-item', props: { id, title: id }, children: [panel(
      action(id + '-open', 'Open Project'), action(id + '-date', 'Set Due Date'),
      action(id + '-copy', 'Copy Project Link', { shortcut: JSON.stringify({ modifiers: ['cmd', 'shift'], key: 'c' }) }),
      action(id + '-archive', 'Archive Project', { style: 'destructive' }),
    )],
  })
  const f = await actionPanelFixture(t, { type: grid ? 'raycast-grid' : 'raycast-list', props: {}, children: [item('Atlas'), item('Mercury')] })
  const primary = () => f.document.querySelector<HTMLButtonElement>('[data-slot="item-primary"]')!
  assert.equal(f.document.querySelectorAll('[data-item-id] button').length, 0)
  assert.equal(primary().dataset.userRaycastAction, 'Atlas-open')
  assert.equal(primary().getAttribute('aria-label'), 'Open Project')
  assert.match(primary().textContent!, /↵/)
  const retired = primary()
  f.document.querySelector<HTMLElement>('[data-item-id="Mercury"]')!.click()
  assert.equal(primary().dataset.userRaycastAction, 'Mercury-open')
  retired.click()
  assert.equal(f.key('c', { metaKey: true, shiftKey: true }, f.view.element).defaultPrevented, true)
  await flush()
  assert.deepEqual(f.events.map(event => event.eventId), ['Mercury-copy'])
  assert.equal(f.document.querySelector('[data-slot="action-panel"]')?.hasAttribute('hidden'), true)
  primary().click(); await flush()
  assert.equal(f.events.at(-1)?.eventId, 'Mercury-open')
  const selected = f.document.querySelector<HTMLElement>('[data-item-id="Mercury"]')!
  selected.focus()
  f.open()
  assert.deepEqual(f.rows().map(row => row.dataset.userRaycastAction), ['Mercury-open', 'Mercury-date', 'Mercury-copy', 'Mercury-archive'])
  assert.equal(f.rows()[3]!.getAttribute('aria-description'), 'Destructive Action')
  const enter = f.rows()[0]!.querySelector('kbd')
  assert.equal(enter?.textContent, '↵')
  assert.equal(enter?.getAttribute('aria-hidden'), 'true')
  assert.equal(f.rows()[1]!.querySelector('kbd'), null)
  assert.equal(f.rows()[2]!.querySelector('kbd')?.className, primary().querySelector('kbd')!.className)
  f.search('date')
  assert.equal(f.rows().length, 1)
  f.key('Escape'); f.key('Escape')
  assert.equal(f.document.activeElement, selected)
  assert.equal(selected.getAttribute('aria-selected'), 'true')
  f.key('Enter'); await flush()
  assert.deepEqual(f.events.map(event => event.eventId), ['Mercury-copy', 'Mercury-open', 'Mercury-open'])
})

test('the panel reaches later selected-row and global actions but excludes hidden or unselected Detail actions', async t => {
  const item = (id: string) => ({ type: 'raycast-list-item', props: { id, title: id }, children: [panel(...Array.from({ length: 8 }, (_, index) => action(id+'-'+index, 'Row '+id+' '+index))), detail(action('detail-'+id, 'Detail '+id))] })
  const list = { type: 'raycast-list', props: { selectedItemId: 'first', isShowingDetail: false }, children: [item('first'), item('second'), panel(action('global', 'Global Action'))] }
  const f = await actionPanelFixture(t, list)
  f.open()
  assert.deepEqual(f.rows().map(row => row.dataset.userRaycastAction), [...Array.from({ length: 8 }, (_, index) => 'first-'+index), 'global'])
  f.search('Row first 7'); f.key('Enter'); await flush()
  assert.equal(f.events.at(-1)?.eventId, 'first-7')
  f.emit({ ...list, props: { ...list.props, isShowingDetail: true } }); f.open()
  assert.ok(f.rows().some(row => row.dataset.userRaycastAction === 'detail-first'))
  assert.equal(f.rows().some(row => row.dataset.userRaycastAction?.includes('second')), false)
})

test('Enter from collection search uses the same primary action as the panel when the row has no actions', async t => {
  const examples = [
    { name: 'List skips hidden row Detail', type: 'raycast-list', item: 'raycast-list-item', showDetail: false, first: 'Global Primary' },
    { name: 'Grid falls back to the collection action', type: 'raycast-grid', item: 'raycast-grid-item', showDetail: false, first: 'Global Primary' },
    { name: 'List uses visible row Detail before the collection action', type: 'raycast-list', item: 'raycast-list-item', showDetail: true, first: 'Detail Primary' },
  ]
  for (const example of examples) {
    await t.test(example.name, async subtest => {
      const collection = {
        type: example.type, props: { selectedItemId: 'current', isShowingDetail: example.showDetail },
        children: [
          { type: example.item, props: { id: 'current', title: 'Current Item' },
            children: example.type === 'raycast-list' ? [detail(action('Detail Primary'))] : [] },
          panel(action('Global Primary')),
        ],
      }
      const f = await actionPanelFixture(subtest, collection)
      f.emit(collection, { searchable: true })
      const search = f.document.querySelector<HTMLInputElement>('[aria-label="Search Extension"]')!
      search.focus()
      f.key('k', { metaKey: true })
      assert.equal(f.rows()[0]?.getAttribute('aria-label'), example.first)
      f.key('Escape')
      assert.equal(f.document.activeElement, search)
      f.key('Enter')
      await flush()
      assert.deepEqual(f.events.map(event => event.eventId), [example.first])
    })
  }
})

test('choosing a panel action keeps focus in a pushed Detail when disabling the active control would blur it', async t => {
  const list = { type: 'raycast-list', props: {}, children: [
    { type: 'raycast-list-item', props: { id: 'current', title: 'Current Item' }, children: [panel(action('open-detail', 'Open Detail'))] },
  ] }
  for (const useOption of [false, true]) {
    await t.test(useOption ? 'focused option click' : 'Enter in Search Actions', async subtest => {
      const f = await actionPanelFixture(subtest, list, async event => {
        if (event.eventId === 'open-detail') f.emit(detail(action('detail-primary')), { navigationKey: 1, navigationDepth: 1, navigationEventId: 'back' })
        f.outcome(String(event.eventId))
      })
      f.emit(list, { searchable: true })
      const search = f.document.querySelector<HTMLInputElement>('[aria-label="Search Extension"]')!
      search.focus()
      f.key('k', { metaKey: true })
      const control = useOption ? f.rows()[0]! : f.query()
      control.focus()
      const disabled = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(control), 'disabled')!
      Object.defineProperty(control, 'disabled', {
        get: () => disabled.get!.call(control),
        set: (value: boolean) => {
          // Model a browser that removes focus when the active control becomes disabled.
          if (value && f.document.activeElement === control) control.blur()
          disabled.set!.call(control, value)
        },
      })
      if (useOption) control.click()
      else f.key('Enter')
      await flush()
      assert.ok(f.document.querySelector('[aria-label="Extension Detail"]'))
      assert.equal(f.document.activeElement, f.view.element)
      f.key('Enter')
      await flush()
      assert.deepEqual(f.events.map(event => event.eventId), ['open-detail', 'detail-primary'])
    })
  }
})

test('a form offers Actions only when it adds a choice beyond the primary button', async t => {
  const save = action('save', 'Save Entry', { submitForm: true, shortcut: JSON.stringify({ modifiers: ['cmd'], key: 'k' }) })
  const form = (multiple: boolean) => ({
    type: 'raycast-form', props: { formId: 'editor' }, children: [
      { type: 'raycast-text-field', props: { id: 'name', title: 'Name', fieldKind: 'text', value: '', fieldEventId: 'name' }, children: [] },
      panel(section('Entry', save, ...(multiple ? [action('reset', 'Reset Entry')] : []))),
    ],
  })
  const f = await actionPanelFixture(t, form(false))
  const menu = f.document.querySelector<HTMLButtonElement>('button[aria-label="Actions"]')!
  const name = f.document.querySelector<HTMLInputElement>('input[aria-label="Name"]')!
  assert.ok(menu.closest('[hidden]'), 'A submit-only form displayed a redundant Actions button')
  name.focus()
  assert.equal(f.key('k', { metaKey: true }, name).defaultPrevented, true)
  assert.equal(menu.getAttribute('aria-expanded'), 'false')
  assert.equal(f.document.activeElement, name)
  await flush()
  assert.equal(f.events.some(event => event.kind === 'action'), false, 'The reserved menu shortcut cannot submit the form')
  f.key('Enter', { metaKey: true }, name)
  await flush()
  assert.deepEqual(f.events.filter(event => event.kind === 'action').map(event => event.eventId), ['save'])

  f.emit(form(true))
  assert.equal(menu.closest('[hidden]'), null)
  f.key('k', { metaKey: true }, name)
  assert.deepEqual(f.rows().map(row => row.getAttribute('aria-label')), ['Save Entry', 'Reset Entry'])
  f.emit(form(false))
  assert.ok(menu.closest('[hidden]'))
  assert.equal(menu.getAttribute('aria-expanded'), 'false')
  assert.equal(f.document.activeElement, name, 'Collapsing the menu returns to the originating field')
  assert.equal(f.rows().length, 0)

  f.emit(detail(action('open', 'Open Entry')))
  assert.equal(menu.closest('[hidden]'), null, 'A single Detail action still has an Actions menu')
})

test('a form with only a submenu can open it before its children arrive', async t => {
  const form = (...actions: ReturnType<typeof action>[]) => ({ type: 'raycast-form', props: { formId: 'editor' }, children: [panel(...actions)] })
  const submenu = (...children: ReturnType<typeof action>[]) => ({ type: 'raycast-action-submenu', props: { title: 'More', submenuEventId: 'more', searchable: true }, children })
  const f = await actionPanelFixture(t, form())
  const menu = f.document.querySelector<HTMLButtonElement>('button[aria-label="Actions"]')!
  assert.ok(menu.closest('[hidden]'))
  assert.equal(f.open().defaultPrevented, true)
  assert.equal(menu.getAttribute('aria-expanded'), 'false')

  f.emit(form(submenu()))
  assert.equal(f.document.querySelector('form button'), null)
  assert.equal(menu.closest('[hidden]'), null)
  f.open()
  assert.equal(f.document.querySelector('[role="listbox"] [role="option"]')?.getAttribute('aria-label'), 'More')
  f.key('Enter')
  f.emit(form(submenu(action('advanced', 'Advanced Choice'))))
  assert.equal(f.rows()[0]?.getAttribute('aria-label'), 'Advanced Choice')
  f.key('Enter')
  await flush()
  assert.deepEqual(f.events.map(event => event.eventId), ['advanced'])
})

test('the primary Form button shows the platform submit keys and keeps its declared shortcut', async t => {
  for (const windows of [false, true]) await t.test(windows ? 'Windows' : 'macOS', async subtest => {
    const modifier = windows ? 'ctrl' : 'cmd', aria = windows ? 'Control' : 'Meta'
    const keys = windows ? { ctrlKey: true } : { metaKey: true }
    const save = action('save', 'Save Entry', { submitForm: true, shortcut: JSON.stringify({ modifiers: [modifier, 'shift'], key: 's' }) })
    const form = { type: 'raycast-form', props: { formId: 'editor' }, children: [panel(save, action('reset', 'Reset Entry'))] }
    const f = await actionPanelFixture(subtest, form)
    Object.defineProperty(f.dom.window.navigator, 'platform', { value: windows ? 'Win32' : 'MacIntel', configurable: true })
    f.emit(form)
    const primary = f.document.querySelector<HTMLButtonElement>('form button[data-user-raycast-action="save"]')!
    assert.equal(primary.getAttribute('aria-label'), 'Save Entry')
    assert.equal(primary.getAttribute('aria-keyshortcuts'), aria + '+Enter ' + aria + '+Shift+S')
    assert.equal(primary.querySelector('kbd')?.textContent, windows ? 'Ctrl ↵' : '⌘ ↵')
    assert.equal(primary.querySelector('kbd')?.getAttribute('aria-hidden'), 'true')
    assert.equal(f.document.querySelector('form button[data-user-raycast-action="reset"] kbd'), null)
    f.key('s', { ...keys, shiftKey: true }, primary)
    await flush()
    assert.deepEqual(f.events.map(event => event.eventId), ['save'])
  })
})

test('a fieldless form can run its primary action from the focused command', async t => {
  const form = { type: 'raycast-form', props: { formId: 'empty' }, children: [panel(action('save', 'Save Entry', { submitForm: true }))] }
  const f = await actionPanelFixture(t, form)
  f.view.focus()
  assert.equal(f.document.activeElement?.textContent, 'Back to Search')
  assert.equal(f.key('Enter', { metaKey: true, shiftKey: true }).defaultPrevented, false)
  assert.equal(f.key('Enter', { metaKey: true, isComposing: true }).defaultPrevented, false)
  assert.equal(f.key('Enter', { metaKey: true }).defaultPrevented, true)
  await flush()
  assert.deepEqual(f.events.map(event => event.eventId), ['save'])

  f.view.element.focus()
  f.key('Enter', { metaKey: true })
  await flush()
  assert.deepEqual(f.events.map(event => event.eventId), ['save', 'save'])
})

test('a fieldless Form keeps an explicit submit-key binding on its actual action', async t => {
  const form = { type: 'raycast-form', props: { formId: 'editor' }, children: [panel(
    action('first', 'First Action'), action('assigned', 'Assigned Action', { shortcut: JSON.stringify({ modifiers: ['cmd'], key: 'return' }) }),
  )] }
  const f = await actionPanelFixture(t, form)
  const buttons = [...f.document.querySelectorAll<HTMLButtonElement>('form button')]
  assert.equal(buttons[0]?.hasAttribute('aria-keyshortcuts'), false)
  assert.equal(buttons[1]?.getAttribute('aria-keyshortcuts'), 'Meta+Enter')
  f.view.focus()
  f.key('Enter', { metaKey: true })
  await flush()
  assert.deepEqual(f.events.map(event => event.eventId), ['assigned'])
})

test('the submit keys stay with the focused Form when a sibling declares them explicitly', async t => {
  const form = (id: string, explicit: boolean) => ({ type: 'raycast-form', props: { formId: id }, children: [
    { type: 'raycast-text-field', props: { id, title: id, fieldKind: 'text', value: '', fieldEventId: id }, children: [] },
    panel(action('save-' + id, 'Save ' + id, { submitForm: true, ...(explicit ? { shortcut: JSON.stringify({ modifiers: ['cmd'], key: 'return' }) } : {}) })),
  ] })
  const f = await actionPanelFixture(t, { type: 'root', props: {}, children: [form('First', true), form('Second', false)] })
  const second = f.document.querySelector<HTMLInputElement>('input[aria-label="Second"]')!
  second.focus()
  f.key('Enter', { metaKey: true }, second)
  await flush()
  assert.deepEqual(f.events.filter(event => event.kind === 'action').map(event => event.eventId), ['save-Second'])
  const submenu = { type: 'raycast-action-submenu', props: { title: 'More', submenuEventId: 'more', shortcut: JSON.stringify({ modifiers: ['cmd'], key: 'return' }) }, children: [] }
  f.emit({ type: 'root', props: {}, children: [
    { type: 'raycast-form', props: { formId: 'First' }, children: [panel(submenu)] }, form('Second', false),
  ] })
  second.focus()
  f.key('Enter', { metaKey: true }, second)
  await flush()
  assert.deepEqual(f.events.filter(event => event.kind === 'action').map(event => event.eventId), ['save-Second', 'save-Second'])
  assert.equal(f.document.querySelector('button[aria-label="Actions"]')?.getAttribute('aria-expanded'), 'false')
})

test('a field submits only for its exact platform shortcut', async t => {
  for (const platform of ['MacIntel', 'Win32']) await t.test(platform, async subtest => {
    const form = { type: 'raycast-form', props: { formId: 'editor' }, children: [
      { type: 'raycast-text-field', props: { id: 'name', title: 'Name', fieldKind: 'text', value: '', fieldEventId: 'name' }, children: [] },
      panel(action('save', 'Save Entry', { submitForm: true })),
    ] }
    const f = await actionPanelFixture(subtest, form)
    Object.defineProperty(f.dom.window.navigator, 'platform', { value: platform, configurable: true })
    const input = f.document.querySelector<HTMLInputElement>('input[aria-label="Name"]')!
    input.focus()
    const submitMask = platform === 'Win32' ? 2 : 1
    for (let mask = 1; mask < 16; mask++) {
      const modifiers = { metaKey: Boolean(mask & 1), ctrlKey: Boolean(mask & 2), altKey: Boolean(mask & 4), shiftKey: Boolean(mask & 8) }
      assert.equal(f.key('Enter', modifiers, input).defaultPrevented, mask === submitMask, JSON.stringify(modifiers))
      await flush()
    }
    assert.deepEqual(f.events.filter(event => event.kind === 'action').map(event => event.eventId), ['save'])
  })
})

test('Form actions beyond sixteen use the existing form submission and drain the field edit first', async t => {
  const form = { type: 'raycast-form', props: { formId: 'form' }, children: [
    { type: 'raycast-text-field', props: { fieldEventId: 'name', fieldKind: 'text', title: 'Name', id: 'name', value: '' }, children: [] },
    panel(...Array.from({ length: 20 }, (_, index) => action('submit-'+index, 'Submit '+index, { submitForm: true }))),
  ] }
  const f = await actionPanelFixture(t, form)
  const input = f.document.querySelector<HTMLInputElement>('[aria-label="Name"]')!
  input.value = 'Edited'; input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  f.open(); f.search('Submit 19'); f.key('Enter'); await flush()
  assert.equal(f.events.at(-1)?.eventId, 'submit-19')
  assert.ok(f.events.findIndex(event => event.kind === 'fieldChanged') < f.events.findIndex(event => event.kind === 'action'))
})

test('date actions keep their owned picker in the panel and send its chosen value through the existing action', async t => {
  const f = await actionPanelFixture(t, detail(action('date', 'Choose Date', { pickDateType: 'date' })))
  f.open(); f.rows()[0]!.click(); await flush()
  const input = f.document.querySelector<HTMLInputElement>('[data-slot="action-panel"] input[aria-label="Date"]')!
  assert.ok(input); assert.equal(f.events.length, 0)
  f.document.querySelector<HTMLButtonElement>('[data-slot="action-panel"] [aria-label="Show Calendar for Date"]')!.click()
  input.value = '2026-10-21'; input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  ;[...f.document.querySelectorAll<HTMLButtonElement>('[data-slot="action-panel"] [data-date-action-picker] button')].find(button => button.textContent === 'Apply Date')!.click(); await flush()
  assert.equal(f.events.at(-1)?.kind, 'datePicked'); assert.equal(f.events.at(-1)?.eventId, 'date')
  assert.match(String(f.events.at(-1)?.value), /^2026-10-2[01]T/)
})

test('canceling a date picker in filtered Actions returns focus to the result', async t => {
  const f = await actionPanelFixture(t, detail(action('other', 'Other Action'), action('date', 'Choose Date', { pickDateType: 'date' })))
  f.open()
  f.search('Choose Date')
  const [option] = f.rows()
  assert.equal(option?.getAttribute('aria-label'), 'Choose Date')
  // Chromium ignores focus() on a disabled button, including one with a tabindex.
  const focusOption = option.focus.bind(option)
  option.focus = () => { if (!option.disabled) focusOption() }
  f.key('Enter', {}, f.query())
  await flush()

  const picker = () => f.document.querySelector<HTMLElement>('[data-date-action-picker]')
  const cancel = picker()?.querySelector<HTMLButtonElement>('[data-user-raycast-action="date-cancel"]')
  assert.ok(cancel)
  cancel.focus()
  cancel.click()
  await flush()
  assert.equal(picker(), null)
  assert.equal(f.query().closest<HTMLElement>('[data-slot="action-panel"]')!.hidden, false)
  assert.equal(option.disabled, false)
  assert.ok(f.document.activeElement === option, 'Cancel returns keyboard focus to the live filtered result')

  option.click()
  await flush()
  const reopened = picker()
  assert.ok(reopened)
  const focus = f.document.activeElement
  cancel.click()
  assert.ok(picker() === reopened && f.document.activeElement === focus)
  assert.deepEqual(f.events, [])
})

test('retiring the command removes its action choices while keeping the final Detail snapshot', async t => {
  const f = await actionPanelFixture(t, detail(action('retiring', 'Retiring Action')))
  f.open(); const stale = f.rows()[0]!
  f.retire()
  assert.equal(f.document.querySelector('[data-slot="action-panel"]:not([hidden])'), null)
  assert.equal(f.rows().length, 0)
  assert.equal(f.open().defaultPrevented, false)
  stale.click(); await flush(); assert.equal(f.events.length, 0)
  assert.ok(f.document.querySelector('[aria-label="Extension Detail"]'))
})

test('moving focus outside dismisses the panel and leaves the new input and Cocoa editing in control', async t => {
  const f = await actionPanelFixture(t, detail(action('copy', 'Copy Address')))
  f.open()
  assert.equal(f.key('k', { ctrlKey: true }, f.query()).defaultPrevented, false, 'Cocoa Ctrl+K stays native on macOS')
  const outside = f.document.createElement('input'); f.document.body.append(outside); outside.focus()
  assert.equal(f.document.querySelector('[data-slot="action-panel"]:not([hidden])'), null)
  assert.equal(f.document.activeElement, outside)
  assert.equal(f.events.length, 0)
})

test('panel results keep action artwork, destructive styling and shortcut hints through appearance and filtering', async t => {
  const image = (fill: string) => 'data:image/svg+xml;base64,'+Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><circle cx="8" cy="8" r="7" fill="${fill}"/></svg>`).toString('base64')
  const light = image('#333333'), dark = image('#dddddd')
  const f = await actionPanelFixture(t, detail(action('remove', 'Remove Entry', { iconLight: light, iconDark: dark, style: 'destructive', shortcut: JSON.stringify({ modifiers: ['cmd'], key: 'j' }) })))
  f.open()
  const row = f.rows()[0]!, icon = row.querySelector<HTMLImageElement>('img')!
  assert.equal(icon.src, dark); assert.equal(icon.alt, '')
  assert.equal(row.getAttribute('aria-keyshortcuts'), 'Meta+J')
  assert.equal(row.getAttribute('aria-description'), 'Destructive Action')
  assert.equal(row.style.color, 'var(--dsw-alias-state-error-primary)')
  assert.equal(row.querySelector('kbd')?.textContent, '⌘J')
  const focused = f.query()
  f.document.documentElement.style.colorScheme = 'light'; await flush()
  assert.equal(row.querySelector<HTMLImageElement>('img')!.src, light)
  assert.equal(f.document.activeElement, focused)
  f.search('no-match'); icon.dispatchEvent(new f.dom.window.Event('error')); await flush()
  assert.equal(userRaycastUnhiddenAlert(f.document), null, 'a retired result image cannot publish late failure feedback')
})


test('untinted destructive action symbols use the themed warning color', async t => {
  const source = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect x="2" y="2" width="12" height="12" fill="#18a8c8"/></svg>').toString('base64')
  const image = { iconLight: source, iconDark: source }
  const symbol = { ...image, iconRenderingLight: 'template', iconRenderingDark: 'template' }
  const destructive = { style: 'destructive' }
  const f = await actionPanelFixture(t, detail(
    action('default-warning', 'Remove Draft', { ...symbol, ...destructive }),
    action('explicit-tint', 'Remove Template', {
      ...symbol, ...destructive, iconTintLight: '#28a0d0', iconTintDark: '#78d0ff', iconTintAdjustContrast: false,
    }),
    action('regular', 'Open Draft', symbol),
    action('original', 'Remove Thumbnail', { ...image, ...destructive }),
  ))
  const root = f.document.documentElement
  const applyTheme = (mode: 'dark' | 'light') => {
    root.style.colorScheme = mode
    for (const [key, value] of Object.entries(launcherOriginalThemeTokens(mode))) root.style.setProperty(key, value)
  }
  applyTheme('dark')
  f.open()
  const focused = f.query()
  const paint = (row: HTMLElement) => row.querySelector<HTMLElement>('[data-grid-image-tint]')?.style.backgroundColor
  for (const mode of ['dark', 'light'] as const) {
    applyTheme(mode)
    await flush()
    const [warning, tinted, regular, original] = f.rows()
    assert.ok(warning && tinted && regular && original)
    assert.equal(warning.getAttribute('aria-description'), 'Destructive Action')
    assert.equal(paint(warning), warning.style.color, mode + ': default warning icon matches the action label')
    const expectedTint = f.document.createElement('span')
    expectedTint.style.backgroundColor = mode === 'light' ? '#28a0d0' : '#78d0ff'
    assert.equal(paint(tinted), expectedTint.style.backgroundColor, mode + ': explicit tint takes precedence')
    assert.equal(paint(regular), 'var(--dsw-alias-label-primary)', mode + ': regular symbol uses the normal label color')
    assert.equal(paint(original), undefined, mode + ': original artwork keeps its own color')
    assert.equal(original.querySelector('img')?.src, source)
    assert.equal(f.document.activeElement, focused)
  }
})

test('changing action search retires its open date picker and its old Apply control', async t => {
  const f = await actionPanelFixture(t, detail(action('date', 'Choose Date', { pickDateType: 'date' })))
  f.open(); f.rows()[0]!.click(); await flush()
  const picker = f.document.querySelector<HTMLElement>('[data-date-action-picker]')!
  const input = picker.querySelector('input')!, apply = picker.querySelector('button')!
  input.value = '2026-10-21'; input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  f.search('Choose')
  assert.equal(f.document.querySelector('[data-date-action-picker]'), null)
  apply.click(); await flush(); assert.equal(f.events.length, 0)
  f.rows()[0]!.click(); await flush()
  assert.ok(f.document.querySelector('[data-date-action-picker]'), 'a fresh result can open a fresh picker')
})

test('action list semantics keep named option groups and announce No Results outside the listbox', async t => {
  const f = await actionPanelFixture(t, detail(section('Files', action('file', 'Open File')), section('Links', action('link', 'Open Link'))))
  f.open()
  const list = f.document.querySelector<HTMLElement>('[role="listbox"][aria-label="Available Actions"]')!
  assert.deepEqual([...list.children].map(child => child.getAttribute('role')), ['group', 'group'])
  assert.deepEqual([...list.children].map(child => child.getAttribute('aria-label')), ['Files', 'Links'])
  f.search('unmatched')
  const status = f.document.querySelector('[data-slot="action-panel"] [role="status"]')!
  assert.equal(status.textContent, 'No Results'); assert.equal(status.closest('[role="listbox"]'), null)
})

test('filtering or dismissing a failed panel icon clears only feedback still owned by that icon', async t => {
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
  const f = await actionPanelFixture(t, detail(...Array.from({ length: 16 }, (_, index) => action('ordinary-'+index)), action('artwork', 'Late Artwork', { iconLight: png, iconDark: png })))
  f.open(); f.search('Late Artwork')
  f.rows()[0]!.querySelector('img')!.dispatchEvent(new f.dom.window.Event('error'))
  assert.match(userRaycastUnhiddenAlert(f.document)!.textContent!, /action icon/i)
  f.search('not-matching')
  assert.equal(userRaycastUnhiddenAlert(f.document), null)
  f.search('Late Artwork'); f.rows()[0]!.querySelector('img')!.dispatchEvent(new f.dom.window.Event('error'))
  f.key('Escape'); f.key('Escape')
  assert.equal(userRaycastUnhiddenAlert(f.document), null)
  f.open(); f.search('Late Artwork'); f.rows()[0]!.querySelector('img')!.dispatchEvent(new f.dom.window.Event('error'))
  f.outcome('unrelated', false)
  f.search('not-matching')
  assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'Fixture refusal')
})

for (const grid of [false, true]) for (const key of ['Enter', 'ArrowDown']) {
  test(`${grid ? 'Grid' : 'List'} leaves IME candidate ${key} in Search Extension`, async t => {
    const content = {
      type: grid ? 'raycast-grid' : 'raycast-list', props: { columns: 1, selectedItemId: 'first' },
      children: ['first', 'second'].map(id => ({
        type: grid ? 'raycast-grid-item' : 'raycast-list-item', props: { id, title: id },
        children: [panel(action(id, 'Open ' + id))],
      })),
    }
    const f = await actionPanelFixture(t, content)
    f.emit(content, { searchable: true })
    const input = f.document.querySelector<HTMLInputElement>('[aria-label="Search Extension"]')!
    const selection = () => f.document.querySelector<HTMLElement>('[data-item-id][aria-selected="true"]')?.dataset.itemId
    input.focus()
    assert.equal(selection(), 'first')
    for (const flags of [{ isComposing: true }, { keyCode: 229 }]) {
      const event = f.key(key, flags, input)
      await flush()
      assert.equal(f.events.length, 0, 'choosing an IME candidate must not invoke an extension action')
      assert.equal(selection(), 'first', 'choosing an IME candidate must not move selection')
      assert.equal(event.defaultPrevented, false)
      assert.equal(f.document.activeElement, input)
    }
    assert.equal(f.key(key, {}, input).defaultPrevented, true)
    await flush()
    if (key === 'Enter') assert.deepEqual(f.events.map(e => [e.eventId, e.revision]), [['first', 2]])
    else assert.equal(selection(), 'second')
  })
}

for (const key of ['Enter', 'Backspace']) {
  test(`Detail leaves IME candidate ${key} with its input method`, async t => {
    const f = await actionPanelFixture(t, detail(action('primary', 'Preview')))
    const blocked = f.key(key, { keyCode: 229 }, f.view.element)
    await flush()
    assert.equal(f.events.length, 0)
    assert.equal(f.closed(), 0)
    assert.equal(blocked.defaultPrevented, false)
    assert.equal(f.key(key, {}, f.view.element).defaultPrevented, true)
    await flush()
    if (key === 'Enter') assert.deepEqual(f.events.map(e => e.eventId), ['primary'])
    else assert.equal(f.closed(), 1)
  })
}

for (const marker of ['229', 'AltGraph', 'composition'] as const) {
  test(`Search Actions leaves IME candidate Escape in place for ${marker}`, async t => {
    const f = await actionPanelFixture(t, detail(action('one', 'Preview'), action('two', 'Inspect')))
    f.open()
    const input = f.query()
    f.search('Ins')
    if (marker === 'composition') input.dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
    const event = new f.dom.window.KeyboardEvent('keydown', { key: 'Escape', keyCode: marker === '229' ? 229 : 0, bubbles: true, cancelable: true })
    if (marker === 'AltGraph') Object.defineProperty(event, 'getModifierState', { value: (name: string) => name === 'AltGraph' })
    input.dispatchEvent(event)
    await flush()
    assert.equal(f.closed(), 0, 'the outer view must not treat IME Escape as an instruction to leave the command')
    assert.equal(event.defaultPrevented, false)
    assert.equal(f.document.activeElement, input)
    assert.equal(input.value, 'Ins')
    assert.equal(f.rows().length, 1)
    if (marker === 'composition') input.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { bubbles: true }))
    assert.equal(f.key('Escape').defaultPrevented, true)
    assert.equal(input.value, '')
    assert.equal(f.rows().length, 2)
    assert.equal(f.closed(), 0)
  })
}

for (const key of ['k', 'o']) {
  test(`Search Actions leaves IME candidate shortcuts alone during composition (Cmd+${key.toUpperCase()})`, async t => {
    const f = await actionPanelFixture(t, detail(action('open', 'Open Item', { shortcut: JSON.stringify({ key: 'o', modifiers: ['cmd'] }) })))
    f.open()
    const input = f.query()
    input.dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
    const event = f.key(key, { metaKey: true }, input)
    await flush()
    assert.equal(event.defaultPrevented, false)
    assert.equal(f.events.length, 0)
    assert.equal(f.document.activeElement, input)
    assert.equal(f.rows().length, 1)
    input.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { bubbles: true }))
    assert.equal(f.key(key, { metaKey: true }, input).defaultPrevented, true)
    await flush()
    if (key === 'k') assert.equal(f.rows().length, 0)
    else assert.deepEqual(f.events.map(e => e.eventId), ['open'])
  })
}

for (const end of ['compositionend', 'blur']) {
  test(`Search Extension leaves IME candidate navigation alone until ${end}`, async t => {
    const list = { type: 'raycast-list', props: {}, children: [
      { type: 'raycast-list-item', props: { id: 'first', title: 'First' }, children: [panel(action('one', 'Preview'))] },
    ] }
    const f = await actionPanelFixture(t, list)
    f.emit(list, { searchable: true })
    const input = f.document.querySelector<HTMLInputElement>('[aria-label="Search Extension"]')!
    input.focus()
    input.dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
    const event = f.key('Enter', {}, input)
    await flush()
    assert.equal(f.events.length, 0)
    assert.equal(event.defaultPrevented, false)
    if (end === 'blur') { input.blur(); input.focus() }
    else input.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { bubbles: true }))
    assert.equal(f.key('Enter', {}, input).defaultPrevented, true)
    await flush()
    assert.deepEqual(f.events.filter(e => e.kind === 'action').map(e => e.eventId), ['one'])
  })
}

for (const key of ['Enter', 'Tab', 'ArrowDown']) {
  test(`Form leaves IME candidate ${key} in the focused field until the composition ends`, async t => {
    const field = (id: string) => ({ type: 'raycast-text-field', props: {
      id, title: id, fieldKind: 'text', value: '', fieldEventId: id,
    }, children: [] })
    const f = await actionPanelFixture(t, {
      type: 'raycast-form', props: { formId: 'editor' },
      children: [field('Name'), field('Notes'), panel(action('save', 'Save Entry', { submitForm: true }))],
    })
    const input = f.document.querySelector<HTMLInputElement>('input[aria-label="Name"]')!
    const flags = { metaKey: key === 'Enter' }
    input.focus()
    await flush()
    input.dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
    const event = f.key(key, flags, input)
    await flush()
    assert.equal(f.events.some(e => e.kind === 'action'), false, 'do not submit an unfinished composition')
    assert.equal(event.defaultPrevented, false)
    assert.equal(f.document.activeElement, input)
    input.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { bubbles: true }))
    assert.equal(f.key(key, flags, input).defaultPrevented, true)
    await flush()
    if (key === 'Enter') assert.deepEqual(f.events.filter(e => e.kind === 'action').map(e => e.eventId), ['save'])
    else assert.equal(f.document.activeElement?.getAttribute('aria-label'), 'Notes')
  })
}

for (const route of ['inline', 'shortcut', 'menu'] as const) for (const marker of ['start', 'input'] as const) {
  test(`Pick Action Date keeps IME keys in the ${route} expression after a composition ${marker}`, async t => {
    const date = action('date', 'Pick Action Date', { pickDateType: 'date_time', shortcut: JSON.stringify({ key: 'd', modifiers: ['cmd'] }) })
    const f = await actionPanelFixture(t, detail(date, action('other', 'Other Action')))
    const inline = f.document.querySelector<HTMLButtonElement>('[data-slot="detail-actions"] [data-user-raycast-action="date"]')!
    assert.ok(inline)
    const target = () => f.document.querySelector<HTMLInputElement>('[aria-label="Date and Time Date Expression"]')
    if (route === 'inline') inline.click()
    else if (route === 'shortcut') assert.equal(f.key('d', { metaKey: true }, f.view.element).defaultPrevented, true)
    else { f.open(); f.rows().find(b => b.dataset.userRaycastAction === 'date')!.click() }
    await flush()
    const input = target()
    assert.ok(input)
    assert.equal(f.document.activeElement, input)
    for (const flags of [{ keyCode: 229 }, { isComposing: true }]) {
      assert.equal(f.key('Escape', flags, input).defaultPrevented, false)
      assert.equal(target(), input)
    }
    if (marker === 'start') input.dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
    input.value = '明'
    input.dispatchEvent(new f.dom.window.InputEvent('input', { bubbles: true, isComposing: marker === 'input' }))
    for (const key of ['ArrowDown', 'ArrowUp', 'Enter', 'Escape']) {
      const event = f.key(key, {}, input)
      await flush()
      assert.equal(target(), input, key + ' must not dismiss a date while composing')
      assert.equal(event.defaultPrevented, false)
      assert.equal(f.document.activeElement, input)
      assert.equal(input.value, '明')
    }
    for (const key of ['k', 'd']) {
      assert.equal(f.key(key, { metaKey: true }, input).defaultPrevented, false)
      assert.equal(target(), input)
    }
    assert.equal(f.closed(), 0)
    assert.equal(f.events.length, 0)
    input.value = 'tomorrow'
    input.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { bubbles: true, data: 'tomorrow' }))
    await flush()
    assert.equal(f.key('Escape', {}, input).defaultPrevented, true)
    assert.equal(target(), input, 'the first ordinary Escape discards the date draft')
    assert.equal(f.key('Escape', {}, input).defaultPrevented, true)
    await flush()
    assert.equal(target(), null)
    assert.equal(f.events.length, 0)
    assert.equal(f.closed(), 0)
    if (route === 'menu') {
      assert.equal(f.rows().length, 2)
      assert.equal(f.document.activeElement, f.rows().find(b => b.dataset.userRaycastAction === 'date'))
    } else assert.equal(f.document.activeElement, inline)
  })
}
