import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const tick = async () => { await Promise.resolve(); await new Promise(resolve => setImmediate(resolve)); await Promise.resolve() }
const id = 'b'.repeat(64), digest = 'a'.repeat(64)

test('extension settings record through the finite bridge without invoking SDK keys or losing independent drafts', async t => {
  const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true }), document = dom.window.document as Document
  let current: UserRaycastStatus = { digest, selectedId: id, enabled: true, installed: true, hasPrevious: false,
    commandShortcuts: [{ command: 'run', title: 'Run', accelerator: 'Command+J', canAssign: true, status: 'registered' }],
    commandAliases: [{ command: 'run', title: 'Run', alias: 'Saved Nickname' }],
    commandVisibility: [{ command: 'run', title: 'Run', visible: true }], launcherCommandsVisible: true,
    launch: { digest, command: 'run', title: 'Run', arguments: [{ name: 'secret', type: 'password', placeholder: 'Command Password', required: false }] } }
  const events: unknown[] = [], ends: unknown[] = [], saves: unknown[] = [], starts: unknown[] = []
  const fieldGate = Promise.withResolvers<void>()
  let closes = 0, listener: ((view: unknown) => void) | undefined
  const bridge = {
    userRaycastState: async () => current, userRaycastClose: async () => { closes++ }, onUserRaycastView: () => () => {},
    userRaycastEvent: async (event: { kind: string }) => { events.push(event); if (event.kind === 'fieldChanged') await fieldGate.promise },
    userRaycastCommandShortcutRecordingBegin: async (request: Record<string, unknown>) => { starts.push(request); return { ...request, nonce: 'c'.repeat(32), expiresAt: Date.now() + 30_000 } },
    userRaycastCommandShortcutRecordingEnd: async (request: unknown) => { ends.push(request) }, userRaycastCommandShortcutRecordingAck: async () => {},
    onUserRaycastCommandShortcutRecordingView: (next: typeof listener) => { listener = next; return () => { listener = undefined } },
    userRaycastCommandShortcutUpdate: async (request: { accelerator: string }) => { saves.push(request); current = { ...current,
      commandShortcuts: [{ command: 'run', title: 'Run', accelerator: request.accelerator, canAssign: true, status: 'registered' }] }; return current },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  t.after(() => { fieldGate.resolve(); view.dispose(); dom.window.close() })
  document.body.append(view.element); await tick()
  const form = (title = 'SDK Password') => ({ type: 'root', props: { searchable: false }, children: [{ type: 'raycast-form', props: { formId: 'recording-form' }, children: [
    { type: 'raycast-text-field', props: { id: 'password', title, fieldKind: 'password', value: 'initial', fieldEventId: 'password-change', focusRequest: 0 }, children: [] },
    { type: 'raycast-action-panel', props: {}, children: [{ type: 'raycast-action', props: { title: 'SDK Action', actionEventId: 'sdk-action', shortcut: JSON.stringify({ modifiers: ['cmd'], key: 'k' }) }, children: [] }] },
  ] }] })
  view.update({ type: 'ready', extensionId: 'fixture', sessionId: 'recording-session', revision: 0, root: form() })
  const input = (label: string) => document.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!
  const button = (text: string) => [...document.querySelectorAll('button')].find(node => node.textContent === text) as HTMLButtonElement | undefined
  const password = input('SDK Password'), commandPassword = input('Command Password'), nickname = input('Nickname for Run')
  password.value = 'sdk-draft'; commandPassword.value = 'command-draft'; nickname.value = 'nickname-draft'
  password.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  commandPassword.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  nickname.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  await tick(); events.length = 0
  assert.equal(password.value, 'sdk-draft', 'The independent controlled field callback is still pending')
  const record = button('Record Shortcut')
  assert.ok(record && !record.hidden, 'The actual extension settings expose Record Shortcut')
  record.click(); await tick()
  assert.equal(starts.length, 1)
  assert.equal(nickname.disabled, true)
  assert.equal(button('Disable')!.disabled, true)
  const key = (type: string, key: string, code: string, metaKey = false) => document.activeElement!.dispatchEvent(new dom.window.KeyboardEvent(type, { key, code, metaKey, bubbles: true, cancelable: true }))
  key('keydown', 'k', 'KeyK', true); key('keyup', 'k', 'KeyK', true); key('keyup', 'Meta', 'MetaLeft'); await tick()
  assert.equal(events.filter(event => (event as { kind?: string }).kind === 'action').length, 0, 'Recording does not invoke an SDK action shortcut')
  assert.equal(closes, 0)
  assert.equal(ends.length, 1)
  assert.equal(saves.length, 0)
  assert.equal(input('Shortcut for Run').value, 'Command+K')
  assert.equal(input('Nickname for Run'), nickname)
  assert.equal(nickname.value, 'nickname-draft')
  assert.equal(commandPassword.value, 'command-draft')
  assert.equal(input('SDK Password'), password)
  assert.equal(password.value, 'sdk-draft')
  button('Save Shortcut')!.click(); await tick(); await tick()
  assert.equal(saves.length, 1)
  assert.equal(input('SDK Password'), password)
  assert.equal(password.value, 'sdk-draft')
  view.update({ type: 'patch', extensionId: 'fixture', sessionId: 'recording-session', revision: 1, root: form('Updated SDK Password') })
  assert.equal(input('Updated SDK Password'), password)
  record.click(); await tick()
  key('keydown', 'Escape', 'Escape'); await tick()
  assert.equal(closes, 0, 'Escape cancels recording without navigating out of the SDK screen')
})
