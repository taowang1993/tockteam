import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = async () => { await Promise.resolve(); await new Promise(resolve => setImmediate(resolve)); await Promise.resolve() }
const ID = 'b'.repeat(64), DIGEST = 'a'.repeat(64)
const rows = (accelerator = '', canAssign = true, status: NonNullable<UserRaycastStatus['commandShortcuts']>[number]['status'] = accelerator ? 'registered' : 'unassigned') => [
  { command: 'open', title: 'Open Command', accelerator, canAssign, status },
]
function status(shortcuts = rows(), alias = 'saved nickname', id = ID, digest = DIGEST): UserRaycastStatus {
  return { digest, selectedId: id, installed: true, enabled: false, hasPrevious: false, commandShortcuts: shortcuts,
    commandAliases: [{ command: 'open', title: 'Open Command', alias }] }
}
function mount(onSave: (request: any) => Promise<any> = async () => undefined, initial = status()) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let current = initial, calls: any[] = []
  const bridge = {
    userRaycastState: async () => current,
    userRaycastCommandShortcutUpdate: async (request: any) => { calls.push(request); current = await onSave(request) ?? current; return current },
    userRaycastClose: async () => {}, onUserRaycastView: () => () => {},
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element)
  return { dom, document, view, calls, get current() { return current }, set current(value) { current = value },
    input: (label: string) => document.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`),
    button: (label: string) => [...document.querySelectorAll('button')].find(button => button.textContent === label) as HTMLButtonElement }
}

test('management view saves canonical shortcut through the finite bridge, then clears and removes an unavailable binding', async () => {
  const ui = mount(async request => {
    if (request.accelerator === '') {
      assert.deepEqual(request, { id: ID, digest: DIGEST, command: 'open', accelerator: '', previousAccelerator: 'Command+K' })
      return status([])
    }
    assert.deepEqual(request, { id: ID, digest: DIGEST, command: 'open', accelerator: 'Command+Shift+K', previousAccelerator: '' })
    return status(rows(request.accelerator, true, 'registered'))
  })
  await flush()
  const section = ui.document.querySelector('[aria-label="Command Shortcuts"]')!
  assert.ok(section)
  assert.equal(section.querySelector('h3')?.textContent, 'Command Shortcuts')
  const input = ui.input('Shortcut for Open Command')!
  input.value = 'shift+cmd+k'; input.dispatchEvent(new ui.dom.window.Event('input', { bubbles: true }))
  ui.button('Save Shortcut').click(); await flush()
  assert.deepEqual(ui.calls[0], { id: ID, digest: DIGEST, command: 'open', accelerator: 'Command+Shift+K', previousAccelerator: '' })
  assert.equal(input.value, 'Command+Shift+K')
  assert.match(section.textContent ?? '', /Active/)
  ui.current = status(rows('Command+K', false, 'inactive'))
  // Refreshing details repaints the editor from authoritative metadata.
  ui.button('Reload Shortcuts').click(); await flush()
  assert.equal(ui.button('Clear Shortcut').disabled, false)
  ui.button('Clear Shortcut').click(); await flush()
  assert.equal(ui.calls.length, 2)
  assert.equal(ui.calls[1].accelerator, '')
  assert.equal(ui.calls[1].previousAccelerator, 'Command+K')
  assert.equal(ui.input('Shortcut for Open Command'), null)
  assert.equal(section.querySelector('[role="alert"]:not([hidden])'), null)
  ui.view.dispose(); ui.dom.window.close()
})

test('failed save retains the typed draft and shows the editor save error', async () => {
  const ui = mount(async () => { throw Error('Command shortcut could not be confirmed. Reload the extension details and try again.') })
  await flush()
  const input = ui.input('Shortcut for Open Command')!
  input.value = 'Command+J'; input.dispatchEvent(new ui.dom.window.Event('input', { bubbles: true }))
  ui.button('Save Shortcut').click(); await flush(); await flush()
  assert.equal(input.value, 'Command+J')
  assert.match(ui.document.querySelector('[aria-label="Command Shortcuts"]')!.textContent ?? '', /could not be saved/i)
  ui.view.dispose(); ui.dom.window.close()
})

test('pending repaint preserves shortcut and alias drafts; disposal retires the old confirmation', async () => {
  const pending = Promise.withResolvers<any>(), ui = mount(() => pending.promise)
  await flush()
  const shortcut = ui.input('Shortcut for Open Command')!, alias = ui.input('Nickname for Open Command')!
  shortcut.focus(); shortcut.value = 'Command+J'; shortcut.dispatchEvent(new ui.dom.window.Event('input', { bubbles: true }))
  alias.value = 'draft nickname'; alias.dispatchEvent(new ui.dom.window.Event('input', { bubbles: true }))
  ui.button('Save Shortcut').click(); await flush()
  assert.equal(ui.input('Shortcut for Open Command')?.value, 'Command+J')
  assert.equal(ui.input('Nickname for Open Command')?.value, 'draft nickname')
  assert.equal(ui.document.activeElement?.getAttribute('aria-label'), 'Shortcut for Open Command')
  ui.view.dispose(); ui.view.element.remove()
  const next = mount(async () => { throw Error('No save expected') }, status(rows('Command+L'), 'server nickname', 'c'.repeat(64), 'd'.repeat(64)))
  await flush()
  pending.resolve(status(rows('Command+J'))); await flush(); await flush()
  assert.equal(ui.input('Shortcut for Open Command'), null)
  assert.equal(next.input('Shortcut for Open Command')?.value, 'Command+L')
  assert.equal(next.input('Nickname for Open Command')?.value, 'server nickname')
  assert.equal(next.calls.length, 0)
  assert.equal(ui.calls.length, 1)
  next.view.dispose(); next.dom.window.close(); ui.dom.window.close()
})

test('saving a shortcut preserves the current command argument password draft', async t => {
  const initial = { ...status(), enabled: true, launch: { digest: DIGEST, command: 'open', title: 'Open Command',
    arguments: [{ name: 'secret', type: 'password' as const, placeholder: 'Command Password', required: false }] } }
  const ui = mount(async request => ({ ...initial, commandShortcuts: rows(request.accelerator) }), initial)
  t.after(() => { ui.view.dispose(); ui.dom.window.close() })
  await flush()
  const password = ui.input('Command Password')!
  assert.ok(password)
  password.value = 'private-fixture-only'
  const shortcut = ui.input('Shortcut for Open Command')!
  shortcut.value = 'Command+J'; shortcut.dispatchEvent(new ui.dom.window.Event('input', { bubbles: true }))
  ui.button('Save Shortcut').click(); await flush(); await flush()
  assert.equal(ui.calls.length, 1)
  assert.equal(ui.input('Command Password'), password)
  assert.equal(password.value, 'private-fixture-only')
})

test('saving a shortcut keeps the running extension form mounted and accepts later patches', async t => {
  const initial = { ...status(), enabled: true }
  const ui = mount(async request => ({ ...initial, commandShortcuts: rows(request.accelerator) }), initial)
  t.after(() => { ui.view.dispose(); ui.dom.window.close() })
  await flush()
  const tree = (title: string) => ({ type: 'root', props: { searchable: false }, children: [{ type: 'raycast-form', props: { formId: 'shortcut-draft' }, children: [
    { type: 'raycast-text-field', props: { id: 'draft', title, fieldKind: 'text', value: 'Retained Draft', fieldEventId: 'edit-draft', focusRequest: 0 }, children: [] },
  ] }] })
  ui.view.update({ type: 'ready', extensionId: 'fixture', sessionId: 'shortcut-session', revision: 0, root: tree('Extension Draft') })
  const draft = ui.input('Extension Draft')!
  assert.ok(draft)
  const shortcut = ui.input('Shortcut for Open Command')!
  shortcut.value = 'Command+J'; shortcut.dispatchEvent(new ui.dom.window.Event('input', { bubbles: true }))
  ui.button('Save Shortcut').click(); await flush(); await flush()
  assert.equal(ui.calls.length, 1)
  assert.equal(ui.input('Extension Draft'), draft)
  ui.view.update({ type: 'patch', extensionId: 'fixture', sessionId: 'shortcut-session', revision: 1, root: tree('Updated Extension Draft') })
  assert.equal(ui.input('Updated Extension Draft'), draft)
  assert.equal(draft.value, 'Retained Draft')
})
