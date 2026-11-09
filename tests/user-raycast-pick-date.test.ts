import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { isUserRaycastEvent } from '../src/user-raycast-contract.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
// @ts-expect-error First-party private runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'
const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const { Action, Form } = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())

test('PickDate exposes documented day and time modes and returns fresh owned Dates or null', async () => {
  const picker = (Action as any).PickDate
  assert.equal(typeof picker, 'function', 'The public Action.PickDate component is required')
  assert.deepEqual(picker.Type, { Date: 'date', DateTime: 'date_time' })
  assert.equal(picker.isFullDay, Form.DatePicker.isFullDay)
  const received: Array<Date | null> = []
  const component = picker({ title: 'Choose a Date', onChange: (date: Date | null) => received.push(date) })
  assert.equal(component.props.pickDateType, 'date_time')
  const instant = '2026-10-09T12:34:56.789Z'
  await component.props.onAction(instant)
  await component.props.onAction(instant)
  await component.props.onAction('2026-10-09T00:00:00.000Z')
  await component.props.onAction(null)
  assert.equal(received[0] instanceof Date, true)
  assert.equal(received[0]!.toISOString(), instant)
  assert.notEqual(received[0], received[1])
  assert.equal(picker.isFullDay(received[2]), false, 'an ISO midnight remains an instant in date_time mode')
  assert.equal(received[3], null)
  assert.equal(picker.isFullDay(received[0]), false)
  const day = picker({ title: 'Choose a Day', type: picker.Type.Date, onChange: (date: Date) => received.push(date) })
  await day.props.onAction(instant)
  assert.equal(picker.isFullDay(received[4]), true)
  assert.equal(picker.isFullDay(null), false)
  received[4]!.setUTCFullYear(1999)
  assert.throws(() => picker.isFullDay(received[4]), /unknown or changed dates/)
})

test('PickDate preserves day-only intent through date-time bounds and Form defaults', async () => {
  const picker = (Action as any).PickDate, day = '2026-10-09', selected: Date[] = []
  const action = picker({ title: 'Choose a Day', onChange: (date: Date) => selected.push(date) })
  await action.props.onAction(day)
  assert.equal(selected[0] instanceof Date, true)
  assert.equal(picker.isFullDay(selected[0]), true)
  assert.equal(Form.DatePicker.isFullDay(selected[0]), true)

  const bounded = picker({ title: 'Bounded Day', min: selected[0], max: selected[0], onChange: () => {} })
  assert.equal(bounded.props.min, day)
  assert.equal(bounded.props.max, day)
  await bounded.props.onAction(day)
  await assert.rejects(bounded.props.onAction('2026-10-10'), /outside the allowed range/)

  const changes: Date[] = []
  const field = Form.DatePicker({ id: 'day', title: 'Day', type: 'date_time', defaultValue: selected[0], onChange: (date: Date) => changes.push(date) })
  assert.equal(field.props.defaultValue, day)
  ;(field.props.onChange as (value: string) => void)('2026-10-10')
  assert.equal(changes[0] instanceof Date, true)
  assert.equal(Form.DatePicker.isFullDay(changes[0]), true)
  assert.throws(() => Form.DatePicker.isFullDay(new Date(changes[0]!)), /unknown or changed dates/)
})

async function fixture(t: TestContext, command: string) {
  const childObserver = observeSpawnedChildren(t)
  const retirements: CapturedChildRetirement[] = []
  const root = mkdtempSync(join(tmpdir(), 'tockteam-date-action-')), runtime = join(root, 'runtime'), source = join(root, 'command'), install = new UserRaycastInstall(join(root, 'installed'))
  t.diagnostic(`Owned fixture root: ${root}`)
  mkdirSync(source); writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'date-action-proof', title: 'Offline Date Actions', commands: [{ name: 'show', mode: 'view' }] })); writeFileSync(join(source, 'show.js'), command)
  const owner = { webContentsId: 41 }, messages: UserRaycastMessage[] = [], errors: string[] = [], copies: string[] = []
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'), onMessage: (_owner, message) => messages.push(message), onError: (_owner, error) => errors.push(error.message), copyText: (_owner, text) => { copies.push(text) } })
  t.after(async () => {
    try {
      await manager.close()
      for (const retirement of retirements) retirement.assertRetired({ group: true })
      t.diagnostic(`Stopped owned groups: ${retirements.map(retirement => retirement.pid).join(', ')}`)
    } finally {
      rmSync(root, { recursive: true, force: true })
      assert.equal(existsSync(root), false)
      t.diagnostic(`Removed fixture root: ${root}`)
    }
  })
  await buildUserRaycast(runtime)
  const chosen = install.prepare(source, 'show'); install.approve(chosen.digest); install.enable()
  const opening = manager.start(owner)
  const pid = manager.childPid
  try { await opening }
  finally { retirements.push(childObserver.capture(pid)) }
  const latest = () => messages.filter(message => message.root).at(-1)!
  const nodes = (type: string): any[] => { const found: any[] = []; const visit = (node: any): void => { if (!node || typeof node === 'string') return; if (node.type === type) found.push(node); for (const child of node.children) visit(child) }; visit(latest().root); return found }
  const event = (title: string, value: string | null, kind = 'datePicked') => { const current = latest(), action = nodes('raycast-action').find(node => node.props.title === title); assert.ok(action); return { sessionId: current.sessionId, revision: current.revision, eventId: action.props.actionEventId, kind, value } }
  const pick = async (title: string, value: string | null) => { const input = event(title, value), before = messages.length; manager.send(owner, input as any); const deadline = Date.now() + 3000; while (!messages.slice(before).some(message => message.type === 'outcome' && message.eventId === input.eventId && message.revision === input.revision) && !errors.length && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10)); const outcome = messages.slice(before).find(message => message.type === 'outcome' && message.eventId === input.eventId && message.revision === input.revision); assert.ok(outcome, JSON.stringify({ errors, messages })); return outcome }
  return { manager, owner, messages, errors, copies, latest, nodes, event, pick }
}
const command = (props = '', body = '', callback = "setResults(old=>[...old,describe(date)])") => `const React=require('react');const {Action,ActionPanel,Detail,Form}=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};exports.default=()=>{const[results,setResults]=React.useState([]);const describe=date=>({date:date instanceof Date,iso:date===null?null:Date.prototype.toISOString.call(date),fullDay:Action.PickDate.isFullDay(date),formMeaning:Form.DatePicker.isFullDay(date)});${body};return React.createElement(Detail,{markdown:JSON.stringify(results),actions:React.createElement(ActionPanel,null,React.createElement(Action.PickDate,{title:'Choose a Date',onChange:async date=>{await new Promise(resolve=>setTimeout(resolve,20));${callback}},${props}}),React.createElement(Action,{title:'Ordinary Action',onAction:()=>setResults(old=>[...old,'ordinary'])}))})}`

test('PickDate callbacks receive real Dates and null through an owned asynchronous action, not field authority', async t => {
  const f = await fixture(t, command())
  assert.equal(f.nodes('raycast-action')[0].props.pickDateType, 'date_time')
  const instant = '2026-10-09T12:34:56.789Z'
  assert.equal((await f.pick('Choose a Date', instant)).succeeded, true)
  assert.deepEqual(JSON.parse(f.nodes('raycast-detail')[0].props.markdown), [{ date: true, iso: instant, fullDay: false, formMeaning: false }])
  assert.equal((await f.pick('Choose a Date', null)).succeeded, true)
  assert.deepEqual(JSON.parse(f.nodes('raycast-detail')[0].props.markdown), [{ date: true, iso: instant, fullDay: false, formMeaning: false }, { date: false, iso: null, fullDay: false, formMeaning: false }])
  assert.deepEqual(f.errors, []); assert.deepEqual(f.copies, [])
})

test('PickDate date-time mode accepts a bounded day-only selection and preserves null', async t => {
  const f = await fixture(t, command("min:new Date(2026,9,9),max:new Date(2026,9,9)"))
  const day = '2026-10-09'
  assert.equal(f.nodes('raycast-action')[0].props.pickDateType, 'date_time')
  assert.equal((await f.pick('Choose a Date', day)).succeeded, true)
  assert.deepEqual(JSON.parse(f.nodes('raycast-detail')[0].props.markdown), [{
    date: true, iso: new Date(2026,9,9).toISOString(), fullDay: true, formMeaning: true,
  }])
  assert.throws(() => f.manager.send(f.owner, f.event('Choose a Date', '2026-10-08') as any), /outside the allowed range/)
  assert.throws(() => f.manager.send(f.owner, f.event('Choose a Date', '2026-10-10') as any), /outside the allowed range/)
  assert.equal((await f.pick('Choose a Date', null)).succeeded, true)
  assert.deepEqual(JSON.parse(f.nodes('raycast-detail')[0].props.markdown), [
    { date: true, iso: new Date(2026,9,9).toISOString(), fullDay: true, formMeaning: true },
    { date: false, iso: null, fullDay: false, formMeaning: false },
  ])
  assert.deepEqual(f.errors, [])
  assert.deepEqual(f.copies, [])
})

test('PickDate snapshots inclusive bounds and day semantics without lending marker authority to foreign dates', async () => {
  const previous = process.env.TZ; process.env.TZ = 'UTC'
  try {
  const picker = (Action as any).PickDate, min = new Date('2026-10-09T01:00:00.000Z'), max = new Date('2026-10-09T23:00:00.000Z'), values: Date[] = []
  const component = picker({ title: 'Choose a Day', type: 'date', min, max, onChange: (date: Date) => values.push(date) })
  min.setFullYear(1999); max.setFullYear(1999)
  assert.equal(component.props.min, '2026-10-09T01:00:00.000Z'); assert.equal(component.props.max, '2026-10-09T23:00:00.000Z')
  await component.props.onAction('2026-10-09T00:00:00.000Z'); await component.props.onAction('2026-10-09T23:59:59.999Z')
  assert.equal(values.length, 2); assert.equal(picker.isFullDay(values[0]), true)
  assert.throws(() => picker.isFullDay(new Date(values[0]!)), /unknown or changed dates/)
  await assert.rejects(component.props.onAction('2026-10-08T23:59:59.999Z'), /outside the allowed range/)
  const exact = picker({ title: 'Choose a Time', min: values[0], max: values[0], onChange: () => {} })
  await exact.props.onAction(values[0]!.toISOString()); await exact.props.onAction(null)
  await assert.rejects(exact.props.onAction('2026-10-09T00:00:00.001Z'), /outside the allowed range/)
  } finally { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous }
})

test('PickDate rejects malformed arguments, selectors and noncanonical date messages before callbacks', async () => {
  const picker = (Action as any).PickDate, base = { title: 'Choose a Date', onChange: () => {} }
  for (const props of [{ title: '' }, { onChange: null }, { type: 'day' }, { type: 2 }, { min: null }, { min: '2026-10-09' }, { max: new Date(NaN) }, { min: new Date(2), max: new Date(1) }]) assert.throws(() => picker({ ...base, ...props }), /Invalid date (action|field)/)
  const element = picker(base)
  for (const value of [undefined, 2, {}, [], new Date(), '', '2026-02-30', '2026-10-09T00:00:00Z', '2026-10-09T00:00:00.000+00:00']) await assert.rejects(element.props.onAction(value), /Invalid date action selection/)
  const event = { sessionId: 'owned', revision: 0, eventId: 'date-0', kind: 'datePicked', value: null }
  assert.equal(isUserRaycastEvent(event), true); assert.equal(isUserRaycastEvent({ ...event, value: '2026-10-09T00:00:00.000Z' }), true)
  for (const extra of [{ sessionId: undefined }, { value: undefined }, { value: 2 }, { value: new Date() }, { requestId: 'field-0' }, { application: 'borrowed' }, { revision: -1 }]) assert.equal(isUserRaycastEvent({ ...event, ...extra }), false)
})

test('PickDate cannot borrow another owner, stale revision, ordinary action, field or missing-selection authority', async t => {
  const f = await fixture(t, command()), event = f.event('Choose a Date', null), ordinary = f.event('Ordinary Action', null)
  assert.throws(() => f.manager.send({ webContentsId: 42 }, event as any), /owner is stale/)
  for (const bad of [{ ...event, revision: event.revision + 1 }, { ...event, sessionId: 'another' }, { ...event, value: '2026-02-30' }, { ...event, requestId: 'borrowed' }, { ...ordinary }, { ...event, kind: 'fieldChanged', requestId: 'borrowed' }, { sessionId: event.sessionId, revision: event.revision, eventId: event.eventId, kind: 'action' }]) assert.throws(() => f.manager.send(f.owner, bad as any), /stale|invalid|Malformed/)
  assert.deepEqual(JSON.parse(f.nodes('raycast-detail')[0].props.markdown), [])
  assert.equal((await f.pick('Choose a Date', '2026-10-09T00:00:00.000Z')).succeeded, true)
  assert.throws(() => f.manager.send(f.owner, event as any), /stale/)
  await f.manager.close(); assert.throws(() => f.manager.send(f.owner, f.event('Choose a Date', null) as any), /owner is stale/)
})

test('PickDate day callbacks keep action lifetime across patches and one simulated native acknowledgement, then recover from callback failure', async t => {
  const f = await fixture(t, command("type:Action.PickDate.Type.Date", 'const api=require("@raycast/api")', "if(date===null)throw Error('Picker Callback Refused');setResults(old=>[...old,describe(date)]);await api.Clipboard.copy('simulated '+date.toISOString());setResults(old=>[...old,'acknowledged'])"))
  const first = await f.pick('Choose a Date', '2026-10-09T12:00:00.000Z')
  assert.equal(first.succeeded, true)
  assert.deepEqual(f.copies, ['simulated 2026-10-09T12:00:00.000Z']); assert.deepEqual(JSON.parse(f.nodes('raycast-detail')[0].props.markdown), [{ date: true, iso: '2026-10-09T12:00:00.000Z', fullDay: true, formMeaning: true }, 'acknowledged'])
  const failure = await f.pick('Choose a Date', null); assert.equal(failure.succeeded, false); assert.match(failure.message!, /Picker Callback Refused/)
  const retry = await f.pick('Choose a Date', '2026-10-10T12:00:00.000Z'); assert.equal(retry.succeeded, true); assert.equal(f.copies.length, 2); assert.deepEqual(f.errors, [])
})

test('PickDate Host rejects out-of-range typed selections before borrowing an action lease', async t => {
  const f = await fixture(t, command("min:new Date('2026-10-09T01:00:00.000Z'),max:new Date('2026-10-09T02:00:00.000Z')"))
  for (const value of ['2026-10-09T00:59:59.999Z', '2026-10-09T02:00:00.001Z']) assert.throws(() => f.manager.send(f.owner, f.event('Choose a Date', value) as any), /outside the allowed range/)
  assert.deepEqual(JSON.parse(f.nodes('raycast-detail')[0].props.markdown), [])
  assert.equal((await f.pick('Choose a Date', '2026-10-09T01:00:00.000Z')).succeeded, true)
  assert.equal((await f.pick('Choose a Date', '2026-10-09T02:00:00.000Z')).succeeded, true)
  assert.equal((await f.pick('Choose a Date', null)).succeeded, true)
})

test('PickDate projections reject inverted ranges before granting UI authority', async t => {
  await assert.rejects(fixture(t, "const React=require('react');const{Detail}=require('@raycast/api');exports.default=()=>React.createElement(Detail,{markdown:'# Invalid Date Range',actions:React.createElement('raycast-action',{title:'Choose a Date',pickDateType:'date_time',min:'2026-10-10T00:00:00.000Z',max:'2026-10-09T00:00:00.000Z',onAction:()=>{}})})"), /Invalid extension projection/)
})
