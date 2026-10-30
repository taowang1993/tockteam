import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { isUserRaycastStatus, type UserRaycastStatus } from '../src/user-raycast-contract.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { USER_RAYCAST_SAVED_TEXT_ACTION_REMOVE_IPC, type UserRaycastSavedTextActionRemoval } from '../src/user-raycast-saved-text-actions-contract.ts'

const first = { installationId: 'a'.repeat(64), command: 'lookup' }
const second = { installationId: 'b'.repeat(64), command: 'translate' }
const choices = [first, second]
const request: UserRaycastSavedTextActionRemoval = { ...first, previousChoices: choices }
const action = (selector: typeof first, title: string) => ({ ...selector, title, extensionTitle: 'Fixture', available: false })

function state(actions: readonly ReturnType<typeof action>[] | null = [action(first, 'Lookup'), action(second, 'Translate')]): UserRaycastStatus {
  return { digest: '', installed: false, enabled: false, hasPrevious: false, ...(actions === null ? {} : { savedTextActions: actions }) }
}

function fixture() {
  const handlers = new Map<string, (...args: any[]) => unknown>()
  const sender = { id: 73 }, event = { sender }
  let active = true, writes = 0
  let read: () => Promise<UserRaycastStatus> = async () => state()
  let save: (value: UserRaycastSavedTextActionRemoval, current: () => boolean) => Promise<UserRaycastStatus> = async () => state([action(second, 'Translate')])
  const dispose = registerUserRaycastIpcHandlers({
    guard: { assert(raw: unknown) { if (!active || (raw as typeof event).sender !== sender) throw Error('Owner denied'); return { role: 'launcher', webContentsId: sender.id } } } as any,
    ipcMain: { handle: (name: string, handler: (...args: any[]) => unknown) => { handlers.set(name, handler) }, removeHandler: (name: string) => { handlers.delete(name) } } as any,
    getState: () => read(), choose: async () => undefined, sourcePrepare: async () => { throw Error('Unexpected source preparation') },
    sourceBuild: async () => state(), approve: async () => state(), mutate: () => state(), open: async () => {}, send: () => {}, close: async () => {},
    savedTextActionRemove: async (_owner, value, current) => {
      if (!current()) throw Error('Owner denied')
      writes++
      return save(value, current)
    },
  })
  return {
    handlers, event, dispose, remove: handlers.get(USER_RAYCAST_SAVED_TEXT_ACTION_REMOVE_IPC)!, writes: () => writes,
    retire: () => { active = false }, read: (next: typeof read) => { read = next }, save: (next: typeof save) => { save = next },
  }
}

test('IPC removes one saved action with no selected install and retains the other selector', async () => {
  const f = fixture()
  try {
    const result = await f.remove(f.event, request)
    assert.ok(isUserRaycastStatus(result))
    assert.equal(result.installed, false)
    assert.deepEqual(result.savedTextActions?.map(({ installationId, command }) => ({ installationId, command })), [second])
    assert.equal(f.writes(), 1)
  } finally { f.dispose() }
  assert.equal(f.handlers.has(USER_RAYCAST_SAVED_TEXT_ACTION_REMOVE_IPC), false)
})

test('IPC rejects bad owners, extra arguments, invalid requests, unknown metadata, and stale selector rosters without writing', async () => {
  const f = fixture()
  try {
    await assert.rejects(async () => f.remove({ sender: { id: 9 } }, request), /Owner denied/u)
    for (const invalid of [
      { ...request, previousChoices: [] }, { ...request, installationId: 'legacy' },
      { ...request, extra: true }, { ...request, previousChoices: [first, first] },
    ]) await assert.rejects(async () => f.remove(f.event, invalid), /Invalid/u)
    await assert.rejects(async () => f.remove(f.event, request, 'extra'), /Invalid/u)
    await assert.rejects(async () => f.remove(f.event, { ...request, previousChoices: [second, first] }), /changed/u)
    f.read(async () => state(null))
    await assert.rejects(async () => f.remove(f.event, request), /changed/u)
    assert.equal(f.writes(), 0)
  } finally { f.dispose() }
})

test('IPC revalidates ownership after a deferred read and deferred save', async () => {
  const readFixture = fixture(), readGate = Promise.withResolvers<UserRaycastStatus>()
  readFixture.read(() => readGate.promise)
  try {
    const pending = readFixture.remove(readFixture.event, request)
    const rejected = assert.rejects(async () => pending, /Owner denied/u)
    readFixture.retire(); readGate.resolve(state()); await rejected
    assert.equal(readFixture.writes(), 0)
  } finally { readGate.resolve(state()); readFixture.dispose() }

  const saveFixture = fixture(), saveGate = Promise.withResolvers<UserRaycastStatus>()
  let current = () => true
  saveFixture.save(async (_request, isCurrent) => { current = isCurrent; return saveGate.promise })
  try {
    const pending = saveFixture.remove(saveFixture.event, request)
    await new Promise<void>(resolve => setImmediate(resolve))
    saveFixture.retire()
    assert.equal(current(), false)
    saveGate.resolve(state([action(second, 'Translate')]))
    await assert.rejects(async () => pending, /Owner denied/u)
    assert.equal(saveFixture.writes(), 1)
  } finally { saveGate.resolve(state([action(second, 'Translate')])); saveFixture.dispose() }
})

test('IPC masks storage paths and rejects retained, reordered, or extra confirmations', async () => {
  const f = fixture()
  try {
    f.save(async () => { throw Error('/private/config/actions.json') })
    await assert.rejects(async () => f.remove(f.event, request), error => {
      assert.ok(error instanceof Error); assert.match(error.message, /could not be confirmed/u)
      assert.doesNotMatch(error.message, /private|actions\.json/u); return true
    })
    f.save(async () => state())
    await assert.rejects(async () => f.remove(f.event, request), /before confirmation/u)
    f.save(async () => state([action(second, 'Translate'), action(first, 'Lookup')]))
    await assert.rejects(async () => f.remove(f.event, request), /before confirmation/u)
    f.save(async () => state([action(second, 'Translate'), action(first, 'Lookup'), action({ installationId: 'c'.repeat(64), command: 'other' }, 'Other')]))
    await assert.rejects(async () => f.remove(f.event, request), /before confirmation/u)
  } finally { f.dispose() }
})

test('preload snapshots caller data and rejects malformed requests and inexact confirmations', async () => {
  const calls: Array<{ channel: string; request: unknown }> = []
  let reply = state([action(second, 'Translate')])
  const bridge = createLauncherPreloadBridge({ invoke: async (channel, raw) => { calls.push({ channel, request: raw }); return reply } })
  await assert.rejects(async () => bridge.userRaycastSavedTextActionRemove({ ...request, previousChoices: [] }), /Invalid/u)
  await assert.rejects(async () => Reflect.apply(bridge.userRaycastSavedTextActionRemove, undefined, [request, 'extra']), /Invalid/u)
  assert.equal(calls.length, 0)

  const mutable = { ...request, previousChoices: [{ ...first }, { ...second }] }
  const pending = bridge.userRaycastSavedTextActionRemove(mutable)
  mutable.installationId = second.installationId
  mutable.previousChoices[0]!.command = 'changed'
  const result = await pending
  assert.ok(isUserRaycastStatus(result))
  assert.equal(calls[0]?.channel, USER_RAYCAST_SAVED_TEXT_ACTION_REMOVE_IPC)
  assert.deepEqual(calls[0]?.request, request)
  assert.ok(Object.isFrozen(calls[0]?.request))

  for (const invalid of [state(), state([action(second, 'Translate'), action(first, 'Lookup')]), state([action(second, 'Translate'), action(first, 'Lookup'), action({ installationId: 'c'.repeat(64), command: 'other' }, 'Other')])]) {
    reply = invalid
    await assert.rejects(bridge.userRaycastSavedTextActionRemove(request), /confirmation/u)
  }
})
