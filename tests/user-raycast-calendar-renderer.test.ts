import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { action, actionPanelFixture, detail, flush } from './fixtures/user-raycast-action-panel.ts'
import type { UserRaycastFieldNode as Node } from '../src/launcher-user-raycast-fields.ts'

const form = (value: string | null, props: Node['props'] = {}): Node => ({ type: 'raycast-form', props: { formId: 'calendar-form' }, children: [
  { type: 'raycast-text-field', props: { id: 'when', title: 'When', fieldKind: 'date', dateType: 'date', fieldEventId: 'when', focusRequest: 0, value, ...props }, children: [] },
  action('submit', 'Submit Dates', { submitForm: true }),
] })
type Fixture = Awaited<ReturnType<typeof actionPanelFixture>>
const now = () => Date.parse('2026-10-19T10:35:15.123Z')
function zone(t: TestContext, name = 'UTC'): void {
  const previous = process.env.TZ; process.env.TZ = name
  t.after(() => { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous })
}
const expression = (f: Fixture, label = 'When') => f.document.querySelector<HTMLInputElement>(`[aria-label="${label} Date Expression"]`)!
const open = (f: Fixture, label = 'When') => { f.document.querySelector<HTMLButtonElement>(`[aria-label="Show Calendar for ${label}"]`)!.click(); return f.document.querySelector<HTMLElement>(`[role="grid"][aria-label="${label} Calendar"]`)! }
const dayLabel = (value: string) => new Intl.DateTimeFormat(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', calendar: 'gregory', timeZone: 'UTC' }).format(new Date(value+'T00:00:00.000Z'))
const day = (grid: HTMLElement, value: string) => grid.querySelector<HTMLButtonElement>(`td[aria-label="${dayLabel(value)}"] button`)!
const cursor = (f: Fixture, label = 'When') => f.document.getElementById(expression(f, label).getAttribute('aria-activedescendant')!)!
const changes = (f: Fixture) => f.events.filter(event => ['fieldChanged', 'datePicked', 'action'].includes(String(event.kind)))

test('a Form Calendar shows the selected month and chooses a day through the owned field event', async t => {
  const previous = process.env.TZ; process.env.TZ = 'UTC'
  t.after(() => { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous })
  let f!: Awaited<ReturnType<typeof actionPanelFixture>>
  f = await actionPanelFixture(t, form('2026-10-20'), async event => { if (event.kind === 'fieldChanged') f.emit(form(event.value as string | null)) }, { dateNow: () => Date.parse('2026-10-19T10:35:15.123Z') })
  const trigger = f.document.querySelector<HTMLButtonElement>('[aria-label="Show Calendar for When"]')!
  trigger.click()
  const grid = f.document.querySelector<HTMLElement>('[role="grid"][aria-label="When Calendar"]')
  assert.ok(grid, 'Calendar offers a feature-drawn day grid')
  assert.equal(grid.querySelector('[aria-selected="true"]')?.textContent, '20')
  const day = [...grid.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === '22')!
  assert.ok(day); day.click(); await flush()
  assert.equal(f.events.filter(event => event.kind === 'fieldChanged').at(-1)?.value, '2026-10-22')
  assert.equal(f.document.querySelector<HTMLInputElement>('[aria-label="When Date Expression"]'), f.document.activeElement)
  assert.equal(trigger.getAttribute('aria-expanded'), 'false')
})

test('Calendar navigation keeps the current value until a deliberate keyboard choice', async t => {
  zone(t)
  const f = await actionPanelFixture(t, form('2026-10-31'), undefined, { dateNow: now }), grid = open(f), input = expression(f)
  assert.equal(f.document.activeElement, input); assert.equal(input.getAttribute('aria-haspopup'), 'grid'); assert.equal(input.getAttribute('aria-controls'), grid.id)
  assert.equal(grid.querySelectorAll('tbody tr').length, 6); assert.equal(grid.querySelectorAll('td').length, 42)
  assert.equal(grid.querySelector('[aria-current="date"]')?.getAttribute('aria-label'), dayLabel('2026-10-19'))
  assert.ok([...grid.querySelectorAll('th')].every(th => th.getAttribute('abbr')))
  const move = (key: string, value: string, options: KeyboardEventInit = {}) => { assert.equal(f.key(key, options).defaultPrevented, true); assert.equal(cursor(f).getAttribute('aria-label'), dayLabel(value)) }
  move('PageDown', '2026-11-30'); move('PageDown', '2027-11-30', { shiftKey: true }); move('PageUp', '2026-11-30', { shiftKey: true }); move('PageUp', '2026-10-30')
  move('ArrowRight', '2026-10-31'); move('ArrowDown', '2026-11-07'); move('ArrowLeft', '2026-11-06'); move('ArrowUp', '2026-10-30')
  f.key('Home'); assert.equal(cursor(f), cursor(f).parentElement!.firstElementChild)
  f.key('End'); assert.equal(cursor(f), cursor(f).parentElement!.lastElementChild)
  assert.equal(changes(f).length, 0); assert.equal(grid.querySelector('[aria-selected="true"]')?.getAttribute('aria-label'), dayLabel('2026-10-31'))
  f.key('Enter', { repeat: true }); await flush(); assert.equal(changes(f).length, 0)
  const chosen = cursor(f).getAttribute('aria-label'); f.key('Enter'); await flush()
  const event = f.events.find(event => event.kind === 'fieldChanged')!; assert.ok(event); assert.equal(dayLabel(event.value as string), chosen)
})

test('month buttons preserve typing focus and pending actions revoke open Calendar controls', async t => {
  zone(t)
  const f = await actionPanelFixture(t, form('2026-10-31'), async () => {}, { dateNow: now }), grid = open(f), input = expression(f), old = day(grid, '2026-10-22')
  grid.parentElement!.querySelector<HTMLButtonElement>('[aria-label="Next Month"]')!.click()
  assert.equal(cursor(f).getAttribute('aria-label'), dayLabel('2026-11-30')); assert.equal(f.document.activeElement, input)
  grid.parentElement!.querySelector<HTMLButtonElement>('[aria-label="Previous Month"]')!.click()
  assert.equal(cursor(f).getAttribute('aria-label'), dayLabel('2026-10-30')); old.click(); await flush(); assert.equal(changes(f).length, 0)
  f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="submit"]')!.click(); await flush()
  assert.equal(input.disabled, true); assert.equal(input.getAttribute('aria-expanded'), 'false')
  const before = changes(f).length; day(grid, '2026-10-22').click(); f.key('Enter', {}, input); await flush(); assert.equal(changes(f).length, before)
  f.outcome('submit'); await flush(); assert.equal(input.disabled, false); assert.ok(open(f))
})

test('Escape, Tab, outside focus, scrolling and disposal close Calendar and revoke its previous days', async t => {
  zone(t)
  const content = form('2026-10-20'); content.children.splice(1, 0, { type: 'raycast-text-field', props: { id: 'next', title: 'Next Field', fieldKind: 'text', fieldEventId: 'next', focusRequest: 0, value: '' }, children: [] })
  const f = await actionPanelFixture(t, content, undefined, { dateNow: now }), input = expression(f)
  const revoked: HTMLButtonElement[] = []
  let grid = open(f); revoked.push(day(grid, '2026-10-22')); f.key('Escape')
  assert.equal(input.getAttribute('aria-expanded'), 'false'); assert.equal(input.hasAttribute('aria-activedescendant'), false); assert.equal(f.document.activeElement, input)
  grid = open(f); revoked.push(day(grid, '2026-10-22')); f.key('Tab')
  assert.equal(input.getAttribute('aria-expanded'), 'false'); assert.equal(f.document.activeElement?.getAttribute('aria-label'), 'Show Calendar for When')
  grid = open(f); revoked.push(day(grid, '2026-10-22')); f.document.querySelector<HTMLInputElement>('[aria-label="Next Field"]')!.focus()
  assert.equal(input.getAttribute('aria-expanded'), 'false')
  grid = open(f); revoked.push(day(grid, '2026-10-22')); grid.dispatchEvent(new f.dom.window.Event('scroll'))
  assert.equal(input.getAttribute('aria-expanded'), 'true', 'scrolling within Calendar stays open')
  f.document.dispatchEvent(new f.dom.window.Event('scroll')); assert.equal(input.getAttribute('aria-expanded'), 'false')
  grid = open(f); revoked.push(day(grid, '2026-10-22')); f.view.dispose()
  const before = changes(f).length; for (const button of revoked) button.click(); await flush(); assert.equal(changes(f).length, before)
})

test('Calendar repaints current bounds, ignores old rows, and follows external value changes', async t => {
  zone(t)
  let f!: Fixture
  f = await actionPanelFixture(t, form('2026-10-20', { min: '2026-10-20', max: '2026-10-22' }), async event => { if (event.kind === 'fieldChanged') f.emit(form(event.value as string, { min: '2026-10-20', max: '2026-10-22' })) }, { dateNow: now })
  const grid = open(f), oldDay = day(grid, '2026-10-22')
  assert.equal(day(grid, '2026-10-19').disabled, true); assert.equal(day(grid, '2026-10-20').disabled, false); assert.equal(day(grid, '2026-10-22').disabled, false); assert.equal(day(grid, '2026-10-23').disabled, true)
  f.key('PageDown'); f.emit(form('2026-10-20', { info: 'Unrelated update', min: '2026-10-20', max: '2026-10-22' }))
  assert.equal(cursor(f).getAttribute('aria-label'), dayLabel('2026-11-20'), 'an unchanged value preserves the browsed month')
  f.emit(form('2026-10-20', { min: '2026-10-20', max: '2026-10-21' })); oldDay.click(); await flush(); assert.equal(changes(f).length, 0)
  f.key('PageUp'); assert.equal(day(grid, '2026-10-22').disabled, true); day(grid, '2026-10-22').click(); await flush(); assert.equal(changes(f).length, 0)
  f.emit(form('2026-12-25')); assert.equal(cursor(f).getAttribute('aria-label'), dayLabel('2026-12-25')); assert.equal(grid.querySelector('[aria-selected="true"]')?.getAttribute('aria-label'), dayLabel('2026-12-25'))
  const retired = day(grid, '2026-12-26'); f.emit(form('2026-12-25', { resetRequest: 1 })); assert.equal(expression(f).getAttribute('aria-expanded'), 'false'); retired.click(); await flush(); assert.equal(changes(f).length, 0)
  open(f); f.emit(form('2026-12-25', { fieldEventId: 'new-owner' })); retired.click(); await flush(); assert.equal(changes(f).length, 0)
})

test('a Calendar range error clears when current bounds admit the highlighted day', async t => {
  zone(t)
  const f = await actionPanelFixture(t, form('2026-10-20', { max: '2026-10-22' }), undefined, { dateNow: now }), grid = open(f)
  f.key('PageDown'); f.key('Enter'); await flush()
  const status = grid.parentElement!.querySelector<HTMLElement>('[role="status"]')!
  assert.equal(status.hidden, false); assert.equal(cursor(f).getAttribute('aria-disabled'), 'true')
  f.emit(form('2026-10-20', { max: '2026-11-30' })); assert.equal(cursor(f).getAttribute('aria-disabled'), 'false'); assert.equal(status.hidden, true)
  assert.equal(changes(f).length, 0)
})

test('Calendar honors empty All Day intent and preserves exact timed clocks and repeated hours', async t => {
  zone(t, 'America/New_York')
  let f!: Fixture
  const props = { dateType: 'date_time' }
  f = await actionPanelFixture(t, form('2024-11-03T06:30:15.123Z', props), async event => { if (event.kind === 'fieldChanged') f.emit(form(event.value as string | null, props)) }, { dateNow: () => Date.parse('2024-11-02T14:00:00.000Z') })
  day(open(f), '2024-11-03').click(); await flush(); assert.equal(f.events.filter(event => event.kind === 'fieldChanged').at(-1)?.value, '2024-11-03T06:30:15.123Z')
  day(open(f), '2024-11-04').click(); await flush(); assert.equal(f.events.filter(event => event.kind === 'fieldChanged').at(-1)?.value, '2024-11-04T06:30:15.123Z')
  f.emit(form(null, props)); const allDay = f.document.querySelector<HTMLInputElement>('[aria-label="All Day for When"]')!; allDay.click(); await flush()
  const grid = open(f); day(grid, '2024-11-05').click(); await flush(); assert.equal(f.events.filter(event => event.kind === 'fieldChanged').at(-1)?.value, '2024-11-05')
  assert.equal(allDay.checked, true)
})

test('Calendar disables nonexistent local times and skipped whole days', async t => {
  zone(t, 'America/New_York')
  const f = await actionPanelFixture(t, form('2024-03-09T07:30:00.456Z', { dateType: 'date_time' }), undefined, { dateNow: () => Date.parse('2024-03-09T12:00:00.000Z') })
  let grid = open(f); assert.equal(day(grid, '2024-03-10').disabled, true); assert.equal(day(grid, '2024-03-11').disabled, false)
  day(grid, '2024-03-10').click(); f.key('ArrowRight'); assert.equal(cursor(f).getAttribute('aria-disabled'), 'true'); f.key('Enter'); await flush(); assert.equal(changes(f).length, 0); assert.match(grid.parentElement!.textContent!, /unavailable at the selected time/)
  process.env.TZ = 'Pacific/Apia'; f.emit(form('2011-12-29')); grid = open(f); assert.equal(day(grid, '2011-12-30').disabled, true); day(grid, '2011-12-30').click(); await flush(); assert.equal(changes(f).length, 0)
})

test('Calendar ignores composing, modified and unfocused keys; typing returns to date expressions', async t => {
  zone(t)
  const f = await actionPanelFixture(t, form('2026-10-20'), undefined, { dateNow: now }), grid = open(f), input = expression(f)
  for (const options of [{ isComposing: true }, { keyCode: 229 }, { ctrlKey: true }, { metaKey: true }, { altKey: true }, { shiftKey: true }]) { f.key('ArrowRight', options); assert.equal(cursor(f).getAttribute('aria-label'), dayLabel('2026-10-20')) }
  f.key('Enter', { repeat: true }); await flush(); assert.equal(changes(f).length, 0)
  input.value = 'tomorrow'; input.dispatchEvent(new f.dom.window.InputEvent('input', { bubbles: true })); assert.equal(input.getAttribute('aria-haspopup'), 'listbox'); assert.equal(grid.closest('[hidden]') !== null, true)
  f.key('Enter'); await flush(); assert.equal(f.events.filter(event => event.kind === 'fieldChanged').at(-1)?.value, '2026-10-20')
})

test('PickDate Calendar uses the current action once and Escape first closes just its calendar', async t => {
  zone(t)
  const f = await actionPanelFixture(t, detail(action('pick', 'Pick a Date', { pickDateType: 'date_time' })), undefined, { dateNow: now })
  const activate = async () => { f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="pick"]')!.click(); await flush(); return f.document.querySelector<HTMLElement>('[data-date-action-picker]')! }
  let group = await activate(), grid = open(f, 'Date and Time'), input = expression(f, 'Date and Time'), old = day(grid, '2026-10-22')
  f.key('Escape'); assert.equal(group.isConnected, true); assert.equal(input.getAttribute('aria-expanded'), 'false'); old.click(); await flush(); assert.equal(f.events.length, 0)
  grid = open(f, 'Date and Time'); f.key('Escape', { keyCode: 229 }); assert.equal(group.isConnected, true, 'a composing Escape cannot dismiss the outer picker')
  f.key('Escape'); f.key('Escape'); assert.equal(group.isConnected, false)
  group = await activate(); grid = open(f, 'Date and Time'); old = day(grid, '2026-10-22'); old.click(); await flush(); assert.equal(group.isConnected, false)
  assert.equal(f.events.filter(event => event.kind === 'datePicked').at(-1)?.value, '2026-10-22T10:35:15.123Z'); const before = f.events.length; old.click(); await flush(); assert.equal(f.events.length, before)
  group = await activate(); grid = open(f, 'Date and Time'); old = day(grid, '2026-10-22'); f.emit(detail(action('pick', 'Pick a Date', { pickDateType: 'date_time' }))); old.click(); await flush(); assert.equal(f.events.length, before)
})


test('a Form keeps keyboard focus on the current PickDate action after its callback', async t => {
  zone(t)
  const content = form('2026-10-20')
  content.children.push(action('pick-form-date', 'Pick Form Date', { pickDateType: 'date_time' }))
  const f = await actionPanelFixture(t, content, async () => {}, { dateNow: now })
  const trigger = () => f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="pick-form-date"]')!
  const original = trigger()
  original.click()
  const grid = open(f, 'Date and Time')
  day(grid, '2026-10-22').click()
  await flush()
  assert.equal(changes(f).length, 1)
  assert.equal(changes(f)[0]?.kind, 'datePicked')

  f.emit(content)
  const replacement = trigger()
  assert.notEqual(replacement, original)
  f.outcome('pick-form-date')
  await flush()

  assert.equal(replacement.disabled, false)
  assert.ok(f.document.activeElement === replacement, 'The current action must regain focus after the picker closes and the callback settles')
  f.key('Escape')
  await flush()
  assert.equal(f.closed(), 1, 'Escape still returns to the launcher from the focused form')
})



test('settling a Form date action respects a changed action or newer focus', async t => {
  for (const scenario of ['action removed', 'focus moved'] as const) {
    await t.test(scenario, async subtest => {
      zone(subtest)
      const content = form('2026-10-20')
      content.children.push(action('pick-form-date', 'Pick Form Date', { pickDateType: 'date_time' }))
      const f = await actionPanelFixture(subtest, content, async () => {}, { dateNow: now })
      f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="pick-form-date"]')!.click()
      day(open(f, 'Date and Time'), '2026-10-22').click()
      await flush()

      const back = Array.from(f.document.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent === 'Back to Search')!
      if (scenario === 'focus moved') back.focus()
      f.emit(scenario === 'action removed' ? form('2026-10-20') : content)
      f.outcome('pick-form-date')
      await flush()

      const expected = scenario === 'action removed' ? expression(f) : back
      assert.ok(f.document.activeElement === expected)
      assert.equal(changes(f).length, 1)
    })
  }
})

for (const dateType of ['date', 'date_time'] as const) {
  for (const inline of [false, true]) test('empty Calendar separates today and keyboard focus from selection in ' + (inline ? 'PickDate' : 'Form') + ' ' + dateType, async t => {
    zone(t)
    const content = inline ? detail(action('pick', 'Pick a Date', { pickDateType: dateType })) : form(null, { dateType })
    const f = await actionPanelFixture(t, content, undefined, { dateNow: now })
    if (inline) { f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="pick"]')!.click(); await flush() }
    const label = inline ? dateType === 'date' ? 'Date' : 'Date and Time' : 'When'
    const grid = open(f, label)
    assert.equal(cursor(f, label).getAttribute('aria-current'), 'date')
    assert.equal(grid.querySelectorAll('td[aria-selected="true"]').length, 0)
    assert.equal(grid.querySelector('.launcher-date-choice-highlight'), null)
    f.key('ArrowRight')
    assert.equal(cursor(f, label).getAttribute('aria-label'), dayLabel('2026-10-20'))
    assert.equal(grid.querySelector('[aria-current="date"]')?.getAttribute('aria-label'), dayLabel('2026-10-19'))
    assert.equal(grid.querySelectorAll('td[aria-selected="true"]').length, 0)
    assert.deepEqual(changes(f), [])
    f.key('Enter'); await flush()
    assert.deepEqual(changes(f).map(event => [event.kind, event.value]), [
      [inline ? 'datePicked' : 'fieldChanged', dateType === 'date' ? '2026-10-20' : '2026-10-20T10:35:15.123Z'],
    ])
  })
}

test('empty Calendar after clearing the current day removes only the selection', async t => {
  zone(t)
  const f = await actionPanelFixture(t, form('2026-10-19'), undefined, { dateNow: now })
  const grid = open(f)
  assert.equal(grid.querySelector('[aria-current="date"]')?.getAttribute('aria-selected'), 'true')
  assert.ok(day(grid, '2026-10-19').classList.contains('launcher-date-choice-highlight'))
  f.emit(form(null)); await flush()
  assert.equal(grid.querySelector('[aria-current="date"]')?.getAttribute('aria-selected'), 'false')
  assert.equal(grid.querySelector('.launcher-date-choice-highlight'), null)
  f.emit(form('2026-10-22')); await flush()
  assert.equal(grid.querySelector('[aria-selected="true"]')?.getAttribute('aria-label'), dayLabel('2026-10-22'))
  assert.ok(day(grid, '2026-10-22').classList.contains('launcher-date-choice-highlight'))
  assert.deepEqual(changes(f), [])
})

test('empty Calendar never selects an unavailable today while All Day is checked', async t => {
  zone(t)
  const f = await actionPanelFixture(t, form(null, { dateType: 'date_time', min: '2026-10-20T00:00:00.000Z' }), undefined, { dateNow: now })
  f.document.querySelector<HTMLInputElement>('[aria-label="All Day for When"]')!.click(); await flush()
  const grid = open(f)
  assert.equal(day(grid, '2026-10-19').disabled, true)
  assert.equal(grid.querySelectorAll('td[aria-selected="true"]').length, 0)
  f.key('Enter'); await flush(); assert.deepEqual(changes(f), [])
  f.key('ArrowRight'); f.key('Enter'); await flush()
  assert.deepEqual(changes(f).map(event => event.value), ['2026-10-20'])
})
