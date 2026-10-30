import assert from 'node:assert/strict'
import { test } from 'node:test'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { USER_RAYCAST_COMMAND_ALIAS_IPC } from '../src/user-raycast-command-alias-contract.ts'
import { USER_RAYCAST_IPC, isUserRaycastStatus, type UserRaycastStatus } from '../src/user-raycast-contract.ts'
import { createLauncherCommandAliasStore } from '../src/launcher-command-alias-store.ts'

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

test('removal reports failed nickname recovery without exposing private storage errors', async () => {
  const handlers = new Map<string, (...args: any[]) => unknown>(), digest = 'a'.repeat(64)
  const extension = { command: 'run', digest, extensionId: 'fixture', title: 'Fixture' }
  const state: UserRaycastStatus = { digest, installed: true, enabled: false, hasPrevious: false, selectedId: 'legacy',
    installations: [{ id: 'legacy', digest, installed: true, enabled: false, hasPrevious: false, extension }] }
  let saved = [{ installationId: 'legacy', command: 'run', alias: 'Retain' }], writes = 0
  const store = createLauncherCommandAliasStore({ getSetting: <T>(_key: string, _fallback: T) => saved as T,
    updateSetting: async (_key: string, value: unknown) => { if (++writes === 1) saved = value as typeof saved; else throw Error('/private/storage-details') },
  }, { run: async operation => await operation(), signal: () => new AbortController().signal, changed: () => {} })
  const dispose = registerUserRaycastIpcHandlers({
    guard: { assert: () => ({ role: 'launcher', webContentsId: 42 }) } as any,
    ipcMain: { handle: (name: string, handler: (...args: any[]) => unknown) => { handlers.set(name, handler) }, removeHandler: (name: string) => { handlers.delete(name) } } as any,
    getState: () => state, choose: async () => undefined, sourcePrepare: async () => { throw Error('unused') }, sourceBuild: async () => state,
    approve: async () => state, mutate: async () => { await store.retireInstallation('legacy', () => true, async () => { throw Error('/private/removal-details') }); return state },
    open: async () => {}, send: () => {}, close: async () => {},
  })
  try {
    await assert.rejects(async () => await handlers.get(USER_RAYCAST_IPC.mutate)!({}, { action: 'remove', id: 'legacy', digest }), error => {
      assert.ok(error instanceof Error)
      assert.match(error.message, /nicknames could not be restored/i)
      assert.doesNotMatch(error.message, /private|storage-details|removal-details/i)
      return true
    })
  } finally { dispose() }
})
