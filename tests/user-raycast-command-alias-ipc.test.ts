import assert from 'node:assert/strict'
import { test } from 'node:test'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { USER_RAYCAST_COMMAND_ALIAS_IPC } from '../src/user-raycast-command-alias-contract.ts'
import { USER_RAYCAST_IPC, isUserRaycastStatus, type UserRaycastStatus } from '../src/user-raycast-contract.ts'
import { createLauncherCommandSettingsRetirement } from '../src/launcher-command-settings-retirement.ts'
import { LAUNCHER_COMMAND_ALIAS_SETTING } from '../src/launcher-command-aliases.ts'
import { LAUNCHER_COMMAND_VISIBILITY_SETTING } from '../src/launcher-command-visibility-store.ts'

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

test('removal reports failed command display-choice recovery without exposing private storage errors', async () => {
  const handlers = new Map<string, (...args: any[]) => unknown>(), digest = 'a'.repeat(64)
  const extension = { command: 'run', digest, extensionId: 'fixture', title: 'Fixture' }
  const state: UserRaycastStatus = { digest, installed: true, enabled: false, hasPrevious: false, selectedId: 'legacy',
    installations: [{ id: 'legacy', digest, installed: true, enabled: false, hasPrevious: false, extension }] }
  const values: Record<string, unknown> = {
    [LAUNCHER_COMMAND_ALIAS_SETTING]: [{ installationId: 'legacy', command: 'run', alias: 'Retain' }],
    favorites: ['user-raycast:legacy:run'],
    [LAUNCHER_COMMAND_VISIBILITY_SETTING]: ['user-raycast:legacy:hidden'],
  }
  let writes = 0
  const retirement = createLauncherCommandSettingsRetirement({
    getSetting: <T>(key: string, fallback: T) => Object.hasOwn(values, key) ? values[key] as T : fallback,
    updateSettings: async next => { if (++writes === 1) Object.assign(values, next); else throw Error('/private/storage-details') },
  }, { run: async operation => await operation(), signal: () => new AbortController().signal, changed: () => {} })
  const diagnostics: unknown[] = []
  const dispose = registerUserRaycastIpcHandlers({
    guard: { assert: () => ({ role: 'launcher', webContentsId: 42 }) } as any,
    ipcMain: { handle: (name: string, handler: (...args: any[]) => unknown) => { handlers.set(name, handler) }, removeHandler: (name: string) => { handlers.delete(name) } } as any,
    getState: () => state, choose: async () => undefined, sourcePrepare: async () => { throw Error('unused') }, sourceBuild: async () => state,
    approve: async () => state, mutate: async () => { await retirement.retireInstallation('legacy', () => true, async () => { throw Error('/private/removal-details') }); return state },
    reportCommandSettingsError: error => { diagnostics.push(error) },
    open: async () => {}, send: () => {}, close: async () => {},
  })
  try {
    await assert.rejects(async () => await handlers.get(USER_RAYCAST_IPC.mutate)!({}, { action: 'remove', id: 'legacy', digest }), error => {
      assert.ok(error instanceof Error)
      assert.match(error.message, /command display choices could not be restored/i)
      assert.doesNotMatch(error.message, /private|storage-details|removal-details/i)
      return true
    })
    assert.equal(diagnostics.length, 1, 'The Host diagnostic sink must retain the original recovery failure')
    assert.ok(diagnostics[0] instanceof AggregateError)
    assert.match(String(diagnostics[0].errors[0]), /private\/removal-details/u)
    assert.match(String(diagnostics[0].errors[1]), /private\/storage-details/u)
  } finally { dispose() }
})
