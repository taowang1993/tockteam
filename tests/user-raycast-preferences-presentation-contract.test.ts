import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as contract from '../src/user-raycast-preference-contract.ts'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'

test('preference presentation exposes dedicated owned view and acknowledgement channels', () => {
  assert.deepEqual({ view: contract.USER_RAYCAST_PREFERENCE_IPC.view, applied: contract.USER_RAYCAST_PREFERENCE_IPC.applied, dismiss: contract.USER_RAYCAST_PREFERENCE_IPC.dismiss }, {
    view: 'user-raycast:preferences-view', applied: 'user-raycast:preferences-applied', dismiss: 'user-raycast:preferences-dismiss',
  })
  const bridge = createLauncherPreloadBridge({ invoke: async () => ({ ok: true }) }) as Record<string, unknown>
  assert.equal(typeof bridge.onUserRaycastPreferencesView, 'function')
  assert.equal(typeof bridge.userRaycastPreferencesPresented, 'function')
  assert.equal(typeof bridge.userRaycastPreferencesDismiss, 'function')
  assert.equal(typeof registerUserRaycastIpcHandlers, 'function')
})

test('a preferences request arriving before launcher setup is replayed once its listener is mounted', async () => {
  let receive!: (_event: unknown, value: unknown) => void
  const bridge = createLauncherPreloadBridge({ invoke: async () => ({ ok: true }), on: (channel, listener) => { if (channel === contract.USER_RAYCAST_PREFERENCE_IPC.view) receive = listener } })
  const opening = { type: 'open', editorId: 'a'.repeat(32), title: 'Caller', id: 'legacy', digest: 'b'.repeat(64), command: 'run' }
  receive({}, opening)
  const seen: unknown[] = [], unsubscribe = bridge.onUserRaycastPreferencesView(message => { seen.push(message) })
  try {
    assert.deepEqual(seen, [], 'Replay waits until the new dialog has been attached')
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.deepEqual(seen, [opening])
  } finally { unsubscribe() }
  const crossed: unknown[] = [], off = bridge.onUserRaycastPreferencesView(message => { crossed.push(message) })
  const closed = { type: 'close', editorId: opening.editorId }
  receive({}, closed)
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.deepEqual(crossed, [closed], 'A newer close cancels the queued open replay')
  off()
  const retired: unknown[] = [], removed = bridge.onUserRaycastPreferencesView(message => { retired.push(message) })
  removed(); await new Promise<void>(resolve => setImmediate(resolve))
  assert.deepEqual(retired, [], 'A removed listener receives no delayed replay')
})

const digest = 'a'.repeat(64), editorId = 'b'.repeat(32)
const openView = Object.freeze({ type: 'open', editorId, title: 'Extension Preferences', id: digest, digest, command: 'run' })

test('presentation and dismissal snapshots copy only bounded editor payloads', () => {
  const open = contract.snapshotUserRaycastPreferenceViewEvent(openView)
  assert.deepEqual(open, openView)
  assert.equal(Object.isFrozen(open), true)
  const close = contract.snapshotUserRaycastPreferenceViewEvent({ type: 'close', editorId })
  assert.deepEqual(close, { type: 'close', editorId })
  assert.equal(Object.isFrozen(close), true)
  assert.deepEqual(contract.snapshotUserRaycastPreferenceDismiss({ editorId }), { editorId })
  assert.deepEqual(contract.snapshotUserRaycastPreferencePresented({ editorId, applied: true }), { editorId, applied: true })
  const malformed = [
    { ...openView, editorId: editorId.toUpperCase() }, { ...openView, editorId: 'c'.repeat(31) }, { ...openView, title: '' },
    { ...openView, title: 'bad\u007ftitle' }, { ...openView, title: `é${'x'.repeat(8191)}` }, { ...openView, type: 'close' },
    { ...openView, nativePath: '/Applications/Target.app' }, { ...openView, selectedId: digest },
    { type: 'close', editorId, id: digest }, { type: 'close', editorId, command: 'run' },
    Object.assign(Object.create({ inherited: true }), openView), { ...openView, [Symbol('foreign')]: true },
  ]
  let getterCalls = 0
  const accessor = { ...openView }
  Object.defineProperty(accessor, 'title', { enumerable: true, get() { getterCalls++; return 'Preferences' } })
  malformed.push(accessor as typeof openView)
  for (const value of malformed) assert.throws(() => contract.snapshotUserRaycastPreferenceViewEvent(value), /Invalid extension preference/)
  for (const value of [
    { editorId, applied: true, id: digest }, { editorId, applied: 'true' }, { editorId: editorId.toUpperCase(), applied: false },
    { editorId, applied: false, [Symbol('foreign')]: true },
  ]) assert.throws(() => contract.snapshotUserRaycastPreferencePresented(value), /Invalid extension preference/)
  for (const value of [{ editorId, command: 'run' }, { editorId, id: digest }, { editorId: 'x'.repeat(32) }]) {
    assert.throws(() => contract.snapshotUserRaycastPreferenceDismiss(value), /Invalid extension preference/)
  }
  const dismissAccessor = { editorId }
  Object.defineProperty(dismissAccessor, 'editorId', { enumerable: true, get() { getterCalls++; return editorId } })
  assert.throws(() => contract.snapshotUserRaycastPreferenceDismiss(dismissAccessor), /Invalid extension preference/)
  assert.equal(getterCalls, 0, 'Untrusted property getters are never called')
})

test('preload subscribes safely and sends only editor acknowledgement tokens', async () => {
  const listeners = new Map<string, (...args: any[]) => void>(), calls: Array<{ channel: string; body: unknown }> = []
  let reply: unknown = { ok: true }
  const bridge = createLauncherPreloadBridge({
    invoke: async (channel, body) => { calls.push({ channel, body }); return reply },
    on: (channel, listener) => { listeners.set(channel, listener) }, removeListener: () => {},
  })
  const received: unknown[] = []
  const unsubscribeThrowing = bridge.onUserRaycastPreferencesView(() => { throw Error('inert listener failure') })
  const unsubscribe = bridge.onUserRaycastPreferencesView(message => received.push(message))
  const receive = listeners.get(contract.USER_RAYCAST_PREFERENCE_IPC.view)!
  receive({}, openView)
  receive({}, { type: 'close', editorId })
  let getterCalls = 0
  const accessor = { ...openView }
  Object.defineProperty(accessor, 'title', { enumerable: true, get() { getterCalls++; return 'Preferences' } })
  for (const value of [accessor, { ...openView, id: 'foreign', selectedId: 'foreign' }, { ...openView, [Symbol('foreign')]: true }, Object.assign(Object.create({ inherited: true }), openView)]) receive({}, value)
  assert.equal(getterCalls, 0)
  assert.equal(received.length, 2)
  assert.deepEqual(received[0], openView)
  assert.equal(Object.isFrozen(received[0]), true)
  unsubscribe(); unsubscribeThrowing()
  receive({}, openView)
  assert.equal(received.length, 2)

  await bridge.userRaycastPreferencesPresented({ editorId, applied: true })
  await bridge.userRaycastPreferencesDismiss({ editorId })
  assert.deepEqual(calls, [
    { channel: contract.USER_RAYCAST_PREFERENCE_IPC.applied, body: { editorId, applied: true } },
    { channel: contract.USER_RAYCAST_PREFERENCE_IPC.dismiss, body: { editorId } },
  ])
  assert.equal(Object.isFrozen(calls[0]!.body), true)
  assert.equal(Object.isFrozen(calls[1]!.body), true)
  await assert.rejects((bridge.userRaycastPreferencesPresented as (...args: unknown[]) => Promise<void>)({ editorId, applied: true }, 'extra'), /does not accept/)
  await assert.rejects(bridge.userRaycastPreferencesDismiss({ editorId, id: digest } as any), /Invalid extension preference/)
  const listen = bridge.onUserRaycastPreferencesView as (...args: unknown[]) => unknown
  assert.throws(() => listen(() => {}, 'extra'), /does not accept/)
  assert.throws(() => listen(null), /Invalid extension preference listener/)
  reply = { ok: true, extra: true }
  await assert.rejects(bridge.userRaycastPreferencesDismiss({ editorId }), /Invalid extension acknowledgement/)
  reply = Object.defineProperty({}, 'ok', { value: true })
  await assert.rejects(bridge.userRaycastPreferencesDismiss({ editorId }), /Invalid extension acknowledgement/)
  reply = Object.defineProperty({}, 'ok', { enumerable: true, get() { getterCalls++; return true } })
  await assert.rejects(bridge.userRaycastPreferencesPresented({ editorId, applied: false }), /Invalid extension acknowledgement/)
  assert.equal(getterCalls, 0)
})

function ipcFixture(options: Record<string, unknown> = {}) {
  const sender = { id: 77 }, event = { sender }, handlers = new Map<string, (...args: any[]) => unknown>()
  let ownerId = sender.id
  const dispose = registerUserRaycastIpcHandlers({
    guard: { assert(raw: unknown) { if ((raw as typeof event).sender !== sender) throw Error('Launcher owner denied'); return { role: 'launcher', webContentsId: ownerId } } } as any,
    ipcMain: { handle(name: string, handler: (...args: any[]) => unknown) { handlers.set(name, handler) }, removeHandler(name: string) { handlers.delete(name) } } as any,
    getState: () => ({ digest: '', enabled: false, hasPrevious: false, installed: false }) as any,
    choose: async () => undefined, sourcePrepare: async () => { throw Error('unused') }, sourceBuild: async () => ({ digest: '', enabled: false, hasPrevious: false, installed: false }) as any,
    approve: async () => ({ digest: '', enabled: false, hasPrevious: false, installed: false }) as any, mutate: () => ({ digest: '', enabled: false, hasPrevious: false, installed: false }) as any,
    open: async () => {}, send: () => {}, close: async () => {}, preferencesTarget: () => true,
    ...options,
  } as any)
  const invokeEvent = async (rawEvent: unknown, channel: string, ...args: unknown[]): Promise<unknown> => await handlers.get(channel)!(rawEvent, ...args)
  const invoke = async (channel: string, ...args: unknown[]): Promise<unknown> => await invokeEvent(event, channel, ...args)
  return { sender, event, handlers, invoke, invokeEvent, dispose, setOwner: (value: number) => { ownerId = value } }
}

test('owned presentation IPC admits only the owner token and returns fixed acknowledgements', async () => {
  const calls: unknown[] = []; let fail = false, getters = 0
  const f = ipcFixture({
    preferencesPresented: (owner: { webContentsId: number }, body: unknown) => { calls.push({ owner: owner.webContentsId, body }); if (fail) throw Error('private callback details') },
    preferencesDismiss: async (owner: { webContentsId: number }, body: unknown) => { calls.push({ owner: owner.webContentsId, body }); if (fail) throw Error('private callback details') },
  })
  try {
    assert.deepEqual(await f.invoke(contract.USER_RAYCAST_PREFERENCE_IPC.applied, { editorId, applied: true }), { ok: true })
    assert.deepEqual(await f.invoke(contract.USER_RAYCAST_PREFERENCE_IPC.dismiss, { editorId }), { ok: true })
    assert.deepEqual(calls, [{ owner: 77, body: { editorId, applied: true } }, { owner: 77, body: { editorId } }])
    assert.equal(Object.isFrozen((calls[0] as any).body), true)
    const accessor = { editorId, applied: true }
    Object.defineProperty(accessor, 'editorId', { enumerable: true, get() { getters++; return editorId } })
    for (const [channel, body] of [
      [contract.USER_RAYCAST_PREFERENCE_IPC.applied, { editorId, applied: true, id: digest }],
      [contract.USER_RAYCAST_PREFERENCE_IPC.dismiss, { editorId, command: 'run' }],
      [contract.USER_RAYCAST_PREFERENCE_IPC.applied, accessor],
      [contract.USER_RAYCAST_PREFERENCE_IPC.dismiss, { editorId, [Symbol('foreign')]: true }],
      [contract.USER_RAYCAST_PREFERENCE_IPC.applied, Object.assign(Object.create({ inherited: true }), { editorId, applied: true })],
    ] as const) await assert.rejects(f.invoke(channel, body), /Invalid extension preference/)
    await assert.rejects(f.invoke(contract.USER_RAYCAST_PREFERENCE_IPC.dismiss, { editorId }, 'extra'), /Invalid extension preference presentation/)
    await assert.rejects(f.invoke(contract.USER_RAYCAST_PREFERENCE_IPC.applied, { editorId }), /Invalid extension preference/)
    assert.equal(getters, 0, 'Accessor payloads are rejected without invoking getters')
    assert.equal(calls.length, 2, 'Malformed child payloads never reach presentation callbacks')
    await assert.rejects(f.invokeEvent({ sender: { id: 999 } }, contract.USER_RAYCAST_PREFERENCE_IPC.dismiss, { editorId }), /owner denied/)
    fail = true
    await assert.rejects(f.invoke(contract.USER_RAYCAST_PREFERENCE_IPC.applied, { editorId, applied: false }), (error: unknown) => {
      assert.match(String(error), /presentation could not be confirmed/)
      assert.equal(String(error).includes('private callback'), false)
      return true
    })
  } finally { f.dispose() }
  assert.equal(f.handlers.size, 0)
})

test('dismissal rechecks the launcher owner after its asynchronous callback settles', async () => {
  let finish!: () => void, calls = 0
  const f = ipcFixture({ preferencesDismiss: () => { calls++; return new Promise<void>(resolve => { finish = resolve }) } })
  try {
    const pending = f.invoke(contract.USER_RAYCAST_PREFERENCE_IPC.dismiss, { editorId })
    await Promise.resolve()
    f.setOwner(f.sender.id + 1)
    finish()
    await assert.rejects(pending, /owner changed/)
    assert.equal(calls, 1)
  } finally { f.dispose() }
})

test('presentation IPC rejects explicitly when its owner callback is unavailable', async () => {
  const f = ipcFixture()
  try {
    await assert.rejects(f.invoke(contract.USER_RAYCAST_PREFERENCE_IPC.applied, { editorId, applied: true }), /presentation could not be confirmed/)
    await assert.rejects(f.invoke(contract.USER_RAYCAST_PREFERENCE_IPC.dismiss, { editorId }), /presentation could not be confirmed/)
  } finally { f.dispose() }
})
