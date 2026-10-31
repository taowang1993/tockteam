import assert from 'node:assert/strict'
import { crc32, deflateSync } from 'node:zlib'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import ts from 'typescript'
// @ts-expect-error First-party AST helper extracts production expressions without importing Main.
import { rootSearchMainBindings } from '../scripts/user-raycast-root-search-proof.mjs'
import { createLauncherExtensionIconAssets } from '../src/launcher-extension-icon-assets.ts'
import { createLauncherSymbolCatalog } from '../src/launcher-symbol-catalog.ts'
import { snapshotUserRaycastSymbolCatalogPage, snapshotUserRaycastSymbolPreview, type UserRaycastSymbolCatalogRequest } from '../src/user-raycast-symbol-picker-contract.ts'
import { LAUNCHER_EXTENSION_APPEARANCES_SETTING } from '../src/launcher-extension-appearances.ts'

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
function previewPNG(seed: number): string {
  const width = 80, height = 80, header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6
  const pixels = Buffer.alloc(height * (width * 4 + 1))
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const offset = y * (width * 4 + 1) + 1 + x * 4
    pixels[offset] = seed; pixels[offset + 1] = 255 - seed; pixels[offset + 2] = seed ^ 0x80; pixels[offset + 3] = 255
  }
  const bytes = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))])
  return `data:image/png;base64,${bytes.toString('base64')}`
}

test('actual Main symbol callbacks paginate without native rendering and bind previews and updates to current generation', async () => {
  let generation = 3, quitting = false, rendererFactories = 0, symbolRenders = 0, updateCurrent: (() => boolean) | undefined
  let updatedRequest: unknown
  const url = previewPNG(80), catalog = createLauncherSymbolCatalog()
  const mainCatalog = Object.freeze({ ...catalog, search: (query: string, options?: { category?: string; offset?: number; limit?: number }) =>
    catalog.search(query, { category: options?.category ?? 'all', offset: options?.offset ?? 0, limit: options?.limit ?? 32 }) })
  const repository = { getSetting: (_key: string, fallback: unknown) => fallback }
  const service = createLauncherExtensionIconAssets({
    renderer: () => { rendererFactories++; return { render: async () => { symbolRenders++; return url }, renderArtwork: async () => url } },
    catalog: async () => mainCatalog, readAppearances: () => [], publish: () => undefined,
  })
  const context: Record<string, unknown> = {
    process: { platform: 'darwin' }, join: (...parts: string[]) => parts.join('/'), trustedCandidateRoot: '/private/test-resources',
    repository, LAUNCHER_EXTENSION_APPEARANCES_SETTING, createLauncherExtensionIconAssets,
    createLauncherMacSymbolRenderer: () => { throw Error('the test must not construct native code') },
    loadLauncherSymbolCatalog: async () => mainCatalog, launcherCore: undefined,
    launcherOwnerGeneration: generation, quitting, userRaycastIconAssets: service,
    presentCommandShortcuts: (state: unknown) => state,
    userRaycastSelection: { updateExtensionAppearance: async (request: unknown, current: () => boolean) => { updatedRequest = request; updateCurrent = current; return current() } },
  }
  const catalogCallback = expression('symbol-catalog', context) as (_owner: unknown, request: UserRaycastSymbolCatalogRequest, current: () => boolean) => Promise<unknown>
  const previewCallback = expression('symbol-preview', context) as (_owner: unknown, appearance: { symbol: string; tint: string }, current: () => boolean) => Promise<unknown>
  const updateCallback = expression('appearance-update', context) as (_owner: unknown, request: unknown, current: () => boolean) => Promise<unknown>
  try {
    const request = { query: '', category: 'all', offset: 32 }
    const page = snapshotUserRaycastSymbolCatalogPage(JSON.parse(JSON.stringify(await catalogCallback({}, request, () => true))))
    assert.ok(page)
    assert.deepEqual(page.request, request)
    assert.equal(page.symbols.length, 32)
    assert.equal(page.hasMore, true)
    assert.equal(rendererFactories, 0, 'catalog metadata stays independent of the native renderer')

    const appearance = { symbol: 'sparkles', tint: 'blue' as const }
    const preview = snapshotUserRaycastSymbolPreview(JSON.parse(JSON.stringify(await previewCallback({}, appearance, () => true))))
    assert.ok(preview)
    assert.deepEqual(preview.appearance, appearance)
    assert.equal(preview.imageUrl, url)
    assert.equal(rendererFactories, 1)
    assert.equal(symbolRenders, 1)

    const update = { id: 'legacy', digest: 'a'.repeat(64), appearance, previousAppearance: null }
    assert.equal(await updateCallback({}, update, () => true), true)
    assert.deepEqual(updatedRequest, update)
    assert.equal(updateCurrent?.(), true)
    generation++
    context.launcherOwnerGeneration = generation
    assert.equal(updateCurrent?.(), false, 'a callback guard retires when Main advances owner generation')

    // Main bindings close over the context's mutable globals, so toggling quitting retires late work.
    context.quitting = true
    await assert.rejects(previewCallback({}, { symbol: 'star', tint: 'red' }, () => true), /canceled/u)
  } finally { await service.close() }
})

test('actual Main callbacks fail with a fixed message when Darwin icon assets are unavailable', async () => {
  const context: Record<string, unknown> = {
    process: { platform: 'linux' }, repository: {}, trustedCandidateRoot: '/private/test-resources',
    LAUNCHER_EXTENSION_APPEARANCES_SETTING,
    createLauncherExtensionIconAssets: () => { throw Error('Non-Mac hosts must not create icon assets') },
  }
  context.userRaycastIconAssets = expression('icon-assets', context)
  context.launcherOwnerGeneration = 0
  context.quitting = false
  context.userRaycastSelection = undefined
  assert.equal(context.userRaycastIconAssets, undefined)
  const catalog = expression('symbol-catalog', context)
  const preview = expression('symbol-preview', context)
  const request = { query: '', category: 'all', offset: 0 }
  const appearance = { symbol: 'star', tint: 'blue' }
  await assert.rejects(catalog({}, request, () => true), /Symbol choices are unavailable/u)
  await assert.rejects(preview({}, appearance, () => true), /Icon previews are unavailable/u)
})

test('actual Main retires catalog and preview replies when generation or quitting changes during the wait', async () => {
  for (const part of ['symbol-catalog', 'symbol-preview'] as const) {
    const entered = Promise.withResolvers<void>(), release = Promise.withResolvers<void>()
    const catalog = createLauncherSymbolCatalog(), url = previewPNG(90)
    let renders = 0
    const service = createLauncherExtensionIconAssets({
      catalog: async () => {
        if (part === 'symbol-catalog') { entered.resolve(); await release.promise }
        return catalog
      },
      renderer: () => ({ render: async () => { renders++; entered.resolve(); await release.promise; return url }, renderArtwork: async () => url }),
      readAppearances: () => [], publish: () => undefined,
    })
    const context: Record<string, unknown> = { userRaycastIconAssets: service, launcherOwnerGeneration: 7, quitting: false }
    const callback = expression(part, context)
    const pending = callback({}, part === 'symbol-catalog' ? { query: '', category: 'all', offset: 0 } : { symbol: 'sparkles', tint: 'blue' }, () => true) as Promise<unknown>
    try {
      await entered.promise
      if (part === 'symbol-catalog') context.launcherOwnerGeneration = 8
      else context.quitting = true
      release.resolve()
      await assert.rejects(pending, /canceled/u)
      assert.equal(renders, part === 'symbol-preview' ? 1 : 0)
    } finally { release.resolve(); await Promise.allSettled([pending]); await service.close() }
  }
})
