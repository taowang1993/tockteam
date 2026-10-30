import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLauncherCommandShortcutRecording } from '../src/launcher-command-shortcut-recording.ts'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC as IPC, type UserRaycastCommandShortcutRecordingLease } from '../src/user-raycast-command-shortcut-recording-contract.ts'

const request = { requestId: 'a'.repeat(32), id: 'legacy', digest: 'b'.repeat(64), command: 'run', previousAccelerator: 'Command+J' }
const owner = { role: 'launcher' as const, webContentsId: 79 }
function fixture(corrupt: (value: UserRaycastCommandShortcutRecordingLease) => UserRaycastCommandShortcutRecordingLease) {
  const handlers = new Map<string, (...args: any[]) => any>(), effects: string[] = [], cancellations: unknown[] = []
  const timers = new Set<() => void>()
  let visible = true
  const recording = createLauncherCommandShortcutRecording({
    prepare: async () => () => true, isAvailable: () => true,
    pauseRoot: paused => { effects.push(`root:${paused}`) }, pauseCommands: paused => { effects.push(`commands:${paused}`) },
    nonce: () => 'c'.repeat(32), now: Date.now,
    schedule: run => { timers.add(run); return () => { timers.delete(run) } },
  })
  const dispose = registerUserRaycastIpcHandlers({
    guard: { assert: () => owner },
    ipcMain: { handle: (channel, handler) => { handlers.set(channel, handler) }, removeHandler: channel => { handlers.delete(channel) } },
    getState: () => { throw Error('Recording transport must not read installation state') },
    choose: async () => undefined, sourcePrepare: async () => { throw Error('Unused') }, sourceBuild: async () => { throw Error('Unused') },
    approve: async () => { throw Error('Unused') }, mutate: async () => { throw Error('Unused') }, open: async () => {}, send: () => {}, close: async () => {},
    commandShortcutRecordingBegin: async (_owner, start, isCurrent) => corrupt(await recording.begin({ owner, isCurrent,
      isVisible: () => visible, isFocused: () => true, hide: () => { visible = false }, send: () => {},
    }, start)),
    commandShortcutRecordingEnd: (actual, end) => { cancellations.push(end); recording.end({ role: 'launcher', webContentsId: actual.webContentsId }, end) },
    commandShortcutRecordingAck: (actual, ack) => recording.ack({ role: 'launcher', webContentsId: actual.webContentsId }, ack),
    commandShortcutRecordingDisposed: () => recording.revalidate(),
  })
  const bridge = createLauncherPreloadBridge({ invoke: async (channel, ...args) => await handlers.get(channel)!({}, ...args) })
  return { bridge, effects, cancellations, timers, close: async () => { dispose(); await recording.close() } }
}

test('real IPC withdraws an acquired correlated lease before rejecting its malformed echo to preload', async () => {
  for (const patch of [{ id: 'e'.repeat(64) }, { digest: 'f'.repeat(64) }, { command: 'other' }, { previousAccelerator: 'Command+L' }]) {
    const f = fixture(lease => ({ ...lease, ...patch }))
    try {
      await assert.rejects(f.bridge.userRaycastCommandShortcutRecordingBegin(request), /could not be started/i)
      assert.deepEqual(f.cancellations, [{ type: 'cancel', requestId: request.requestId, nonce: 'c'.repeat(32) }])
      assert.deepEqual(f.effects, ['root:true', 'commands:true', 'root:false', 'commands:false'])
      assert.equal(f.timers.size, 0)
    } finally { await f.close() }
  }
})

test('a rejected echo cannot use a different request ID to cancel another recording', async () => {
  const f = fixture(lease => ({ ...lease, requestId: 'e'.repeat(32) }))
  try {
    await assert.rejects(f.bridge.userRaycastCommandShortcutRecordingBegin(request))
    assert.deepEqual(f.cancellations, [])
  } finally { await f.close() }
})
