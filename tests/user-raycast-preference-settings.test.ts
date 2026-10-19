import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
import { snapshotUserRaycastPreferenceRequest, snapshotUserRaycastPreferenceUpdate, snapshotUserRaycastPreferenceView, USER_RAYCAST_PREFERENCE_IPC, type UserRaycastPreferenceRequest, type UserRaycastPreferenceUpdate, type UserRaycastPreferenceView } from '../src/user-raycast-preference-contract.ts'
import { redactUserRaycastPreferences } from '../src/user-raycast-preference-contract.ts'
import { userRaycastInvalidPreferences, userRaycastPreferenceDefinitions, userRaycastPreferenceValues } from '../src/user-raycast-preferences.ts'
import type { UserRaycastOwner } from '../src/user-raycast-manager.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'

const digest = 'a'.repeat(64)

async function installFixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-user-raycast-preferences-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = join(root, 'source')
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({
    name: 'preferences-fixture', title: 'Preferences Fixture', author: 'Fixture Author',
    preferences: [
      { name: 'token', type: 'password', required: true },
      { name: 'endpoint', type: 'textfield', required: false, default: 'https://example.test' },
      { name: 'enabled', type: 'checkbox', required: false, default: true },
    ],
    commands: [{ name: 'run', mode: 'view' }, { name: 'other', mode: 'view' }],
  }))
  writeFileSync(join(source, 'run.js'), `require('node:fs').writeFileSync(${JSON.stringify(join(root, 'ran'))}, 'executed')`)
  writeFileSync(join(source, 'other.js'), 'throw Error("must not import")')
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const prepared = await catalog.prepare(source)
  const installed = await catalog.approve(prepared.digest)
  await catalog.select(installed.id, prepared.digest)
  let close: () => Promise<void> = async () => {}
  let closes = 0
  const selection = new UserRaycastInstallSelection({ catalog, close: async () => { closes++; await close() }, blocked: () => false })
  const request = { id: installed.id, digest: prepared.digest, command: 'run' }
  return { root, catalog, selection, request, setClose: (fn: () => Promise<void>) => { close = fn }, closes: () => closes }
}

test('settings read returns a redacted snapshot for an approved disabled install without creating private state', async t => {
  const f = await installFixture(t), stateDir = join(f.root, 'catalog', f.request.id, 'current', 'state')
  const view = f.selection.preferences(f.request, () => true)
  assert.equal(view.id, f.request.id)
  assert.equal(view.digest, f.request.digest)
  assert.equal(view.command, 'run')
  assert.equal(view.revision, null)
  assert.deepEqual(view.values, { endpoint: 'https://example.test', enabled: true })
  assert.deepEqual(view.passwords, [])
  assert.equal(view.definitions.find(entry => entry.name === 'token')?.defaultValue, undefined)
  assert.equal(view.definitions.find(entry => entry.name === 'endpoint')?.defaultValue, 'https://example.test')
  assert.equal(existsSync(stateDir), false)
  assert.equal(existsSync(join(f.root, 'ran')), false)
  assert.equal(f.closes(), 0)
})

test('settings updates apply a revisioned patch and null resets only the named override', async t => {
  const f = await installFixture(t), initial = f.selection.preferences(f.request, () => true)
  const updated = await f.selection.updatePreferences({ ...f.request, revision: initial.revision, patch: { endpoint: 'https://saved.test', token: 'private-value' } }, () => true)
  assert.match(updated.revision ?? '', /^[a-f0-9]{64}$/)
  assert.deepEqual(updated.values, { endpoint: 'https://saved.test', enabled: true })
  assert.deepEqual(updated.passwords, ['token'])
  assert.equal(JSON.stringify(updated).includes('private-value'), false)
  const reset = await f.selection.updatePreferences({ ...f.request, revision: updated.revision, patch: { endpoint: null } }, () => true)
  assert.equal(reset.values.endpoint, 'https://example.test')
  assert.deepEqual(reset.values.enabled, true)
  assert.deepEqual(reset.passwords, ['token'])
})

test('preference access requires the exact selected approved identity and a current owner', async t => {
  const f = await installFixture(t)
  for (const request of [
    { ...f.request, id: 'b'.repeat(64) }, { ...f.request, digest: 'c'.repeat(64) }, { ...f.request, command: 'missing' },
  ]) assert.throws(() => f.selection.preferences(request, () => true))
  assert.throws(() => f.selection.preferences(f.request, () => false), /current|selection/i)
  await assert.rejects(f.selection.updatePreferences({ ...f.request, revision: null, patch: { unknown: 'x' } }, () => true))
  assert.equal(f.closes(), 0)
})

test('request and update snapshots reject accessors, inherited or extra keys, symbols, malformed identities, and oversized patches', () => {
  let getterCalls = 0
  const accessor = { id: 'legacy', digest, command: 'run' }
  Object.defineProperty(accessor, 'command', { enumerable: true, get: () => { getterCalls++; return 'run' } })
  const symbol = { id: 'legacy', digest, command: 'run', [Symbol('extra')]: true }
  for (const request of [accessor, symbol, Object.assign(Object.create({ inherited: true }), { id: 'legacy', digest, command: 'run' }),
    { id: '../profile', digest, command: 'run' }, { id: 'legacy', digest: 'bad', command: 'run' }, { id: 'legacy', digest, command: 'run', path: '/private' }]) {
    assert.throws(() => snapshotUserRaycastPreferenceRequest(request))
  }
  assert.equal(getterCalls, 0)
  const base = { id: 'legacy', digest, command: 'run', revision: null }
  const updateAccessor = { ...base, patch: {} }
  Object.defineProperty(updateAccessor, 'patch', { enumerable: true, get: () => { getterCalls++; return {} } })
  for (const update of [updateAccessor, { ...base, patch: {}, extra: true }, Object.assign(Object.create({ inherited: true }), { ...base, patch: {} }),
    { ...base, id: '../profile', patch: {} }, { ...base, digest: 'bad', patch: {} }, { ...base, patch: {}, [Symbol('extra')]: true }]) {
    assert.throws(() => snapshotUserRaycastPreferenceUpdate(update))
  }
  for (const patch of [{ key: {} }, { key: undefined }, { [Symbol('extra')]: 'x' }, Object.fromEntries(Array.from({ length: 5 }, (_, index) => [`field${index}`, 'x'.repeat(4096)]))]) {
    assert.throws(() => snapshotUserRaycastPreferenceUpdate({ ...base, patch }))
  }
  assert.equal(getterCalls, 0)
})

test('redacted snapshots reject password defaults or values and duplicate preference names', () => {
  const base = { id: 'legacy', digest, command: 'run', revision: null, values: {}, passwords: [], missingRequired: [], invalidSaved: [] }
  const definition = { name: 'token', kind: 'password', required: false, options: [] }
  assert.throws(() => snapshotUserRaycastPreferenceView({ ...base, definitions: [{ ...definition, defaultValue: 'secret' }] }))
  assert.throws(() => snapshotUserRaycastPreferenceView({ ...base, definitions: [definition], values: { token: 'secret' } }))
  assert.throws(() => snapshotUserRaycastPreferenceView({ ...base, definitions: [definition, definition] }))
  let getterCalls = 0
  const getterArray: unknown[] = []
  Object.defineProperty(getterArray, '0', { enumerable: true, get: () => { getterCalls++; return definition } })
  getterArray.length = 1
  for (const definitions of [getterArray, Array(1), Object.assign([definition], { extra: true }), Object.assign([definition], { [Symbol('extra')]: true })]) {
    assert.throws(() => snapshotUserRaycastPreferenceView({ ...base, definitions }))
  }
  assert.equal(getterCalls, 0)
})

test('preference mutation validates before teardown, waits for full close, and blocks competing mutations', async t => {
  const f = await installFixture(t), initial = f.selection.preferences(f.request, () => true)
  const stale = { ...f.request, revision: 'f'.repeat(64), patch: { endpoint: 'https://bad.test' } }
  await assert.rejects(f.selection.updatePreferences(stale, () => true), /changed|reopen/i)
  assert.equal(f.closes(), 0)

  const gate = Promise.withResolvers<void>()
  let closeFinished = false
  f.setClose(async () => { await gate.promise; closeFinished = true })
  const update = f.selection.updatePreferences({ ...f.request, revision: initial.revision, patch: { endpoint: 'https://saved.test' } }, () => true)
  await Promise.resolve()
  assert.equal(f.selection.busy, true)
  assert.equal(closeFinished, false)
  await assert.rejects(f.selection.select({ id: f.request.id, digest: f.request.digest }, () => true), /busy/i)
  await assert.rejects(f.selection.mutate('disable', { id: f.request.id, digest: f.request.digest }, () => true), /busy/i)
  gate.resolve()
  const view = await update
  assert.equal(closeFinished, true)
  assert.equal(view.values.endpoint, 'https://saved.test')
  assert.equal(f.closes(), 1)
})

test('failed close or owner loss during close leaves saved preferences untouched', async t => {
  const f = await installFixture(t), initial = f.selection.preferences(f.request, () => true)
  f.setClose(async () => { throw Error('close failed') })
  await assert.rejects(f.selection.updatePreferences({ ...f.request, revision: initial.revision, patch: { endpoint: 'https://failed.test' } }, () => true), /close failed/)
  assert.equal(f.selection.preferences(f.request, () => true).values.endpoint, 'https://example.test')

  let current = true
  const gate = Promise.withResolvers<void>()
  f.setClose(async () => { await gate.promise })
  const update = f.selection.updatePreferences({ ...f.request, revision: initial.revision, patch: { endpoint: 'https://late.test' } }, () => current)
  await Promise.resolve()
  current = false
  gate.resolve()
  await assert.rejects(update, /current|selection/i)
  assert.equal(f.selection.preferences(f.request, () => true).values.endpoint, 'https://example.test')
})

test('a newer saved revision during teardown rejects the stale patch without overwriting it', async t => {
  const f = await installFixture(t), initial = f.selection.preferences(f.request, () => true)
  f.setClose(async () => { f.catalog.selected().install.updatePreferences('run', f.request.digest, null, { endpoint: 'https://competing.test' }) })
  await assert.rejects(f.selection.updatePreferences({ ...f.request, revision: initial.revision, patch: { endpoint: 'https://stale.test' } }, () => true), /changed|revision/i)
  assert.equal(f.selection.preferences(f.request, () => true).values.endpoint, 'https://competing.test')
  assert.equal(f.closes(), 1)
})

function handlersFixture(t: TestContext, options: { get?: () => UserRaycastPreferenceView; update?: () => Promise<UserRaycastPreferenceView> } = {}) {
  const event = {}, owner = { role: 'launcher', webContentsId: 42 }, handlers = new Map<string, (...args: any[]) => any>()
  let current = true
  const selected = { id: 'legacy', digest, installed: true, enabled: false, hasPrevious: false,
    extension: { extensionId: 'preferences-fixture', command: 'run', title: 'Preferences Fixture', digest } }
  const state = { digest, installed: true, enabled: false, hasPrevious: false, selectedId: 'legacy', installations: [selected] }
  const view: UserRaycastPreferenceView = { id: 'legacy', digest, command: 'run', revision: null,
    definitions: [{ name: 'token', kind: 'password', required: true, options: [] }], values: {}, passwords: [], missingRequired: ['token'], invalidSaved: [] }
  const dispose = registerUserRaycastIpcHandlers({
    guard: { assert(raw: unknown) { if (!current || raw !== event) throw Error('Launcher owner denied'); return owner } } as any,
    ipcMain: { handle: (name: string, handler: (...args: any[]) => any) => handlers.set(name, handler), removeHandler: (name: string) => handlers.delete(name) } as any,
    getState: () => state, choose: async () => undefined, sourcePrepare: async () => { throw Error('unused') }, sourceBuild: async () => state,
    approve: async () => state, mutate: () => state, open: async () => {}, send: () => {}, close: async () => {},
    preferencesGet: options.get ?? (() => view), preferencesUpdate: options.update ?? (async () => view),
  } as any)
  t.after(dispose)
  return { event, owner, handlers, view, loseOwner: () => { current = false } }
}

test('guarded preference IPC sanitizes private failures and rejects a changed owner after the callback', async t => {
  const privateError = Error('/private/profile/secret-value'), f = handlersFixture(t, { get: () => { throw privateError } })
  const invoke = (request: unknown) => f.handlers.get(USER_RAYCAST_PREFERENCE_IPC.get)!(f.event, request)
  await assert.rejects(invoke({ id: 'legacy', digest, command: 'run' }), error => {
    assert.equal((error as Error).message.includes('/private/'), false)
    assert.equal((error as Error).message.includes('secret-value'), false)
    return true
  })

  let finish!: (view: UserRaycastPreferenceView) => void
  const pending = new Promise<UserRaycastPreferenceView>(resolve => { finish = resolve })
  const changed = handlersFixture(t, { update: async () => pending })
  const result = changed.handlers.get(USER_RAYCAST_PREFERENCE_IPC.update)!(changed.event, { id: 'legacy', digest, command: 'run', revision: null, patch: {} })
  changed.loseOwner()
  finish(changed.view)
  await assert.rejects(result, /owner/i)
})

test('guarded IPC reads and updates preferences through the selected Host controller', async t => {
  const f = await installFixture(t), event = {}, handlers = new Map<string, (...args: any[]) => any>()
  let ownerCurrent = true
  const dispose = registerUserRaycastIpcHandlers({
    guard: { assert(raw: unknown) { if (raw !== event || !ownerCurrent) throw Error('Launcher owner denied'); return { role: 'launcher', webContentsId: 42 } } } as any,
    ipcMain: { handle: (name: string, handler: (...args: any[]) => any) => handlers.set(name, handler), removeHandler: (name: string) => handlers.delete(name) } as any,
    getState: () => f.selection.state(), choose: async () => undefined, sourcePrepare: async () => { throw Error('unused') },
    sourceBuild: async () => f.selection.state(), approve: async () => f.selection.state(), mutate: () => f.selection.state(),
    open: async () => {}, send: () => {}, close: async () => {},
    preferencesGet: (_owner: UserRaycastOwner, request: UserRaycastPreferenceRequest) => f.selection.preferences(request, () => ownerCurrent),
    preferencesUpdate: (_owner: UserRaycastOwner, request: UserRaycastPreferenceUpdate) => f.selection.updatePreferences(request, () => ownerCurrent),
  } as any)
  t.after(dispose)
  const invoke = (channel: string, request: unknown) => handlers.get(channel)!(event, request)
  const before = await invoke(USER_RAYCAST_PREFERENCE_IPC.get, f.request) as UserRaycastPreferenceView
  const after = await invoke(USER_RAYCAST_PREFERENCE_IPC.update, { ...f.request, revision: before.revision, patch: { endpoint: 'https://ipc.test' } }) as UserRaycastPreferenceView
  assert.equal(after.values.endpoint, 'https://ipc.test')
  assert.equal((await f.selection.state()).enabled, false)
  ownerCurrent = false
  await assert.rejects(invoke(USER_RAYCAST_PREFERENCE_IPC.get, f.request), /owner/i)
})

test('large valid settings snapshots retain all invalid and missing names within the core schema bound', () => {
  const raw = Array.from({ length: 128 }, (_, index) => ({ name: String(index).padStart(3, '0') + '\\'.repeat(125),
    type: 'appPicker', required: true, description: '' }))
  const manifest = { preferences: raw, commands: [{ name: 'run' }] }
  const baseline = userRaycastPreferenceDefinitions(manifest, 'run')
  const room = Math.floor((65536 - Buffer.byteLength(JSON.stringify(baseline))) / raw.length)
  for (const entry of raw) entry.description = 'x'.repeat(room)
  const definitions = userRaycastPreferenceDefinitions(manifest, 'run')
  assert.ok(Buffer.byteLength(JSON.stringify(definitions)) <= 65536)
  assert.ok(Buffer.byteLength(JSON.stringify(definitions)) > 64 * 1024 - 256)
  const names = definitions.map(entry => entry.name), overrides = Object.fromEntries(names.map(name => [name, true]))
  const values = userRaycastPreferenceValues(definitions, overrides), invalidSaved = userRaycastInvalidPreferences(definitions, overrides)
  assert.equal(invalidSaved.length, 128)
  assert.deepEqual(values, {})
  const view = redactUserRaycastPreferences('legacy', { extensionId: 'large-fixture', digest, command: 'run', revision: 'b'.repeat(64), definitions, values, missingRequired: names, invalidSaved })
  assert.ok(Buffer.byteLength(JSON.stringify(view)) > 128 * 1024)
  assert.equal(view.missingRequired.length, 128)
  assert.equal(view.invalidSaved.length, 128)
})

test('redacted response rejects aggregate values above the 16 KiB value budget', () => {
  const definitions = Array.from({ length: 5 }, (_, index) => ({ name: `field-${index}`, kind: 'textfield', required: false, options: [] }))
  const values = Object.fromEntries(definitions.map(definition => [definition.name, 'x'.repeat(4096)]))
  assert.throws(() => snapshotUserRaycastPreferenceView({ id: 'legacy', digest, command: 'run', revision: null, definitions, values,
    passwords: [], missingRequired: [], invalidSaved: [] }))
})

test('preload snapshots preference requests before invoke and rejects identity or secret-bearing responses', async () => {
  const calls: Array<{ channel: string; request: any }> = [], gate = Promise.withResolvers<unknown>()
  const bridge = createLauncherPreloadBridge({ invoke: async (channel, request) => { calls.push({ channel, request }); return gate.promise } })
  const request: any = { id: 'legacy', digest, command: 'run' }
  const getting = bridge.userRaycastPreferencesGet(request)
  request.id = '../changed'
  assert.deepEqual(calls[0], { channel: USER_RAYCAST_PREFERENCE_IPC.get, request: { id: 'legacy', digest, command: 'run' } })
  assert.equal(Object.isFrozen(calls[0]!.request), true)
  gate.resolve({ ...({ id: 'other', digest, command: 'run', revision: null, definitions: [], values: {}, passwords: [], missingRequired: [], invalidSaved: [] }) })
  await assert.rejects(getting, /identity|invalid/i)

  const wrongCommand = createLauncherPreloadBridge({ invoke: async () => ({ id: 'legacy', digest, command: 'other', revision: null, definitions: [], values: {}, passwords: [], missingRequired: [], invalidSaved: [] }) })
  await assert.rejects(wrongCommand.userRaycastPreferencesGet({ id: 'legacy', digest, command: 'run' }), /identity|invalid/i)

  const secretBridge = createLauncherPreloadBridge({ invoke: async () => ({
    id: 'legacy', digest, command: 'run', revision: null,
    definitions: [{ name: 'token', kind: 'password', required: false, defaultValue: 'forbidden', options: [] }],
    values: {}, passwords: [], missingRequired: [], invalidSaved: [],
  }) })
  await assert.rejects(secretBridge.userRaycastPreferencesGet({ id: 'legacy', digest, command: 'run' }), /invalid|preference/i)
  const valuesBridge = createLauncherPreloadBridge({ invoke: async () => ({
    id: 'legacy', digest, command: 'run', revision: null,
    definitions: [{ name: 'token', kind: 'password', required: false, options: [] }],
    values: { token: 'forbidden' }, passwords: [], missingRequired: [], invalidSaved: [],
  }) })
  await assert.rejects(valuesBridge.userRaycastPreferencesGet({ id: 'legacy', digest, command: 'run' }), /invalid|preference/i)
})
