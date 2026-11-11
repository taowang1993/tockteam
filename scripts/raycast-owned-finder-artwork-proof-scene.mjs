import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { LAUNCHER_OWNED_FINDER_ARTWORK_FIXTURE, LAUNCHER_OWNED_FINDER_ARTWORK_PROOF_FLAG } from '../src/launcher-proof-mode.ts'
import { digestFiles } from '../src/user-raycast-bundle-files.ts'
import { UserRaycastFiles } from '../src/user-raycast-file-modes.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { screenshotSamples, solidPng } from './raycast-image-proof-scene.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const title = 'Show Finder Artwork'
const extensionId = 'owned-finder-artwork-proof'
const expectedTint = Object.freeze({ light: 'rgb(36, 104, 172)', dark: 'rgb(192, 255, 238)' })
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const siblingFallback = Object.freeze({
  light: 'data:image/png;base64,' + solidPng([232, 32, 48, 255]).toString('base64'),
  dark: 'data:image/png;base64,' + solidPng([24, 48, 232, 255]).toString('base64'),
})
const commandManifest = Object.freeze({
  name: extensionId,
  author: 'Fixture Author',
  title,
  commands: Object.freeze([
    Object.freeze({ name: 'show', title, mode: 'view' }),
    Object.freeze({ name: 'sibling', title: 'Sibling Without Native Artwork', mode: 'view' }),
  ]),
})

const commandSource = `const React = require('react')
const { Grid, List, Detail, Form, Image, ActionPanel, Action, useNavigation, environment } = require('@raycast/api')
const h = React.createElement
const documentPath = environment.assetsPath + '/owned-document.txt'
const folderPath = environment.assetsPath + '/owned-folder'
const icon = { source: { light: { fileIcon: documentPath }, dark: { fileIcon: folderPath } },
  mask: Image.Mask.Circle, tintColor: { light: '#2468ac', dark: '#c0ffee', adjustContrast: false } }
function Home() {
  const { push } = useNavigation()
  const route = (name, Screen) => h(Action, { title: name, onAction: () => push(h(Screen)) })
  return h(Grid, { columns: 2, inset: 'md', actions: h(ActionPanel, null,
    route('Open Finder List', FinderList), route('Open List Filter', FinderFilter),
    route('Open Finder Detail', FinderDetail), route('Open Finder Form', FinderForm),
    route('Open Empty Grid', FinderEmpty)) },
    h(Grid.Item, { id: 'finder-grid', title: 'Owned Document', content: icon,
      accessory: { icon, tooltip: 'Owned Finder Folder' } }))
}
function FinderList() {
  return h(List, null, h(List.Item, { id: 'finder-list', title: 'Owned Document',
    icon, accessories: [{ icon, text: 'Owned Folder' }],
    actions: h(ActionPanel, null, h(Action, { title: 'Finder Artwork Action', icon, onAction: () => {} })) }))
}
function FinderFilter() {
  return h(List, { searchBarAccessory: h(List.Dropdown, { tooltip: 'Finder Types', value: 'owned', onChange: () => {} },
    h(List.Dropdown.Item, { value: 'owned', title: 'Owned Document', icon })) },
    h(List.Item, { id: 'finder-filter-row', title: 'Owned Document' }))
}
function FinderDetail() {
  return h(Detail, { markdown: 'Owned Finder artwork proof.',
    metadata: h(Detail.Metadata, null,
      h(Detail.Metadata.Label, { title: 'Owned Document', icon }),
      h(Detail.Metadata.TagList, { title: 'Owned Artwork Tags' },
        h(Detail.Metadata.TagList.Item, { text: 'Owned Folder', icon }))) })
}
function FinderForm() {
  return h(Form, null, h(Form.Dropdown, { id: 'finder-choice', title: 'Finder Choice', value: 'owned', onChange: () => {} },
    h(Form.Dropdown.Item, { value: 'owned', title: 'Owned Document', icon })))
}
function FinderEmpty() {
  return h(Grid, null, h(Grid.EmptyView, { title: 'No Owned Items', description: 'Owned Finder fixture.',
    icon }))
}
exports.default = Home
`

const siblingSource = `const React = require('react')
const { List, Image, environment } = require('@raycast/api')
const icon = { source: { light: { fileIcon: environment.assetsPath + '/owned-document.txt' }, dark: { fileIcon: environment.assetsPath + '/owned-folder' } },
  fallback: ${JSON.stringify(siblingFallback)}, mask: Image.Mask.Circle }
exports.default = function SiblingWithoutNativeArtwork() {
  return React.createElement(List, null, React.createElement(List.Item, {
    id: 'finder-sibling', title: 'Sibling Has No Finder Artwork Permission', icon,
  }))
}
`

const documentText = 'Owned Finder artwork proof document.\nSynthetic first-party fixture.\n'
const folderText = 'Owned Finder folder fixture.\n'
const fixtureFiles = () => new UserRaycastFiles()
  .set('package.json', Buffer.from(JSON.stringify(commandManifest)))
  .set('show.js', Buffer.from(commandSource))
  .set('sibling.js', Buffer.from(siblingSource))
  .set('assets/owned-document.txt', Buffer.from(documentText))
  .set('assets/owned-folder/fixture.txt', Buffer.from(folderText))

export function ownedFinderArtworkFixtureDigest() {
  return digestFiles(fixtureFiles())
}

export function prepareOwnedFinderArtworkProof(fixture, userData) {
  assert.equal(realpathSync(fixture), fixture)
  assert.deepEqual(readdirSync(fixture), [], 'Finder artwork fixture directory must be empty')
  const files = fixtureFiles()
  mkdirSync(join(fixture, 'assets'), { mode: 0o700 })
  mkdirSync(join(fixture, 'assets', 'owned-folder'), { mode: 0o700 })
  for (const [name, bytes] of files) {
    const path = join(fixture, name)
    writeFileSync(path, bytes, { flag: 'wx', mode: 0o600 })
  }
  const digest = digestFiles(files)
  const sourceSeal = fingerprintMacBundle(fixture)
  const install = new UserRaycastInstall(join(userData, 'launcher', 'user-raycast-install'))
  const candidate = install.prepare(fixture, 'show')
  assert.deepEqual([candidate.extensionId, candidate.command, candidate.title, candidate.digest],
    [extensionId, 'show', title, LAUNCHER_OWNED_FINDER_ARTWORK_FIXTURE.digest])
  assert.equal(candidate.digest, digest, 'Finder artwork source digest differs from the deterministic fixture')
  install.approve(digest)
  install.enable()
  assert.equal(install.status().enabled, true)
  assert.equal(install.launchInfo('sibling')?.digest, digest, 'Sibling must share the exact approved bundle')
  return {
    fixture, userData, install,
    identity: { installationId: 'legacy', extensionId, command: 'show', title, digest, sourceSeal },
    startupArgs: [LAUNCHER_OWNED_FINDER_ARTWORK_PROOF_FLAG],
  }
}

function selectorMap() {
  return {
    gridItem: '[data-item-id="finder-grid"] [data-slot="grid-content"] [data-grid-image-light]',
    gridAccessory: '[data-item-id="finder-grid"] [data-slot="grid-accessory"] [data-grid-image-light]',
    listItem: '[data-item-id="finder-list"] [data-slot="item-icon"] [data-grid-image-light]',
    listAccessory: '[data-item-id="finder-list"] [data-slot="item-accessories"] [data-grid-image-light]',
    action: '[role="dialog"][aria-label="Extension Actions"] [role="option"][aria-label="Finder Artwork Action"] [data-slot="action-icon"] [data-grid-image-light]',
    detailLabel: '[data-slot="detail-metadata-icon"] [data-grid-image-light]',
    detailTag: '[data-slot="detail-metadata-icon"] [data-grid-image-light]',
    formDropdown: '[role="listbox"] [role="option"] [data-slot="dropdown-icon"] [data-grid-image-light]',
    gridEmpty: '[data-slot="empty-view"] [data-grid-image-light]',
    listFilter: '[role="listbox"] [role="option"] [data-slot="dropdown-icon"] [data-grid-image-light]',
  }
}

async function capturePlacements(page, { specs, appearance, shot, name }) {
  const selectors = specs.map(({ selector, index }) => ({ selector, index: index ?? 0 }))
  await waitFor(() => page.evaluate(rows => rows.map(({ selector, index }) => {
    const target = document.querySelectorAll(selector)[index]
    const image = target?.querySelector('img')
    return Boolean(image?.complete && image.naturalWidth === 64 && image.naturalHeight === 64)
  }), selectors), rows => rows.length === selectors.length && rows.every(Boolean), 10000)
  const nodes = await page.evaluate(rows => rows.map(({ selector, index }, at) => {
    const target = document.querySelectorAll(selector)[index]
    const image = target?.querySelector('img')
    const rect = target?.getBoundingClientRect()
    if (!target || !image || !rect || rect.width < 8 || rect.height < 8) throw Error('Finder artwork placement is missing')
    const style = getComputedStyle(target)
    return { name: at, bounds: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      currentSrc: image.currentSrc, dimensions: [image.naturalWidth, image.naturalHeight],
      mask: style.clipPath, tint: getComputedStyle(target.querySelector('[data-grid-image-tint]')).backgroundColor }
  }), selectors)
  const samples = [0.25, 0.5, 0.75]
  const points = nodes.flatMap((row, index) => samples.flatMap((x, xIndex) => samples.map((y, yIndex) => ({
    name: specs[index].name + ':' + xIndex + ':' + yIndex,
    x: row.bounds.x + row.bounds.width * x, y: row.bounds.y + row.bounds.height * y,
  }))))
  const visibleBytes = await shot('owned-finder-artwork-' + appearance + '-' + name + '.png', appearance)
  const visible = await screenshotSamples(page, visibleBytes, points)
  const previous = await page.evaluate(rows => rows.map(({ selector, index }) => {
    const target = document.querySelectorAll(selector)[index]
    return [...target.children].map(child => {
      const value = child.style.visibility
      child.style.visibility = 'hidden'
      return value
    })
  }), selectors)
  let hidden
  try {
    hidden = await screenshotSamples(page, await page.screenshot({ type: 'png', scale: 'device' }), points)
  } finally {
    await page.evaluate(({ rows, values }) => rows.forEach(({ selector, index }, at) => {
      ;[...document.querySelectorAll(selector)[index].children].forEach((child, childIndex) => {
        child.style.visibility = values[at][childIndex]
      })
    }), { rows: selectors, values: previous })
  }
  const pixelResults = specs.map(spec => {
    const rows = visible.flatMap((pixel, index) => pixel.name.startsWith(spec.name + ':') ? [{ pixel, control: hidden[index] }] : [])
    const changed = rows.filter(({ pixel, control }) => pixel.rgba.reduce((sum, channel, at) => sum + Math.abs(channel - control.rgba[at]), 0) >= 24)
    assert.ok(changed.length > 0, spec.name + ' must paint differently from its matched hidden-paint control')
    assert.ok(rows.every(({ pixel }) => pixel.rgba[3] === 255), spec.name + ' screenshot samples must be opaque')
    return { name: spec.name, changedSamples: changed.length, sampledPoints: rows.length }
  })
  const rasterHashes = nodes.map((node, index) => {
    assert.deepEqual(node.dimensions, [64, 64])
    assert.match(node.currentSrc, /^data:image\/png;base64,/u)
    assert.ok(node.mask.startsWith('circle('), specs[index].name + ' must retain the Circle mask')
    assert.equal(node.tint, expectedTint[appearance], specs[index].name + ' must retain the exact theme tint')
    const png = Buffer.from(node.currentSrc.slice('data:image/png;base64,'.length), 'base64')
    return hash(png)
  })
  assert.ok(rasterHashes.every(value => value === rasterHashes[0]), 'Every placement in one appearance must use the same native Finder raster')
  return { placements: nodes.map((node, index) => ({ name: specs[index].name, bounds: node.bounds, mask: node.mask })),
    rasterSha256: rasterHashes[0], pixels: pixelResults, screenshotSha256: hash(visibleBytes) }
}

function actionDialog(page) {
  return page.getByRole('dialog', { name: 'Extension Actions', exact: true })
}
async function selectAction(page, name) {
  if (!await actionDialog(page).isVisible()) await page.getByRole('button', { name: 'Actions', exact: true }).click()
  await actionDialog(page).getByRole('option', { name, exact: true }).click()
}

export async function runOwnedFinderArtworkProof(page, { fixtures, phase, shot, activeChildren, applyLightAppearance }) {
  const { identity } = fixtures
  const search = page.locator('#launcher-search')
  const externalRequests = []
  const observeRequest = request => { if (/^https?:/u.test(request.url())) externalRequests.push(request.url()) }
  page.on('request', observeRequest)
  try {
    assert.deepEqual(activeChildren(), [])
    phase('owned-finder-artwork-open')
    await search.fill(title)
    await page.locator(`[data-result-id="user-raycast:${identity.installationId}:${identity.command}"][aria-selected="true"]`).waitFor()
    await search.press('Enter')
    await page.locator('[data-item-id="finder-grid"]').waitFor()
    const [child] = await waitFor(activeChildren, rows => rows.length === 1, 15000)
    const state = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
    assert.deepEqual([state.selectedId, state.digest, state.enabled], [identity.installationId, identity.digest, true])
    assert.equal(identity.digest, LAUNCHER_OWNED_FINDER_ARTWORK_FIXTURE.digest)
    const selectors = selectorMap()
    const captures = []
    const route = async (titleToSelect, ready) => {
      await selectAction(page, titleToSelect)
      await ready.waitFor()
    }
    const back = async () => {
      await page.getByRole('button', { name: 'Back', exact: true }).click()
      await page.locator('[data-item-id="finder-grid"]').waitFor()
    }
    const captureSet = async appearance => {
      phase('owned-finder-artwork-grid-' + appearance)
      await page.locator(selectors.gridAccessory).scrollIntoViewIfNeeded()
      captures.push(await capturePlacements(page, { name: 'grid', appearance, shot, specs: [
        { name: 'Grid Item', selector: selectors.gridItem },
        { name: 'Grid Accessory', selector: selectors.gridAccessory },
      ] }))
      await route('Open Finder List', page.locator('[data-item-id="finder-list"]'))
      await page.getByRole('button', { name: 'Actions', exact: true }).click()
      phase('owned-finder-artwork-list-' + appearance)
      captures.push(await capturePlacements(page, { name: 'list', appearance, shot, specs: [
        { name: 'List Item', selector: selectors.listItem },
        { name: 'List Accessory', selector: selectors.listAccessory },
        { name: 'Action', selector: selectors.action },
      ] }))
      await selectAction(page, 'Finder Artwork Action')
      await back()
      await route('Open List Filter', page.getByRole('searchbox', { name: 'Search Extension', exact: true }))
      const filter = page.getByRole('button', { name: 'Finder Types' })
      await filter.click()
      await page.locator(selectors.listFilter).waitFor()
      phase('owned-finder-artwork-list-filter-' + appearance)
      captures.push(await capturePlacements(page, { name: 'list-filter', appearance, shot, specs: [
        { name: 'List Filter Option', selector: selectors.listFilter },
      ] }))
      await page.keyboard.press('Escape')
      await back()
      await route('Open Finder Detail', page.getByLabel('Extension Detail', { exact: true }))
      phase('owned-finder-artwork-detail-' + appearance)
      captures.push(await capturePlacements(page, { name: 'detail', appearance, shot, specs: [
        { name: 'Detail Metadata 1', selector: selectors.detailLabel, index: 0 },
        { name: 'Detail Metadata 2', selector: selectors.detailTag, index: 1 },
      ] }))
      await back()
      await route('Open Finder Form', page.getByRole('combobox', { name: 'Search Finder Choice', exact: true }))
      const combo = page.getByRole('combobox', { name: 'Search Finder Choice', exact: true })
      await combo.click()
      await page.getByRole('option', { name: 'Owned Document', exact: true }).waitFor()
      phase('owned-finder-artwork-form-' + appearance)
      captures.push(await capturePlacements(page, { name: 'form', appearance, shot, specs: [
        { name: 'Form Dropdown Option', selector: selectors.formDropdown },
      ] }))
      await combo.press('Escape')
      await back()
      await route('Open Empty Grid', page.locator('[data-slot="empty-view"]'))
      phase('owned-finder-artwork-grid-empty-' + appearance)
      captures.push(await capturePlacements(page, { name: 'grid-empty', appearance, shot, specs: [
        { name: 'Grid Empty View', selector: selectors.gridEmpty },
      ] }))
      await back()
      const appearanceCaptures = captures.slice(-6)
      assert.ok(appearanceCaptures.every(capture => capture.rasterSha256 === appearanceCaptures[0].rasterSha256),
        appearance + ' Finder raster bytes must match across all ten placements')
    }
    await page.waitForFunction(() => document.documentElement.style.colorScheme === 'dark')
    await captureSet('dark')
    await applyLightAppearance()
    await page.waitForFunction(() => document.documentElement.style.colorScheme === 'light')
    await captureSet('light')
    assert.deepEqual(activeChildren(), [child])
    assert.notEqual(captures[0].rasterSha256, captures[6].rasterSha256, 'Light and dark Finder file icons must remain distinct')
    await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
    await search.waitFor()
    await waitFor(activeChildren, rows => rows.length === 0, 15000)
    assert.deepEqual(activeChildren(), [])
    const siblingTitle = 'Sibling Without Native Artwork'
    assert.equal(fixtures.install.launchInfo('sibling')?.digest, identity.digest)
    await search.fill(siblingTitle)
    await page.locator(`[data-result-id="user-raycast:${identity.installationId}:sibling"][aria-selected="true"]`).waitFor()
    await search.press('Enter')
    await page.getByText('Sibling Has No Finder Artwork Permission', { exact: true }).waitFor()
    const fallbackImage = page.locator('[data-item-id="finder-sibling"] [data-slot="item-icon"] [data-grid-image-light] img')
    await waitFor(() => fallbackImage.evaluate(image => ({ source: image.currentSrc, width: image.naturalWidth, height: image.naturalHeight })),
      image => image.source === siblingFallback.light && image.width === 32 && image.height === 32, 10000)
    const [sibling] = await waitFor(activeChildren, rows => rows.length === 1, 15000)
    assert.ok(sibling)
    await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
    await page.locator('#launcher-search').waitFor()
    await waitFor(activeChildren, rows => rows.length === 0, 15000)
    assert.deepEqual(activeChildren(), [])
    assert.deepEqual(externalRequests, [])
    assert.deepEqual(fingerprintMacBundle(fixtures.fixture), identity.sourceSeal)
    return { children: [child, sibling], captures, siblingNoNativeArtwork: true,
      siblingFallbackSha256: hash(Buffer.from(siblingFallback.light.slice('data:image/png;base64,'.length), 'base64')),
      externalRequests }
  } finally {
    page.off('request', observeRequest)
  }
}
