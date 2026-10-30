import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLauncherPreloadBridge, type LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import {
  USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC as IPC,
  type UserRaycastCommandShortcutRecordingAck,
  type UserRaycastCommandShortcutRecordingEnd,
  type UserRaycastCommandShortcutRecordingLease,
  type UserRaycastCommandShortcutRecordingStart,
  type UserRaycastCommandShortcutRecordingView,
} from '../src/user-raycast-command-shortcut-recording-contract.ts'

type RecordingBridge = LauncherPreloadBridge & {
  userRaycastCommandShortcutRecordingBegin(value: UserRaycastCommandShortcutRecordingStart): Promise<UserRaycastCommandShortcutRecordingLease>
  userRaycastCommandShortcutRecordingEnd(value: UserRaycastCommandShortcutRecordingEnd): Promise<void>
  userRaycastCommandShortcutRecordingAck(value: UserRaycastCommandShortcutRecordingAck): Promise<void>
  onUserRaycastCommandShortcutRecordingView(listener: (value: UserRaycastCommandShortcutRecordingView) => void): () => void
}
const REQUEST = 'c'.repeat(32), NONCE = 'd'.repeat(32), ID = 'b'.repeat(64), DIGEST = 'a'.repeat(64)
const start = (): UserRaycastCommandShortcutRecordingStart => ({ requestId: REQUEST, id: ID, digest: DIGEST, command: 'open', previousAccelerator: 'Command+K' })
const lease = (patch: Partial<UserRaycastCommandShortcutRecordingLease> = {}): UserRaycastCommandShortcutRecordingLease => ({ ...start(), nonce: NONCE, expiresAt: Date.now() + 15_000, ...patch })
function bridge(reply: (channel: string, value: unknown) => unknown | Promise<unknown> = () => undefined) {
  const calls: Array<{ channel: string; value: unknown }> = [], listeners = new Map<string, (...args: any[]) => void>(), removed: string[] = []
  const result = createLauncherPreloadBridge({
    invoke: async (channel, value) => { calls.push({ channel, value }); return await reply(channel, value) },
    on: (channel, listener) => { listeners.set(channel, listener) },
    removeListener: channel => { removed.push(channel); listeners.delete(channel) },
  }) as RecordingBridge
  return { bridge: result, calls, listeners, removed }
}

test('begin snapshots the request and accepts only its fresh bounded lease confirmation', async () => {
  const f = bridge((channel, value) => channel === IPC.begin ? lease({ ...value as object, nonce: NONCE }) : undefined)
  const request = { ...start() }, operation = f.bridge.userRaycastCommandShortcutRecordingBegin(request)
  request.command = 'mutated'
  const result = await operation
  assert.equal(result.command, 'open'); assert.equal(Object.isFrozen(result), true)
  assert.deepEqual(f.calls, [{ channel: IPC.begin, value: { ...start() } }])
  assert.equal(Object.isFrozen(f.calls[0]!.value), true)
})

test('invalid begins invoke nothing; mismatched same-request leases are canceled with their own nonce', async () => {
  const bad = bridge((channel, value) => channel === IPC.begin ? lease({ ...value as object, id: 'e'.repeat(64), nonce: NONCE }) : undefined)
  await assert.rejects(bad.bridge.userRaycastCommandShortcutRecordingBegin({ ...start(), requestId: 'bad' }), /recording/i)
  assert.equal(bad.calls.length, 0)
  await assert.rejects(bad.bridge.userRaycastCommandShortcutRecordingBegin(start()), /recording/i)
  assert.deepEqual(bad.calls, [
    { channel: IPC.begin, value: start() },
    { channel: IPC.end, value: { type: 'cancel', requestId: REQUEST, nonce: NONCE } },
  ])
  assert.equal(Object.isFrozen(bad.calls[0]!.value), true)
})

test('a lease for another request is never canceled; extra args and accessor inputs are rejected before invoke', async () => {
  const otherRequest = 'e'.repeat(32)
  const f = bridge(channel => channel === IPC.begin ? lease({ requestId: otherRequest }) : undefined)
  await assert.rejects(f.bridge.userRaycastCommandShortcutRecordingBegin(start()), /recording/i)
  assert.deepEqual(f.calls.map(call => call.channel), [IPC.begin])
  const invoke = f.bridge as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>
  const beginWithExtra = invoke.userRaycastCommandShortcutRecordingBegin
  assert.equal(typeof beginWithExtra, 'function')
  await assert.rejects(beginWithExtra!(start(), 'extra'), /recording/i)
  let invoked = false
  const accessor = Object.defineProperty({ ...start() }, 'command', { enumerable: true, get() { invoked = true; throw Error('secret') } })
  await assert.rejects(f.bridge.userRaycastCommandShortcutRecordingBegin(accessor as never), /recording/i)
  assert.equal(invoked, false)
  assert.equal(f.calls.length, 1)
})

test('expired and excessively long leases are canceled using the correlated nonce', async () => {
  for (const expiresAt of [Date.now() - 1, Date.now() + 31_000]) {
    const f = bridge(channel => channel === IPC.begin ? lease({ expiresAt }) : undefined)
    await assert.rejects(f.bridge.userRaycastCommandShortcutRecordingBegin(start()), /could not be confirmed/i)
    assert.deepEqual(f.calls.map(call => call.channel), [IPC.begin, IPC.end])
    assert.deepEqual(f.calls[1]?.value, { type: 'cancel', requestId: REQUEST, nonce: NONCE })
  }
})

test('end and acknowledgement require exact void confirmations and redact transport errors', async () => {
  const f = bridge(() => undefined)
  await f.bridge.userRaycastCommandShortcutRecordingEnd({ type: 'cancel', requestId: REQUEST })
  await f.bridge.userRaycastCommandShortcutRecordingEnd({ type: 'complete', requestId: REQUEST, nonce: NONCE, accelerator: 'Command+Shift+K' })
  await f.bridge.userRaycastCommandShortcutRecordingAck({ requestId: REQUEST, nonce: NONCE })
  assert.deepEqual(f.calls.map(call => call.channel), [IPC.end, IPC.end, IPC.ack])
  const wrong = bridge(() => ({ ok: true }))
  await assert.rejects(wrong.bridge.userRaycastCommandShortcutRecordingEnd({ type: 'cancel', requestId: REQUEST }), /could not be ended/i)
  const failed = bridge(() => { throw Error('/private/path') })
  await assert.rejects(failed.bridge.userRaycastCommandShortcutRecordingAck({ requestId: REQUEST, nonce: NONCE }), error => {
    assert.doesNotMatch(String(error), /private\/path/); return true
  })
})

test('view listener receives frozen validated messages, rejects extra args, and fences delivery after unsubscribe', () => {
  const f = bridge(), seen: UserRaycastCommandShortcutRecordingView[] = []
  const unsubscribe = f.bridge.onUserRaycastCommandShortcutRecordingView(value => seen.push(value))
  const handler = f.listeners.get(IPC.view)!
  const message = { type: 'stop', requestId: REQUEST, nonce: NONCE, reason: 'expired' }
  handler({}, message)
  handler({}, { ...message, reason: 'unknown' })
  handler({}, message, 'extra')
  assert.equal(seen.length, 1); assert.equal(Object.isFrozen(seen[0]), true)
  unsubscribe()
  handler({}, { ...message, reason: 'closed' })
  assert.equal(seen.length, 1); assert.deepEqual(f.removed, [IPC.view])
})

test('retired native handlers cannot deliver into a later subscription', () => {
  const message: UserRaycastCommandShortcutRecordingView = { type: 'stop', requestId: REQUEST, nonce: NONCE, reason: 'expired' }
  const replaced = bridge(), oldSeen: UserRaycastCommandShortcutRecordingView[] = [], newSeen: UserRaycastCommandShortcutRecordingView[] = []
  const stopOld = replaced.bridge.onUserRaycastCommandShortcutRecordingView(value => oldSeen.push(value))
  const retainedHandler = replaced.listeners.get(IPC.view)!
  stopOld()
  replaced.bridge.onUserRaycastCommandShortcutRecordingView(value => newSeen.push(value))
  retainedHandler({}, message)
  assert.equal(oldSeen.length, 0)
  assert.equal(newSeen.length, 0)
})

test('an old unsubscribe closure cannot remove a later subscription of the same callback', () => {
  const message: UserRaycastCommandShortcutRecordingView = { type: 'stop', requestId: REQUEST, nonce: NONCE, reason: 'expired' }
  const repeated = bridge(), seen: UserRaycastCommandShortcutRecordingView[] = [], listener = (value: UserRaycastCommandShortcutRecordingView) => seen.push(value)
  const stopFirst = repeated.bridge.onUserRaycastCommandShortcutRecordingView(listener)
  stopFirst()
  const stopSecond = repeated.bridge.onUserRaycastCommandShortcutRecordingView(listener)
  const currentHandler = repeated.listeners.get(IPC.view)!
  stopFirst()
  currentHandler({}, message)
  assert.equal(seen.length, 1)
  stopSecond()
})
