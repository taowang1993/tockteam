import assert from 'node:assert/strict'
import { test } from 'node:test'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { USER_RAYCAST_COMMAND_ALIAS_IPC } from '../src/user-raycast-command-alias-contract.ts'
import { isUserRaycastStatus, type UserRaycastStatus } from '../src/user-raycast-contract.ts'

test('nickname updates use a guarded current-command endpoint and retire its handler', async () => {
  const handlers = new Map<string, (...args: any[]) => unknown>()
  const sender = { id: 42 }, event = { sender }, digest = 'a'.repeat(64)
  const extension = { command: 'run', digest, extensionId: 'fixture', title: 'Fixture' }
  let state: UserRaycastStatus = { digest, installed: true, enabled: false, hasPrevious: false, selectedId: 'legacy',
    installations: [{ id: 'legacy', digest, installed: true, enabled: false, hasPrevious: false, extension }],
    commandAliases: [{ command: 'run', title: 'Run Command', alias: '' }] }
  let calls = 0, active = true
  const dispose = registerUserRaycastIpcHandlers({
    guard: { assert(raw: unknown) { if (!active || (raw as typeof event).sender !== sender) throw Error('Owner denied'); return { role: 'launcher', webContentsId: sender.id } } } as any,
    ipcMain: { handle: (name: string, callback: (...args: any[]) => unknown) => { handlers.set(name, callback) }, removeHandler: (name: string) => { handlers.delete(name) } } as any,
    getState: () => state, choose: async () => undefined, sourcePrepare: async () => { throw Error('unused') },
    sourceBuild: async () => state, approve: async () => state, mutate: () => state, open: async () => {}, send: () => {}, close: async () => {},
    commandAliasUpdate: async (_owner, request, isCurrent) => {
      assert.equal(isCurrent(), true); calls++
      state = { ...state, commandAliases: [{ command: 'run', title: 'Run Command', alias: request.alias }] }
      return state
    },
  })
  try {
    const update = handlers.get(USER_RAYCAST_COMMAND_ALIAS_IPC)
    assert.ok(update, 'The nickname endpoint must be registered')
    const request = { id: 'legacy', digest, command: 'run', alias: 'My Command', previousAlias: '' }
    await assert.rejects(async () => update({ sender: { id: 9 } }, request), /owner/i)
    await assert.rejects(async () => update(event, { ...request, path: '/private/not-an-alias' }), /invalid/i)
    await assert.rejects(async () => update(event, { ...request, digest: 'b'.repeat(64) }), /changed|current/i)
    assert.equal(calls, 0)
    const result = await update(event, request)
    assert.ok(isUserRaycastStatus(result))
    assert.equal(result.commandAliases?.[0]?.alias, 'My Command')
    assert.equal(calls, 1)
    active = false
    await assert.rejects(async () => update(event, request), /owner/i)
    assert.equal(calls, 1)
  } finally { dispose() }
  assert.equal(handlers.size, 0)
})
