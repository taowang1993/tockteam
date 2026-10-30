import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC as IPC,
  snapshotUserRaycastCommandShortcutRecordingAck as ack,
  snapshotUserRaycastCommandShortcutRecordingEnd as end,
  snapshotUserRaycastCommandShortcutRecordingLease as lease,
  snapshotUserRaycastCommandShortcutRecordingStart as start,
  snapshotUserRaycastCommandShortcutRecordingView as view,
} from '../src/user-raycast-command-shortcut-recording-contract.ts'

const DIGEST = 'a'.repeat(64), ID = 'b'.repeat(64), REQUEST = 'c'.repeat(32), NONCE = 'd'.repeat(32)
const startValue = (overrides: Record<string, unknown> = {}) => ({ requestId: REQUEST, id: ID, digest: DIGEST, command: 'open', previousAccelerator: 'Command+K', ...overrides })

test('IPC names and valid starts are exact, frozen snapshots for legacy and hashed installations', () => {
  assert.deepEqual(IPC, { begin: 'user-raycast:command-shortcut-recording-begin', end: 'user-raycast:command-shortcut-recording-end', ack: 'user-raycast:command-shortcut-recording-ack', view: 'user-raycast:command-shortcut-recording-view' })
  assert.equal(Object.isFrozen(IPC), true)
  const request = start(startValue())!
  assert.deepEqual(request, startValue()); assert.equal(Object.isFrozen(request), true)
  const legacy = start(startValue({ id: 'legacy', previousAccelerator: '' }))!
  assert.equal(legacy.id, 'legacy'); assert.equal(legacy.previousAccelerator, '')
})

test('leases detach and freeze the complete start request with a bounded-shape nonce and expiry', () => {
  const input = { ...startValue(), nonce: NONCE, expiresAt: 123456 }
  const result = lease(input)!
  input.command = 'changed'; input.expiresAt = 0
  assert.deepEqual(result, { ...startValue(), nonce: NONCE, expiresAt: 123456 })
  assert.equal(Object.isFrozen(result), true)
  for (const bad of [0, -1, Number.MAX_SAFE_INTEGER + 1, 1.5, NaN]) assert.equal(lease({ ...startValue(), nonce: NONCE, expiresAt: bad }), undefined)
})

test('end, acknowledgement, and view messages accept only exact discriminated records', () => {
  assert.deepEqual(end({ type: 'cancel', requestId: REQUEST }), { type: 'cancel', requestId: REQUEST })
  assert.deepEqual(end({ type: 'cancel', requestId: REQUEST, nonce: NONCE }), { type: 'cancel', requestId: REQUEST, nonce: NONCE })
  assert.deepEqual(end({ type: 'complete', requestId: REQUEST, nonce: NONCE, accelerator: 'Control+Shift+F13' }), { type: 'complete', requestId: REQUEST, nonce: NONCE, accelerator: 'Control+Shift+F13' })
  assert.deepEqual(ack({ requestId: REQUEST, nonce: NONCE }), { requestId: REQUEST, nonce: NONCE })
  for (const reason of ['expired', 'changed', 'blurred', 'closed', 'failed']) assert.deepEqual(view({ type: 'stop', requestId: REQUEST, nonce: NONCE, reason }), { type: 'stop', requestId: REQUEST, nonce: NONCE, reason })
  for (const bad of [
    { type: 'cancel', requestId: REQUEST, nonce: undefined },
    { type: 'cancel', requestId: REQUEST, nonce: 'INVALID' },
    { type: 'complete', requestId: REQUEST, nonce: NONCE, accelerator: '' },
    { type: 'complete', requestId: REQUEST, nonce: NONCE, accelerator: 'ctrl+k' },
    { type: 'complete', requestId: REQUEST, nonce: NONCE, accelerator: 'Alt+Space' },
    { type: 'other', requestId: REQUEST },
  ]) assert.equal(end(bad), undefined)
  assert.equal(ack({ requestId: REQUEST, nonce: NONCE, id: ID }), undefined)
  assert.equal(view({ type: 'stop', requestId: REQUEST, nonce: NONCE, reason: 'unknown' }), undefined)
})

test('start and lease reject malformed identifiers, selectors, accelerators, and extra authority fields', () => {
  for (const bad of [
    startValue({ requestId: 'C'.repeat(32) }), startValue({ requestId: 'a'.repeat(31) }), startValue({ id: 'A'.repeat(64) }),
    startValue({ digest: 'x'.repeat(64) }), startValue({ command: 'bad command' }), startValue({ previousAccelerator: 'cmd+k' }),
    startValue({ previousAccelerator: 'Alt+Space' }), { ...startValue(), installation: '/private/path' },
  ]) assert.equal(start(bad), undefined)
  assert.equal(lease({ ...startValue(), nonce: 'nope', expiresAt: 100 }), undefined)
  assert.equal(lease({ ...startValue(), nonce: NONCE, expiresAt: 100, owner: 'launcher' }), undefined)
})

test('record parsers never invoke accessors and fail closed on exotic or hostile records', () => {
  let invoked = 0
  const getter = { ...startValue() }
  Object.defineProperty(getter, 'command', { enumerable: true, get() { invoked++; throw Error('private') } })
  assert.equal(start(getter), undefined); assert.equal(invoked, 0)
  const symbol = { ...startValue(), [Symbol('extra')]: true }
  assert.equal(start(symbol), undefined)
  const hidden = { ...startValue() }
  Object.defineProperty(hidden, 'previousAccelerator', { value: 'Command+K', enumerable: false })
  assert.equal(start(hidden), undefined)
  assert.equal(start(Object.assign(Object.create({ inherited: true }), startValue())), undefined)
  const hostile = new Proxy(startValue(), { ownKeys() { throw Error('/secret') } })
  assert.doesNotThrow(() => start(hostile)); assert.equal(start(hostile), undefined)
  assert.equal(end(new Proxy({}, { getPrototypeOf() { throw Error('private') } })), undefined)
})

test('all successful message snapshots are detached and frozen', () => {
  const mutableStart = startValue(), startRecord = start(mutableStart)!
  const leaseRecord = lease({ ...startValue(), nonce: NONCE, expiresAt: 100 })!
  const endRecord = end({ type: 'complete', requestId: REQUEST, nonce: NONCE, accelerator: 'Command+K' })!
  const ackRecord = ack({ requestId: REQUEST, nonce: NONCE })!
  const viewRecord = view({ type: 'stop', requestId: REQUEST, nonce: NONCE, reason: 'closed' })!
  mutableStart.command = 'mutated'
  assert.equal(startRecord.command, 'open')
  for (const record of [startRecord, leaseRecord, endRecord, ackRecord, viewRecord]) assert.equal(Object.isFrozen(record), true)
})
