import assert from 'node:assert/strict'
import test from 'node:test'
import { LauncherActionStore } from '../src/launcher-actions.ts'
import { LAUNCHER_IPC_CHANNELS, LAUNCHER_SURFACE_IPC_CHANNELS } from '../src/launcher-contract.ts'
import { registerLauncherIpcHandlers, type LauncherSearchProvider } from '../src/launcher-ipc.ts'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'

const ownerA = { role: 'launcher' as const, webContentsId: 41 }
const ownerB = { role: 'launcher' as const, webContentsId: 42 }
const request = (searchTerm: string) => ({ searchTerm, fuzziness: 0, maxSearchResultItems: 10, searchEngineId: 'fuzzysort' })
const row = (name: string) => ({ id: `command:${name}`, name, description: 'Owned Command', sourceExtension: 'User Extensions',
  defaultAction: { handlerKey: 'user-raycast-command', argument: name, description: 'Open Command' } })
const emptyResult = (searchTerm = ''): Awaited<ReturnType<LauncherSearchProvider>> => {
  const item = row(searchTerm)
  return { before: [], after: [item], sections: [{ id: 'commands', items: [item] }], status: { indexedItemCount: 1, rescanStatus: 'idle' } }
}
type Handler = (...args: any[]) => any

function harness(options: { search?: (term: string, ownerId: number) => Promise<Awaited<ReturnType<LauncherSearchProvider>>>; remove?: (name: string) => void } = {}) {
  const handlers = new Map<string, Handler>(), published: number[] = [], effects: string[] = []
  let activeOwnerId = ownerA.webContentsId
  let nextActionId = 0
  const actionStore = new LauncherActionStore({ createId: () => `test-${++nextActionId}`, execute: async () => { effects.push('invoke') } })
  const registration = registerLauncherIpcHandlers({
    actions: {
      publish: input => { published.push(input.owner.webContentsId); return actionStore.publish(input) },
      invoke: request => actionStore.invoke(request),
      cancel: request => actionStore.cancel(request),
    },
    guard: { assert: (raw: unknown) => ({ role: 'launcher', webContentsId: (raw as { sender: { id: number } }).sender.id }) },
    ipcMain: {
      handle: (name, handler) => { handlers.set(name, handler as Handler) },
      removeHandler: name => { options.remove?.(name); handlers.delete(name) },
    },
    search: async term => await (options.search?.(term, activeOwnerId) ?? Promise.resolve(emptyResult(term))),
    onPublished: owner => { effects.push(`published:${owner.webContentsId}`) },
    commandInfo: () => { effects.push('commandInfo'); return {} as never },
    surface: {
      getLocalExtensionSettings: () => { effects.push('localSettings'); return {} },
      getSettings: () => { effects.push('settings'); return {} as never },
      recordSearch: async () => { effects.push('recordSearch'); return {} as never },
    },
  })
  const invoke = (id: number, channel: string, ...args: unknown[]) => {
    activeOwnerId = id
    return handlers.get(channel)!( { sender: { id } }, ...args)
  }
  return { handlers, published, effects, registration, invoke }
}

test('superseding one owner fences only its pending search and permits a fresh search', async () => {
  const gates = new Map<string, ReturnType<typeof Promise.withResolvers<ReturnType<typeof emptyResult>>>>()
  const f = harness({ search: async (term, ownerId) => {
    if (term === 'pending-a' || term === 'pending-b') {
      const gate = Promise.withResolvers<ReturnType<typeof emptyResult>>()
      gates.set(`${ownerId}:${term}`, gate)
      return await gate.promise
    }
    return emptyResult(term)
  } })
  try {
    const pendingA = f.invoke(ownerA.webContentsId, LAUNCHER_IPC_CHANNELS.search, request('pending-a'))
    const pendingB = f.invoke(ownerB.webContentsId, LAUNCHER_IPC_CHANNELS.search, request('pending-b'))
    await new Promise<void>(resolve => setImmediate(resolve))
    f.registration.supersedeSearch(ownerA)
    gates.get(`${ownerA.webContentsId}:pending-a`)!.resolve(emptyResult('pending-a'))
    await assert.rejects(pendingA, /superseded/u)
    assert.deepEqual(f.published, [])
    gates.get(`${ownerB.webContentsId}:pending-b`)!.resolve(emptyResult('pending-b'))
    const b = await pendingB
    assert.equal(b.after[0]?.name, 'pending-b')
    assert.deepEqual(f.published, [ownerB.webContentsId])
    const freshA = await f.invoke(ownerA.webContentsId, LAUNCHER_IPC_CHANNELS.search, request('fresh-a'))
    assert.equal(freshA.after[0]?.name, 'fresh-a')
    assert.deepEqual(f.published, [ownerB.webContentsId, ownerA.webContentsId])
  } finally { for (const gate of gates.values()) gate.resolve(emptyResult()); f.registration() }
})

test('supersede rejects invalid owners and remains a Host-only operation', () => {
  const f = harness()
  try {
    assert.throws(() => f.registration.supersedeSearch({ role: 'workbench', webContentsId: 41 } as never), /Invalid launcher search owner/u)
    assert.throws(() => f.registration.supersedeSearch({ role: 'launcher', webContentsId: 0 } as never), /Invalid launcher search owner/u)
    assert.throws(() => f.registration.supersedeSearch({ role: 'launcher', webContentsId: Number.MAX_SAFE_INTEGER + 1 } as never), /Invalid launcher search owner/u)
    assert.equal([...f.handlers.keys()].some(channel => /supersede/iu.test(channel)), false)
    assert.deepEqual([...f.handlers.keys()].sort(), [...Object.values(LAUNCHER_IPC_CHANNELS), ...Object.values(LAUNCHER_SURFACE_IPC_CHANNELS)].sort())
    const bridge = createLauncherPreloadBridge({ invoke: async () => ({}), on: () => {} })
    assert.equal(Object.hasOwn(bridge, 'supersedeSearch'), false)
  } finally { f.registration() }
})

test('disposal fences pending search and every captured callback before side effects', async () => {
  const gate = Promise.withResolvers<ReturnType<typeof emptyResult>>()
  const f = harness({ search: async () => await gate.promise })
  const captured = new Map(f.handlers)
  const pending = f.invoke(ownerA.webContentsId, LAUNCHER_IPC_CHANNELS.search, request('pending'))
  await new Promise<void>(resolve => setImmediate(resolve))
  f.registration()
  f.registration()
  assert.throws(() => captured.get(LAUNCHER_IPC_CHANNELS.commandInfo)!({ sender: { id: ownerA.webContentsId } }, { actionId: 'launcher-action:test', resultSetId: 'launcher-results:1' }), /failed|closed/u)
  await assert.rejects(captured.get(LAUNCHER_IPC_CHANNELS.invokeAction)!({ sender: { id: ownerA.webContentsId } }, { actionId: 'launcher-action:test' }), /failed|closed/u)
  await assert.rejects(captured.get(LAUNCHER_IPC_CHANNELS.cancelAction)!({ sender: { id: ownerA.webContentsId } }, { actionId: 'launcher-action:test', resultSetId: 'launcher-results:1' }), /failed|closed/u)
  for (const channel of Object.values(LAUNCHER_SURFACE_IPC_CHANNELS)) {
    const args = channel === LAUNCHER_SURFACE_IPC_CHANNELS.recordSearch ? ['a query'] : []
    const callback = captured.get(channel)!
    if (channel === LAUNCHER_SURFACE_IPC_CHANNELS.recordSearch) await assert.rejects(callback({ sender: { id: ownerA.webContentsId } }, ...args), /failed|closed/u)
    else assert.throws(() => callback({ sender: { id: ownerA.webContentsId } }, ...args), /failed|closed/u)
  }
  gate.resolve(emptyResult('pending'))
  await assert.rejects(pending, /failed|closed|superseded/u)
  assert.deepEqual(f.published, [])
  assert.deepEqual(f.effects, [])
  assert.equal(f.handlers.size, 0)
})

test('handler removal errors propagate but captured callbacks stay closed and disposal is idempotent', async () => {
  let removalCalls = 0
  const f = harness({ remove: () => { removalCalls++; if (removalCalls === 1) throw Error('remove handler failed') } })
  const registeredChannels = f.handlers.size
  const captured = f.handlers.get(LAUNCHER_IPC_CHANNELS.commandInfo)!
  assert.throws(() => f.registration(), /remove handler failed/u)
  assert.throws(() => captured({ sender: { id: ownerA.webContentsId } }, { actionId: 'launcher-action:test', resultSetId: 'launcher-results:1' }), /failed|closed/u)
  assert.doesNotThrow(() => f.registration())
  assert.equal(f.effects.length, 0)
  assert.equal(removalCalls, registeredChannels, 'Every owned handler is attempted despite an earlier removal error')
})
