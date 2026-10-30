import assert from 'node:assert/strict'
import { test } from 'node:test'
import { userRaycastCommandShortcutKey } from '../src/user-raycast-command-shortcut-key.ts'

const event = (overrides: Partial<KeyboardEvent> = {}) => ({ key: 'k', code: 'KeyK', metaKey: true, ctrlKey: false, altKey: false, shiftKey: false, repeat: false, isComposing: false, ...overrides })

test('maps ordinary and shifted key events to canonical accelerators', () => {
  assert.equal(userRaycastCommandShortcutKey(event()), 'Command+K')
  assert.equal(userRaycastCommandShortcutKey(event({ key: 'K', shiftKey: true })), 'Command+Shift+K')
  assert.equal(userRaycastCommandShortcutKey(event({ key: '!', code: 'Digit1', shiftKey: true })), 'Command+Shift+1')
  assert.equal(userRaycastCommandShortcutKey(event({ key: '+', code: 'Equal', shiftKey: true })), 'Command+Shift+=')
  assert.equal(userRaycastCommandShortcutKey(event({ key: ' ', code: 'Space' })), 'Command+Space')
})

test('uses physical US keys for Option-generated punctuation and dead or non-ASCII characters', () => {
  assert.equal(userRaycastCommandShortcutKey(event({ key: '#', code: 'Digit3', metaKey: false, altKey: true })), 'Alt+3')
  assert.equal(userRaycastCommandShortcutKey(event({ key: 'Dead', code: 'KeyE', metaKey: false, altKey: true })), 'Alt+E')
  assert.equal(userRaycastCommandShortcutKey(event({ key: 'å', code: 'KeyA', metaKey: true })), 'Command+A')
  assert.equal(userRaycastCommandShortcutKey(event({ key: 'Unidentified', code: 'KeyA', metaKey: true })), undefined)
  assert.equal(userRaycastCommandShortcutKey(event({ key: 'å', code: 'Unidentified', metaKey: true })), undefined)
})

test('maps function and numpad keys without inferring unavailable platform layout', () => {
  assert.equal(userRaycastCommandShortcutKey(event({ key: 'F13', code: 'F13', metaKey: false })), 'F13')
  assert.equal(userRaycastCommandShortcutKey(event({ key: 'Enter', code: 'NumpadEnter', metaKey: false, ctrlKey: true })), 'Control+Return')
  assert.equal(userRaycastCommandShortcutKey(event({ key: ',', code: 'NumpadDecimal', metaKey: false, ctrlKey: true })), 'Control+NumDec')
  assert.equal(userRaycastCommandShortcutKey(event({ key: '1', code: 'Numpad1', metaKey: false, altKey: true })), 'Alt+Num1')
  assert.equal(userRaycastCommandShortcutKey(event({ key: 'Escape', code: 'Escape', metaKey: false, ctrlKey: true })), 'Control+Escape')
})

test('rejects unmodified printable keys, reserved shortcuts and non-bindable events', () => {
  for (const sample of [
    event({ metaKey: false }), event({ key: 'K', metaKey: false, shiftKey: true }),
    event({ key: 'Alt', code: 'Alt', metaKey: false, altKey: true }), event({ key: 'Fn', code: 'Fn', metaKey: false }),
    event({ key: 'CapsLock', code: 'CapsLock', metaKey: false }), event({ key: 'AudioVolumeUp', code: 'AudioVolumeUp', metaKey: false }),
    event({ key: ' ', code: 'Space', metaKey: false, altKey: true }), event({ repeat: true }), event({ isComposing: true }),
  ]) assert.equal(userRaycastCommandShortcutKey(sample), undefined)
})

test('hostile event getters fail closed', () => {
  const hostile = Object.defineProperty({}, 'key', { get() { throw Error('private') } })
  assert.equal(userRaycastCommandShortcutKey(hostile as never), undefined)
})

test('physical Space fallback supports additional modifiers while preserving the reserved shortcut', () => {
  assert.equal(userRaycastCommandShortcutKey(event({ key: '\u00a0', code: 'Space', altKey: true })), 'Command+Alt+Space')
  assert.equal(userRaycastCommandShortcutKey(event({ key: '\u00a0', code: 'Space', altKey: true, metaKey: false })), undefined)
})

test('unsupported keypad positions do not silently become a different shortcut', () => {
  assert.equal(userRaycastCommandShortcutKey(event({ key: '=', code: 'NumpadEqual' })), undefined)
  assert.equal(userRaycastCommandShortcutKey(event({ key: '(', code: 'NumpadParenLeft' })), undefined)
  assert.equal(userRaycastCommandShortcutKey(event({ key: 'k', code: '' })), 'Command+K')
})
