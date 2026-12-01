import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { installConfirmationKeyboardObserver } from './confirmation-focus-observer.mjs'

const require = createRequire('/Users/taowang/projects/tockteam/plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json')
const { JSDOM } = require('jsdom')

function setup(t, { title = 'Session Confirmation', checked = false, focused = true } = {}) {
  const dom = new JSDOM(`<!doctype html><title>${title}</title>
    <main role="dialog" aria-modal="true" aria-labelledby="alert-title">
      <h1 id="alert-title">${title}</h1>
      <div id="alert-message">Choose an option to record a private result.</div>
      <button id="alert-dismiss">Dismiss Choice</button>
      <button id="alert-primary">Confirm Choice</button>
      <label for="alert-remember">Do Not Show This Message Again<input id="alert-remember" type="checkbox"></label>
    </main>`, { runScripts: 'outside-only' })
  t.after(() => dom.window.close())
  const document = dom.window.document
  const controls = Object.fromEntries(['dismiss','primary','remember'].map(id => [id, document.getElementById('alert-' + id)]))
  controls.remember.checked = checked
  controls.primary.focus()
  const handlers = new Map()
  document.addEventListener = (name, handler) => handlers.set(name, handler)
  document.hasFocus = () => focused
  const events = []
  dom.window.confirmationWitness = name => { events.push(name) }
  const installed = dom.window.eval('(' + installConfirmationKeyboardObserver.toString() + ')("confirmationWitness")')
  const send = (name, target, key, extra = {}) => handlers.get(name)?.({
    target, key, isTrusted: true, repeat: false, isComposing: false, detail: 0, ...extra,
  })
  function rememberWithSpace(extra = {}) {
    controls.remember.focus()
    send('keydown', controls.remember, ' ', extra)
    send('keyup', controls.remember, ' ', extra)
    controls.remember.checked = true
    send('change', controls.remember, undefined, extra)
  }
  function dismissWithEnter(extra = {}) {
    controls.dismiss.focus()
    send('keydown', controls.dismiss, 'Enter', extra)
    send('click', controls.dismiss, undefined, extra)
  }
  return { controls, installed, events, rememberWithSpace, dismissWithEnter, send, gainFocus: () => { focused = true } }
}

test('one visible confirmation records initial focus, checked by Space, and keyboard dismissal', t => {
  const s = setup(t)
  assert.equal(s.installed, true)
  s.rememberWithSpace()
  s.dismissWithEnter()
  assert.deepEqual(s.events, ['confirmationInitialFocus', 'confirmationCheckboxCheckedWithSpace', 'confirmationDismissedWithReturn'])
})

test('a pointer choice, untrusted Space, or a click dismissal cannot supply physical keyboard evidence', t => {
  const untrusted = setup(t)
  untrusted.rememberWithSpace({ isTrusted: false })
  untrusted.dismissWithEnter()
  assert.deepEqual(untrusted.events, ['confirmationInitialFocus'])

  const pointerCheck = setup(t)
  pointerCheck.controls.remember.focus()
  pointerCheck.controls.remember.checked = true
  pointerCheck.send('change', pointerCheck.controls.remember)
  pointerCheck.dismissWithEnter()
  assert.deepEqual(pointerCheck.events, ['confirmationInitialFocus'])

  const pointerDismiss = setup(t)
  pointerDismiss.rememberWithSpace()
  pointerDismiss.dismissWithEnter({ detail: 1 })
  assert.deepEqual(pointerDismiss.events, ['confirmationInitialFocus','confirmationCheckboxCheckedWithSpace'])
})

test('a hidden or wrong confirmation cannot supply the initial focus witness', t => {
  const unfocused = setup(t, { focused: false })
  unfocused.rememberWithSpace()
  unfocused.dismissWithEnter()
  assert.deepEqual(unfocused.events, [])
  assert.equal(setup(t, { title: 'Unrelated Confirmation' }).installed, false)
  assert.equal(setup(t, { checked: true }).installed, false)
})

test('checkbox reversal requires a new keyboard choice before dismissal evidence', t => {
  const s = setup(t)
  s.rememberWithSpace()
  s.controls.remember.checked = false
  s.send('change', s.controls.remember)
  s.controls.remember.checked = true
  s.send('change', s.controls.remember)
  s.dismissWithEnter()
  assert.deepEqual(s.events, ['confirmationInitialFocus','confirmationCheckboxCheckedWithSpace'])
})

for (const closeFirst of [false, true]) test('the owned window watcher records return focus with close ' + (closeFirst ? 'before' : 'after') + ' binding delivery', async () => {
  const { EventEmitter } = await import('node:events')
  const { observeOwnedConfirmationFocus } = await import('./confirmation-focus-observer.mjs')
  const dataURL = title => 'data:text/html;charset=utf-8,' + encodeURIComponent('<title>' + title + '</title>')
  const alertURL = dataURL('Session Confirmation')
  const context = new EventEmitter()
  const connection = new EventEmitter()
  let attachedTo
  connection.send = async operation => {
    switch (operation) {
      case 'Page.getFrameTree': return { frameTree: { frame: {id:'fixture-alert',url:alertURL} } }
      case 'Page.createIsolatedWorld': return {executionContextId:24}
      case 'Runtime.enable':
      case 'Runtime.addBinding': return {}
      case 'Runtime.evaluate': return {result:{value:true}}
      default: throw new Error(operation)
    }
  }
  context.newCDPSession = async target => { attachedTo = target; return connection }
  const makeTarget = address => Object.assign(new EventEmitter(), {
    context: () => context,
    waitForURL: async predicate => { if (!predicate(new URL(address))) throw new Error('different fixture') },
  })
  const launcher = makeTarget('https://fixture.invalid/launcher')
  launcher.isClosed = () => false
  launcher.waitForFunction = async testFocus => {
    assert.match(testFocus.toString(), /Open Session Confirmation/u)
  }
  const alert = makeTarget(alertURL)
  const steps = []
  const output = observeOwnedConfirmationFocus(launcher, step => steps.push(step))
  context.emit('page', makeTarget(dataURL('Wrong Confirmation')))
  context.emit('page', alert)
  await new Promise(setImmediate)
  assert.equal(attachedTo, alert)
  const send = (payload, executionContextId=24) => connection.emit('Runtime.bindingCalled', {
    name:'tockteamConfirmationProofStep',executionContextId,payload,
  })
  send('confirmationInitialFocus',99)
  send('confirmationDismissedWithReturn')
  assert.deepEqual(steps,[])
  send('confirmationInitialFocus')
  send('confirmationCheckboxCheckedWithSpace')
  if (closeFirst) {
    alert.emit('close')
    await new Promise(setImmediate)
  }
  send('confirmationDismissedWithReturn')
  assert.equal(output.confirmationLauncherFocusRestored,false)
  if (!closeFirst) alert.emit('close')
  await new Promise(setImmediate)
  assert.deepEqual(steps, ['confirmationInitialFocus','confirmationCheckboxCheckedWithSpace',
    'confirmationDismissedWithReturn','confirmationLauncherFocusRestored'])
  assert.deepEqual(output,{
    confirmationInitialFocus:true,confirmationCheckboxCheckedWithSpace:true,confirmationDismissedWithReturn:true,
    confirmationLauncherFocusRestored:true,ownedAlertWindows:1,observerFailed:false,
  })
})
