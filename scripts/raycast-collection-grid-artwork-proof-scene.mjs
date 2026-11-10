import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { readLoadedRenderer } from './raycast-detail-proof-scene.mjs'
import { assertPixel, screenshotSamples } from './raycast-image-proof-scene.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const title = 'Grid Artwork Synthetic Proof'
const extensionId = 'grid-artwork-synthetic-proof'
const digest = '4e0b5b774381eda32e80ee7cd843e06eb5f66400e30e224e4b5850f34ee19308'
const sourceSeal = {
  schemaVersion: 1, sha256: '74ae872dcb289434f1e69b1e2d71fcaa0cd60631d1fbac9e2a3089d58540f136',
  files: 5, directories: 2, symlinks: 0, bytes: 78555,
}
const assets = ['artwork-dark.png', 'artwork-light.png', 'oversized-owned.png']
const hash = bytes => createHash('sha256').update(bytes).digest('hex')

export function prepareCollectionGridArtworkProof(fixture, userData, source) {
  const artwork = join(source, 'assets')
  assert.ok(isAbsolute(source) && realpathSync(source) === source, 'Grid artwork fixture must be canonical')
  assert.deepEqual(readdirSync(source).sort(), ['assets', 'package.json', 'show.js'], 'Grid artwork fixture contents changed')
  assert.equal(realpathSync(artwork), artwork, 'Grid artwork assets must be canonical')
  assert.deepEqual(readdirSync(artwork).sort(), assets, 'Grid artwork assets changed')
  const files = ['package.json', 'show.js', ...assets.map(name => join('assets', name))]
  for (const name of files) {
    const stat = lstatSync(join(source, name))
    assert.ok(stat.isFile() && stat.nlink === 1 && stat.size <= sourceSeal.bytes, 'Grid artwork file is outside the proof bound')
  }
  assert.deepEqual(fingerprintMacBundle(source), sourceSeal, 'Grid artwork source seal changed')
  mkdirSync(join(fixture, 'assets'), { mode: 0o700 })
  for (const name of files) writeFileSync(join(fixture, name), readFileSync(join(source, name)), { flag: 'wx', mode: 0o600 })
  assert.deepEqual(fingerprintMacBundle(fixture), sourceSeal, 'Grid artwork copy differs from its source seal')

  const install = new UserRaycastInstall(join(userData, 'launcher', 'user-raycast-install'))
  const candidate = install.prepare(fixture, 'show')
  assert.deepEqual([candidate.extensionId, candidate.command, candidate.title, candidate.digest], [extensionId, 'show', title, digest])
  install.approve(digest)
  install.enable()
  assert.equal(install.status().enabled, true)
  return { fixture, startupArgs: [], identity: { installationId: 'legacy', extensionId, command: 'show', digest, sourceSeal } }
}

function readGridArtwork() {
  const tile = id => document.querySelector(`[data-item-id="art-${id}"]`)
  const rect = element => {
    const { x, y, width, height, right, bottom } = element.getBoundingClientRect()
    return { x, y, width, height, right, bottom }
  }
  const art = id => {
    const row = tile(id), frame = row?.querySelector('[data-slot="grid-content"]')
    const image = frame?.querySelector('img')
    if (!image?.complete || !image.naturalWidth) return null
    const caption = row.querySelector('[data-slot="item-title"]')
    return {
      frame: rect(frame), image: rect(image), padding: frame.style.padding, fit: getComputedStyle(image).objectFit,
      source: image.currentSrc, decoded: [image.naturalWidth, image.naturalHeight], caption: caption.textContent, captionTop: rect(caption).y,
    }
  }
  const invalid = id => {
    const row = tile(id), state = row?.querySelector('[data-grid-image-state="unavailable"]')
    if (!state) return null
    const { width, height } = rect(state)
    return { label: state.getAttribute('aria-label'), marker: state.textContent, images: row.querySelectorAll('img').length, width, height }
  }
  const tracks = name => {
    const grid = document.querySelector(`[role="grid"][aria-label="${name}"]`)
    return grid ? getComputedStyle(grid).gridTemplateColumns.split(/\s+/u).map(Number.parseFloat) : []
  }
  return {
    appearance: document.documentElement.style.colorScheme,
    contain: art('contain'), fill: art('fill'),
    invalid: [invalid('missing'), invalid('oversize')],
    tracks: [tracks('Extension Results'), tracks('Fill Artwork')],
    selected: [...document.querySelectorAll('[data-item-id][aria-selected="true"]')].map(row => row.dataset.itemId),
  }
}

function verifyArt(art, { ratio, inset, fit, caption }) {
  const { frame, image, source, ...state } = art
  assert.deepEqual([state.fit, state.caption, state.decoded, state.padding], [fit, caption, [120, 80], `${inset * 100}%`])
  assert.ok(Math.abs(frame.width / frame.height - ratio) < 0.01)
  assert.ok(image.width > 0 && image.height > 0 && state.captionTop >= frame.bottom - 1)
  const insets = [image.x - frame.x, image.y - frame.y, frame.right - image.right, frame.bottom - image.bottom]
  assert.ok(insets.every(value => Math.abs(value - frame.width * inset) < 1), JSON.stringify({ insets, frame }))
  return { ...state, frame, image, insets, sha256: hash(Buffer.from(source.slice('data:image/png;base64,'.length), 'base64')) }
}

async function captureGridArtwork(page, { fixture, mode, shot }) {
  const png = readFileSync(join(fixture, 'assets', `artwork-${mode}.png`))
  const source = 'data:image/png;base64,' + png.toString('base64')
  const state = await waitFor(() => page.evaluate(readGridArtwork), value => value.appearance === mode &&
    value.contain?.source === source && value.fill?.source === source && value.invalid.every(Boolean), 10000)
  assert.deepEqual(state.selected, ['art-contain'])
  assert.deepEqual(state.tracks.map(row => row.length), [4, 3])
  assert.ok(state.tracks.flat().every(width => Number.isFinite(width) && width > 0))
  for (const [index, name] of ['Missing Artwork', 'Oversized Artwork'].entries()) {
    const invalid = state.invalid[index]
    assert.deepEqual([invalid.label, invalid.marker, invalid.images], [`Image Unavailable: ${name}`, '?', 0])
    assert.ok(invalid.width > 0 && invalid.height > 0)
  }
  const contain = verifyArt(state.contain, { ratio: 4 / 3, inset: 0.10, fit: 'contain', caption: 'Artwork Contain' })
  const fill = verifyArt(state.fill, { ratio: 16 / 9, inset: 0.05, fit: 'cover', caption: 'Artwork Fill' })
  const center = (name, { x, y, width, height }) => ({ name, x: x + width / 2, y: y + height / 2 })
  const letterbox = (contain.image.height - contain.image.width * 80 / 120) / 2
  assert.ok(letterbox >= 1, 'Contain artwork must leave a measurable letterbox')
  const points = [
    center('Contain Center', contain.image), center('Fill Center', fill.image),
    { name: 'Fill Top', x: fill.image.x + fill.image.width / 2, y: fill.image.y + 2 },
    { name: 'Fill Left', x: fill.image.x + 2, y: fill.image.y + fill.image.height / 2 },
    { name: 'Contain Letterbox', x: contain.image.x + contain.image.width / 2, y: contain.image.y + letterbox / 2 },
    { name: 'Fill Inset', x: fill.image.x + fill.image.width / 2, y: fill.frame.y + fill.insets[1] / 2 },
  ]
  const bytes = await shot(`packaged-grid-artwork-${mode}.png`, mode)
  const pixels = await screenshotSamples(page, bytes, points)
  const color = mode === 'dark' ? [24, 108, 224, 255] : [245, 48, 112, 255]
  for (const pixel of pixels.slice(0, 4)) assertPixel(pixel.rgba, color, pixel.name)
  for (const pixel of pixels.slice(4)) assert.ok(pixel.rgba.some((channel, index) => Math.abs(channel - color[index]) > 8), pixel.name)
  return { appearance: state.appearance, selected: state.selected, tracks: state.tracks, invalid: state.invalid, contain, fill, letterbox, pixels }
}

export async function runCollectionGridArtworkProof(page, { fixtures, phase, shot, activeChildren, cdp, applyLightAppearance }) {
  const { fixture, identity } = fixtures
  const search = page.locator('#launcher-search')
  const collectionSearch = page.getByRole('searchbox', { name: 'Search Extension', exact: true })
  const externalRequests = []
  const observe = request => { if (/^https?:/u.test(request.url())) externalRequests.push(request.url()) }
  page.on('request', observe)
  try {
    phase('grid-artwork-open')
    const loadedRenderer = await readLoadedRenderer(page, cdp)
    assert.deepEqual(activeChildren(), [])
    await search.fill(title)
    await page.locator(`[data-result-id="user-raycast:${identity.installationId}:${identity.command}"][aria-selected="true"]`).waitFor()
    await search.press('Enter')
    await collectionSearch.waitFor()
    const [child] = await waitFor(activeChildren, children => children.length === 1, 15000)
    const install = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
    assert.deepEqual([install.selectedId, install.digest, install.enabled], [identity.installationId, digest, true])
    await collectionSearch.focus()
    const focused = await collectionSearch.elementHandle()
    let dark, light
    try {
      phase('grid-artwork-dark')
      dark = await captureGridArtwork(page, { fixture, mode: 'dark', shot })
      assert.ok(await focused.evaluate(input => document.activeElement === input))
      phase('grid-artwork-light')
      await applyLightAppearance()
      light = await captureGridArtwork(page, { fixture, mode: 'light', shot })
      assert.ok(await focused.evaluate(input => document.activeElement === input))
      assert.deepEqual(activeChildren(), [child])
    } finally { await focused.dispose() }
    phase('grid-artwork-close')
    await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
    await search.waitFor()
    await waitFor(activeChildren, children => children.length === 0, 15000)
    assert.deepEqual(externalRequests, [])
    return { children: [child], loadedRenderer, dark, light, searchFocusPreserved: true, externalRequests }
  } finally { page.off('request', observe) }
}
