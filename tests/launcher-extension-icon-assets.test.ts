import assert from 'node:assert/strict'
import { crc32, deflateSync } from 'node:zlib'
import { test } from 'node:test'
import { createLauncherSymbolCatalog } from '../src/launcher-symbol-catalog.ts'
import type { LauncherSymbolCatalog } from '../src/launcher-symbol-catalog.ts'
import { createLauncherExtensionIconAssets } from '../src/launcher-extension-icon-assets.ts'

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type), data]), result = Buffer.alloc(data.length + 12)
  result.writeUInt32BE(data.length, 0); body.copy(result, 4); result.writeUInt32BE(crc32(body), data.length + 8)
  return result
}
function png(width: number, height: number, seed: number, ancillary = false): Buffer {
  const header = Buffer.alloc(13); header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6
  const pixels = Buffer.alloc(height * (width * 4 + 1))
  const red = (seed >>> 16) & 0xff, green = (seed >>> 8) & 0xff, blue = seed & 0xff
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const offset = y * (width * 4 + 1) + 1 + x * 4
    pixels[offset] = red; pixels[offset + 1] = green; pixels[offset + 2] = blue; pixels[offset + 3] = 255
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), ...(ancillary ? [chunk('tEXt', Buffer.from('metadata\0remove'))] : []), chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))])
}
function noisyRenderedPNG(): Buffer {
  const header = Buffer.alloc(13); header.writeUInt32BE(80, 0); header.writeUInt32BE(80, 4); header[8] = 8; header[9] = 6
  const pixels = Buffer.alloc(80 * 321)
  let state = 0x12345678
  for (let index = 0; index < pixels.length; index++) {
    if (index % 321 !== 0) { state ^= state << 13; state ^= state >>> 17; state ^= state << 5; pixels[index] = state & 0xff }
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(pixels, { level: 0 })), chunk('IEND', Buffer.alloc(0))])
}

const renderedPNG = png(80, 80, 70)
const renderedURL = `data:image/png;base64,${renderedPNG.toString('base64')}`
const sourcePNG = png(2, 3, 20, true), canonicalSourcePNG = png(2, 3, 20)
const fakeCatalog = (has: (name: unknown) => boolean = () => true): LauncherSymbolCatalog => ({
  source: 'system', categories: Object.freeze([]), has,
  search: () => Object.freeze({ symbols: Object.freeze([]), total: 0, hasMore: false }),
})

test('synchronize publishes a known symbol choice using only injected rendering and catalog dependencies', async () => {
  const calls: Array<readonly unknown[]> = [], published: unknown[] = []
  const service = createLauncherExtensionIconAssets({
    renderer: () => ({
      render: async (appearance, current) => { calls.push(['symbol', appearance, current()]); return renderedURL },
      renderArtwork: async (bytes, current) => { calls.push(['artwork', Buffer.from(bytes), current()]); return renderedURL },
    }),
    catalog: async () => createLauncherSymbolCatalog(),
    readAppearances: () => [{ installationId: 'legacy', symbol: 'sparkles', tint: 'blue' }],
    publish: icons => { published.push(icons) },
  })
  try {
    await service.synchronize()
    assert.deepEqual(service.icons(), [{ installationId: 'legacy', imageUrl: renderedURL }])
    assert.deepEqual(published.at(-1), [{ installationId: 'legacy', imageUrl: renderedURL }])
    assert.equal(calls.length, 1)
    assert.equal(calls[0]![0], 'symbol')
    assert.deepEqual(calls[0]![1], { symbol: 'sparkles', tint: 'blue' })
  } finally { await service.close() }
})

test('a scan image operation uses the injected artwork renderer and returns its canonical result', async () => {
  const calls: Buffer[] = []
  const service = createLauncherExtensionIconAssets({
    renderer: () => ({
      render: async () => renderedURL,
      renderArtwork: async (bytes, current) => { assert.equal(current(), true); calls.push(bytes); return renderedURL },
    }),
    catalog: async () => createLauncherSymbolCatalog(),
    readAppearances: () => [],
    publish: () => undefined,
  })
  try {
    const scan = service.createScan()
    assert.equal(await scan.image(sourcePNG, () => true), renderedURL)
    assert.equal(calls.length, 1)
    assert.notEqual(calls[0], sourcePNG)
    assert.notEqual(calls[0], sourcePNG)
    assert.equal(calls[0]!.toString('hex'), canonicalSourcePNG.toString('hex'), 'metadata is stripped while canonical pixel bytes are retained')
  } finally { await service.close() }
})

test('a pending duplicate scan image shares one asset-budget slot', async () => {
  const duplicate = png(1, 1, 0x01_02_03), duplicateKey = duplicate.toString('hex')
  const started = Promise.withResolvers<void>(), gate = Promise.withResolvers<string>()
  let rendererCalls = 0
  const service = createLauncherExtensionIconAssets({
    renderer: () => ({
      render: async () => renderedURL,
      renderArtwork: async bytes => {
        rendererCalls++
        if (bytes.toString('hex') === duplicateKey) { started.resolve(); return await gate.promise }
        return renderedURL
      },
    }),
    catalog: async () => createLauncherSymbolCatalog(), readAppearances: () => [], publish: () => undefined,
  })
  const scan = service.createScan()
  try {
    // Exercise the natural input bound (65 installation slots, including legacy, ×128 files).
    for (let index = 0; index < 65 * 128 - 2; index++) {
      const value = png(1, 1, index + 100)
      assert.equal(await scan.image(value, () => true), renderedURL)
    }
    const first = scan.image(duplicate, () => true)
    await started.promise
    const second = scan.image(duplicate, () => true)
    await Promise.resolve()
    const nextUnique = await scan.image(png(1, 1, 0x01_02_04), () => true)
    gate.resolve(renderedURL)
    assert.deepEqual(await Promise.all([first, second]), [renderedURL, renderedURL])
    assert.equal(nextUnique, renderedURL, 'a joined duplicate is charged once, leaving the last unique slot available')
    assert.equal(rendererCalls, 65 * 128)
    assert.equal(await scan.image(png(1, 1, 0x01_02_05), () => true), undefined)
    assert.equal(rendererCalls, 65 * 128, 'an over-limit input performs no new rendering')
  } finally { gate.resolve(renderedURL); await service.close() }
})

test('a pending duplicate image is charged once against the encoded-byte budget', async () => {
  const largePNG = noisyRenderedPNG(), largeURL = `data:image/png;base64,${largePNG.toString('base64')}`
  const uniqueCapacity = Math.floor((8 * 1024 * 1024) / largeURL.length)
  assert.ok(uniqueCapacity > 100 && uniqueCapacity < 65 * 128)
  const duplicate = png(1, 1, 0x01_02_03), duplicateKey = duplicate.toString('hex')
  const entered = Promise.withResolvers<void>(), gate = Promise.withResolvers<string>()
  let artworkCalls = 0
  const service = createLauncherExtensionIconAssets({
    renderer: () => ({ render: async () => renderedURL, renderArtwork: async bytes => {
      artworkCalls++
      if (bytes.toString('hex') === duplicateKey) { entered.resolve(); return await gate.promise }
      return largeURL
    } }),
    catalog: async () => fakeCatalog(), readAppearances: () => [], publish: () => undefined,
  })
  const scan = service.createScan()
  try {
    const first = scan.image(duplicate, () => true)
    await entered.promise
    const second = scan.image(duplicate, () => true)
    await Promise.resolve()
    gate.resolve(largeURL)
    assert.deepEqual(await Promise.all([first, second]), [largeURL, largeURL])
    for (let index = 0; index < uniqueCapacity - 2; index++)
      assert.equal(await scan.image(png(1, 1, index + 100), () => true), largeURL)
    assert.equal(await scan.image(png(1, 1, 0x70_00_01), () => true), largeURL,
      'the duplicate scan result must not consume a second encoded-byte charge')
    assert.equal(await scan.image(png(1, 1, 0x70_00_02), () => true), undefined, 'encoded output is bounded to 8 MiB')
    const callsAtLimit = artworkCalls
    assert.equal(await scan.image(png(1, 1, 0x70_00_03), () => true), undefined)
    assert.equal(await scan.image(duplicate, () => true), largeURL, 'already admitted pixels remain reusable after exhaustion')
    assert.equal(artworkCalls, callsAtLimit, 'exhaustion stops new work while preserving prepared images')
  } finally { gate.resolve(largeURL); await service.close() }
})

test('symbol metadata and renderer are lazy singletons and successful pixels share a content cache', async () => {
  let catalogs = 0, renderers = 0, symbolCalls = 0
  const service = createLauncherExtensionIconAssets({
    renderer: () => { renderers++; return {
      render: async () => { symbolCalls++; return renderedURL }, renderArtwork: async () => renderedURL,
    } },
    catalog: async () => { catalogs++; return fakeCatalog() },
    readAppearances: () => [], publish: () => undefined,
  })
  try {
    assert.equal(await service.symbol({ symbol: 'sparkles', tint: 'blue' }, () => true), renderedURL)
    assert.equal(await service.symbol({ symbol: 'sparkles', tint: 'blue' }, () => true), renderedURL)
    assert.equal(await service.symbol({ symbol: 'sparkles', tint: 'red' }, () => true), renderedURL)
    assert.equal(catalogs, 1); assert.equal(renderers, 1); assert.equal(symbolCalls, 2)
  } finally { await service.close() }
})

test('LRU pixel cache is bounded to 256 entries', async () => {
  let renders = 0
  const service = createLauncherExtensionIconAssets({
    renderer: () => ({ render: async () => { renders++; return renderedURL }, renderArtwork: async () => renderedURL }),
    catalog: async () => fakeCatalog(), readAppearances: () => [], publish: () => undefined,
  })
  try {
    for (let index = 0; index < 256; index++) await service.symbol({ symbol: `x${index}`, tint: 'blue' }, () => true)
    await service.symbol({ symbol: 'x0', tint: 'blue' }, () => true)
    await service.symbol({ symbol: 'x256', tint: 'blue' }, () => true)
    assert.equal(renders, 257)
    await service.symbol({ symbol: 'x0', tint: 'blue' }, () => true)
    assert.equal(renders, 257, 'the recently read entry remains cached')
    await service.symbol({ symbol: 'x1', tint: 'blue' }, () => true)
    assert.equal(renders, 258, 'the least recently used entry was evicted')
  } finally { await service.close() }
})

test('encoded cache memory is bounded before the entry limit is reached', async () => {
  // Empty IDAT chunks keep this a valid canonical PNG while exercising the packet limit.
  const padding = Buffer.concat(Array.from({ length: 4500 }, () => chunk('IDAT', Buffer.alloc(0))))
  const padded = Buffer.concat([renderedPNG.subarray(0, -12), padding, renderedPNG.subarray(-12)])
  const imageUrl = `data:image/png;base64,${padded.toString('base64')}`
  const capacity = Math.floor((16 * 1024 * 1024) / imageUrl.length)
  assert.ok(padded.length <= 65536 && capacity > 1 && capacity < 256)
  let renders = 0
  const service = createLauncherExtensionIconAssets({
    renderer: () => ({ render: async () => { renders++; return imageUrl }, renderArtwork: async () => renderedURL }),
    catalog: async () => fakeCatalog(), readAppearances: () => [], publish: () => undefined,
  })
  try {
    for (let index = 0; index <= capacity; index++) await service.symbol({ symbol: `bytes${index}`, tint: 'blue' }, () => true)
    assert.equal(renders, capacity + 1)
    await service.symbol({ symbol: 'bytes0', tint: 'blue' }, () => true)
    assert.equal(renders, capacity + 2, 'the byte budget evicts before the 256-entry cap')
  } finally { await service.close() }
})

test('at most eight unique renders are pending; duplicates join and a retired caller does not poison another', async () => {
  let started!: () => void, active = 0, renderCalls = 0
  const allStarted = new Promise<void>(resolve => { started = resolve })
  const releases: Array<() => void> = []
  const service = createLauncherExtensionIconAssets({
    renderer: () => ({
      render: async () => {
        renderCalls++; active++
        if (active === 8) started()
        return await new Promise<string>(resolve => { releases.push(() => { active--; resolve(renderedURL) }) })
      },
      renderArtwork: async () => renderedURL,
    }),
    catalog: async () => fakeCatalog(), readAppearances: () => [], publish: () => undefined,
  })
  let firstCallerCurrent = true
  try {
    const current = Array.from({ length: 8 }, (_, index) => service.symbol({ symbol: `pending${index}`, tint: 'blue' }, () => index === 0 ? firstCallerCurrent : true))
    await allStarted
    const joined = service.symbol({ symbol: 'pending0', tint: 'blue' }, () => true)
    const ninth = service.symbol({ symbol: 'ninth', tint: 'blue' }, () => true)
    await assert.rejects(ninth, /busy/u)
    firstCallerCurrent = false
    assert.equal(releases.length, 8)
    releases.forEach(release => release())
    const results = await Promise.allSettled(current)
    assert.equal(results[0]!.status, 'rejected', 'the original retired caller is rejected')
    assert.ok(results.slice(1).every(result => result.status === 'fulfilled' && result.value === renderedURL))
    assert.equal(await joined, renderedURL)
    assert.match((results[0] as PromiseRejectedResult).reason.message, /canceled/u)
    assert.equal(renderCalls, 8)
  } finally { releases.forEach(release => release()); await service.close() }
})

test('failed scan artwork is suppressed once per scan and can be retried by a fresh scan', async () => {
  let renders = 0
  const service = createLauncherExtensionIconAssets({
    renderer: () => ({ render: async () => renderedURL, renderArtwork: async () => { if (++renders === 1) throw Error('/private/native path'); return renderedURL } }),
    catalog: async () => fakeCatalog(), readAppearances: () => [], publish: () => undefined,
  })
  try {
    const first = service.createScan()
    assert.equal(await first.image(sourcePNG, () => true), undefined)
    assert.equal(await first.image(sourcePNG, () => true), undefined)
    assert.equal(renders, 1)
    assert.equal(await service.createScan().image(sourcePNG, () => true), renderedURL)
    assert.equal(renders, 2)
  } finally { await service.close() }
})

test('unknown symbols retain saved choices without native work or metadata rewrites', async () => {
  let renders = 0, readCount = 0
  const saved = Object.freeze([{ installationId: 'legacy', symbol: 'unknown.symbol', tint: 'blue' }])
  const service = createLauncherExtensionIconAssets({
    renderer: () => { renders++; return { render: async () => renderedURL, renderArtwork: async () => renderedURL } },
    catalog: async () => fakeCatalog(name => name !== 'unknown.symbol'),
    readAppearances: () => { readCount++; return saved }, publish: () => undefined,
  })
  try {
    await service.synchronize()
    assert.deepEqual(service.icons(), [])
    assert.equal(readCount, 2)
    await assert.rejects(service.symbol({ symbol: 'unknown.symbol', tint: 'blue' }, () => true), /unavailable/u)
    assert.equal(renders, 0)
    assert.deepEqual(saved, [{ installationId: 'legacy', symbol: 'unknown.symbol', tint: 'blue' }])
  } finally { await service.close() }
})

test('settings changed during symbol warming publish only the latest choices', async () => {
  let settings: readonly { installationId: string; symbol: string; tint: 'blue' }[] = [{ installationId: 'legacy', symbol: 'sparkles', tint: 'blue' }]
  const entered = Promise.withResolvers<void>(), gate = Promise.withResolvers<string>(), publications: string[][] = []
  const service = createLauncherExtensionIconAssets({
    renderer: () => ({
      render: async appearance => { if (appearance.symbol === 'sparkles') { entered.resolve(); return await gate.promise }; return renderedURL },
      renderArtwork: async () => renderedURL,
    }),
    catalog: async () => fakeCatalog(), readAppearances: () => settings,
    publish: icons => publications.push(icons.map(row => row.installationId + ':' + row.imageUrl)),
  })
  try {
    const stale = service.synchronize()
    await entered.promise
    settings = [{ installationId: 'legacy', symbol: 'heart', tint: 'blue' }]
    await service.synchronize()
    assert.deepEqual(service.icons(), [{ installationId: 'legacy', imageUrl: renderedURL }])
    gate.resolve(renderedURL)
    await stale
    assert.deepEqual(service.icons(), [{ installationId: 'legacy', imageUrl: renderedURL }])
    assert.ok(publications.every(rows => rows.length === 0 || rows.every(row => row.endsWith(renderedURL))))
  } finally { gate.resolve(renderedURL); await service.close() }
})

test('close aborts catalog discovery, drains it, and prevents post-close rendering', async () => {
  let catalogSignal: AbortSignal | undefined, resolveCatalog!: (value: LauncherSymbolCatalog) => void
  const catalogGate = new Promise<LauncherSymbolCatalog>(resolve => { resolveCatalog = resolve })
  let renderCalls = 0
  const service = createLauncherExtensionIconAssets({
    renderer: () => ({ render: async () => { renderCalls++; return renderedURL }, renderArtwork: async () => renderedURL }),
    catalog: async signal => { catalogSignal = signal; return await catalogGate },
    readAppearances: () => [], publish: () => undefined,
  })
  try {
    const pending = service.symbol({ symbol: 'sparkles', tint: 'blue' }, () => true)
    await new Promise<void>(resolve => setImmediate(resolve))
    const closing = service.close()
    assert.equal(catalogSignal?.aborted, true)
    resolveCatalog(fakeCatalog())
    await assert.rejects(pending, /canceled/u)
    await closing
    await assert.rejects(service.symbol({ symbol: 'sparkles', tint: 'blue' }, () => true), /canceled/u)
    assert.equal(renderCalls, 0)
    assert.deepEqual(service.icons(), [])
  } finally { resolveCatalog(fakeCatalog()); await service.close() }
})

test('symbol rendering failures are generic and failed pixels are retried rather than cached', async () => {
  let attempts = 0
  const service = createLauncherExtensionIconAssets({
    renderer: () => ({
      render: async () => { if (++attempts === 1) throw Error('/private/native image path'); return 'not an image' },
      renderArtwork: async () => renderedURL,
    }),
    catalog: async () => fakeCatalog(), readAppearances: () => [], publish: () => undefined,
  })
  try {
    await assert.rejects(service.symbol({ symbol: 'sparkles', tint: 'blue' }, () => true), error => {
      assert.match((error as Error).message, /could not be prepared/u)
      assert.doesNotMatch((error as Error).message, /private|native/u)
      return true
    })
    await assert.rejects(service.symbol({ symbol: 'sparkles', tint: 'blue' }, () => true), /could not be prepared/u)
    assert.equal(attempts, 2)
  } finally { await service.close() }
})

test('synchronization retains earlier warmed choices while later work churns the LRU cache', async () => {
  const entered = Promise.withResolvers<void>(), gate = Promise.withResolvers<string>()
  const choices = [
    { installationId: 'legacy', symbol: 'sparkles', tint: 'blue' as const },
    { installationId: 'b'.repeat(64), symbol: 'heart', tint: 'red' as const },
  ]
  const service = createLauncherExtensionIconAssets({
    renderer: () => ({
      render: async appearance => {
        if (appearance.symbol === 'heart') { entered.resolve(); return await gate.promise }
        return renderedURL
      },
      renderArtwork: async () => renderedURL,
    }),
    catalog: async () => fakeCatalog(), readAppearances: () => choices, publish: () => undefined,
  })
  try {
    const syncing = service.synchronize()
    await entered.promise
    const scan = service.createScan()
    for (let index = 0; index < 256; index++) assert.equal(await scan.image(png(1, 1, index + 1), () => true), renderedURL)
    gate.resolve(renderedURL)
    await syncing
    assert.deepEqual(service.icons(), [
      { installationId: 'legacy', imageUrl: renderedURL },
      { installationId: 'b'.repeat(64), imageUrl: renderedURL },
    ])
  } finally { gate.resolve(renderedURL); await service.close() }
})

test('reset publishes synchronously before asynchronous catalog work and close drains work without late publication', async () => {
  let settings: readonly { installationId: string; symbol: string; tint: 'blue' }[] = [{ installationId: 'legacy', symbol: 'sparkles', tint: 'blue' }]
  const publications: string[][] = []
  let release!: () => void, started!: () => void
  const waiting = new Promise<void>(resolve => { release = resolve }), entered = new Promise<void>(resolve => { started = resolve })
  let waitForSymbol = false
  const service = createLauncherExtensionIconAssets({
    renderer: () => ({
      render: async appearance => {
        if (waitForSymbol && appearance.symbol === 'heart') { started(); await waiting }
        return renderedURL
      }, renderArtwork: async () => renderedURL,
    }),
    catalog: async () => fakeCatalog(), readAppearances: () => settings,
    publish: icons => { publications.push(icons.map(row => row.installationId + ':' + row.imageUrl)) },
  })
  try {
    await service.synchronize()
    assert.equal(service.icons().length, 1)
    settings = []
    const reset = service.synchronize()
    assert.deepEqual(service.icons(), [], 'reset clears the old override before its first await')
    await reset
    assert.deepEqual(publications.at(-1), [])

    settings = [{ installationId: 'legacy', symbol: 'heart', tint: 'blue' }]
    waitForSymbol = true
    const pending = service.synchronize()
    await entered
    const closing = service.close()
    assert.deepEqual(service.icons(), [])
    release()
    await Promise.all([pending, closing])
    const afterClose = publications.length
    settings = [{ installationId: 'legacy', symbol: 'sparkles', tint: 'blue' }]
    await service.synchronize()
    assert.equal(publications.length, afterClose, 'closed service cannot publish late results')
    assert.deepEqual(service.icons(), [])
  } finally { release(); await service.close() }
})

test('close signals the created renderer once and drains uncancelable artwork work', async () => {
  const entered = Promise.withResolvers<void>(), gate = Promise.withResolvers<string>()
  let firstCurrent = true, rendererCurrent: (() => boolean) | undefined
  let artworkReleased = false, closeCalls = 0, closeSawPendingArtwork = false
  let firstCloseSettled = false, secondCloseSettled = false
  const nativeRenderer = {
    render: async () => renderedURL,
    renderArtwork: async (_bytes: Buffer, isCurrent: () => boolean) => {
      rendererCurrent = isCurrent
      entered.resolve()
      return await gate.promise
    },
    close: () => { closeCalls++; closeSawPendingArtwork = !artworkReleased },
  }
  const service = createLauncherExtensionIconAssets({
    renderer: () => nativeRenderer,
    catalog: async () => fakeCatalog(), readAppearances: () => [], publish: () => undefined,
  })
  const scan = service.createScan()
  const running = scan.image(sourcePNG, () => firstCurrent)
  try {
    await entered.promise
    const firstClose = service.close().then(() => { firstCloseSettled = true })
    assert.equal(closeCalls, 1, 'close signals the renderer before returning its drain promise')
    assert.equal(closeSawPendingArtwork, true, 'renderer close runs before pending work is drained')
    assert.equal(rendererCurrent?.(), false, 'the in-flight renderer receives cancellation immediately')

    const secondClose = service.close().then(() => { secondCloseSettled = true })
    assert.equal(closeCalls, 1, 'concurrent close does not request renderer close again')
    await assert.rejects(scan.image(sourcePNG, () => true), /canceled/u, 'new consumers are rejected after close')
    firstCurrent = false

    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(firstCloseSettled, false, 'close keeps awaiting renderer work that cancellation cannot stop')
    assert.equal(secondCloseSettled, false, 'every close caller waits for the shared drain')

    artworkReleased = true
    gate.resolve(renderedURL)
    await assert.rejects(running, /canceled/u, 'the retired in-flight consumer is rejected after artwork returns')
    await Promise.all([firstClose, secondClose])
  } finally {
    artworkReleased = true
    gate.resolve(renderedURL)
    await Promise.allSettled([running, service.close()])
  }
})
