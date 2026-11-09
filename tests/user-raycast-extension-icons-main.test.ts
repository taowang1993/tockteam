import assert from 'node:assert/strict'
import { crc32, deflateSync } from 'node:zlib'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import ts from 'typescript'
// @ts-expect-error First-party AST helper extracts production expressions without importing Main.
import { rootSearchMainBindings } from '../scripts/user-raycast-root-search-proof.mjs'
import { createLauncherExtensionAppearanceStore } from '../src/launcher-extension-appearance-store.ts'
import { createLauncherExtensionIconAssets } from '../src/launcher-extension-icon-assets.ts'
import { createLauncherSymbolCatalog } from '../src/launcher-symbol-catalog.ts'
import { createLauncherCoreSearch } from '../src/launcher-core-search.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { createUserRaycastLauncherSearch } from '../src/user-raycast-launcher-search.ts'
import { LAUNCHER_EXTENSION_APPEARANCES_SETTING } from '../src/launcher-extension-appearances.ts'
import type { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { LauncherActionStore, type LauncherInternalResultItem } from '../src/launcher-actions.ts'
import { createLauncherResultImages } from '../src/launcher-result-images.ts'
import { LAUNCHER_RESULT_IMAGES_IPC, type LauncherResultImagePatch } from '../src/launcher-result-images-contract.ts'
import { registerLauncherIpcHandlers } from '../src/launcher-ipc.ts'
import { LAUNCHER_IPC_CHANNELS } from '../src/launcher-contract.ts'

function expression(part: string, context: Record<string, unknown>): any {
  const source = `(${rootSearchMainBindings(part)})`
  const code = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText
  return runInNewContext(code, context)
}

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type), data]), result = Buffer.alloc(data.length + 12)
  result.writeUInt32BE(data.length, 0); body.copy(result, 4); result.writeUInt32BE(crc32(body), data.length + 8)
  return result
}
function png(width: number, height: number, seed: number): Buffer {
  const header = Buffer.alloc(13); header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6
  const pixels = Buffer.alloc(height * (width * 4 + 1))
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const offset = y * (width * 4 + 1) + 1 + x * 4
    pixels[offset] = seed; pixels[offset + 1] = 255 - seed; pixels[offset + 2] = seed ^ 0x80; pixels[offset + 3] = 255
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))])
}
const renderedURL = `data:image/png;base64,${png(80, 80, 90).toString('base64')}`
const alternateURL = `data:image/png;base64,${png(80, 80, 200).toString('base64')}`
const noop = async () => undefined
const closed = () => ({ close: noop })

function flushContext(userRaycastIconAssets: Readonly<{ close: () => Promise<void> }>): Record<string, unknown> {
  return {
    AggregateError,
    userRaycastLinks: { cancel: () => undefined },
    userRaycastSelection: { dismissPreferences: () => undefined, closePreferences: noop },
    userRaycastFetchAbort: new AbortController(), userRaycastBuildAbort: new AbortController(),
    userRaycastFetchDone: Promise.resolve(), userRaycastBuildDone: Promise.resolve(),
    userRaycastBuildOwners: new Set(), userRaycastBuildStorage: undefined,
    userRaycastApplications: closed(), userRaycastSelections: closed(), userRaycastApplicationHelper: closed(),
    userRaycastClipboardPreparer: closed(), userRaycastRefresh: { stop: noop }, userRaycast: closed(),
    destroyUserRaycastMenu: () => undefined, trustedRaycast: closed(), launcherCustomBrowser: closed(),
    discovery: closed(), fileSearch: closed(), network: closed(), os: closed(), terminal: closed(), workflow: closed(), local: closed(), coreSearch: closed(),
    userRaycastIconAssets,
    retryUserRaycastGitSourceCleanup: async () => {},
    commandShortcutRecording: undefined,
    commandShortcutIntents: undefined,
    commandShortcutRegistrations: undefined,
    launcherResultImages: undefined,
  }
}

function privateFixture(t: import('node:test').TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-main-extension-icons-')), source = join(root, 'source')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(join(source, 'assets'), { recursive: true })
  const extensionPNG = png(2, 2, 20), commandPNG = png(2, 2, 220), marker = join(root, 'command-imported')
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'main-icons-fixture', title: 'Main Icons', author: 'Fixture', icon: 'extension.png', commands: [
    { name: 'run', mode: 'view' }, { name: 'own', mode: 'view', icon: 'own.png' },
  ] }))
  for (const name of ['run', 'own']) writeFileSync(join(source, `${name}.js`), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'must not execute')`)
  writeFileSync(join(source, 'assets', 'extension.png'), extensionPNG); writeFileSync(join(source, 'assets', 'own.png'), commandPNG)
  const legacyRoot = join(root, 'legacy'), install = new UserRaycastInstall(legacyRoot), candidate = install.prepare(source, 'run')
  install.approve(candidate.digest); install.enable()
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot })
  return { root, source, legacyRoot, marker, extensionPNG, commandPNG, candidate, catalog }
}

test('the actual Main appearance-store binding prepares non-reset icons before persistence', async () => {
  const signal = new AbortController().signal
  let writes = 0, preparationCalls = 0
  const repository = {
    getSetting: (_key: string, fallback: unknown) => fallback,
    updateSetting: async () => { writes++ },
  } as unknown as Pick<LauncherPersistenceRepository, 'getSetting' | 'updateSetting'>
  const commandSettingsOperations = { run: async (operation: () => Promise<void>) => await operation(), signal: () => signal, changed: () => undefined }
  const userRaycastIconAssets = { symbol: async () => { preparationCalls++; throw Error('The extension icon could not be prepared.') } }
  const store = expression('appearance-store', { createLauncherExtensionAppearanceStore, repository, commandSettingsOperations, userRaycastIconAssets })
  const request = { id: 'legacy', digest: 'a'.repeat(64), appearance: { symbol: 'sparkles', tint: 'blue' }, previousAppearance: null }
  await assert.rejects(store.write(request, () => true, []), /could not be prepared/u)
  assert.equal(preparationCalls, 1)
  assert.equal(writes, 0, 'failed pixels must prevent committing the saved choice')
})

test('actual Darwin Main initialization, store and sync wire symbols, original command art, reset and no-rescan', async t => {
  const f = privateFixture(t), state = new Map<string, unknown>(), imageExtension = `data:image/png;base64,${png(80, 80, 30).toString('base64')}`
  const imageOwn = `data:image/png;base64,${png(80, 80, 170).toString('base64')}`
  const redChoice = `data:image/png;base64,${png(80, 80, 210).toString('base64')}`
  let rendererFactories = 0, symbolCalls = 0, scanCalls = 0, writes = 0, failNextWrite = false, failAfterWrite = false, syncCalls = 0
  let rendererPath = ''
  const repository = {
    getSetting<T>(key: string, fallback: T): T { return (state.has(key) ? state.get(key) : fallback) as T },
    async updateSetting(key: string, value: unknown) {
      writes++
      if (failNextWrite) { failNextWrite = false; throw Error('injected settings write failure') }
      state.set(key, value)
      if (failAfterWrite) { failAfterWrite = false; throw Error('injected lost settings confirmation') }
    },
  } as unknown as Pick<LauncherPersistenceRepository, 'getSetting' | 'updateSetting'>
  const trustedCandidateRoot = join(f.root, 'trusted')
  const context: Record<string, unknown> = {
    process: { platform: 'darwin' }, repository, trustedCandidateRoot,
    join,
    LAUNCHER_EXTENSION_APPEARANCES_SETTING,
    createLauncherExtensionIconAssets,
    createUserRaycastLauncherSearch,
    createLauncherMacSymbolRenderer: (path: string) => {
      rendererFactories++; rendererPath = path
      return {
        render: async (appearance: { symbol: string; tint: string }) => {
          symbolCalls++
          if (appearance.symbol === 'heart') throw Error('/private/native render failure')
          return appearance.tint === 'red' ? redChoice : alternateURL
        },
        renderArtwork: async (bytes: Buffer) => { scanCalls++; return bytes.equals(f.extensionPNG) ? imageExtension : bytes.equals(f.commandPNG) ? imageOwn : renderedURL },
      }
    },
    loadLauncherSymbolCatalog: async (_signal: AbortSignal) => createLauncherSymbolCatalog(),
    launcherCore: undefined,
    launcherResultImages: undefined,
  }
  const assets = expression('icon-assets', context) as ReturnType<typeof createLauncherExtensionIconAssets>
  const provider = expression('provider', {
    ...context, userRaycastCatalog: f.catalog, commandFallbacks: { read: () => [], write: () => undefined }, userRaycastIconAssets: assets,
  }) as ReturnType<typeof createUserRaycastLauncherSearch>
  context.userRaycastIconAssets = assets
  context.syncCommandShortcuts = () => undefined
  let loads = 0
  const core = createLauncherCoreSearch({
    loadIndexedItems: async signal => { loads++; return await provider.loadIndexedItems(signal) },
  })
  context.launcherCore = core; context.coreSearch = core
  context.syncLauncherPersistentSets = () => { syncCalls++ }
  context.appendLog = async () => undefined
  const sync = expression('persistent-sync', context) as () => void
  const signal = new AbortController().signal
  const commandSettingsOperations = { run: async (operation: () => Promise<void>) => await operation(), signal: () => signal, changed: () => sync() }
  const store = expression('appearance-store', { ...context, createLauncherExtensionAppearanceStore, commandSettingsOperations, userRaycastIconAssets: assets }) as ReturnType<typeof createLauncherExtensionAppearanceStore>
  const appearanceKey = LAUNCHER_EXTENSION_APPEARANCES_SETTING
  const previous: readonly { installationId: string; symbol: string; tint: 'blue' }[] = []
  const queryOptions = { fuzziness: 0, maxSearchResultItems: 10, searchEngineId: 'fuzzysort' as const }
  let phase = 'failed choice'
  try {
    const broken = { id: 'legacy', digest: f.candidate.digest, appearance: { symbol: 'heart', tint: 'red' as const }, previousAppearance: null }
    await assert.rejects(store.write(broken, () => true, previous), /could not be prepared/u)
    assert.equal(writes, 0, 'failed native-free preparation prevents appearance persistence')

    phase = 'valid choice'
    const chosen = { id: 'legacy', digest: f.candidate.digest, appearance: { symbol: 'sparkles', tint: 'blue' as const }, previousAppearance: null }
    await store.write(chosen, () => true, previous)
    assert.equal(writes, 1)
    assert.equal(rendererFactories, 1, 'the packaged renderer factory is lazy and process-local')
    assert.equal(rendererPath, join(trustedCandidateRoot, 'user-raycast', 'menu-native.node'))
    phase = 'initial indexed scan'
    await new Promise<void>(resolve => setImmediate(resolve))
    const selected = await core.search('', queryOptions)
    const selectedRows = selected.sections.flatMap(section => section.items)
    assert.equal(selectedRows.find(row => row.id === 'user-raycast:legacy:run')!.imageUrl, alternateURL)
    assert.equal(selectedRows.find(row => row.id === 'user-raycast:legacy:own')!.imageUrl, imageOwn)
    assert.equal(symbolCalls, 2, 'the rejected choice was retried and the accepted one rendered once')
    assert.ok(syncCalls >= 1)

    phase = 'stale choice'
    const saved = store.read()
    await assert.rejects(store.write(chosen, () => true, previous), /changed/u, 'stale previous settings cannot overwrite the accepted choice')
    assert.equal(writes, 1)

    phase = 'failed persistence'
    failNextWrite = true
    await assert.rejects(store.write({ ...chosen, appearance: { symbol: 'sparkles', tint: 'red' as const }, previousAppearance: { symbol: 'sparkles', tint: 'blue' as const } }, () => true, saved), /injected settings write failure/u)
    assert.equal(writes, 2)
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal((await core.search('', queryOptions)).sections.flatMap(section => section.items).find(row => row.id === 'user-raycast:legacy:run')!.imageUrl, alternateURL,
      'failed writes synchronize from the repository’s confirmed setting')

    phase = 'lost write confirmation'
    failAfterWrite = true
    await assert.rejects(store.write({ ...chosen, appearance: { symbol: 'sparkles', tint: 'red' as const }, previousAppearance: { symbol: 'sparkles', tint: 'blue' as const } }, () => true, saved), /lost settings confirmation/u)
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal((await core.search('', queryOptions)).sections.flatMap(section => section.items).find(row => row.id === 'user-raycast:legacy:run')!.imageUrl, redChoice,
      'lost confirmation synchronizes the actual committed choice')

    phase = 'reset'
    const reset = { id: 'legacy', digest: f.candidate.digest, appearance: null, previousAppearance: { symbol: 'sparkles', tint: 'red' as const } }
    await store.write(reset, () => true, store.read())
    await new Promise<void>(resolve => setImmediate(resolve))
    const restored = (await core.search('', queryOptions)).sections.flatMap(section => section.items)
    assert.equal(restored.find(row => row.id === 'user-raycast:legacy:run')!.imageUrl, imageExtension)
    assert.equal(restored.find(row => row.id === 'user-raycast:legacy:own')!.imageUrl, imageOwn)
    assert.equal(loads, 1, 'appearance save, failed write and reset do not rescan installed commands')
    assert.deepEqual(state.get(appearanceKey), [], 'reset removes the saved appearance row')
    assert.equal(scanCalls, 2, 'the installed row icons are scanned once, without rescan on appearance changes')
    assert.equal(existsSync(f.marker), false)
  } catch (error) { throw new Error(`${phase}: ${error instanceof Error ? error.message : String(error)}`) }
  finally { await core.close(); await assets.close() }
})

test('non-Mac Main initialization avoids the artwork renderer and service factory', () => {
  let factories = 0, nativeFactories = 0
  const assets = expression('icon-assets', {
    process: { platform: 'linux' }, repository: {}, trustedCandidateRoot: '/private/fake/resources',
    LAUNCHER_EXTENSION_APPEARANCES_SETTING,
    createLauncherExtensionIconAssets: () => { factories++; throw Error('must not create') },
    createLauncherMacSymbolRenderer: () => { nativeFactories++; throw Error('must not load') },
    loadLauncherSymbolCatalog: async () => { throw Error('must not read') }, launcherCore: undefined,
  })
  assert.equal(assets, undefined)
  assert.equal(factories, 0)
  assert.equal(nativeFactories, 0)
})

test('startup icon publication does not supersede a query already loading extension commands', async t => {
  const f = privateFixture(t), started = Promise.withResolvers<void>(), release = Promise.withResolvers<readonly any[]>(), published = Promise.withResolvers<void>()
  const settings = [{ installationId: 'legacy', symbol: 'sparkles', tint: 'blue' }]
  const repository = { getSetting: (key: string, fallback: unknown) => key === LAUNCHER_EXTENSION_APPEARANCES_SETTING ? settings : fallback }
  const row = { id: 'user-raycast:legacy:run', name: 'Run', description: 'Inert', sourceExtension: 'User Extensions', inheritsExtensionIcon: true, imageUrl: renderedURL,
    defaultAction: { argument: 'run', handlerKey: 'user-raycast-open', description: 'Open Command' } }
  const core = createLauncherCoreSearch({ loadIndexedItems: async () => { started.resolve(); return await release.promise } })
  const context: Record<string, unknown> = {
    process: { platform: 'darwin' }, repository, trustedCandidateRoot: join(f.root, 'trusted'), join,
    LAUNCHER_EXTENSION_APPEARANCES_SETTING,
    createLauncherExtensionIconAssets,
    createLauncherMacSymbolRenderer: () => ({ render: async () => alternateURL, renderArtwork: async () => renderedURL }),
    loadLauncherSymbolCatalog: async () => createLauncherSymbolCatalog(),
    launcherCore: { replaceExtensionIcons: (icons: readonly { installationId: string; imageUrl: string }[]) => { core.replaceExtensionIcons(icons); published.resolve() } },
    launcherResultImages: undefined,
  }
  const assets = expression('icon-assets', context) as ReturnType<typeof createLauncherExtensionIconAssets>
  const query = core.search('', { fuzziness: 0, maxSearchResultItems: 10, searchEngineId: 'fuzzysort' })
  try {
    await started.promise
    await assets.synchronize()
    await published.promise
    release.resolve([row])
    const result = await query
    assert.equal(result.sections.flatMap(section => section.items).find(item => item.id === row.id)?.imageUrl, alternateURL)
  } finally {
    release.resolve([row]); await Promise.allSettled([query]); await core.close(); await assets.close()
  }
})

test('actual Main refreshes late chosen and reset images only for the current registered result owner', async t => {
  const f = privateFixture(t), owner = { role: 'launcher' as const, webContentsId: 41 }
  let choices: unknown[] = [], scans = 0, nextAction = 0, sends = 0
  const row: LauncherInternalResultItem = { id: 'user-raycast:legacy:run', name: 'Run', description: 'Inert', sourceExtension: 'User Extensions',
    inheritsExtensionIcon: true, imageKey: 'ueli-command', imageUrl: renderedURL,
    defaultAction: { handlerKey: 'user-raycast-open', argument: 'inert', description: 'Open Command' } }
  const core = createLauncherCoreSearch({ loadIndexedItems: async () => { scans++; return [row] } })
  const actions = new LauncherActionStore({ createId: () => `test-${++nextAction}`, execute: async () => undefined })
  const session = {}, url = 'file:///owned/launcher.html', patches: LauncherResultImagePatch[] = []
  const window = { isDestroyed: () => false, webContents: { id: 41, isDestroyed: () => false, session: session as unknown,
    getURL: () => url, mainFrame: { url }, send: (channel: string, patch: LauncherResultImagePatch) => { assert.equal(channel, LAUNCHER_RESULT_IMAGES_IPC); sends++; patches.push(patch) } } }
  let registered = true
  const context: Record<string, any> = {
    process: { platform: 'darwin' }, repository: { getSetting: (_key: string, _fallback: unknown) => choices }, trustedCandidateRoot: join(f.root, 'trusted'), join,
    LAUNCHER_EXTENSION_APPEARANCES_SETTING, createLauncherExtensionIconAssets, createLauncherResultImages, LAUNCHER_RESULT_IMAGES_IPC,
    createLauncherMacSymbolRenderer: () => ({ render: async () => alternateURL, renderArtwork: async () => renderedURL }),
    loadLauncherSymbolCatalog: async () => createLauncherSymbolCatalog(), launcherCore: core, coreSearch: core, actions,
    launcherResultImages: undefined, quitting: false, BrowserWindow: { getAllWindows: () => [window] }, launcherSession: session,
    launcherWindowRegistry: { roleOf: () => registered ? 'launcher' : undefined }, urlPolicy: { isAllowed: (role: string, candidate: string) => role === 'launcher' && candidate === url },
  }
  const assets = expression('icon-assets', context) as ReturnType<typeof createLauncherExtensionIconAssets>
  context.userRaycastIconAssets = assets
  const images = expression('result-images', context) as ReturnType<typeof createLauncherResultImages>
  context.launcherResultImages = images
  const handlers = new Map<string, (...args: any[]) => any>()
  const dispose = registerLauncherIpcHandlers({ actions, guard: { assert: () => owner }, ipcMain: {
    handle: (channel, handler) => { handlers.set(channel, handler) }, removeHandler: channel => { handlers.delete(channel) },
  }, search: term => core.search(term, { fuzziness: 0, maxSearchResultItems: 10, searchEngineId: 'fuzzysort' }), onPublished: expression('image-publication', context) })
  const search = async () => await handlers.get(LAUNCHER_IPC_CHANNELS.search)!({ sender: {} }, { searchTerm: '', fuzziness: 0, maxSearchResultItems: 10, searchEngineId: 'fuzzysort' })
  try {
    const initial = await search()
    assert.equal(initial.after[0].imageUrl, renderedURL)
    const actionId = initial.after[0].defaultAction.actionId, inspected = actions.inspect({ owner, resultSetId: initial.resultSetId, actionId })
    choices = [{ installationId: 'legacy', symbol: 'sparkles', tint: 'blue' }]
    await assets.synchronize()
    assert.equal(sends, 1)
    assert.equal(patches[0]?.resultSetId, initial.resultSetId)
    assert.equal(patches[0]?.assets[0], alternateURL)
    assert.equal(actions.inspect({ owner, resultSetId: initial.resultSetId, actionId }), inspected, 'the same opaque action lease survives the image event')
    choices = []; await assets.synchronize()
    assert.equal(patches[1]?.assets[0], renderedURL, 'reset restores the authenticated original without scanning again')
    assert.equal(scans, 1)
    for (const unavailable of [
      () => { window.webContents.session = {} },
      () => { registered = false },
      () => { window.webContents.mainFrame.url = 'file:///foreign.html' },
      () => { context.quitting = true },
    ]) {
      window.webContents.session = session; registered = true; window.webContents.mainFrame.url = url; context.quitting = false
      choices = []; await assets.synchronize(); await search()
      const before: number = sends
      unavailable(); choices = [{ installationId: 'legacy', symbol: 'sparkles', tint: 'blue' }]; await assets.synchronize()
      assert.equal(sends, before, 'unregistered, foreign-session, navigated and quitting windows receive no pixels')
    }
  } finally { dispose(); images.close(); await assets.close(); await core.close() }
})

test('the actual Main flush closes and drains the injected extension icon service', async () => {
  const entered = Promise.withResolvers<void>(), gate = Promise.withResolvers<string>()
  let closeCalls = 0, renderedCurrent: (() => boolean) | undefined, flushSettled = false
  const assets = createLauncherExtensionIconAssets({
    renderer: () => ({
      render: async (_appearance, isCurrent) => { renderedCurrent = isCurrent; entered.resolve(); return await gate.promise },
      renderArtwork: async () => renderedURL,
    }),
    catalog: async () => createLauncherSymbolCatalog(), readAppearances: () => [], publish: () => undefined,
  })
  const userRaycastIconAssets = { close: async () => { closeCalls++; await assets.close() } }
  const context = flushContext(userRaycastIconAssets)
  context.userRaycastApplications = { close: async () => { throw Error('injected legacy application cleanup failure') } }
  let pending: Promise<string> | undefined, flushing: Promise<unknown> | undefined
  try {
    pending = assets.symbol({ symbol: 'sparkles', tint: 'blue' }, () => true)
    await entered.promise
    const flush = expression('flush', context)
    flushing = flush().then((value: unknown) => { flushSettled = true; return value }, (error: unknown) => { flushSettled = true; throw error })
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(closeCalls, 1, 'production flush must close extension artwork work')
    assert.equal(flushSettled, false, 'flush must wait for admitted icon work to settle')
    assert.equal(renderedCurrent?.(), false, 'closing retires the current native-render callback')
    gate.resolve(renderedURL)
    const [pendingResult, flushResult] = await Promise.allSettled([pending, flushing])
    assert.equal(flushSettled, true)
    assert.equal(pendingResult.status, 'rejected')
    assert.equal(flushResult.status, 'rejected')
    const messages = (error: unknown): string[] => {
      if (!error || typeof error !== 'object') return [String(error)]
      const value = error as { message?: unknown; errors?: unknown }
      return [typeof value.message === 'string' ? value.message : '', ...(Array.isArray(value.errors) ? value.errors.flatMap(messages) : [])]
    }
    assert.ok(messages((flushResult as PromiseRejectedResult).reason).some(message => message.includes('injected legacy application cleanup failure')),
      'icon teardown must not hide an independent legacy cleanup error')
  } finally {
    gate.resolve(renderedURL)
    await Promise.allSettled([pending, flushing])
    await assets.close()
  }
})

test('an early fetch cleanup failure still drains icon work and preserves the original error', async () => {
  const fetched = Promise.withResolvers<void>(), icons = Promise.withResolvers<void>()
  const original = Error('injected fetch cleanup failure')
  let closeCalls = 0, settled = false
  const context = flushContext({ close: async () => { closeCalls++; await icons.promise } })
  context.userRaycastFetchDone = fetched.promise
  const flush = expression('flush', context) as () => Promise<void>
  const outcome = flush().then(
    () => { settled = true; return { error: undefined } },
    (error: unknown) => { settled = true; return { error } },
  )
  try {
    fetched.reject(original)
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(closeCalls, 1)
    assert.equal(settled, false)
    icons.resolve()
    const error = (await outcome).error
    if (error instanceof AggregateError) {
      assert.ok(error.errors.length)
      for (const reason of error.errors) assert.equal(reason, original)
    } else assert.equal(error, original)
  } finally { fetched.resolve(); icons.resolve(); await outcome }
})

test('Main cleanup succeeds normally and retains both independent failures', async () => {
  let iconCloses = 0, coreCloses = 0
  const cleanupOrder: string[] = []
  const clean = flushContext({ close: async () => { cleanupOrder.push('assets'); iconCloses++ } })
  clean.launcherResultImages = { close: () => { cleanupOrder.push('images') } }
  clean.coreSearch = { close: async () => { coreCloses++ } }
  await expression('flush', clean)()
  assert.equal(iconCloses, 1)
  assert.equal(coreCloses, 1)
  assert.deepEqual(cleanupOrder, ['images', 'assets'], 'display observers retire before assets publish their closing reset')

  const fetched = Promise.withResolvers<void>()
  const legacyError = Error('independent fetch failure'), iconError = Error('independent icon failure')
  const failed = flushContext({ close: async () => { throw iconError } })
  failed.userRaycastFetchDone = fetched.promise
  const outcome = (expression('flush', failed)() as Promise<void>).then(
    () => undefined,
    (error: unknown) => error,
  )
  fetched.reject(legacyError)
  const error = await outcome as { errors?: unknown[] } | undefined
  assert.ok(error && error.errors)
  assert.ok(error.errors.includes(legacyError))
  assert.ok(error.errors.includes(iconError))
})
