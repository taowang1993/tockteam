import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { createUserRaycastExtensionVisibility } from '../src/launcher-user-raycast-extension-visibility.ts'
import type { UserRaycastExtensionVisibilityUpdate } from '../src/user-raycast-extension-visibility-contract.ts'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const digest = 'a'.repeat(64)
const otherDigest = 'b'.repeat(64)
const roster = () => [{ command: 'search', title: 'Search', visible: true }, { command: 'open-tool', title: 'Open Tool', visible: false }]
const state = (overrides: Record<string, unknown> = {}): UserRaycastStatus => ({
  digest, installed: true, enabled: true, hasPrevious: false, selectedId: 'legacy', commandVisibility: roster(), ...overrides,
} as UserRaycastStatus)
const flush = async () => { for (let i = 0; i < 4; i++) await new Promise<void>(resolve => setImmediate(resolve)) }
function fixture(onSave: (request: UserRaycastExtensionVisibilityUpdate) => Promise<void> = async () => {}) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>')
  const document = dom.window.document as Document
  const saves: UserRaycastExtensionVisibilityUpdate[] = []
  const reloads: number[] = []
  const control = createUserRaycastExtensionVisibility(document, request => { saves.push(request); return onSave(request) }, () => reloads.push(1))
  document.body.append(control.element)
  control.update(state(), false)
  const checkbox = () => document.querySelector<HTMLInputElement>('input[type="checkbox"]')!
  const change = (visible: boolean) => {
    checkbox().checked = visible
    checkbox().dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  }
  return { dom, document, control, saves, reloads, checkbox, change }
}

test('bulk hide and show submit the complete ordered prior roster, including disabled installations', async () => {
  const f = fixture()
  f.control.update(state({ enabled: false }), false)
  const checkbox = f.checkbox()
  assert.equal(checkbox.getAttribute('aria-label'), 'Show Extension in Launcher')
  assert.equal(checkbox.closest('label')?.textContent, 'Show Extension in Launcher')
  assert.equal(checkbox.checked, true, 'any visible command checks the extension control')
  assert.equal(checkbox.disabled, false, 'disabled installations remain editable')
  assert.equal(f.document.querySelector('h3'), null)
  assert.equal(f.document.querySelector('section'), null)
  assert.equal(f.document.querySelector('p')?.textContent, 'Show or hide every compatible command in this extension.')

  f.change(false)
  await flush()
  assert.deepEqual(f.saves[0], {
    id: 'legacy', digest, visible: false,
    previousVisibility: [{ command: 'search', visible: true }, { command: 'open-tool', visible: false }],
  })
  assert.equal(checkbox.checked, false)

  f.control.update(state({ enabled: false, commandVisibility: [{ command: 'search', title: 'Search', visible: false }, { command: 'open-tool', title: 'Open Tool', visible: false }] }), false)
  f.change(true)
  await flush()
  assert.deepEqual(f.saves[1], {
    id: 'legacy', digest, visible: true,
    previousVisibility: [{ command: 'search', visible: false }, { command: 'open-tool', visible: false }],
  })
  assert.equal(checkbox.checked, true)
  f.control.dispose(); f.dom.window.close()
})

test('pending requests survive same-roster blocked refresh and duplicate synthetic change', async () => {
  const gate = Promise.withResolvers<void>()
  const f = fixture(() => gate.promise)
  const checkbox = f.checkbox()
  f.change(false)
  await flush()
  assert.equal(f.saves.length, 1)
  checkbox.checked = true
  checkbox.dispatchEvent(new f.dom.window.Event('change', { bubbles: true }))
  f.control.update(state(), true)
  assert.equal(checkbox.checked, false)
  assert.equal(checkbox.disabled, true)
  assert.equal(f.saves.length, 1, 'a duplicate event does not dispatch twice')
  gate.resolve()
  await flush()
  assert.equal(checkbox.checked, false)
  f.control.dispose(); f.dom.window.close()
})

test('blocked, detached, retired, and disposed controls cannot dispatch deferred callbacks', async () => {
  const blocked = fixture()
  blocked.change(false)
  blocked.control.update(state(), true)
  await flush()
  assert.deepEqual(blocked.saves, [])
  blocked.control.dispose(); blocked.dom.window.close()

  const detached = fixture()
  detached.change(false)
  detached.control.element.remove()
  await flush()
  assert.deepEqual(detached.saves, [])
  detached.control.dispose(); detached.dom.window.close()

  const retired = fixture()
  retired.change(false)
  retired.control.update(state({ selectedId: 'c'.repeat(64), digest: otherDigest }), false)
  await flush()
  assert.deepEqual(retired.saves, [])
  retired.control.dispose(); retired.dom.window.close()

  const disposed = fixture()
  disposed.change(false)
  disposed.control.dispose()
  await flush()
  assert.deepEqual(disposed.saves, [])
  disposed.dom.window.close()
})

test('a newer same-identity roster retires a deferred callback before it dispatches', async () => {
  const f = fixture()
  f.change(false)
  f.control.update(state({ commandVisibility: [
    { command: 'search', title: 'Search', visible: false },
    { command: 'open-tool', title: 'Open Tool', visible: false },
  ] }), false)
  await flush()
  assert.deepEqual(f.saves, [], 'a deferred request against the older roster must not start')
  assert.equal(f.checkbox().checked, false)
  f.control.dispose(); f.dom.window.close()
})

test('metadata becoming uncertain before dispatch prevents a new save from starting', async () => {
  const f = fixture()
  f.change(false)
  f.control.update(state({ commandVisibility: undefined, commandVisibilityError: 'Visibility details unavailable.' }), false)
  await flush()
  assert.deepEqual(f.saves, [], 'the hidden roster must not admit a deferred save')
  assert.equal(f.control.element.hidden, true)
  f.control.dispose(); f.dom.window.close()
})

test('newer roster confirmation wins over a late save completion and identity changes retire errors', async () => {
  const gate = Promise.withResolvers<void>()
  const f = fixture(() => gate.promise)
  const checkbox = f.checkbox()
  f.change(false)
  await flush()
  const newer = [{ command: 'search', title: 'Search', visible: false }, { command: 'open-tool', title: 'Open Tool', visible: false }, { command: 'third', title: 'Third', visible: true }]
  f.control.update(state({ commandVisibility: newer }), false)
  assert.equal(checkbox.checked, true, 'a newly confirmed roster takes precedence')
  gate.resolve()
  await flush()
  assert.equal(checkbox.checked, true)
  assert.equal(f.document.querySelector('[role="alert"]')?.textContent, '')
  f.control.dispose(); f.dom.window.close()

  const failed = fixture(async () => { throw new Error('private detail') })
  failed.change(false)
  await flush()
  const error = failed.document.querySelector<HTMLParagraphElement>('[role="alert"]')!
  assert.equal(error.textContent, 'Reload the extension details to confirm whether visibility changed.')
  failed.control.update(state({ selectedId: 'c'.repeat(64), digest: otherDigest }), false)
  assert.equal(error.hidden, true)
  assert.equal(error.textContent, '')
  failed.control.dispose(); failed.dom.window.close()
})

for (const outcome of ['resolve', 'reject'] as const) test(`temporary metadata hiding retains and settles a ${outcome === 'resolve' ? 'successful' : 'failed'} save`, async () => {
  const gate = Promise.withResolvers<void>()
  let calls = 0
  const f = fixture(() => calls++ === 0 ? gate.promise : Promise.resolve())
  const checkbox = f.checkbox()
  f.change(false)
  await flush()
  f.control.update(state({ commandVisibility: undefined, commandVisibilityError: 'Visibility details unavailable.' }), false)
  assert.equal(f.control.element.hidden, true)
  if (outcome === 'resolve') gate.resolve()
  else gate.reject(new Error('private save detail'))
  await flush()
  const confirmed = outcome === 'resolve'
    ? [{ command: 'search', title: 'Search', visible: false }, { command: 'open-tool', title: 'Open Tool', visible: false }]
    : roster()
  f.control.update(state({ commandVisibility: confirmed }), false)
  assert.equal(f.checkbox(), checkbox, 'same identity control is retained through metadata error')
  assert.equal(checkbox.disabled, false, 'pending ownership is released')
  assert.equal(checkbox.checked, outcome === 'resolve' ? false : true)
  if (outcome === 'reject') {
    assert.equal(f.document.querySelector('[role="alert"]')?.textContent, 'Reload the extension details to confirm whether visibility changed.')
    const reload = [...f.document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Reload Details')!
    assert.equal(reload.hidden, false)
    reload.click()
    assert.deepEqual(f.reloads, [1])
    f.change(false)
    await flush()
    assert.equal(checkbox.checked, false, 'retry succeeds')
  }
  f.control.dispose(); f.dom.window.close()
})

test('reload is hidden without uncertainty, gated during pending work, and focus remains stable', async () => {
  const gate = Promise.withResolvers<void>()
  const f = fixture(() => gate.promise)
  const checkbox = f.checkbox()
  const reload = [...f.document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Reload Details')!
  assert.equal(reload.hidden, true)
  checkbox.focus()
  f.control.update(state({ enabled: false }), false)
  assert.equal(f.document.activeElement, checkbox)
  f.control.focus()
  assert.equal(f.document.activeElement, checkbox)
  f.change(false)
  await flush()
  assert.equal(reload.disabled, true)
  reload.click()
  assert.deepEqual(f.reloads, [])
  gate.reject(new Error('lost confirmation'))
  await flush()
  assert.equal(reload.hidden, false)
  assert.equal(reload.disabled, false)
  f.control.dispose(); f.dom.window.close()
})
