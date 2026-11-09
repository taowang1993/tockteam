import assert from 'node:assert/strict'
import { userRaycastUnhiddenAlert } from './fixtures/user-raycast-unhidden-alert.ts'
import { test } from 'node:test'
import { action, actionPanelFixture, detail, flush, panel, section } from './fixtures/user-raycast-action-panel.ts'

test('Cmd+K opens current actions with fuzzy title search, sections and all actions beyond the old footer limit', async t => {
  const f = await actionPanelFixture(t, detail(action('first', 'Copy Address'), section('Files', ...Array.from({ length: 20 }, (_, index) => action('file-'+index, 'Open Document '+index)))))
  assert.equal(f.open().defaultPrevented, true)
  assert.ok(f.query(), 'The action panel has its own editable search field')
  assert.equal(f.document.activeElement, f.query())
  assert.equal(f.rows().length, 21)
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
