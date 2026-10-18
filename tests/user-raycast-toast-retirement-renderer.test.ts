import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test, type TestContext } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastEvent, UserRaycastToastAppliedEvent } from '../src/user-raycast-contract.ts'
import { isUserRaycastViewMessage } from '../src/user-raycast-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))
const launch = { digest: 'a'.repeat(64), command: 'fixture', title: 'No View Command', arguments: [] }
const identity = { extensionId: 'toast-fixture', sessionId: 'session-a' }
const ready = { ...identity, type: 'ready', revision: 0, root: { type: 'root', props: {}, children: [] } }
const shown = { ...identity, type: 'toast', revision: 0, feedbackKind: 'toast', title: 'Toast', message: 'Callback pending', style: 'success', toastId: 'toast-1', toastRevision: 1, toastOperation: 'show', primaryAction: { title: 'Confirm', eventId: 'toast-action-1' } }
type Message = Record<string, unknown>

async function fixture(t: TestContext) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let listener: (message: Message) => void = () => {}, opens = 0
  const events: UserRaycastEvent[] = []
  const receipts: UserRaycastToastAppliedEvent[] = []
  const bridge = {
    userRaycastState: async () => ({ installed: true, enabled: true, hasPrevious: false, digest: launch.digest, mode: 'no-view', launch }),
    userRaycastOpen: async () => { opens++; listener({ ...identity, type: 'launching', revision: 0, launch, mode: 'no-view' }); listener(ready) },
    userRaycastEvent: async (event: UserRaycastEvent) => { if (event.kind === 'toastApplied') receipts.push(event); else events.push(event) }, userRaycastClose: async () => {},
    onUserRaycastView: (callback: (message: Message) => void) => { listener = callback; return () => { listener = () => {} } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element)
  t.after(() => { view.dispose(); dom.window.close() })
  await flush()
  document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click()
  await flush()
  return { document, view, events, receipts, emit: (message: Message) => listener(message), get opens() { return opens } }
}

const retire = (sessionId = 'session-a', revision = 0): Message => ({ type: 'retired', extensionId: 'toast-fixture', sessionId, revision })
const result = (succeeded: boolean, message: string, feedbackPending?: unknown): Message => ({ ...identity, type: 'outcome', revision: 0, eventId: 'run', succeeded, message, ...(feedbackPending === undefined ? {} : { feedbackPending }) })
const feedback = (f: Awaited<ReturnType<typeof fixture>>): HTMLElement => f.document.querySelector<HTMLElement>('[data-user-raycast="true"] > p[role="status"]:not([hidden]), [data-user-raycast="true"] > p[role="alert"]:not([hidden])')!

test('a pending no-view run keeps Toast controls active and dispatches a current typed action', async t => {
  const f = await fixture(t); f.emit(shown); f.emit(result(true, 'Run Succeeded', true)); await flush()
  const button = f.document.querySelector<HTMLButtonElement>('[data-toast-id="toast-1"] button')!
  assert.ok(button); assert.equal(button.disabled, false)
  button.click(); await flush()
  assert.deepEqual(f.events, [{ sessionId: 'session-a', revision: 0, eventId: 'toast-action-1', kind: 'toastAction', toastId: 'toast-1', toastRevision: 1 }])
})

test('a run result cannot unblock an accepted Toast action before its matching callback outcome', async t => {
  const f = await fixture(t)
  const actionable = { ...shown, primaryAction: { ...shown.primaryAction!, shortcut: JSON.stringify({ key: 'o', modifiers: ['cmd'] }) } }
  f.emit(actionable); await flush()
  const button = f.document.querySelector<HTMLButtonElement>('[data-toast-id="toast-1"] button')!
  button.click(); await flush()
  assert.equal(f.events.length, 1, 'the first click accepts one Toast action')

  f.emit(result(true, 'Run Succeeded', true)); await flush()
  assert.equal(button.disabled, true, 'the independently completed run must preserve callback busy state')
  button.click()
  f.view.element.dispatchEvent(new f.document.defaultView!.KeyboardEvent('keydown', { key: 'o', metaKey: true, bubbles: true }))
  await flush()
  assert.equal(f.events.length, 1, 'click and shortcut cannot dispatch a second action while the accepted callback is pending')

  f.emit({ ...identity, type: 'outcome', revision: 0, eventId: 'toast-action-1', succeeded: true, message: 'Callback Finished' }); await flush()
  assert.equal(button.disabled, false, 'the matching callback outcome releases the still-current Toast control')
  f.emit(retire()); await flush()
  assert.equal(f.document.querySelector('[data-toast-id="toast-1"]'), null)
  assert.equal(button.disabled, true)
  assert.equal(feedback(f).textContent, 'Command Complete', 'retirement restores the original run result')
})

for (const runSucceeded of [true, false]) for (const callbackSucceeded of [true, false]) test(`retirement restores the original ${runSucceeded ? 'successful' : 'failed'} run result after a ${callbackSucceeded ? 'successful' : 'failed'} Toast callback`, async t => {
  const f = await fixture(t)
  f.emit(shown); f.emit(result(runSucceeded, runSucceeded ? 'Run Succeeded' : 'Run Failed', true)); await flush()
  const original = { text: feedback(f).textContent, role: feedback(f).getAttribute('role') }
  const button = f.document.querySelector<HTMLButtonElement>('[data-toast-id="toast-1"] button')!
  button.click(); await flush()
  f.emit({ ...identity, type: 'outcome', revision: 0, eventId: 'toast-action-1', succeeded: callbackSucceeded, message: callbackSucceeded ? 'Toast Callback Succeeded' : 'Toast Callback Failed' }); await flush()
  f.emit(retire()); await flush()
  assert.equal(f.document.querySelector('[data-toast-id="toast-1"]'), null)
  assert.equal(button.disabled, true, 'detached Toast controls are explicitly disabled on retirement')
  assert.deepEqual({ text: feedback(f).textContent, role: feedback(f).getAttribute('role') }, original)
  assert.equal(f.opens, 1, 'retirement does not replay the command')
})

test('foreign retirement is ignored and an ordinary run outcome still completes immediately', async t => {
  const f = await fixture(t); f.emit(shown); f.emit(result(true, 'Complete', true)); await flush()
  f.emit(retire('other-session')); assert.ok(f.document.querySelector('[data-toast-id="toast-1"]'))
  f.emit(retire('session-a', 1)); assert.ok(f.document.querySelector('[data-toast-id="toast-1"]'), 'A future screen revision cannot retire this screen')
  const button = f.document.querySelector<HTMLButtonElement>('[data-toast-id="toast-1"] button')!
  f.emit(result(true, 'Complete')); await flush()
  assert.equal(button.disabled, true)
  assert.equal(feedback(f).textContent, 'Command Complete')
})

test('starting another session retires old controls and ignores late old results, cards, and retirement', async t => {
  const f = await fixture(t); f.emit(shown); f.emit(result(true, 'Pending', true)); await flush()
  const oldButton = f.document.querySelector<HTMLButtonElement>('[data-toast-id="toast-1"] button')!
  f.emit({ ...identity, sessionId: 'session-b', type: 'launching', revision: 0, launch, mode: 'no-view' })
  f.emit({ ...identity, sessionId: 'session-b', type: 'ready', revision: 0, root: { type: 'root', props: {}, children: [] } })
  f.emit({ ...identity, type: 'outcome', eventId: 'run', revision: 0, succeeded: false, message: 'Old result', feedbackPending: true })
  f.emit({ ...shown, type: 'toast', title: 'Old Late Card' }); f.emit(retire('session-a'))
  await flush()
  assert.equal(f.document.querySelector('[data-toast-id="toast-1"]'), null)
  assert.equal(oldButton.disabled, true)
  assert.equal(feedback(f).textContent, 'Running Command')
  assert.equal(f.opens, 1)
})

test('retirement, cutoff and feedback-pending messages have strict discriminated shapes', () => {
  for (const type of ['retired', 'feedback-expired']) {
    const message = { ...retire(), type }
    assert.equal(isUserRaycastViewMessage(message), true)
    for (const patch of [{ message: 'Injected' }, { eventId: 'run' }, { succeeded: true }, { sessionId: '' }, { revision: -1 }, { revision: Number.MAX_SAFE_INTEGER + 1 }]) assert.equal(isUserRaycastViewMessage({ ...message, ...patch }), false)
  }
  assert.equal(isUserRaycastViewMessage(result(true, 'Complete', true)), true)
  for (const invalid of [result(true, 'Complete', false), result(true, 'Complete', 'true'), { ...result(true, 'Complete', true), eventId: 'toast-action-1' }, { ...result(true, 'Complete', true), feedbackPending: 1 }]) {
    assert.equal(isUserRaycastViewMessage(invalid), false)
  }
})

test('the Host feedback cutoff removes notification controls while an accepted callback still finishes', async t => {
  const f = await fixture(t); f.emit({ ...shown, style: 'animated' }); f.emit(result(true, 'Complete', true))
  const control = f.document.querySelector<HTMLButtonElement>('[data-toast-action]')!
  control.click(); await flush(); assert.equal(f.events.length, 1)
  const expired = { ...identity, revision: 0, type: 'feedback-expired' }
  f.emit({ ...expired, sessionId: 'foreign' }); f.emit({ ...expired, revision: 1 })
  assert.ok(f.document.querySelector('[data-toast-id]'))
  f.emit(expired)
  assert.equal(f.document.querySelector('[data-toast-id]'), null)
  assert.equal(control.disabled, true); control.click(); await flush(); assert.equal(f.events.length, 1)
  f.emit({ ...identity, type: 'outcome', revision: 0, eventId: 'toast-action-1', succeeded: true, message: '' })
  f.emit(retire()); assert.equal(feedback(f).textContent, 'Command Complete')
})
