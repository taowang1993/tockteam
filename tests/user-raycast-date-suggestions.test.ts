import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test, type TestContext } from 'node:test'
import { createUserRaycastDateControl } from '../src/user-raycast-date-renderer.ts'
import { createUserRaycastLocalDateCalendar, type UserRaycastDateExpressionContext } from '../src/user-raycast-date-expression.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
type State = { now: number; type: 'date' | 'date_time'; min?: string; max?: string; current: boolean; disabled: boolean; value?: string | null }

function fixture(t: TestContext) {
  const previous = process.env.TZ
  process.env.TZ = 'UTC'
  const dom = new JSDOM('<!doctype html><html><body><div><input id="when" type="date"></div><button id="outside">Outside</button></body></html>')
  const document = dom.window.document as Document
  const input = document.querySelector<HTMLInputElement>('#when')!
  const state: State = { now: Date.parse('2026-10-19T10:35:15.123Z'), type: 'date_time', current: true, disabled: false }
  const chosen: Array<string | null> = []
  let changed = 0
  const context = (): UserRaycastDateExpressionContext => ({ now: state.now, calendar: createUserRaycastLocalDateCalendar('mdy'), type: state.type, ...(state.min === undefined ? {} : { min: state.min }), ...(state.max === undefined ? {} : { max: state.max }) })
  const date = createUserRaycastDateControl(document, input, { label: () => 'When', context, value: () => state.value ?? null, current: () => state.current, disabled: () => state.disabled, choose: value => { chosen.push(value); return true }, changed: () => { changed++ } })
  t.after(() => {
    date.dispose()
    dom.window.close()
    if (previous === undefined) delete process.env.TZ
    else process.env.TZ = previous
  })
  const rows = (): HTMLButtonElement[] => Array.from(document.querySelectorAll<HTMLButtonElement>('[data-date-suggestion]'))
  const row = (id: string): HTMLButtonElement | undefined => rows().find(button => button.dataset.dateSuggestion === id)
  const key = (key: string, options: KeyboardEventInit = {}): KeyboardEvent => {
    const event = new dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options })
    date.control.dispatchEvent(event)
    return event
  }
  return { dom, document, input, date, state, chosen, rows, row, key, get changed() { return changed } }
}

test('the closed date expression exposes its selected value without treating it as a draft', t => {
  const f = fixture(t)
  const control = f.date.control
  const instant = '2026-10-19T10:35:15.123Z'
  const formatted = new Intl.DateTimeFormat(undefined, {
    weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  }).format(new Date(instant))
  f.input.type = 'datetime-local'
  f.state.value = instant
  f.date.update()
  control.focus()
  assert.equal(control.value, formatted)
  assert.equal(f.date.error(), undefined)
  assert.equal(f.date.commit(), true)
  assert.equal(f.key('Escape').defaultPrevented, false)

  f.key('ArrowDown')
  assert.equal(control.value, '')
  assert.ok(f.row('tomorrow'), 'The selected date must not filter the suggestions')
  assert.equal(f.key('Escape').defaultPrevented, true)
  assert.equal(control.value, formatted)
  assert.equal(f.key('Tab').defaultPrevented, false)
  f.document.querySelector<HTMLButtonElement>('#outside')!.focus()
  assert.deepEqual(f.chosen, [])
  assert.equal(control.value, formatted)

  f.state.value = null
  f.date.update()
  assert.equal(control.value, '')
  assert.equal(control.placeholder, 'No Date')
})

test('closing empty date suggestions restores the existing selection', t => {
  const f = fixture(t)
  const control = f.date.control
  f.state.value = '2026-10-19'
  f.date.update()
  const selected = control.value
  assert.ok(selected)
  control.focus()
  const deletion = new f.dom.window.InputEvent('beforeinput', {
    inputType: 'deleteContentBackward', bubbles: true, cancelable: true,
  })
  assert.equal(control.dispatchEvent(deletion), false)
  assert.equal(control.value, selected)
  for (const text of ['tom', '']) {
    control.value = text
    control.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  }
  assert.equal(control.getAttribute('aria-expanded'), 'true')
  f.dom.window.dispatchEvent(new f.dom.window.Event('resize'))
  assert.equal(control.getAttribute('aria-expanded'), 'false')
  assert.equal(control.value, selected)
  assert.deepEqual(f.chosen, [])
})

test('presets stay ordered, range filtering updates rows, and replaced results cannot be replayed', t => {
  const f = fixture(t)
  f.date.control.focus()
  f.date.open()
  const weekdays = f.rows().slice(5)
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'long', timeZone: 'UTC' })
  assert.deepEqual(weekdays.map(button => button.firstElementChild?.textContent),
    ['2026-10-21', '2026-10-22', '2026-10-23', '2026-10-24'].map(day => weekday.format(new Date(day))))
  f.key('ArrowUp')
  assert.equal(f.date.control.getAttribute('aria-activedescendant'), weekdays.at(-1)!.id)
  f.key('Enter')
  assert.deepEqual(f.chosen, ['2026-10-24'])

  f.date.open()
  const staleNow = f.row('now')!

  f.state.min = '2026-10-20'; f.state.max = '2026-10-20'; f.date.update()
  assert.deepEqual(f.rows().map(button => button.dataset.dateSuggestion), ['none', 'tomorrow'])
  assert.equal(staleNow.isConnected, false)
  staleNow.click()
  assert.deepEqual(f.chosen, ['2026-10-24'])

  const staleTomorrow = f.row('tomorrow')!
  f.date.control.value = 'yesterday'
  f.date.control.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  assert.equal(staleTomorrow.isConnected, false)
  staleTomorrow.click()
  assert.deepEqual(f.chosen, ['2026-10-24'])
  assert.deepEqual(f.rows(), [])
})

test('the opened Now choice uses its captured clock until a new query opens a fresh snapshot', t => {
  const f = fixture(t), openedAt = f.state.now
  f.date.open()
  const oldNow = f.row('now')!
  f.state.now += 60 * 60 * 1000
  f.date.update()
  assert.equal(oldNow.isConnected, false)
  f.row('now')!.click()
  assert.deepEqual(f.chosen, [new Date(openedAt).toISOString()])

  f.date.open()
  f.row('now')!.click()
  assert.deepEqual(f.chosen, [new Date(openedAt).toISOString(), new Date(f.state.now).toISOString()])

  f.date.open()
  f.document.dispatchEvent(new f.dom.window.Event('scroll', { bubbles: true }))
  assert.equal(f.date.control.getAttribute('aria-expanded'), 'false')
  f.state.now += 60 * 60 * 1000
  f.date.open()
  f.row('now')!.click()
  assert.equal(f.chosen[2], new Date(f.state.now).toISOString(), 'reopening after dismissal captures the new clock')
})

test('keyboard interaction is focused, repeat-safe, and leaves composition or AltGraph input alone', t => {
  const f = fixture(t)
  const blurredEnter = f.key('Enter')
  assert.equal(blurredEnter.defaultPrevented, false)
  assert.equal(f.date.control.getAttribute('aria-expanded'), 'false')

  f.date.control.focus()
  const down = f.key('ArrowDown')
  assert.equal(down.defaultPrevented, true)
  assert.equal(f.date.control.getAttribute('aria-expanded'), 'true')
  const initial = f.date.control.getAttribute('aria-activedescendant')
  f.key('ArrowDown', { repeat: true })
  const highlighted = f.date.control.getAttribute('aria-activedescendant')
  assert.notEqual(highlighted, initial)
  const composing = f.key('Enter', { isComposing: true })
  assert.equal(composing.defaultPrevented, false)
  const legacyComposing = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
  Object.defineProperty(legacyComposing, 'keyCode', { value: 229 })
  f.date.control.dispatchEvent(legacyComposing)
  assert.equal(legacyComposing.defaultPrevented, false)
  assert.equal(f.date.control.getAttribute('aria-activedescendant'), highlighted)
  const altGraph = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
  Object.defineProperty(altGraph, 'getModifierState', { value: (name: string) => name === 'AltGraph' })
  f.date.control.dispatchEvent(altGraph)
  assert.equal(altGraph.defaultPrevented, false)
  assert.equal(f.date.control.getAttribute('aria-activedescendant'), highlighted)

  f.key('ArrowDown')
  f.key('ArrowDown')
  const repeatEnter = f.key('Enter', { repeat: true })
  assert.equal(repeatEnter.defaultPrevented, true)
  assert.deepEqual(f.chosen, [])
  const select = f.key('Enter')
  assert.equal(select.defaultPrevented, true)
  assert.deepEqual(f.chosen, ['2026-10-20'])
  assert.equal(f.date.control.getAttribute('aria-expanded'), 'false')
})

test('invalid expressions stay visible, valid expressions commit, and calendar and dismissal controls stay local', t => {
  const f = fixture(t)
  f.date.control.focus(); f.date.control.value = 'not a date'
  f.date.control.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  assert.match(f.date.error() ?? '', /Enter a date/)
  assert.equal(f.date.commit(), false)
  assert.equal(f.date.control.value, 'not a date')
  assert.deepEqual(f.chosen, [])

  f.date.control.value = 'tomorrow at 10am'
  f.date.control.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  assert.equal(f.date.error(), undefined)
  assert.equal(f.date.commit(), true)
  assert.deepEqual(f.chosen, ['2026-10-20T10:00:00.000Z'])

  f.date.open()
  const changed = f.changed
  f.document.querySelector<HTMLButtonElement>('button[aria-label^="Show Calendar"]')!.click()
  const editor = f.document.querySelector<HTMLElement>('[id$="-calendar"]')!
  assert.equal(editor.hidden, false)
  assert.equal(f.date.control.getAttribute('aria-expanded'), 'true')
  assert.equal(f.date.control.getAttribute('aria-haspopup'), 'grid')
  assert.ok(editor.querySelector('[role="grid"]'))
  assert.equal(f.document.activeElement, f.date.control)
  assert.equal(f.chosen.length, 1, 'opening Calendar has no date-selection effect')
  f.date.reset()
  assert.equal(editor.hidden, true)
  assert.equal(f.chosen.length, 1)
  assert.ok(f.changed > changed)

  f.date.open()
  f.document.dispatchEvent(new f.dom.window.Event('scroll', { bubbles: true }))
  assert.equal(f.date.control.getAttribute('aria-expanded'), 'false')
  f.date.open()
  f.dom.window.dispatchEvent(new f.dom.window.Event('resize'))
  assert.equal(f.date.control.getAttribute('aria-expanded'), 'false')

  f.date.control.value = 'not a date'
  f.date.open()
  const beforeDispose = f.changed
  f.date.dispose()
  f.document.querySelector<HTMLElement>('#outside')!.dispatchEvent(new f.dom.window.Event('pointerdown', { bubbles: true }))
  f.document.dispatchEvent(new f.dom.window.Event('scroll', { bubbles: true }))
  f.dom.window.dispatchEvent(new f.dom.window.Event('resize'))
  assert.equal(f.changed, beforeDispose, 'disposed controls no longer react to outside listeners')
  assert.deepEqual(f.chosen, ['2026-10-20T10:00:00.000Z'])
})

test('valid blur commits without stealing focus and composition retires earlier suggestions', t => {
  const f = fixture(t), outside = f.document.querySelector<HTMLButtonElement>('#outside')!
  f.date.control.focus(); f.date.control.value = 'tomorrow'
  f.date.control.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  outside.focus()
  assert.deepEqual(f.chosen, ['2026-10-20'])
  assert.equal(f.document.activeElement, outside, 'committing on blur leaves focus with the chosen outside control')

  f.date.control.focus(); f.date.control.value = 'tomorrow'
  f.date.control.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  const staleRow = f.row('tomorrow')!
  f.date.control.dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
  f.date.control.value = 'tomorrow at 11am'
  f.date.control.dispatchEvent(new f.dom.window.InputEvent('input', { bubbles: true, data: ' at 11am', isComposing: true }))
  assert.equal(f.date.control.getAttribute('aria-expanded'), 'false')
  assert.equal(f.date.commit(), false, 'composition text cannot commit before compositionend')
  staleRow.click()
  assert.deepEqual(f.chosen, ['2026-10-20'], 'the prior suggestion cannot be replayed during composition')

  f.date.control.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { bubbles: true }))
  assert.equal(f.date.control.getAttribute('aria-expanded'), 'true')
  assert.equal(f.date.commit(), true)
  assert.deepEqual(f.chosen, ['2026-10-20', '2026-10-20T11:00:00.000Z'])
})

test('disabled, stale, detached, and disposed controls cannot choose a result', t => {
  const f = fixture(t)
  f.date.open(); assert.ok(f.rows().length)
  f.state.disabled = true; f.date.update()
  assert.equal(f.date.control.disabled, true)
  assert.equal(f.date.control.getAttribute('aria-expanded'), 'false', 'disabling closes the result list')
  f.row('tomorrow')?.click()
  assert.deepEqual(f.chosen, [])
  f.state.disabled = false; f.state.current = false; f.date.update()
  f.row('tomorrow')?.click()
  assert.deepEqual(f.chosen, [])
  f.state.current = true; f.date.update()
  const stale = f.row('tomorrow')!, root = f.date.control.closest<HTMLElement>('[data-slot="date-control"]')!
  root.remove()
  stale.click()
  assert.deepEqual(f.chosen, [])
  f.document.body.append(root)
  f.date.update()
  f.date.dispose()
  f.row('tomorrow')?.click()
  assert.deepEqual(f.chosen, [])
})

test('a valid phrase outside the allowed dates has a range error rather than a syntax prompt', t => {
  const f = fixture(t)
  f.state.min = '2026-10-21'
  f.date.control.focus(); f.date.control.value = 'tomorrow'
  f.date.control.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  assert.equal(f.date.commit(), false); assert.deepEqual(f.chosen, [])
  assert.equal(f.date.error(), 'The date is outside the allowed range.')
})

function dateLayout(f: ReturnType<typeof fixture>, panel: HTMLElement, fieldTop: number, naturalHeight: () => number, windowHeight = 475) {
  const { window } = f.dom
  Object.defineProperties(window, { innerHeight: { value: windowHeight }, innerWidth: { value: 750 } })
  const field = f.date.control.parentElement!
  field.getBoundingClientRect = () => new window.DOMRect(40, fieldTop, 360, 32)
  // JSDOM has no layout engine. Model the popup's border box and its scrollable content separately.
  Object.defineProperty(panel, 'scrollHeight', { get: () => naturalHeight() - 2 })
  panel.getBoundingClientRect = () => new window.DOMRect(parseFloat(panel.style.left), parseFloat(panel.style.top),
    parseFloat(panel.style.width), Math.min(naturalHeight(), parseFloat(panel.style.maxHeight || 'Infinity')))
  return field
}

test('the full date suggestions leave the field visible when the larger space is below', t => {
  const f = fixture(t), panel = f.document.querySelector<HTMLElement>('[data-slot="date-suggestions"]')!
  const field = dateLayout(f, panel, 150, () => 16 + f.rows().length * 32)
  f.date.control.focus()
  f.key('ArrowDown')
  const bounds = panel.getBoundingClientRect()
  assert.equal(bounds.top, field.getBoundingClientRect().bottom + 4)
  assert.equal(bounds.bottom, f.dom.window.innerHeight - 8)
  assert.equal(f.document.activeElement, f.date.control)
  f.key('ArrowUp'); f.key('Enter')
  assert.equal(f.chosen.length, 1)
})

test('an open date suggestion list returns below the field after its allowed dates narrow', t => {
  const f = fixture(t), panel = f.document.querySelector<HTMLElement>('[data-slot="date-suggestions"]')!
  const field = dateLayout(f, panel, 330, () => 16 + f.rows().length * 32)
  f.date.control.focus()
  f.date.open()
  assert.ok(panel.getBoundingClientRect().top < field.getBoundingClientRect().top)
  f.state.min = '2026-10-20'; f.state.max = '2026-10-20'
  f.date.update()
  assert.equal(panel.getBoundingClientRect().top, field.getBoundingClientRect().bottom + 4)
  assert.deepEqual(f.rows().map(row => row.dataset.dateSuggestion), ['none', 'tomorrow'])
  assert.equal(f.document.activeElement, f.date.control)
  f.key('ArrowDown'); f.key('Enter')
  assert.deepEqual(f.chosen, ['2026-10-20'])
})

test('the calendar uses the larger space above the field in a short launcher', t => {
  const f = fixture(t), editor = f.document.querySelector<HTMLElement>('[id$="-calendar"]')!
  const field = dateLayout(f, editor, 270, () => 384)
  f.document.querySelector<HTMLButtonElement>('[aria-label="Show Calendar for When"]')!.click()
  const bounds = editor.getBoundingClientRect()
  assert.equal(bounds.top, 8)
  assert.equal(bounds.bottom, field.getBoundingClientRect().top - 4)
  assert.equal(f.date.control.getAttribute('aria-haspopup'), 'grid')
  assert.equal(f.document.activeElement, f.date.control)
  f.key('Escape')
  assert.equal(editor.hidden, true)
})

test('range feedback repositions the keyboard calendar as it grows and shrinks', t => {
  const f = fixture(t), editor = f.document.querySelector<HTMLElement>('[id$="-calendar"]')!
  const feedback = editor.querySelector<HTMLElement>('[role="status"]')!
  const field = dateLayout(f, editor, 510, () => feedback.hidden ? 380 : 416, 949)
  f.state.min = '2026-10-20'
  f.document.querySelector<HTMLButtonElement>('[aria-label="Show Calendar for When"]')!.click()
  assert.equal(editor.getBoundingClientRect().top, field.getBoundingClientRect().bottom + 4)
  f.key('Enter')
  assert.equal(feedback.hidden, false)
  assert.deepEqual(f.chosen, [])
  assert.equal(editor.getBoundingClientRect().bottom, field.getBoundingClientRect().top - 4)
  f.key('ArrowRight')
  assert.equal(feedback.hidden, true)
  assert.equal(editor.getBoundingClientRect().top, field.getBoundingClientRect().bottom + 4)
  f.key('Enter')
  assert.deepEqual(f.chosen, ['2026-10-20'])
})
