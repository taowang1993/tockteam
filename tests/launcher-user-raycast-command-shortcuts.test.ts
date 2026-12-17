import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastCommandShortcuts } from '../src/launcher-user-raycast-command-shortcuts.ts'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const DIGEST = 'a'.repeat(64)
const tick = async () => { await Promise.resolve(); await new Promise(resolve => setImmediate(resolve)); await Promise.resolve() }
function state(rows: readonly Record<string, unknown>[] = [{ command: 'open', title: 'Open', accelerator: '', canAssign: true, status: 'unassigned' }], extra: Record<string, unknown> = {}): UserRaycastStatus {
  return { digest: DIGEST, enabled: false, hasPrevious: false, installed: true, selectedId: 'b'.repeat(64), commandShortcuts: rows as never, ...extra }
}
function mount(onSave: (request: any) => Promise<void> = async () => {}, onReload = () => {}) {
  const dom = new JSDOM('<!doctype html><body></body>'), { document } = dom.window
  const editor = createUserRaycastCommandShortcuts(document, onSave, onReload)
  document.body.append(editor.element); editor.update(state(), false)
  return { dom, document, editor, input: () => document.querySelector('input') as HTMLInputElement,
    button: (text: string) => [...document.querySelectorAll('button')].find(button => button.textContent === text) as HTMLButtonElement }
}

test('an unavailable shortcut explains how to retry only while it is unavailable', t => {
  const ui = mount()
  t.after(() => { ui.editor.dispose(); ui.dom.window.close() })
  const saved = { command: 'open', title: 'Open', accelerator: 'Control+Shift+J', canAssign: true }
  ui.editor.update(state([{ ...saved, status: 'unavailable' }], { enabled: true }), false)
  assert.match(ui.editor.element.textContent ?? '', /select Reload Shortcuts/)
  ui.editor.update(state([{ ...saved, status: 'registered' }], { enabled: true }), false)
  assert.doesNotMatch(ui.editor.element.textContent ?? '', /select Reload Shortcuts/)
  assert.equal(ui.input().value, saved.accelerator)
})

test('normalizes assigned shortcuts and clears the exact saved binding', async () => {
  const requests: any[] = [], ui = mount(async request => { requests.push(request) })
  ui.input().value = 'shift+cmd+k'; ui.input().dispatchEvent(new ui.dom.window.Event('input', { bubbles: true }))
  ui.button('Save Shortcut').click(); await tick()
  assert.equal(requests[0].accelerator, 'Command+Shift+K')
  assert.equal(requests[0].previousAccelerator, '')
  assert.equal(ui.input().value, 'Command+Shift+K')
  ui.button('Clear Shortcut').click(); await tick()
  assert.deepEqual(requests[1], { id: 'b'.repeat(64), digest: DIGEST, command: 'open', accelerator: '', previousAccelerator: 'Command+Shift+K' })
  assert.equal(ui.input().value, '')
  ui.editor.dispose(); ui.dom.window.close()
})

test('rejects reserved and malformed input without dispatching; status labels and orphan clearing are safe', async () => {
  let calls = 0
  const ui = mount(async () => { calls++ })
  ui.input().value = 'Alt+Space'; ui.input().dispatchEvent(new ui.dom.window.Event('input', { bubbles: true }))
  assert.equal(ui.button('Save Shortcut').disabled, true)
  ui.button('Save Shortcut').click(); await tick()
  assert.equal(calls, 0)
  ui.input().value = ''; ui.input().dispatchEvent(new ui.dom.window.Event('input', { bubbles: true }))
  ui.editor.update(state([
    { command: 'open', title: 'Open', accelerator: 'Command+K', canAssign: false, status: 'inactive' },
    { command: 'other', title: 'Other', accelerator: '', canAssign: true },
  ]), false)
  const input = ui.input()
  assert.equal(input.disabled, true)
  assert.equal(ui.document.querySelector('[data-command="open"] p.text-muted-foreground')?.textContent, 'Inactive')
  assert.equal(ui.button('Clear Shortcut').disabled, false)
  ui.button('Clear Shortcut').click(); await tick()
  assert.equal(calls, 1)
  assert.equal(ui.document.querySelectorAll('input').length, 2)
  ui.editor.dispose(); ui.dom.window.close()
})

test('blocked, uninstalled, and retired rows cannot dispatch saves', async () => {
  let calls = 0
  const ui = mount(async () => { calls++ })
  ui.editor.update(state(), true)
  assert.equal(ui.input().disabled, true)
  ui.editor.update({ ...state(), installed: false }, false)
  assert.equal(ui.document.querySelector('[aria-label="Command Shortcuts"]')!.hidden, true)
  assert.equal(ui.document.querySelector('input'), null)
  ui.editor.update(state(), false)
  const oldInput = ui.input(); oldInput.value = 'Command+J'; oldInput.dispatchEvent(new ui.dom.window.Event('input', { bubbles: true }))
  ui.editor.update(state([{ command: 'other', title: 'Other', accelerator: '', canAssign: true }]), false)
  oldInput.form?.requestSubmit(); await tick()
  assert.equal(calls, 0)
  ui.editor.dispose(); ui.dom.window.close()
})

test('save rejection retains the draft; newer draft and server conflict require reload', async () => {
  const gate = Promise.withResolvers<void>(), requests: any[] = []
  const ui = mount(async request => { requests.push(request); await gate.promise })
  ui.input().value = 'Command+J'; ui.input().dispatchEvent(new ui.dom.window.Event('input', { bubbles: true }))
  ui.button('Save Shortcut').click(); await tick()
  ui.input().value = 'Command+L'; ui.input().dispatchEvent(new ui.dom.window.Event('input', { bubbles: true }))
  gate.reject(Error('private storage path')); await tick()
  assert.equal(requests.length, 1)
  assert.equal(ui.input().value, 'Command+L')
  assert.match(ui.document.querySelector('[role=alert]:not([hidden])')!.textContent!, /could not be saved/i)
  ui.editor.update(state([{ command: 'open', title: 'Open', accelerator: 'Command+K', canAssign: true, status: 'registered' }]), false)
  assert.match(ui.document.querySelector('[role=alert]:not([hidden])')!.textContent!, /changed/i)
  assert.equal(ui.button('Save Shortcut').disabled, true)
  ui.button('Reload Shortcut').click()
  assert.equal(ui.input().value, 'Command+K')
  assert.equal(ui.button('Save Shortcut').disabled, false)
  ui.editor.dispose(); ui.dom.window.close()
})

test('pending refresh preserves focus and draft; identity changes retire late completion', async () => {
  const gate = Promise.withResolvers<void>(), calls: any[] = []
  const ui = mount(async request => { calls.push(request); await gate.promise })
  ui.input().focus(); ui.input().value = 'Command+J'; ui.input().dispatchEvent(new ui.dom.window.Event('input', { bubbles: true }))
  ui.button('Save Shortcut').click(); await tick()
  ui.editor.update(state(), true)
  assert.equal(ui.document.activeElement, ui.input())
  assert.equal(ui.input().value, 'Command+J')
  ui.editor.update({ ...state(), selectedId: 'c'.repeat(64) }, false)
  gate.resolve(); await tick()
  assert.equal(calls.length, 1)
  assert.equal(ui.document.querySelector('[role=alert]:not([hidden])'), null)
  ui.editor.dispose(); ui.dom.window.close()
})
