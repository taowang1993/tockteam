import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'
import type { UserRaycastSavedTextActionRemoval } from '../src/user-raycast-saved-text-actions-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')

test('hidden saved text actions remain removable in management with no installed extensions', async t => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  const actions = [
    { installationId: 'a'.repeat(64), command: 'run', title: 'First Saved Command', extensionTitle: 'Unavailable Extension', available: false },
    { installationId: 'b'.repeat(64), command: 'run', title: 'Second Saved Command', extensionTitle: 'Unavailable Extension', available: false },
  ]
  let state = { installed: false, enabled: false, hasPrevious: false, digest: '', selectedId: 'legacy', installations: [], launcherCommandsVisible: false, savedTextActions: actions }
  const removals: UserRaycastSavedTextActionRemoval[] = []
  let reads = 0
  const bridge = {
    userRaycastState: async () => { reads++; return state },
    userRaycastSavedTextActionRemove: async (request: UserRaycastSavedTextActionRemoval) => {
      removals.push(request)
      state = { ...state, savedTextActions: state.savedTextActions.filter(row => row.installationId !== request.installationId || row.command !== request.command) }
      return state as UserRaycastStatus
    },
    onUserRaycastView: () => () => {}, userRaycastClose: async () => {},
    userRaycastMutate: async () => { throw Error('Removal must not change enablement') },
    userRaycastOpen: async () => { throw Error('Removal must not execute commands') },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element)
  t.after(() => { view.dispose(); dom.window.close() })
  const waitFor = async (predicate: () => boolean) => {
    const deadline = Date.now() + 2_000
    while (!predicate() && Date.now() < deadline) await new Promise(resolve => setImmediate(resolve))
    assert.ok(predicate(), 'The saved text-action management state did not settle')
  }
  await waitFor(() => reads > 0); await new Promise(resolve => setImmediate(resolve))
  const section = document.querySelector<HTMLElement>('[aria-label="Saved Text Actions"]')
  assert.ok(section, 'Saved choices need management access outside hidden root search')
  assert.equal(section.hidden, false)
  assert.match(section.textContent!, /First Saved Command/u)
  assert.match(section.textContent!, /Second Saved Command/u)
  assert.equal(section.textContent!.includes('a'.repeat(64)), false, 'Installation hashes are not user-facing names')
  const remove = section.querySelector<HTMLButtonElement>('button[aria-label="Remove First Saved Command"]')!
  assert.ok(remove); assert.equal(remove.disabled, false)
  remove.focus(); remove.click()
  await waitFor(() => removals.length === 1 && !section.textContent!.includes('First Saved Command'))
  assert.deepEqual(removals, [{ installationId: actions[0]!.installationId, command: 'run', previousChoices: actions.map(({ installationId, command }) => ({ installationId, command })) }])
  assert.match(section.textContent!, /Second Saved Command/u)
  assert.equal(state.launcherCommandsVisible, false)
  assert.equal(state.installed, false)
  assert.equal(state.enabled, false)
  assert.equal(document.activeElement?.getAttribute('aria-label'), 'Remove Second Saved Command')
})
