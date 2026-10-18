import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { USER_RAYCAST_IPC, type UserRaycastSelection, type UserRaycastStatus } from '../src/user-raycast-contract.ts'

const first = { id: 'legacy', digest: 'a'.repeat(64), installed: true, enabled: true, hasPrevious: false, extension: { extensionId: 'first-extension', command: 'run', title: 'First Extension', digest: 'a'.repeat(64) } }
const second = { ...first, id: 'b'.repeat(64), digest: 'c'.repeat(64), enabled: false, extension: { ...first.extension, extensionId: 'second-extension', title: 'Second Extension', digest: 'c'.repeat(64) } }
function fixture(t: TestContext) {
  const owner = { webContentsId: 42 }, event = { owner }, handlers = new Map<string, (...args: any[]) => unknown>()
  let current = true, state: UserRaycastStatus = { digest: first.digest, installed: true, enabled: true, hasPrevious: false, selectedId: first.id, installations: [first, second] }
  const mutations: unknown[] = [], selections: UserRaycastSelection[] = [], opens: unknown[] = []
  let stateFailure: Error | undefined, selectFailure: Error | undefined, mutationFailure: Error | undefined
  const dispose = registerUserRaycastIpcHandlers({
    guard: { assert(raw: unknown) { if (!current || raw !== event) throw new Error('Launcher owner denied'); return { role: 'launcher', ...owner } } } as any,
    ipcMain: { handle(name: string, callback: (...args: any[]) => unknown) { handlers.set(name, callback) }, removeHandler(name: string) { handlers.delete(name) } } as any,
    getState: () => { if (stateFailure) throw stateFailure; return state },
    choose: async () => undefined,
    sourcePrepare: async () => { throw new Error('Unused') }, sourceBuild: async () => state, approve: async () => state,
    select: async (actual: typeof owner, request: UserRaycastSelection) => { if (selectFailure) throw selectFailure; assert.deepEqual(actual, { role: 'launcher', ...owner }); selections.push(request); state = { ...state, selectedId: second.id, digest: second.digest, enabled: second.enabled }; return state },
    mutate: (action, selection) => { if (mutationFailure) throw mutationFailure; mutations.push({ action, selection }); return state },
    open: async (_actual, request) => { opens.push(request) }, send: () => {}, close: async () => {},
  })
  t.after(dispose)
  const invoke = async (channel: string, ...args: unknown[]) => {
    const handler = handlers.get(channel); assert.ok(handler, `Missing guarded installation-selection handler: ${channel}`)
    return handler(event, ...args)
  }
  return { invoke, event, handlers, selections, mutations, opens, state: () => state, loseOwner: () => { current = false }, failState: (error: Error) => { stateFailure = error }, failSelect: (error: Error) => { selectFailure = error }, failMutation: (error: Error) => { mutationFailure = error } }
}

test('the owning launcher selects only an exact installation/digest from its inert roster', async t => {
  const f = fixture(t), request = { id: second.id, digest: second.digest }
  const selected = await f.invoke('user-raycast:select', request) as UserRaycastStatus
  assert.equal(selected.selectedId, second.id); assert.equal(selected.enabled, false)
  assert.deepEqual(f.selections, [request]); assert.equal(Object.isFrozen(f.selections[0]), true)
})

test('selection rejects stale, missing, extra or path-bearing targets before the Host callback', async t => {
  const f = fixture(t)
  for (const args of [[], [{ id: second.id, digest: first.digest }], [{ id: 'd'.repeat(64), digest: second.digest }], [{ id: '../install', digest: second.digest }], [{ id: second.id, digest: second.digest, path: '/private/user' }], [{ id: second.id, digest: second.digest }, true]]) {
    await assert.rejects(f.invoke('user-raycast:select', ...args), /selection|installation/i)
  }
  assert.deepEqual(f.selections, [])
  f.loseOwner()
  await assert.rejects(f.invoke('user-raycast:select', { id: second.id, digest: second.digest }), /owner denied/)
})

test('a stale unscoped management action cannot disable a newly selected installation', async t => {
  const f = fixture(t)
  await assert.rejects(f.invoke(USER_RAYCAST_IPC.mutate, 'disable'), /selection|installation/i)
  await f.invoke(USER_RAYCAST_IPC.mutate, { action: 'disable', id: first.id, digest: first.digest })
  assert.deepEqual(f.mutations, [{ action: 'disable', selection: { id: first.id, digest: first.digest } }])
  await f.invoke('user-raycast:select', { id: second.id, digest: second.digest })
  await assert.rejects(f.invoke(USER_RAYCAST_IPC.mutate, { action: 'disable', id: first.id, digest: first.digest }), /selection|installation/i)
  assert.equal(f.mutations.length, 1)
})

test('a catalog launch requires its exact selected installation as well as reviewed argument bytes', async t => {
  const f = fixture(t)
  await assert.rejects(f.invoke(USER_RAYCAST_IPC.open, { digest: first.digest, arguments: {} }), /selection|installation/i)
  await f.invoke(USER_RAYCAST_IPC.open, { installationId: first.id, digest: first.digest, arguments: {} })
  assert.deepEqual(f.opens, [{ installationId: first.id, digest: first.digest, arguments: {} }])
  await assert.rejects(f.invoke(USER_RAYCAST_IPC.open, { installationId: second.id, digest: first.digest, arguments: {} }), /selection|installation/i)
})

test('catalog read, selection and mutation errors do not disclose private installation paths to the renderer', async t => {
  const f = fixture(t), privateFailure = new Error('EACCES: /private/profile/user-raycast-catalog/member/state/Private Data')
  const safe = (error: unknown) => error instanceof Error && !error.message.includes('/private/') && /extension|installation/i.test(error.message)
  f.failSelect(privateFailure)
  await assert.rejects(f.invoke('user-raycast:select', { id: second.id, digest: second.digest }), safe)
  f.failMutation(privateFailure)
  await assert.rejects(f.invoke(USER_RAYCAST_IPC.mutate, { action: 'disable', id: first.id, digest: first.digest }), safe)
  f.failState(privateFailure)
  await assert.rejects(f.invoke(USER_RAYCAST_IPC.state), safe)
  await assert.rejects(f.invoke('user-raycast:select', { id: second.id, digest: second.digest }), safe)
})

test('preload carries only bounded snapshotted selection and mutation requests', async () => {
  const calls: unknown[] = [], selected: UserRaycastStatus = { digest: second.digest, installed: true, enabled: false, hasPrevious: false, selectedId: second.id, installations: [first, second] }
  const bridge = createLauncherPreloadBridge({ invoke: async (channel, request) => { calls.push({ channel, request }); return selected } })
  assert.equal(typeof (bridge as any).userRaycastSelect, 'function', 'Preload does not expose inert installation selection')
  await (bridge as any).userRaycastSelect({ id: second.id, digest: second.digest })
  await bridge.userRaycastMutate('enable', { id: second.id, digest: second.digest })
  assert.deepEqual(calls, [{ channel: 'user-raycast:select', request: { id: second.id, digest: second.digest } }, { channel: USER_RAYCAST_IPC.mutate, request: { action: 'enable', id: second.id, digest: second.digest } }])
  assert.equal(Object.isFrozen((calls[0] as any).request), true)
  for (const request of [{ id: '/private/root', digest: second.digest }, { id: second.id, digest: second.digest, extra: true }]) await assert.rejects((bridge as any).userRaycastSelect(request), /selection|installation/i)
  assert.equal(calls.length, 2)
})
