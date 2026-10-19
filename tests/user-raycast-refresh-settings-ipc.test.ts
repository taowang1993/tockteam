import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { USER_RAYCAST_IPC, type UserRaycastStatus } from '../src/user-raycast-contract.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'

const digest = 'a'.repeat(64), id = 'a'.repeat(64), event = { frame: 'launcher' }
const extension = { extensionId: 'refresh-ipc-fixture', command: 'daily', title: 'Refresh IPC Fixture', digest, mode: 'no-view' as const }
const enabled = { id, digest, installed: true, enabled: true, hasPrevious: false, extension }
const status = (overrides: Record<string, unknown> = {}) => ({
  digest, enabled: true, hasPrevious: false, installed: true, selectedId: id, installations: [enabled],
  backgroundRefresh: [{ command: 'daily', title: 'Daily Summary', interval: 60_000, configured: false, enabled: false, requiresManualRun: true }],
  ...overrides,
}) as UserRaycastStatus

function fixture(t: TestContext) {
  let isCurrent = true, currentState: unknown = status(), mutationFailure: Error | undefined
  const handlers = new Map<string, (...args: any[]) => unknown>(), mutations: unknown[] = []
  const dispose = registerUserRaycastIpcHandlers({
    guard: { assert(raw: unknown) { if (!isCurrent || raw !== event) throw Error('Launcher owner denied'); return { role: 'launcher', webContentsId: 42 } } } as any,
    ipcMain: { handle(name: string, callback: (...args: any[]) => unknown) { handlers.set(name, callback) }, removeHandler(name: string) { handlers.delete(name) } } as any,
    getState: () => currentState as UserRaycastStatus,
    choose: async () => undefined,
    sourcePrepare: async () => { throw Error('Unused') }, sourceBuild: async () => currentState as UserRaycastStatus,
    approve: async () => currentState as UserRaycastStatus,
    mutate: (action, selection, owner, command) => {
      if (mutationFailure) throw mutationFailure
      mutations.push({ action, selection, owner, command })
      return currentState as UserRaycastStatus
    },
    open: async () => {}, send: () => {}, close: async () => {},
  })
  t.after(dispose)
  const invoke = async (channel: string, ...args: unknown[]) => {
    const handler = handlers.get(channel); assert.ok(handler, `Missing handler ${channel}`)
    return await handler(event, ...args)
  }
  const bridge = createLauncherPreloadBridge({ invoke: (channel, ...args) => invoke(channel, ...args) })
  return {
    bridge, invoke, mutations, handlers,
    setState(value: unknown) { currentState = value },
    loseOwner() { isCurrent = false },
    failMutation(error: Error) { mutationFailure = error },
  }
}

test('preload and guarded IPC forward exact command-scoped refresh actions to the owning launcher', async t => {
  const f = fixture(t)
  await f.bridge.userRaycastMutate('enable-background-refresh', { id, digest }, 'daily')
  await f.bridge.userRaycastMutate('disable-background-refresh', { id, digest }, 'daily')
  assert.deepEqual(f.mutations, [
    { action: 'enable-background-refresh', selection: { id, digest }, owner: { role: 'launcher', webContentsId: 42 }, command: 'daily' },
    { action: 'disable-background-refresh', selection: { id, digest }, owner: { role: 'launcher', webContentsId: 42 }, command: 'daily' },
  ])
  assert.equal(Object.isFrozen((f.mutations[0] as { selection: object }).selection), true)

  const calls: unknown[] = []
  const bridge = createLauncherPreloadBridge({ invoke: async (channel, request) => { calls.push({ channel, request }); return status() } })
  await bridge.userRaycastMutate('enable-background-refresh', { id, digest }, 'daily')
  assert.deepEqual(calls, [{ channel: USER_RAYCAST_IPC.mutate, request: { action: 'enable-background-refresh', id, digest, command: 'daily' } }])
})

test('refresh mutations reject implicit targets, malformed authority, extras, stale state, and lost owners', async t => {
  const f = fixture(t)
  for (const action of ['enable-background-refresh', 'disable-background-refresh'] as const) {
    await assert.rejects(f.bridge.userRaycastMutate(action), /selection|command|action/i)
    await assert.rejects(f.bridge.userRaycastMutate(action, { id, digest } as any), /command|extension|action/i)
    await assert.rejects(f.bridge.userRaycastMutate(action, { id, digest, path: '/private/profile' } as any, 'daily'), /selection|installation/i)
    await assert.rejects(f.bridge.userRaycastMutate(action, { id, digest }, '../daily'), /command|extension|action/i)
    await assert.rejects((f.bridge.userRaycastMutate as (...args: unknown[]) => Promise<UserRaycastStatus>)(action, { id, digest }, 'daily', 'extra'), /action/i)
  }
  const rawAccessor = { action: 'enable-background-refresh', id, digest }
  Object.defineProperty(rawAccessor, 'command', { enumerable: true, get() { throw Error('command getter must not run') } })
  await assert.rejects(f.invoke(USER_RAYCAST_IPC.mutate, rawAccessor), /action/i)

  await assert.rejects(f.invoke(USER_RAYCAST_IPC.mutate, { action: 'enable-background-refresh', id: 'b'.repeat(64), digest, command: 'daily' }), /selection|installation/i)
  await assert.rejects(f.invoke(USER_RAYCAST_IPC.mutate, { action: 'enable-background-refresh', id, digest: 'c'.repeat(64), command: 'daily' }), /selection|installation/i)
  assert.deepEqual(f.mutations, [])
  f.loseOwner()
  await assert.rejects(f.invoke(USER_RAYCAST_IPC.mutate, { action: 'disable-background-refresh', id, digest, command: 'daily' }), /owner denied/i)
  assert.deepEqual(f.mutations, [])
})

test('public status returns only validated refresh settings and rejects malformed Host projection', async t => {
  const f = fixture(t)
  const projected = await f.bridge.userRaycastState()
  assert.deepEqual(projected.backgroundRefresh, [{ command: 'daily', title: 'Daily Summary', interval: 60_000, configured: false, enabled: false, requiresManualRun: true }])
  f.setState(status({ backgroundRefresh: [{ command: 'daily', title: 'Daily', interval: 60_000, configured: true, enabled: false, requiresManualRun: true }] }))
  assert.deepEqual((await f.bridge.userRaycastState()).backgroundRefresh, [{ command: 'daily', title: 'Daily', interval: 60_000, configured: true, enabled: false, requiresManualRun: true }])
  for (const malformed of [
    status({ backgroundRefresh: [{ command: 'daily', title: 'Daily', interval: 60_000, enabled: false, requiresManualRun: true }] }),
    status({ backgroundRefresh: [{ command: 'daily', title: 'Daily', interval: 60_000, configured: 1, enabled: false, requiresManualRun: true }] }),
    status({ backgroundRefresh: [{ command: 'daily', title: 'Daily', interval: 60_000, configured: false, enabled: true, requiresManualRun: false }] }),
    status({ backgroundRefresh: [{ command: 'daily', title: 'Daily', interval: 60_000, configured: false, enabled: false, requiresManualRun: true, lastRun: -1 }] }),
    status({ backgroundRefresh: [{ command: 'daily', title: 'Daily', interval: 60_000, configured: false, enabled: false, requiresManualRun: true, lastError: 'Saved private error?' }] }),
    status({ backgroundRefresh: [{ command: 'daily', title: 'Daily', interval: 60_000, enabled: true, requiresManualRun: true }] }),
    status({ backgroundRefresh: [{ command: 'daily', title: 'Daily', interval: 60_000, configured: false, enabled: false, requiresManualRun: true, launch: { arguments: { password: 'private' } } }] }),
    status({ backgroundRefreshError: 'Refresh error', backgroundRefresh: [] }),
    status({ backgroundRefreshError: 'e'.repeat(513) }),
  ]) {
    f.setState(malformed)
    await assert.rejects(f.bridge.userRaycastState(), /invalid extension state/i)
  }
  const malformedPreload = createLauncherPreloadBridge({ invoke: async () => status({ backgroundRefresh: [{ command: 'daily', title: 'Daily', interval: 1, configured: false, enabled: false, requiresManualRun: true }] }) })
  await assert.rejects(malformedPreload.userRaycastState(), /invalid extension state/i)
})

test('refresh callback failures are sanitized and legacy installation mutations remain compatible', async t => {
  const f = fixture(t)
  f.failMutation(Error('EACCES /private/profile/user-raycast/state/secret'))
  await assert.rejects(f.bridge.userRaycastMutate('enable-background-refresh', { id, digest }, 'daily'), error => {
    assert.match(String(error), /extension change could not be completed/i)
    assert.doesNotMatch(String(error), /\/private\/|secret/)
    return true
  })
  f.failMutation(Error('unused'))
  const legacyCalls: unknown[] = []
  const legacyBridge = createLauncherPreloadBridge({ invoke: async (channel, request) => { legacyCalls.push({ channel, request }); return status() } })
  await legacyBridge.userRaycastMutate('enable', { id, digest })
  await legacyBridge.userRaycastMutate('disable', { id, digest })
  await legacyBridge.userRaycastMutate('reset-confirmations', { id, digest }, 'daily')
  assert.deepEqual(legacyCalls, [
    { channel: USER_RAYCAST_IPC.mutate, request: { action: 'enable', id, digest } },
    { channel: USER_RAYCAST_IPC.mutate, request: { action: 'disable', id, digest } },
    { channel: USER_RAYCAST_IPC.mutate, request: { action: 'reset-confirmations', id, digest, command: 'daily' } },
  ])
})
