import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { crc32, deflateSync } from 'node:zlib'
import { createLauncherExtensionAppearanceStore } from '../src/launcher-extension-appearance-store.ts'
import { createLauncherExtensionIconAssets } from '../src/launcher-extension-icon-assets.ts'
import { createLauncherSymbolCatalog } from '../src/launcher-symbol-catalog.ts'
import { LAUNCHER_EXTENSION_APPEARANCES_SETTING } from '../src/launcher-extension-appearances.ts'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
import { isUserRaycastStatus, type UserRaycastStatus } from '../src/user-raycast-contract.ts'
import { USER_RAYCAST_SYMBOL_PICKER_IPC, type UserRaycastSymbolCatalogRequest } from '../src/user-raycast-symbol-picker-contract.ts'
import { USER_RAYCAST_EXTENSION_APPEARANCE_IPC } from '../src/user-raycast-extension-appearance-contract.ts'
import { createLauncherSettingsOperations } from '../src/launcher-settings-operations.ts'

const imageUrl = 'data:image/png;base64,' + (() => {
  const width = 80, height = 80, header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6
  const pixels = Buffer.alloc(height * (width * 4 + 1))
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const offset = y * (width * 4 + 1) + 1 + x * 4
    pixels[offset] = 80; pixels[offset + 1] = 175; pixels[offset + 2] = 208; pixels[offset + 3] = 255
  }
  const pngChunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]), output = Buffer.alloc(data.length + 12)
    output.writeUInt32BE(data.length, 0); body.copy(output, 4); output.writeUInt32BE(crc32(body), data.length + 8)
    return output
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk('IHDR', header), pngChunk('IDAT', deflateSync(pixels)), pngChunk('IEND', Buffer.alloc(0))]).toString('base64')
})()

test('private disabled-install appearance roundtrip uses real preload, IPC, settings, selection and cached asset service', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-symbol-appearance-roundtrip-'))
  let repositoryToClose: LauncherPersistenceRepository | undefined
  const operations = createLauncherSettingsOperations({ isUnavailable: () => false })
  let closeAssets: () => Promise<void> = async () => {}, unregister: () => void = () => {}, ownerCurrent = true
  t.after(async () => {
    ownerCurrent = false
    unregister(); await closeAssets(); await operations.close()
    try { await repositoryToClose?.close() } finally { rmSync(root, { recursive: true, force: true }) }
  })
  let repository = await LauncherPersistenceRepository.open({ userDataPath: join(root, 'data'), secureStorageAvailable: false })
  repositoryToClose = repository
  const source = join(root, 'source'), catalogRoot = join(root, 'catalog'), legacyRoot = join(root, 'legacy'), marker = join(root, 'command-imported')
  mkdirSync(join(source, 'assets'), { recursive: true })
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'symbol-roundtrip-fixture', title: 'Symbol Roundtrip', commands: [{ name: 'run', mode: 'view' }] }))
  writeFileSync(join(source, 'run.js'), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'must not import')`)
  const catalog = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot })
  const candidate = await catalog.prepare(source, 'run')
  await catalog.approve(candidate.digest)
  const id = catalog.selected().id, digest = candidate.digest

  await repository.updateSettings({
    favorites: [`user-raycast:${id}:run`],
    'searchEngine.excludedItems': ['other-provider:keep'],
    'searchEngine.commandAliases': [{ installationId: id, command: 'run', alias: 'Launch' }],
  })
  const writes: string[] = []
  const updateSetting = repository.updateSetting.bind(repository)
  repository.updateSetting = (async (key: string, value: unknown, signal?: AbortSignal) => {
    writes.push(key); await updateSetting(key, value, signal)
  }) as typeof repository.updateSetting

  let rendererFactoryCalls = 0, rendererCalls = 0, closes = 0, syncPromise = Promise.resolve()
  const controller = new AbortController()
  const assets = createLauncherExtensionIconAssets({
    renderer: () => { rendererFactoryCalls++; return { render: async () => { rendererCalls++; return imageUrl }, renderArtwork: async () => imageUrl } },
    catalog: async () => createLauncherSymbolCatalog(), readAppearances: () => repository.getSetting<unknown>(LAUNCHER_EXTENSION_APPEARANCES_SETTING, []), publish: () => undefined,
  })
  closeAssets = async () => { await assets.close() }
  const store = createLauncherExtensionAppearanceStore(repository, {
    run: operation => operations.run(operation, { mutation: true }), signal: () => controller.signal,
    prepare: async (appearance, current) => { await assets.symbol(appearance, current) },
    changed: () => { syncPromise = assets.synchronize() },
  })
  const selection = new UserRaycastInstallSelection({ catalog, extensionAppearance: store, blocked: () => false, close: async () => { closes++ } })

  const handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
  const sender = { id: 811 }, event = { sender }
  unregister = registerUserRaycastIpcHandlers({
    guard: { assert(raw: unknown, role: string) { if (!ownerCurrent || role !== 'launcher' || (raw as typeof event)?.sender !== sender) throw Error('Owner denied'); return { role: 'launcher', webContentsId: sender.id } } } as any,
    ipcMain: { handle(name: string, handler: (event: unknown, ...args: unknown[]) => unknown) { handlers.set(name, handler) }, removeHandler(name: string) { handlers.delete(name) } } as any,
    getState: async (current: () => boolean) => await selection.state(current),
    choose: async () => undefined, sourcePrepare: async () => { throw Error('Unexpected source prepare') },
    sourceBuild: async () => await selection.state(), approve: async () => await selection.state(),
    select: async () => await selection.state(), mutate: async () => await selection.state(),
    open: async () => undefined, send: () => undefined, close: async () => undefined,
    symbolCatalog: async (_owner: unknown, request: UserRaycastSymbolCatalogRequest, current: () => boolean) => {
      const symbols = await assets.catalog(current)
      return { request, source: symbols.source, categories: symbols.categories, ...symbols.search(request.query, { category: request.category, offset: request.offset, limit: 32 }) }
    },
    symbolPreview: async (_owner: unknown, appearance: { symbol: string; tint: string }, current: () => boolean) => ({ appearance, imageUrl: await assets.symbol(appearance as any, current) }),
    extensionAppearanceUpdate: async (_owner: unknown, request: any, current: () => boolean) => await selection.updateExtensionAppearance(request, current),
  } as any)
  const bridge = createLauncherPreloadBridge({ invoke: async (channel: string, ...args: unknown[]) => {
    const handler = handlers.get(channel)
    assert.ok(handler, `registered handler for ${channel}`)
    return await handler(event, ...args)
  } })
  try {
    const initial = await bridge.userRaycastState()
    assert.ok(isUserRaycastStatus(initial))
    assert.equal(initial.selectedId, id)
    assert.equal(initial.digest, digest)
    assert.equal(initial.enabled, false, 'the fixture stays disabled throughout icon editing')
    assert.equal(initial.extensionAppearance, null)

    const catalogRequest = { query: 'star', category: 'all', offset: 0 }
    const page = await bridge.userRaycastSymbolCatalog(catalogRequest)
    assert.equal(page.request.query, 'star')
    assert.ok(page.categories.some(category => category.id === 'all'))
    assert.equal(rendererFactoryCalls, 0, 'catalog browsing does not create a native renderer')

    const appearance = { symbol: 'sparkles', tint: 'blue' as const }
    const preview = await bridge.userRaycastSymbolPreview(appearance)
    assert.deepEqual(preview.appearance, appearance)
    assert.equal(preview.imageUrl, imageUrl)
    assert.equal(rendererFactoryCalls, 1)
    assert.equal(rendererCalls, 1)

    writes.length = 0
    const saved = await bridge.userRaycastExtensionAppearanceUpdate({ id, digest, appearance, previousAppearance: null })
    assert.ok(isUserRaycastStatus(saved))
    assert.equal(saved.enabled, false)
    assert.deepEqual(saved.extensionAppearance, appearance)
    await syncPromise
    assert.deepEqual(assets.icons().map(row => row.installationId), [id])
    assert.equal(rendererCalls, 1, 'saving reuses preview pixels')
    assert.deepEqual(writes, [LAUNCHER_EXTENSION_APPEARANCES_SETTING])

    const reset = await bridge.userRaycastExtensionAppearanceUpdate({ id, digest, appearance: null, previousAppearance: appearance })
    assert.equal(reset.extensionAppearance, null)
    assert.equal(reset.enabled, false)
    await syncPromise
    assert.deepEqual(assets.icons(), [])
    assert.deepEqual(writes, [LAUNCHER_EXTENSION_APPEARANCES_SETTING, LAUNCHER_EXTENSION_APPEARANCES_SETTING])
    assert.deepEqual(repository.getSetting('favorites', []), [`user-raycast:${id}:run`])
    assert.deepEqual(repository.getSetting('searchEngine.excludedItems', []), ['other-provider:keep'])
    assert.deepEqual(repository.getSetting('searchEngine.commandAliases', []), [{ installationId: id, command: 'run', alias: 'Launch' }])
    assert.equal(closes, 0, 'saving and resetting do not close or enable the installation')
    assert.equal(existsSync(marker), false, 'the command module remains inert')

    // A warm pixel cache does not authorize an update after the installed bundle changes.
    const installedRoot = id === 'legacy' ? legacyRoot : join(catalogRoot, id)
    writeFileSync(join(installedRoot, 'current', 'run.js'), 'tampered command bytes')
    writes.length = 0
    await assert.rejects(bridge.userRaycastExtensionAppearanceUpdate({ id, digest, appearance, previousAppearance: null }), /installed extension changed|icon choices|selection|could not be confirmed/i)
    assert.deepEqual(writes, [])
    assert.deepEqual(store.read(), [])
    assert.equal(rendererCalls, 1)

    await assets.close()
    await repository.close()
    repository = await LauncherPersistenceRepository.open({ userDataPath: join(root, 'data'), secureStorageAvailable: false })
    repositoryToClose = repository
    assert.deepEqual(repository.getSetting(LAUNCHER_EXTENSION_APPEARANCES_SETTING, []), [])
    assert.deepEqual(repository.getSetting('favorites', []), [`user-raycast:${id}:run`])
    assert.deepEqual(repository.getSetting('searchEngine.excludedItems', []), ['other-provider:keep'])
    assert.deepEqual(repository.getSetting('searchEngine.commandAliases', []), [{ installationId: id, command: 'run', alias: 'Launch' }])
  } finally {
    // Keep cleanup idempotent when the test itself closes and reopens the repository.
    await assets.close()
  }
})
