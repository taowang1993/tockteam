import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test, type TestContext } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'
const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))
const identity = { extensionId: 'toast-fixture', sessionId: 'session', revision: 0 }
const shown = { ...identity, type: 'toast', feedbackKind: 'toast', title: 'Saved <b>Literally</b>', message: 'Body 文', style: 'success', toastId: 'toast-1', toastRevision: 1, toastOperation: 'show', primaryAction: { title: 'Open Item', eventId: 'toast-action-1', shortcut: '{"key":"o","modifiers":["cmd"]}' } } as const
async function fixture(t: TestContext, onEvent: (event: UserRaycastEvent) => Promise<void> = async () => {}) {
  const dom = new JSDOM('<!doctype html><html><body><button id="outside">Outside</button></body></html>'), document = dom.window.document as Document
  let listener: (message: UserRaycastMessage) => void = () => {}
  const events: UserRaycastEvent[] = []
  const receipts: Array<{ event: Extract<UserRaycastEvent, { kind: 'toastApplied' }>; present: boolean; text: string }> = []
  const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, hasPrevious: false, digest: 'a'.repeat(64) }), userRaycastOpen: async () => listener({ ...identity, type: 'ready', root: { type: 'root', props: {searchable:true}, children: [{ type: 'raycast-list', props: {}, children: [] }] } }), userRaycastEvent: async (event: UserRaycastEvent) => { if (event.kind === 'toastApplied') { const row = document.querySelector(`[data-toast-id="${event.toastId}"]`); receipts.push({ event, present: row !== null, text: row?.textContent ?? '' }) } else events.push(event); await onEvent(event) }, userRaycastClose: async () => {}, onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => { listener = () => {} } } } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element); t.after(() => { view.dispose(); dom.window.close() }); await flush()
  document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  return { document, dom, view, events, receipts, emit: (message: UserRaycastMessage) => listener(message) }
}
test('Toast presentation retains literal title, message, status and actions in a separate notification stack', async t => {
  const f = await fixture(t); f.emit(shown)
  const card = f.document.querySelector<HTMLElement>('[data-toast-id="toast-1"]')
  assert.ok(card); assert.match(card.textContent!, /Saved <b>Literally<\/b>/); assert.match(card.textContent!, /Body 文/); assert.equal(card.querySelector('b'), null)
  assert.equal(card.dataset.toastStyle, 'success'); assert.equal(card.querySelector('button')?.textContent?.includes('Open Item'), true)
  f.emit({ ...shown, toastId: 'toast-2', toastRevision: 2, title: 'Second', primaryAction: { title: 'Retry', eventId: 'toast-action-2' } })
  assert.equal(f.document.querySelectorAll('[data-toast-id]').length, 2)
})
test('updates retain keyboard focus and hide revokes detached buttons', async t => {
  const f = await fixture(t); f.emit(shown)
  const old = f.document.querySelector<HTMLButtonElement>('[data-toast-id] button')!; assert.ok(old); old.focus()
  f.emit({ ...shown, toastOperation: 'update', toastRevision: 2, title: 'Updated', style: 'animated', primaryAction: { title: 'Open Updated Item', eventId: 'toast-action-2' } })
  assert.equal(f.document.activeElement, old); assert.match(old.textContent!, /Open Updated Item/)
  const { primaryAction: _action, ...hidden } = shown; f.emit({ ...hidden, toastOperation: 'hide', toastRevision: 3 })
  assert.equal(f.document.querySelector('[data-toast-id]'), null); old.click(); await flush(); assert.deepEqual(f.events, [])
})
test('a visible Toast action uses current screen identity and its exact owned Toast version', async t => {
  const f = await fixture(t); f.emit(shown)
  f.emit({ ...identity, type: 'patch', revision: 1, root: { type: 'root', props: {}, children: [{ type: 'raycast-list', props: {}, children: [] }] } })
  const button = f.document.querySelector<HTMLButtonElement>('[data-toast-id] button')!; assert.ok(button); button.click(); await flush()
  assert.deepEqual(f.events, [{ sessionId: 'session', revision: 1, kind: 'toastAction', eventId: 'toast-action-1', toastId: 'toast-1', toastRevision: 1 }])
  assert.equal(button.disabled, true)
  f.emit({ ...identity, type: 'outcome', revision: 1, eventId: 'toast-action-1', succeeded: true, message: '' }); assert.equal(button.disabled, false)
})
test('foreign and retired Toast frames do not revive controls or steal outside focus', async t => {
  const f = await fixture(t); const outside = f.document.getElementById('outside')!; outside.focus(); f.emit(shown)
  assert.equal(f.document.activeElement, outside)
  f.emit({ ...shown, sessionId: 'foreign', toastRevision: 2, title: 'Foreign' }); assert.doesNotMatch(f.document.querySelector('[data-toast-id]')!.textContent!, /Foreign/)
  f.emit({ ...identity, type: 'error', message: 'Stopped' }); assert.equal(f.document.querySelector('[data-toast-id]'), null)
  f.emit({ ...shown, toastRevision: 3 }); assert.equal(f.document.querySelector('[data-toast-id]'), null)
})
test('Toast shortcuts use the shared keyboard policy and stop dispatching while an action is pending', async t => {
  const f = await fixture(t); f.emit(shown)
  const control = f.document.querySelector<HTMLButtonElement>('[data-toast-id] button')!; assert.ok(control)
  assert.equal(control.getAttribute('aria-keyshortcuts'), 'Meta+O')
  const key = () => control.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'o', metaKey: true, bubbles: true, cancelable: true }))
  key(); await flush(); assert.equal(f.events.length, 1); key(); await flush(); assert.equal(f.events.length, 1)
})
test('removing a shortcut and action revokes old controls without disturbing the command screen', async t => {
  const f = await fixture(t); f.emit(shown)
  const control = f.document.querySelector<HTMLButtonElement>('[data-toast-id] button')!; assert.ok(control)
  f.emit({ ...shown, toastOperation: 'update', toastRevision: 2, primaryAction: { title: 'No Shortcut', eventId: 'toast-action-2' } })
  assert.equal(control.hasAttribute('aria-keyshortcuts'), false)
  const { primaryAction: _action, ...withoutAction } = shown
  f.emit({ ...withoutAction, toastOperation: 'update', toastRevision: 3 }); control.click(); await flush(); assert.equal(f.events.length, 0)
  assert.equal(f.document.querySelector('[data-toast-id] button[data-toast-action]'), null)
  assert.ok(f.document.querySelector('[aria-label="Search Extension"]'))
})
test('a Toast shortcut does not replace native text editing gestures', async t => {
  const f = await fixture(t); f.emit({ ...shown, primaryAction: { title: 'Toast Copy', eventId: 'toast-action-1', shortcut: '{"key":"c","modifiers":["cmd"]}' } })
  const search = f.document.querySelector<HTMLInputElement>('[aria-label="Search Extension"]')!; assert.ok(search); search.value = 'Selection'; search.focus(); search.select()
  const event = new f.dom.window.KeyboardEvent('keydown', { key: 'c', metaKey: true, bubbles: true, cancelable: true }); search.dispatchEvent(event); await flush()
  assert.equal(event.defaultPrevented, false); assert.deepEqual(f.events, []); assert.equal(search.selectionStart, 0); assert.equal(search.selectionEnd, 9)
})

test('a Toast callback runs independently of a pending view action and cannot release that action', async t => {
  const f = await fixture(t)
  const viewAction = { type: 'patch', ...identity, revision: 1, root: { type: 'root', props: {}, children: [{ type: 'raycast-detail', props: { markdown: 'Current View' }, children: [{ type: 'raycast-action-panel', props: {}, children: [{ type: 'raycast-action', props: { title: 'Save View', actionEventId: 'view-action', shortcut: '{"key":"k","modifiers":["cmd"]}' }, children: [] }] }] }] } } as unknown as UserRaycastMessage
  f.emit(viewAction)
  const origin = f.document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="view-action"]')!
  origin.click(); await flush()
  assert.equal(origin.disabled, true)

  f.emit({ ...shown, revision: 1 })
  const toast = f.document.querySelector<HTMLButtonElement>('[data-toast-id="toast-1"] button')!
  f.view.element.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'o', metaKey: true, bubbles: true, cancelable: true }))
  await flush()
  assert.deepEqual(f.events, [
    { sessionId: 'session', revision: 1, eventId: 'view-action', kind: 'action' },
    { sessionId: 'session', revision: 1, kind: 'toastAction', eventId: 'toast-action-1', toastId: 'toast-1', toastRevision: 1 },
  ])
  toast.click(); await flush(); assert.equal(f.events.length, 2)

  f.emit({ ...identity, revision: 1, type: 'outcome', eventId: 'toast-action-1', succeeded: true, message: '' })
  assert.equal(origin.disabled, true, 'a Toast result cannot release the unrelated pending view action')
  f.emit({ ...identity, revision: 1, type: 'outcome', eventId: 'view-action', succeeded: true, message: '' })
  assert.equal(origin.disabled, false)
})

test('Toast callback slots are independent per row and row replacement, hide, and clear revoke old controls', async t => {
  const f = await fixture(t)
  f.emit(shown)
  f.emit({ ...shown, toastId: 'toast-2', toastRevision: 1, title: 'Second Toast', primaryAction: { title: 'Retry', eventId: 'toast-action-2' } })
  const first = f.document.querySelector<HTMLButtonElement>('[data-toast-id="toast-1"] button')!
  const second = f.document.querySelector<HTMLButtonElement>('[data-toast-id="toast-2"] button')!
  first.click(); await flush()
  assert.equal(first.disabled, true)
  first.click(); await flush(); assert.equal(f.events.length, 1, 'one Toast row cannot accept overlapping callbacks')
  assert.equal(second.disabled, false, 'another Toast row remains actionable')
  second.click(); await flush(); assert.equal(f.events.length, 2)

  f.emit({ ...shown, toastOperation: 'update', toastRevision: 2, title: 'Replacement', primaryAction: { title: 'Open Replacement', eventId: 'toast-action-3' } })
  assert.equal(first.disabled, true, 'replacing a row does not forget its accepted callback')
  f.emit({ ...identity, type: 'outcome', eventId: 'toast-action-1', succeeded: true, message: '' })
  assert.equal(first.disabled, false); assert.equal(second.disabled, true, 'settling one row cannot release another row callback')
  first.click(); await flush(); assert.equal(f.events.length, 3)
  const replacement = f.document.querySelector<HTMLButtonElement>('[data-toast-id="toast-1"] button')!
  const { primaryAction: _action, ...hideFrame } = { ...shown, toastId: 'toast-1', toastRevision: 3 }
  f.emit({ ...hideFrame, toastOperation: 'hide' }); replacement.click(); await flush()
  assert.equal(f.document.querySelector('[data-toast-id="toast-1"]'), null)
  assert.equal(f.events.length, 3, 'hiding revokes the replacement control')
  second.click(); await flush(); assert.equal(f.events.length, 3, 'the second row remains pending until its own outcome')
  f.emit({ ...identity, type: 'error', message: 'Stopped' }); first.click(); second.click(); await flush()
  assert.equal(f.events.length, 3, 'clearing the stack revokes every remaining control')
})

test('a Toast action dispatches without waiting for an unrelated pending field acknowledgement', async t => {
  let release!: () => void, fieldStarted!: () => void
  const blocked = new Promise<void>(resolve => { release = resolve }), started = new Promise<void>(resolve => { fieldStarted = resolve })
  const f = await fixture(t, async event => { if (event.kind === 'fieldChanged') { fieldStarted(); await blocked } })
  f.emit({ ...identity, type: 'patch', revision: 1, root: { type: 'root', props: {}, children: [{ type: 'raycast-form', props: { formId: 'form-1' }, children: [
    { type: 'raycast-text-field', props: { id: 'name', title: 'Name', fieldKind: 'text', value: 'First', fieldEventId: 'field-name' }, children: [] },
    { type: 'raycast-action', props: { title: 'Submit', actionEventId: 'submit' }, children: [] },
  ] }] } } as unknown as UserRaycastMessage)
  const input = f.document.querySelector<HTMLInputElement>('input[aria-label="Name"]')!
  input.value = 'Edited'; input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true })); await started
  f.emit({ ...shown, revision: 1 })
  f.document.querySelector<HTMLButtonElement>('[data-toast-id="toast-1"] button')!.click(); await flush()
  const dispatchedDuringPendingField = f.events.filter(event => event.kind === 'toastAction').map(event => ({ kind: event.kind, eventId: event.eventId }))
  release(); await flush()
  assert.deepEqual(dispatchedDuringPendingField, [{ kind: 'toastAction', eventId: 'toast-action-1' }])
})

test('hidden accepted Toast callbacks retain bounded slots until their own matching outcomes', async t => {
  const f = await fixture(t)
  for (let index = 0; index < 32; index++) {
    const frame = { ...shown, toastId: `toast-${index + 1}`, toastRevision: index * 2 + 1, primaryAction: { title: 'Continue', eventId: `toast-action-${index + 1}` } }
    f.emit(frame)
    f.document.querySelector<HTMLButtonElement>('[data-toast-id] button')!.click(); await flush()
    const { primaryAction: _action, ...hidden } = frame
    f.emit({ ...hidden, toastOperation: 'hide', toastRevision: index * 2 + 2 })
  }
  assert.equal(f.events.length, 32)
  f.emit({ ...shown, toastId: 'toast-33', toastRevision: 65, primaryAction: { title: 'Replacement', eventId: 'toast-action-33' } })
  const replacement = f.document.querySelector<HTMLButtonElement>('[data-toast-id="toast-33"] button')!
  assert.equal(replacement.disabled, true)
  f.emit({ ...identity, sessionId: 'foreign', type: 'outcome', eventId: 'toast-action-1', succeeded: true, message: '' })
  assert.equal(replacement.disabled, true, 'a foreign outcome cannot release a current callback slot')
  f.emit({ ...identity, type: 'outcome', eventId: 'toast-action-1', succeeded: true, message: '' })
  assert.equal(replacement.disabled, false)
  replacement.click(); await flush(); assert.equal(f.events.length, 33)
  assert.equal(replacement.disabled, true)
  replacement.click(); await flush(); assert.equal(f.events.length, 33)
})

test('Toast application receipts follow actual DOM show, update and removal', async t => {
  const f = await fixture(t)
  f.emit(shown)
  assert.equal(f.receipts.length, 1)
  assert.deepEqual(f.receipts[0]!.event, { sessionId: 'session', revision: 0, eventId: 'toast-presentation', kind: 'toastApplied', toastId: 'toast-1', toastRevision: 1, toastOperation: 'show', disposition: 'applied' })
  assert.equal(f.receipts[0]!.present, true); assert.match(f.receipts[0]!.text, /Saved <b>Literally<\/b>/)
  f.emit({ ...shown, toastOperation: 'update', toastRevision: 2, title: 'Applied Update' })
  assert.match(f.receipts[1]!.text, /Applied Update/)
  assert.equal(f.receipts[1]!.event.disposition, 'applied')
  const { primaryAction: _action, ...hidden } = shown
  f.emit({ ...hidden, toastOperation: 'hide', toastRevision: 3 })
  assert.equal(f.receipts[2]!.present, false); assert.equal(f.receipts[2]!.event.toastOperation, 'hide')
  assert.equal(f.receipts[2]!.event.disposition, 'applied')
  f.emit({ ...hidden, toastOperation: 'hide', toastRevision: 4 })
  assert.equal(f.receipts[3]!.event.disposition, 'discarded', 'a missing row is not successful DOM removal')
})

test('a Toast receipt retains its captured screen identity while a later same-session render arrives', async t => {
  const delivery = Promise.withResolvers<void>()
  const f = await fixture(t, async event => { if (event.kind === 'toastApplied') await delivery.promise })
  f.emit(shown)
  f.emit({ ...identity, type: 'patch', revision: 1, root: { type: 'root', props: {}, children: [{ type: 'raycast-list', props: {}, children: [] }] } })
  assert.equal(f.receipts.length, 1)
  assert.equal(f.receipts[0]!.event.revision, 0)
  assert.equal(f.receipts[0]!.event.toastRevision, 1)
  assert.equal(f.document.querySelectorAll('[data-toast-id="toast-1"]').length, 1)
  delivery.resolve(); await flush()
  assert.deepEqual(f.events, [])
})

test('Dismiss Notification confirms removal without invoking a Toast action or losing the command screen', async t => {
  const f = await fixture(t); f.emit(shown)
  const dismiss = f.document.querySelector<HTMLButtonElement>('[aria-label="Dismiss Notification"]')
  assert.ok(dismiss, 'every notification needs a separate dismissal control')
  dismiss.focus(); dismiss.click(); await flush()
  assert.deepEqual(f.events, [{ sessionId: 'session', revision: 0, eventId: 'toast-dismiss', kind: 'toastDismiss', toastId: 'toast-1', toastRevision: 1 }])
  assert.ok(f.document.querySelector('[data-toast-id="toast-1"]'), 'the row remains until its child confirms dismissal')
  assert.equal(dismiss.disabled, true)
  dismiss.click(); await flush(); assert.equal(f.events.length, 1)
  f.emit({ ...identity, type: 'toast-dismissed', toastId: 'toast-1', toastRevision: 1, disposition: 'dismissed' })
  assert.equal(f.document.querySelector('[data-toast-id]'), null)
  assert.ok(f.document.querySelector('[aria-label="Search Extension"]'))
  assert.notEqual(f.document.activeElement, f.document.body, 'removing the focused close control restores command focus')
  dismiss.click(); await flush(); assert.equal(f.events.length, 1)
})

test('an update arriving before dismissal dispatch leaves its replacement dismissible', async t => {
  const f = await fixture(t); f.emit(shown)
  f.document.querySelector<HTMLButtonElement>('[aria-label="Dismiss Notification"]')!.click()
  f.emit({ ...shown, toastOperation: 'update', toastRevision: 2, title: 'Replacement' })
  await flush()
  assert.equal(f.events.length, 0, 'the superseded request is not sent')
  const dismiss = f.document.querySelector<HTMLButtonElement>('[aria-label="Dismiss Notification"]')!
  assert.equal(dismiss.disabled, false, 'a skipped request must not leave the new row waiting for a nonexistent reply')
  dismiss.click(); await flush()
  const event = f.events.at(-1)!; assert.equal(event.kind, 'toastDismiss')
  assert.ok(event.kind === 'toastDismiss'); assert.equal(event.toastRevision, 2)
})

test('a superseded or failed dismissal leaves the current row available without reviving detached controls', async t => {
  let reject = false
  const f = await fixture(t, async event => { if (event.kind === 'toastDismiss' && reject) throw Error('Dismissal Refused') })
  f.emit(shown)
  const dismiss = f.document.querySelector<HTMLButtonElement>('[aria-label="Dismiss Notification"]')!
  dismiss.click(); await flush()
  f.emit({ ...shown, toastOperation: 'update', toastRevision: 2, title: 'Newer Message' })
  f.emit({ ...identity, type: 'toast-dismissed', toastId: 'toast-1', toastRevision: 1, disposition: 'superseded' })
  assert.equal(dismiss.disabled, false); assert.match(f.document.querySelector('[data-toast-id]')!.textContent!, /Newer Message/)
  f.emit({ ...identity, type: 'toast-dismissed', toastId: 'toast-1', toastRevision: 1, disposition: 'dismissed' })
  assert.ok(f.document.querySelector('[data-toast-id]'), 'a stale confirmation cannot remove the replacement')
  reject = true; dismiss.click(); await flush()
  assert.equal(dismiss.disabled, false); assert.match(f.view.element.textContent!, /Dismissal Refused/)
  f.emit({ ...identity, type: 'error', message: 'Stopped' }); dismiss.click(); await flush()
  assert.equal(f.events.length, 2)
})
