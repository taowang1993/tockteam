import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastCommandShortcuts } from '../src/launcher-user-raycast-command-shortcuts.ts'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'
import type { UserRaycastCommandShortcutRecordingLease, UserRaycastCommandShortcutRecordingStart, UserRaycastCommandShortcutRecordingView } from '../src/user-raycast-command-shortcut-recording-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const digest = 'a'.repeat(64), id = 'b'.repeat(64)
const tick = async () => { await Promise.resolve(); await new Promise(resolve => setImmediate(resolve)); await Promise.resolve() }
const state = (): UserRaycastStatus => ({ digest, selectedId: id, enabled: false, installed: true, hasPrevious: false,
  commandShortcuts: [{ command: 'open', title: 'Open', accelerator: 'Command+J', canAssign: true, status: 'inactive' }] })

test('recording waits for Host confirmation and released keys, then offers an unsaved draft', async t => {
  const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true }), { document } = dom.window
  const begin = Promise.withResolvers<UserRaycastCommandShortcutRecordingLease>(), end = Promise.withResolvers<void>()
  const starts: UserRaycastCommandShortcutRecordingStart[] = [], ends: unknown[] = [], saves: unknown[] = [], busy: boolean[] = []
  let listener: ((view: UserRaycastCommandShortcutRecordingView) => void) | undefined
  const recording = {
    userRaycastCommandShortcutRecordingBegin: async (request: UserRaycastCommandShortcutRecordingStart) => { starts.push(request); return await begin.promise },
    userRaycastCommandShortcutRecordingEnd: async (request: unknown) => { ends.push(request); await end.promise },
    userRaycastCommandShortcutRecordingAck: async () => {},
    onUserRaycastCommandShortcutRecordingView: (next: typeof listener) => { listener = next; return () => { listener = undefined } },
  }
  const editor = createUserRaycastCommandShortcuts(document, async request => { saves.push(request) }, () => {}, {
    recording, onRecordingChange: (value: boolean) => { busy.push(value) },
  })
  t.after(() => { editor.dispose(); dom.window.close() })
  document.body.append(editor.element); editor.update(state(), false)
  const button = (text: string) => [...document.querySelectorAll('button')].find(node => node.textContent === text) as HTMLButtonElement | undefined
  const record = button('Record Shortcut')
  assert.ok(record, 'A selected command offers Record Shortcut beside its existing editor')
  record.focus(); record.click(); await tick()
  assert.equal(starts.length, 1)
  assert.equal(starts[0]!.previousAccelerator, 'Command+J')
  assert.equal(button('Save Shortcut')!.disabled, true)
  const input = document.querySelector('input') as HTMLInputElement
  const key = (type: 'keydown' | 'keyup', key: string, code: string, modifiers: Record<string, boolean> = {}) =>
    document.activeElement!.dispatchEvent(new dom.window.KeyboardEvent(type, { key, code, bubbles: true, cancelable: true, ...modifiers }))
  key('keydown', 'x', 'KeyX', { metaKey: true }); key('keyup', 'x', 'KeyX')
  assert.equal(ends.length, 0, 'Keys before acknowledgement cannot become a shortcut')
  const lease = { ...starts[0]!, nonce: 'c'.repeat(32), expiresAt: Date.now() + 30_000 }
  begin.resolve(lease); await tick()
  key('keydown', 'k', 'KeyK', { metaKey: true, shiftKey: true })
  assert.equal(input.value, 'Command+J')
  key('keyup', 'k', 'KeyK', { metaKey: true, shiftKey: true })
  assert.equal(ends.length, 0)
  key('keyup', 'Shift', 'ShiftLeft', { metaKey: true })
  assert.equal(ends.length, 0)
  key('keyup', 'Meta', 'MetaLeft'); await tick()
  assert.deepEqual(ends, [{ type: 'complete', requestId: lease.requestId, nonce: lease.nonce, accelerator: 'Command+Shift+K' }])
  assert.equal(input.value, 'Command+J', 'The unconfirmed completion cannot replace the draft')
  end.resolve(); await tick()
  assert.equal(input.value, 'Command+Shift+K')
  assert.equal(saves.length, 0)
  assert.deepEqual(busy, [true, false])
  assert.ok(button('Record Shortcut'))
  const hint = document.getElementById(button('Record Shortcut')!.getAttribute('aria-describedby')!)!
  assert.match(hint.textContent ?? '', /Select Save Shortcut/)
  button('Save Shortcut')!.click(); await tick()
  assert.deepEqual(saves, [{ id, digest, command: 'open', accelerator: 'Command+Shift+K', previousAccelerator: 'Command+J' }])
  assert.equal(hint.textContent, '', 'the recording prompt must not ask for a second save')
  assert.equal(hint.hidden, true)
})
