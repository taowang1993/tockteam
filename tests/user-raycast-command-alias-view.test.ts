import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise<void>(resolve => setImmediate(resolve))

test('extension management saves a nickname without running or enabling the command', async t => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  const digest = 'a'.repeat(64)
  let state: UserRaycastStatus = { digest, selectedId: 'legacy', installed: true, enabled: false, hasPrevious: false,
    installations: [{ id: 'legacy', digest, installed: true, enabled: false, hasPrevious: false,
      extension: { extensionId: 'fixture', command: 'run', title: 'Fixture', digest } }],
    commandAliases: [{ command: 'run', title: 'Run Command', alias: '' }] }
  const saves: unknown[] = [], effects: unknown[] = []
  const bridge = {
    userRaycastState: async () => state, userRaycastClose: async () => {}, onUserRaycastView: () => () => {},
    userRaycastCommandAliasUpdate: async (request: { alias: string }) => { saves.push(request); state = { ...state, commandAliases: [{ command: 'run', title: 'Run Command', alias: request.alias }] }; return state },
    userRaycastOpen: async () => { effects.push('open') }, userRaycastMutate: async () => { effects.push('mutate'); return state },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element)
  t.after(() => { view.dispose(); dom.window.close() })
  await flush()
  const input = document.querySelector<HTMLInputElement>('[aria-label="Nickname for Run Command"]')
  assert.ok(input, 'The extension management view must mount command nickname controls')
  input.value = 'My Nickname'; input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  input.closest('form')!.querySelector<HTMLButtonElement>('button[type="submit"]')!.click()
  await flush(); await flush()
  assert.deepEqual(saves, [{ id: 'legacy', digest, command: 'run', alias: 'My Nickname', previousAlias: '' }])
  assert.deepEqual(effects, [])
  assert.equal(input.value, 'My Nickname')
  assert.equal(input.disabled, false)
})
