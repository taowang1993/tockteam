import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { createUserRaycastLauncherVisibility } from '../src/launcher-user-raycast-launcher-visibility.ts'
import type { UserRaycastLauncherVisibilityUpdate } from '../src/user-raycast-launcher-visibility-contract.ts'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const state = (overrides: Record<string, unknown> = {}): UserRaycastStatus => ({
  digest: '', installed: false, enabled: false, hasPrevious: false, ...overrides,
} as UserRaycastStatus)
const flush = async () => { for (let i = 0; i < 4; i++) await new Promise<void>(resolve => setImmediate(resolve)) }
function fixture(onSave: (request: UserRaycastLauncherVisibilityUpdate) => Promise<void> = async () => {}) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>')
  const document = dom.window.document as Document
  const saves: UserRaycastLauncherVisibilityUpdate[] = []
  const reloads: number[] = []
  const control = createUserRaycastLauncherVisibility(document, request => { saves.push(request); return onSave(request) }, () => reloads.push(1))
  document.body.append(control.element)
  control.update(state({ launcherCommandsVisible: false }), false)
  const checkbox = () => document.querySelector<HTMLInputElement>('input[type="checkbox"]')!
  const change = (visible: boolean) => {
    checkbox().checked = visible
    checkbox().dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  }
  return { dom, document, control, saves, reloads, checkbox, change }
}

test('global launcher visibility works without installations and on disabled selected installations', async () => {
  const f = fixture()
  const checkbox = f.checkbox()
  assert.equal(f.document.querySelector('h3')?.textContent, 'Launcher Visibility')
  assert.equal(checkbox.getAttribute('aria-label'), 'Show Installed Extension Commands')
  assert.equal(checkbox.closest('label')?.textContent, 'Show Installed Extension Commands')
  assert.equal(f.document.querySelector('section[aria-label="Launcher Visibility"] p')?.textContent,
    'Hiding these commands also hides their saved text actions. Your extension settings and individual choices are kept.')
  assert.equal(checkbox.checked, false)
  f.change(true)
  await flush()
  assert.deepEqual(f.saves, [{ visible: true, previousVisible: false }])
  assert.equal(checkbox.checked, true)

  f.control.update(state({ digest: 'a'.repeat(64), selectedId: 'legacy', installed: true, enabled: false, launcherCommandsVisible: true }), false)
  assert.equal(f.checkbox(), checkbox, 'global choice remains independent of selected installation state')
  assert.equal(checkbox.disabled, false)
  f.control.dispose(); f.dom.window.close()
})

test('the section hides without a value or error and safely withholds the checkbox on metadata error', () => {
  const f = fixture()
  f.control.update(state(), false)
  assert.equal(f.control.element.hidden, true)
  const unsafeText = '<img src=x onerror=alert(1)>'
  f.control.update(state({ launcherVisibilityError: unsafeText }), false)
  assert.equal(f.control.element.hidden, false)
  assert.equal(f.checkbox().closest('label')?.hidden, true)
  assert.equal(f.document.querySelector('[role="alert"]')?.textContent, unsafeText)
  assert.equal(f.document.querySelector('img'), null)
  const reload = [...f.document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Reload Details')!
  assert.equal(reload.hidden, false)
  f.control.dispose(); f.dom.window.close()
})

test('pending intent survives same-value refresh, blocking, and selected-installation changes', async () => {
  const gate = Promise.withResolvers<void>()
  const f = fixture(() => gate.promise)
  const checkbox = f.checkbox()
  f.change(true)
  await flush()
  f.control.update(state({ digest: 'b'.repeat(64), selectedId: 'c'.repeat(64), installed: true, launcherCommandsVisible: false }), true)
  assert.equal(checkbox.checked, true, 'same confirmed boolean does not erase the in-flight choice')
  assert.equal(checkbox.disabled, true)
  gate.resolve()
  await flush()
  assert.equal(checkbox.checked, true, 'selected installation changes do not retire a global save')
  f.control.dispose(); f.dom.window.close()
})

test('a changed global confirmation before deferred dispatch prevents the stale write', async () => {
  const f = fixture()
  f.change(true)
  f.control.update(state({ launcherCommandsVisible: true }), false)
  await flush()
  assert.deepEqual(f.saves, [])
  assert.equal(f.checkbox().checked, true)
  f.control.dispose(); f.dom.window.close()
})

test('newer confirmed boolean wins over a later failed save completion', async () => {
  const gate = Promise.withResolvers<void>()
  const f = fixture(() => gate.promise)
  const checkbox = f.checkbox()
  f.change(true)
  await flush()
  f.control.update(state({ launcherCommandsVisible: true }), false)
  gate.reject(new Error('private stale failure'))
  await flush()
  assert.equal(checkbox.checked, true)
  assert.equal(f.document.querySelector('[role="alert"]')?.textContent, '')
  f.control.dispose(); f.dom.window.close()
})

test('temporary metadata errors retain already-started saves and settle success or failure', async () => {
  for (const outcome of ['resolve', 'reject'] as const) {
    const gate = Promise.withResolvers<void>()
    const f = fixture(() => gate.promise)
    const checkbox = f.checkbox()
    f.change(true)
    await flush()
    f.control.update(state({ launcherVisibilityError: 'Visibility is temporarily unavailable.' }), false)
    assert.equal(checkbox.closest('label')?.hidden, true)
    assert.equal(f.document.querySelector('[role="alert"]')?.textContent, 'Visibility is temporarily unavailable.')
    if (outcome === 'resolve') gate.resolve()
    else gate.reject(new Error('private save error'))
    await flush()
    assert.equal(checkbox.disabled, true, 'unknown visibility remains unavailable while metadata is in error')
    if (outcome === 'resolve') {
      f.control.update(state({ launcherCommandsVisible: true }), false)
      assert.equal(checkbox.checked, true)
      assert.equal(checkbox.disabled, false)
    } else {
      f.control.update(state({ launcherCommandsVisible: false }), false)
      assert.equal(checkbox.checked, false)
      assert.equal(checkbox.disabled, false)
      assert.equal(f.document.querySelectorAll('[role="alert"]')[1]?.textContent, 'Reload the extension details to confirm whether visibility changed.')
    }
    f.control.dispose(); f.dom.window.close()
  }
})

test('failed saves restore confirmed value, expose guarded reload, and permit retry while preserving focus', async () => {
  let calls = 0
  const f = fixture(async () => { if (calls++ === 0) throw new Error('private persistence detail') })
  const checkbox = f.checkbox()
  checkbox.focus()
  f.control.update(state({ installed: true, enabled: false, selectedId: 'legacy', launcherCommandsVisible: false }), false)
  assert.equal(f.document.activeElement, checkbox)
  f.control.focus()
  assert.equal(f.document.activeElement, checkbox)
  const reload = [...f.document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Reload Details')!
  assert.equal(reload.hidden, true)
  f.change(true)
  await flush()
  assert.equal(checkbox.checked, false)
  assert.equal(f.document.querySelectorAll('section[aria-label="Launcher Visibility"] > p[role="alert"]')[1]?.textContent, 'Reload the extension details to confirm whether visibility changed.')
  assert.equal(reload.hidden, false)
  reload.click()
  assert.deepEqual(f.reloads, [1])
  f.change(true)
  await flush()
  assert.equal(calls, 2)
  assert.equal(checkbox.checked, true)
  assert.equal(f.document.querySelectorAll('section[aria-label="Launcher Visibility"] > p[role="alert"]')[1]?.textContent, '')
  f.control.dispose(); f.dom.window.close()
})

test('deferred saves are blocked by missing metadata, blocking, detachment, or disposal', async () => {
  const blocked = fixture()
  blocked.change(true)
  blocked.control.update(state({ launcherCommandsVisible: false }), true)
  await flush()
  assert.deepEqual(blocked.saves, [])
  blocked.control.dispose(); blocked.dom.window.close()

  const hidden = fixture()
  hidden.change(true)
  hidden.control.update(state({ launcherVisibilityError: 'Unknown visibility.' }), false)
  await flush()
  assert.deepEqual(hidden.saves, [])
  hidden.control.dispose(); hidden.dom.window.close()

  const detached = fixture()
  detached.change(true)
  detached.control.element.remove()
  await flush()
  assert.deepEqual(detached.saves, [])
  detached.control.dispose(); detached.dom.window.close()

  const disposed = fixture()
  disposed.change(true)
  disposed.control.dispose()
  await flush()
  assert.deepEqual(disposed.saves, [])
  disposed.dom.window.close()
})
