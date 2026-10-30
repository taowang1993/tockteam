import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { createUserRaycastCommandAliases } from '../src/launcher-user-raycast-command-aliases.ts'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const digest = 'a'.repeat(64)
const state = (overrides: Partial<UserRaycastStatus> = {}): UserRaycastStatus => ({
  digest, installed: true, enabled: true, hasPrevious: false, selectedId: 'legacy',
  commandAliases: [{ command: 'search', title: 'Search Notes', alias: '' }], ...overrides,
})
const flush = () => new Promise<void>(resolve => setImmediate(resolve))
function fixture(onSave: (request: Parameters<Parameters<typeof createUserRaycastCommandAliases>[1]>[0]) => Promise<void> = async () => {}) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  const saves: unknown[] = [], reloads: number[] = []
  const controls = createUserRaycastCommandAliases(document, request => { saves.push(request); return onSave(request) }, () => reloads.push(1))
  document.body.append(controls.element)
  controls.update(state(), false)
  return { dom, document, controls, saves, reloads, input: () => document.querySelector<HTMLInputElement>('input')!, submit: () => document.querySelector<HTMLButtonElement>('button[type="submit"]')! }
}

test('renders and explicitly submits a command nickname', async () => {
  const f = fixture()
  const input = f.input()
  assert.equal(f.document.querySelector('h4')?.textContent, 'Search Notes')
  assert.equal(input.getAttribute('aria-label'), 'Nickname for Search Notes')
  const label = input.closest('label')!
  assert.equal(label.firstChild?.textContent, 'Nickname')
  assert.ok(label.firstChild!.compareDocumentPosition(input) & f.dom.window.Node.DOCUMENT_POSITION_FOLLOWING)
  input.value = ' Find My Notes '
  input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  const submit = f.submit()
  assert.equal(submit.disabled, false)
  submit.click()
  await flush()
  assert.deepEqual(f.saves, [{ id: 'legacy', digest, command: 'search', alias: 'Find My Notes', previousAlias: '' }])
  f.controls.dispose(); f.dom.window.close()
})

test('clears a saved nickname with the exact current previous value', async () => {
  const f = fixture()
  f.controls.update(state({ commandAliases: [{ command: 'search', title: 'Search Notes', alias: 'Find Notes' }] }), false)
  f.document.querySelector<HTMLButtonElement>('button[type="button"]:not(:last-child)')?.click()
  await flush()
  assert.deepEqual(f.saves, [{ id: 'legacy', digest, command: 'search', alias: '', previousAlias: 'Find Notes' }])
  f.controls.dispose(); f.dom.window.close()
})

test('keeps invalid nickname drafts and announces the validation failure', async () => {
  const f = fixture(), input = f.input()
  input.value = 'x'.repeat(65)
  input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  f.submit().click()
  await flush()
  assert.deepEqual(f.saves, [])
  assert.equal(input.value, 'x'.repeat(65))
  assert.equal(f.document.querySelector('form [role="alert"]')?.textContent, 'Nickname could not be saved. Your changes are still here.')
  f.controls.dispose(); f.dom.window.close()
})

test('preserves a dirty draft, node, and focus across unrelated refreshes', () => {
  const f = fixture(), input = f.input()
  input.value = 'Draft Alias'
  input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  input.focus()
  f.controls.update(state({ enabled: false }), false)
  assert.equal(f.input(), input)
  assert.equal(input.value, 'Draft Alias')
  assert.equal(f.document.activeElement, input)
  assert.equal(f.document.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled, false)
  f.controls.dispose(); f.dom.window.close()
})

test('marks external saved changes as conflicts until the user reloads the nickname', () => {
  const f = fixture(), input = f.input()
  input.value = 'My Draft'
  input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  f.controls.update(state({ commandAliases: [{ command: 'search', title: 'Search Notes', alias: 'External' }] }), false)
  const reload = [...f.document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Reload Nickname')!
  assert.equal(reload.hidden, false)
  assert.equal(f.document.querySelector('form [role="alert"]')?.textContent, 'This nickname changed. Reload it before saving.')
  assert.equal(f.submit().disabled, true)
  reload.click()
  assert.equal(input.value, 'External')
  assert.equal(f.document.querySelector('form [role="alert"]')?.textContent, '')
  assert.equal(f.submit().disabled, false)
  f.controls.dispose(); f.dom.window.close()
})

test('submit followed by an immediate identity switch does not dispatch the retired save', async () => {
  const f = fixture(), input = f.input()
  input.value = 'Retired Draft'
  input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  f.submit().click()
  f.controls.update(state({ selectedId: 'b'.repeat(64), digest: 'c'.repeat(64), commandAliases: [{ command: 'search', title: 'Other Search', alias: '' }] }), false)
  await flush(); await flush()
  assert.deepEqual(f.saves, [])
  f.controls.dispose(); f.dom.window.close()
})

test('late save completion cannot change another selected installation', async () => {
  let resolveSave!: () => void
  const gate = new Promise<void>(resolve => { resolveSave = resolve })
  const f = fixture(() => gate), input = f.input()
  input.value = 'Saved Draft'
  input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  f.submit().click()
  await flush()
  const otherId = 'b'.repeat(64), otherDigest = 'c'.repeat(64)
  f.controls.update(state({ selectedId: otherId, digest: otherDigest, commandAliases: [{ command: 'search', title: 'Other Search', alias: 'Other' }] }), false)
  const currentInput = f.input()
  assert.notEqual(currentInput, input)
  assert.equal(currentInput.value, 'Other')
  resolveSave(); await flush(); await flush()
  assert.equal(f.input(), currentInput)
  assert.equal(currentInput.value, 'Other')
  f.controls.dispose(); f.dom.window.close()
})

test('blocked, detached, and disposed controls cannot save or reload', async () => {
  const f = fixture(), input = f.input(), reloadAll = [...f.document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Reload Nicknames')!
  const { commandAliases: _ignored, ...withoutAliases } = state()
  f.controls.update({ ...withoutAliases, commandAliasError: 'Nickname settings could not be read.' }, true)
  assert.equal(reloadAll.disabled, true)
  reloadAll.click()
  assert.deepEqual(f.reloads, [])
  f.controls.update(state(), false)
  const staleSubmit = f.submit()
  f.controls.element.remove()
  staleSubmit.click()
  assert.deepEqual(f.saves, [])
  f.document.body.append(f.controls.element)
  f.controls.dispose()
  input.value = 'Late'
  staleSubmit.click()
  reloadAll.click()
  await flush()
  assert.deepEqual(f.saves, [])
  assert.deepEqual(f.reloads, [])
  f.dom.window.close()
})

test('late save completion preserves a newer draft and accepts a matching state update', async () => {
  let resolveSave!: () => void
  const gate = new Promise<void>(resolve => { resolveSave = resolve })
  const f = fixture(() => gate), input = f.input()
  input.value = 'Submitted'
  input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  f.submit().click()
  await flush()
  input.value = 'Newer Draft'
  input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  f.controls.update(state({ commandAliases: [{ command: 'search', title: 'Search Notes', alias: 'Submitted' }] }), true)
  assert.equal(input.value, 'Newer Draft')
  resolveSave(); await flush(); await flush()
  f.controls.update(state({ commandAliases: [{ command: 'search', title: 'Search Notes', alias: 'Submitted' }] }), false)
  assert.equal(input.value, 'Newer Draft')
  assert.equal(f.submit().disabled, false)
  f.controls.dispose(); f.dom.window.close()
})

test('save failures preserve the draft and announce recovery', async () => {
  const f = fixture(async () => { throw new Error('private detail') }), input = f.input()
  input.value = 'Draft to Keep'
  input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  f.submit().click()
  await flush(); await flush()
  assert.equal(input.value, 'Draft to Keep')
  assert.equal(f.document.querySelector('form [role="alert"]')?.textContent, 'Nickname could not be saved. Your changes are still here.')
  assert.equal(f.submit().disabled, false)
  f.controls.dispose(); f.dom.window.close()
})

for (const outcome of ['resolve', 'reject'] as const) test(`a temporarily unreadable nickname list releases a ${outcome === 'resolve' ? 'successful' : 'failed'} save before reload`, async () => {
  const gate = Promise.withResolvers<void>()
  const f = fixture(() => gate.promise), input = f.input()
  input.value = 'Submitted Draft'
  input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  f.submit().click(); await flush()
  const { commandAliases: _ignored, ...withoutAliases } = state()
  f.controls.update({ ...withoutAliases, commandAliasError: 'Could not read nicknames.' }, false)
  if (outcome === 'resolve') gate.resolve()
  else gate.reject(Error('Storage unavailable'))
  await flush(); await flush()
  f.controls.update(state({ commandAliases: [{ command: 'search', title: 'Search Notes', alias: outcome === 'resolve' ? 'Submitted Draft' : '' }] }), false)
  assert.equal(f.submit().disabled, false, 'The settled save must not keep the recovered list busy')
  assert.equal(input.value, 'Submitted Draft')
  f.controls.dispose(); f.dom.window.close()
})
