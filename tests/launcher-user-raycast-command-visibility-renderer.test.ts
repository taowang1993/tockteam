import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { createUserRaycastCommandVisibility } from '../src/launcher-user-raycast-command-visibility.ts'
import type { UserRaycastCommandVisibilityUpdate, UserRaycastCommandVisibilitySetting } from '../src/user-raycast-command-visibility-contract.ts'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const digest = 'a'.repeat(64)
const otherDigest = 'c'.repeat(64)
type VisibilityStatus = UserRaycastStatus
const settings = (): readonly UserRaycastCommandVisibilitySetting[] => [
  { command: 'search', title: 'Search Notes', visible: true },
]
const state = (overrides: Record<string, unknown> = {}): VisibilityStatus => ({
  digest, installed: true, enabled: true, hasPrevious: false, selectedId: 'legacy', commandVisibility: settings(), ...overrides,
} as VisibilityStatus)
const flush = async () => { for (let i = 0; i < 4; i++) await new Promise<void>(resolve => setImmediate(resolve)) }
function fixture(onSave: (request: UserRaycastCommandVisibilityUpdate) => Promise<void> = async () => {}) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>')
  const document = dom.window.document as Document
  const saves: UserRaycastCommandVisibilityUpdate[] = []
  const reloads: number[] = []
  const controls = createUserRaycastCommandVisibility(document, request => { saves.push(request); return onSave(request) }, () => reloads.push(1))
  document.body.append(controls.element)
  controls.update(state(), false)
  const checkbox = () => document.querySelector<HTMLInputElement>('input[type="checkbox"]')!
  const change = (visible: boolean) => {
    checkbox().checked = visible
    checkbox().dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  }
  return { dom, document, controls, saves, reloads, checkbox, change }
}

test('renders visibility as inert metadata and explicitly saves hide and show for disabled extensions', async () => {
  const f = fixture()
  f.controls.update(state({ enabled: false }), false)
  const checkbox = f.checkbox()
  assert.equal(f.document.querySelector('h3')?.textContent, 'Command Visibility')
  assert.equal(f.document.querySelector('h4')?.textContent, 'Search Notes')
  assert.equal(checkbox.getAttribute('aria-label'), 'Show Search Notes in Launcher')
  assert.equal(checkbox.closest('label')?.textContent, 'Show in Launcher')
  assert.equal(f.document.querySelector('section[aria-label="Command Visibility"] p')?.textContent, 'Visibility changes preserve saved choices and the extension’s enabled setting.')
  assert.equal(checkbox.disabled, false, 'disabled installations remain editable')
  const reload = [...f.document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Reload Details')!
  assert.equal(reload.hidden, true)

  f.change(false)
  await flush()
  assert.deepEqual(f.saves, [{ id: 'legacy', digest, command: 'search', visible: false, previousVisible: true }])
  assert.equal(checkbox.checked, false)
  f.controls.update(state({ enabled: false, commandVisibility: [{ command: 'search', title: 'Search Notes', visible: false }] }), false)
  f.change(true)
  await flush()
  assert.deepEqual(f.saves[1], { id: 'legacy', digest, command: 'search', visible: true, previousVisible: false })
  assert.equal(checkbox.checked, true)
  f.controls.dispose(); f.dom.window.close()
})

test('blocked, detached, and retired rows cannot dispatch deferred changes', async () => {
  const f = fixture()
  const checkbox = f.checkbox()
  checkbox.checked = false
  checkbox.dispatchEvent(new f.dom.window.Event('change', { bubbles: true }))
  f.controls.update(state(), true)
  await flush()
  assert.deepEqual(f.saves, [])
  assert.equal(checkbox.checked, true)

  f.controls.update(state(), false)
  const detached = f.checkbox()
  detached.checked = false
  detached.dispatchEvent(new f.dom.window.Event('change', { bubbles: true }))
  detached.closest('[data-command]')!.remove()
  await flush()
  assert.deepEqual(f.saves, [])

  f.controls.update(state(), false)
  const retired = f.checkbox()
  retired.checked = false
  retired.dispatchEvent(new f.dom.window.Event('change', { bubbles: true }))
  f.controls.update(state({ commandVisibility: [] }), false)
  await flush()
  assert.deepEqual(f.saves, [])
  f.controls.dispose(); f.dom.window.close()
})

test('a blocked refresh with unchanged metadata keeps the pending requested checkbox value', async () => {
  const gate = Promise.withResolvers<void>()
  const f = fixture(() => gate.promise)
  f.change(false)
  await flush()
  assert.equal(f.saves.length, 1)
  f.controls.update(state(), true)
  assert.equal(f.checkbox().checked, false, 'same confirmed metadata must not erase the pending request')
  assert.equal(f.checkbox().disabled, true)
  gate.resolve()
  await flush()
  assert.equal(f.checkbox().checked, false)
  f.controls.dispose(); f.dom.window.close()
})

test('a rejected save restores confirmed visibility, announces generic recovery, and permits retry', async () => {
  let calls = 0
  const f = fixture(async () => { if (calls++ === 0) throw new Error('private storage detail') })
  f.change(false)
  await flush()
  assert.equal(f.checkbox().checked, true)
  assert.equal(f.document.querySelectorAll('section[aria-label="Command Visibility"] > p[role="alert"]')[1]?.textContent, 'Reload the extension details to confirm whether visibility changed.')
  assert.equal(f.document.querySelector<HTMLButtonElement>('button')?.textContent, 'Reload Details')
  assert.equal(f.checkbox().disabled, false)
  f.change(false)
  await flush()
  assert.equal(calls, 2)
  assert.equal(f.checkbox().checked, false)
  assert.equal(f.document.querySelectorAll('section[aria-label="Command Visibility"] > p[role="alert"]')[1]?.textContent, '')
  f.controls.dispose(); f.dom.window.close()
})

test('a failed save error is retired when another installation becomes selected', async () => {
  const f = fixture(async () => { throw new Error('private detail') })
  f.change(false)
  await flush()
  const saveError = f.document.querySelectorAll<HTMLParagraphElement>('section[aria-label="Command Visibility"] > p[role="alert"]')[1]!
  assert.equal(saveError.hidden, false)
  f.controls.update(state({ selectedId: 'b'.repeat(64), digest: otherDigest, commandVisibility: settings() }), false)
  assert.equal(saveError.hidden, true)
  assert.equal(saveError.textContent, '')
  assert.equal(f.document.querySelectorAll('[role="alert"]')[0]?.textContent, '')
  f.controls.dispose(); f.dom.window.close()
})

test('late save completion cannot overwrite a different installation identity', async () => {
  const gate = Promise.withResolvers<void>()
  const f = fixture(() => gate.promise)
  f.change(false)
  await flush()
  const replacement = [{ command: 'search', title: 'Other Search', visible: false }]
  f.controls.update(state({ selectedId: 'b'.repeat(64), digest: otherDigest, commandVisibility: replacement }), false)
  const current = f.checkbox()
  assert.equal(current.checked, false)
  gate.resolve()
  await flush()
  assert.equal(f.checkbox(), current)
  assert.equal(current.checked, false)
  assert.equal(current.disabled, false)
  f.controls.dispose(); f.dom.window.close()
})

for (const outcome of ['resolve', 'reject'] as const) test(`a metadata error hides the list but retains and settles a ${outcome === 'resolve' ? 'successful' : 'failed'} save`, async () => {
  const gate = Promise.withResolvers<void>()
  const f = fixture(() => gate.promise)
  const checkbox = f.checkbox()
  f.change(false)
  await flush()
  f.controls.update(state({ commandVisibility: undefined, commandVisibilityError: 'Could not read visibility settings.' }), false)
  assert.equal(checkbox.disabled, true)
  assert.equal(f.document.querySelector('[role="alert"]')?.textContent, 'Could not read visibility settings.')
  if (outcome === 'resolve') gate.resolve()
  else gate.reject(new Error('private save detail'))
  await flush()
  f.controls.update(state({ commandVisibility: [{ command: 'search', title: 'Search Notes', visible: outcome === 'resolve' ? false : true }] }), false)
  assert.equal(f.checkbox(), checkbox, 'same identity row survives the temporary metadata error')
  assert.equal(checkbox.disabled, false, 'settled ownership is released after metadata recovery')
  assert.equal(checkbox.checked, outcome === 'resolve' ? false : true)
  if (outcome === 'reject') assert.equal(f.document.querySelectorAll('[role="alert"]')[1]?.textContent, 'Reload the extension details to confirm whether visibility changed.')
  f.controls.dispose(); f.dom.window.close()
})

test('external confirmed state wins over a later pending completion and focus survives updates', async () => {
  const gate = Promise.withResolvers<void>()
  const f = fixture(() => gate.promise)
  const checkbox = f.checkbox()
  checkbox.focus()
  f.change(false)
  await flush()
  f.controls.update(state({ commandVisibility: [{ command: 'search', title: 'Search Notes', visible: false }] }), false)
  assert.equal(f.document.activeElement, checkbox)
  f.controls.update(state({ commandVisibility: [{ command: 'search', title: 'Search Notes', visible: true }] }), false)
  assert.equal(checkbox.checked, true)
  gate.reject(new Error('stale response'))
  await flush()
  assert.equal(checkbox.checked, true, 'late completion must not replace the newer confirmed value')
  f.controls.dispose(); f.dom.window.close()
})

test('reload details respects blocking and focus targets a current available checkbox', () => {
  const f = fixture()
  const checkbox = f.checkbox()
  f.controls.focus()
  assert.equal(f.document.activeElement, checkbox)
  const reload = [...f.document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Reload Details')!
  f.controls.update(state({ commandVisibility: undefined, commandVisibilityError: 'Metadata unavailable.' }), false)
  reload.click()
  assert.deepEqual(f.reloads, [1])
  f.controls.update(state({ commandVisibility: undefined, commandVisibilityError: 'Metadata unavailable.' }), true)
  reload.click()
  assert.deepEqual(f.reloads, [1])
  f.controls.dispose(); f.dom.window.close()
})

test('reload stays hidden without an error and is blocked while any row save is pending', async () => {
  const gate = Promise.withResolvers<void>()
  const f = fixture(() => gate.promise)
  const reload = [...f.document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Reload Details')!
  assert.equal(reload.hidden, true)
  f.change(false)
  await flush()
  assert.equal(reload.hidden, true, 'a pending save without errors does not expose reload')
  f.controls.update(state({ commandVisibility: undefined, commandVisibilityError: 'Metadata unavailable.' }), false)
  assert.equal(reload.hidden, false)
  assert.equal(reload.disabled, true, 'reload is blocked while a save is pending')
  reload.click()
  assert.deepEqual(f.reloads, [])
  gate.resolve()
  await flush()
  assert.equal(reload.disabled, false, 'reload becomes available after pending work settles')
  f.controls.dispose(); f.dom.window.close()
})
