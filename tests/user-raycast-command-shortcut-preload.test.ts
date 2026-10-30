import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { USER_RAYCAST_COMMAND_SHORTCUT_IPC } from '../src/user-raycast-command-shortcut-contract.ts'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'

const digest = 'a'.repeat(64)
const request = (patch: Record<string, unknown> = {}) => ({ id: 'legacy', digest, command: 'run', accelerator: 'Command+Alt+R', previousAccelerator: '', ...patch })
const status = (accelerator = 'Command+Alt+R', id = 'legacy', selectedDigest = digest, command = 'run'): UserRaycastStatus => ({
  digest: selectedDigest, installed: true, enabled: false, hasPrevious: false, selectedId: id,
  installations: [{ id, digest: selectedDigest, installed: true, enabled: false, hasPrevious: false,
    extension: { extensionId: 'fixture', title: 'Fixture', command, digest: selectedDigest } }],
  commandShortcuts: [{ command, title: 'Run', accelerator, canAssign: true }],
})
function fixture(reply: unknown = status(), invokeError?: unknown) {
  const calls: Array<{ channel: string; value: unknown }> = []
  const bridge = createLauncherPreloadBridge({ invoke: async (channel, value) => {
    calls.push({ channel, value })
    if (invokeError !== undefined) throw invokeError
    return reply
  } })
  return { bridge, calls }
}

test('updates one selected shortcut over its fixed channel with a copied frozen request and exact arity', async () => {
  const deferred = Promise.withResolvers<unknown>()
  const calls: Array<{ channel: string; value: unknown }> = []
  const bridge = createLauncherPreloadBridge({ invoke: async (channel, value) => { calls.push({ channel, value }); return await deferred.promise } })
  const input = request()
  const promise = (bridge as any).userRaycastCommandShortcutUpdate(input)
  input.accelerator = 'Command+Alt+S'
  deferred.resolve(status())
  const result = await promise
  assert.equal(result.selectedId, 'legacy')
  assert.equal(calls.length, 1)
  assert.equal(calls[0]!.channel, USER_RAYCAST_COMMAND_SHORTCUT_IPC)
  assert.notEqual(calls[0]!.value, input)
  assert.deepEqual(calls[0]!.value, { id: 'legacy', digest, command: 'run', accelerator: 'Command+Alt+R', previousAccelerator: '' })
  assert.ok(Object.isFrozen(calls[0]!.value))
  const method = (bridge as any).userRaycastCommandShortcutUpdate
  await assert.rejects(() => method(request(), 'extra'), /argument|shortcut/i)
  assert.equal(calls.length, 1)
  assert.equal(Object.hasOwn(bridge, 'invoke'), false, 'raw IPC invocation is not exposed')
})

test('rejects malformed or noncanonical edit input before IPC and never invokes accessors', async () => {
  const { bridge, calls } = fixture()
  const method = (bridge as any).userRaycastCommandShortcutUpdate
  let getterCalls = 0
  const getter = Object.defineProperty(request(), 'accelerator', { enumerable: true, get() { getterCalls++; return 'Command+Alt+R' } })
  for (const value of [
    { ...request(), extra: true }, { ...request(), accelerator: 'cmd+alt+r' }, { ...request(), accelerator: 'Alt+Space' },
    { ...request(), previousAccelerator: 'Control+Shift' }, { ...request(), id: 'Legacy' }, getter,
  ]) await assert.rejects(() => method(value))
  assert.equal(getterCalls, 0)
  assert.equal(calls.length, 0)
})

test('requires a matching confirmed status and allows a missing row only when clearing', async () => {
  const changes = [
    status('Command+Alt+S'),
    status('Command+Alt+R', 'b'.repeat(64), 'b'.repeat(64)),
    status('Command+Alt+R', 'legacy', 'b'.repeat(64)),
    status('Command+Alt+R', 'legacy', digest, 'other'),
    { ...status(), commandShortcuts: undefined },
  ]
  for (const response of changes) {
    const { bridge } = fixture(response)
    await assert.rejects(() => (bridge as any).userRaycastCommandShortcutUpdate(request()))
  }
  const emptyStatus = { ...status(), commandShortcuts: [] }
  const { bridge } = fixture(emptyStatus)
  const result = await (bridge as any).userRaycastCommandShortcutUpdate(request({ accelerator: '', previousAccelerator: 'Command+Alt+R' }))
  assert.deepEqual(result.commandShortcuts, [])
})

test('contains Host failures behind a generic confirmation message', async () => {
  const { bridge, calls } = fixture(undefined, Error('/private/host/settings path'))
  await assert.rejects((bridge as any).userRaycastCommandShortcutUpdate(request()), error => {
    assert.match((error as Error).message, /shortcut|reload|confirm/i)
    assert.doesNotMatch((error as Error).message, /private|settings path/i)
    return true
  })
  assert.equal(calls.length, 1)
})
