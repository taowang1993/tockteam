import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastLocalDateCalendar } from '../src/user-raycast-date-expression.ts'
import { createUserRaycastDateControl } from '../src/user-raycast-date-renderer.ts'
import { actionPanelFixture, action, detail, flush } from './fixtures/user-raycast-action-panel.ts'
import type { UserRaycastFieldNode as Node } from '../src/launcher-user-raycast-fields.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
test('the primary date box keeps typing focus while a phrase offers a date that can be chosen', t => {
  const previous = process.env.TZ; process.env.TZ = 'UTC'
  const dom = new JSDOM('<!doctype html><html><body><div><input type="datetime-local"></div></body></html>'), document = dom.window.document as Document
  t.after(() => { dom.window.close(); if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous })
  const input = document.querySelector('input')!, chosen: Array<string | null> = []
  let value: string | null = null
  const date = createUserRaycastDateControl(document, input, { label: () => 'When', context: () => ({ now: Date.parse('2026-10-19T10:35:15.123Z'), calendar: createUserRaycastLocalDateCalendar('dmy'), type: 'date_time' }), current: () => true, disabled: () => false, value: () => value, choose: next => { chosen.push(next); value = next; return true }, changed() {} })
  t.after(() => date.dispose())
  date.control.focus(); date.control.value = 'tomorrow at10am'; date.control.dispatchEvent(new dom.window.InputEvent('input', { bubbles: true }))
  assert.equal(document.activeElement, date.control)
  assert.equal(date.control.getAttribute('aria-expanded'), 'true')
  const result = document.querySelector<HTMLButtonElement>('[role="option"]')
  assert.ok(result, 'typing a date phrase displays its matching date')
  date.control.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  assert.deepEqual(chosen, ['2026-10-20T10:00:00.000Z'])
  assert.equal(date.control.getAttribute('aria-expanded'), 'false')
  assert.equal(document.activeElement, date.control)
})

const form = (value: string | null): Node => ({ type: 'raycast-form', props: { formId: 'dates' }, children: [
  { type: 'raycast-text-field', props: { fieldEventId: 'when', fieldKind: 'date', dateType: 'date_time', title: 'When', value }, children: [] },
  { type: 'raycast-action-panel', props: {}, children: [action('submit', 'Submit Dates', { submitForm: true })] },
] })

test('Form date phrases use the existing field queue before SubmitForm', async t => {
  const previous = process.env.TZ; process.env.TZ = 'UTC'
  t.after(() => { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous })
  let f!: Awaited<ReturnType<typeof actionPanelFixture>>
  f = await actionPanelFixture(t, form(null), async event => { if (event.kind === 'fieldChanged') f.emit(form(event.value as string | null)) })
  const query = f.document.querySelector<HTMLInputElement>('[aria-label="When Date Expression"]')
  assert.ok(query, 'the Form field exposes its primary date expression box')
  query.focus(); query.value = '2026-10-20 at10am'; query.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  assert.equal(f.events.some(event => event.kind === 'fieldChanged'), false)
  f.key('Enter', {}, query); await flush()
  assert.equal(f.events.filter(event => event.kind === 'fieldChanged').at(-1)?.value, '2026-10-20T10:00:00.000Z')
  assert.equal(f.document.querySelector<HTMLInputElement>('[aria-label="All Day for When"]')!.checked, false)
  query.value = '2026-10-21'; query.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  f.key('Enter', { metaKey: true }, query); await flush()
  assert.deepEqual(f.events.filter(event => ['fieldChanged', 'action'].includes(String(event.kind))).map(event => [event.kind, event.value]), [
    ['fieldChanged', '2026-10-20T10:00:00.000Z'], ['fieldChanged', '2026-10-21'], ['action', undefined],
  ])
})

test('PickDate phrases and quick choices invoke only the current owned date action', async t => {
  const previous = process.env.TZ; process.env.TZ = 'UTC'
  t.after(() => { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous })
  const f = await actionPanelFixture(t, detail(action('pick', 'Choose a Date', { pickDateType: 'date_time' })))
  f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="pick"]')!.click(); await flush()
  const group = f.document.querySelector<HTMLElement>('[data-date-action-picker]')!
  const query = group.querySelector<HTMLInputElement>('[aria-label="Date and Time Date Expression"]')
  assert.ok(query, 'the date action uses the same primary expression control')
  query.focus(); query.value = '2026-10-20'; query.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  const oldRow = group.querySelector<HTMLButtonElement>('[role="option"]')!
  f.key('Enter', {}, query); await flush()
  assert.equal(f.events.filter(event => event.kind === 'datePicked').at(-1)?.value, '2026-10-20')
  assert.equal(group.isConnected, false)
  const count = f.events.length; oldRow.click(); await flush(); assert.equal(f.events.length, count)
})

test('a Form can choose Tomorrow or No Date from an incomplete matching word', async t => {
  const previous = process.env.TZ; process.env.TZ = 'UTC'
  t.after(() => { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous })
  let f!: Awaited<ReturnType<typeof actionPanelFixture>>
  f = await actionPanelFixture(t, form('2026-10-19T12:00:00.000Z'), async event => { if (event.kind === 'fieldChanged') f.emit(form(event.value as string | null)) }, { dateNow: () => Date.parse('2026-10-19T10:35:15.123Z') })
  const query = f.document.querySelector<HTMLInputElement>('[aria-label="When Date Expression"]')!
  for (const [text, id, expected] of [['tom', 'tomorrow', '2026-10-20'], ['no', 'none', null]] as const) {
    query.focus(); query.value = text; query.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    const row = f.document.querySelector<HTMLButtonElement>('[data-date-suggestion="' + id + '"]')
    assert.ok(row, 'a matching preset remains selectable while typing')
    row.click(); await flush()
    assert.equal(f.events.filter(event => event.kind === 'fieldChanged').at(-1)?.value, expected)
    const selected = expected === null ? '' : new Intl.DateTimeFormat(undefined, {
      weekday: 'short', year: 'numeric', month: 'short', day: 'numeric',
    }).format(new Date(expected))
    assert.equal(query.value, selected)
    assert.equal(query.getAttribute('aria-invalid'), 'false')
  }
})

test('a date the calendar cannot represent stays invalid and never clears or submits the previous value', async t => {
  const previous = process.env.TZ; process.env.TZ = 'UTC'
  t.after(() => { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous })
  const f = await actionPanelFixture(t, form('2026-10-19T12:00:00.000Z'))
  const query = f.document.querySelector<HTMLInputElement>('[aria-label="When Date Expression"]')!
  query.focus(); query.value = '0000-01-01T00:00:00.000Z'; query.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  f.key('Enter', {}, query); f.key('Enter', { metaKey: true }, query); await flush()
  assert.equal(f.events.some(event => event.kind === 'fieldChanged' || event.kind === 'action'), false)
  assert.equal(query.value, '0000-01-01T00:00:00.000Z'); assert.equal(query.getAttribute('aria-invalid'), 'true')
  assert.equal(f.document.querySelector<HTMLInputElement>('[aria-label="When"]')!.value, '2026-10-19T12:00')
})

test('a chosen repeated-hour time keeps its second-fold instant when the native wall value matches the old first fold', async t => {
  const previous = process.env.TZ; process.env.TZ = 'America/New_York'
  t.after(() => { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous })
  let f!: Awaited<ReturnType<typeof actionPanelFixture>>
  f = await actionPanelFixture(t, form('2026-11-01T05:30:00.000Z'), async event => { if (event.kind === 'fieldChanged') f.emit(form(event.value as string | null)) }, { dateNow: () => Date.parse('2026-11-01T05:45:00.000Z') })
  const query = f.document.querySelector<HTMLInputElement>('[aria-label="When Date Expression"]')!
  query.focus(); query.value = '1:30'; query.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  f.key('Enter', {}, query); await flush()
  assert.equal(f.events.filter(event => event.kind === 'fieldChanged').at(-1)?.value, '2026-11-01T06:30:00.000Z')
  assert.equal(f.document.querySelector<HTMLInputElement>('[aria-label="When"]')!.value, '2026-11-01T01:30')
})

for (const surface of ['Form', 'PickDate']) test('competing clocks stay editable without choosing a date in ' + surface, async t => {
  const previous = process.env.TZ; process.env.TZ = 'UTC'
  t.after(() => { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous })
  const inline = surface === 'PickDate'
  const f = await actionPanelFixture(t, inline ? detail(action('pick', 'Choose a Date', { pickDateType: 'date_time' })) : form(null),
    undefined, { dateNow: () => Date.parse('2026-10-19T10:35:15.123Z') })
  if (inline) { f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="pick"]')!.click(); await flush() }
  const query = f.document.querySelector<HTMLInputElement>(inline ? '[aria-label="Date and Time Date Expression"]' : '[aria-label="When Date Expression"]')!
  const changes = () => f.events.filter(event => ['fieldChanged', 'datePicked', 'action'].includes(String(event.kind)))
  query.focus()
  for (const phrase of ['8am at 9am', '2026-10-20T08:30 at 9am']) {
    query.value = phrase; query.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    const offered = f.document.querySelector('[data-date-suggestion="expression"]') !== null
    f.key('Enter', {}, query); await flush()
    assert.deepEqual(changes(), [])
    assert.equal(offered, false)
    assert.equal(query.value, phrase)
    assert.equal(f.document.activeElement, query)
  }
  query.value = '2026-10-20 at 9am'; query.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  f.key('Enter', {}, query); await flush()
  assert.deepEqual(changes().map(event => [event.kind, event.value]), [[inline ? 'datePicked' : 'fieldChanged', '2026-10-20T09:00:00.000Z']])
})

for (const surface of ['Form', 'PickDate']) {
  test(`${surface} hides suggestions when composing Tab transfers focus to Calendar`, async t => {
    const inline = surface === 'PickDate'
    const f = await actionPanelFixture(t, inline ? detail(action('pick', 'Choose a Date', { pickDateType: 'date_time' })) : form(null),
      undefined, { dateNow: () => Date.parse('2026-10-19T10:35:15.123Z') })
    if (inline) { f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="pick"]')!.click(); await flush() }
    const root = f.document.querySelector<HTMLElement>('[data-slot="date-control"]')!
    const query = root.querySelector<HTMLInputElement>('input[role="combobox"]')!
    const calendar = root.querySelector<HTMLButtonElement>('button[aria-haspopup="grid"]')!
    const { CompositionEvent, InputEvent, KeyboardEvent } = f.document.defaultView!
    query.focus()
    query.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
    query.value = 'tomorrow'
    query.dispatchEvent(new InputEvent('input', { inputType: 'insertCompositionText', isComposing: true, bubbles: true }))
    const tab = new KeyboardEvent('keydown', { key: 'Tab', isComposing: true, cancelable: true, bubbles: true })
    query.dispatchEvent(tab)
    assert.equal(tab.defaultPrevented, false)
    assert.equal(f.document.activeElement, query)
    query.dispatchEvent(new CompositionEvent('compositionend', { data: query.value, bubbles: true }))
    assert.equal(query.getAttribute('aria-expanded'), 'true')
    calendar.focus()
    await flush()
    assert.equal(f.document.activeElement, calendar)
    assert.equal(query.getAttribute('aria-expanded'), 'false')
    assert.equal(query.hasAttribute('aria-activedescendant'), false)
    assert.equal(query.value, 'tomorrow')
    assert.equal(f.events.some(event => event.kind === 'fieldChanged' || event.kind === 'datePicked'), false)
  })
}

for (const surface of ['Form', 'PickDate']) {
  test(`${surface} keeps date suggestions through a delayed focus scroll but closes them if the field moves`, async t => {
    const inline = surface === 'PickDate'
    const f = await actionPanelFixture(t, inline ? detail(action('pick', 'Choose a Date', { pickDateType: 'date_time' })) : form(null))
    if (inline) { f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="pick"]')!.click(); await flush() }
    const field = f.document.querySelector<HTMLInputElement>('[data-slot="date-control"] input[role="combobox"]')!
    const line = field.parentElement!, host = line.closest('section')!
    const { DOMRect, Event, InputEvent } = f.document.defaultView!
    let top = 180
    line.getBoundingClientRect = () => new DOMRect(16, top, 460, 38)
    field.focus()
    field.value = 'tomorrow at 10am'
    field.dispatchEvent(new InputEvent('input', { bubbles: true }))
    const active = field.getAttribute('aria-activedescendant')
    assert.ok(active && f.document.getElementById(active))
    host.dispatchEvent(new Event('scroll'))
    assert.equal(field.getAttribute('aria-expanded'), 'true', 'A queued scroll did not move the field after the popup opened')
    assert.equal(field.getAttribute('aria-activedescendant'), active)
    top -= 12
    host.dispatchEvent(new Event('scroll'))
    assert.equal(field.getAttribute('aria-expanded'), 'false')
    assert.equal(field.hasAttribute('aria-activedescendant'), false)
    assert.equal(field.value, 'tomorrow at 10am')
    assert.equal(f.events.some(e => e.kind === 'fieldChanged' || e.kind === 'datePicked'), false)
  })
}
