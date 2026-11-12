import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { readLoadedRenderer } from './raycast-detail-proof-scene.mjs'
import { assertPixel, screenshotSamples } from './raycast-image-proof-scene.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const fixtureFiles = Object.freeze({
  "package.json": "{\n  \"name\": \"grid-color-svg-current-source-proof\",\n  \"author\": \"Fixture Author\",\n  \"title\": \"Grid Color and SVG Proof\",\n  \"commands\": [\n    {\n      \"name\": \"show\",\n      \"title\": \"Grid Color and SVG Proof\",\n      \"mode\": \"view\"\n    }\n  ]\n}\n",
  "show.js": "global.fetch = () => { throw new Error('Network access is disabled in this fixture') }\nconst React = require('react')\nconst { Grid } = require('@raycast/api')\n\nexports.default = function Command() {\n  return React.createElement(Grid, {\n    navigationTitle: 'Grid Color and SVG Proof',\n    searchBarPlaceholder: 'Grid Color and SVG Proof',\n    columns: 2,\n    aspectRatio: '4/3',\n    inset: 'md',\n    filtering: false,\n  },\n    React.createElement(Grid.Item, {\n      id: 'appearance-color',\n      title: 'Appearance-Aware Color',\n      subtitle: 'Light Green · Dark Blue',\n      content: {\n        value: { color: { light: '#258754', dark: '#647ee5', adjustContrast: false } },\n        tooltip: 'Appearance-Aware Color',\n      },\n    }),\n    React.createElement(Grid.Item, {\n      id: 'normalizer-svg',\n      title: 'Passive SVG Normalizer',\n      subtitle: 'Validated 120 × 80 SVG',\n      content: 'passive-header.svg',\n    }),\n  )\n}\n",
  "assets/passive-header.svg": "<!DOCTYPE svg PUBLIC \"-//W3C//DTD SVG 1.1//EN\" \"http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd\">\n<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"120\" height=\"80\" viewBox=\"0 0 120 80\">\n  <rect width=\"120\" height=\"80\" fill=\"#258754\" />\n  <circle cx=\"60\" cy=\"40\" r=\"22\" fill=\"#647ee5\" />\n</svg>\n"
})
const title = 'Grid Color and SVG Proof'
const extensionId = 'grid-color-svg-current-source-proof'
const fileHashes = Object.freeze({
  'package.json': '7c9f42659ec7caf4eb22302590e90a331c454fedc7d80f96a3efa488f5fe118f',
  'show.js': '2456a6563e3789f149589d959a81f87044cee83741857c19ec965391d8351b09',
  'assets/passive-header.svg': 'cd453b0661c02535e152cd3c52fc0cc386accbf7d3bfbb5cb88192cdf13e5210',
})
const fileBytes = Object.freeze({ 'package.json': 240, 'show.js': 936, 'assets/passive-header.svg': 293 })
const sourceFiles = Object.freeze(Object.keys(fileHashes))
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const expectedDigest = '3ba780e0a36e25dd4581f81689d9f5939a9f0e79f5ae6418d611ec2294ae8f35'
const expectedSourceSeal = Object.freeze({ schemaVersion: 1, sha256: '4df63f55f0d09a42a4157fe9909b8805bfed18d20622f565a5fc6f866a0ac0fd', files: 3, directories: 2, symlinks: 0, bytes: 1469 })

function sealSource(source) {
  assert.ok(isAbsolute(source) && realpathSync(source) === source, 'Grid color/SVG fixture must be canonical')
  const rootStat = lstatSync(source)
  assert.ok(rootStat.isDirectory() && !rootStat.isSymbolicLink() && rootStat.uid === process.getuid() && (rootStat.mode & 0o777) === 0o700,
    'Grid color/SVG fixture root must be private and owned')
  assert.deepEqual(readdirSync(source).sort(), ['assets', 'package.json', 'show.js'], 'Grid color/SVG fixture root changed')
  const assets = join(source, 'assets')
  assert.equal(realpathSync(assets), assets, 'Grid color/SVG assets must be canonical')
  const assetsStat = lstatSync(assets)
  assert.ok(assetsStat.isDirectory() && !assetsStat.isSymbolicLink() && assetsStat.uid === process.getuid() && (assetsStat.mode & 0o777) === 0o700,
    'Grid color/SVG asset directory must be private and owned')
  assert.deepEqual(readdirSync(assets).sort(), ['passive-header.svg'], 'Grid color/SVG asset set changed')
  for (const name of sourceFiles) {
    const path = join(source, name), stat = lstatSync(path)
    assert.ok(stat.isFile() && stat.nlink === 1 && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o600
      && stat.size === fileBytes[name], `Fixture file changed: ${name}`)
    assert.equal(realpathSync(path), path, `Fixture path changed: ${name}`)
    assert.equal(sha256(readFileSync(path)), fileHashes[name], `Fixture digest changed: ${name}`)
  }
  const seal = fingerprintMacBundle(source)
  assert.deepEqual(seal, expectedSourceSeal)
  return seal
}

export function prepareCollectionGridColorSvgProof(fixture, userData) {
  for (const path of [fixture, userData]) {
    const stat = lstatSync(path)
    assert.ok(isAbsolute(path) && realpathSync(path) === path && stat.isDirectory() && !stat.isSymbolicLink()
      && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700, 'Fixture roots must be private and owned')
  }
  assert.deepEqual(readdirSync(fixture), [], 'Fixture root must be empty')
  assert.ok(readdirSync(userData).every(name => name === 'skins.json'), 'User-data root must be fresh')
  mkdirSync(join(fixture, 'assets'), { mode: 0o700 })
  for (const name of sourceFiles) writeFileSync(join(fixture, name), fixtureFiles[name], { flag: 'wx', mode: 0o600 })
  const sourceSeal = sealSource(fixture)

  const install = new UserRaycastInstall(join(userData, 'launcher', 'user-raycast-install'))
  const candidate = install.prepare(fixture, 'show')
  assert.deepEqual([candidate.extensionId, candidate.command, candidate.title, candidate.digest], [extensionId, 'show', title, expectedDigest])
  install.approve(candidate.digest)
  install.enable()
  const status = install.status()
  assert.deepEqual([status.installed, status.enabled, status.digest], [true, true, candidate.digest])
  const identity = { installationId: 'legacy', extensionId, command: 'show', digest: candidate.digest, sourceSeal }
  return { fixture, startupArgs: [], identity }
}

export function verifyCollectionGridColorSvgFixture({ fixture, identity }) {
  assert.deepEqual([identity.installationId, identity.extensionId, identity.command, identity.digest], ['legacy', extensionId, 'show', expectedDigest])
  assert.deepEqual(sealSource(fixture), identity.sourceSeal, 'Approved Grid color/SVG fixture changed')
}

export function readGridColorSvgState() {
  const svgPrefix = 'data:image/svg+xml;base64,'
  const rect = element => {
    const { x, y, width, height, right, bottom } = element.getBoundingClientRect()
    return { x, y, width, height, right, bottom }
  }
  const tile = id => document.querySelector(`[data-item-id="${id}"]`)
  const colorTile = tile('appearance-color')
  const color = colorTile?.querySelector('[data-slot="grid-content"] [role="img"]')
  const svgTile = tile('normalizer-svg')
  const image = svgTile?.querySelector('[data-slot="grid-content"] img')
  let normalizedSource = ''
  if (image?.currentSrc.startsWith(svgPrefix)) {
    try {
      const encoded = image.currentSrc.slice(svgPrefix.length)
      normalizedSource = new TextDecoder().decode(Uint8Array.from(atob(encoded), char => char.charCodeAt(0)))
    } catch { normalizedSource = '' }
  }
  return {
    geometry: [innerWidth, innerHeight, devicePixelRatio],
    appearance: document.documentElement.style.colorScheme,
    rootSkin: document.documentElement.dataset.tockteamSkin ?? null,
    bodySkin: document.body.dataset.tockteamSkin ?? null,
    color: color ? { box: rect(colorTile.querySelector('[data-slot="grid-content"]')), swatch: rect(color), role: color.getAttribute('role'), label: color.getAttribute('aria-label'), tooltip: color.title, background: getComputedStyle(color).backgroundColor } : null,
    svg: image ? {
      box: rect(svgTile.querySelector('[data-slot="grid-content"]')),
      image: rect(image), complete: image.complete, naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight,
      dataUri: image.currentSrc.startsWith(svgPrefix), hasNormalizedRoot: normalizedSource.includes('<svg'),
      hasNormalizedRect: normalizedSource.includes('<rect'), hasNormalizedCircle: normalizedSource.includes('<circle'),
      headerRemoved: !normalizedSource.includes('<!DOCTYPE') && !normalizedSource.includes('<!ENTITY'),
      noActiveOrExternalResources: !/<\s*(?:script|foreignObject|iframe)\b|\bon[a-z]+\s*=|\b(?:href|xlink:href)\s*=|url\s*\(/iu.test(normalizedSource),
      inlineSvgNodes: svgTile.querySelectorAll('svg').length,
      source: image.currentSrc,
    } : null,
    gridErrorMarkers: document.querySelectorAll('[data-grid-color-error],[data-grid-image-error]').length,
  }
}

const samplePoint = (name, bounds, x, y) => ({ name, x: bounds.x + bounds.width * x, y: bounds.y + bounds.height * y })
const appearanceColor = mode => mode === 'dark' ? { css: 'rgb(100, 126, 229)', rgba: [100, 126, 229, 255] } : { css: 'rgb(37, 135, 84)', rgba: [37, 135, 84, 255] }

export function assertGridColorSvgPixels(mode, pixels) {
  assert.ok(mode === 'dark' || mode === 'light', 'Grid color/SVG pixels require a dark or light appearance')
  assert.deepEqual(pixels.map(pixel => pixel.name), ['Appearance Color Center', 'SVG Green Field', 'SVG Blue Circle'])
  assertPixel(pixels[0].rgba, appearanceColor(mode).rgba, 'Appearance-aware Grid color swatch')
  assert.equal(pixels[0].rgba[3], 255, 'Appearance-aware Grid color swatch alpha remains exact')
  assertPixel(pixels[1].rgba, [37, 135, 84, 255], 'Normalized SVG rectangle')
  assert.equal(pixels[1].rgba[3], 255, 'Normalized SVG rectangle alpha remains exact')
  assertPixel(pixels[2].rgba, [100, 126, 229, 255], 'Normalized SVG circle')
  assert.equal(pixels[2].rgba[3], 255, 'Normalized SVG circle alpha remains exact')
}

async function captureAppearance(page, mode, shot) {
  const expectedColor = appearanceColor(mode)
  const state = await waitFor(() => page.evaluate(readGridColorSvgState), value => value?.appearance === mode
    && value.color?.background === expectedColor.css
    && value.svg?.complete && value.svg.naturalWidth === 120 && value.svg.naturalHeight === 80, 10000)
  assert.deepEqual(state.geometry, [1512, 949, 2])
  assert.deepEqual([state.rootSkin, state.bodySkin], [null, null])
  assert.deepEqual([state.color.role, state.color.label, state.color.tooltip, state.color.background], ['img', 'Appearance-Aware Color', 'Appearance-Aware Color', expectedColor.css])
  assert.ok(state.color.swatch.width > 0 && state.color.swatch.height > 0)
  assert.ok(state.svg.dataUri && state.svg.hasNormalizedRoot && state.svg.hasNormalizedRect && state.svg.hasNormalizedCircle)
  assert.equal(state.svg.headerRemoved, true, 'The fixed passive SVG 1.1 header must be removed by the current normalizer')
  assert.equal(state.svg.noActiveOrExternalResources, true, 'Normalized SVG must not contain active or external resources')
  assert.equal(state.svg.inlineSvgNodes, 0, 'SVG remains image data, not markup in the launcher DOM')
  assert.ok(state.svg.image.width > 0 && state.svg.image.height > 0)
  assert.equal(state.gridErrorMarkers, 0, 'Grid color or SVG reported a rendering failure')

  const points = [
    samplePoint('Appearance Color Center', state.color.swatch, 0.5, 0.5),
    samplePoint('SVG Green Field', state.svg.image, 0.15, 0.5),
    samplePoint('SVG Blue Circle', state.svg.image, 0.5, 0.5),
  ]
  const png = await shot(`packaged-grid-color-svg-${mode}.png`, mode)
  const pixels = await screenshotSamples(page, png, points)
  assertGridColorSvgPixels(mode, pixels)
  const svgSourceSha256 = sha256(Buffer.from(state.svg.source))
  const { source: _source, ...safeSvg } = state.svg
  const safeState = { ...state, svg: safeSvg }
  return { state: safeState, svgSourceSha256, pixels }
}

export async function runCollectionGridColorSvgProof(page, { fixtures, phase, shot, activeChildren, cdp, applyLightAppearance }) {
  const { identity } = fixtures
  verifyCollectionGridColorSvgFixture(fixtures)
  const search = page.locator('#launcher-search')
  const collectionSearch = page.getByRole('searchbox', { name: 'Search Extension', exact: true })
  const counts = { externalRequests: 0, runtimeErrors: 0, failedRequests: 0 }
  const increment = key => { if (counts[key] < 65) counts[key]++ }
  const observeRequest = request => { if (/^https?:/iu.test(request.url())) increment('externalRequests') }
  const observeFailedRequest = () => increment('failedRequests')
  const observePageError = () => increment('runtimeErrors')
  const observeConsole = message => { if (message.type() === 'error') increment('runtimeErrors') }
  page.on('request', observeRequest)
  page.on('requestfailed', observeFailedRequest)
  page.on('pageerror', observePageError)
  page.on('console', observeConsole)
  try {
    phase('grid-color-svg-open')
    const loadedRenderer = await readLoadedRenderer(page, cdp)
    assert.deepEqual(activeChildren(), [])
    await search.fill(title)
    await page.locator(`[data-result-id="user-raycast:${identity.installationId}:${identity.command}"][aria-selected="true"]`).waitFor()
    await search.press('Enter')
    await collectionSearch.waitFor()
    const [child] = await waitFor(activeChildren, children => children.length === 1, 15000)
    const install = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
    assert.deepEqual([install.selectedId, install.digest, install.enabled], [identity.installationId, identity.digest, true])

    phase('grid-color-svg-dark')
    const dark = await captureAppearance(page, 'dark', shot)
    assert.deepEqual(activeChildren(), [child])
    phase('grid-color-svg-light')
    await applyLightAppearance()
    const light = await captureAppearance(page, 'light', shot)
    assert.deepEqual(activeChildren(), [child])
    assert.equal(dark.svgSourceSha256, light.svgSourceSha256, 'Appearance changes only the swatch palette, not the SVG source')
    phase('grid-color-svg-close')
    await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
    await search.waitFor()
    await waitFor(activeChildren, children => children.length === 0, 15000)
    assert.deepEqual(activeChildren(), [])
    verifyCollectionGridColorSvgFixture(fixtures)
    assert.deepEqual(counts, { externalRequests: 0, runtimeErrors: 0, failedRequests: 0 })
    return { children: [child], loadedRenderer, dark, light, ...counts, fixtureSealUnchanged: true }
  } finally {
    page.off('request', observeRequest)
    page.off('requestfailed', observeFailedRequest)
    page.off('pageerror', observePageError)
    page.off('console', observeConsole)
  }
}
