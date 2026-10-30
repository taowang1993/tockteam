import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  isUserRaycastCommandVisibilitySettings,
  snapshotUserRaycastCommandVisibilityUpdate,
  USER_RAYCAST_COMMAND_VISIBILITY_IPC,
} from '../src/user-raycast-command-visibility-contract.ts'

const digest = 'a'.repeat(64)
const command = 'Open-Tool_2'
const update = (overrides: Record<string, unknown> = {}) => ({ id: 'legacy', digest, command, visible: false, previousVisible: true, ...overrides })
const setting = (overrides: Record<string, unknown> = {}) => ({ command, title: 'Open Tool', visible: true, ...overrides })

test('command visibility update snapshots exact valid legacy and digest selectors', () => {
  assert.equal(USER_RAYCAST_COMMAND_VISIBILITY_IPC, 'user-raycast:command-visibility')
  for (const id of ['legacy', digest]) {
    const source = update({ id })
    const result = snapshotUserRaycastCommandVisibilityUpdate(source)
    assert.deepEqual(result, source)
    assert.ok(Object.isFrozen(result))
    source.visible = true
    assert.equal(result?.visible, false, 'snapshot must be detached from caller mutation')
  }
})

test('update rejects invalid selectors, digest, booleans, and extra record fields', () => {
  for (const value of [
    update({ id: 'Legacy' }), update({ id: 'A'.repeat(64) }), update({ id: 'x'.repeat(65) }),
    update({ digest: 'A'.repeat(64) }), update({ digest: 'a'.repeat(63) }),
    update({ command: '' }), update({ command: '-bad' }), update({ command: 'contains space' }), update({ command: 'x'.repeat(65) }),
    update({ visible: 1 }), update({ previousVisible: 0 }), update({ unexpected: true }),
  ]) assert.equal(snapshotUserRaycastCommandVisibilityUpdate(value), undefined)
})

test('update requires enumerable own data fields and never invokes accessors', () => {
  let getterCalls = 0
  const accessor = update()
  Object.defineProperty(accessor, 'visible', { enumerable: true, get() { getterCalls++; return true } })
  assert.equal(snapshotUserRaycastCommandVisibilityUpdate(accessor), undefined)
  assert.equal(getterCalls, 0)

  const hidden = update()
  Object.defineProperty(hidden, 'visible', { value: false, enumerable: false })
  assert.equal(snapshotUserRaycastCommandVisibilityUpdate(hidden), undefined)
  const symbol = { ...update(), [Symbol('extra')]: true }
  assert.equal(snapshotUserRaycastCommandVisibilityUpdate(symbol), undefined)

  for (const hostile of [
    new Proxy({}, { ownKeys() { throw new Error('trap detail') } }),
    new Proxy({}, { getPrototypeOf() { throw new Error('trap detail') } }),
  ]) assert.equal(snapshotUserRaycastCommandVisibilityUpdate(hostile), undefined)
})

test('settings accept dense exact arrays with unique commands and bounded valid titles', () => {
  assert.equal(isUserRaycastCommandVisibilitySettings([]), true)
  assert.equal(isUserRaycastCommandVisibilitySettings([setting()]), true)
  assert.equal(isUserRaycastCommandVisibilitySettings([
    setting({ title: 'x'.repeat(512) }),
    setting({ command: 'second', title: '😀'.repeat(128) }),
  ]), true)
  assert.equal(isUserRaycastCommandVisibilitySettings(Array.from({ length: 128 }, (_, index) => setting({ command: `c${index}` }))), true)
})

test('settings reject malformed arrays, duplicate commands, and invalid title bounds', () => {
  const sparse = new Array(1)
  sparse[0] = setting()
  Object.defineProperty(sparse, 'extra', { value: true, enumerable: false })
  const symbolField = [setting()] as unknown[] & { [key: symbol]: unknown }
  symbolField[Symbol('extra')] = true
  const accessorArray: unknown[] = []
  Object.defineProperty(accessorArray, '0', { enumerable: true, get() { throw new Error('must not execute') } })
  accessorArray.length = 1
  const accessorRecord = setting()
  Object.defineProperty(accessorRecord, 'title', { enumerable: true, get() { throw new Error('must not execute') } })

  for (const value of [
    new Array(1), sparse, symbolField, accessorArray, [accessorRecord], Array.from({ length: 129 }, (_, index) => setting({ command: `c${index}` })),
    [setting(), setting()], [setting({ command: 'bad command' })], [setting({ title: '' })], [setting({ title: 'x'.repeat(513) })],
    [setting({ title: '😀'.repeat(129) })], [setting({ title: '\ud800' })], [setting({ title: 'bad\u0085title' })],
    [setting({ visible: 'true' })], [{ ...setting(), extra: true }],
  ]) assert.equal(isUserRaycastCommandVisibilitySettings(value), false)

  const hostile = new Proxy([], { ownKeys() { throw new Error('trap detail') } })
  assert.equal(isUserRaycastCommandVisibilitySettings(hostile), false)
})
