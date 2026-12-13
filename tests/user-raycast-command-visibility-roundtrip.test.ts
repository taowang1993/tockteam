import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { createLauncherCommandAliasStore } from '../src/launcher-command-alias-store.ts'
import { createLauncherCommandVisibilityStore } from '../src/launcher-command-visibility-store.ts'
import { createLauncherSettingsOperations } from '../src/launcher-settings-operations.ts'
import { createLauncherCoreSearch } from '../src/launcher-core-search.ts'
import { createUserRaycastLauncherSearch } from '../src/user-raycast-launcher-search.ts'
import { USER_RAYCAST_COMMAND_VISIBILITY_IPC } from '../src/user-raycast-command-visibility-contract.ts'
import { USER_RAYCAST_EXTENSION_VISIBILITY_IPC } from '../src/user-raycast-extension-visibility-contract.ts'
import { USER_RAYCAST_LAUNCHER_VISIBILITY_IPC } from '../src/user-raycast-launcher-visibility-contract.ts'
import { createLauncherInstalledCommandVisibilityStore } from '../src/launcher-installed-command-visibility-store.ts'
import { LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING } from '../src/launcher-installed-command-visibility.ts'
import { LAUNCHER_COMMAND_FALLBACK_SETTING } from '../src/launcher-command-fallbacks.ts'
import { createLauncherCommandFallbackStore } from '../src/launcher-command-fallback-store.ts'
import { USER_RAYCAST_SAVED_TEXT_ACTION_REMOVE_IPC } from '../src/user-raycast-saved-text-actions-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')

test('management visibility travels through preload, IPC and persistence to both command search engines', { timeout: 30_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-visibility-roundtrip-'))
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let repository: LauncherPersistenceRepository | undefined
  let operations: ReturnType<typeof createLauncherSettingsOperations> | undefined
  let core: ReturnType<typeof createLauncherCoreSearch> | undefined
  let view: ReturnType<typeof createUserRaycastView> | undefined
  let disposeIpc: (() => void) | undefined
  t.after(async () => {
    view?.dispose(); dom.window.close(); disposeIpc?.()
    try { await core?.close(); await operations?.close(); await repository?.close() }
    finally { rmSync(root, { recursive: true, force: true }) }
  })
  const source = join(root, 'source'), marker = join(root, 'command-imported')
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'visibility-roundtrip', author: 'First Party', title: 'Visibility Roundtrip', commands: [{ name: 'run', title: 'Run Command', mode: 'view' }, { name: 'second', title: 'Second Command', mode: 'no-view' }] }))
  for (const command of ['run', 'second']) writeFileSync(join(source, `${command}.js`), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'unexpected import')`)
  repository = await LauncherPersistenceRepository.open({ userDataPath: join(root, 'data'), secureStorageAvailable: false })
  const repo = repository
  operations = createLauncherSettingsOperations({ isUnavailable: () => false })
  const queue = operations
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const prepared = await catalog.prepare(source, 'run'), installed = await catalog.approve(prepared.digest)
  installed.install.enable(); await catalog.select(installed.id, prepared.digest)
  const id = `user-raycast:${installed.id}:run`, aliases = [{ installationId: installed.id, command: 'run', alias: 'My Command' }]
  const savedTextActions = [{ installationId: installed.id, command: 'run' }, { installationId: installed.id, command: 'second' }, { installationId: 'b'.repeat(64), command: 'gone' }]
  await repo.updateSettings({ favorites: [id], 'searchEngine.excludedItems': ['unavailable:other'], 'searchEngine.commandAliases': aliases, [LAUNCHER_COMMAND_FALLBACK_SETTING]: savedTextActions })
  await repo.recordUsage(id, 10_000)
  const ranking = repo.readRanking()
  const provider = createUserRaycastLauncherSearch(() => catalog, { readFallbacks: () => repo.getSetting(LAUNCHER_COMMAND_FALLBACK_SETTING, []), writeFallbacks: async choices => { await repo.updateSetting(LAUNCHER_COMMAND_FALLBACK_SETTING, choices) } })
  let scans = 0, closes = 0, saved = 0, extensionsSaved = 0, launcherSaved = 0, textActionsRemoved = 0
  core = createLauncherCoreSearch({
    initialFavoriteItemIds: [id], initialExcludedItemIds: ['unavailable:other'], initialCommandAliases: aliases, initialRanking: ranking,
    loadIndexedItems: async signal => { scans++; return provider.loadIndexedItems(signal) },
    searchFallbacks: query => provider.searchFallbacks(query),
  })
  const search = core
  const storeOptions = {
    run: (operation: () => Promise<void>) => queue.run(operation, { mutation: true }),
    signal: () => new AbortController().signal,
    changed: () => search.replacePersistentSettings({ excludedItemIds: repo.getSetting('searchEngine.excludedItems', []), favoriteItemIds: repo.getSetting('favorites', []), commandAliases: repo.getSetting('searchEngine.commandAliases', []), installedCommandsVisible: repo.getSetting(LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING, true) }),
  }
  const visibility = createLauncherCommandVisibilityStore(repo, storeOptions)
  const launcherVisibility = createLauncherInstalledCommandVisibilityStore(repo, storeOptions)
  const commandFallbacks = createLauncherCommandFallbackStore(repo, storeOptions)
  const selection = new UserRaycastInstallSelection({ catalog, commandVisibility: visibility, launcherVisibility, savedTextActions: commandFallbacks, commandAliases: createLauncherCommandAliasStore(repo, storeOptions), blocked: () => false, close: async () => { closes++ } })
  const handlers = new Map<string, (...args: any[]) => unknown>(), sender = { id: 42 }, event = { sender }
  disposeIpc = registerUserRaycastIpcHandlers({
    guard: { assert(raw: unknown) { assert.equal((raw as typeof event).sender, sender); return { role: 'launcher', webContentsId: sender.id } } } as any,
    ipcMain: { handle: (name: string, handler: (...args: any[]) => unknown) => { handlers.set(name, handler) }, removeHandler: (name: string) => { handlers.delete(name) } } as any,
    getState: current => selection.state(current), commandVisibilityUpdate: (_owner, request, current) => selection.updateCommandVisibility(request, current),
    extensionVisibilityUpdate: (_owner, request, current) => selection.updateExtensionVisibility(request, current),
    launcherVisibilityUpdate: (_owner, request, current) => selection.updateLauncherVisibility(request, current),
    savedTextActionRemove: (_owner, request, current) => selection.removeSavedTextAction(request, current),
    choose: async () => undefined, sourcePrepare: async () => { throw Error('Unexpected source preparation') },
    sourceBuild: async () => { throw Error('Unexpected source build') }, approve: async () => { throw Error('Unexpected approval') },
    mutate: () => { throw Error('Unexpected enablement or mutation') }, open: async () => { throw Error('Unexpected command execution') },
    send: () => { throw Error('Unexpected command callback') }, close: async () => {},
  })
  const bridge = createLauncherPreloadBridge({ invoke: async (channel, input) => {
    const handler = handlers.get(channel); assert.ok(handler, `Unregistered channel: ${channel}`)
    const result = await handler(event, ...(input === undefined ? [] : [input]))
    if (channel === USER_RAYCAST_COMMAND_VISIBILITY_IPC) saved++
    if (channel === USER_RAYCAST_EXTENSION_VISIBILITY_IPC) extensionsSaved++
    if (channel === USER_RAYCAST_LAUNCHER_VISIBILITY_IPC) launcherSaved++
    if (channel === USER_RAYCAST_SAVED_TEXT_ACTION_REMOVE_IPC) textActionsRemoved++
    return result
  } })
  assert.deepEqual((await bridge.userRaycastState()).commandVisibility, [{ command: 'run', title: 'Run Command', visible: true }, { command: 'second', title: 'Second Command', visible: true }])
  view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element)
  const waitFor = async (predicate: () => boolean) => {
    const deadline = Date.now() + 2_000
    while (!predicate() && Date.now() < deadline) await new Promise(resolve => setImmediate(resolve))
    assert.ok(predicate(), 'The expected management state did not settle')
  }
  const checkbox = () => document.querySelector<HTMLInputElement>('[aria-label="Show Run Command in Launcher"]')
  const options = { fuzziness: 0, maxSearchResultItems: 10, searchEngineId: 'fuzzysort' as const }
  const original = (await search.search('My Command', options)).before[0]!
  await waitFor(() => checkbox() !== null)
  const control = checkbox()!
  assert.equal(control.checked, true)
  control.focus(); control.checked = false; control.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  await waitFor(() => saved === 1 && !control.disabled)
  assert.equal(control.checked, false)
  assert.equal(document.activeElement, control)
  assert.deepEqual(visibility.read(), ['unavailable:other', id])
  assert.deepEqual(repo.getSetting('favorites', []), [id])
  assert.deepEqual(repo.getSetting('searchEngine.commandAliases', []), aliases)
  assert.deepEqual(repo.readRanking(), ranking)
  for (const searchEngineId of ['fuzzysort', 'Fuse.js'] as const) {
    const hidden = await search.search('My Command', { ...options, searchEngineId })
    assert.equal(hidden.sections.some(section => section.items.some(item => item.id === id)), false)
    assert.equal(hidden.sections.some(section => section.items.some(item => item.id === `user-raycast-fallback:${installed.id}:run`)), false)
  }
  control.checked = true; control.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  await waitFor(() => saved === 2 && !control.disabled)
  assert.equal(checkbox(), control)
  assert.deepEqual(visibility.read(), ['unavailable:other'])
  const restored = (await search.search('My Command', options)).before[0]!
  assert.equal(restored.id, id)
  assert.deepEqual(restored.defaultAction, original.defaultAction)
  assert.deepEqual(repo.readRanking(), ranking)
  const extensionControl = document.querySelector<HTMLInputElement>('[aria-label="Show Extension in Launcher"]')!
  assert.ok(extensionControl)
  extensionControl.focus(); extensionControl.checked = false; extensionControl.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  await waitFor(() => extensionsSaved === 1 && !extensionControl.disabled)
  assert.equal(extensionControl.checked, false)
  assert.equal(document.activeElement, extensionControl)
  assert.deepEqual(visibility.read(), ['unavailable:other', id, `user-raycast:${installed.id}:second`])
  for (const searchEngineId of ['fuzzysort', 'Fuse.js'] as const) {
    const hidden = await search.search('', { ...options, searchEngineId })
    assert.equal(hidden.sections.some(section => section.items.some(item => item.sourceExtension === 'User Extensions')), false)
  }
  extensionControl.checked = true; extensionControl.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  await waitFor(() => extensionsSaved === 2 && !extensionControl.disabled)
  assert.equal(extensionControl.checked, true)
  assert.deepEqual(visibility.read(), ['unavailable:other'])
  const shown = await search.search('', options)
  assert.deepEqual(shown.before.map(item => item.id), [id])
  assert.ok(shown.after.some(item => item.id === `user-raycast:${installed.id}:second`))
  assert.deepEqual(repo.getSetting('favorites', []), [id])
  assert.deepEqual(repo.getSetting('searchEngine.commandAliases', []), aliases)
  assert.deepEqual(repo.readRanking(), ranking)
  const launcherControl = document.querySelector<HTMLInputElement>('[aria-label="Show Installed Extension Commands"]')!
  assert.ok(launcherControl)
  launcherControl.focus(); launcherControl.checked = false; launcherControl.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  await waitFor(() => launcherSaved === 1 && !launcherControl.disabled)
  assert.equal(launcherControl.checked, false)
  assert.equal(launcherVisibility.read(), false)
  assert.equal(document.activeElement, launcherControl)
  for (const searchEngineId of ['fuzzysort', 'Fuse.js'] as const) {
    const hidden = await search.search('Saved text', { ...options, searchEngineId })
    assert.equal(hidden.sections.some(section => section.items.some(item => item.sourceExtension === 'User Extensions')), false, 'Global hiding includes saved available and unavailable text-action rows')
    assert.equal(hidden.status.indexedItemCount, 2)
  }
  control.checked = false; control.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  await waitFor(() => saved === 3 && !control.disabled)
  assert.equal(launcherVisibility.read(), false, 'Individual edits preserve the global display choice')
  control.checked = true; control.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  await waitFor(() => saved === 4 && !control.disabled)
  assert.equal(launcherVisibility.read(), false)
  assert.deepEqual(repo.getSetting(LAUNCHER_COMMAND_FALLBACK_SETTING, []), savedTextActions)
  const savedActionsSection = document.querySelector<HTMLElement>('[aria-label="Saved Text Actions"]')!
  assert.ok(savedActionsSection); assert.equal(savedActionsSection.hidden, false)
  assert.match(savedActionsSection.textContent!, /Run Command/u)
  assert.match(savedActionsSection.textContent!, /Visibility Roundtrip/u)
  for (const [index, title] of ['gone', 'Run Command'].entries()) {
    const remove = savedActionsSection.querySelector<HTMLButtonElement>(`button[aria-label="Remove ${title}"]`)!
    assert.ok(remove, 'Both available and unavailable hidden actions are manageable')
    remove.click()
    await waitFor(() => textActionsRemoved === index + 1 && !savedActionsSection.querySelector(`button[aria-label="Remove ${title}"]`))
  }
  assert.deepEqual(repo.getSetting(LAUNCHER_COMMAND_FALLBACK_SETTING, []), [savedTextActions[1]])
  assert.equal(launcherVisibility.read(), false)
  assert.equal((await search.search('Saved text', options)).sections.some(section => section.items.some(item => item.sourceExtension === 'User Extensions')), false)
  launcherControl.focus(); launcherControl.checked = true; launcherControl.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  await waitFor(() => launcherSaved === 2 && !launcherControl.disabled)
  const restoredTextActions = (await search.search('Saved text', options)).sections.find(section => section.id === 'fallbacks')?.items
  assert.equal(restoredTextActions?.length, 1)
  assert.equal(restoredTextActions?.[0]?.id, `user-raycast-fallback:${installed.id}:second`)
  assert.equal(launcherVisibility.read(), true)
  assert.deepEqual(repo.getSetting('favorites', []), [id])
  assert.deepEqual(repo.getSetting('searchEngine.commandAliases', []), aliases)
  assert.deepEqual(repo.readRanking(), ranking)
  assert.equal(scans, 1, 'Visibility must not rediscover providers')
  assert.equal(closes, 0)
  assert.equal(catalog.selected().id, installed.id)
  assert.equal(installed.install.status().enabled, true)
  assert.equal(existsSync(marker), false)
})
