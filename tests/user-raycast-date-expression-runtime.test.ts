import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { existsSync, lstatSync } from 'node:fs'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const owner = { webContentsId: 61 }
const pause = () => new Promise(resolve => setImmediate(resolve))
const dateNow = () => Date.parse('2026-10-19T10:35:15.123Z')

test('date expressions flow through the selected Main owner for Form and PickDate callbacks', { timeout: 30_000 }, async t => {
  const previousTZ = process.env.TZ
  process.env.TZ = 'UTC'
  t.after(() => { if (previousTZ === undefined) delete process.env.TZ; else process.env.TZ = previousTZ })

  const module = `
    process.env.TZ='UTC';
    export default function Dates(){
      const [answer,setAnswer]=React.useState('Ready');
      const describe=(date,fullDay)=>JSON.stringify({iso:date===null?null:Date.prototype.toISOString.call(date),fullDay});
      const actions=React.createElement(api.ActionPanel,null,
        React.createElement(api.Action.SubmitForm,{title:'Submit Dates',onSubmit:values=>setAnswer(describe(values.when,api.Form.DatePicker.isFullDay(values.when)))}),
        React.createElement(api.Action.PickDate,{title:'Pick a Date',onChange:date=>setAnswer(describe(date,api.Action.PickDate.isFullDay(date)))}));
      return React.createElement(api.Form,{actions},
        React.createElement(api.Form.DatePicker,{id:'when',title:'When',type:api.Form.DatePicker.Type.DateTime,defaultValue:new Date('2026-10-19T10:35:15.123Z')}),
        React.createElement(api.Form.Description,{title:'Result',text:answer}));
    };
  `
  const f = await commandOwnerFixture(t, { module }, 'view', {}, 'date-expression-runtime')
  const identity = lstatSync(f.root)
  assert.equal(identity.isDirectory(), true); assert.equal(identity.isSymbolicLink(), false); assert.equal(identity.mode & 0o777, 0o700)
  t.diagnostic('Owned date expression fixture: '+JSON.stringify({ path: f.root, dev: identity.dev, ino: identity.ino }))
  t.after(() => { assert.equal(existsSync(f.root), false); t.diagnostic('Removed date expression fixture: '+f.root) })
  f.denyEffects()

  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  document.documentElement.style.colorScheme = 'dark'
  let onView: ((message: UserRaycastMessage) => void) | undefined, cursor = 0
  const sent: UserRaycastEvent[] = []
  const drain = (): void => { while (cursor < f.messages.length) onView?.(f.messages[cursor++]!) }
  const waitFor = async (predicate: (message: UserRaycastMessage) => boolean, label: string): Promise<UserRaycastMessage> => {
    const deadline = Date.now() + 5000
    while (Date.now() < deadline) {
      const message = f.messages.find(predicate)
      if (message) { drain(); return message }
      await pause()
    }
    t.diagnostic(JSON.stringify({ label, messages: f.messages.map(message => ({ type: message.type, revision: message.revision, message: 'message' in message ? message.message : undefined, succeeded: 'succeeded' in message ? message.succeeded : undefined, root: 'root' in message ? message.root : undefined })), errors: f.errors }))
    assert.fail('Timed out waiting for '+label)
  }
  const waitSent = async (predicate: (event: UserRaycastEvent) => boolean, label: string): Promise<UserRaycastEvent> => {
    const deadline = Date.now() + 5000
    while (Date.now() < deadline) { const event = sent.find(predicate); if (event) return event; await pause() }
    assert.fail('Timed out waiting for renderer event: '+label)
  }
  const fieldValueFor = (message: UserRaycastMessage, id: string): unknown => {
    if (!('root' in message)) return undefined
    let value: unknown
    const walk = (node: any): void => { if (!node || typeof node === 'string') return; if (node.type === 'raycast-text-field' && node.props?.id === id) value = node.props.value; for (const child of node.children ?? []) walk(child) }
    walk(message.root); return value
  }
  const resultFor = (message: UserRaycastMessage): { iso: string | null; fullDay: boolean } | undefined => {
    if (!('root' in message)) return undefined
    let result: { iso: string | null; fullDay: boolean } | undefined
    const walk = (node: any): void => { if (!node || typeof node === 'string') return; if (node.type === 'raycast-form-description' && node.props?.title === 'Result' && typeof node.props.text === 'string') { try { result = JSON.parse(node.props.text) } catch {} }; for (const child of node.children ?? []) walk(child) }
    walk(message.root); return result
  }
  const bridge = {
    userRaycastState: async () => f.install.status(),
    userRaycastOpen: async () => { await f.open(); drain() },
    userRaycastClose: async () => { await f.owner.close() },
    userRaycastEvent: async (value: UserRaycastEvent) => {
      sent.push(value)
      await f.owner.send(owner, value)
      if (value.kind === 'action' || value.kind === 'datePicked') await f.wait(message => message.type === 'outcome' && message.eventId === value.eventId && message.revision === value.revision)
      drain()
    },
    onUserRaycastView: (callback: (message: UserRaycastMessage) => void) => { onView = callback; return () => { onView = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}, { dateNow })
  document.body.append(view.element)
  t.after(async () => { view.dispose(); dom.window.close() })
  await pause()
  document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="open"]')!.click()
  await waitFor(message => message.type === 'ready', 'selected-command ready projection')
  const first = await f.ready()
  assert.equal(first.extensionId, 'date-expression-runtime')

  const field = (): HTMLInputElement => {
    const input = document.querySelector<HTMLInputElement>('[aria-label="When Date Expression"]')
    assert.ok(input, 'Form DatePicker exposes the primary expression box')
    return input
  }
  const submit = (): HTMLButtonElement => {
    const button = [...document.querySelectorAll<HTMLButtonElement>('button')].find(item => item.getAttribute('aria-label') === 'Submit Dates' || item.textContent?.trim() === 'Submit Dates')
    assert.ok(button, 'Form exposes Submit Dates')
    assert.equal(button.disabled, false)
    return button
  }
  const chooseFormPhrase = async (phrase: string, expected: string): Promise<void> => {
    const input = field(); input.focus(); input.value = phrase; input.dispatchEvent(new dom.window.InputEvent('input', { bubbles: true }))
    const row = document.querySelector('[role="option"]')
    assert.ok(row, `expression ${phrase} offers a suggestion`)
    const start = sent.length
    input.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    const event = await waitSent(item => sent.indexOf(item) >= start && item.kind === 'fieldChanged' && item.value === expected, `Form ${phrase} field change`)
    assert.equal(event.kind, 'fieldChanged')
    await waitFor(message => message.type === 'patch' && fieldValueFor(message, 'when') === expected, `Form ${phrase} value projection`)
  }
  const submitForm = async (expected: { iso: string; fullDay: boolean }): Promise<void> => {
    const start = sent.length, before = f.messages.length
    submit().click()
    const event = await waitSent(item => sent.indexOf(item) >= start && item.kind === 'action', 'SubmitForm')
    await waitFor(message => f.messages.indexOf(message) >= before && message.type === 'outcome' && message.eventId === event.eventId && message.revision === event.revision && message.succeeded === true, 'SubmitForm outcome')
    const updated = f.messages.find(message => f.messages.indexOf(message) >= before && message.type === 'patch' && resultFor(message)?.iso === expected.iso && resultFor(message)?.fullDay === expected.fullDay)
    if (!updated) t.diagnostic('Date callback state after submit: '+JSON.stringify(f.messages.map(message => ({ type: message.type, revision: message.revision, eventId: 'eventId' in message ? message.eventId : undefined, succeeded: 'succeeded' in message ? message.succeeded : undefined, result: resultFor(message), root: 'root' in message ? message.root : undefined }))))
    assert.ok(updated, `Form callback publishes ${JSON.stringify(expected)}`)
    assert.ok(document.body.textContent?.includes(JSON.stringify(expected)), 'the new callback result is visibly rendered')
  }

  const formCalendar = (): HTMLButtonElement => {
    const button = document.querySelector<HTMLButtonElement>('[aria-label="Show Calendar for When"]')
    assert.ok(button, 'Form DatePicker exposes its public Calendar trigger')
    assert.equal(button.disabled, false)
    return button
  }
  const calendarDayButton = (container: ParentNode, day: string): HTMLButtonElement => {
    const grid = container.querySelector<HTMLElement>('[role="grid"]')
    assert.ok(grid, 'the public calendar grid is open')
    const cell = [...grid.querySelectorAll<HTMLElement>('td[id]')].find(item => item.id.endsWith('-' + day))
    assert.ok(cell, `the calendar contains ${day}`)
    const button = cell.querySelector<HTMLButtonElement>('button')
    assert.ok(button, `${day} has a selectable public day button`)
    assert.equal(button.disabled, false)
    return button
  }
  const chooseFormCalendarDay = async (day: string, expectedValue: string): Promise<void> => {
    formCalendar().click()
    const start = sent.length
    calendarDayButton(document, day).click()
    const event = await waitSent(item => sent.indexOf(item) >= start && item.kind === 'fieldChanged' && item.value === expectedValue, `Form calendar day ${day}`)
    assert.equal(event.kind, 'fieldChanged')
    await waitFor(message => message.type === 'patch' && fieldValueFor(message, 'when') === expectedValue, `Form calendar projection ${day}`)
  }

  // The public calendar preserves the current wall-clock value in date-time mode.
  await chooseFormCalendarDay('2026-10-20', '2026-10-20T10:35:15.123Z')
  await submitForm({ iso: '2026-10-20T10:35:15.123Z', fullDay: false })

  // All Day changes the same calendar control to canonical day-only selection.
  const allDay = document.querySelector<HTMLInputElement>('[aria-label="All Day for When"]')
  assert.ok(allDay)
  allDay.click()
  await waitFor(message => message.type === 'patch' && fieldValueFor(message, 'when') === '2026-10-20', 'All Day projection')
  await chooseFormCalendarDay('2026-10-21', '2026-10-21')
  await submitForm({ iso: '2026-10-21T00:00:00.000Z', fullDay: true })

  await chooseFormPhrase('3 days', '2026-10-22')
  await submitForm({ iso: '2026-10-22T00:00:00.000Z', fullDay: true })

  await chooseFormPhrase('5 Sept', '2027-09-05')
  await submitForm({ iso: '2027-09-05T00:00:00.000Z', fullDay: true })

  const wednesday = Date.UTC(2026, 9, 21)
  const longWeekday = new Intl.DateTimeFormat(undefined, { weekday: 'long', timeZone: 'UTC' }).format(wednesday)
  await chooseFormPhrase('next ' + longWeekday + ' 7pm', '2026-10-21T19:00:00.000Z')
  await submitForm({ iso: '2026-10-21T19:00:00.000Z', fullDay: false })

  await chooseFormPhrase('tomorrow 10am', '2026-10-20T10:00:00.000Z')
  await submitForm({ iso: '2026-10-20T10:00:00.000Z', fullDay: false })
  await chooseFormPhrase('in3days', '2026-10-22')
  await submitForm({ iso: '2026-10-22T00:00:00.000Z', fullDay: true })

  const pickTrigger = (): HTMLButtonElement => {
    const button = [...document.querySelectorAll<HTMLButtonElement>('button')].find(item => item.getAttribute('aria-label') === 'Pick a Date' || item.textContent?.trim() === 'Pick a Date')
    assert.ok(button, 'PickDate action is visible'); assert.equal(button.disabled, false); return button
  }
  const openPicker = async (): Promise<HTMLElement> => {
    pickTrigger().click()
    const deadline = Date.now() + 5000
    while (!document.querySelector('[role="group"][aria-label="Pick a Date"]') && Date.now() < deadline) await pause()
    const group = document.querySelector<HTMLElement>('[role="group"][aria-label="Pick a Date"]')
    assert.ok(group)
    return group
  }
  const initialGroup = await openPicker()
  const pickCalendarTrigger = initialGroup.querySelector<HTMLButtonElement>('[aria-label="Show Calendar for Date and Time"]')
  assert.ok(pickCalendarTrigger, 'PickDate exposes the shared public Calendar trigger')
  pickCalendarTrigger.click()
  const pickDay = calendarDayButton(initialGroup, '2026-10-23')
  const beforeCalendarPick = f.messages.length, sentBeforeCalendarPick = sent.length
  pickDay.click()
  const calendarEvent = await waitSent(item => sent.indexOf(item) >= sentBeforeCalendarPick && item.kind === 'datePicked' && item.value === '2026-10-23T10:35:15.123Z', 'PickDate calendar selection')
  await waitFor(message => f.messages.indexOf(message) >= beforeCalendarPick && message.type === 'outcome' && message.eventId === calendarEvent.eventId && message.revision === calendarEvent.revision && message.succeeded === true, 'PickDate calendar outcome')
  const calendarResult = f.messages.find(message => f.messages.indexOf(message) >= beforeCalendarPick && message.type === 'patch' && resultFor(message)?.iso === '2026-10-23T10:35:15.123Z' && resultFor(message)?.fullDay === false)
  assert.ok(calendarResult, 'Action.PickDate callback receives a real timed SDK Date from the calendar')
  assert.equal(initialGroup.isConnected, false)
  const afterCalendarPick = sent.length
  pickDay.click(); await pause()
  assert.equal(sent.length, afterCalendarPick, 'a detached calendar day cannot replay the PickDate callback')

  const shortWeekday = new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' }).format(wednesday)
  for (const [phrase, day] of [
    ['tmr', '2026-10-20'], ['2 weeks', '2026-11-02'], ['Novem 4', '2026-11-04'], ['next ' + shortWeekday, '2026-10-21'],
  ] as const) {
    const group = await openPicker()
    const pickInput = group.querySelector<HTMLInputElement>('[aria-label="Date and Time Date Expression"]')
    assert.ok(pickInput, 'PickDate shares the primary expression control')
    pickInput.focus(); pickInput.value = phrase; pickInput.dispatchEvent(new dom.window.InputEvent('input', { bubbles: true }))
    const oldRow = group.querySelector<HTMLButtonElement>('[role="option"][data-date-suggestion="expression"]')
    assert.ok(oldRow, `PickDate offers ${phrase}`)
    const beforePick = f.messages.length, startPick = sent.length
    pickInput.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    const picked = await waitSent(item => sent.indexOf(item) >= startPick && item.kind === 'datePicked' && item.value === day, `PickDate ${phrase} selection`)
    await waitFor(message => f.messages.indexOf(message) >= beforePick && message.type === 'outcome' && message.eventId === picked.eventId && message.revision === picked.revision && message.succeeded === true, `PickDate ${phrase} outcome`)
    const result = f.messages.find(message => f.messages.indexOf(message) >= beforePick && message.type === 'patch' && resultFor(message)?.iso === `${day}T00:00:00.000Z` && resultFor(message)?.fullDay === true)
    assert.ok(result, `PickDate delivers ${phrase} as an all-day SDK Date`)
    assert.equal(group.isConnected, false)
    const eventCount = sent.length
    oldRow.click(); await pause()
    assert.equal(sent.length, eventCount, 'a detached suggestion cannot replay the date action')
  }

  const cancelGroup = await openPicker()
  const cancel = [...cancelGroup.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent?.trim() === 'Cancel')
  assert.ok(cancel)
  const beforeCancel = sent.length
  cancel.click(); await pause()
  assert.equal(cancelGroup.isConnected, false)
  assert.equal(sent.length, beforeCancel, 'Cancel stays inert')

  const emptyGroup = await openPicker()
  const emptyInput = emptyGroup.querySelector<HTMLInputElement>('[aria-label="Date and Time Date Expression"]')
  assert.ok(emptyInput)
  emptyInput.click()
  const noDate = emptyGroup.querySelector<HTMLButtonElement>('[role="option"][data-date-suggestion="none"]')
  assert.ok(noDate, 'No Date is offered as a quick choice')
  const beforeClear = f.messages.length, startClear = sent.length
  noDate.click()
  const clearEvent = await waitSent(item => sent.indexOf(item) >= startClear && item.kind === 'datePicked' && item.value === null, 'No Date selection')
  await waitFor(message => f.messages.indexOf(message) >= beforeClear && message.type === 'outcome' && message.eventId === clearEvent.eventId && message.revision === clearEvent.revision && message.succeeded === true, 'No Date callback outcome')
  const cleared = f.messages.find(message => f.messages.indexOf(message) >= beforeClear && message.type === 'patch' && resultFor(message)?.iso === null && resultFor(message)?.fullDay === false)
  assert.ok(cleared, 'No Date reaches the SDK callback as null')

  assert.throws(() => f.owner.send(owner, { ...clearEvent, revision: first.revision }), /stale|busy/i, 'an old picker event cannot replay')
  assert.equal(f.nativeCalls(), 0)
  assert.deepEqual(f.errors, [])
})
