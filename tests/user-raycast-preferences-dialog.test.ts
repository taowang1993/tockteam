import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import * as preferences from '../src/launcher-user-raycast-preferences.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const tick = () => new Promise<void>(resolve => setImmediate(resolve))
const request = { id: 'b'.repeat(64), digest: 'a'.repeat(64), command: 'caller' }
const presentation = { type: 'open', ...request, title: '<Caller & Settings>', editorId: 'c'.repeat(32) }
const passwordView = (overrides: Record<string, unknown> = {}) => ({ ...request, revision: null,
  definitions: [{ name: 'secret', kind: 'password', required: false, options: [], title: 'Secret' }], values: {}, passwords: [], missingRequired: [], invalidSaved: [], ...overrides })
type DialogFixtureOptions = { get?: (request: unknown) => unknown; update?: (request: unknown) => unknown; presented?: (request: unknown) => unknown; dismiss?: (request: unknown) => unknown; saved?: () => void; closed?: () => void }
function dialogFixture(t: import('node:test').TestContext, options: DialogFixtureOptions = {}) {
  const dom = new JSDOM('<!doctype html><html><body><button id="launcher">Launcher</button></body></html>')
  const document = dom.window.document as Document, proto = dom.window.HTMLDialogElement.prototype
  proto.showModal = function () { this.setAttribute('open', '') }
  proto.close = function () { this.removeAttribute('open'); this.dispatchEvent(new dom.window.Event('close')) }
  const listeners = new Set<(event: unknown) => void>(), gets: unknown[] = [], receipts: unknown[] = [], dismissed: unknown[] = [], updates: unknown[] = []
  let unsubscribeCount = 0, closeCalls = 0
  const bridge = {
    onUserRaycastPreferencesView: (listener: (event: unknown) => void) => { listeners.add(listener); return () => { if (listeners.delete(listener)) unsubscribeCount++ } },
    userRaycastPreferencesGet: async (value: unknown) => { gets.push(value); return options.get ? await options.get(value) : passwordView() },
    userRaycastPreferencesUpdate: async (value: unknown) => { updates.push(value); return options.update ? await options.update(value) : passwordView({ revision: 'd'.repeat(64), values: {}, passwords: ['secret'] }) },
    userRaycastPreferencesPresented: async (value: unknown) => { receipts.push(value); if (options.presented) await options.presented(value) },
    userRaycastPreferencesDismiss: async (value: unknown) => { dismissed.push(value); if (options.dismiss) await options.dismiss(value) },
    userRaycastClose: async () => { closeCalls++ },
  } as unknown as LauncherPreloadBridge
  const dialog = preferences.createUserRaycastPreferencesDialog(document, bridge, options)
  document.body.append(dialog.element)
  t.after(() => { dialog.dispose(); dom.window.close() })
  const emit = async (value: unknown): Promise<void> => { for (const listener of [...listeners]) listener(value); await tick(); await tick() }
  return { dom, document, bridge, dialog, listeners, gets, receipts, dismissed, updates, emit,
    get unsubscribeCount() { return unsubscribeCount }, get closeCalls() { return closeCalls } }
}
test('the caller preferences dialog waits for the actual form, preserves its command and revokes on close', async t => {
  const create = preferences.createUserRaycastPreferencesDialog
  assert.equal(typeof create, 'function', 'The launcher has an independent caller settings dialog')
  const dom = new JSDOM('<!doctype html><body><button id="caller">Caller</button></body>'), document = dom.window.document as Document
  const proto = dom.window.HTMLDialogElement.prototype
  proto.showModal = function () { this.setAttribute('open', '') }
  proto.close = function () { this.removeAttribute('open'); this.dispatchEvent(new dom.window.Event('close')) }
  const loading = Promise.withResolvers<unknown>(), receipts: unknown[] = [], dismissed: unknown[] = []
  let listener: (event: unknown) => void = () => {}, stopped = 0, unsubscribed = false
  const bridge = {
    onUserRaycastPreferencesView: (next: typeof listener) => { listener = next; return () => { unsubscribed = true } },
    userRaycastPreferencesGet: async (value: unknown) => { assert.deepEqual(value, request); return loading.promise },
    userRaycastPreferencesPresented: async (value: unknown) => { receipts.push(value) },
    userRaycastPreferencesDismiss: async (value: unknown) => { dismissed.push(value) },
    userRaycastClose: async () => { stopped++ },
  } as unknown as LauncherPreloadBridge
  const dialog = create(document, bridge); document.body.append(dialog.element)
  t.after(() => { loading.resolve({}); dialog.dispose(); dom.window.close() })
  const caller = document.querySelector<HTMLButtonElement>('#caller')!; caller.focus()
  listener(presentation); await tick()
  assert.equal(dialog.element.open, true); assert.deepEqual(receipts, []); assert.equal(stopped, 0)
  assert.equal(dialog.element.querySelector('h2')!.textContent, '<Caller & Settings> Preferences'); assert.equal(dialog.element.querySelector('h2 caller'), null)
  loading.resolve({ ...request, revision: null, definitions: [{ name: 'secret', kind: 'password', required: false, options: [] }], values: {}, passwords: [], missingRequired: [], invalidSaved: [] })
  await tick()
  assert.deepEqual(receipts, [{ editorId: presentation.editorId, applied: true }]); assert.equal(stopped, 0)
  const secret = dialog.element.querySelector('[data-preference-name="secret"]') as HTMLInputElement
  secret.value = 'private draft'; secret.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  dialog.element.dispatchEvent(new dom.window.Event('cancel', { cancelable: true }))
  await tick()
  assert.equal(dialog.element.open, false); assert.deepEqual(dismissed, [{ editorId: presentation.editorId }]); assert.equal(secret.value, '')
  assert.equal(document.activeElement, caller); assert.equal(stopped, 0)
  dialog.dispose(); assert.equal(unsubscribed, true)
})

test('a failed settings load closes the editor and sends a negative presentation receipt', async t => {
  const f = dialogFixture(t, { get: async () => { throw Error('private load details') } })
  await f.emit(presentation)
  assert.equal(f.dialog.element.open, false)
  assert.deepEqual(f.receipts, [{ editorId: presentation.editorId, applied: false }])
  assert.deepEqual(f.dismissed, [])
  assert.equal(f.closeCalls, 0)
})

test('closing during a pending load dismisses once and ignores the late view', async t => {
  const gate = Promise.withResolvers<unknown>(), f = dialogFixture(t, { get: () => gate.promise })
  try {
    await f.emit(presentation)
    assert.equal(f.dialog.element.open, true)
    const cancel = new f.dom.window.Event('cancel', { cancelable: true })
    f.dialog.element.dispatchEvent(cancel)
    assert.equal(cancel.defaultPrevented, true)
    assert.equal(f.dialog.element.open, false)
    assert.deepEqual(f.dismissed, [{ editorId: presentation.editorId }])
    gate.resolve(passwordView())
    await tick(); await tick()
    assert.deepEqual(f.receipts, [], 'A retired load cannot report successful presentation')
    assert.equal(f.dialog.element.querySelector('[data-preference-name]'), null)
  } finally { gate.resolve(passwordView()) }
})

test('foreign and stale close tokens cannot close the active editor', async t => {
  const f = dialogFixture(t), first = presentation, second = { ...presentation, editorId: 'd'.repeat(32) }
  await f.emit(first)
  assert.equal(f.dialog.element.open, true)
  await f.emit({ type: 'close', editorId: 'e'.repeat(32) })
  assert.equal(f.dialog.element.open, true)
  await f.emit({ type: 'close', editorId: first.editorId })
  assert.equal(f.dialog.element.open, false)
  await f.emit(second)
  assert.equal(f.dialog.element.open, true)
  await f.emit({ type: 'close', editorId: first.editorId })
  assert.equal(f.dialog.element.open, true)
  assert.deepEqual(f.receipts, [{ editorId: first.editorId, applied: true }, { editorId: second.editorId, applied: true }])
})

test('a queued native close event cannot dismiss the replacement editor', async t => {
  const f = dialogFixture(t)
  const dialog = f.dialog.element
  const opener = f.document.querySelector<HTMLButtonElement>('#launcher')!
  const closeEvents: Array<() => void> = []
  f.dom.window.HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
    closeEvents.push(() => this.dispatchEvent(new f.dom.window.Event('close')))
  }
  const first = presentation
  const second = { ...presentation, editorId: 'd'.repeat(32), title: 'Replacement Command' }
  opener.focus()
  await f.emit(first)
  await f.emit({ type: 'close', editorId: first.editorId })
  await f.emit(second)
  assert.equal(dialog.open, true)
  assert.equal(closeEvents.length, 1)
  const replacementFocus = f.document.activeElement
  assert.ok(dialog.contains(replacementFocus))

  closeEvents.shift()!()
  assert.equal(dialog.open, true)
  assert.equal(f.document.activeElement, replacementFocus)
  assert.deepEqual(f.receipts, [{ editorId: first.editorId, applied: true }, { editorId: second.editorId, applied: true }])
  assert.deepEqual(f.dismissed, [])

  dialog.close()
  closeEvents.shift()!()
  assert.equal(dialog.open, false)
  assert.equal(f.document.activeElement, opener)
  assert.deepEqual(f.dismissed, [{ editorId: second.editorId }])
})

test('a competing editor gets a negative receipt without losing current drafts', async t => {
  const f = dialogFixture(t), first = presentation, second = { ...presentation, editorId: 'd'.repeat(32), title: 'Other Extension' }
  await f.emit(first)
  const secret = f.dialog.element.querySelector('[data-preference-name="secret"]') as HTMLInputElement
  secret.value = 'keep this draft'; secret.dispatchEvent(new f.dom.window.Event('input', { bubbles: true })); secret.focus()
  await f.emit(second)
  assert.deepEqual(f.receipts, [{ editorId: first.editorId, applied: true }, { editorId: second.editorId, applied: false }])
  assert.equal(f.dialog.element.open, true)
  assert.equal(secret.value, 'keep this draft')
  assert.equal(f.document.activeElement, secret, 'A rejected competing editor does not steal focus')
  assert.equal(f.gets.length, 1)
})

test('a repeated active token only focuses the existing editor and keeps its draft', async t => {
  const f = dialogFixture(t)
  await f.emit(presentation)
  const secret = f.dialog.element.querySelector('[data-preference-name="secret"]') as HTMLInputElement
  secret.value = 'unsaved'; secret.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  const caller = f.document.querySelector('#launcher') as HTMLButtonElement; caller.focus()
  await f.emit(presentation)
  const headingId = f.dialog.element.getAttribute('aria-labelledby')
  assert.equal(f.document.activeElement?.id, headingId)
  assert.equal(secret.value, 'unsaved')
  assert.equal(f.gets.length, 1)
  assert.deepEqual(f.receipts, [{ editorId: presentation.editorId, applied: true }])
})

test('a failed presentation acknowledgement closes and revokes the editor', async t => {
  const f = dialogFixture(t, { presented: async () => { throw Error('private acknowledgement details') } })
  await f.emit(presentation)
  assert.equal(f.dialog.element.open, false)
  assert.deepEqual(f.receipts, [{ editorId: presentation.editorId, applied: true }, { editorId: presentation.editorId, applied: false }])
  assert.deepEqual(f.dismissed, [{ editorId: presentation.editorId }])
  assert.equal(f.closeCalls, 0)
})

test('Escape closes the dialog and key events stop before launcher root handlers', async t => {
  const f = dialogFixture(t); await f.emit(presentation)
  let rootKeys = 0
  f.document.body.addEventListener('keydown', () => { rootKeys++ })
  f.dialog.element.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'k', bubbles: true }))
  assert.equal(rootKeys, 0)
  const cancel = new f.dom.window.Event('cancel', { cancelable: true })
  f.dialog.element.dispatchEvent(cancel)
  assert.equal(cancel.defaultPrevented, true)
  assert.equal(f.dialog.element.open, false)
  assert.deepEqual(f.dismissed, [{ editorId: presentation.editorId }])
})

test('save reports success only after the update and clears password drafts without closing the launcher', async t => {
  const gate = Promise.withResolvers<unknown>(), saved: number[] = []
  const f = dialogFixture(t, { update: () => gate.promise, saved: () => saved.push(1) })
  try {
    await f.emit(presentation)
    const secret = f.dialog.element.querySelector('[data-preference-name="secret"]') as HTMLInputElement
    secret.value = 'new secret'; secret.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    f.dialog.element.querySelector<HTMLButtonElement>('[data-user-raycast-preference-action="save"]')!.click()
    await tick()
    assert.deepEqual(saved, [])
    assert.deepEqual(f.updates, [{ ...request, revision: null, patch: { secret: 'new secret' } }])
    const cancel = new f.dom.window.Event('cancel', { cancelable: true })
    f.dialog.element.dispatchEvent(cancel)
    assert.equal(cancel.defaultPrevented, true)
    assert.equal(f.dialog.element.open, true, 'Escape must not revoke a save that is already stopping its command')
    assert.deepEqual(f.dismissed, [])
    gate.resolve(passwordView({ revision: 'd'.repeat(64), passwords: ['secret'] }))
    await tick(); await tick()
    assert.deepEqual(saved, [1])
    assert.equal(secret.value, '')
    assert.equal(f.dialog.element.open, true)
    assert.equal(f.closeCalls, 0)
    assert.deepEqual(f.dismissed, [])
  } finally { gate.resolve(passwordView()) }
})

test('dispose unsubscribes once and suppresses late presentation publication', async t => {
  const gate = Promise.withResolvers<unknown>(), f = dialogFixture(t, { get: () => gate.promise })
  try {
    await f.emit(presentation)
    f.dialog.dispose(); f.dialog.dispose()
    assert.equal(f.unsubscribeCount, 1)
    assert.deepEqual(f.dismissed, [{ editorId: presentation.editorId }])
    gate.resolve(passwordView())
    await tick(); await tick()
    assert.deepEqual(f.receipts, [])
  } finally { gate.resolve(passwordView()) }
})

test('two dialogs in one document use distinct labelled heading identifiers', t => {
  const f = dialogFixture(t), second = preferences.createUserRaycastPreferencesDialog(f.document, f.bridge)
  f.document.body.append(second.element)
  t.after(() => second.dispose())
  const firstHeading = f.dialog.element.getAttribute('aria-labelledby'), secondHeading = second.element.getAttribute('aria-labelledby')
  assert.ok(firstHeading); assert.ok(secondHeading); assert.notEqual(firstHeading, secondHeading)
  assert.equal(f.document.getElementById(firstHeading!)?.tagName, 'H2')
  assert.equal(f.document.getElementById(secondHeading!)?.tagName, 'H2')
})

for (const state of ['body', 'disabled', 'fieldset', 'hidden', 'inert', 'aria-hidden', 'unfocusable'] as const) {
  test('caller focus falls back when the opener is ' + state, async t => {
    const fallbackCalls: string[] = []
    const f = dialogFixture(t, { closed: () => { fallbackCalls.push('closed'); fallback.focus() } })
    const caller = f.document.querySelector<HTMLButtonElement>('#launcher')!
    const container = f.document.createElement('fieldset'), fallback = f.document.createElement('button')
    f.document.body.prepend(container, fallback)
    container.append(caller)
    if (state !== 'body') caller.focus()
    await f.emit(presentation)
    assert.ok(f.dialog.element.contains(f.document.activeElement))
    if (state === 'disabled') caller.disabled = true
    if (state === 'fieldset') container.disabled = true
    if (state === 'hidden' || state === 'inert' || state === 'aria-hidden') container.setAttribute(state, 'true')
    if (state === 'unfocusable') caller.focus = () => {}
    let attempts = 0
    caller.addEventListener('focus', () => { attempts++ })
    f.dialog.element.dispatchEvent(new f.dom.window.Event('cancel', { cancelable: true }))
    await tick()
    assert.deepEqual(fallbackCalls, ['closed'])
    assert.equal(f.document.activeElement, fallback)
    assert.equal(attempts, 0)
    assert.deepEqual(f.dismissed, [{ editorId: presentation.editorId }])
    assert.equal(f.closeCalls, 0)
    await f.emit({ type: 'close', editorId: presentation.editorId })
    assert.deepEqual(fallbackCalls, ['closed'])
  })
}

for (const hidden of ['opener', 'ancestor']) {
  test(`caller focus falls back when native close restores an aria-hidden ${hidden}`, async t => {
    let fallbackCalls = 0
    const f = dialogFixture(t, { closed: () => { fallbackCalls++; fallback.focus() } })
    const caller = f.document.querySelector<HTMLButtonElement>('#launcher')!
    const group = f.document.createElement('div'), fallback = f.document.createElement('button')
    group.append(caller)
    f.document.body.prepend(group, fallback)
    caller.focus()
    await f.emit(presentation)
    assert.ok(f.dialog.element.contains(f.document.activeElement))
    const target = hidden === 'opener' ? caller : group
    target.setAttribute('aria-hidden', 'true')
    f.dialog.element.addEventListener('close', () => caller.focus(), { once: true })
    f.dialog.element.dispatchEvent(new f.dom.window.Event('cancel', { cancelable: true }))
    await tick()
    assert.equal(fallbackCalls, 1)
    assert.equal(f.document.activeElement, fallback)
    assert.equal(f.dialog.element.open, false)
    assert.deepEqual(f.dismissed, [{ editorId: presentation.editorId }])
  })
}

test('caller focus stays on a new control that received focus during native close', async t => {
  let fallbackCalls = 0
  const f = dialogFixture(t, { closed: () => { fallbackCalls++ } })
  const caller = f.document.querySelector<HTMLButtonElement>('#launcher')!, next = f.document.createElement('button')
  f.document.body.append(next)
  caller.focus()
  await f.emit(presentation)
  f.dialog.element.addEventListener('close', () => next.focus(), { once: true })
  await f.emit({ type: 'close', editorId: presentation.editorId })
  assert.equal(f.dialog.element.open, false)
  assert.equal(f.document.activeElement, next)
  assert.equal(fallbackCalls, 0)
  assert.deepEqual(f.dismissed, [])
})

test('caller focus belongs to a replacement opened during the previous close event', async t => {
  let fallbacks = 0
  const f = dialogFixture(t, { closed: () => { fallbacks++ } })
  const next = f.document.createElement('button')
  f.document.body.append(next)
  f.document.querySelector<HTMLButtonElement>('#launcher')!.focus()
  await f.emit(presentation)
  const replacement = { ...presentation, editorId: 'd'.repeat(32), title: 'Other Command' }
  f.dialog.element.addEventListener('close', () => {
    next.focus()
    void f.emit(replacement)
  }, { once: true })
  await f.emit({ type: 'close', editorId: presentation.editorId })
  assert.equal(f.dialog.element.open, true)
  assert.ok(f.dialog.element.contains(f.document.activeElement), 'the replacement dialog keeps its own focus')
  assert.deepEqual(f.receipts, [presentation, replacement].map(({ editorId }) => ({ editorId, applied: true })))
  await f.emit({ type: 'close', editorId: replacement.editorId })
  assert.equal(f.document.activeElement, next)
  assert.equal(fallbacks, 0)
  assert.deepEqual(f.dismissed, [])
})

test('the built-in launcher keeps command preferences opaque over search results', async t => {
  const { dialog, emit } = dialogFixture(t)
  await emit(presentation)
  assert.ok(dialog.element.open)
  assert.ok(dialog.element.classList.contains('bg-overlay'), 'the dialog needs the launcher overlay color')
  assert.ok(dialog.element.classList.contains('box-border'), 'the height and width limits must include padding and borders')
})

test('the command dialog uses one named heading as its initial focus target', async t => {
  const f = dialogFixture(t)
  await f.emit(presentation)
  const dialog = f.dialog.element
  const heading = dialog.querySelector('h2')!
  assert.equal(dialog.querySelectorAll('h2, h3').length, 1)
  assert.equal(heading.textContent, '<Caller & Settings> Preferences')
  assert.equal(dialog.getAttribute('aria-labelledby'), heading.id)
  assert.equal(f.document.activeElement, heading)
  assert.ok(dialog.querySelector('section[aria-label="Extension Preferences"]'))
})

test('an extension name that already includes Preferences is preserved verbatim', async t => {
  const f = dialogFixture(t)
  const title = 'Owned Command Preferences Proof'
  await f.emit({ ...presentation, title })
  assert.equal(f.dialog.element.querySelector('h2')?.textContent, title)
})
