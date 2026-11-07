// First-party disabled-install icon editor fixture and app-scoped browser assertions.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, mkdirSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'
import { waitForHostFunction } from './user-raycast-proof-waits.mjs'

const hash = bytes => createHash('sha256').update(bytes).digest('hex')
function pngChunk(type, data) {
  const name = Buffer.from(type, 'ascii'), checksumInput = Buffer.concat([name, data]), result = Buffer.allocUnsafe(12 + data.length)
  result.writeUInt32BE(data.length, 0); name.copy(result, 4); data.copy(result, 8); result.writeUInt32BE(crc32(checksumInput), 8 + data.length)
  return result
}
function solidGreenPNG() {
  const raw = Buffer.alloc((1 + 32 * 4) * 32)
  for (let y = 0; y < 32; y++) {
    const row = y * 129; raw[row] = 0
    for (let x = 0; x < 32; x++) { const offset = row + 1 + x * 4; raw[offset] = 24; raw[offset + 1] = 216; raw[offset + 2] = 48; raw[offset + 3] = 255 }
  }
  const header = Buffer.alloc(13); header.writeUInt32BE(32, 0); header.writeUInt32BE(32, 4); header[8] = 8; header[9] = 6
  const gamma = Buffer.alloc(4); gamma.writeUInt32BE(45455, 0)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk('IHDR', header), pngChunk('gAMA', gamma), pngChunk('sRGB', Buffer.from([0])), pngChunk('IDAT', deflateSync(raw, { level: 9 })), pngChunk('IEND', Buffer.alloc(0))])
}

/** Creates inert command files; opening the editor must never import either command. */
export function prepareIconEditorProofFixture(directory) {
  const stat = lstatSync(directory)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink(), 'Icon fixture root must be a real directory')
  assert.equal(realpathSync(directory), directory, 'Icon fixture root must be canonical')
  assert.ok(stat.uid === process.getuid() && (stat.mode & 0o077) === 0, 'Icon fixture root must be private and owned')
  assert.deepEqual(readdirSync(directory), [], 'Icon fixture root must be fresh')

  const green = solidGreenPNG()
  const manifest = {
    name: 'icon-editor-proof', title: 'Icon Editor Proof', author: 'TockTeam Fixture',
    preferences: [{ name: 'note', type: 'textfield', title: 'Private Fixture Note', required: false, default: 'Private Fixture Note' }],
    commands: [
      { name: 'show', title: 'Inherited Icon Command', mode: 'view' },
      { name: 'own', title: 'Own Icon Command', mode: 'view', icon: 'owned-green.png' },
    ],
  }
  const inertCommand = "throw new Error('Icon Editor proof must not execute a command')\n"
  const manifestBytes = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`)
  writeFileSync(join(directory, 'package.json'), manifestBytes, { mode: 0o600, flag: 'wx' })
  writeFileSync(join(directory, 'show.js'), inertCommand, { mode: 0o600, flag: 'wx' })
  writeFileSync(join(directory, 'own.js'), inertCommand, { mode: 0o600, flag: 'wx' })
  const assets = join(directory, 'assets'); mkdirSync(assets, { mode: 0o700 })
  writeFileSync(join(assets, 'owned-green.png'), green, { mode: 0o600, flag: 'wx' })
  return Object.freeze({
    extensionId: manifest.name,
    commands: Object.freeze([{ name: 'show', title: 'Inherited Icon Command', inheritsExtensionIcon: true }, { name: 'own', title: 'Own Icon Command', icon: 'assets/owned-green.png' }]),
    preference: Object.freeze({ name: 'note', title: 'Private Fixture Note', required: false }),
    files: Object.freeze({ manifestSha256: hash(manifestBytes), showSha256: hash(inertCommand), ownSha256: hash(inertCommand), ownedGreenSha256: hash(green), ownedGreenBytes: green.length, ownedGreenPixels: [32, 32, 24, 216, 48, 255] }),
  })
}

function assertPixel(actual, expected, label) {
  assert.equal(actual.length, 4, label)
  for (let index = 0; index < 4; index++) assert.ok(Math.abs(actual[index] - expected[index]) <= 2, `${label} channel ${index}: expected ${expected[index]}, got ${actual[index]}`)
}

async function readPreview(page) {
  return page.evaluate(async () => {
    const section = document.querySelector('[aria-label="Extension Icon"]'), image = section?.querySelector('img')
    if (!section || !image || image.hidden) throw Error('Icon preview is not visible')
    await image.decode()
    if (image.naturalWidth !== 80 || image.naturalHeight !== 80) throw Error('Icon preview geometry changed')
    const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight
    const context = canvas.getContext('2d', { willReadFrequently: true }); if (!context) throw Error('Icon preview pixel context unavailable')
    context.drawImage(image, 0, 0)
    const pixel = (x, y) => Array.from(context.getImageData(x, y, 1, 1).data)
    return { dimensions: [image.naturalWidth, image.naturalHeight], source: image.currentSrc, pixels: { corner: pixel(0, 0), tile: pixel(10, 40), center: pixel(40, 40) } }
  })
}

async function screenshotSamples(page, bytes, points) {
  assert.ok(Buffer.isBuffer(bytes) && bytes.length <= 8 * 1024 * 1024 && points.length <= 8)
  return page.evaluate(async ({ png, points }) => {
    const binary = Uint8Array.from(atob(png), value => value.charCodeAt(0)), bitmap = await createImageBitmap(new Blob([binary], { type: 'image/png' }))
    try {
      if (bitmap.width !== 3024 || bitmap.height !== 1898 || devicePixelRatio !== 2) throw Error('Icon proof screenshot geometry changed')
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1
      const context = canvas.getContext('2d', { willReadFrequently: true }); if (!context) throw Error('Screenshot pixel context unavailable')
      return points.map(point => {
        const x = Math.floor(point.x * devicePixelRatio), y = Math.floor(point.y * devicePixelRatio)
        if (x < 0 || y < 0 || x >= bitmap.width || y >= bitmap.height) throw Error('Screenshot sample lies outside the owned viewport')
        context.clearRect(0, 0, 1, 1); context.drawImage(bitmap, x, y, 1, 1, 0, 0, 1, 1)
        return { name: point.name, x, y, rgba: Array.from(context.getImageData(0, 0, 1, 1).data) }
      })
    } finally { bitmap.close() }
  }, { png: bytes.toString('base64'), points })
}

async function iconResultMarkers(page, original = false) {
  const rows = await page.evaluate(async original => {
    const wanted = ['Inherited Icon Command', 'Own Icon Command'], buttons = Array.from(document.querySelectorAll('#launcher-results button'))
    const result = []
    for (const title of wanted) {
      const matches = buttons.filter(button => Array.from(button.querySelectorAll('strong')).some(label => label.textContent?.trim() === title))
      if (matches.length !== 1) throw Error(`Expected one exact launcher result for ${title}; found ${matches.length}`)
      const marker = matches[0].querySelector('[data-launcher-result-marker]')
      if (!marker) throw Error(`Launcher result marker missing for ${title}`)
      const bounds = marker.getBoundingClientRect(), rowText = matches[0].innerText
      if (marker instanceof HTMLImageElement) {
        await marker.decode()
        if (original && title === 'Inherited Icon Command') {
          const expected = new URL('./launcher-assets/ueli-command-dark.png', location.href).href
          if (marker.currentSrc !== expected || marker.naturalWidth < 1 || marker.naturalWidth > 1024 || marker.naturalHeight < 1 || marker.naturalHeight > 1024) throw Error('Original packaged launcher icon was not restored')
          result.push({ title, rowText, tag: 'IMG', sourceKind: 'packaged-default', source: marker.currentSrc, dimensions: [marker.naturalWidth, marker.naturalHeight], bounds: { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height } })
          continue
        }
        if (marker.naturalWidth !== 80 || marker.naturalHeight !== 80) throw Error('Native result marker geometry changed')
        const canvas = document.createElement('canvas'); canvas.width = marker.naturalWidth; canvas.height = marker.naturalHeight
        const context = canvas.getContext('2d', { willReadFrequently: true }); if (!context) throw Error('Result marker pixel context unavailable')
        context.drawImage(marker, 0, 0)
        const pixel = (x, y) => Array.from(context.getImageData(x, y, 1, 1).data)
        result.push({ title, rowText, tag: 'IMG', sourceKind: 'native-png', source: marker.currentSrc, dimensions: [marker.naturalWidth, marker.naturalHeight], bounds: { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height }, pixels: { corner: pixel(0, 0), tile: pixel(10, 40), center: pixel(40, 40) } })
      } else result.push({ title, rowText, tag: marker.tagName, text: marker.textContent, bounds: { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height } })
    }
    return result
  }, original)
  for (const row of rows) if (row.source) {
    if (row.sourceKind === 'packaged-default') row.sourceURLSha256 = hash(row.source)
    else {
      assert.ok(row.source.startsWith('data:image/png;base64,'), `${row.title} marker must be a decoded PNG data URL`)
      row.sourceSha256 = hash(Buffer.from(row.source.slice('data:image/png;base64,'.length), 'base64'))
    }
    delete row.source
  }
  return rows
}

async function focusEvidence(page) {
  await page.waitForFunction(() => {
    const root = document.querySelector('[aria-label="Extension Icon"]'), active = document.activeElement
    return root?.getAttribute('aria-busy') === 'false' && active instanceof HTMLElement && root.contains(active) && !active.matches(':disabled') && active.getClientRects().length > 0 && !active.closest('[hidden]')
  })
  const focus = await page.evaluate(() => {
    const root = document.querySelector('[aria-label="Extension Icon"]'), active = document.activeElement
    if (!(active instanceof HTMLElement)) return undefined
    return { insideEditor: Boolean(root?.contains(active)), tag: active.tagName, label: active.getAttribute('aria-label'), text: active.textContent?.trim() ?? '', disabled: 'disabled' in active ? Boolean(active.disabled) : active.matches(':disabled'), visible: Boolean(active.getClientRects().length && !active.closest('[hidden]')) }
  })
  assert.ok(focus?.insideEditor && focus.visible && !focus.disabled, 'Focus must return to a usable icon editor control')
  return focus
}

/** App-scoped proof through the real launcher renderer and public preload bridge. */
export function enableAndBackBeforeAcknowledgement(back) {
  const document = back.ownerDocument
  const enable = document.querySelector('button[data-user-raycast-action="enable"]')
  if (!enable?.isConnected || enable.disabled || !back.isConnected || back.disabled) throw new Error('Enable and Back controls must be ready')
  enable.click()
  // paint() may replace the Enable button synchronously; inspect its current replacement.
  const pending = document.querySelector('button[data-user-raycast-action="enable"]')
  if (!pending?.isConnected || !pending.disabled || !back.isConnected || back.disabled) throw new Error('Enable must be pending while Back remains available')
  back.click()
  return { enablePendingBeforeBack: true, actionsInOneTask: ['enable', 'back'] }
}

export async function runIconEditorProof(page, { phase, shot, reopened = false }) {
  const status = () => page.evaluate(() => window.tockteamLauncher.userRaycastState())
  const initial = await status()
  assert.equal(initial.installed, true); assert.equal(initial.enabled, reopened, 'Icon editor must open in the expected disabled/enabled state')
  assert.deepEqual(initial.extensionAppearance, reopened ? { symbol: 'star.fill', tint: 'red' } : null)
  phase(reopened ? 'icon-editor-reopened-enabled-open' : 'icon-editor-first-disabled-open')
  await page.locator('#launcher-local-extensions').click()
  const editor = page.locator('[aria-label="Extension Icon"]')
  await editor.waitFor({ state: 'visible' })
  await page.waitForFunction(() => {
    const root = document.querySelector('[aria-label="Extension Icon"]')
    return root?.getAttribute('aria-busy') === 'false' && root.querySelectorAll('button[data-symbol]').length === 32
  })
  const symbolGridLayout = await editor.locator('ul').first().evaluate(grid => {
    const style = grid.ownerDocument.defaultView.getComputedStyle(grid)
    const items = Array.from(grid.children)
    return { tag: grid.tagName, display: style.display, columns: style.gridTemplateColumns.trim().split(/\s+/u).length, listStyleType: style.listStyleType, listStyleImage: style.listStyleImage, itemCount: items.length, itemListStyleTypes: [...new Set(items.map(item => grid.ownerDocument.defaultView.getComputedStyle(item).listStyleType))], itemListStyleImages: [...new Set(items.map(item => grid.ownerDocument.defaultView.getComputedStyle(item).listStyleImage))] }
  })
  assert.equal(symbolGridLayout.tag, 'UL'); assert.equal(symbolGridLayout.display, 'grid'); assert.equal(symbolGridLayout.columns, 4); assert.equal(symbolGridLayout.itemCount, 32)
  assert.equal(symbolGridLayout.listStyleType, 'none'); assert.equal(symbolGridLayout.listStyleImage, 'none')
  assert.deepEqual(symbolGridLayout.itemListStyleTypes, ['none']); assert.deepEqual(symbolGridLayout.itemListStyleImages, ['none'])
  const state = await status()
  assert.equal(state.installed, true); assert.equal(state.enabled, reopened)
  assert.deepEqual(state.extensionAppearance, reopened ? { symbol: 'star.fill', tint: 'red' } : null)

  if (reopened) {
    await editor.getByRole('searchbox', { name: 'Symbol', exact: true }).fill('star.fill')
    await page.waitForFunction(() => document.querySelector('[aria-label="Extension Icon"]')?.getAttribute('aria-busy') === 'false' && document.querySelector('[aria-label="Extension Icon"] [data-symbol="star.fill"]') !== null)
    const selected = editor.locator('button[data-symbol="star.fill"]')
    assert.equal(await selected.getAttribute('aria-pressed'), 'true')
    assert.equal(await editor.getByRole('button', { name: 'Color Red', exact: true }).getAttribute('aria-pressed'), 'true')
    const preview = await readPreview(page)
    assert.deepEqual(preview.dimensions, [80, 80]); assertPixel(preview.pixels.corner, [0, 0, 0, 0], 'Reopened red star transparent corner')
    assertPixel(preview.pixels.tile, [220, 38, 38, 255], 'Reopened red star tile'); assertPixel(preview.pixels.center, [255, 255, 255, 255], 'Reopened red star center')
    const previewHash = hash(Buffer.from(preview.source.slice('data:image/png;base64,'.length), 'base64'))
    const original = editor.getByRole('button', { name: 'Use Original', exact: true })
    assert.equal(await original.isEnabled(), true)
    phase('icon-editor-reset-original')
    await original.press('Enter')
    await waitForHostFunction(page, async () => (await window.tockteamLauncher.userRaycastState()).extensionAppearance === null)
    assert.equal(await original.isDisabled(), true, 'Use Original must disable after the reset is confirmed')
    const resetFocus = await focusEvidence(page)
    assert.deepEqual((await status()).extensionAppearance, null)
    await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
    const search = page.locator('#launcher-search'); await search.fill('Icon Command')
    await page.getByRole('option').filter({ hasText: 'Icon Command' }).first().waitFor()
    await page.waitForFunction(() => {
      const buttons = Array.from(document.querySelectorAll('#launcher-results button'))
      return ['Inherited Icon Command', 'Own Icon Command'].every(title => buttons.filter(button => Array.from(button.querySelectorAll('strong')).some(label => label.textContent?.trim() === title)).length === 1)
    })
    const markers = await iconResultMarkers(page, true), inherited = markers[0], own = markers[1]
    assert.equal(inherited.tag, 'IMG'); assert.equal(inherited.sourceKind, 'packaged-default', 'Reset must restore the ordinary packaged launcher icon')
    assert.equal(own.tag, 'IMG'); assert.deepEqual(own.dimensions, [80, 80]); assertPixel(own.pixels.center, [24, 216, 48, 255], 'Reopened command-owned green artwork')
    phase('icon-editor-original-results')
    const bytes = await shot('packaged-icon-editor-original-results.png')
    const samples = await screenshotSamples(page, bytes, [{ name: 'own-center', x: own.bounds.x + own.bounds.width / 2, y: own.bounds.y + own.bounds.height / 2 }])
    assertPixel(samples[0].rgba, [24, 216, 48, 255], 'Reopened own-icon screenshot center')
    return { installed: true, enabled: true, reopened: true, symbolGridLayout, persistedBeforeReset: { symbol: 'star.fill', tint: 'red', previewSha256: previewHash }, resetToOriginal: true, extensionAppearance: null, resetFocus, originalMarker: { tag: inherited.tag, sourceKind: inherited.sourceKind, sourceURLSha256: inherited.sourceURLSha256, dimensions: inherited.dimensions }, ownMarker: { tag: own.tag, dimensions: own.dimensions, sourceSha256: own.sourceSha256, pixels: own.pixels }, screenshot: { sha256: hash(bytes), samples }, commandExecutionRequested: false, nativeJobCapacityClaimed: false, humanAcceptanceClaimed: false }
  }

  const catalog = await page.evaluate(async () => {
    const page = await window.tockteamLauncher.userRaycastSymbolCatalog({ query: 'star.fill', category: 'all', offset: 0 })
    return { source: page.source, hasStarFill: page.symbols.some(row => row.name === 'star.fill'), total: page.total }
  })
  assert.equal(catalog.source, 'system', 'Use the actual public preload catalog backed by this Mac')
  assert.equal(catalog.hasStarFill, true)
  const next = editor.getByRole('button', { name: 'Next Symbols', exact: true }), previous = editor.getByRole('button', { name: 'Previous Symbols', exact: true })
  const firstPage = await editor.locator('button[data-symbol]').evaluateAll(buttons => buttons.map(button => button.dataset.symbol))
  await next.click()
  await page.waitForFunction(() => document.querySelector('[aria-label="Extension Icon"]')?.getAttribute('aria-busy') === 'false' && Array.from(document.querySelectorAll('[aria-label="Extension Icon"] button')).find(button => button.textContent === 'Previous Symbols')?.disabled === false)
  const nextCount = await editor.locator('button[data-symbol]').count(); assert.equal(nextCount, 32)
  const secondPage = await editor.locator('button[data-symbol]').evaluateAll(buttons => buttons.map(button => button.dataset.symbol))
  assert.notDeepEqual(secondPage, firstPage, 'Next Symbols must show a different catalog page')
  await previous.click()
  await page.waitForFunction(() => document.querySelector('[aria-label="Extension Icon"]')?.getAttribute('aria-busy') === 'false' && Array.from(document.querySelectorAll('[aria-label="Extension Icon"] button')).find(button => button.textContent === 'Previous Symbols')?.disabled === true)
  assert.deepEqual(await editor.locator('button[data-symbol]').evaluateAll(buttons => buttons.map(button => button.dataset.symbol)), firstPage, 'Previous Symbols must restore the first catalog page')
  const category = editor.getByLabel('Category', { exact: true }); await category.selectOption('all')
  const symbolSearch = editor.getByRole('searchbox', { name: 'Symbol', exact: true })
  await symbolSearch.fill('not-a-system-symbol')
  await symbolSearch.fill('star')
  await page.waitForFunction(() => {
    const root = document.querySelector('[aria-label="Extension Icon"]'), rows = Array.from(root?.querySelectorAll('button[data-symbol]') ?? [])
    return root?.getAttribute('aria-busy') === 'false' && rows.some(row => row.getAttribute('data-symbol') === 'star.fill')
  })
  const star = editor.locator('button[data-symbol="star.fill"]')
  assert.equal(await star.count(), 1); await star.click()
  await editor.getByRole('button', { name: 'Color Red', exact: true }).click()
  await waitForHostFunction(page, async () => {
    const image = document.querySelector('[aria-label="Extension Icon"] img')
    if (!image || image.hidden || image.naturalWidth !== 80) return false
    try { await image.decode(); return true } catch { return false }
  })
  const redPreview = await readPreview(page)
  assert.deepEqual(redPreview.dimensions, [80, 80]); assertPixel(redPreview.pixels.corner, [0, 0, 0, 0], 'Red star transparent corner')
  assertPixel(redPreview.pixels.tile, [220, 38, 38, 255], 'Red star tile'); assertPixel(redPreview.pixels.center, [255, 255, 255, 255], 'Red star center')
  phase('icon-editor-save-red-disabled')
  const save = editor.getByRole('button', { name: 'Save Icon', exact: true })
  assert.equal(await save.isEnabled(), true); await save.press('Enter')
  await waitForHostFunction(page, async () => JSON.stringify((await window.tockteamLauncher.userRaycastState()).extensionAppearance) === JSON.stringify({ symbol: 'star.fill', tint: 'red' }))
  assert.equal(await editor.locator('[role="alert"]:not([hidden])').count(), 0, 'Confirmed icon save has no errors')
  const savedFocus = await focusEvidence(page), savedPreviewHash = hash(Buffer.from(redPreview.source.slice('data:image/png;base64,'.length), 'base64'))
  assert.deepEqual((await status()).extensionAppearance, { symbol: 'star.fill', tint: 'red' })
  await editor.locator('img').scrollIntoViewIfNeeded()
  const previewBounds = await editor.locator('img').boundingBox(); assert.ok(previewBounds)
  const editorShot = await shot('packaged-icon-editor-saved-red.png')
  const editorSamples = await screenshotSamples(page, editorShot, [
    { name: 'preview-tile', x: previewBounds.x + previewBounds.width * 10 / 80, y: previewBounds.y + previewBounds.height / 2 },
    { name: 'preview-center', x: previewBounds.x + previewBounds.width / 2, y: previewBounds.y + previewBounds.height / 2 },
  ])
  assertPixel(editorSamples[0].rgba, [220, 38, 38, 255], 'Saved preview screenshot tile')
  assertPixel(editorSamples[1].rgba, [255, 255, 255, 255], 'Saved preview screenshot center')

  await editor.getByRole('button', { name: 'Color Blue', exact: true }).click()
  await waitForHostFunction(page, async () => {
    const image = document.querySelector('[aria-label="Extension Icon"] img')
    if (!image || image.hidden || image.naturalWidth !== 80) return false
    try { await image.decode(); return document.querySelector('[aria-label="Extension Icon"] [aria-label="Color Blue"]')?.getAttribute('aria-pressed') === 'true' } catch { return false }
  })
  const preferencesButton = page.getByRole('button', { name: 'Edit Preferences', exact: true })
  await preferencesButton.click()
  const preferences = page.getByRole('region', { name: 'Extension Preferences', exact: true })
  await preferences.waitFor({ state: 'visible' })
  assert.equal(await editor.isVisible(), false, 'The icon editor must hide while command preferences are open')
  await preferences.getByRole('textbox', { name: 'Private Fixture Note', exact: true }).waitFor({ state: 'visible' })
  phase('icon-editor-preferences-hidden')
  const preferencesShot = await shot('packaged-icon-editor-preferences-hidden.png')
  await preferences.getByRole('button', { name: 'Close Preferences', exact: true }).click()
  await editor.waitFor({ state: 'visible' })
  assert.equal(await editor.getByRole('button', { name: 'Color Blue', exact: true }).getAttribute('aria-pressed'), 'true', 'Closing preferences retains the unsaved tint draft')
  assert.deepEqual((await status()).extensionAppearance, { symbol: 'star.fill', tint: 'red' }, 'Unsaved tint must not replace the saved red icon')
  assert.equal(await editor.locator('[role="alert"]:not([hidden])').count(), 0)
  const bluePreview = await readPreview(page); assert.deepEqual(bluePreview.dimensions, [80, 80])

  const enable = page.locator('button[data-user-raycast-action="enable"]')
  await enable.waitFor({ state: 'visible' })
  phase('icon-editor-enable-and-back-before-acknowledgement')
  const earlyNavigation = await page.getByRole('button', { name: 'Back to Search', exact: true }).evaluate(enableAndBackBeforeAcknowledgement)
  assert.deepEqual(earlyNavigation, { enablePendingBeforeBack: true, actionsInOneTask: ['enable', 'back'] })
  const search = page.locator('#launcher-search'); await search.fill('Icon Command')
  await page.getByRole('option').filter({ hasText: 'Icon Command' }).first().waitFor()
  await page.waitForFunction(() => {
    const buttons = Array.from(document.querySelectorAll('#launcher-results button'))
    return ['Inherited Icon Command', 'Own Icon Command'].every(title => buttons.filter(button => Array.from(button.querySelectorAll('strong')).some(label => label.textContent?.trim() === title)).length === 1)
  })
  const markers = await iconResultMarkers(page), inherited = markers[0], own = markers[1]
  assert.equal(inherited.tag, 'IMG'); assert.deepEqual(inherited.dimensions, [80, 80])
  assertPixel(inherited.pixels.corner, [0, 0, 0, 0], 'Inherited result transparent corner')
  assertPixel(inherited.pixels.tile, [220, 38, 38, 255], 'Inherited result red star tile')
  assertPixel(inherited.pixels.center, [255, 255, 255, 255], 'Inherited result star center')
  assert.equal(own.tag, 'IMG'); assert.deepEqual(own.dimensions, [80, 80]); assertPixel(own.pixels.center, [24, 216, 48, 255], 'Command-owned green artwork')
  phase('icon-editor-enabled-results')
  const resultShot = await shot('packaged-icon-editor-enabled-results.png')
  const points = [
    { name: 'inherited-tile', x: inherited.bounds.x + inherited.bounds.width * 10 / 80, y: inherited.bounds.y + inherited.bounds.height * 40 / 80 },
    { name: 'inherited-center', x: inherited.bounds.x + inherited.bounds.width / 2, y: inherited.bounds.y + inherited.bounds.height / 2 },
    { name: 'own-center', x: own.bounds.x + own.bounds.width / 2, y: own.bounds.y + own.bounds.height / 2 },
  ]
  const samples = await screenshotSamples(page, resultShot, points)
  assertPixel(samples[0].rgba, [220, 38, 38, 255], 'Enabled inherited-icon screenshot tile')
  assertPixel(samples[1].rgba, [255, 255, 255, 255], 'Enabled inherited-icon screenshot center')
  assertPixel(samples[2].rgba, [24, 216, 48, 255], 'Enabled own-icon screenshot center')
  return { installed: true, enabled: true, reopened: false, symbolGridLayout, earlyNavigation, catalog, suggestedPageSize: 32, paginationVisited: ['suggested-next', 'suggested-previous'], latestQuery: 'star', selected: { symbol: 'star.fill', tint: 'red' }, persisted: (await status()).extensionAppearance, savedFocus, editorPixels: redPreview.pixels, editorPreviewSha256: savedPreviewHash, unsavedDraftAfterPreferences: { tint: 'blue', persistedTint: 'red', previewDimensions: bluePreview.dimensions }, preferencesHiddenScreenshotSha256: hash(preferencesShot), editorScreenshotSha256: hash(editorShot), editorScreenshotSamples: editorSamples, inheritedMarker: { dimensions: inherited.dimensions, sourceSha256: inherited.sourceSha256, pixels: inherited.pixels }, ownMarker: { dimensions: own.dimensions, sourceSha256: own.sourceSha256, pixels: own.pixels }, screenshot: { sha256: hash(resultShot), samples }, commandExecutionRequested: false, nativeJobCapacityClaimed: false, humanAcceptanceClaimed: false }
}
