import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { crc32, deflateSync } from 'node:zlib'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import { createLauncherExtensionAppearanceStore } from '../src/launcher-extension-appearance-store.ts'
import { createLauncherExtensionIconAssets } from '../src/launcher-extension-icon-assets.ts'
import { createLauncherSymbolCatalog } from '../src/launcher-symbol-catalog.ts'
import { LAUNCHER_EXTENSION_APPEARANCES_SETTING } from '../src/launcher-extension-appearances.ts'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
import { createLauncherSettingsOperations } from '../src/launcher-settings-operations.ts'
import type { LauncherExtensionAppearance } from '../src/launcher-extension-appearances.ts'
import { createLauncherCommandAliasStore } from '../src/launcher-command-alias-store.ts'
import { createLauncherCommandVisibilityStore } from '../src/launcher-command-visibility-store.ts'
import { createLauncherInstalledCommandVisibilityStore } from '../src/launcher-installed-command-visibility-store.ts'
import { createLauncherCommandFallbackStore } from '../src/launcher-command-fallback-store.ts'
import { USER_RAYCAST_SYMBOL_PICKER_IPC } from '../src/user-raycast-symbol-picker-contract.ts'
import { USER_RAYCAST_EXTENSION_APPEARANCE_IPC } from '../src/user-raycast-extension-appearance-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')

const imageUrl = 'data:image/png;base64,' + (() => {
  const width = 80, height = 80, header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6
  const pixels = Buffer.alloc(height * (width * 4 + 1))
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const offset = y * (width * 4 + 1) + 1 + x * 4
    pixels[offset] = 80; pixels[offset + 1] = 175; pixels[offset + 2] = 208; pixels[offset + 3] = 255
  }
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]), output = Buffer.alloc(data.length + 12)
    output.writeUInt32BE(data.length, 0); body.copy(output, 4); output.writeUInt32BE(crc32(body), data.length + 8)
    return output
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))]).toString('base64')
})()

test('management icon editor saves and resets through renderer, preload, IPC and persistence while disabled', { timeout: 15_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-icon-editor-roundtrip-'))
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let repository: LauncherPersistenceRepository | undefined
  let operations: ReturnType<typeof createLauncherSettingsOperations> | undefined
  let view: ReturnType<typeof createUserRaycastView> | undefined
  let unregister: (() => void) | undefined, closeAssets: (() => Promise<void>) | undefined
  const controller = new AbortController()
  t.after(async () => {
    view?.dispose(); dom.window.close(); unregister?.(); await closeAssets?.(); await operations?.close()
    try { await repository?.close() } finally { rmSync(root, { recursive: true, force: true }) }
  })

  const source = join(root, 'source'), marker = join(root, 'command-imported')
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'icon-editor-fixture', title: 'Icon Editor Fixture', commands: [{ name: 'run', title: 'Run Command', mode: 'view' }] }))
  writeFileSync(join(source, 'run.js'), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'unexpected import')`)
  repository = await LauncherPersistenceRepository.open({ userDataPath: join(root, 'data'), secureStorageAvailable: false })
  const repo = repository
  operations = createLauncherSettingsOperations({ isUnavailable: () => false })
  const queue = operations
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const prepared = await catalog.prepare(source, 'run'), installed = await catalog.approve(prepared.digest)
  const id = installed.id, digest = prepared.digest
  const favorite = `user-raycast:${id}:run`
  const aliases = [{ installationId: id, command: 'run', alias: 'My Command' }]
  const hiddenCommands = [`user-raycast:${id}:run`]
  await repo.updateSettings({ favorites: [favorite], 'searchEngine.commandAliases': aliases, 'searchEngine.excludedItems': hiddenCommands,
    'searchEngine.showInstalledCommands': false })
  const writes: string[] = []
  const updateSetting = repo.updateSetting.bind(repo)
  repo.updateSetting = (async (key: string, value: unknown, signal?: AbortSignal) => { writes.push(key); await updateSetting(key, value, signal) }) as typeof repo.updateSetting

  let rendererFactories = 0, renderCalls = 0, closes = 0, loseNextSaveConfirmation = false
  const assets = createLauncherExtensionIconAssets({
    renderer: () => { rendererFactories++; return { render: async () => { renderCalls++; return imageUrl }, renderArtwork: async () => imageUrl } },
    catalog: async () => createLauncherSymbolCatalog(), readAppearances: () => repo.getSetting<unknown>(LAUNCHER_EXTENSION_APPEARANCES_SETTING, []), publish: () => undefined,
  })
  closeAssets = async () => { await assets.close() }
  const appearanceStore = createLauncherExtensionAppearanceStore(repo, {
    run: operation => queue.run(operation, { mutation: true }), signal: () => controller.signal,
    prepare: async (appearance: LauncherExtensionAppearance, current: () => boolean) => { await assets.symbol(appearance, current) }, changed: () => { void assets.synchronize() },
  })
  const storeOptions = {
    run: (operation: () => Promise<void>) => queue.run(operation, { mutation: true }), signal: () => controller.signal,
    changed: () => undefined,
  }
  const selection = new UserRaycastInstallSelection({
    catalog, extensionAppearance: appearanceStore,
    commandAliases: createLauncherCommandAliasStore(repo, storeOptions),
    commandVisibility: createLauncherCommandVisibilityStore(repo, storeOptions),
    launcherVisibility: createLauncherInstalledCommandVisibilityStore(repo, storeOptions),
    savedTextActions: createLauncherCommandFallbackStore(repo, storeOptions),
    blocked: () => false, close: async () => { closes++ },
  })

  const handlers = new Map<string, (...args: any[]) => unknown>(), sender = { id: 304 }, event = { sender }
  unregister = registerUserRaycastIpcHandlers({
    guard: { assert(raw: unknown) { if ((raw as typeof event)?.sender !== sender) throw Error('Owner denied'); return { role: 'launcher', webContentsId: sender.id } } } as any,
    ipcMain: { handle: (name: string, handler: (...args: any[]) => unknown) => { handlers.set(name, handler) }, removeHandler: (name: string) => { handlers.delete(name) } } as any,
    getState: (current: () => boolean) => selection.state(current),
    choose: async () => undefined, sourcePrepare: async () => { throw Error('Unexpected source preparation') },
    sourceBuild: async () => { throw Error('Unexpected source build') }, approve: async () => { throw Error('Unexpected approval') },
    select: async () => { throw Error('Unexpected selection') }, mutate: () => { throw Error('Unexpected command mutation') },
    open: async () => { throw Error('Unexpected command open') }, send: () => { throw Error('Unexpected extension callback') }, close: async () => {},
    symbolCatalog: async (_owner: unknown, request: any) => {
      const symbols = await assets.catalog(() => true)
      return { request, source: symbols.source, categories: symbols.categories, ...symbols.search(request.query, { category: request.category, offset: request.offset, limit: 32 }) }
    },
    symbolPreview: async (_owner: unknown, appearance: any, current: () => boolean) => ({ appearance, imageUrl: await assets.symbol(appearance, current) }),
    extensionAppearanceUpdate: (_owner: unknown, request: any, current: () => boolean) => selection.updateExtensionAppearance(request, current),
  } as any)
  const bridge = createLauncherPreloadBridge({ invoke: async (channel: string, ...args: unknown[]) => {
    const handler = handlers.get(channel); assert.ok(handler, `registered handler for ${channel}`)
    const reply = await handler(event, ...args)
    if (channel === USER_RAYCAST_EXTENSION_APPEARANCE_IPC && loseNextSaveConfirmation) {
      loseNextSaveConfirmation = false
      throw Error('/private/ipc/confirmation-lost')
    }
    return reply
  } })
  const initial = await bridge.userRaycastState()
  assert.equal(initial.enabled, false)
  assert.equal(initial.extensionAppearance, null)
  view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element)

  const waitFor = async (predicate: () => boolean, message: string) => {
    const deadline = Date.now() + 4_000
    while (!predicate() && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
    assert.ok(predicate(), message)
  }
  const section = () => document.querySelector<HTMLElement>('[aria-label="Extension Icon"]')
  const buttons = () => [...(section()?.querySelectorAll<HTMLButtonElement>('button') ?? [])]
  const findButton = (label: string) => {
    const button = buttons().find(item => item.getAttribute('aria-label') === label || item.textContent === label)
    assert.ok(button, `button ${label} exists`); return button
  }
  const clickButton = (label: string) => { const button = findButton(label); button.click(); return button }
  const catalogChannelCount = () => handlers.has(USER_RAYCAST_SYMBOL_PICKER_IPC.catalog)
  assert.ok(catalogChannelCount())
  await waitFor(() => section()?.hidden === false && section()?.querySelector('button[aria-label="Sparkles"]') !== null, 'icon editor and suggested symbol should load')
  assert.equal(section()?.querySelectorAll('[data-tint]').length, 18)

  const search = section()!.querySelector<HTMLInputElement>('[aria-label="Symbol"]')!
  search.value = 'sparkles'; search.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  await waitFor(() => section()?.querySelector('button[aria-label="Sparkles"]') !== null, 'sparkles search result should settle')
  clickButton('Sparkles')
  await waitFor(() => section()?.querySelector<HTMLImageElement>('img')?.hidden === false, 'the symbol preview should settle')
  clickButton('Color Green')
  await waitFor(() => {
    const image = section()?.querySelector<HTMLImageElement>('img')
    return !!image && !image.hidden && image.src === imageUrl
  }, 'the chosen icon preview should settle')
  const save = findButton('Save Icon')
  assert.equal((save as HTMLButtonElement).disabled, false)
  writes.length = 0
  loseNextSaveConfirmation = true
  save.click()
  await waitFor(() => !!section()?.querySelector('[role="alert"]:not([hidden])') && buttons().some(button => button.textContent === 'Reload Details' && !button.hidden), 'lost confirmation should require an explicit reload')
  assert.deepEqual(appearanceStore.read(), [{ installationId: id, symbol: 'sparkles', tint: 'green' }])
  assert.equal((buttons().find(button => button.textContent === 'Save Icon') as HTMLButtonElement).disabled, true, 'uncertain saves stay blocked')
  assert.deepEqual(writes, [LAUNCHER_EXTENSION_APPEARANCES_SETTING])

  clickButton('Reload Details')
  await waitFor(() => !buttons().some(button => button.textContent === 'Reload Details' && !button.hidden), 'reload should confirm the persisted icon and clear uncertainty')
  assert.deepEqual((await bridge.userRaycastState()).extensionAppearance, { symbol: 'sparkles', tint: 'green' })
  search.value = 'star'; search.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  await waitFor(() => section()?.querySelector('button[aria-label="Star"]') !== null, 'new symbol search should load')
  clickButton('Star')
  await waitFor(() => section()?.querySelector<HTMLImageElement>('img')?.hidden === false, 'second preview should settle')
  clickButton('Save Icon')
  await waitFor(() => JSON.stringify(appearanceStore.read()) === JSON.stringify([{ installationId: id, symbol: 'star', tint: 'green' }]), 'the second confirmed choice should persist')
  assert.equal((await bridge.userRaycastState()).enabled, false)
  clickButton('Use Original')
  await waitFor(() => JSON.stringify(appearanceStore.read()) === JSON.stringify([]), 'Use Original should remove the saved icon choice')
  await waitFor(() => writes.length === 3, 'save, save and reset should each write the appearance setting once')

  assert.deepEqual(writes, [LAUNCHER_EXTENSION_APPEARANCES_SETTING, LAUNCHER_EXTENSION_APPEARANCES_SETTING, LAUNCHER_EXTENSION_APPEARANCES_SETTING])
  assert.deepEqual(repo.getSetting('favorites', []), [favorite])
  assert.deepEqual(repo.getSetting('searchEngine.commandAliases', []), aliases)
  assert.deepEqual(repo.getSetting('searchEngine.excludedItems', []), hiddenCommands)
  assert.equal(repo.getSetting('searchEngine.showInstalledCommands', true), false)
  assert.equal(closes, 0, 'icon editing does not close the extension')
  assert.equal(rendererFactories, 1, 'preview uses one injected renderer')
  assert.equal(renderCalls, 3, 'each icon preview uses only the injected rasterizer')
  assert.equal(existsSync(marker), false, 'the extension command module was never imported')
})
