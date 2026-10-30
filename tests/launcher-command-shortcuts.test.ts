import assert from 'node:assert/strict'
import test from 'node:test'
import {
  LAUNCHER_COMMAND_SHORTCUT_SETTING,
  LAUNCHER_MAX_COMMAND_SHORTCUTS,
  normalizeLauncherCommandAccelerator,
  snapshotLauncherCommandShortcuts,
  type LauncherCommandShortcut,
} from '../src/launcher-command-shortcuts.ts'

const first = { installationId: 'legacy', command: 'translate', accelerator: 'Command+Shift+K' }
const second = { installationId: 'a'.repeat(64), command: 'open', accelerator: 'Control+Alt+K' }

test('normalizes aliases, modifier order, key aliases, keypad keys and shifted US punctuation', () => {
  const cases: readonly [unknown, string][] = [
    ['cmd+shift+k', 'Command+Shift+K'],
    ['Ctrl+Command+Alt+Shift+Enter', 'Command+Control+Alt+Shift+Return'],
    ['super+arrowup', 'Command+Up'],
    ['option+PageDown', 'Alt+PageDown'],
    ['shift+f24', 'Shift+F24'],
    ['cmd+f1', 'Command+F1'],
    ['command+ctrl+alt+shift+f24', 'Command+Control+Alt+Shift+F24'],
    ['cmd+numadd', 'Command+NumAdd'],
    ['cmd+Plus', 'Command+Shift+='],
    ['command+?', 'Command+Shift+/'],
    ['cmd+shift+!', 'Command+Shift+1'],
    ['cmd+\\', 'Command+\\'],
    ['cmd+Space', 'Command+Space'],
  ]
  for (const [input, expected] of cases) assert.equal(normalizeLauncherCommandAccelerator(input), expected, String(input))
})

test('rejects ambiguous, incomplete, unsafe and unsupported accelerators', () => {
  for (const input of [
    null, 1, '', ' Command+K', 'Command+K ', 'Command+K\n', 'Command++K', 'Command+K+Shift',
    'Command+Ctrl+K+K', 'Command+Command+K', 'Command+cmd+K', 'K', 'Shift+K', 'F25', 'MediaPlayPause',
    'Globe', 'Fn', 'CapsLock', 'Command+VolumeUp', 'Cmd+Esc+K',
    'Alt+Space', 'Option+Space', 'F1+Command', 'Num0',
    'Command+Up\u0000', 'Command+é', 'A'.repeat(65),
  ]) assert.equal(normalizeLauncherCommandAccelerator(input), undefined, String(input))
  assert.equal(normalizeLauncherCommandAccelerator('F1'), 'F1')
  assert.equal(normalizeLauncherCommandAccelerator('F24'), 'F24')
})

test('covers the finite key set and maps US shifted punctuation without a second Shift', () => {
  const keys = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', ..."-=[]\\;',./", 'Space', 'Tab', 'Backspace', 'Delete', 'Insert', 'Return', 'Up', 'Down', 'Left', 'Right', 'Home', 'End', 'PageUp', 'PageDown', 'Escape', 'Num0', 'Num1', 'Num2', 'Num3', 'Num4', 'Num5', 'Num6', 'Num7', 'Num8', 'Num9', 'NumDec', 'NumAdd', 'NumSub', 'NumMult', 'NumDiv']
  for (const key of keys) assert.ok(normalizeLauncherCommandAccelerator(`Command+${key}`), key)
  const shifted = ['!', '@', '#', '$', '%', '^', '&', '*', '(', ')', '_', 'Plus', '{', '}', '|', ':', '"', '<', '>', '?', '~']
  for (const key of shifted) {
    const actual = normalizeLauncherCommandAccelerator(`Command+${key}`)
    assert.ok(actual?.startsWith('Command+Shift+'), key)
    assert.equal(normalizeLauncherCommandAccelerator(actual), actual, key)
  }
  assert.equal(normalizeLauncherCommandAccelerator('CommandOrControl+Space'), 'Command+Space')
  assert.equal(normalizeLauncherCommandAccelerator('CommandOrControl+Cmd+Space'), undefined)
})

test('snapshots exact canonical rows into detached frozen records', () => {
  const input = [{ ...first }, { ...second }]
  const result = snapshotLauncherCommandShortcuts(input)
  assert.deepEqual(result, [first, second])
  assert.ok(Object.isFrozen(result))
  assert.ok(result?.every(Object.isFrozen))
  assert.notEqual(result, input)
  assert.notEqual(result?.[0], input[0])
  input[0]!.accelerator = 'Command+Shift+P'
  assert.equal(result?.[0]?.accelerator, 'Command+Shift+K')
  assert.equal(LAUNCHER_COMMAND_SHORTCUT_SETTING, 'searchEngine.commandShortcuts')
  assert.ok(snapshotLauncherCommandShortcuts([Object.assign(Object.create(null), first)]))
})

test('accepts the bounded 512-entry roster and rejects 513 entries', () => {
  const keys = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', ..."-=[]\\;',./", 'Space', 'Tab', 'Backspace', 'Delete', 'Insert', 'Return', 'Up', 'Down', 'Left', 'Right', 'Home', 'End', 'PageUp', 'PageDown', 'Escape', 'Num0', 'Num1', 'Num2', 'Num3', 'Num4', 'Num5', 'Num6', 'Num7', 'Num8', 'Num9']
  const modifiers = ['Command', 'Control', 'Alt', 'Command+Shift', 'Control+Shift', 'Alt+Shift', 'Command+Control', 'Command+Alt']
  const choices = modifiers.flatMap(modifier => keys.map(key => `${modifier}+${key}`)).filter(value => value !== 'Alt+Space').slice(0, LAUNCHER_MAX_COMMAND_SHORTCUTS)
  const values: LauncherCommandShortcut[] = Array.from({ length: LAUNCHER_MAX_COMMAND_SHORTCUTS }, (_, index) => ({
    installationId: index % 2 ? 'legacy' : 'b'.repeat(64),
    command: `command-${index}`,
    accelerator: choices[index]!,
  }))
  const rows = snapshotLauncherCommandShortcuts(values)
  assert.equal(rows?.length, LAUNCHER_MAX_COMMAND_SHORTCUTS)
  assert.equal(snapshotLauncherCommandShortcuts([...values, { installationId: 'legacy', command: 'extra', accelerator: 'Command+Shift+Z' }]), undefined)
})

test('rejects duplicates, reserved root shortcut, malformed selectors and noncanonical storage spellings', () => {
  for (const input of [
    [first, first],
    [first, { ...first, command: 'other' }],
    [first, { ...first, accelerator: 'Command+Shift+K', command: 'other', installationId: 'a'.repeat(64) }],
    [{ ...first, accelerator: 'Option+Space' }],
    [{ ...first, accelerator: 'cmd+shift+k' }],
    [{ ...first, command: '../bad' }],
    [{ ...first, installationId: 'A'.repeat(64) }],
    [{ ...first, unknown: true }],
    [Object.assign(Object.create({}), first)],
    [Object.defineProperty({ ...first }, 'command', { enumerable: true, get() { throw Error('getter ran') } })],
    [Object.assign({ ...first }, { [Symbol('extra')]: true })],
    new Array(1),
    [{ installationId: 'legacy', command: 'x', accelerator: 'Command+K', extra: 1 }],
  ]) assert.equal(snapshotLauncherCommandShortcuts(input), undefined)
})

test('rejects hostile input traps without invoking row getters', () => {
  let getterCalls = 0
  const getter = Object.defineProperty({ ...first }, 'command', { enumerable: true, get() { getterCalls++; return 'translate' } })
  assert.equal(snapshotLauncherCommandShortcuts([getter]), undefined)
  assert.equal(getterCalls, 0)
  const hostile = new Proxy([first], { ownKeys() { throw Error('trap') } })
  assert.equal(snapshotLauncherCommandShortcuts(hostile), undefined)
})
