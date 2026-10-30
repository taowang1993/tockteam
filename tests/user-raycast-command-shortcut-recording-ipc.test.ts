import assert from 'node:assert/strict'
import { test } from 'node:test'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC } from '../src/user-raycast-command-shortcut-recording-contract.ts'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'
import type { UserRaycastCommandShortcutRecordingLease, UserRaycastCommandShortcutRecordingStart } from '../src/user-raycast-command-shortcut-recording-contract.ts'

const request: UserRaycastCommandShortcutRecordingStart = Object.freeze({ requestId: 'a'.repeat(32), id: 'legacy', digest: 'b'.repeat(64), command: 'run', previousAccelerator: 'Command+J' })
const owner = Object.freeze({ role: 'launcher' as const, webContentsId: 81 })
const lease: UserRaycastCommandShortcutRecordingLease = Object.freeze({ ...request, nonce: 'c'.repeat(32), expiresAt: 40_000 })
const emptyState: UserRaycastStatus = { digest: '', installed: false, enabled: false, hasPrevious: false }

function fixture() {
  const handlers = new Map<string, (...args: any[]) => any>()
  let live = true, calls = 0, stateReads = 0
  let getLease: UserRaycastCommandShortcutRecordingLease = lease
  let disposeHook: (() => void) | undefined
  const options: Record<string, any> = {
    guard: { assert: (_event: unknown, role?: string) => { if (!live || role !== 'launcher') throw Error('owner unavailable'); return owner } },
    ipcMain: {
      handle: (channel: string, handler: (...args: any[]) => any) => { handlers.set(channel, handler) },
      removeHandler: (channel: string) => { handlers.delete(channel) },
    },
    getState: async () => { stateReads++; return emptyState },
    choose: async () => undefined, sourcePrepare: async () => { throw Error('unexpected prepare') },
    sourceBuild: async () => emptyState, approve: async () => emptyState, mutate: async () => emptyState,
    open: async () => {}, send: () => {}, close: async () => {},
    commandShortcutRecordingBegin: async (actual: unknown, input: unknown, isCurrent: () => boolean) => {
      assert.equal(actual, owner); assert.ok(Object.isFrozen(input)); assert.equal(isCurrent(), true); calls++; return getLease
    },
    commandShortcutRecordingEnd: async (actual: unknown, input: unknown, isCurrent: () => boolean) => {
      assert.equal(actual, owner); assert.ok(Object.isFrozen(input)); assert.equal(isCurrent(), true); calls++
    },
    commandShortcutRecordingAck: async (actual: unknown, input: unknown, isCurrent: () => boolean) => {
      assert.equal(actual, owner); assert.ok(Object.isFrozen(input)); assert.equal(isCurrent(), true); calls++
    },
    commandShortcutRecordingDisposed: () => { disposeHook?.() },
  }
  const dispose = registerUserRaycastIpcHandlers(options as any)
  return {
    handlers, options, dispose, calls: () => calls, stateReads: () => stateReads,
    setLive: (value: boolean) => { live = value }, setLease: (value: UserRaycastCommandShortcutRecordingLease) => { getLease = value },
    onDispose: (callback: () => void) => { disposeHook = callback },
  }
}

test('owned recording channels snapshot exact requests and confirm begin with the exact lease', async () => {
  const f = fixture()
  try {
    const begin = f.handlers.get(USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC.begin)
    const end = f.handlers.get(USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC.end)
    const ack = f.handlers.get(USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC.ack)
    assert.equal(typeof begin, 'function', 'recording begin is a finite owned IPC channel')
    assert.equal(typeof end, 'function'); assert.equal(typeof ack, 'function')
    const mutable = { ...request }
    const pending = begin!({}, mutable)
    mutable.command = 'changed'
    const confirmed = await pending
    assert.deepEqual(confirmed, lease); assert.ok(Object.isFrozen(confirmed)); assert.notEqual(confirmed, lease)
    for (const bad of [
      { ...request, extra: true }, { ...request, previousAccelerator: 'Alt+Space' },
      Object.defineProperty({ ...request }, 'command', { enumerable: true, get() { throw Error('getter invoked') } }),
    ]) await assert.rejects(begin!({}, bad))
    await assert.rejects(begin!({}, request, 'extra'))
    assert.equal(f.calls(), 1, 'malformed data and extra arguments never reach Host')

    await end!({}, { type: 'complete', requestId: request.requestId, nonce: lease.nonce, accelerator: 'Command+K' })
    await ack!({}, { requestId: request.requestId, nonce: lease.nonce })
    await assert.rejects(end!({}, { type: 'cancel', requestId: request.requestId }, 'extra'))
    await assert.rejects(ack!({}, { requestId: request.requestId, nonce: lease.nonce }, 'extra'))
    assert.equal(f.calls(), 3)
    assert.equal(f.stateReads(), 0, 'end and acknowledgement do not reread selection state')
  } finally { f.dispose() }
})

test('begin rejects stale owners and mismatched lease confirmation without leaking Host errors', async () => {
  const f = fixture()
  const withdrawals: unknown[] = [], previousEnd = f.options.commandShortcutRecordingEnd
  f.options.commandShortcutRecordingEnd = async (...args: any[]) => { withdrawals.push(args[1]); return await previousEnd(...args) }
  try {
    const begin = f.handlers.get(USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC.begin)
    assert.equal(typeof begin, 'function')
    f.setLease({ ...lease, command: 'other' })
    await assert.rejects(begin!({}, request), /recording|confirmation|changed/u)
    f.setLease(lease)
    f.setLive(false)
    await assert.rejects(begin!({}, request), /owner|unavailable/u)
    assert.deepEqual(withdrawals, [{ type: 'cancel', requestId: request.requestId, nonce: lease.nonce }])
    assert.equal(f.calls(), 2, 'The rejected correlated lease is withdrawn before the stale-owner request')
  } finally { f.dispose() }
})

test('queued begin loses authority on owner disposal and disposer closes retained callbacks first', async () => {
  const f = fixture(), entered = Promise.withResolvers<void>(), gate = Promise.withResolvers<UserRaycastCommandShortcutRecordingLease>()
  let capturedCurrent: (() => boolean) | undefined
  f.options.commandShortcutRecordingBegin = async (_actual: unknown, _input: unknown, isCurrent: () => boolean) => {
    capturedCurrent = isCurrent; entered.resolve(); return await gate.promise
  }
  const begin = f.handlers.get(USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC.begin)
  assert.equal(typeof begin, 'function')
  const pending = begin!({}, request)
  try {
    await entered.promise
    f.onDispose(() => assert.equal(capturedCurrent?.(), false, 'captured owner guard is revoked before the disposed hook'))
    f.dispose()
    gate.resolve(lease)
    await assert.rejects(pending, /owner|unavailable|disposed/u)
    assert.equal(capturedCurrent?.(), false)
  } finally { gate.resolve(lease); await Promise.allSettled([pending]); f.dispose() }
})

test('recording handlers contain Host errors, require void end and ack confirmations, and fence queued replies', async () => {
  const f = fixture()
  try {
    const begin = f.handlers.get(USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC.begin)!
    const end = f.handlers.get(USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC.end)!
    const ack = f.handlers.get(USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC.ack)!
    f.options.commandShortcutRecordingBegin = async () => { throw Error('/private/settings/path') }
    await assert.rejects(begin({}, request), error => {
      assert.match((error as Error).message, /recording.*started|try again/iu)
      assert.doesNotMatch((error as Error).message, /private|settings\/path/u)
      return true
    })

    f.options.commandShortcutRecordingEnd = async () => ({ ok: true })
    await assert.rejects(end({}, { type: 'cancel', requestId: request.requestId }), /confirmation|invalid/u)
    f.options.commandShortcutRecordingAck = async () => ({ ok: true })
    await assert.rejects(ack({}, { requestId: request.requestId, nonce: lease.nonce }), /confirmation|invalid/u)

    const entered = Promise.withResolvers<void>(), gate = Promise.withResolvers<void>()
    let isCurrentAfterWait = true
    f.options.commandShortcutRecordingEnd = async (_actual: unknown, _input: unknown, isCurrent: () => boolean) => {
      entered.resolve(); await gate.promise; isCurrentAfterWait = isCurrent()
    }
    const pending = end({}, { type: 'cancel', requestId: request.requestId })
    await entered.promise
    f.setLive(false)
    gate.resolve()
    await assert.rejects(pending, /owner|unavailable/u)
    assert.equal(isCurrentAfterWait, false)
    assert.equal(f.stateReads(), 0)
  } finally { f.dispose() }
})

test('dispose removes handlers even when recording cleanup fails and preserves both errors', () => {
  const f = fixture()
  f.options.commandShortcutRecordingDisposed = () => { throw Error('cleanup diagnostic') }
  f.options.ipcMain.removeHandler = (channel: string) => { f.handlers.delete(channel); throw Error(`remove ${channel}`) }
  const retained = f.handlers.get(USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC.begin)
  assert.throws(f.dispose, error => {
    assert.ok(error instanceof AggregateError)
    const messages: string[] = []
    const visit = (item: unknown): void => {
      if (item instanceof AggregateError) { for (const nested of item.errors) visit(nested); return }
      messages.push(item instanceof Error ? item.message : String(item))
    }
    visit(error)
    assert.ok(messages.some(message => message.includes('cleanup diagnostic')))
    assert.ok(messages.some(message => message.includes('remove')))
    return true
  })
  assert.equal(f.handlers.size, 0)
  assert.equal(typeof retained, 'function')
  assert.equal(f.handlers.has(USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC.begin), false)
})
