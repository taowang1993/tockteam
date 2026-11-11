import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { runInNewContext } from 'node:vm'
import { test, type TestContext } from 'node:test'
import ts from 'typescript'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
import { isUserRaycastStatus, USER_RAYCAST_IPC, type UserRaycastStatus } from '../src/user-raycast-contract.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { createLauncherIpcGuard, createLauncherUrlPolicy } from '../src/launcher-security.ts'
import { createLauncherCommandShortcutStore } from '../src/launcher-command-shortcut-store.ts'
import { createLauncherCommandAliasStore } from '../src/launcher-command-alias-store.ts'
import { createLauncherCommandVisibilityStore } from '../src/launcher-command-visibility-store.ts'
import { createLauncherCommandSettingsRetirement } from '../src/launcher-command-settings-retirement.ts'
import { createLauncherInstalledCommandVisibilityStore } from '../src/launcher-installed-command-visibility-store.ts'
import { createLauncherCommandFallbackStore } from '../src/launcher-command-fallback-store.ts'
import { createLauncherExtensionAppearanceStore } from '../src/launcher-extension-appearance-store.ts'
import { projectUserRaycastCommandShortcutState } from '../src/user-raycast-command-shortcut-state.ts'
import { LAUNCHER_COMMAND_SHORTCUT_SETTING } from '../src/launcher-command-shortcuts.ts'
import type { LauncherCommandShortcutRegistration } from '../src/launcher-command-shortcut-registrations.ts'
import { createLauncherCoreSearch } from '../src/launcher-core-search.ts'
import { createUserRaycastLauncherSearch } from '../src/user-raycast-launcher-search.ts'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise<void>(resolve => setImmediate(resolve))

function productionBindings() {
  const source = ts.createSourceFile('main.ts', readFileSync(resolve('src/main.ts'), 'utf8'), ts.ScriptTarget.ES2024, true)
  const constructors = new Map<string, string[]>(), callbacks = new Map<string, string>(), states: string[] = [], restores: string[] = [], presentations: string[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isFunctionDeclaration(node) && node.name?.getText(source) === 'restoreUserRaycastMenus') restores.push(node.getText(source))
    if (ts.isNewExpression(node) && ['UserRaycastInstallCatalog', 'UserRaycastInstallSelection', 'UserRaycastCommandOwner'].includes(node.expression.getText(source))) {
      const name = node.expression.getText(source), values = constructors.get(name) ?? []; values.push(node.getText(source)); constructors.set(name, values)
    }
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'rescan') callbacks.set('rescan', node.initializer!.getText(source))
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'userRaycastState') states.push(node.initializer!.getText(source))
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'presentCommandShortcuts') presentations.push(node.initializer!.getText(source))
    if (ts.isCallExpression(node) && node.expression.getText(source) === 'registerUserRaycastIpcHandlers') {
      for (const property of (node.arguments[0] as ts.ObjectLiteralExpression).properties) if (ts.isPropertyAssignment(property)) callbacks.set(property.name.getText(source), property.initializer.getText(source))
    }
    if (ts.isCallExpression(node) && node.expression.getText(source) === 'registerLauncherIpcHandlers') {
      for (const property of (node.arguments[0] as ts.ObjectLiteralExpression).properties) if (ts.isPropertyAssignment(property) && property.name.getText(source) === 'search') callbacks.set('rootSearch', property.initializer.getText(source))
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  for (const name of ['UserRaycastInstallCatalog', 'UserRaycastInstallSelection', 'UserRaycastCommandOwner']) assert.equal(constructors.get(name)?.length, 1, `Production Main does not own exactly one ${name}`)
  assert.equal(states.length, 1); assert.equal(restores.length, 1); assert.equal(presentations.length, 1)
  return { catalog: constructors.get('UserRaycastInstallCatalog')![0]!, selection: constructors.get('UserRaycastInstallSelection')![0]!, owner: constructors.get('UserRaycastCommandOwner')![0]!, state: states[0]!, restore: restores[0]!, presentation: presentations[0]!, callbacks }
}
function fixture(t: TestContext) {
  const binding = productionBindings(), root = mkdtempSync(join(tmpdir(), 'tockteam-installation-main-')), launcher = join(root, 'launcher'), marker = join(root, 'executed')
  mkdirSync(launcher); t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = (name: string) => { const path = join(root, name); mkdirSync(path); writeFileSync(join(path, 'package.json'), JSON.stringify({ name, author: name + ' Author', title: name, commands: [{ name: 'run', mode: 'view' }] })); writeFileSync(join(path, 'run.js'), `require('node:fs').writeFileSync(${JSON.stringify(marker)},'Never import metadata')`); return path }
  const firstSource = source('first-extension'), secondSource = source('second-extension'), legacy = new UserRaycastInstall(join(launcher, 'user-raycast-install')), first = legacy.prepare(firstSource)
  legacy.approve(first.digest); legacy.enable(); const privatePath = legacy.statePath(first.extensionId); writeFileSync(privatePath, '{"Keep":"Legacy State"}')
  const settings = new Map<string, unknown>()
  const repository = {
    getSetting<T>(key: string, fallback: T): T { return (settings.has(key) ? settings.get(key) : fallback) as T },
    async updateSetting(key: string, value: unknown) { settings.set(key, value) },
  }
  const commandSettingsOperations = { run: async (operation: () => Promise<void>) => operation(), signal: () => new AbortController().signal, changed: () => {} }
  const commandFallbacks = createLauncherCommandFallbackStore(repository as any, commandSettingsOperations)
  const syncCommandShortcuts = () => {}
  let closes = 0, current = true, chooseCount = 0, reply = async (_options: any) => ({ response: 0 }), stop = async () => {}
  const owner = { webContentsId: 31 }, window = { isDestroyed: () => !current, webContents: { id: 31, isDestroyed: () => !current, send: () => {} } }, warnings: any[] = [], starts: unknown[] = []
  const dialog = { showOpenDialog: async () => { chooseCount++; return { canceled: false, filePaths: [secondSource] } }, showMessageBox: async (actual: unknown, options: any) => { assert.equal(actual, window); warnings.push(options); return reply(options) } }
  const context = { join, UserRaycastInstallCatalog, UserRaycastInstallSelection, UserRaycastCommandOwner: class { constructor(options: object) { return options } },
    repository, commandSettingsOperations, commandFallbacks, syncCommandShortcuts, clearCommandShortcutAvailability: () => {},
    runLauncherSettingsOperation: (operation: () => Promise<void>) => operation(), launcherInvalidationController: new AbortController(),
    launcherPersistentSetsSync: () => {}, commandShortcutRegistrations: { states: (): readonly LauncherCommandShortcutRegistration[] => [] }, projectUserRaycastCommandShortcutState,
    presentCommandShortcuts: undefined as ((state: UserRaycastStatus) => UserRaycastStatus) | undefined, commandShortcutInventoryRevision: {},
    LAUNCHER_COMMAND_SHORTCUT_SETTING, USER_RAYCAST_IPC,
    createLauncherCommandShortcutStore, createLauncherCommandAliasStore, createLauncherCommandVisibilityStore,
    createLauncherCommandSettingsRetirement, createLauncherInstalledCommandVisibilityStore, createLauncherExtensionAppearanceStore,
    app: { getPath: (name: string) => { assert.equal(name, 'userData'); return root } }, quitting: false, launcherOwnerGeneration: 0, trustedRaycastDenyEffectsProofEnabled: false, userRaycastSourceBusy: false, userRaycastRegistry: undefined,
    userRaycastCatalog: undefined as UserRaycastInstallCatalog | undefined, userRaycastSelection: undefined as UserRaycastInstallSelection | undefined,
    userRaycastState: undefined as ((snapshot?: UserRaycastStatus, isCurrent?: () => boolean) => Promise<UserRaycastStatus>) | undefined,
    userRaycast: { busy: false, menuActive: false, close: async () => { closes++; await stop() }, start: async (...args: unknown[]) => { starts.push(args) } },
    BrowserWindow: { getAllWindows: () => current ? [window] : [] }, destroyUserRaycastMenu: () => {}, userRaycastDesktopMenu: undefined as { restore: (current?: () => boolean) => Promise<boolean> } | undefined,
    restoreUserRaycastMenus: undefined as (() => Promise<void>) | undefined, userRaycastRefresh: undefined as { sync: () => void } | undefined, appendLog: () => {}, rescan: async () => {},
    userRaycastMutationReady: Promise.resolve(), launcherOwnerReady: Promise.resolve(),
    pendingRefreshSearchGeneration: undefined as number | undefined,
    launcherRescan: undefined as ((owner?: unknown, preserveSignal?: AbortSignal, reason?: string) => Promise<unknown>) | undefined,
    invalidateAllLauncherProviders: (_reason: string) => new AbortController().signal, coreSearch: undefined as ReturnType<typeof createLauncherCoreSearch> | undefined,
    launcherSurfaceSettings: () => ({ fuzziness: 0.5, maxSearchResultItems: 10, searchEngineId: 'fuzzysort' as const }),
    dialog, showDesktopOpenDialog: dialog.showOpenDialog, showDesktopMessageBox: dialog.showMessageBox,
  }
  const evaluate = (value: string): any => runInNewContext(ts.transpileModule(`(${value})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, Object.assign(context, { Error }))
  context.presentCommandShortcuts = evaluate(binding.presentation)
  context.restoreUserRaycastMenus = evaluate(binding.restore)
  const catalog = evaluate(binding.catalog) as UserRaycastInstallCatalog; context.userRaycastCatalog = catalog
  const selection = evaluate(binding.selection) as UserRaycastInstallSelection; context.userRaycastSelection = selection
  const state = evaluate(binding.state) as (snapshot?: UserRaycastStatus, isCurrent?: () => boolean) => Promise<UserRaycastStatus>; context.userRaycastState = state
  const call = (name: string) => { const code = binding.callbacks.get(name); assert.ok(code, `Missing production ${name} callback`); return evaluate(code) }
  const approve = (digest: string) => call('approve')(owner, digest, () => current) as Promise<UserRaycastStatus>
  return { root, marker, legacy, first, secondSource, privatePath, catalog, selection, state, owner, window, warnings, starts, context, call, approve,
    ownerOptions: () => evaluate(binding.owner), closes: () => closes, chooseCount: () => chooseCount, loseOwner: () => { current = false }, stop: (fn: () => Promise<void>) => { stop = fn }, reply: (fn: (options: any) => Promise<{ response: number }>) => { reply = fn } }
}

test('Main waits for current menu restoration before reconciling refresh work', async t => {
  const f = fixture(t), pending = Promise.withResolvers<boolean>()
  let syncs = 0
  f.context.userRaycastDesktopMenu = { restore: () => pending.promise }
  f.context.userRaycastRefresh = { sync: () => { syncs++ } }
  try {
    f.context.restoreUserRaycastMenus!()
    assert.equal(syncs, 0, 'Pending restoration must finish before its refresh reconciliation')
  } finally {
    pending.resolve(true)
    await new Promise<void>(resolve => setImmediate(resolve))
  }
  assert.equal(syncs, 1)
})

for (const reason of ['quit', 'menu replaced', 'refresh replaced', 'catalog replaced'] as const) test(`Main ignores an old restoration after ${reason}`, async t => {
  const f = fixture(t), pending = Promise.withResolvers<boolean>()
  let syncs = 0
  f.context.userRaycastDesktopMenu = { restore: () => pending.promise }
  f.context.userRaycastRefresh = { sync: () => { syncs++ } }
  f.context.restoreUserRaycastMenus!()
  if (reason === 'quit') f.context.quitting = true
  else if (reason === 'menu replaced') f.context.userRaycastDesktopMenu = { restore: async () => true }
  else if (reason === 'refresh replaced') f.context.userRaycastRefresh = { sync: () => { syncs++ } }
  else f.context.userRaycastCatalog = new UserRaycastInstallCatalog({ root: join(f.root, 'replacement-catalog'), legacyRoot: join(f.root, 'replacement-legacy') })
  pending.resolve(true)
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(syncs, 0)
})

test('approval can restore inert saved menus while its source rescan is still pending', async t => {
  const f = fixture(t), rescanning = Promise.withResolvers<void>(), release = Promise.withResolvers<void>(), currentStates: boolean[] = []
  const candidate = await f.catalog.prepare(f.secondSource)
  let syncs = 0
  f.context.userRaycastDesktopMenu = { restore: async current => {
    await new Promise<void>(resolve => setImmediate(resolve))
    const active = current?.() !== false; currentStates.push(active); return active
  } }
  f.context.userRaycastRefresh = { sync: () => { syncs++ } }
  f.context.rescan = async () => { rescanning.resolve(); await release.promise }
  const approving = f.approve(candidate.digest)
  try {
    await rescanning.promise
    assert.equal(f.context.userRaycastSourceBusy, true)
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.deepEqual(currentStates, [true], 'A transient approval lock is not retirement of the Host menu owner')
    assert.equal(syncs, 1)
  } finally { release.resolve(); await approving }
  assert.equal(f.context.userRaycastSourceBusy, false)
  assert.equal(existsSync(f.marker), false)
})

test('Main handles a rejected restoration without leaving an unobserved promise', async t => {
  const f = fixture(t), pending = Promise.withResolvers<boolean>(), logs: unknown[] = []
  let syncs = 0
  f.context.userRaycastDesktopMenu = { restore: () => pending.promise }
  f.context.userRaycastRefresh = { sync: () => { syncs++ } }
  Object.assign(f.context, { appendLog: (...args: unknown[]) => logs.push(args) })
  f.context.restoreUserRaycastMenus!()
  pending.reject(new Error('Fixture discovery failed'))
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(logs.length, 1)
  assert.equal(syncs, 1)
})

test('Main leaves a superseded restoration out of refresh reconciliation', async t => {
  const f = fixture(t)
  let syncs = 0
  f.context.userRaycastDesktopMenu = { restore: async () => false }
  f.context.userRaycastRefresh = { sync: () => { syncs++ } }
  f.context.restoreUserRaycastMenus!()
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(syncs, 0)
})

test('production Main prepares and separately approves independent installs while preserving the unsuffixed legacy capsule', async t => {
  const f = fixture(t), before = readFileSync(f.privatePath)
  assert.equal((await f.state()).selectedId, 'legacy'); assert.equal(isUserRaycastStatus(await f.state()), true)
  const chosen = await f.call('choose')(f.owner)
  assert.equal(chosen.extensionId, 'second-extension'); assert.equal((await f.state()).candidate!.digest, chosen.digest); assert.equal((await f.state()).digest, f.first.digest)
  const applied = await f.approve(chosen.digest)
  assert.notEqual(applied.selectedId, 'legacy'); assert.equal(applied.enabled, false); assert.equal(applied.installations?.length, 2)
  assert.match(f.warnings[0].detail, /account|sandbox/); assert.equal(f.legacy.status().digest, f.first.digest); assert.equal(f.legacy.status().enabled, true)
  await f.call('select')(f.owner, { id: 'legacy', digest: f.first.digest })
  assert.equal((await f.state()).selectedId, 'legacy'); assert.equal(f.closes(), 1); assert.deepEqual(readFileSync(f.privatePath), before); assert.equal(existsSync(f.marker), false)
})

test('Main can return an already authenticated operation snapshot without rescanning unrelated mutable bundle bytes', async t => {
  const f = fixture(t), snapshot = await f.state()
  writeFileSync(join(f.root, 'launcher', 'user-raycast-install', 'current', 'run.js'), 'Changed after the operation snapshot')
  assert.equal(f.legacy.status().installed, false)
  assert.deepEqual(await f.state(snapshot), snapshot); assert.equal((await f.state()).installed, false)
  assert.equal(existsSync(f.marker), false)
})

test('authenticated operation data can receive current shortcut presentation without re-reading changed bundle bytes', async t => {
  const f = fixture(t)
  await f.context.repository.updateSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, [{ installationId: 'legacy', command: 'run', accelerator: 'Command+J' }])
  const snapshot = await f.state()
  assert.equal(snapshot.commandShortcuts?.[0]?.status, 'unavailable')
  writeFileSync(join(f.root, 'launcher', 'user-raycast-install', 'current', 'run.js'), 'Changed after authentication')
  f.context.commandShortcutRegistrations.states = () => [{ installationId: 'legacy', command: 'run', accelerator: 'Command+J', status: 'registered' }]
  const next = await f.state(snapshot)
  assert.equal(next.installed, true)
  assert.equal(next.digest, snapshot.digest)
  assert.equal(next.commandShortcuts?.[0]?.status, 'registered')
  assert.equal(snapshot.commandShortcuts?.[0]?.status, 'unavailable')
  assert.equal((await f.state()).installed, false)
  assert.equal(existsSync(f.marker), false)
})

for (const reason of ['owner', 'quit', 'document'] as const) test(`production Main cancels a Settings read after ${reason} retirement`, async t => {
  const f = fixture(t), before = readFileSync(f.privatePath)
  let current = true
  const scheduled = setImmediate(() => { if (reason === 'quit') f.context.quitting = true; else if (reason === 'document') f.context.launcherOwnerGeneration++; else current = false })
  try { await assert.rejects(f.call('getState')(() => current), /current|owner changed/i) }
  finally { clearImmediate(scheduled) }
  assert.equal(f.legacy.status().enabled, true)
  assert.deepEqual(readFileSync(f.privatePath), before)
  assert.equal(f.closes(), 0); assert.deepEqual(f.starts, []); assert.equal(existsSync(f.marker), false)
})

for (const operation of ['select', 'mutate'] as const) test(`production ${operation} cannot return Settings state to a replaced document`, async t => {
  const f = fixture(t), before = readFileSync(f.privatePath), request = { id: 'legacy', digest: f.first.digest }
  const reading = operation === 'select' ? f.call('select')(f.owner, request) : f.call('mutate')('enable', request, f.owner)
  void reading.catch(() => {})
  const scheduled = setImmediate(() => { f.context.launcherOwnerGeneration++ })
  try { await assert.rejects(reading, /current|owner changed/i) }
  finally { clearImmediate(scheduled) }
  assert.equal(f.legacy.status().enabled, true); assert.deepEqual(readFileSync(f.privatePath), before)
  assert.equal(f.closes(), 0); assert.deepEqual(f.starts, []); assert.equal(existsSync(f.marker), false)
})

for (const operation of ['select', 'mutate'] as const) test(`document retirement during production ${operation} teardown prevents its write`, async t => {
  const f = fixture(t), before = readFileSync(f.privatePath)
  if (operation === 'select') {
    const pending = await f.catalog.prepare(f.secondSource)
    await f.catalog.approve(pending.digest)
  }
  const selected = f.catalog.selected(), enabled = selected.install.status().enabled
  f.stop(async () => { f.context.launcherOwnerGeneration++ })
  const changing = operation === 'select' ? f.call('select')(f.owner, { id: 'legacy', digest: f.first.digest })
    : f.call('mutate')('disable', { id: 'legacy', digest: f.first.digest }, f.owner)
  await assert.rejects(changing, /current|owner changed/i)
  assert.equal(f.catalog.selected().id, selected.id); assert.equal(selected.install.status().enabled, enabled)
  assert.deepEqual(readFileSync(f.privatePath), before); assert.equal(f.closes(), 1)
  assert.deepEqual(f.starts, []); assert.equal(existsSync(f.marker), false)
})

test('production mutation finishes its search refresh but rejects a response to a retired document', async t => {
  const f = fixture(t), before = readFileSync(f.privatePath), entered = Promise.withResolvers<void>(), gate = Promise.withResolvers<void>()
  let refreshed = false
  f.context.rescan = async () => { entered.resolve(); await gate.promise; refreshed = true }
  const changing = f.call('mutate')('disable', { id: 'legacy', digest: f.first.digest }, f.owner)
  void changing.catch(() => {})
  try {
    await entered.promise
    assert.equal(f.legacy.status().enabled, false, 'The approved change completed before search refresh')
    f.context.launcherOwnerGeneration++
    gate.resolve()
    await assert.rejects(changing, /current|owner changed/i)
    assert.equal(refreshed, true, 'Search refresh must finish even after the document retires')
  } finally { gate.resolve() }
  assert.equal(f.legacy.status().enabled, false); assert.deepEqual(readFileSync(f.privatePath), before)
  assert.equal(f.closes(), 1); assert.deepEqual(f.starts, []); assert.equal(existsSync(f.marker), false)
})

test('held native install approval locks competing selection, management and launch without consuming the candidate', async t => {
  const f = fixture(t), chosen = await f.call('choose')(f.owner), gate = Promise.withResolvers<{ response: number }>()
  f.reply(() => gate.promise)
  const pending = f.approve(chosen.digest)
  await assert.rejects(f.call('select')(f.owner, { id: 'legacy', digest: f.first.digest }), /busy/)
  await assert.rejects(f.call('mutate')('disable', { id: 'legacy', digest: f.first.digest }, f.owner), /busy/)
  await assert.rejects(f.call('open')(f.owner, { installationId: 'legacy', digest: f.first.digest, arguments: {} }), /busy/)
  gate.resolve({ response: 1 }); await assert.rejects(pending, /canceled|changed/)
  assert.equal(f.context.userRaycastSourceBusy, false); assert.equal((await f.state()).selectedId, 'legacy'); assert.equal((await f.state()).candidate!.digest, chosen.digest)
  assert.equal(f.legacy.status().enabled, true); assert.deepEqual(f.starts, []); assert.equal(existsSync(f.marker), false)
})

test('a late install approval cannot commit after its Launcher document retires', async t => {
  for (const retirement of ['new frame', 'same-frame reload'] as const) await t.test(retirement, async t => {
    const f = fixture(t), chosen = await f.call('choose')(f.owner)
    const before = readFileSync(f.privatePath), entered = Promise.withResolvers<void>()
    const decision = Promise.withResolvers<{ response: number }>()
    const urlPolicy = createLauncherUrlPolicy({ launcherHtmlPath: join(f.root, 'launcher.html') })
    const session = {}, url = urlPolicy.entryUrl, frame = { url }
    const contents = Object.assign(f.window.webContents, { session, getURL: () => url, mainFrame: frame })
    const window = Object.assign(f.window, { webContents: contents })
    const guard = createLauncherIpcGuard({ launcherSession: session, urlPolicy,
      resolveWindow: sender => sender === contents ? window : null, roleOf: () => 'launcher',
    })
    const handlers = new Map<string, (...args: any[]) => any>()
    t.after(registerUserRaycastIpcHandlers({
      guard, ipcMain: { handle: (channel, handler) => handlers.set(channel, handler), removeHandler: channel => handlers.delete(channel) },
      getState: f.call('getState'), choose: f.call('choose'), sourcePrepare: f.call('sourcePrepare'), sourceBuild: f.call('sourceBuild'),
      approve: f.call('approve'), mutate: f.call('mutate'), open: f.call('open'), send: () => {}, close: async () => {},
    }))
    f.reply(() => { entered.resolve(); return decision.promise })
    const approve = handlers.get(USER_RAYCAST_IPC.approve)!, request = { digest: chosen.digest }
    const oldEvent = { sender: contents, senderFrame: frame }
    const outcome = approve(oldEvent, request).then((value: unknown) => ({ value }), (error: unknown) => ({ error }))
    try {
      await Promise.race([entered.promise, outcome.then(() => assert.fail('Approval did not reach its dialog'))])
      if (retirement === 'new frame') contents.mainFrame = { url }
      else f.context.launcherOwnerGeneration++
      assert.equal(window.isDestroyed(), false)
      decision.resolve({ response: 0 })
      const result = await outcome
      assert.equal(f.catalog.selected().id, 'legacy', 'A retired document must leave the installed selection untouched')
      assert.equal(f.catalog.pending()?.digest, chosen.digest, 'The candidate must remain available for a fresh approval')
      assert.ok('error' in result, 'The retired request must reject')
      assert.match(String(result.error), /approval|IPC outside the main frame/)
      assert.equal(f.context.userRaycastSourceBusy, false)
      assert.equal(f.warnings.length, 1)

      f.reply(async () => ({ response: 0 }))
      const current = await approve({ sender: contents, senderFrame: contents.mainFrame }, request)
      assert.equal(current.digest, chosen.digest)
      assert.equal(current.enabled, false)
      assert.equal(f.warnings.length, 2)
      assert.deepEqual(readFileSync(f.privatePath), before)
      assert.deepEqual(f.starts, [])
      assert.equal(existsSync(f.marker), false)
    } finally { decision.resolve({ response: 1 }) }
  })
})

test('production selection and mutation drain failures retain the active identity and data', async t => {
  const f = fixture(t), chosen = await f.call('choose')(f.owner), applied = await f.approve(chosen.digest)
  f.stop(async () => { throw new Error('Controlled group stop failed') })
  await assert.rejects(f.call('select')(f.owner, { id: 'legacy', digest: f.first.digest }), /stop failed/)
  assert.equal((await f.state()).selectedId, applied.selectedId)
  await assert.rejects(f.call('mutate')('remove', { id: applied.selectedId, digest: chosen.digest }, f.owner), /stop failed/)
  assert.equal((await f.state()).installed, true); assert.equal(f.legacy.status().enabled, true)
  f.stop(async () => {}); await f.call('select')(f.owner, { id: 'legacy', digest: f.first.digest })
  await f.call('mutate')('disable', { id: 'legacy', digest: f.first.digest }, f.owner)
  assert.equal(f.legacy.status().enabled, false); assert.equal(readFileSync(f.privatePath, 'utf8'), '{"Keep":"Legacy State"}')
})

test('private metadata-directory faults preserve selected and unrelated installation management through production Main and IPC', async t => {
  for (const nonselected of [false, true]) await t.test(nonselected ? 'fault in another installation' : 'fault in selected installation', async t => {
    const f = fixture(t), original = readFileSync(f.privatePath)
    if (nonselected) { const chosen = await f.call('choose')(f.owner); await f.approve(chosen.digest); f.selection.install.enable() }
    const selected = f.catalog.selected(), digest = selected.install.status().digest, stateDirectory = join(f.root, 'launcher', 'user-raycast-install', 'state'), preserved = join(f.root, 'preserved-state')
    renameSync(stateDirectory, preserved); writeFileSync(stateDirectory, 'Private Fault Fixture')
    const handlers = new Map<string, (...args: any[]) => any>(), event = {}, dispose = registerUserRaycastIpcHandlers({
      guard: { assert: (actual: unknown) => { assert.equal(actual, event); return { role: 'launcher', ...f.owner } } } as any,
      ipcMain: { handle: (name: string, callback: (...args: any[]) => any) => handlers.set(name, callback), removeHandler: (name: string) => handlers.delete(name) } as any,
      getState: f.call('getState'), choose: f.call('choose'), sourcePrepare: f.call('sourcePrepare'), sourceBuild: f.call('sourceBuild'), approve: f.call('approve'), select: f.call('select'), mutate: f.call('mutate'), open: f.call('open'), send: async () => {}, close: async () => {},
    }); t.after(dispose)
    const state = await handlers.get(USER_RAYCAST_IPC.state)!(event)
    assert.equal(isUserRaycastStatus(state), true); assert.equal(state.installations.length, nonselected ? 2 : 1); assert.equal(state.selectedId, selected.id)
    if (nonselected) assert.equal(state.launchError, undefined)
    else assert.equal(state.launchError, 'Command details could not be read. Review this installation.')
    await handlers.get(USER_RAYCAST_IPC.mutate)!(event, { action: 'disable', id: selected.id, digest }); assert.equal(selected.install.status().enabled, false)
    assert.equal(readFileSync(stateDirectory, 'utf8'), 'Private Fault Fixture')
    await handlers.get(USER_RAYCAST_IPC.mutate)!(event, { action: 'remove', id: selected.id, digest }); assert.equal(selected.install.status().installed, false)
    if (nonselected) { assert.equal(f.legacy.status().enabled, true); assert.equal(readFileSync(stateDirectory, 'utf8'), 'Private Fault Fixture') }
    assert.deepEqual(readFileSync(join(preserved, f.first.extensionId + '.json')), original); assert.equal(existsSync(f.marker), false)
  })
})

test('production cross-extension consent is fresh, default-cancel and displays only exact Host-owned identities', async t => {
  const f = fixture(t), options = f.ownerOptions(), controller = new AbortController()
  assert.equal(typeof options.approveLaunch, 'function', 'Production Main has no fresh inter-extension permission provider')
  const approval = { source: { extensionId: 'first-extension', ownerOrAuthorName: 'First Author', command: 'run', digest: f.first.digest, sessionId: 'source-session' }, target: { extensionId: 'second-extension', ownerOrAuthorName: 'Second Author', title: 'Second Command', command: 'run', digest: 'b'.repeat(64), mode: 'view', launchType: 'userInitiated' }, arguments: { secret: 'Never Put Private Inputs in a Dialog' } }
  f.reply(async () => ({ response: 1 }))
  assert.equal(await options.approveLaunch(f.owner, approval, () => true, controller.signal), false)
  f.reply(async () => ({ response: 0 }))
  assert.equal(await options.approveLaunch(f.owner, approval, () => true, controller.signal), true)
  assert.equal(f.warnings.length, 2)
  for (const warning of f.warnings) {
    assert.equal(warning.defaultId, 1); assert.equal(warning.cancelId, 1); assert.deepEqual(Array.from(warning.buttons), ['Allow Once', 'Cancel'])
    assert.equal(warning.signal, controller.signal); assert.match(warning.detail, /First Author.*first-extension/); assert.match(warning.detail, /Second Author.*second-extension/)
    assert.ok(warning.detail.includes(f.first.digest) && warning.detail.includes('b'.repeat(64))); assert.doesNotMatch(warning.detail, /Never Put Private Inputs|source-session/)
  }
})

test('late, aborted or missing-owner permission grants are denied and never reuse an earlier decision', async t => {
  const f = fixture(t), options = f.ownerOptions(), gate = Promise.withResolvers<{ response: number }>(), controller = new AbortController(); let current = true
  assert.equal(typeof options.approveLaunch, 'function')
  const approval = { source: { extensionId: 'first-extension', command: 'run', digest: f.first.digest, sessionId: 'source-session' }, target: { extensionId: 'second-extension', title: 'Target', command: 'run', digest: 'b'.repeat(64), mode: 'no-view', launchType: 'background' } }
  f.reply(() => gate.promise)
  const held = options.approveLaunch(f.owner, approval, () => current, controller.signal)
  current = false; gate.resolve({ response: 0 }); assert.equal(await held, false)
  const count = f.warnings.length; controller.abort()
  assert.equal(await options.approveLaunch(f.owner, approval, () => true, controller.signal), false); assert.equal(f.warnings.length, count)
  f.loseOwner(); assert.equal(await options.approveLaunch(f.owner, approval, () => true, new AbortController().signal), false); assert.equal(f.warnings.length, count)
})

test('production owner resolves exact installed namespaces and captures the newly selected install instead of legacy', async t => {
  const f = fixture(t), chosen = await f.call('choose')(f.owner), applied = await f.approve(chosen.digest), options = f.ownerOptions()
  assert.equal(options.install.status().digest, chosen.digest)
  assert.equal(options.resolveInstall({ extensionName: 'first-extension', ownerOrAuthorName: 'first-extension Author' }).status().digest, f.first.digest)
  assert.equal(options.resolveInstall({ extensionName: 'first-extension', ownerOrAuthorName: 'Wrong Author' }), undefined)
  const request = { id: 'legacy', digest: f.first.digest }; await f.call('select')(f.owner, request)
  assert.equal(options.install.runtimeDir(), f.legacy.runtimeDir()); assert.notEqual(applied.selectedId, 'legacy'); assert.equal(existsSync(f.marker), false)
})

for (const navigation of ['button', 'Escape', 'Backspace'] as const) test(`root search after early Back waits for Enable indexing (${navigation})`, async t => {
  const f = fixture(t), request = { id: 'legacy', digest: f.first.digest }, original = readFileSync(f.privatePath)
  await f.call('mutate')('disable', request, f.owner)
  const installedSearch = createUserRaycastLauncherSearch(() => f.catalog)
  const core = createLauncherCoreSearch({ loadIndexedItems: signal => installedSearch.loadIndexedItems(signal), platform: 'macOS' })
  t.after(async () => await core.close())
  await core.rescan()
  assert.equal((await core.search('run', f.context.launcherSurfaceSettings())).sections.flatMap(section => section.items).length, 0)
  f.context.coreSearch = core
  const entered = Promise.withResolvers<void>(), release = Promise.withResolvers<void>()
  f.context.rescan = async () => { entered.resolve(); await release.promise; await core.rescan() }
  const initialState = await f.state()
  assert.equal(initialState.installed, true); assert.equal(initialState.enabled, false)
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let enabling: Promise<UserRaycastStatus> | undefined, searching: ReturnType<typeof core.search> | undefined, replied = false, closes = 0
  const bridge = {
    userRaycastState: async () => initialState,
    userRaycastMutate: (action: string, selection: unknown) => enabling = f.call('mutate')(action, selection, f.owner),
    userRaycastClose: async () => { closes++ }, onUserRaycastView: () => () => {},
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {
    view.dispose(); view.element.remove()
    searching = f.call('rootSearch')('run').then((result: Awaited<ReturnType<typeof core.search>>) => { replied = true; return result })
  })
  t.after(() => { view.dispose(); dom.window.close() })
  document.body.append(view.element); await flush()
  const enable = document.querySelector<HTMLButtonElement>('[data-user-raycast-action="enable"]')!
  assert.ok(enable, view.element.textContent ?? '')
  assert.equal(enable?.disabled, false)
  try {
    enable.click(); await entered.promise
    assert.equal(f.legacy.status().enabled, true, 'Enable already committed while its search refresh is pending')
    if (navigation === 'button') [...document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Back to Search')!.click()
    else view.element.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: navigation, bubbles: true, cancelable: true }))
    await flush()
    assert.equal(closes, 1, 'Back remains responsive during the refresh')
    assert.ok(searching, 'Closing the editor requested a root search')
    assert.equal(replied, false, 'Root search must not publish the old disabled-command index')
  } finally { release.resolve(); await enabling; await flush() }
  const result = await searching!
  assert.deepEqual(result.sections.flatMap(section => section.items).map(item => item.id), ['user-raycast:legacy:run'])
  assert.deepEqual(readFileSync(f.privatePath), original)
  assert.deepEqual(f.starts, []); assert.equal(existsSync(f.marker), false)
})

test('root search waits for the executing command’s saved subtitle to reach the index', async t => {
  const f = fixture(t)
  const installedSearch = createUserRaycastLauncherSearch(() => f.catalog)
  const release = Promise.withResolvers<void>()
  let delayNextScan = false
  const core = createLauncherCoreSearch({
    async loadIndexedItems(signal) {
      if (delayNextScan) await release.promise
      return await installedSearch.loadIndexedItems(signal)
    },
    platform: 'macOS',
  })
  t.after(async () => await core.close())
  await core.rescan()
  f.context.coreSearch = core
  const resultItem = (result: Awaited<ReturnType<typeof core.search>>) => result.sections.flatMap(section => section.items)
    .find(item => item.id === 'user-raycast:legacy:run')
  const rootSearch = () => f.call('rootSearch')('run') as ReturnType<typeof core.search>
  assert.equal(resultItem(await rootSearch())?.description, 'first-extension')

  delayNextScan = true
  let refreshing: Promise<unknown> | undefined
  const rescan = f.call('rescan') as NonNullable<typeof f.context.launcherRescan>
  f.context.invalidateAllLauncherProviders = reason => {
    assert.equal(reason, 'installed-command-metadata')
    core.invalidate(reason)
    return new AbortController().signal
  }
  f.context.launcherRescan = (...args) => refreshing = rescan(...args)
  const subtitle = 'Saved Command Subtitle'
  assert.equal(f.legacy.updateCommandMetadata(f.first.extensionId, 'run', f.first.digest, { subtitle }), subtitle)
  f.ownerOptions().onMessage(f.owner, { type: 'metadata', extensionId: f.first.extensionId, sessionId: 'owned',
    revision: 0, digest: f.first.digest, command: 'run', subtitle }, { mode: 'view' })
  assert.ok(refreshing)
  let published = false
  const searching = rootSearch().then(result => { published = true; return result })
  try {
    await flush()
    assert.equal(published, false, 'Search must wait for the saved subtitle to reach the index')
  } finally {
    release.resolve()
    await refreshing
  }
  assert.equal(resultItem(await searching)?.description, subtitle)
  assert.equal(existsSync(f.marker), false)
})

test('a rejected overlapping mutation cannot release the committed Enable refresh', async t => {
  const f = fixture(t), request = { id: 'legacy', digest: f.first.digest }
  await f.call('mutate')('disable', request, f.owner)
  const installedSearch = createUserRaycastLauncherSearch(() => f.catalog)
  const core = createLauncherCoreSearch({ loadIndexedItems: signal => installedSearch.loadIndexedItems(signal), platform: 'macOS' })
  t.after(async () => await core.close()); await core.rescan(); f.context.coreSearch = core
  const entered = Promise.withResolvers<void>(), release = Promise.withResolvers<void>()
  f.context.rescan = async () => { entered.resolve(); await release.promise; await core.rescan() }
  const enabling = f.call('mutate')('enable', request, f.owner)
  let searching: ReturnType<typeof core.search> | undefined, replied = false
  try {
    await entered.promise
    await assert.rejects(f.call('mutate')('disable', { ...request, digest: '0'.repeat(64) }, f.owner), /changed/i)
    searching = f.call('rootSearch')('run').then((result: Awaited<ReturnType<typeof core.search>>) => { replied = true; return result })
    await flush()
    assert.equal(replied, false, 'A later rejected write must not publish the old disabled-command index')
  } finally { release.resolve(); await enabling }
  assert.deepEqual((await searching!).sections.flatMap(section => section.items).map(item => item.id), ['user-raycast:legacy:run'])
  assert.equal(existsSync(f.marker), false); assert.deepEqual(f.starts, [])
})

test('failed Enable refresh releases root search and permits later successful indexing', async t => {
  const f = fixture(t), request = { id: 'legacy', digest: f.first.digest }
  await f.call('mutate')('disable', request, f.owner)
  const installedSearch = createUserRaycastLauncherSearch(() => f.catalog)
  const core = createLauncherCoreSearch({ loadIndexedItems: signal => installedSearch.loadIndexedItems(signal), platform: 'macOS' })
  t.after(async () => await core.close()); await core.rescan(); f.context.coreSearch = core
  const entered = Promise.withResolvers<void>(), release = Promise.withResolvers<void>()
  f.context.rescan = async () => { entered.resolve(); await release.promise; throw Error('Fixture scan failed') }
  const failed = assert.rejects(f.call('mutate')('enable', request, f.owner), /Fixture scan failed/)
  let searching: ReturnType<typeof core.search> | undefined, replied = false
  try {
    await entered.promise
    searching = f.call('rootSearch')('run').then((result: Awaited<ReturnType<typeof core.search>>) => { replied = true; return result })
    await flush(); assert.equal(replied, false)
  } finally { release.resolve(); await failed }
  assert.deepEqual((await searching!).sections.flatMap(section => section.items), [])
  await core.rescan()
  assert.deepEqual((await f.call('rootSearch')('run')).sections.flatMap((section: { items: { id: string }[] }) => section.items).map((item: { id: string }) => item.id), ['user-raycast:legacy:run'])
  assert.equal(existsSync(f.marker), false); assert.deepEqual(f.starts, [])
})

test('root search also waits for a newer mutation refresh started during its first wait', async t => {
  const f = fixture(t), request = { id: 'legacy', digest: f.first.digest }
  await f.call('mutate')('disable', request, f.owner)
  const installedSearch = createUserRaycastLauncherSearch(() => f.catalog)
  const entered = [Promise.withResolvers<void>(), Promise.withResolvers<void>()], release = [Promise.withResolvers<void>(), Promise.withResolvers<void>()]
  let hold = false, scans = 0
  const core = createLauncherCoreSearch({
    loadIndexedItems: async signal => {
      const items = await installedSearch.loadIndexedItems(signal)
      if (hold) { const index = scans++; entered[index]!.resolve(); await release[index]!.promise }
      return items
    }, platform: 'macOS',
  })
  t.after(async () => await core.close()); await core.rescan(); f.context.coreSearch = core
  f.context.rescan = async () => { await core.rescan() }; hold = true
  const enabling = f.call('mutate')('enable', request, f.owner)
  let disabling: Promise<UserRaycastStatus> | undefined, searching: ReturnType<typeof core.search> | undefined, replied = false
  try {
    await entered[0]!.promise
    searching = f.call('rootSearch')('run').then((result: Awaited<ReturnType<typeof core.search>>) => { replied = true; return result })
    await flush(); assert.equal(replied, false)
    disabling = f.call('mutate')('disable', request, f.owner)
    await entered[1]!.promise
    release[0]!.resolve(); await enabling; await flush()
    assert.equal(replied, false, 'Completing the old refresh must not publish while the newer refresh is pending')
  } finally { for (const gate of release) gate.resolve(); await Promise.allSettled([enabling, disabling]) }
  assert.equal(scans, 2)
  assert.deepEqual((await searching!).sections.flatMap(section => section.items), [])
  assert.equal(f.legacy.status().enabled, false)
  assert.equal(existsSync(f.marker), false); assert.deepEqual(f.starts, [])
})
