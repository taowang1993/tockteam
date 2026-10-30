import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isUserRaycastStatus } from '../src/user-raycast-contract.ts'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { USER_RAYCAST_COMMAND_VISIBILITY_IPC, type UserRaycastCommandVisibilityUpdate } from '../src/user-raycast-command-visibility-contract.ts'

const digest = 'a'.repeat(64)
const request = { id: 'legacy', digest, command: 'run', visible: false, previousVisible: true }
function state(visible = true): UserRaycastStatus {
  return { installed: true, enabled: false, hasPrevious: false, digest, selectedId: 'legacy',
    installations: [{ id: 'legacy', digest, installed: true, enabled: false, hasPrevious: false, extension: { command: 'run', digest, extensionId: 'fixture', title: 'Fixture' } }],
    commandVisibility: [{ command: 'run', title: 'Run Command', visible }] }
}

function fixture() {
  const handlers = new Map<string, (...args: any[]) => unknown>(), sender = { id: 42 }, event = { sender }
  let active = true, calls = 0, read: () => Promise<UserRaycastStatus> = async () => state()
  let save: (request: UserRaycastCommandVisibilityUpdate) => Promise<UserRaycastStatus> = async value => state(value.visible)
  const dispose = registerUserRaycastIpcHandlers({
    guard: { assert(raw: unknown) { if (!active || (raw as typeof event).sender !== sender) throw Error('Owner denied'); return { role: 'launcher', webContentsId: sender.id } } } as any,
    ipcMain: { handle: (name: string, handler: (...args: any[]) => unknown) => { handlers.set(name, handler) }, removeHandler: (name: string) => { handlers.delete(name) } } as any,
    getState: () => read(), choose: async () => undefined, sourcePrepare: async () => { throw Error('Unexpected source preparation') },
    sourceBuild: async () => state(), approve: async () => state(), mutate: () => state(), open: async () => {}, send: () => {}, close: async () => {},
    commandVisibilityUpdate: async (_owner, value, current) => { assert.equal(current(), true); calls++; return save(value) },
  })
  const update = handlers.get(USER_RAYCAST_COMMAND_VISIBILITY_IPC)!
  return { handlers, event, update, dispose, calls: () => calls, retire: () => { active = false }, read: (next: typeof read) => { read = next }, save: (next: typeof save) => { save = next } }
}

test('installed command visibility metadata is a bounded status field independent of nicknames', () => {
  const state = { installed: true, enabled: false, hasPrevious: false, digest: 'a'.repeat(64),
    commandVisibility: [{ command: 'run', title: 'Run Command', visible: true }], commandAliasError: 'Nicknames are unavailable.' }
  const { commandVisibility: _rows, ...base } = state
  assert.equal(isUserRaycastStatus(base), true)
  assert.equal(isUserRaycastStatus(state), true)
  assert.equal(isUserRaycastStatus({ ...state, commandVisibilityError: 'Could not read visibility.' }), false)
  assert.equal(isUserRaycastStatus({ ...state, commandVisibility: undefined }), false)
  assert.equal(isUserRaycastStatus({ ...state, installed: false }), false)
  assert.equal(isUserRaycastStatus({ ...base, commandVisibilityError: 'Could not read visibility.' }), true)
})

test('visibility IPC rejects stale requests before writing and disposes its finite endpoint', async () => {
  const f = fixture()
  try {
    assert.ok(f.update)
    await assert.rejects(async () => f.update({ sender: { id: 9 } }, request), /Owner denied/u)
    for (const invalid of [{ ...request, extra: true }, { ...request, digest: 'b'.repeat(64) }, { ...request, command: 'other' }, { ...request, previousVisible: false }]) {
      await assert.rejects(async () => f.update(f.event, invalid), /Invalid|changed/u)
    }
    await assert.rejects(async () => f.update(f.event, request, 'extra'), /Invalid/u)
    assert.equal(f.calls(), 0)
    const next = await f.update(f.event, request)
    assert.ok(isUserRaycastStatus(next))
    assert.equal(next.commandVisibility?.[0]?.visible, false)
    assert.equal(f.calls(), 1)
  } finally { f.dispose() }
  assert.equal(f.handlers.size, 0)
})

test('visibility IPC revalidates the owner after an asynchronous state read', async () => {
  const f = fixture(), gate = Promise.withResolvers<UserRaycastStatus>()
  f.read(() => gate.promise)
  try {
    const pending = f.update(f.event, request)
    const rejected = assert.rejects(async () => await pending, /Owner denied/u)
    f.retire(); gate.resolve(state()); await rejected
    assert.equal(f.calls(), 0)
  } finally { gate.resolve(state()); f.dispose() }
})

test('visibility IPC masks storage details and refuses unconfirmed or retired-owner replies', async () => {
  const f = fixture()
  try {
    f.save(async () => { throw Error('/private/storage-detail') })
    await assert.rejects(async () => f.update(f.event, request), error => {
      assert.ok(error instanceof Error); assert.match(error.message, /could not be saved/u); assert.doesNotMatch(error.message, /private|storage-detail/u); return true
    })
    f.save(async () => state(true))
    await assert.rejects(async () => f.update(f.event, request), /before confirmation/u)
    f.save(async () => { f.retire(); return state(false) })
    await assert.rejects(async () => f.update(f.event, request), /Owner denied/u)
  } finally { f.dispose() }
})

test('preload snapshots visibility requests and checks the exact target confirmation', async () => {
  const invocations: unknown[] = []
  let reply = state(false)
  const bridge = createLauncherPreloadBridge({ invoke: async (channel, value) => { invocations.push(value); assert.equal(channel, USER_RAYCAST_COMMAND_VISIBILITY_IPC); return reply } })
  await assert.rejects(async () => Reflect.apply(bridge.userRaycastCommandVisibilityUpdate, undefined, [{ ...request, command: '../run' }]), /Invalid/u)
  await assert.rejects(async () => Reflect.apply(bridge.userRaycastCommandVisibilityUpdate, undefined, [request, 'extra']), /Invalid/u)
  assert.deepEqual(invocations, [])
  const mutable = { ...request }, pending = bridge.userRaycastCommandVisibilityUpdate(mutable)
  mutable.visible = true; mutable.command = 'other'
  assert.equal((await pending).commandVisibility?.[0]?.visible, false)
  assert.deepEqual(invocations, [request])
  assert.ok(Object.isFrozen(invocations[0]))
  for (const invalid of [state(true), { ...state(false), commandVisibility: [{ command: 'other', title: 'Other', visible: false }] }, { ...state(false), digest: 'b'.repeat(64) }]) {
    reply = invalid
    await assert.rejects(bridge.userRaycastCommandVisibilityUpdate(request), /confirmation/u)
  }
})
