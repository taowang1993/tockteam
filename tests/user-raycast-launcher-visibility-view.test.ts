import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import { isUserRaycastStatus, type UserRaycastStatus } from '../src/user-raycast-contract.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastLauncherVisibilityUpdate } from '../src/user-raycast-launcher-visibility-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')

test('launcher visibility remains manageable with no installed extensions', async t => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let state: UserRaycastStatus = { installed: false, enabled: false, hasPrevious: false, digest: '', selectedId: 'legacy', installations: [], launcherCommandsVisible: true }
  assert.equal(isUserRaycastStatus(state), true)
  const saves: UserRaycastLauncherVisibilityUpdate[] = []
  let reads = 0
  const bridge = {
    userRaycastState: async () => { reads++; return state },
    userRaycastLauncherVisibilityUpdate: async (request: UserRaycastLauncherVisibilityUpdate) => { saves.push(request); state = { ...state, launcherCommandsVisible: request.visible }; return state },
    onUserRaycastView: () => () => {}, userRaycastClose: async () => {},
    userRaycastMutate: async () => { throw Error('Visibility must not change enablement') },
    userRaycastOpen: async () => { throw Error('Visibility must not execute commands') },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element)
  t.after(() => { view.dispose(); dom.window.close() })
  const waitFor = async (predicate: () => boolean) => {
    const deadline = Date.now() + 2_000
    while (!predicate() && Date.now() < deadline) await new Promise(resolve => setImmediate(resolve))
    assert.ok(predicate(), 'The launcher visibility choice did not settle')
  }
  await waitFor(() => reads > 0)
  await new Promise(resolve => setImmediate(resolve))
  const control = document.querySelector<HTMLInputElement>('[aria-label="Show Installed Extension Commands"]')
  assert.ok(control, 'Global launcher visibility is accessible without an installed selection')
  assert.equal(control.checked, true)
  assert.equal(control.disabled, false)
  control.focus(); control.checked = false; control.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  await waitFor(() => saves.length === 1 && !control.disabled)
  assert.deepEqual(saves, [{ visible: false, previousVisible: true }])
  assert.equal(control.checked, false)
  assert.equal(document.activeElement, control)
  control.checked = true; control.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  await waitFor(() => saves.length === 2 && !control.disabled)
  assert.deepEqual(saves[1], { visible: true, previousVisible: false })
  assert.equal(state.installed, false)
  assert.equal(state.enabled, false)
})
