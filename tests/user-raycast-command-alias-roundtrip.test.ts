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
import { createLauncherSettingsOperations } from '../src/launcher-settings-operations.ts'
import { createLauncherCoreSearch } from '../src/launcher-core-search.ts'
import { createUserRaycastLauncherSearch } from '../src/user-raycast-launcher-search.ts'
import { LAUNCHER_COMMAND_ALIAS_SETTING } from '../src/launcher-command-aliases.ts'
import { USER_RAYCAST_IPC } from '../src/user-raycast-contract.ts'
import { USER_RAYCAST_COMMAND_ALIAS_IPC } from '../src/user-raycast-command-alias-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise<void>(resolve => setImmediate(resolve))

test('a nickname travels from the management view through preload and IPC to storage and real command search', { timeout: 5000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-alias-roundtrip-'))
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  const source = join(root, 'source'), marker = join(root, 'command-imported')
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'nickname-roundtrip', author: 'First Party', title: 'Nickname Roundtrip', commands: [{ name: 'run', title: 'Run Command', mode: 'view' }] }))
  writeFileSync(join(source, 'run.js'), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'unexpected import')`)
  const repository = await LauncherPersistenceRepository.open({ userDataPath: join(root, 'data'), secureStorageAvailable: false })
  const operations = createLauncherSettingsOperations({ isUnavailable: () => false })
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const prepared = await catalog.prepare(source, 'run'), installed = await catalog.approve(prepared.digest)
  installed.install.enable(); await catalog.select(installed.id, prepared.digest)
  const provider = createUserRaycastLauncherSearch(() => catalog)
  let scans = 0, closes = 0
  const core = createLauncherCoreSearch({ loadIndexedItems: async signal => { scans++; return provider.loadIndexedItems(signal) } })
  const aliases = createLauncherCommandAliasStore(repository, {
    run: operation => operations.run(operation, { mutation: true }), signal: () => new AbortController().signal,
    changed: () => core.replacePersistentSettings({ excludedItemIds: [], favoriteItemIds: [], commandAliases: repository.getSetting(LAUNCHER_COMMAND_ALIAS_SETTING, []) }),
  })
  const selection = new UserRaycastInstallSelection({ catalog, commandAliases: aliases, blocked: () => false, close: async () => { closes++ } })
  const handlers = new Map<string, (...args: any[]) => unknown>(), sender = { id: 42 }, event = { sender }
  const disposeIpc = registerUserRaycastIpcHandlers({
    guard: { assert(raw: unknown) { assert.equal((raw as typeof event).sender, sender); return { role: 'launcher', webContentsId: sender.id } } } as any,
    ipcMain: { handle: (name: string, handler: (...args: any[]) => unknown) => { handlers.set(name, handler) }, removeHandler: (name: string) => { handlers.delete(name) } } as any,
    getState: current => selection.state(current), commandAliasUpdate: (_owner, request, current) => selection.updateCommandAlias(request, current),
    choose: async () => undefined, sourcePrepare: async () => { throw Error('Unexpected source preparation') },
    sourceBuild: async () => { throw Error('Unexpected source build') }, approve: async () => { throw Error('Unexpected approval') },
    mutate: () => { throw Error('Unexpected enablement or mutation') }, open: async () => { throw Error('Unexpected command execution') },
    send: () => { throw Error('Unexpected command callback') }, close: async () => {},
  })
  const initialState = Promise.withResolvers<void>(), saved = Promise.withResolvers<void>()
  const bridge = createLauncherPreloadBridge({ invoke: async (channel, input) => {
    const handler = handlers.get(channel); assert.ok(handler, `Unregistered channel: ${channel}`)
    try {
      const result = await handler(event, ...(input === undefined ? [] : [input]))
      if (channel === USER_RAYCAST_IPC.state) initialState.resolve()
      if (channel === USER_RAYCAST_COMMAND_ALIAS_IPC) saved.resolve()
      return result
    } catch (error) {
      if (channel === USER_RAYCAST_IPC.state) initialState.reject(error)
      if (channel === USER_RAYCAST_COMMAND_ALIAS_IPC) saved.reject(error)
      throw error
    }
  } })
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element)
  t.after(async () => { view.dispose(); dom.window.close(); disposeIpc(); await core.close(); await operations.close(); await repository.close(); rmSync(root, { recursive: true, force: true }) })
  const options = { fuzziness: 0, maxSearchResultItems: 10, searchEngineId: 'fuzzysort' as const }
  const original = (await core.search('Run Command', options)).after[0]!
  await initialState.promise; await flush()
  const input = document.querySelector<HTMLInputElement>('[aria-label="Nickname for Run Command"]')!
  input.value = '我的命令'; input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  input.closest('form')!.querySelector<HTMLButtonElement>('button[type="submit"]')!.click()
  await saved.promise; await flush()
  assert.equal(input.disabled, false)
  const found = (await core.search('我的命令', options)).after
  assert.equal(found.length, 1)
  assert.equal(found[0]?.name, 'Run Command')
  assert.deepEqual(found[0]?.defaultAction, original.defaultAction)
  assert.deepEqual(aliases.read(), [{ installationId: installed.id, command: 'run', alias: '我的命令' }])
  assert.equal(catalog.selected().id, installed.id)
  assert.equal(scans, 1, 'Editing a nickname must not rediscover providers')
  assert.equal(closes, 0)
  assert.equal(existsSync(marker), false)
})
