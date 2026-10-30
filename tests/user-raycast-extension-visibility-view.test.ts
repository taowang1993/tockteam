import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import { isUserRaycastStatus, type UserRaycastStatus } from '../src/user-raycast-contract.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastExtensionVisibilityUpdate } from '../src/user-raycast-extension-visibility-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')

test('a disabled extension can hide or show its complete command list in one management choice', async t => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  const digest = 'a'.repeat(64)
  let state: UserRaycastStatus = { installed: true, enabled: false, hasPrevious: false, digest, selectedId: 'legacy',
    installations: [{ id: 'legacy', digest, installed: true, enabled: false, hasPrevious: false, extension: { command: 'first', digest, extensionId: 'fixture', title: 'Fixture' } }],
    commandVisibility: [{ command: 'first', title: 'First Command', visible: true }, { command: 'second', title: 'Second Command', visible: false }] }
  assert.equal(isUserRaycastStatus(state), true)
  const saves: UserRaycastExtensionVisibilityUpdate[] = []
  const bridge = {
    userRaycastState: async () => state,
    userRaycastExtensionVisibilityUpdate: async (request: UserRaycastExtensionVisibilityUpdate) => {
      saves.push(request)
      state = { ...state, commandVisibility: state.commandVisibility!.map(row => ({ ...row, visible: request.visible })) }
      return state
    },
    onUserRaycastView: () => () => {}, userRaycastClose: async () => {},
    userRaycastMutate: async () => { throw Error('Visibility must not change enablement') },
    userRaycastOpen: async () => { throw Error('Visibility must not execute a command') },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element)
  t.after(() => { view.dispose(); dom.window.close() })
  const waitFor = async (predicate: () => boolean) => {
    const deadline = Date.now() + 2_000
    while (!predicate() && Date.now() < deadline) await new Promise(resolve => setImmediate(resolve))
    assert.ok(predicate(), 'The management choice did not settle')
  }
  await waitFor(() => document.querySelector('[aria-label="Show First Command in Launcher"]') !== null)
  const control = document.querySelector<HTMLInputElement>('[aria-label="Show Extension in Launcher"]')
  assert.ok(control, 'Extension management offers a whole-extension visibility control')
  assert.equal(control.checked, true, 'The extension is shown while any command is visible')
  assert.equal(control.disabled, false, 'Visibility remains editable while execution is disabled')
  control.focus(); control.checked = false; control.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  await waitFor(() => saves.length === 1 && !control.disabled)
  assert.deepEqual(saves, [{ id: 'legacy', digest, visible: false, previousVisibility: [{ command: 'first', visible: true }, { command: 'second', visible: false }] }])
  assert.equal(control.checked, false)
  assert.equal(document.activeElement, control)
  assert.equal(document.querySelector<HTMLInputElement>('[aria-label="Show First Command in Launcher"]')!.checked, false)
  assert.equal(document.querySelector<HTMLInputElement>('[aria-label="Show Second Command in Launcher"]')!.checked, false)
  control.checked = true; control.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  await waitFor(() => saves.length === 2 && !control.disabled)
  assert.deepEqual(saves[1]?.previousVisibility, [{ command: 'first', visible: false }, { command: 'second', visible: false }])
  assert.equal(control.checked, true)
  assert.equal(state.enabled, false)
})
