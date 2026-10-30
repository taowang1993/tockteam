import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  snapshotUserRaycastExtensionVisibilityUpdate,
  USER_RAYCAST_EXTENSION_VISIBILITY_IPC,
} from '../src/user-raycast-extension-visibility-contract.ts'

const digest = 'a'.repeat(64)
const roster = () => [{ command: 'search', visible: true }, { command: 'open-tool_2', visible: false }]
const update = (overrides: Record<string, unknown> = {}) => ({ id: 'legacy', digest, visible: false, previousVisibility: roster(), ...overrides })

test('extension visibility snapshots valid legacy and digest selectors in roster order', () => {
  assert.equal(USER_RAYCAST_EXTENSION_VISIBILITY_IPC, 'user-raycast:extension-visibility')
  for (const id of ['legacy', digest]) {
    const source = update({ id })
    const result = snapshotUserRaycastExtensionVisibilityUpdate(source)
    assert.deepEqual(result, source)
    assert.ok(Object.isFrozen(result))
    assert.ok(Object.isFrozen(result?.previousVisibility))
    assert.ok(result?.previousVisibility.every(row => Object.isFrozen(row)))
    source.previousVisibility[0]!.visible = false
    source.previousVisibility.push({ command: 'new-command', visible: true })
    assert.deepEqual(result?.previousVisibility, roster())
  }
})

test('update rejects invalid selectors, digests, booleans, and exact-record violations', () => {
  const extras = { ...update(), extra: true }
  const symbolField = { ...update(), [Symbol('extra')]: true }
  const hidden = update()
  Object.defineProperty(hidden, 'visible', { value: false, enumerable: false })
  for (const value of [
    update({ id: 'Legacy' }), update({ id: 'A'.repeat(64) }), update({ id: 'x'.repeat(65) }),
    update({ digest: 'A'.repeat(64) }), update({ digest: 'a'.repeat(63) }), update({ digest: 'x'.repeat(64) }),
    update({ visible: 1 }), update({ visible: null }), extras, symbolField, hidden, null, [],
  ]) assert.equal(snapshotUserRaycastExtensionVisibilityUpdate(value), undefined)
})

test('prior roster requires one to 128 dense unique exact command records', () => {
  assert.equal(snapshotUserRaycastExtensionVisibilityUpdate(update({ previousVisibility: [] })), undefined)
  assert.equal(snapshotUserRaycastExtensionVisibilityUpdate(update({ previousVisibility: new Array(1) })), undefined)
  assert.equal(snapshotUserRaycastExtensionVisibilityUpdate(update({ previousVisibility: Array.from({ length: 129 }, (_, index) => ({ command: `c${index}`, visible: true })) })), undefined)
  assert.equal(snapshotUserRaycastExtensionVisibilityUpdate(update({ previousVisibility: [{ command: 'same', visible: true }, { command: 'same', visible: false }] })), undefined)
  for (const command of ['', '-bad', 'has space', 'x'.repeat(65)]) {
    assert.equal(snapshotUserRaycastExtensionVisibilityUpdate(update({ previousVisibility: [{ command, visible: true }] })), undefined)
  }
  assert.equal(snapshotUserRaycastExtensionVisibilityUpdate(update({ previousVisibility: [{ command: 'search', visible: 1 }] })), undefined)
  assert.equal(snapshotUserRaycastExtensionVisibilityUpdate(update({ previousVisibility: [{ command: 'search', visible: true, extra: false }] })), undefined)

  const sparse = new Array(2)
  sparse[1] = { command: 'search', visible: true }
  assert.equal(snapshotUserRaycastExtensionVisibilityUpdate(update({ previousVisibility: sparse })), undefined)
  const extra = roster()
  Object.defineProperty(extra, 'unexpected', { value: true, enumerable: false })
  assert.equal(snapshotUserRaycastExtensionVisibilityUpdate(update({ previousVisibility: extra })), undefined)
  const symbol = roster() as Array<{ command: string; visible: boolean }> & { [key: symbol]: unknown }
  symbol[Symbol('extra')] = true
  assert.equal(snapshotUserRaycastExtensionVisibilityUpdate(update({ previousVisibility: symbol })), undefined)
})

test('snapshot rejects accessors without executing them', () => {
  let getterCalls = 0
  const top = update()
  Object.defineProperty(top, 'visible', { enumerable: true, get() { getterCalls++; return false } })
  assert.equal(snapshotUserRaycastExtensionVisibilityUpdate(top), undefined)

  const row = { command: 'search', visible: true }
  Object.defineProperty(row, 'visible', { enumerable: true, get() { getterCalls++; return true } })
  assert.equal(snapshotUserRaycastExtensionVisibilityUpdate(update({ previousVisibility: [row] })), undefined)

  const array: unknown[] = []
  Object.defineProperty(array, '0', { enumerable: true, get() { getterCalls++; return { command: 'search', visible: true } } })
  array.length = 1
  assert.equal(snapshotUserRaycastExtensionVisibilityUpdate(update({ previousVisibility: array })), undefined)
  assert.equal(getterCalls, 0)
})

test('hostile proxy traps are contained without leaking their errors', () => {
  const hostileRecord = new Proxy({}, { ownKeys() { throw new Error('private trap detail') } })
  const hostileArray = new Proxy(roster(), { getPrototypeOf() { throw new Error('private trap detail') } })
  assert.equal(snapshotUserRaycastExtensionVisibilityUpdate(hostileRecord), undefined)
  assert.equal(snapshotUserRaycastExtensionVisibilityUpdate(update({ previousVisibility: hostileArray })), undefined)
})
