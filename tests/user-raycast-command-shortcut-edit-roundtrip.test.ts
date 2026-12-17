import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
// @ts-expect-error First-party production binding extractor.
import { rootSearchMainBindings } from '../scripts/user-raycast-root-search-proof.mjs'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { createLauncherCommandShortcutStore } from '../src/launcher-command-shortcut-store.ts'
import { createLauncherCommandShortcutRegistrations } from '../src/launcher-command-shortcut-registrations.ts'
import { projectUserRaycastCommandShortcutState } from '../src/user-raycast-command-shortcut-state.ts'
import { createUserRaycastLauncherSearch } from '../src/user-raycast-launcher-search.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { LAUNCHER_COMMAND_SHORTCUT_SETTING } from '../src/launcher-command-shortcuts.ts'
import { USER_RAYCAST_COMMAND_SHORTCUT_IPC } from '../src/user-raycast-command-shortcut-contract.ts'

const evaluate = (part: string, context: Record<string, unknown>): any => runInNewContext(
  ts.transpileModule(`(${rootSearchMainBindings(part)})`, { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText,
  context,
)
const owner = Object.freeze({ role: 'launcher' as const, webContentsId: 91 })

async function fixture(t: TestContext, options: { initial?: readonly { installationId: string; command: string; accelerator: string }[]; conflicts?: readonly string[] } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-command-shortcut-edit-roundtrip-'))
  const source = join(root, 'source'), marker = join(root, 'command-imported')
  let repository: LauncherPersistenceRepository | undefined
  let disposeIpc: (() => void) | undefined, registrations: ReturnType<typeof createLauncherCommandShortcutRegistrations> | undefined
  t.after(async () => {
    try { disposeIpc?.(); await registrations?.close(); await repository?.close() }
    finally { rmSync(root, { recursive: true, force: true }) }
  })
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'shortcut-edit-roundtrip', title: 'Shortcut Edit Roundtrip', commands: [
    { name: 'run', title: 'Run Fixture', mode: 'view' }, { name: 'later', title: 'Later Fixture', mode: 'no-view' },
  ] }))
  for (const command of ['run', 'later']) writeFileSync(join(source, `${command}.js`), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'must never be imported')`)
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const candidate = await catalog.prepare(source, 'run'), approved = await catalog.approve(candidate.digest)
  approved.install.enable(); await catalog.select(approved.id, candidate.digest)
  repository = await LauncherPersistenceRepository.open({ userDataPath: join(root, 'data'), secureStorageAvailable: false })
  if (options.initial) await repository.updateSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, options.initial)

  const keys = new Map<string, () => void>(), conflicts = new Set(options.conflicts ?? [])
  const globalShortcut = {
    isRegistered: (accelerator: string) => keys.has(accelerator),
    register: (accelerator: string, callback: () => void) => {
      if (conflicts.has(accelerator) || keys.has(accelerator)) return false
      keys.set(accelerator, callback); return true
    },
    unregister: (accelerator: string) => { keys.delete(accelerator) },
  }
  const context: Record<string, any> = {
    process: { platform: 'darwin' }, quitting: false, trustedRaycastDenyEffectsProofEnabled: false,
    launcherProofMode: { installedFirstUse: false }, userRaycastSourceBusy: false, userRaycast: {},
    userRaycastCatalog: catalog, userRaycastIconAssets: undefined, userRaycastRegistry: undefined,
    repository, LAUNCHER_COMMAND_SHORTCUT_SETTING, commandFallbacks: { read: () => [], write: () => { throw Error('shortcut edits must not write fallback choices') } },
    commandShortcutItemIds: new Set<string>(), commandShortcutRegistrations: undefined, commandShortcutIntents: undefined,
    commandSettingsOperations: {
      run: async (operation: () => Promise<void>) => await operation(),
      signal: () => new AbortController().signal,
      changed: () => context.syncCommandShortcuts(),
    },
    createLauncherCommandShortcutStore,
    createLauncherCommandShortcutRegistrations,
    execute: async () => undefined,
    projectUserRaycastCommandShortcutState,
    createLauncherCommandAliasStore: () => undefined,
    createLauncherCommandVisibilityStore: () => undefined,
    createLauncherCommandSettingsRetirement: () => undefined,
    createLauncherInstalledCommandVisibilityStore: () => undefined,
    createLauncherExtensionAppearanceStore: () => undefined,
    UserRaycastInstallSelection,
    globalShortcut, join, trustedCandidateRoot: root, canRegisterMacCommandShortcut: () => true,
    appendLog: () => undefined, destroyUserRaycastMenu: () => undefined,
    userRaycastRefresh: undefined,
    commandShortcutsAvailable: undefined,
    launcherOwnerGeneration: 4,
  }
  context.userRaycastSelection = { busy: false, preferencesOpen: false }
  context.commandShortcutsAvailable = evaluate('shortcut-available', context)
  registrations = evaluate('shortcut-registrations', context)
  context.commandShortcutRegistrations = registrations
  context.syncCommandShortcuts = evaluate('shortcut-sync', context)
  const provider = createUserRaycastLauncherSearch(() => catalog)
  const inventory = await provider.loadIndexedItems()
  context.commandShortcutItemIds = new Set(inventory.map(item => item.id))
  const selection = context.userRaycastSelection = evaluate('shortcut-selection-owner', context)
  context.launcherPersistentSetsSync = context.syncCommandShortcuts
  context.presentCommandShortcuts = evaluate('shortcut-status-projection', context)
  context.userRaycastRegistry = undefined
  const userRaycastState = context.userRaycastState = evaluate('shortcut-management-state', context)
  const commandShortcutUpdate = evaluate('shortcut-edit', context)

  const toHost = (value: unknown): any => value === undefined ? undefined : JSON.parse(JSON.stringify(value))
  const handlers = new Map<string, (...args: any[]) => any>(), event = Object.freeze({ sender: Object.freeze({ fixture: true }) })
  let ownerCurrent = true
  const guard = { assert: (actual: unknown, role?: string) => {
    if (!ownerCurrent || actual !== event || role !== 'launcher') throw Error('Fixture launcher owner expired')
    return owner
  } }
  disposeIpc = registerUserRaycastIpcHandlers({
    guard,
    ipcMain: { handle: (channel, handler) => { handlers.set(channel, handler) }, removeHandler: channel => { handlers.delete(channel) } },
    getState: async isCurrent => toHost(await userRaycastState(undefined, isCurrent)),
    choose: async () => undefined, sourcePrepare: async () => { throw Error('Unused source preparation') },
    sourceBuild: async () => await userRaycastState(), approve: async () => await userRaycastState(),
    mutate: () => { throw Error('Shortcut editing must not mutate the installation') },
    open: async () => { throw Error('Shortcut editing must not open a command') }, send: () => undefined, close: async () => undefined,
    commandShortcutUpdate: async (actual, request, isCurrent) => {
      assert.equal(actual, owner)
      return toHost(await commandShortcutUpdate(actual, request, isCurrent))
    },
  })
  const bridge = createLauncherPreloadBridge({ invoke: async (channel, ...args) => {
    const handler = handlers.get(channel)
    if (!handler) throw Error(`Unexpected test IPC ${channel}`)
    return await handler(event, ...args)
  } })
  context.syncCommandShortcuts()
  return {
    root, marker, catalog, candidate, approved, repository, selection, registrations, bridge, keys,
    context,
    setOwnerCurrent: (value: boolean) => { ownerCurrent = value },
    stored: () => repository!.getSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, []),
  }
}

test('the real selected editor persists a shortcut, confirms registration, and clears it without disturbing other choices', async t => {
  const f = await fixture(t)
  await f.repository.updateSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, [
    { installationId: 'b'.repeat(64), command: 'outside', accelerator: 'Command+Alt+O' },
    { installationId: f.approved.id, command: 'later', accelerator: 'Command+Alt+L' },
  ])
  const request = { id: f.approved.id, digest: f.candidate.digest, command: 'run', accelerator: 'Command+Alt+R', previousAccelerator: '' }
  const assigned = await f.bridge.userRaycastCommandShortcutUpdate(request)
  assert.equal(assigned.commandShortcuts?.find(row => row.command === 'run')?.status, 'registered')
  assert.deepEqual(f.stored(), [
    { installationId: 'b'.repeat(64), command: 'outside', accelerator: 'Command+Alt+O' },
    { installationId: f.approved.id, command: 'later', accelerator: 'Command+Alt+L' },
    { installationId: f.approved.id, command: 'run', accelerator: 'Command+Alt+R' },
  ])
  const cleared = await f.bridge.userRaycastCommandShortcutUpdate({ ...request, accelerator: '', previousAccelerator: 'Command+Alt+R' })
  assert.equal(cleared.commandShortcuts?.find(row => row.command === 'run')?.status, 'unassigned')
  assert.deepEqual(f.stored(), [
    { installationId: 'b'.repeat(64), command: 'outside', accelerator: 'Command+Alt+O' },
    { installationId: f.approved.id, command: 'later', accelerator: 'Command+Alt+L' },
  ])
  assert.equal(f.keys.has('Command+Alt+R'), false)
  assert.equal(f.selection.busy, false); assert.equal(f.catalog.selected().id, f.approved.id)
  assert.equal(existsSync(f.marker), false)
})

test('a Mac exclusive claim blocks a shared shortcut even when Electron would accept it', async t => {
  const f = await fixture(t)
  const accelerator = 'Control+Shift+J'
  const opened: unknown[] = []
  f.context.commandShortcutIntents = {
    revalidate: () => {},
    open: async (binding: unknown, isCurrent: () => boolean, signal: AbortSignal) => {
      opened.push({ binding, current: isCurrent(), aborted: signal.aborted })
    },
  }
  f.context.canRegisterMacCommandShortcut = (_path: string, key: string) => key !== accelerator
  const saved = await f.bridge.userRaycastCommandShortcutUpdate({
    id: f.approved.id, digest: f.candidate.digest, command: 'run', accelerator, previousAccelerator: '',
  })
  assert.equal(saved.commandShortcuts?.find(row => row.command === 'run')?.status, 'unavailable')
  assert.deepEqual(f.stored(), [{ installationId: f.approved.id, command: 'run', accelerator }])
  assert.equal(f.keys.has(accelerator), false)
  const reload = async () => (await f.bridge.userRaycastState()).commandShortcuts?.find(row => row.command === 'run')?.status
  assert.equal(await reload(), 'unavailable')
  f.context.canRegisterMacCommandShortcut = () => true
  assert.equal(await reload(), 'registered')
  const callback = f.keys.get(accelerator)
  assert.ok(callback)
  assert.equal(await reload(), 'registered')
  assert.equal(f.keys.get(accelerator), callback, 'reloading preserves a live registration')
  assert.deepEqual(opened, [], 'saving and retrying must not run the command')
  callback()
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.deepEqual(opened, [{
    binding: { installationId: f.approved.id, command: 'run', accelerator }, current: true, aborted: false,
  }])
  assert.deepEqual(f.stored(), [{ installationId: f.approved.id, command: 'run', accelerator }])
  assert.equal(existsSync(f.marker), false)
})

test('a conflicting system key keeps the saved shortcut unavailable and a disabled installation remains inactive', async t => {
  const conflicted = await fixture(t, { conflicts: ['Command+Alt+C'] })
  const request = { id: conflicted.approved.id, digest: conflicted.candidate.digest, command: 'run', accelerator: 'Command+Alt+C', previousAccelerator: '' }
  const result = await conflicted.bridge.userRaycastCommandShortcutUpdate(request)
  assert.equal(result.commandShortcuts?.find(row => row.command === 'run')?.status, 'unavailable')
  assert.deepEqual(conflicted.stored(), [{ installationId: conflicted.approved.id, command: 'run', accelerator: 'Command+Alt+C' }])
  assert.equal(existsSync(conflicted.marker), false)

  const disabled = await fixture(t)
  disabled.approved.install.disable()
  disabled.keys.clear()
  // The disabled command no longer appears in the launchable search inventory.
  // Clear Main's previously discovered availability before attempting registration.
  disabled.context.commandShortcutItemIds.clear()
  disabled.context.syncCommandShortcuts()
  const inactive = await disabled.bridge.userRaycastCommandShortcutUpdate({
    id: disabled.approved.id, digest: disabled.candidate.digest, command: 'run', accelerator: 'Command+Alt+D', previousAccelerator: '',
  })
  assert.equal(inactive.enabled, false)
  assert.equal(inactive.commandShortcuts?.find(row => row.command === 'run')?.status, 'inactive')
  assert.deepEqual(disabled.stored(), [{ installationId: disabled.approved.id, command: 'run', accelerator: 'Command+Alt+D' }])
  assert.equal(existsSync(disabled.marker), false)
})

test('stale edit, invalid digest, owner loss and failed persistence leave the saved namespace untouched', async t => {
  const f = await fixture(t)
  const original = [
    { installationId: 'c'.repeat(64), command: 'other', accelerator: 'Command+Alt+X' },
    { installationId: f.approved.id, command: 'run', accelerator: 'Command+Alt+R' },
  ]
  await f.repository.updateSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, original)
  const base = { id: f.approved.id, digest: f.candidate.digest, command: 'run', accelerator: 'Command+Alt+S', previousAccelerator: 'Command+Alt+R' }
  await assert.rejects(f.bridge.userRaycastCommandShortcutUpdate({ ...base, previousAccelerator: '' }), /changed|reload/i)
  await assert.rejects(f.bridge.userRaycastCommandShortcutUpdate({ ...base, digest: 'd'.repeat(64) }), /changed|reload/i)
  f.setOwnerCurrent(false)
  await assert.rejects(f.bridge.userRaycastCommandShortcutUpdate(base), /confirm|owner/i)
  f.setOwnerCurrent(true)
  const repository = f.repository as LauncherPersistenceRepository
  const originalUpdate = repository.updateSetting.bind(repository)
  repository.updateSetting = async (...args: Parameters<LauncherPersistenceRepository['updateSetting']>) => {
    if (args[0] === LAUNCHER_COMMAND_SHORTCUT_SETTING) throw Error('private settings file path')
    return await originalUpdate(...args)
  }
  await assert.rejects(f.bridge.userRaycastCommandShortcutUpdate(base), /shortcut|reload|confirm/i)
  assert.deepEqual(f.stored(), original)
  assert.equal(existsSync(f.marker), false)
})

test('a saved orphan remains visible for removal and clearing it drops only that exact record', async t => {
  const f = await fixture(t)
  const orphan = { installationId: f.approved.id, command: 'removed', accelerator: 'Command+Alt+M' }
  await f.repository.updateSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, [orphan, { installationId: 'b'.repeat(64), command: 'other', accelerator: 'Command+Alt+O' }])
  const state = await f.bridge.userRaycastState()
  assert.deepEqual(state.commandShortcuts?.find(row => row.command === 'removed'), {
    command: 'removed', title: 'removed', accelerator: 'Command+Alt+M', canAssign: false, status: 'inactive',
  })
  await assert.rejects(f.bridge.userRaycastCommandShortcutUpdate({
    id: f.approved.id, digest: f.candidate.digest, command: 'removed', accelerator: 'Command+Alt+N', previousAccelerator: 'Command+Alt+M',
  }))
  await f.bridge.userRaycastCommandShortcutUpdate({
    id: f.approved.id, digest: f.candidate.digest, command: 'removed', accelerator: '', previousAccelerator: 'Command+Alt+M',
  })
  assert.deepEqual(f.stored(), [{ installationId: 'b'.repeat(64), command: 'other', accelerator: 'Command+Alt+O' }])
  assert.equal(existsSync(f.marker), false)
})
