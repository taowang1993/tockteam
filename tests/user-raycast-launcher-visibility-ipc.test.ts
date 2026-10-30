import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { isUserRaycastStatus, type UserRaycastStatus } from '../src/user-raycast-contract.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import {
  USER_RAYCAST_LAUNCHER_VISIBILITY_IPC,
  type UserRaycastLauncherVisibilityUpdate,
} from '../src/user-raycast-launcher-visibility-contract.ts'

const request: UserRaycastLauncherVisibilityUpdate = { visible: true, previousVisible: false }
const selection = { id: 'a'.repeat(64), digest: 'b'.repeat(64) }

function status(visible?: boolean, selected?: Readonly<{ id: string; digest: string }>): UserRaycastStatus {
  const base: UserRaycastStatus = {
    digest: selected?.digest ?? '',
    installed: selected !== undefined,
    enabled: false,
    hasPrevious: false,
    ...(visible === undefined ? {} : { launcherCommandsVisible: visible }),
    ...(selected === undefined ? {} : {
      selectedId: selected.id,
      installations: [{
        id: selected.id, digest: selected.digest, installed: true, enabled: false, hasPrevious: false,
        extension: { command: 'search', digest: selected.digest, extensionId: 'fixture', title: 'Fixture' },
      }],
    }),
  }
  return base
}

function fixture() {
  const handlers = new Map<string, (...args: any[]) => unknown>()
  const sender = { id: 42 }, event = { sender }
  let active = true
  let writes = 0
  let read: () => Promise<UserRaycastStatus> = async () => status(false)
  let save: (request: UserRaycastLauncherVisibilityUpdate, isCurrent: () => boolean) => Promise<UserRaycastStatus> = async request => status(request.visible)
  const dispose = registerUserRaycastIpcHandlers({
    guard: { assert(raw: unknown) { if (!active || (raw as typeof event).sender !== sender) throw Error('Owner denied'); return { role: 'launcher', webContentsId: sender.id } } } as any,
    ipcMain: { handle: (name: string, handler: (...args: any[]) => unknown) => { handlers.set(name, handler) }, removeHandler: (name: string) => { handlers.delete(name) } } as any,
    getState: () => read(), choose: async () => undefined, sourcePrepare: async () => { throw Error('Unexpected source preparation') },
    sourceBuild: async () => status(false), approve: async () => status(false), mutate: () => status(false), open: async () => {}, send: () => {}, close: async () => {},
    launcherVisibilityUpdate: async (_owner, value, current) => {
      if (!current()) throw Error('Owner denied')
      writes++
      return save(value, current)
    },
  })
  const update = handlers.get(USER_RAYCAST_LAUNCHER_VISIBILITY_IPC)!
  return {
    handlers, event, update, dispose, writes: () => writes,
    retire: () => { active = false },
    read: (next: typeof read) => { read = next },
    save: (next: typeof save) => { save = next },
  }
}

test('launcher visibility IPC writes with an empty catalog and accepts a changed selection', async () => {
  const f = fixture()
  f.save(async value => status(value.visible, selection))
  try {
    const result = await f.update(f.event, request)
    assert.ok(isUserRaycastStatus(result))
    assert.equal(result.launcherCommandsVisible, true)
    assert.equal(result.selectedId, selection.id, 'global confirmation may coincide with a different selection')
    assert.equal(f.writes(), 1)
  } finally { f.dispose() }
  assert.equal(f.handlers.has(USER_RAYCAST_LAUNCHER_VISIBILITY_IPC), false)
})

test('bad sender, extra arguments, malformed requests, selectors, prior values, and unknown metadata never write', async () => {
  const f = fixture()
  try {
    await assert.rejects(async () => f.update({ sender: { id: 9 } }, request), /Owner denied/u)
    for (const invalid of [
      { visible: true, previousVisible: false, id: 'legacy' },
      { visible: 1, previousVisible: false }, { previousVisible: false }, 'bad',
    ]) await assert.rejects(async () => f.update(f.event, invalid), /Invalid/u)
    await assert.rejects(async () => f.update(f.event, request, 'extra'), /Invalid/u)
    await assert.rejects(async () => f.update(f.event, { ...request, previousVisible: true }), /changed/u)
    f.read(async () => status())
    await assert.rejects(async () => f.update(f.event, request), /changed/u)
    assert.equal(f.writes(), 0)
  } finally { f.dispose() }
})

test('IPC revalidates the owner after deferred state reads and saves', async () => {
  const readFixture = fixture(), readGate = Promise.withResolvers<UserRaycastStatus>()
  readFixture.read(() => readGate.promise)
  try {
    const pending = readFixture.update(readFixture.event, request)
    const rejected = assert.rejects(async () => pending, /Owner denied/u)
    readFixture.retire(); readGate.resolve(status(false)); await rejected
    assert.equal(readFixture.writes(), 0)
  } finally { readGate.resolve(status(false)); readFixture.dispose() }

  const saveFixture = fixture(), saveGate = Promise.withResolvers<UserRaycastStatus>()
  let isCurrent = () => true
  saveFixture.save(async (_request, current) => { isCurrent = current; return saveGate.promise })
  try {
    const pending = saveFixture.update(saveFixture.event, request)
    await new Promise<void>(resolve => setImmediate(resolve))
    saveFixture.retire()
    assert.equal(isCurrent(), false)
    saveGate.resolve(status(true))
    await assert.rejects(async () => pending, /Owner denied/u)
    assert.equal(saveFixture.writes(), 1)
  } finally { saveGate.resolve(status(true)); saveFixture.dispose() }
})

test('IPC masks storage paths and requires the exact desired global boolean', async () => {
  const f = fixture()
  try {
    f.save(async () => { throw Error('/private/config/settings.json') })
    await assert.rejects(async () => f.update(f.event, request), error => {
      assert.ok(error instanceof Error)
      assert.match(error.message, /could not be confirmed/u)
      assert.doesNotMatch(error.message, /private|settings\.json/u)
      return true
    })
    f.save(async () => status(false))
    await assert.rejects(async () => f.update(f.event, request), /before confirmation/u)
    f.save(async () => status())
    await assert.rejects(async () => f.update(f.event, request), /before confirmation/u)
  } finally { f.dispose() }
})

test('preload snapshots before async invoke, freezes its payload, and rejects invalid confirmations', async () => {
  const calls: Array<{ channel: string; request: unknown }> = []
  let reply = status(true, selection)
  let transportError = false
  const bridge = createLauncherPreloadBridge({
    invoke: async (channel, raw) => {
      calls.push({ channel, request: raw })
      if (transportError) throw Error('/private/ipc/channel details')
      return reply
    },
  })
  await assert.rejects(async () => bridge.userRaycastLauncherVisibilityUpdate({ visible: true, previousVisible: 1 } as unknown as UserRaycastLauncherVisibilityUpdate), /Invalid/u)
  await assert.rejects(async () => Reflect.apply(bridge.userRaycastLauncherVisibilityUpdate, undefined, [request, 'extra']), /Invalid/u)
  assert.equal(calls.length, 0)

  const mutable = { visible: true, previousVisible: false }
  const pending = bridge.userRaycastLauncherVisibilityUpdate(mutable)
  mutable.visible = false
  mutable.previousVisible = true
  const result = await pending
  assert.ok(isUserRaycastStatus(result))
  assert.equal(result.selectedId, selection.id)
  assert.equal(result.launcherCommandsVisible, true)
  assert.equal(calls[0]?.channel, USER_RAYCAST_LAUNCHER_VISIBILITY_IPC)
  assert.deepEqual(calls[0]?.request, request)
  assert.ok(Object.isFrozen(calls[0]?.request))

  for (const invalid of [status(false), status()]) {
    reply = invalid
    await assert.rejects(bridge.userRaycastLauncherVisibilityUpdate(request), /confirmation/u)
  }
  transportError = true
  await assert.rejects(bridge.userRaycastLauncherVisibilityUpdate(request), error => {
    assert.ok(error instanceof Error)
    assert.match(error.message, /could not be confirmed/u)
    assert.doesNotMatch(error.message, /private|channel details/u)
    return true
  })
})
