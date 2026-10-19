import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as contract from '../src/user-raycast-preference-contract.ts'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'

const request = Object.freeze({ id: 'legacy', digest: '', command: 'run', revision: 'a'.repeat(64), name: 'target' })

test('the preference picker exposes a dedicated typed request and picked result contract', () => {
  assert.equal(typeof contract.snapshotUserRaycastPreferencePick, 'function', 'pick request snapshots are available')
  assert.equal(typeof contract.snapshotUserRaycastPreferencePicked, 'function', 'picked result snapshots are available')
  assert.equal(contract.USER_RAYCAST_PREFERENCE_IPC.pick, 'user-raycast:preferences-pick')

  const bridge = createLauncherPreloadBridge({ invoke: async () => null })
  assert.equal(typeof (bridge as Record<string, unknown>).userRaycastPreferencesPick, 'function', 'preload exposes the bounded picker call')
})

test('pick snapshots copy exact request identity and validate name and revision bounds', () => {
  const snapshot = contract.snapshotUserRaycastPreferencePick(request)
  assert.deepEqual(snapshot, request)
  assert.equal(Object.isFrozen(snapshot), true)
  for (const invalid of [
    { ...request, revision: 'bad' }, { ...request, revision: undefined }, { ...request, name: '' },
    { ...request, name: `é${'x'.repeat(127)}` }, { ...request, name: 'bad\u007fname' },
    { ...request, extra: true }, { id: request.id, digest: request.digest, command: request.command, revision: request.revision },
  ]) assert.throws(() => contract.snapshotUserRaycastPreferencePick(invalid), /Invalid extension preference/)
  let getterCalls = 0
  const accessor = { ...request }
  Object.defineProperty(accessor, 'name', { enumerable: true, get() { getterCalls++; return 'target' } })
  assert.throws(() => contract.snapshotUserRaycastPreferencePick(accessor), /Invalid extension preference/)
  assert.equal(getterCalls, 0)
})

test('picked snapshots accept cancellation or a canonical absolute path and reject unsafe shapes', () => {
  const cancel = contract.snapshotUserRaycastPreferencePicked({ ...request, path: null })
  assert.equal(cancel.path, null); assert.equal(Object.isFrozen(cancel), true)
  const picked = contract.snapshotUserRaycastPreferencePicked({ ...request, path: '/Applications/Other' })
  assert.equal(picked.path, '/Applications/Other', 'generic picked paths do not impose app suffix policy')
  assert.equal(Object.isFrozen(picked), true)
  for (const path of ['relative/Other.app', '/Applications/../Other.app', '/Applications/Other.app/', '/Applications/Bad\nName.app', `/Applications/${'x'.repeat(4100)}.app`]) {
    assert.throws(() => contract.snapshotUserRaycastPreferencePicked({ ...request, path }), /Invalid extension preference/)
  }
  assert.throws(() => contract.snapshotUserRaycastPreferencePicked({ ...request, path: null, extra: true }), /Invalid extension preference/)
  let getterCalls = 0
  const accessor = { ...request, path: null }
  Object.defineProperty(accessor, 'path', { enumerable: true, get() { getterCalls++; return null } })
  assert.throws(() => contract.snapshotUserRaycastPreferencePicked(accessor), /Invalid extension preference/)
  assert.equal(getterCalls, 0)
})

test('preload snapshots picker input, binds one request and rejects retargeted results', async () => {
  const calls: Array<{ channel: string; value: unknown }> = []
  let response: unknown = { ...request, path: '/Applications/Fixture.app' }
  const bridge = createLauncherPreloadBridge({ invoke: async (channel, value) => { calls.push({ channel, value }); return response } })
  const pick = bridge.userRaycastPreferencesPick as (...args: unknown[]) => Promise<unknown>
  const result = await pick(request)
  assert.deepEqual(result, { ...request, path: '/Applications/Fixture.app' })
  assert.equal(calls.length, 1)
  assert.equal(calls[0]!.channel, contract.USER_RAYCAST_PREFERENCE_IPC.pick)
  assert.deepEqual(calls[0]!.value, request)
  assert.equal(Object.isFrozen(calls[0]!.value), true)
  await assert.rejects(pick({ ...request, name: 'other' }), /identity changed/)
  response = { ...request, path: '/Applications/Fixture.app', command: 'other' }
  await assert.rejects(pick(request), /identity changed/)
  const beforeInvalid = calls.length
  await assert.rejects(pick(request, 'extra'), /does not accept these arguments/)
  await assert.rejects(pick({ ...request, extra: true }), /Invalid extension preference/)
  assert.equal(calls.length, beforeInvalid, 'invalid input is rejected before crossing IPC')
})

test('owned IPC checks selected identity and owner again after the native chooser settles', async () => {
  const sender = { id: 91 }, event = { sender }
  const handlers = new Map<string, (...args: any[]) => unknown>()
  const digest = 'a'.repeat(64), extension = { command: 'run', digest, extensionId: 'local-example', title: 'Fixture' }
  const selectedRequest = { ...request, id: digest, digest }, requestPicked = { ...selectedRequest, path: '/Applications/Fixture.app' }
  let ownerId = sender.id, currentState: any = { digest, enabled: false, hasPrevious: false, installed: true, selectedId: digest,
    installations: [{ id: digest, digest, installed: true, enabled: false, hasPrevious: false, extension }] }
  const pickerStarted = Promise.withResolvers<void>()
  let release: (value: unknown) => void = () => {}, chooserCalls = 0, hold = true, providerError = false, picked: unknown = requestPicked
  const dispose = registerUserRaycastIpcHandlers({
    guard: { assert(raw: unknown) { if ((raw as typeof event).sender !== sender) throw Error('Launcher owner denied'); return { role: 'launcher', webContentsId: ownerId } } } as any,
    ipcMain: { handle(name: string, handler: (...args: any[]) => unknown) { handlers.set(name, handler) }, removeHandler(name: string) { handlers.delete(name) } } as any,
    getState: () => currentState, choose: async () => undefined, sourcePrepare: async () => { throw Error('unused') }, sourceBuild: async () => currentState,
    approve: async () => currentState, mutate: () => currentState, open: async () => {}, send: () => {}, close: async () => {},
    preferencesPick: async (owner, received) => {
      chooserCalls++; assert.equal(owner.webContentsId, sender.id); assert.deepEqual(received, selectedRequest)
      if (providerError) throw Error('Private chooser diagnostics')
      if (hold) { pickerStarted.resolve(); return new Promise(resolve => { release = resolve }) as Promise<any> }
      return picked as any
    },
  })
  try {
    const handler = async (...args: unknown[]) => await handlers.get(contract.USER_RAYCAST_PREFERENCE_IPC.pick)!(...args)
    const pending = handler(event, selectedRequest)
    void pending.catch(() => {})
    await pickerStarted.promise
    ownerId = sender.id + 1
    release(requestPicked)
    await assert.rejects(pending, /owner changed/)
    assert.equal(chooserCalls, 1)
    ownerId = sender.id
    await assert.rejects(handler(event, selectedRequest, 'extra'), /Invalid preference chooser request/)
    assert.equal(chooserCalls, 1)
    hold = false
    const alternate: Record<string, string> = { id: 'b'.repeat(64), digest: 'b'.repeat(64), command: 'other', revision: 'b'.repeat(64), name: 'other' }
    for (const field of ['id', 'digest', 'command', 'revision', 'name'] as const) {
      picked = { ...requestPicked, [field]: alternate[field] }
      await assert.rejects(handler(event, selectedRequest), /Preference chooser identity changed/)
    }
    providerError = true
    await assert.rejects(handler(event, selectedRequest), /could not be chosen/)
  } finally { release(requestPicked); dispose() }
  assert.equal(handlers.size, 0)
})
