import assert from 'node:assert/strict'
import { crc32, deflateSync } from 'node:zlib'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { createUserRaycastLauncherSearch } from '../src/user-raycast-launcher-search.ts'
import { createLauncherExtensionIconAssets } from '../src/launcher-extension-icon-assets.ts'
import { createLauncherCoreSearch, type LauncherSearchOptions } from '../src/launcher-core-search.ts'
import type { LauncherActionRecord } from '../src/launcher-actions.ts'
import { createLauncherSymbolCatalog } from '../src/launcher-symbol-catalog.ts'

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type), data]), result = Buffer.alloc(data.length + 12)
  result.writeUInt32BE(data.length, 0); body.copy(result, 4); result.writeUInt32BE(crc32(body), data.length + 8)
  return result
}
function png(seed: number): Buffer {
  const header = Buffer.alloc(13); header.writeUInt32BE(2, 0); header.writeUInt32BE(2, 4); header[8] = 8; header[9] = 6
  const pixels = Buffer.alloc(2 * 9)
  for (let index = 0; index < 4; index++) {
    const offset = Math.floor(index / 2) * 9 + 1 + index % 2 * 4
    pixels[offset] = seed; pixels[offset + 1] = 255 - seed; pixels[offset + 2] = seed ^ 0x80; pixels[offset + 3] = 255
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))])
}
function renderedPNG(seed = 90): Buffer {
  const header = Buffer.alloc(13); header.writeUInt32BE(80, 0); header.writeUInt32BE(80, 4); header[8] = 8; header[9] = 6
  const pixels = Buffer.alloc(80 * 321)
  for (let y = 0; y < 80; y++) for (let x = 0; x < 80; x++) {
    const offset = y * 321 + 1 + x * 4
    pixels[offset] = seed; pixels[offset + 1] = 255 - seed; pixels[offset + 2] = seed ^ 0x80; pixels[offset + 3] = 255
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))])
}

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-launcher-icons-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = join(root, 'source'), legacyRoot = join(root, 'legacy'), marker = join(root, 'command-imported')
  mkdirSync(join(source, 'assets'), { recursive: true })
  const extensionBytes = png(30), ownBytes = png(170)
  writeFileSync(join(source, 'package.json'), JSON.stringify({
    name: 'launcher-icon-fixture', title: 'Icon Fixture', author: 'Fixture Author', icon: 'extension.png',
    commands: [{ name: 'own', title: 'Own Icon', mode: 'view', icon: 'own.png' }, { name: 'inherit', title: 'Inherited Icon', mode: 'view' }],
  }))
  for (const command of ['own', 'inherit']) writeFileSync(join(source, `${command}.js`), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'must not execute')`)
  writeFileSync(join(source, 'assets', 'extension.png'), extensionBytes)
  writeFileSync(join(source, 'assets', 'own.png'), ownBytes)
  const legacy = new UserRaycastInstall(legacyRoot), candidate = legacy.prepare(source, 'own')
  legacy.approve(candidate.digest); legacy.enable()
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot })
  return { root, source, legacyRoot, marker, extensionBytes, ownBytes, candidate, catalog }
}

test('indexed command rows expose original admitted extension and own artwork through the injected scan', async t => {
  const f = fixture(t), calls: Buffer[] = []
  const ownOutput = `data:image/png;base64,${renderedPNG(90).toString('base64')}`
  const extensionOutput = `data:image/png;base64,${renderedPNG(140).toString('base64')}`
  const entry = f.catalog.entry.bind(f.catalog)
  let inventoryReads = 0
  f.catalog.entry = (id, options) => {
    inventoryReads++
    assert.deepEqual(options, { launcherArtwork: true })
    return entry(id, options)
  }
  const provider = createUserRaycastLauncherSearch(() => f.catalog, {
    readFallbacks: () => [], writeFallbacks: () => undefined,
    createIconScan: () => ({ image: async bytes => {
      if (!bytes) return
      calls.push(bytes)
      return bytes.equals(f.ownBytes) ? ownOutput : extensionOutput
    } }),
  })
  const rows = await provider.loadIndexedItems(new AbortController().signal)
  const own = rows.find(row => row.id === 'user-raycast:legacy:own')!
  const inherited = rows.find(row => row.id === 'user-raycast:legacy:inherit')!
  assert.equal(own.imageUrl, ownOutput)
  assert.equal(own.inheritsExtensionIcon, false)
  assert.equal(inherited.imageUrl, extensionOutput)
  assert.equal(inherited.inheritsExtensionIcon, true)
  assert.equal(calls.length, 2)
  assert.ok(calls.some(bytes => bytes.equals(f.extensionBytes)))
  assert.ok(calls.some(bytes => bytes.equals(f.ownBytes)))
  assert.equal(inventoryReads, 1, 'all command images use the single admitted inventory read')
  writeFileSync(join(f.source, 'assets', 'extension.png'), png(91))
  await provider.loadIndexedItems(new AbortController().signal)
  assert.equal(inventoryReads, 2)
  assert.ok(calls.slice(2).some(bytes => bytes.equals(f.extensionBytes)), 'later live-source edits cannot replace installed artwork')
  assert.ok(calls.every(bytes => !bytes.equals(png(91))))
  assert.equal(existsSync(f.marker), false, 'command files are never imported during icon discovery')
})

test('saved fallback rows keep original artwork while core choices overlay and reset without reindexing', async t => {
  const f = fixture(t), output = `data:image/png;base64,${renderedPNG().toString('base64')}`
  let loads = 0
  const provider = createUserRaycastLauncherSearch(() => f.catalog, {
    readFallbacks: () => [{ installationId: 'legacy', command: 'inherit' }], writeFallbacks: () => undefined,
    createIconScan: () => ({ image: async bytes => bytes ? output : undefined }),
  })
  const fallback = await provider.searchFallbacks('use search text')
  assert.equal(fallback[0]!.imageUrl, output)
  assert.equal(fallback[0]!.inheritsExtensionIcon, true)
  const chosen = `data:image/png;base64,${renderedPNG(200).toString('base64')}`
  const queryOptions: LauncherSearchOptions = { fuzziness: 0, maxSearchResultItems: 20, searchEngineId: 'fuzzysort' }
  const core = createLauncherCoreSearch({
    initialExtensionIcons: [{ installationId: 'legacy', imageUrl: chosen }],
    loadIndexedItems: async signal => { loads++; return await provider.loadIndexedItems(signal) },
    searchFallbacks: query => provider.searchFallbacks(query),
  })
  try {
    const selected = await core.search('force fallback path', queryOptions)
    const selectedFallback = selected.sections.find(section => section.id === 'fallbacks')!.items[0]!
    assert.equal(selectedFallback.imageUrl, chosen)
    const opening = await core.search('', queryOptions)
    assert.equal(opening.sections.flatMap(section => section.items).find(row => row.id === 'user-raycast:legacy:inherit')!.imageUrl, chosen)
    assert.equal(opening.sections.flatMap(section => section.items).find(row => row.id === 'user-raycast:legacy:own')!.imageUrl, output)
    core.replaceExtensionIcons([])
    const resetFallback = await core.search('force fallback path', queryOptions)
    assert.equal(resetFallback.sections.find(section => section.id === 'fallbacks')!.items[0]!.imageUrl, output)
    const resetOpening = await core.search('', queryOptions)
    assert.equal(resetOpening.sections.flatMap(section => section.items).find(row => row.id === 'user-raycast:legacy:inherit')!.imageUrl, output)
    assert.equal(loads, 1, 'display-only reset does not rescan installed commands')
  } finally { await core.close() }
})

test('normalization failures and invalid image URLs are soft and do not leak image details', async t => {
  const f = fixture(t)
  for (const scan of [
    { image: async () => { throw Error('/private/installed/icon.png') } },
    { image: async () => 'file:///private/installed/icon.png' },
  ]) {
    const provider = createUserRaycastLauncherSearch(() => f.catalog, {
      readFallbacks: () => [], writeFallbacks: () => undefined, createIconScan: () => scan,
    })
    const rows = await provider.loadIndexedItems(new AbortController().signal)
    assert.equal(rows.length, 2)
    assert.ok(rows.every(row => row.imageUrl === undefined))
    assert.equal(provider.lastError, undefined)
    assert.equal(JSON.stringify(rows).includes('/private/'), false)
  }
  const unavailable = createUserRaycastLauncherSearch(() => f.catalog, {
    readFallbacks: () => [], writeFallbacks: () => undefined,
    createIconScan: () => { throw Error('/private/scan-factory') },
  })
  assert.equal((await unavailable.loadIndexedItems()).length, 2, 'a missing image service preserves healthy commands')
  assert.equal(unavailable.lastError, undefined)
  assert.equal(existsSync(f.marker), false)
})

test('disabled command inventory stays absent and hidden rows remain filtered after icon enrichment', async t => {
  const f = fixture(t), output = `data:image/png;base64,${renderedPNG().toString('base64')}`
  let imageCalls = 0
  const provider = createUserRaycastLauncherSearch(() => f.catalog, {
    readFallbacks: () => [], writeFallbacks: () => undefined,
    createIconScan: () => ({ image: async bytes => { imageCalls++; return bytes ? output : undefined } }),
  })
  const rows = await provider.loadIndexedItems(new AbortController().signal)
  const core = createLauncherCoreSearch({
    initialInstalledCommandsVisible: false,
    loadIndexedItems: async () => rows,
  })
  try {
    assert.deepEqual((await core.search('', { fuzziness: 0, maxSearchResultItems: 10, searchEngineId: 'fuzzysort' })).sections, [])
    f.catalog.installation('legacy').disable()
    assert.deepEqual(await provider.loadIndexedItems(new AbortController().signal), [])
    assert.equal(imageCalls, 2, 'disabled installations do not request command image work')
  } finally { await core.close() }
})

test('a warm pixel cache cannot bypass fresh installed-byte admission or action resolution', async t => {
  const f = fixture(t), output = `data:image/png;base64,${renderedPNG().toString('base64')}`
  let artworkCalls = 0
  const assets = createLauncherExtensionIconAssets({
    renderer: () => ({ render: async () => output, renderArtwork: async () => { artworkCalls++; return output } }),
    catalog: async () => createLauncherSymbolCatalog(),
    readAppearances: () => [], publish: () => undefined,
  })
  const provider = createUserRaycastLauncherSearch(() => f.catalog, {
    readFallbacks: () => [], writeFallbacks: () => undefined, createIconScan: () => assets.createScan(),
  })
  try {
    const before = await provider.loadIndexedItems(new AbortController().signal)
    assert.equal(before.length, 2)
    assert.equal(artworkCalls, 2)
    const record: LauncherActionRecord = {
      actionId: 'launcher-action:cached', argument: before[0]!.defaultAction.argument, expiresAt: Date.now() + 60_000,
      isDefaultAction: true, handlerKey: before[0]!.defaultAction.handlerKey, hideWindowAfterInvocation: false,
      owner: { role: 'launcher', webContentsId: 1 }, requiresConfirmation: false,
      resultItemId: before[0]!.id, resultSetId: 'launcher-results:1', sourceExtension: before[0]!.sourceExtension, acceptsCommandInput: true,
    }
    writeFileSync(join(f.legacyRoot, 'current', 'own.js'), 'exports.default = function Tampered() {}')
    assert.deepEqual(await provider.loadIndexedItems(new AbortController().signal), [], 'installed-byte tampering is rejected before cached pixels are used')
    assert.throws(() => provider.resolve(record), /changed|unavailable|approval|trust/i)
    assert.equal(artworkCalls, 2)
  } finally { await assets.close() }
})

test('a canceled scan can share renderer work with a newer live scan without publishing stale rows', async t => {
  const f = fixture(t), output = `data:image/png;base64,${renderedPNG().toString('base64')}`
  const entered = Promise.withResolvers<void>(), gate = Promise.withResolvers<string>()
  let artworkCalls = 0
  const assets = createLauncherExtensionIconAssets({
    renderer: () => ({ render: async () => output, renderArtwork: async () => { artworkCalls++; entered.resolve(); return await gate.promise } }),
    catalog: async () => createLauncherSymbolCatalog(),
    readAppearances: () => [], publish: () => undefined,
  })
  const provider = createUserRaycastLauncherSearch(() => f.catalog, {
    readFallbacks: () => [], writeFallbacks: () => undefined, createIconScan: () => assets.createScan(),
  })
  const oldOwner = new AbortController()
  try {
    const oldScan = provider.loadIndexedItems(oldOwner.signal)
    await entered.promise
    oldOwner.abort()
    const currentScan = provider.loadIndexedItems(new AbortController().signal)
    gate.resolve(output)
    await assert.rejects(oldScan, /canceled/i)
    const rows = await currentScan
    assert.equal(rows.length, 2)
    assert.ok(rows.every(row => row.imageUrl === output))
    assert.equal(artworkCalls, 2, 'each command input is rendered once despite the retired scan joining')
  } finally { gate.resolve(output); await assets.close() }
})
