import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  USER_RAYCAST_COMMAND_SHORTCUT_IPC,
  snapshotUserRaycastCommandShortcutSettings,
  snapshotUserRaycastCommandShortcutUpdate,
  isUserRaycastCommandShortcutSettings,
} from '../src/user-raycast-command-shortcut-contract.ts'

const digest = 'a'.repeat(64)
const update = (overrides: Record<string, unknown> = {}) => ({ id: 'legacy', digest, command: 'Open-Tool_2', accelerator: 'Command+Alt+K', previousAccelerator: '' , ...overrides })
const row = (overrides: Record<string, unknown> = {}) => ({ command: 'Open-Tool_2', title: 'Open Tool', accelerator: 'Command+Alt+K', canAssign: true, ...overrides })
const uniqueAccelerators = (() => {
  const keys = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', ...Array.from({ length: 24 }, (_, index) => `F${index + 1}`)]
  const groups = ['Command', 'Control', 'Alt', 'Command+Control', 'Command+Alt', 'Control+Alt', 'Command+Control+Alt']
  return groups.flatMap(group => [group, `${group}+Shift`].flatMap(modifiers => keys.map(key => `${modifiers}+${key}`)))
})()

test('snapshots exact command shortcut edits with canonical accelerator spelling', () => {
  assert.equal(USER_RAYCAST_COMMAND_SHORTCUT_IPC, 'user-raycast:command-shortcut')
  for (const id of ['legacy', digest]) {
    const source = update({ id })
    const snapshot = snapshotUserRaycastCommandShortcutUpdate(source)
    assert.deepEqual(snapshot, source)
    assert.ok(Object.isFrozen(snapshot))
    source.accelerator = 'Command+Alt+R'
    assert.equal(snapshot?.accelerator, 'Command+Alt+K')
  }
})

test('edit rejects invalid selectors and noncanonical, reserved, duplicate, or malformed accelerators', () => {
  for (const value of [
    update({ id: 'Legacy' }), update({ id: 'a'.repeat(63) }), update({ digest: 'A'.repeat(64) }), update({ command: '-bad' }),
    update({ command: 'x'.repeat(65) }), update({ accelerator: 'cmd+alt+k' }), update({ accelerator: 'Alt+Space' }),
    update({ accelerator: 'Command+Control+Shift' }), update({ accelerator: 'Command+K+R' }), update({ accelerator: 'x'.repeat(65) }),
    update({ previousAccelerator: 'cmd+alt+k' }), update({ previousAccelerator: 'Alt+Space' }), update({ extra: true }),
  ]) assert.equal(snapshotUserRaycastCommandShortcutUpdate(value), undefined)
})

test('edit requires exact own enumerable data fields and does not invoke getters or proxy traps', () => {
  let calls = 0
  const accessor = update()
  Object.defineProperty(accessor, 'accelerator', { enumerable: true, get() { calls++; return 'Command+Alt+K' } })
  assert.equal(snapshotUserRaycastCommandShortcutUpdate(accessor), undefined)
  assert.equal(calls, 0)
  for (const value of [
    Object.assign(Object.create({ inherited: true }), update()),
    Object.assign(Object.create(null), update(), { extra: true }),
    { ...update(), [Symbol('extra')]: true },
    new Proxy({}, { ownKeys() { throw Error('trap') } }),
    new Proxy({}, { getPrototypeOf() { throw Error('trap') } }),
  ]) assert.equal(snapshotUserRaycastCommandShortcutUpdate(value), undefined)
})

test('settings snapshot accepts optional status and valid command ownership combinations', () => {
  const values = [
    row(), row({ command: 'second', title: 'Second', accelerator: '', status: 'unassigned' }),
    row({ command: 'third', title: 'Third', accelerator: 'Control+F1', status: 'registered' }),
    row({ command: 'fourth', title: 'Fourth', accelerator: 'Command+Alt+R', status: 'unavailable' }),
    row({ command: 'fifth', title: 'Fifth', accelerator: 'Shift+F2', status: 'paused' }),
    row({ command: 'orphan', title: 'Removed Command', accelerator: 'Command+Alt+O', canAssign: false, status: 'inactive' }),
    row({ command: 'legacy-row', title: 'No Status', accelerator: 'Command+Alt+L' }),
    row({ command: 'unbound', title: 'Unassigned Metadata', accelerator: '' }),
  ]
  const result = snapshotUserRaycastCommandShortcutSettings(values)
  assert.deepEqual(result, values)
  assert.ok(Object.isFrozen(result) && result?.every(Object.isFrozen))
  assert.notEqual(result, values)
  assert.equal(isUserRaycastCommandShortcutSettings(result), true)
  assert.equal(snapshotUserRaycastCommandShortcutSettings([])?.length, 0)
  assert.equal(snapshotUserRaycastCommandShortcutSettings(Array.from({ length: 640 }, (_, index) => row({ command: `c${index}`, accelerator: uniqueAccelerators[index] })))?.length, 640)
})

test('settings reject duplicate command or accelerator and invalid assignment/status combinations', () => {
  const invalid = [
    [row(), row({ command: 'second', accelerator: 'Command+Alt+K' })],
    [row(), row()],
    [row({ accelerator: 'cmd+alt+k' })], [row({ accelerator: 'Alt+Space' })],
    [row({ accelerator: '', status: 'registered' })], [row({ accelerator: 'Command+Alt+K', status: 'unassigned' })],
    [row({ canAssign: false, accelerator: '' })], [row({ canAssign: false, status: 'paused' })],
    [row({ canAssign: 'yes' })], [row({ status: 'unknown' })], [{ ...row(), extra: true }],
  ]
  for (const value of invalid) {
    assert.equal(snapshotUserRaycastCommandShortcutSettings(value), undefined)
    assert.equal(isUserRaycastCommandShortcutSettings(value), false)
  }
})

test('settings validate dense arrays, exact rows, bounded text and hostile reflection safely', () => {
  const sparse = new Array(1); sparse[0] = row()
  Object.defineProperty(sparse, 'extra', { value: true, enumerable: false })
  const accessor = row()
  let calls = 0
  Object.defineProperty(accessor, 'title', { enumerable: true, get() { calls++; return 'Open Tool' } })
  const symbol = [row()] as unknown[] & { [key: symbol]: unknown }; symbol[Symbol('x')] = true
  const bad = [
    new Array(1), sparse, symbol, [accessor], Array.from({ length: 641 }, (_, index) => row({ command: `c${index}` })),
    [row({ command: 'bad command' })], [row({ title: '' })], [row({ title: 'x'.repeat(513) })],
    [row({ title: '😀'.repeat(129) })], [row({ title: '\ud800' })], [row({ title: 'bad\u0085title' })],
    [row({ accelerator: 'Command+Alt+K', extra: true })], Object.assign(Object.create({}), [row()]),
  ]
  for (const value of bad) assert.equal(snapshotUserRaycastCommandShortcutSettings(value), undefined)
  assert.equal(calls, 0)
  assert.equal(isUserRaycastCommandShortcutSettings(new Proxy([], { ownKeys() { throw Error('trap') } })), false)
})
