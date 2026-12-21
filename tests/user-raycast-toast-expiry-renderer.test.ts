import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test, type TestContext } from 'node:test'
import { createUserRaycastToasts } from '../src/user-raycast-toast-renderer.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { toastClock } from './fixtures/user-raycast-toast-clock.ts'
const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))
const shown = { type: 'toast', extensionId: 'expiry-fixture', sessionId: 'session', revision: 0, feedbackKind: 'toast', toastId: 'toast-1', toastRevision: 1, toastOperation: 'show', title: 'Saved', message: 'Complete', style: 'success' } as const

function fixture(t: TestContext) {
  const dom = new JSDOM('<!doctype html><body><button id="outside">Outside</button></body>', { pretendToBeVisual: true }), document = dom.window.document as Document, time = toastClock()
  const requests: UserRaycastMessage[] = [], errors: unknown[] = [], actions: string[] = []
  let action = async () => {}, dismiss = async () => {}, rejectDismiss = false
  const toasts = createUserRaycastToasts(document, {
    clock: time.clock,
    dismiss: async (frame, current) => { assert.ok(current()); requests.push(frame); await dismiss(); if (rejectDismiss) throw Error('Expiry Rejected') },
    run: async (_frame, callback) => { actions.push(callback.eventId); await action() },
    restoreFocus: () => document.getElementById('outside')!.focus(), decorate: () => {}, error: error => { errors.push(error) },
  })
  document.body.append(toasts.element)
  t.after(() => { toasts.clear(); toasts.dispose?.(); dom.window.close(); assert.equal(time.pending().length, 0) })
  return { dom, document, time, requests, errors, actions, toasts, holdAction: (next: () => Promise<void>) => { action = next }, holdDismiss: (next: () => Promise<void>) => { dismiss = next }, rejectDismiss: (value: boolean) => { rejectDismiss = value } }
}

test('finished notifications request exact owned dismissal after a five-second reading window', async t => {
  const f = fixture(t); f.toasts.update(shown)
  f.time.advance(4999); await flush(); assert.equal(f.requests.length, 0)
  f.time.advance(1); await flush(); assert.equal(f.requests.length, 1)
  assert.equal(f.requests[0]!.toastRevision, 1)
  assert.ok(f.document.querySelector('[data-toast-id]'), 'expiry waits for its child confirmation')
  f.toasts.dismissed({ ...shown, type: 'toast-dismissed', disposition: 'dismissed' })
  assert.equal(f.document.querySelector('[data-toast-id]'), null)
  assert.deepEqual(f.errors, [])
})

test('Animated notifications stay visible until changed, and a final failure gets a fresh reading window', async t => {
  const f = fixture(t); f.toasts.update({ ...shown, style: 'animated' })
  f.time.advance(60_000); await flush()
  assert.equal(f.requests.length, 0); assert.equal(f.time.pending().length, 0)
  const indicator = f.document.querySelector<HTMLElement>('[data-toast-working]')!
  assert.ok(indicator); assert.equal(indicator.getAttribute('aria-hidden'), 'true'); assert.ok(indicator.classList.contains('motion-safe:animate-spin'))
  assert.match(f.toasts.element.textContent!, /Working/)
  f.toasts.update({ ...shown, style: 'failure', title: 'Could Not Save', toastOperation: 'update', toastRevision: 2 })
  assert.equal(f.document.querySelector('[data-toast-working]'), null)
  assert.equal(f.document.querySelector('[data-toast-id]')!.getAttribute('role'), 'alert')
  f.time.advance(4999); await flush(); assert.equal(f.requests.length, 0)
  f.time.advance(1); await flush(); assert.equal(f.requests[0]!.toastRevision, 2)
})

test('hover pauses the remaining reading time instead of renewing or expiring the row', async t => {
  const f = fixture(t); f.toasts.update(shown)
  const row = f.document.querySelector<HTMLElement>('[data-toast-id]')!
  f.time.advance(2000); row.dispatchEvent(new f.dom.window.MouseEvent('mouseenter'))
  f.time.advance(20_000); await flush(); assert.equal(f.requests.length, 0)
  row.dispatchEvent(new f.dom.window.MouseEvent('mouseleave'))
  f.time.advance(2999); await flush(); assert.equal(f.requests.length, 0)
  f.time.advance(1); await flush(); assert.equal(f.requests.length, 1)
})

test('keyboard focus preserves the remaining time through movement within the notification', async t => {
  const f = fixture(t); f.toasts.update({ ...shown, primaryAction: { title: 'Open', eventId: 'toast-action-1' } })
  const action = f.document.querySelector<HTMLButtonElement>('[data-toast-action]')!, dismiss = f.document.querySelector<HTMLButtonElement>('[data-toast-dismiss]')!
  f.time.advance(1000); action.focus(); f.time.advance(10_000); await flush(); assert.equal(f.requests.length, 0)
  dismiss.focus(); await flush(); f.time.advance(10_000); await flush(); assert.equal(f.requests.length, 0)
  const outside = f.document.getElementById('outside')!; outside.focus(); await flush()
  f.time.advance(3999); await flush(); assert.equal(f.requests.length, 0)
  f.time.advance(1); await flush(); assert.equal(f.requests.length, 1)
  f.toasts.dismissed({ ...shown, type: 'toast-dismissed', disposition: 'dismissed' })
  assert.equal(f.document.activeElement, outside)
})

test('an accepted Toast callback pauses expiry until its matching outcome arrives', async t => {
  const f = fixture(t), read = Promise.withResolvers<void>()
  f.holdAction(() => read.promise)
  f.toasts.update({ ...shown, primaryAction: { title: 'Read', eventId: 'toast-action-1' } })
  f.time.advance(1000); f.document.querySelector<HTMLButtonElement>('[data-toast-action]')!.click(); await flush()
  f.time.advance(10_000); await flush(); assert.equal(f.requests.length, 0)
  read.resolve(); await flush(); f.time.advance(10_000); await flush(); assert.equal(f.requests.length, 0, 'provider return alone does not acknowledge an accepted callback')
  assert.equal(f.toasts.complete('foreign'), false)
  assert.equal(f.toasts.complete('toast-action-1'), true)
  f.time.advance(3999); await flush(); assert.equal(f.requests.length, 0)
  f.time.advance(1); await flush(); assert.equal(f.requests.length, 1)
  assert.deepEqual(f.actions, ['toast-action-1'])
})

test('new content renews its reading window, while old timers cannot remove its replacement', async t => {
  const f = fixture(t); f.toasts.update(shown)
  const old = f.time.pending()[0]!
  f.time.advance(3000); f.toasts.update({ ...shown, title: 'Replacement', toastOperation: 'update', toastRevision: 2 })
  assert.equal(old.cleared, true); old.callback(); await flush(); assert.equal(f.requests.length, 0)
  f.time.advance(4999); await flush(); assert.equal(f.requests.length, 0)
  f.time.advance(1); await flush(); assert.equal(f.requests[0]!.toastRevision, 2)
  old.callback(); await flush(); assert.equal(f.requests.length, 1)
})

test('hidden documents and inactive owners pause the same remaining reading window', async t => {
  const f = fixture(t); f.toasts.update(shown)
  f.time.advance(2000)
  Object.defineProperty(f.document, 'hidden', { value: true, writable: true, configurable: true })
  f.document.dispatchEvent(new f.dom.window.Event('visibilitychange'))
  f.time.advance(20_000); await flush(); assert.equal(f.requests.length, 0)
  Object.defineProperty(f.document, 'hidden', { value: false })
  f.document.dispatchEvent(new f.dom.window.Event('visibilitychange'))
  f.time.advance(500); f.toasts.setBlocked(true)
  f.time.advance(20_000); await flush(); assert.equal(f.requests.length, 0)
  f.toasts.setBlocked(false)
  f.time.advance(2499); await flush(); assert.equal(f.requests.length, 0)
  f.time.advance(1); await flush(); assert.equal(f.requests.length, 1)
})

test('failed automatic dismissal reports once and waits for a new update before retrying', async t => {
  const f = fixture(t); f.rejectDismiss(true); f.toasts.update(shown)
  f.time.advance(5000); await flush(); assert.equal(f.requests.length, 1); assert.equal(f.errors.length, 1)
  f.time.advance(60_000); await flush(); assert.equal(f.requests.length, 1); assert.equal(f.time.pending().length, 0)
  assert.ok(f.document.querySelector('[data-toast-id]'))
  f.rejectDismiss(false); f.toasts.update({ ...shown, title: 'Try Again', toastOperation: 'update', toastRevision: 2 })
  f.time.advance(5000); await flush(); assert.equal(f.requests.length, 2)
})

test('hide, clear and dispose cancel timers, and cleared rows cannot expire a new session', async t => {
  const f = fixture(t); f.toasts.update(shown)
  const hidden = f.time.pending()[0]!
  f.toasts.update({ ...shown, toastOperation: 'hide', toastRevision: 2 })
  assert.equal(f.time.pending().length, 0)
  f.toasts.update({ ...shown, toastRevision: 3 })
  const cleared = f.time.pending()[0]!
  f.toasts.clear(); assert.equal(f.time.pending().length, 0)
  f.toasts.update({ ...shown, sessionId: 'replacement' })
  hidden.callback(); cleared.callback(); await flush(); assert.equal(f.requests.length, 0)
  const disposed = f.time.pending()[0]!
  f.toasts.dispose(); disposed.callback(); await flush()
  assert.equal(f.time.pending().length, 0); assert.equal(f.toasts.update(shown), 'discarded')
  f.document.dispatchEvent(new f.dom.window.Event('visibilitychange')); f.time.advance(10_000); await flush(); assert.equal(f.requests.length, 0)
})

test('a late failed expiry confirmation cannot report an error into a replacement session', async t => {
  const f = fixture(t), delivery = Promise.withResolvers<void>()
  f.holdDismiss(() => delivery.promise); f.toasts.update(shown)
  f.time.advance(5000); await flush(); assert.equal(f.requests.length, 1)
  f.toasts.clear(); f.toasts.update({ ...shown, sessionId: 'replacement', title: 'New Session' })
  delivery.reject(Error('Old Confirmation Failed')); await flush()
  assert.equal(f.errors.length, 0)
  assert.match(f.toasts.element.textContent!, /New Session/)
  assert.equal(f.time.pending().length, 1)
})

test('pending notification actions keep focus in the card and cannot run twice', async t => {
  const f = fixture(t)
  f.toasts.update({ ...shown, primaryAction: { title: 'Open', eventId: 'toast-action-1' },
    secondaryAction: { title: 'Retry', eventId: 'toast-action-2' } })
  const primary = f.document.querySelector<HTMLButtonElement>('[data-toast-action="primaryAction"]')!
  const secondary = f.document.querySelector<HTMLButtonElement>('[data-toast-action="secondaryAction"]')!
  for (const [button, peer, id] of [[primary, secondary, 'toast-action-1'], [secondary, primary, 'toast-action-2']] as const) {
    button.focus()
    button.click()
    button.click()
    await flush()
    assert.equal(button.disabled, true)
    assert.equal(peer.disabled, true)
    assert.equal(f.document.activeElement, button.closest('[data-toast-id]'))
    assert.equal(f.toasts.complete(id), true)
    assert.equal(button.disabled, false)
    assert.equal(f.document.activeElement, button)
    assert.equal(peer.disabled, false)
  }
  assert.deepEqual(f.actions, ['toast-action-1', 'toast-action-2'])
})

test('dismissal keeps focus until confirmation and leaves a later focus choice alone', async t => {
  const f = fixture(t)
  for (const navigateAway of [false, true]) {
    f.toasts.update(shown)
    const dismiss = f.document.querySelector<HTMLButtonElement>('[data-toast-dismiss]')!
    dismiss.focus()
    dismiss.click()
    dismiss.click()
    await flush()
    assert.equal(dismiss.disabled, true)
    assert.equal(f.document.activeElement, dismiss.closest('[data-toast-id]'))
    const other = f.document.body.appendChild(f.document.createElement('button'))
    if (navigateAway) other.focus()
    f.toasts.dismissed({ ...shown, type: 'toast-dismissed', disposition: 'dismissed' })
    assert.equal(f.document.activeElement, navigateAway ? other : f.document.getElementById('outside'))
    assert.equal(dismiss.isConnected, false)
  }
  assert.equal(f.requests.length, 2)
})

test('a rejected dismissal keeps the button ready for a keyboard retry', async t => {
  const f = fixture(t)
  f.toasts.update(shown)
  const dismiss = f.document.querySelector<HTMLButtonElement>('[data-toast-dismiss]')!
  f.rejectDismiss(true)
  dismiss.focus()
  dismiss.click()
  await flush()
  assert.equal(f.errors.length, 1)
  assert.equal(f.document.activeElement, dismiss)
  assert.equal(dismiss.disabled, false)
  f.rejectDismiss(false)
  dismiss.click()
  await flush()
  assert.equal(f.requests.length, 2)
})

test('removing a focused action moves focus to Dismiss without leaving the notification', t => {
  const f = fixture(t)
  f.toasts.update({ ...shown, primaryAction: { title: 'Open', eventId: 'toast-action-1' } })
  f.document.querySelector<HTMLButtonElement>('[data-toast-action]')!.focus()
  f.toasts.update({ ...shown, toastOperation: 'update', toastRevision: 2 })
  assert.equal(f.document.activeElement, f.document.querySelector('[data-toast-dismiss]'))
})

test('a delayed notification action cannot take focus back from the command', async t => {
  const f = fixture(t)
  f.toasts.update({ ...shown, primaryAction: { title: 'Open', eventId: 'toast-action-1' } })
  const button = f.document.querySelector<HTMLButtonElement>('[data-toast-action]')!
  button.focus()
  button.click()
  await flush()
  const outside = f.document.getElementById('outside')!
  outside.focus()
  assert.equal(f.toasts.complete('toast-action-1'), true)
  assert.equal(f.document.activeElement, outside)
  f.time.advance(5000)
  await flush()
  assert.equal(f.requests.length, 1)
})

test('replacing a pending action leaves Dismiss focused after the old reply', async t => {
  const f = fixture(t)
  f.toasts.update({ ...shown, primaryAction: { title: 'Open', eventId: 'toast-action-1' } })
  const button = f.document.querySelector<HTMLButtonElement>('[data-toast-action]')!
  button.focus()
  button.click()
  await flush()
  f.toasts.update({ ...shown, toastOperation: 'update', toastRevision: 2 })
  const dismiss = f.document.querySelector('[data-toast-dismiss]')
  assert.ok(dismiss)
  assert.equal(f.document.activeElement, dismiss)
  assert.equal(f.toasts.complete('toast-action-1'), true)
  assert.equal(f.document.activeElement, dismiss)
  assert.equal(f.document.querySelector('[data-toast-id]')!.hasAttribute('tabindex'), false)
})
