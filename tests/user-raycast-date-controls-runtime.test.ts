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

test('All Day Form and PickDate controls preserve day intent through the selected Main owner and renderer', { timeout: 30_000 }, async t => {
  const module = `
    export default function Dates(){
      const [answer,setAnswer]=React.useState('Ready');
      const describe=(date,fullDay)=>JSON.stringify({iso:date===null?null:Date.prototype.toISOString.call(date),fullDay});
      const actions=React.createElement(api.ActionPanel,null,
        React.createElement(api.Action.SubmitForm,{title:'Submit Dates',onSubmit:values=>setAnswer(describe(values.when,api.Form.DatePicker.isFullDay(values.when)))}),
        React.createElement(api.Action.PickDate,{title:'Pick a Date',onChange:date=>setAnswer(describe(date,api.Action.PickDate.isFullDay(date)))}));
      return React.createElement(api.Form,{actions},
        React.createElement(api.Form.DatePicker,{id:'when',title:'When',type:api.Form.DatePicker.Type.DateTime,defaultValue:new Date(2026,9,19,13,24)}),
        React.createElement(api.Form.Description,{title:'Result',text:answer}));
    };
  `
  const f = await commandOwnerFixture(t, { module }, 'view', {}, 'all-day-controls-runtime')
  const identity = lstatSync(f.root)
  assert.equal(identity.isDirectory(), true); assert.equal(identity.isSymbolicLink(), false); assert.equal(identity.mode & 0o777, 0o700)
  t.diagnostic('Owned date controls fixture: '+JSON.stringify({ path: f.root, dev: identity.dev, ino: identity.ino }))
  t.after(() => { assert.equal(existsSync(f.root), false); t.diagnostic('Removed date controls fixture: '+f.root) })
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
    t.diagnostic(JSON.stringify({ label, messages: f.messages.map(message => ({ type: message.type, revision: message.revision, message: 'message' in message ? message.message : undefined, succeeded: 'succeeded' in message ? message.succeeded : undefined, root: 'root' in message ? message.root : undefined })), runtime: f.runtimeMessages.map(message => ({ type: message.type, message: 'message' in message ? message.message : undefined })), errors: f.errors }))
    assert.fail('Timed out waiting for '+label)
  }
  const resultFor = (message: UserRaycastMessage): { iso: string | null; fullDay: boolean } | undefined => {
    if (!('root' in message)) return undefined
    let result: { iso: string | null; fullDay: boolean } | undefined
    const walk = (node: any): void => {
      if (!node || typeof node === 'string') return
      if (node.type === 'raycast-form-description' && node.props?.title === 'Result' && typeof node.props.text === 'string') { try { result = JSON.parse(node.props.text) } catch {} }
      for (const child of node.children ?? []) walk(child)
    }
    walk(message.root)
    return result
  }
  const fieldValueFor = (message: UserRaycastMessage, id: string): unknown => {
    if (!('root' in message)) return undefined
    let value: unknown
    const walk = (node: any): void => { if (!node || typeof node === 'string') return; if (node.type === 'raycast-text-field' && node.props?.id === id) value = node.props.value; for (const child of node.children ?? []) walk(child) }
    walk(message.root); return value
  }
  const waitSent = async (predicate: (event: UserRaycastEvent) => boolean, label: string): Promise<UserRaycastEvent> => {
    const deadline = Date.now() + 5000
    while (Date.now() < deadline) { const event = sent.find(predicate); if (event) return event; await pause() }
    assert.fail('Timed out waiting for renderer event: '+label)
  }
  const resultText = (message: UserRaycastMessage): string | undefined => {
    if (!('root' in message)) return undefined
    let value: string | undefined
    const walk = (node: any): void => { if (!node || typeof node === 'string') return; if (node.type === 'raycast-form-description' && node.props?.title === 'Result' && typeof node.props.text === 'string') value = node.props.text; for (const child of node.children ?? []) walk(child) }
    walk(message.root); return value
  }
  const bridge = {
    userRaycastState: async () => f.install.status(),
    userRaycastOpen: async () => { await f.open(); drain() },
    userRaycastClose: async () => { await f.owner.close() },
    userRaycastEvent: async (value: UserRaycastEvent) => {
      sent.push(value)
      await f.owner.send(owner, value)
      if (value.kind === 'action' || value.kind === 'datePicked') {
        await f.wait(message => message.type === 'outcome' && message.eventId === value.eventId && message.revision === value.revision)
      }
      drain()
    },
    onUserRaycastView: (callback: (message: UserRaycastMessage) => void) => { onView = callback; return () => { onView = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element)
  t.after(async () => { view.dispose(); dom.window.close() })
  await pause()
  document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="open"]')!.click()
  await waitFor(message => message.type === 'ready', 'actual selected-command ready projection')
  const first = await f.ready()
  assert.equal(first.extensionId, 'all-day-controls-runtime')

  const date = document.querySelector<HTMLInputElement>('input[aria-label="When"]')!
  assert.ok(date)
  const allDay = document.querySelector<HTMLInputElement>('[aria-label="All Day for When"]')
  assert.ok(allDay, 'DateTime field exposes its scoped All Day control')
  // A canceled picker is presentation only and must not call the SDK callback.
  const pickTrigger = [...document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.getAttribute('aria-label') === 'Pick a Date' || button.textContent?.trim() === 'Pick a Date')
  assert.ok(pickTrigger, 'the public PickDate action is rendered')
  pickTrigger.click()
  await pause()
  const canceledPicker = document.querySelector<HTMLElement>('[role="group"][aria-label="Pick a Date"]')
  assert.ok(canceledPicker); assert.ok(canceledPicker.querySelector('input'), 'the public PickDate action exposes its date input when opened')
  const cancel = [...canceledPicker.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent?.trim() === 'Cancel')
  assert.ok(cancel); cancel.click(); await pause(); assert.equal(canceledPicker.isConnected, false)
  assert.equal(sent.some(event => event.kind === 'action' || event.kind === 'datePicked' || event.kind === 'fieldChanged'), false, 'opening and canceling the picker does not invoke a callback or edit a field')

  // Form all-day toggling canonicalizes the value to a day wire, then SubmitForm returns an SDK Date marked full-day.
  assert.equal(date.value, '2026-10-19T13:24')
  const liveAllDay = document.querySelector<HTMLInputElement>('[aria-label="All Day for When"]')!
  liveAllDay.click()
  await waitSent(event => event.kind === 'fieldChanged' && event.value === '2026-10-19', 'all-day Form field change')
  await waitFor(message => message.type === 'patch' && fieldValueFor(message, 'when') === '2026-10-19', 'day-only Form value projection')
  assert.ok(sent.some(event => event.kind === 'fieldChanged' && event.value === '2026-10-19'), 'All Day sends a canonical day-only field value')
  const submit = [...document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.getAttribute('aria-label') === 'Submit Dates' || button.textContent?.trim() === 'Submit Dates')
  assert.ok(submit, 'SubmitForm is rendered in the Form action panel')
  assert.equal(submit.disabled, false)
  const beforeFirstSubmit = f.messages.length
  const sentBeforeFirstSubmit = sent.length
  submit.click()
  const firstAction = await waitSent(event => sent.indexOf(event) >= sentBeforeFirstSubmit && event.kind === 'action', 'SubmitForm action')
  assert.equal(firstAction.kind, 'action')
  await waitFor(message => f.messages.indexOf(message) >= beforeFirstSubmit && message.type === 'outcome' && message.eventId === firstAction.eventId && message.revision === firstAction.revision && message.succeeded === true, 'all-day Form submit callback outcome')
  const fullDayForm = f.messages.find(message => message.type === 'patch' && resultFor(message)?.fullDay === true)
  assert.ok(fullDayForm)
  assert.deepEqual(resultFor(fullDayForm), { iso: new Date(2026, 9, 19).toISOString(), fullDay: true })
  assert.match(document.body.textContent ?? '', /"fullDay":true/)

  // Toggling back restores an instant at local midnight and clears the SDK day marker.
  const refreshed = document.querySelector<HTMLInputElement>('[aria-label="All Day for When"]')!
  refreshed.click()
  const expectedMidnight = new Date(2026, 9, 19).toISOString()
  await waitSent(event => event.kind === 'fieldChanged' && event.value === expectedMidnight, 'timed Form field change')
  await waitFor(message => message.type === 'patch' && fieldValueFor(message, 'when') === expectedMidnight, 'local-midnight Form value projection')
  const submitAgain = [...document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.getAttribute('aria-label') === 'Submit Dates' || button.textContent?.trim() === 'Submit Dates')
  assert.ok(submitAgain)
  assert.equal(submitAgain.disabled, false)
  const beforeSecondSubmit = f.messages.length
  const sentBeforeSecondSubmit = sent.length
  submitAgain.click()
  const secondAction = await waitSent(event => sent.indexOf(event) >= sentBeforeSecondSubmit && event.kind === 'action', 'second SubmitForm action')
  assert.equal(secondAction.kind, 'action')
  await waitFor(message => f.messages.indexOf(message) >= beforeSecondSubmit && message.type === 'outcome' && message.eventId === secondAction.eventId && message.revision === secondAction.revision && message.succeeded === true, 'timed Form submit callback outcome')
  const timedForm = f.messages.find(message => message.type === 'patch' && resultFor(message)?.iso === expectedMidnight && resultFor(message)?.fullDay === false)
  assert.ok(timedForm)
  assert.deepEqual(resultFor(timedForm), { iso: expectedMidnight, fullDay: false })
  assert.match(document.body.textContent ?? '', /"fullDay":false/)

  // PickDate all-day mode is scoped to its modal and returns the same day-only SDK meaning.
  const currentPickTrigger = [...document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.getAttribute('aria-label') === 'Pick a Date' || button.textContent?.trim() === 'Pick a Date')
  assert.ok(currentPickTrigger)
  assert.equal(currentPickTrigger.disabled, false)
  currentPickTrigger.click()
  await pause()
  const group = document.querySelector<HTMLElement>('[role="group"][aria-label="Pick a Date"]')
  const actionAllDay = group?.querySelector<HTMLInputElement>('[aria-label="All Day"]')
  assert.ok(actionAllDay, 'PickDate modal scopes its All Day control inside Pick a Date')
  const actionDate = group?.querySelector<HTMLInputElement>('input[type="date"], input[type="datetime-local"]')
  assert.ok(actionDate)
  actionAllDay.click()
  actionDate.value = '2026-10-20'
  actionDate.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  await pause()
  const apply = [...(group?.querySelectorAll<HTMLButtonElement>('button') ?? [])].find(button => button.textContent?.trim() === 'Apply Date')
  assert.ok(apply)
  const beforeApply = f.messages.length
  const sentBeforeApply = sent.length
  apply.click()
  const dateEvent = await waitSent(event => sent.indexOf(event) >= sentBeforeApply && event.kind === 'datePicked', 'PickDate apply event')
  assert.equal(dateEvent.kind, 'datePicked')
  await waitFor(message => f.messages.indexOf(message) >= beforeApply && message.type === 'outcome' && message.eventId === dateEvent.eventId && message.revision === dateEvent.revision && message.succeeded === true, 'all-day PickDate callback outcome')
  const fullDayAction = f.messages.find(message => message.type === 'patch' && resultFor(message)?.fullDay === true && resultFor(message)?.iso !== expectedMidnight)
  assert.ok(fullDayAction)
  assert.deepEqual(resultFor(fullDayAction), { iso: new Date(2026, 9, 20).toISOString(), fullDay: true })
  assert.match(document.body.textContent ?? '', /"fullDay":true/)

  assert.throws(() => f.owner.send(owner, { ...dateEvent, revision: first.revision }), /stale|busy/i, 'a stale date event cannot replay its callback')
  assert.equal(f.nativeCalls(), 0)
  assert.deepEqual(f.errors, [])
})
