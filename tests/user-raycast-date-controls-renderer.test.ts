import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { buildTailwindCss } from '../scripts/tailwind.mjs'
import { action, actionPanelFixture, detail, flush } from './fixtures/user-raycast-action-panel.ts'
import type { UserRaycastFieldNode as Node } from '../src/launcher-user-raycast-fields.ts'

const form = (value: string | null, props: Node['props'] = {}): Node => ({ type: 'raycast-form', props: { formId: 'date-form' }, children: [
  { type: 'raycast-text-field', props: { id: 'when', title: 'When', fieldKind: 'date', dateType: 'date_time', fieldEventId: 'when', focusRequest: 0, value, ...props }, children: [] },
  { type: 'raycast-text-field', props: { id: 'next', title: 'Next Field', fieldKind: 'text', fieldEventId: 'next', focusRequest: 0, value: '' }, children: [] },
  action('submit', 'Submit Dates', { submitForm: true }),
] })

test('Escape from the numeric date input closes only the Form calendar and restores the date field', async t => {
  const f = await actionPanelFixture(t, form('2026-10-22T12:34:56.789Z'))
  const numeric = f.document.querySelector<HTMLInputElement>('input[aria-label="When"]')!
  const expression = f.document.querySelector<HTMLInputElement>('input[aria-label="When Date Expression"]')!
  const calendar = f.document.querySelector<HTMLButtonElement>('[aria-label="Show Calendar for When"]')!
  calendar.click()
  numeric.focus()
  const value = numeric.value
  assert.equal(f.document.activeElement, numeric)
  assert.equal(calendar.getAttribute('aria-expanded'), 'true')
  assert.equal(f.key('ArrowLeft', {}, numeric).defaultPrevented, false)
  f.key('Escape', { isComposing: true }, numeric)
  assert.equal(calendar.getAttribute('aria-expanded'), 'true')

  f.key('Escape', {}, numeric)
  await flush()
  assert.equal(f.closed(), 0, 'closing the calendar must not leave the Form command')
  assert.equal(calendar.getAttribute('aria-expanded'), 'false')
  assert.equal(f.document.activeElement, expression)
  assert.equal(numeric.value, value)
  assert.equal(f.events.filter(event => event.kind === 'fieldChanged' || event.kind === 'action').length, 0)

  f.key('Escape', { repeat: true })
  await flush()
  assert.equal(f.closed(), 0)
  f.key('Escape')
  await flush()
  assert.equal(f.closed(), 1)
})

test('Escape from the numeric date input closes the calendar before it cancels Pick Date', async t => {
  const f = await actionPanelFixture(t, detail(action('pick-date', 'Choose a Date', { pickDateType: 'date_time' })))
  const trigger = f.document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="pick-date"]')!
  trigger.click()
  await flush()
  const picker = f.document.querySelector<HTMLElement>('[data-date-action-picker]')!
  const numeric = picker.querySelector<HTMLInputElement>('input[aria-label="Date and Time"]')!
  const expression = picker.querySelector<HTMLInputElement>('input[aria-label="Date and Time Date Expression"]')!
  const calendar = picker.querySelector<HTMLButtonElement>('[aria-label="Show Calendar for Date and Time"]')!
  calendar.click()
  numeric.focus()
  assert.equal(f.document.activeElement, numeric)
  assert.equal(calendar.getAttribute('aria-expanded'), 'true')
  f.key('Escape', { isComposing: true }, numeric)
  assert.equal(calendar.getAttribute('aria-expanded'), 'true')

  f.key('Escape', {}, numeric)
  await flush()
  assert.equal(picker.isConnected, true, 'closing the calendar must keep the action picker open')
  assert.equal(calendar.getAttribute('aria-expanded'), 'false')
  assert.equal(f.document.activeElement, expression)
  assert.equal(f.events.filter(event => event.kind === 'datePicked').length, 0)

  f.key('Escape')
  await flush()
  assert.equal(picker.isConnected, false)
  assert.equal(f.document.activeElement, trigger)
  assert.equal(f.events.filter(event => event.kind === 'datePicked').length, 0)
})

test('All Day preserves the local calendar day and returning to a time emits an exact midnight instant', async t => {
  const previous = process.env.TZ; process.env.TZ = 'America/New_York'
  try {
    let f!: Awaited<ReturnType<typeof actionPanelFixture>>
    f = await actionPanelFixture(t, form('2026-10-20T18:12:13.456Z'), async event => { if (event.kind === 'fieldChanged') f.emit(form(event.value as string | null)) })
    const date = f.document.querySelector<HTMLInputElement>('input[aria-label="When"]')!
    const allDay = f.document.querySelector<HTMLInputElement>('input[aria-label="All Day for When"]')
    assert.ok(allDay, 'DateTime fields offer an explicit All Day choice')
    assert.equal(date.type, 'datetime-local'); assert.equal(allDay.checked, false)
    allDay.click(); await flush()
    assert.equal(date.type, 'date'); assert.equal(date.value, '2026-10-20'); assert.equal(allDay.checked, true)
    assert.equal(f.events.filter(event => event.kind === 'fieldChanged').at(-1)?.value, '2026-10-20')
    allDay.click(); await flush()
    assert.equal(date.type, 'datetime-local'); assert.equal(date.value, '2026-10-20T00:00'); assert.equal(allDay.checked, false)
    assert.equal(f.events.filter(event => event.kind === 'fieldChanged').at(-1)?.value, '2026-10-20T04:00:00.000Z')
  } finally { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous }
})

test('an empty All Day preference is local until a date is chosen and reset or date-only mode controls its availability', async t => {
  let f!: Awaited<ReturnType<typeof actionPanelFixture>>
  f = await actionPanelFixture(t, form(null), async event => { if (event.kind === 'fieldChanged') f.emit(form(event.value as string | null)) })
  const date = f.document.querySelector<HTMLInputElement>('input[aria-label="When"]')!, allDay = f.document.querySelector<HTMLInputElement>('input[aria-label="All Day for When"]')!
  allDay.click(); await flush(); assert.equal(date.type, 'date'); assert.equal(allDay.checked, true)
  assert.equal(f.events.filter(event => event.kind === 'fieldChanged').length, 0)
  f.emit(form(null, { info: 'Unrelated update' })); assert.equal(date.type, 'date'); assert.equal(allDay.checked, true)
  date.value = '2026-10-22'; date.dispatchEvent(new f.dom.window.Event('input', { bubbles: true })); await flush()
  assert.equal(f.events.filter(event => event.kind === 'fieldChanged').at(-1)?.value, '2026-10-22')
  date.value = ''; date.dispatchEvent(new f.dom.window.Event('input', { bubbles: true })); await flush()
  assert.equal(f.events.filter(event => event.kind === 'fieldChanged').at(-1)?.value, null); assert.equal(allDay.checked, true)
  f.emit(form(null, { resetRequest: 1 })); assert.equal(allDay.checked, false); assert.equal(date.type, 'datetime-local')
  f.emit(form('2026-10-22', { dateType: 'date', resetRequest: 1 })); assert.equal(date.type, 'date'); assert.equal(allDay.closest('label')!.hidden, true); assert.equal(allDay.disabled, true)
  assert.equal(allDay.closest('label')!.classList.contains('hidden'), true)
  assert.equal(allDay.closest('label')!.classList.contains('flex'), false)
  const before = f.events.length; allDay.click(); await flush(); assert.equal(f.events.length, before)
  f.emit(form('2026-10-22', { resetRequest: 1 })); assert.equal(allDay.checked, true); assert.equal(allDay.closest('label')!.hidden, false); assert.equal(allDay.disabled, false)
  assert.equal(allDay.closest('label')!.classList.contains('hidden'), false)
  assert.equal(allDay.closest('label')!.classList.contains('flex'), true)
})

test('All Day Return is focused, composition-safe and repeat-safe while Tab still visits the date choice and next field', async t => {
  let f!: Awaited<ReturnType<typeof actionPanelFixture>>
  f = await actionPanelFixture(t, form('2026-10-22T12:34:56.789Z'), async event => { if (event.kind === 'fieldChanged') f.emit(form(event.value as string | null)); if (event.kind === 'action') f.outcome(String(event.eventId)) })
  const date = f.document.querySelector<HTMLInputElement>('input[aria-label="When"]')!, allDay = f.document.querySelector<HTMLInputElement>('input[aria-label="All Day for When"]')!, next = f.document.querySelector<HTMLInputElement>('input[aria-label="Next Field"]')!
  const expression = f.document.querySelector<HTMLInputElement>('input[aria-label="When Date Expression"]')!, calendar = f.document.querySelector<HTMLButtonElement>('[aria-label="Show Calendar for When"]')!
  expression.focus(); f.key('Tab'); assert.equal(f.document.activeElement, calendar); f.key('Tab'); assert.equal(f.document.activeElement, allDay)
  for (const options of [{ isComposing: true }, { keyCode: 229 }, { repeat: true }]) { f.key('Enter', options, allDay); await flush(); assert.equal(allDay.checked, false) }
  f.key('Enter', {}, allDay); await flush(); assert.equal(allDay.checked, true); assert.equal(date.type, 'date')
  assert.equal(f.events.filter(event => event.kind === 'action').length, 0)
  const before = f.events.filter(event => event.kind === 'fieldChanged').length
  f.key('Enter', { repeat: true }, allDay); await flush(); assert.equal(f.events.filter(event => event.kind === 'fieldChanged').length, before)
  f.key('Tab'); assert.equal(f.document.activeElement, next); f.key('Tab', { shiftKey: true }); assert.equal(f.document.activeElement, allDay)
  f.key('ArrowDown'); assert.equal(f.document.activeElement, next); f.key('ArrowUp'); assert.equal(f.document.activeElement, expression)
  f.key('Tab'); assert.equal(f.document.activeElement, calendar); f.key('Tab'); assert.equal(f.document.activeElement, allDay)
  f.key('Enter', { ctrlKey: true }, allDay); await flush(); assert.equal(f.events.filter(event => event.kind === 'action').length, 1)
})

test('changing picker modes with an invalid full-day draft keeps a visible repairable error', async t => {
  const previous = process.env.TZ; process.env.TZ = 'Pacific/Apia'
  try {
    let f!: Awaited<ReturnType<typeof actionPanelFixture>>
    f = await actionPanelFixture(t, form(null), async event => { if (event.kind === 'fieldChanged') f.emit(form(event.value as string | null)) })
    const date = f.document.querySelector<HTMLInputElement>('input[aria-label="When"]')!, allDay = f.document.querySelector<HTMLInputElement>('input[aria-label="All Day for When"]')!
    allDay.click(); date.value = '2011-12-30'; date.dispatchEvent(new f.dom.window.Event('input', { bubbles: true })); await flush()
    assert.equal(date.getAttribute('aria-invalid'), 'true'); assert.equal(f.events.filter(event => event.kind === 'fieldChanged').length, 0)
    f.emit(form(null, { dateType: 'date' }))
    assert.doesNotThrow(() => f.emit(form(null)))
    assert.equal(date.type, 'datetime-local'); assert.equal(date.getAttribute('aria-invalid'), 'true'); assert.match(f.document.body.textContent!, /Re-enter/)
    date.value = '2011-12-31T00:00'; date.dispatchEvent(new f.dom.window.Event('input', { bubbles: true })); await flush()
    assert.equal(date.getAttribute('aria-invalid'), 'false'); assert.equal(f.events.filter(event => event.kind === 'fieldChanged').at(-1)?.value, '2011-12-30T10:00:00.000Z')
  } finally { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous }
})

test('a pending day-mode edit survives older echoes and a later timed edit retains its own intent', async t => {
  let release!: () => void, first = true
  const gate = new Promise<void>(resolve => { release = resolve })
  let f!: Awaited<ReturnType<typeof actionPanelFixture>>
  f = await actionPanelFixture(t, form('2026-10-22T12:34:56.789Z'), async event => {
    if (event.kind !== 'fieldChanged') return
    if (first) { first = false; await gate }
    f.emit(form(event.value as string | null))
  })
  t.after(() => release())
  const date = f.document.querySelector<HTMLInputElement>('input[aria-label="When"]')!, allDay = f.document.querySelector<HTMLInputElement>('input[aria-label="All Day for When"]')!
  allDay.click(); await flush(); f.emit(form('2026-10-22T12:34:56.789Z', { info: 'Old echo' }))
  assert.equal(allDay.checked, true); assert.equal(date.type, 'date')
  allDay.click(); assert.equal(allDay.checked, false); assert.equal(date.type, 'datetime-local')
  date.value = '2026-10-23T10:11:12.123'; date.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  f.emit(form('2026-10-22')); assert.equal(allDay.checked, false); assert.equal(date.value, '2026-10-23T10:11:12.123')
  release(); await flush(); await flush()
  assert.equal(allDay.checked, false); assert.equal(date.type, 'datetime-local'); assert.equal(date.value, '2026-10-23T10:11:12.123')
  assert.equal(f.events.filter(event => event.kind === 'fieldChanged').length, 3)
})

test('date actions keep All Day as a draft, respect exact bounds and retire old choices on Cancel', async t => {
  const previous = process.env.TZ; process.env.TZ = 'UTC'
  try {
    const f = await actionPanelFixture(t, detail(action('date', 'Choose a Date', { pickDateType: 'date_time', min: '2026-10-22T12:00:00.000Z', max: '2026-10-23T12:00:00.000Z' })))
    const button = (title: string) => [...f.document.querySelectorAll<HTMLButtonElement>('button')].find(control => control.textContent === title && !control.closest('[hidden], [inert], [aria-hidden="true"]'))!
    button('Choose a Date').click(); await flush()
    const group = f.document.querySelector<HTMLElement>('[data-date-action-picker]')!, date = group.querySelector<HTMLInputElement>('input[aria-label="Date and Time"]')!, allDay = group.querySelector<HTMLInputElement>('input[aria-label="All Day"]')!
    date.value = '2026-10-22T15:00'; date.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    allDay.focus(); f.key('Enter', {}, allDay); assert.equal(date.type, 'date'); assert.equal(date.value, '2026-10-22'); assert.equal(button('Apply Date').disabled, true); assert.match(group.textContent!, /outside the allowed range/)
    assert.equal(f.events.filter(event => event.kind === 'datePicked').length, 0)
    date.value = '2026-10-23'; date.dispatchEvent(new f.dom.window.Event('input', { bubbles: true })); assert.equal(button('Apply Date').disabled, false)
    const oldApply = button('Apply Date'); button('Cancel').click(); allDay.click(); oldApply.click(); await flush()
    assert.equal(f.events.filter(event => event.kind === 'datePicked').length, 0); assert.equal(group.isConnected, false)
    button('Choose a Date').click(); await flush(); const fresh = f.document.querySelector<HTMLElement>('[data-date-action-picker]')!, freshDate = fresh.querySelector<HTMLInputElement>('input[aria-label="Date and Time"]')!, freshAllDay = fresh.querySelector<HTMLInputElement>('input[aria-label="All Day"]')!
    freshAllDay.click(); freshDate.value = '2026-10-23'; freshDate.dispatchEvent(new f.dom.window.Event('input', { bubbles: true })); button('Apply Date').click(); await flush()
    assert.equal(f.events.filter(event => event.kind === 'datePicked').at(-1)?.value, '2026-10-23')
  } finally { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous }
})

test('All Day cannot bypass timed bounds and a repaired timed draft can continue', async t => {
  const previous = process.env.TZ; process.env.TZ = 'UTC'
  try {
    let f!: Awaited<ReturnType<typeof actionPanelFixture>>
    const limits = { min: '2026-10-22T12:00:00.000Z', max: '2026-10-23T12:00:00.000Z' }
    f = await actionPanelFixture(t, form('2026-10-22T15:00:00.000Z', limits), async event => { if (event.kind === 'fieldChanged') f.emit(form(event.value as string | null, limits)) })
    const date = f.document.querySelector<HTMLInputElement>('input[aria-label="When"]')!, allDay = f.document.querySelector<HTMLInputElement>('input[aria-label="All Day for When"]')!
    allDay.click(); await flush(); assert.equal(date.getAttribute('aria-invalid'), 'true'); assert.match(f.document.body.textContent!, /outside the allowed range/)
    assert.equal(f.events.filter(event => event.kind === 'fieldChanged').length, 0)
    allDay.click(); await flush(); assert.equal(date.type, 'datetime-local'); assert.equal(date.getAttribute('aria-invalid'), 'true')
    date.value = '2026-10-22T16:00'; date.dispatchEvent(new f.dom.window.Event('input', { bubbles: true })); await flush()
    assert.equal(date.getAttribute('aria-invalid'), 'false'); assert.equal(f.events.filter(event => event.kind === 'fieldChanged').at(-1)?.value, '2026-10-22T16:00:00.000Z')
  } finally { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous }
})

test('pending actions, replaced fields and disposed views refuse old All Day controls', async t => {
  const f = await actionPanelFixture(t, form('2026-10-22T12:00:00.000Z'), async () => {})
  const date = f.document.querySelector<HTMLInputElement>('input[aria-label="When"]')!, old = f.document.querySelector<HTMLInputElement>('input[aria-label="All Day for When"]')!
  f.emit(form('2026-10-22T12:00:00.000Z', { fieldEventId: 'replacement' }))
  const current = f.document.querySelector<HTMLInputElement>('input[aria-label="All Day for When"]')!
  assert.notEqual(current, old); const before = f.events.length
  old.click(); await flush(); assert.equal(f.events.length, before); assert.equal(date.type, 'datetime-local'); assert.equal(current.checked, false)
  const submit = f.document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="submit"]')!; submit.click(); await flush()
  assert.equal(current.disabled, true); const pending = f.events.length
  current.checked = true; current.dispatchEvent(new f.dom.window.Event('change', { bubbles: true })); await flush(); assert.equal(f.events.length, pending); assert.equal(current.checked, false)
  f.outcome('submit'); await flush(); assert.equal(current.disabled, false)
  f.view.dispose(); const disposed = f.events.length
  current.click(); await flush(); assert.equal(f.events.length, disposed); assert.equal(current.checked, false)
})

test('production CSS keeps date popup surfaces and selection states visible without a skin', async t => {
  const build = readFileSync(resolve('scripts/build.mjs'), 'utf8')
  const source = build.match(/const launcherTailwindCss = await buildTailwindCss\(root, (\[[\s\S]*?\])\)/)?.[1]
  assert.ok(source)
  const sources = [...source.matchAll(/pattern: '([^']+)'/g)].map(match => ({ base: resolve('.'), negated: false, pattern: match[1]! }))
  const files = new Set<string>(), css = await buildTailwindCss(resolve('.'), sources, event => { if (event.kind === 'scanner') for (const file of event.files) files.add(file) })
  assert.ok(files.has(resolve('src/launcher-user-raycast-fields.ts')))
  assert.ok(files.has(resolve('src/user-raycast-date-renderer.ts')), 'Production scans the shared date expression control')
  assert.ok(files.has(resolve('src/user-raycast-calendar-renderer.ts')), 'Production scans the shared calendar grid')
  assert.ok(/\.accent-primary\{accent-color:/.test(css), 'Production emits the shared checkbox accent')
  assert.ok(css.includes('.focus-visible\\:outline-foreground'), 'Production emits the semantic foreground focus outline')
  assert.ok(css.includes('.focus-within\\:outline-foreground'), 'Production emits the primary date box focus outline')
  assert.ok(/\.hidden\{display:none\}/.test(css), 'Production emits the closed popup state')
  const f = await actionPanelFixture(t, form('2026-10-22', { dateType: 'date' }))
  const style = f.document.createElement('style'); style.textContent = css.match(/\.flex\{[^}]+\}/)?.[0] ?? ''; assert.ok(style.textContent); f.document.head.append(style)
  const hidden = f.document.querySelector<HTMLInputElement>('input[aria-label="All Day for When"]')!.closest('label')!
  assert.equal(hidden.hidden, true); assert.equal(f.dom.window.getComputedStyle(hidden).display, 'none')
  const query = f.document.querySelector<HTMLInputElement>('[aria-label="When Date Expression"]')!
  query.click()
  const popup = f.document.querySelector<HTMLElement>('[data-slot="date-suggestions"]')!
  assert.equal(popup.hidden, false); assert.equal(popup.classList.contains('flex'), true)
  const popupBackground = 'bg-[var(--dsw-alias-bg-overlay,var(--dsw-alias-bg-layer-1,Canvas))]'
  assert.ok(popup.classList.contains(popupBackground), 'Suggestions need an opaque system surface when no skin is active')
  assert.match(css, /background-color:var\(--dsw-alias-bg-overlay,var\(--dsw-alias-bg-layer-1,canvas\)\)/iu)
  const highlight = 'launcher-date-choice-highlight'
  const activeChoice = () => f.document.getElementById(query.getAttribute('aria-activedescendant')!)!
  const first = activeChoice()
  assert.ok(first.classList.contains(highlight), 'The active suggestion needs a visible highlight when no skin is active')
  f.key('ArrowDown', {}, query)
  assert.notEqual(activeChoice(), first)
  assert.ok(activeChoice().classList.contains(highlight))
  assert.equal(first.classList.contains(highlight), false)
  assert.ok(/\.launcher-date-choice-highlight\{background-color:var\(--dsw-alias-bg-layer-3,color-mix\(in srgb,\s*CanvasText 16%,\s*Canvas\)\)\}/u.test(css),
    'Production emits a system-color highlight when the skin layer is absent')
  f.document.querySelector<HTMLButtonElement>('[aria-label="Show Calendar for When"]')!.click()
  assert.equal(popup.hidden, true); assert.equal(popup.classList.contains('hidden'), true); assert.equal(popup.classList.contains('flex'), false)
  const calendar = f.document.querySelector<HTMLElement>('[data-slot="date-calendar"]')!.parentElement!
  assert.equal(calendar.hidden, false)
  assert.ok(calendar.classList.contains(popupBackground), 'The calendar needs the same surface as suggestions')
  f.key('ArrowRight', {}, query)
  const selectedDay = calendar.querySelector<HTMLElement>('[aria-selected="true"]')!
  assert.notEqual(selectedDay, activeChoice())
  assert.ok(selectedDay.querySelector('button')!.classList.contains(highlight), 'The selected day needs a fill separate from the keyboard cursor')
  assert.equal(activeChoice().querySelector('button')!.classList.contains(highlight), false)
  f.emit(detail(action('date', 'Choose a Day', { pickDateType: 'date' })))
  f.document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="date"]')!.click(); await flush()
  const actionHidden = f.document.querySelector<HTMLInputElement>('[data-date-action-picker] input[aria-label="All Day"]')!.closest('label')!
  assert.equal(actionHidden.hidden, true); assert.equal(f.dom.window.getComputedStyle(actionHidden).display, 'none')
})

test('leaving All Day chooses the first valid local time of a day with a skipped midnight on both surfaces', async t => {
  const previous = process.env.TZ; process.env.TZ = 'America/Sao_Paulo'
  try {
    let f!: Awaited<ReturnType<typeof actionPanelFixture>>
    f = await actionPanelFixture(t, form('2018-11-04'), async event => { if (event.kind === 'fieldChanged') f.emit(form(event.value as string | null)); if (event.kind === 'datePicked') f.outcome(String(event.eventId)) })
    const date = f.document.querySelector<HTMLInputElement>('input[aria-label="When"]')!, allDay = f.document.querySelector<HTMLInputElement>('input[aria-label="All Day for When"]')!
    allDay.click(); await flush()
    assert.equal(date.value, '2018-11-04T01:00'); assert.equal(date.getAttribute('aria-invalid'), 'false')
    assert.equal(f.events.filter(event => event.kind === 'fieldChanged').at(-1)?.value, '2018-11-04T03:00:00.000Z')
    f.emit(detail(action('date', 'Choose a Date', { pickDateType: 'date_time' })))
    f.document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="date"]')!.click(); await flush()
    const group = f.document.querySelector<HTMLElement>('[data-date-action-picker]')!, actionDate = group.querySelector<HTMLInputElement>('input[aria-label="Date and Time"]')!, choice = group.querySelector<HTMLInputElement>('input[aria-label="All Day"]')!
    choice.click(); actionDate.value = '2018-11-04'; actionDate.dispatchEvent(new f.dom.window.Event('input', { bubbles: true })); choice.click()
    assert.equal(actionDate.value, '2018-11-04T01:00'); assert.equal(actionDate.getAttribute('aria-invalid'), 'false')
    const apply = [...group.querySelectorAll<HTMLButtonElement>('button')].find(control => control.textContent === 'Apply Date')!
    assert.equal(apply.disabled, false); apply.click(); await flush(); assert.equal(f.events.filter(event => event.kind === 'datePicked').at(-1)?.value, '2018-11-04T03:00:00.000Z')
  } finally { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous }
})

test('All Day retains native calendar years beyond 9999 and converts them back to exact timed instants', async t => {
  const previous = process.env.TZ; process.env.TZ = 'UTC'
  try {
    let f!: Awaited<ReturnType<typeof actionPanelFixture>>
    f = await actionPanelFixture(t, form('+010000-01-01T12:34:56.789Z'), async event => { if (event.kind === 'fieldChanged') f.emit(form(event.value as string | null)) })
    const date = f.document.querySelector<HTMLInputElement>('input[aria-label="When"]')!, allDay = f.document.querySelector<HTMLInputElement>('input[aria-label="All Day for When"]')!
    allDay.click(); await flush(); assert.equal(date.type, 'date'); assert.equal(date.value, '10000-01-01'); assert.equal(date.getAttribute('aria-invalid'), 'false')
    assert.equal(f.events.filter(event => event.kind === 'fieldChanged').at(-1)?.value, '10000-01-01')
    allDay.click(); await flush(); assert.equal(date.value, '10000-01-01T00:00'); assert.equal(f.events.filter(event => event.kind === 'fieldChanged').at(-1)?.value, '+010000-01-01T00:00:00.000Z')
    f.emit(detail(action('date', 'Choose a Date', { pickDateType: 'date_time' })))
    f.document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="date"]')!.click(); await flush()
    const group = f.document.querySelector<HTMLElement>('[data-date-action-picker]')!, actionDate = group.querySelector<HTMLInputElement>('input[aria-label="Date and Time"]')!, choice = group.querySelector<HTMLInputElement>('input[aria-label="All Day"]')!
    choice.click(); actionDate.value = '10000-01-01'; actionDate.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    const apply = [...group.querySelectorAll<HTMLButtonElement>('button')].find(control => control.textContent === 'Apply Date')!
    assert.equal(apply.disabled, false); apply.click(); await flush(); assert.equal(f.events.filter(event => event.kind === 'datePicked').at(-1)?.value, '10000-01-01')
  } finally { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous }
})
