import assert from 'node:assert/strict'
import { test } from 'node:test'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'

const id = 'a'.repeat(32)
const channels = { list: 'user-raycast:build-storage-list', measure: 'user-raycast:build-storage-measure', remove: 'user-raycast:build-storage-remove' }
const page = () => ({ state: 'available', entries: [{ id, state: 'known', title: 'Private Fixture', command: 'run', createdAt: 1, activity: 'released' }], unknownEntries: 0, truncated: false })
const measurements = () => [{ id, state: 'measured', bytes: 12, files: 1, directories: 1 }]

function fixture() {
  const handlers = new Map<string, (...args: any[]) => unknown>(), sender = { id: 73 }, event = { sender }
  let active = true, stateReads = 0, disposals = 0
  const calls: Array<{ mode: string; owner: unknown; request: unknown; current: () => boolean }> = []
  const replies: Record<string, (request: unknown) => Promise<unknown>> = {
    list: async () => page(), measure: async () => measurements(), remove: async () => ({ id, state: 'removed' }),
  }
  const callback = (mode: string) => async (owner: unknown, request: unknown, current: () => boolean) => {
    calls.push({ mode, owner, request, current }); return await replies[mode]!(request)
  }
  const dispose = registerUserRaycastIpcHandlers({
    guard: { assert(raw: unknown) { if (!active || (raw as typeof event).sender !== sender) throw Error('Owner denied'); return { role: 'launcher', webContentsId: sender.id } } },
    ipcMain: { handle: (name: string, handler: (...args: any[]) => unknown) => handlers.set(name, handler), removeHandler: (name: string) => handlers.delete(name) },
    getState: () => { stateReads++; throw Error('Extensions are disabled; storage must remain independent') },
    choose: async () => undefined, sourcePrepare: async () => { throw Error('Unexpected build') }, sourceBuild: async () => { throw Error('Unexpected build') },
    approve: async () => { throw Error('Unexpected approval') }, mutate: () => { throw Error('Unexpected mutation') }, open: async () => {}, send: () => {}, close: async () => {},
    buildStorageList: callback('list'), buildStorageMeasure: callback('measure'), buildStorageRemove: callback('remove'),
    buildStorageDisposed: () => { disposals++ },
  } as any)
  return { handlers, event, replies, calls, dispose, retire: () => { active = false }, reads: () => stateReads, disposals: () => disposals,
    call: (mode: keyof typeof channels, ...args: unknown[]) => handlers.get(channels[mode])!(event, ...args) }
}

test('owned storage requests remain available without reading enabled extension state', async () => {
  const f = fixture()
  try {
    for (const channel of Object.values(channels)) assert.equal(f.handlers.has(channel), true, `Missing owned storage handler: ${channel}`)
    const request = { ids: [id] }, pending = f.call('measure', request)
    request.ids[0] = 'b'.repeat(32)
    assert.deepEqual(await pending, measurements())
    assert.deepEqual(await f.call('list', {}), page())
    assert.deepEqual(await f.call('remove', { id }), { id, state: 'removed' })
    assert.equal(f.reads(), 0)
    assert.deepEqual(f.calls.map(row => row.mode), ['measure', 'list', 'remove'])
    assert.deepEqual(f.calls[0]?.request, { ids: [id] })
    assert.ok(Object.isFrozen(f.calls[0]?.request))
    for (const row of f.calls) { assert.deepEqual(row.owner, { role: 'launcher', webContentsId: 73 }); assert.equal(row.current(), true) }
  } finally { f.dispose() }
  for (const channel of Object.values(channels)) assert.equal(f.handlers.has(channel), false)
  f.dispose(); assert.equal(f.disposals(), 1)
})

test('storage IPC denies malformed or unauthorized requests before any Host operation', async () => {
  const f = fixture()
  let getters = 0
  const accessor = Object.defineProperty({}, 'id', { enumerable: true, get: () => { getters++; return id } })
  try {
    for (const [mode, request] of [['list', {}], ['measure', { ids: [id] }], ['remove', { id }]] as const) {
      await assert.rejects(async () => f.handlers.get(channels[mode])!({ sender: { id: 73 } }, request), /Owner/u)
      await assert.rejects(async () => f.call(mode, request, true), /Invalid/u)
      await assert.rejects(async () => f.call(mode), /Invalid/u)
      await assert.rejects(async () => f.call(mode, { ...request, path: '/private/forbidden' }), /Invalid/u)
    }
    await assert.rejects(async () => f.call('remove', accessor), /Invalid/u)
    assert.equal(getters, 0)
    assert.equal(f.calls.length, 0)
    assert.equal(f.reads(), 0)
  } finally { f.dispose() }
})

test('storage IPC rejects uncorrelated replies and keeps Host paths and PIDs out of errors', async () => {
  const f = fixture()
  try {
    f.replies.list = async () => ({ ...page(), registryRoot: '/private/registry' })
    f.replies.measure = async () => [{ id: 'b'.repeat(32), state: 'unavailable' }]
    f.replies.remove = async () => ({ id: 'b'.repeat(32), state: 'removed' })
    for (const [mode, request] of [['list', {}], ['measure', { ids: [id] }], ['remove', { id }]] as const) {
      await assert.rejects(async () => f.call(mode, request), /confirmation/u)
      f.replies[mode] = async () => { throw Error('/private/registry pid=987654') }
      await assert.rejects(async () => f.call(mode, request), error => {
        assert.match(String(error), /Build storage/u)
        assert.doesNotMatch(String(error), /private|registry|987654/u)
        return true
      })
    }
    assert.equal(f.reads(), 0)
  } finally { f.dispose() }
})

for (const retire of ['owner', 'dispose'] as const) test(`storage IPC suppresses held replies after ${retire} retirement`, async () => {
  for (const [mode, request, reply] of [['list', {}, page()], ['measure', { ids: [id] }, measurements()], ['remove', { id }, { id, state: 'removed' }]] as const) {
    const f = fixture(), gate = Promise.withResolvers<unknown>()
    f.replies[mode] = () => gate.promise
    const pending = Promise.resolve(f.call(mode, request))
    try {
      assert.equal(f.calls[0]?.current(), true)
      if (retire === 'owner') f.retire(); else f.dispose()
      assert.equal(f.calls[0]?.current(), false)
      gate.resolve(reply)
      await assert.rejects(pending, /owner|unavailable/i)
    } finally { gate.resolve(reply); await pending.catch(() => {}); f.dispose() }
  }
})
