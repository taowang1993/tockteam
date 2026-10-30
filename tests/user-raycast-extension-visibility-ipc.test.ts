import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { isUserRaycastStatus, type UserRaycastStatus } from '../src/user-raycast-contract.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import {
  USER_RAYCAST_EXTENSION_VISIBILITY_IPC,
  type UserRaycastExtensionVisibilityUpdate,
} from '../src/user-raycast-extension-visibility-contract.ts'

const digest = 'a'.repeat(64)
const request: UserRaycastExtensionVisibilityUpdate = Object.freeze({
  id: 'legacy', digest, visible: false,
  previousVisibility: Object.freeze([
    Object.freeze({ command: 'first', visible: true }),
    Object.freeze({ command: 'second', visible: false }),
  ]),
})
const originalRoster = () => [
  { command: 'first', title: 'First Command', visible: true },
  { command: 'second', title: 'Second Command', visible: false },
]
function status(roster = originalRoster(), id = 'legacy', currentDigest = digest): UserRaycastStatus {
  const extension = { command: 'first', digest: currentDigest, extensionId: 'fixture', title: 'Fixture' }
  return {
    installed: true, enabled: false, hasPrevious: false, digest: currentDigest, selectedId: id,
    installations: [{ id, digest: currentDigest, installed: true, enabled: false, hasPrevious: false, extension }],
    commandVisibility: roster,
  }
}
function setAll(roster: NonNullable<UserRaycastStatus['commandVisibility']>, visible: boolean) {
  return roster.map(row => ({ ...row, visible }))
}

function fixture() {
  const handlers = new Map<string, (...args: any[]) => unknown>()
  const sender = { id: 42 }, event = { sender }
  let active = true
  let writes = 0
  let read: () => Promise<UserRaycastStatus> = async () => status()
  let save: (request: UserRaycastExtensionVisibilityUpdate, isCurrent: () => boolean) => Promise<UserRaycastStatus> = async value => status(setAll(originalRoster(), value.visible))
  let update = (_event: unknown, ..._args: unknown[]) => Promise.reject(new Error('Missing endpoint')) as Promise<UserRaycastStatus>
  const dispose = registerUserRaycastIpcHandlers({
    guard: { assert(raw: unknown) { if (!active || (raw as typeof event).sender !== sender) throw Error('Owner denied'); return { role: 'launcher', webContentsId: sender.id } } } as any,
    ipcMain: { handle: (name: string, handler: (...args: any[]) => unknown) => { handlers.set(name, handler) }, removeHandler: (name: string) => { handlers.delete(name) } } as any,
    getState: () => read(), choose: async () => undefined, sourcePrepare: async () => { throw Error('Unexpected source preparation') },
    sourceBuild: async () => status(), approve: async () => status(), mutate: () => status(), open: async () => {}, send: () => {}, close: async () => {},
    extensionVisibilityUpdate: async (_owner, value, current) => {
      if (!current()) throw Error('Owner denied')
      writes++
      return save(value, current)
    },
  })
  update = handlers.get(USER_RAYCAST_EXTENSION_VISIBILITY_IPC)! as typeof update
  return {
    handlers, event, update, dispose, writes: () => writes,
    retire: () => { active = false }, read: (next: typeof read) => { read = next }, save: (next: typeof save) => { save = next },
  }
}

test('extension visibility IPC accepts an exact complete roster for a disabled installation and disposes its endpoint', async () => {
  const f = fixture()
  try {
    const result = await f.update(f.event, request)
    assert.ok(isUserRaycastStatus(result))
    assert.equal(result.enabled, false)
    assert.deepEqual(result.commandVisibility?.map(({ command, visible }) => ({ command, visible })), [
      { command: 'first', visible: false }, { command: 'second', visible: false },
    ])
    assert.equal(f.writes(), 1)
  } finally { f.dispose() }
  assert.equal(f.handlers.has(USER_RAYCAST_EXTENSION_VISIBILITY_IPC), false)
})

test('bad owner, extra arguments, malformed, partial, reordered, mismatched, or stale snapshots never write', async () => {
  const f = fixture()
  try {
    await assert.rejects(async () => f.update({ sender: { id: 99 } }, request), /Owner denied/u)
    const cases: unknown[] = [
      { ...request, extra: true }, 'malformed',
      { ...request, previousVisibility: [{ command: 'first', visible: true }] },
      { ...request, previousVisibility: [...request.previousVisibility].reverse() },
      { ...request, previousVisibility: [{ command: 'first', visible: false }, request.previousVisibility[1]] },
      { ...request, previousVisibility: [...request.previousVisibility, { command: 'third', visible: false }] },
      { ...request, digest: 'b'.repeat(64) }, { ...request, id: 'c'.repeat(64) },
    ]
    for (const invalid of cases) await assert.rejects(async () => f.update(f.event, invalid), /changed|Invalid/u)
    await assert.rejects(async () => f.update(f.event, request, 'extra'), /Invalid/u)
    assert.equal(f.writes(), 0)
  } finally { f.dispose() }
})

test('IPC revalidates the owner after asynchronous state reads and writes', async () => {
  const reading = fixture(), readGate = Promise.withResolvers<UserRaycastStatus>()
  reading.read(() => readGate.promise)
  try {
    const pending = reading.update(reading.event, request)
    const rejected = assert.rejects(async () => pending, /Owner denied/u)
    reading.retire(); readGate.resolve(status()); await rejected
    assert.equal(reading.writes(), 0)
  } finally { readGate.resolve(status()); reading.dispose() }

  const writing = fixture(), saveGate = Promise.withResolvers<UserRaycastStatus>()
  try {
    let stillCurrent = () => true
    writing.save(async (_request, current) => { stillCurrent = current; return saveGate.promise })
    const pending = writing.update(writing.event, request)
    await new Promise<void>(resolve => setImmediate(resolve))
    writing.retire()
    assert.equal(stillCurrent(), false)
    saveGate.resolve(status(setAll(originalRoster(), false)))
    await assert.rejects(async () => pending, /Owner denied/u)
    assert.equal(writing.writes(), 1)
  } finally { saveGate.resolve(status()); writing.dispose() }
})

test('IPC masks storage errors and rejects mismatched full-roster confirmations', async () => {
  const f = fixture()
  try {
    f.save(async () => { throw Error('/private/storage/secret') })
    await assert.rejects(async () => f.update(f.event, request), error => {
      assert.ok(error instanceof Error)
      assert.match(error.message, /could not be saved/u)
      assert.doesNotMatch(error.message, /private|secret/u)
      return true
    })
    const badReplies = [
      status(setAll(originalRoster(), true)),
      status([{ command: 'first', title: 'First Command', visible: false }]),
      status([...originalRoster()].reverse().map(row => ({ ...row, visible: false }))),
      status(setAll(originalRoster(), false), 'c'.repeat(64)),
      status(setAll(originalRoster(), false), 'legacy', 'b'.repeat(64)),
    ]
    for (const reply of badReplies) {
      f.save(async () => reply)
      await assert.rejects(async () => f.update(f.event, request), /confirmation/u)
    }
  } finally { f.dispose() }
})

test('preload freezes a detached roster snapshot and checks exact target confirmation', async () => {
  const invocations: Array<{ channel: string; request: unknown }> = []
  let reply = status(setAll(originalRoster(), false))
  const bridge = createLauncherPreloadBridge({
    invoke: async (channel, raw) => {
      assert.equal(channel, USER_RAYCAST_EXTENSION_VISIBILITY_IPC)
      invocations.push({ channel, request: raw })
      return reply
    },
  })
  const malformed = { ...request, previousVisibility: [] }
  await assert.rejects(async () => bridge.userRaycastExtensionVisibilityUpdate(malformed), /Invalid/u)
  await assert.rejects(async () => Reflect.apply(bridge.userRaycastExtensionVisibilityUpdate, undefined, [request, 'extra']), /Invalid/u)
  assert.equal(invocations.length, 0)

  const mutable = {
    id: request.id, digest: request.digest, visible: request.visible,
    previousVisibility: request.previousVisibility.map(row => ({ ...row })),
  }
  const pending = bridge.userRaycastExtensionVisibilityUpdate(mutable)
  mutable.visible = true
  mutable.previousVisibility[0]!.command = 'changed'
  mutable.previousVisibility.push({ command: 'later', visible: true })
  const confirmed = await pending
  assert.equal(confirmed.enabled, false)
  assert.deepEqual(invocations.map(call => call.request), [request])
  const snapshot = invocations[0]!.request as UserRaycastExtensionVisibilityUpdate
  assert.ok(Object.isFrozen(snapshot))
  assert.ok(Object.isFrozen(snapshot.previousVisibility))
  assert.ok(snapshot.previousVisibility.every(row => Object.isFrozen(row)))

  const wrongReplies = [
    status(setAll(originalRoster(), true)),
    status(setAll(originalRoster(), false), 'c'.repeat(64)),
    status(setAll(originalRoster(), false), 'legacy', 'b'.repeat(64)),
    status([{ command: 'first', title: 'First Command', visible: false }]),
    status([...originalRoster()].reverse().map(row => ({ ...row, visible: false }))),
  ]
  for (const wrong of wrongReplies) {
    reply = wrong
    await assert.rejects(bridge.userRaycastExtensionVisibilityUpdate(request), /confirmation/u)
  }
})
