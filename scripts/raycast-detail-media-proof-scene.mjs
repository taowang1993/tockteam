import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { readLoadedRenderer } from './raycast-detail-proof-scene.mjs'
import { assertPixel, screenshotSamples, solidPng, startImageProofServer } from './raycast-image-proof-scene.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const imageURL = 'http://127.0.0.1:49371/image.png'
const linkURL = new URL('/link-target', imageURL).href
const red = [240, 16, 32, 255], blue = [24, 48, 232, 255]
const inline = solidPng(red), loopback = solidPng(blue)
const inlineURL = 'data:image/png;base64,' + inline.toString('base64')
const title = 'Detail Media Proof'
const fallbackLinkName = 'Fallback Website'
const digest = '84a2fcb1088a315fc1f88bd3d51b0d680f55dc66647f8aa93b446e5304c3f91f'
const sourceSeal = {
  schemaVersion: 1, sha256: '89b7dbcfd5a1c625045c89af7f96b16d654d43e3a98f9f298312deac1a5024d2',
  files: 2, directories: 1, symlinks: 0, bytes: 2232,
}
const manifest = {
  name: 'detail-media-proof', author: 'Fixture Author', title,
  commands: [{ name: 'show', title, mode: 'view' }],
}
const markdown = [
  '# Markdown Media',
  `![Inline Red](${inlineURL}?raycast-width=640&raycast-height=64 "Inline Fixture")`,
  `![Loopback Blue](${imageURL} "Loopback Fixture")`,
  `[Owned Markdown Link](${linkURL})`,
  '![Rejected Image](javascript:0)',
].join('\n\n')
const source = `const React = require('react')
const { Detail, List, Action, ActionPanel, useNavigation } = require('@raycast/api')
global.fetch = () => { throw Error('Command fetch is disabled; the child owns declared media') }
const h = React.createElement
function SelectedMedia() {
  const [selection, setSelection] = React.useState('Waiting for Selection')
  return h(List, { selectedItemId: 'inline', isShowingDetail: true, searchBarPlaceholder: selection,
    onSelectionChange: id => setSelection(id === 'loopback' ? 'Loopback Selected' : 'Inline Selected') },
    h(List.Item, { id: 'inline', title: 'Inline Row', detail: h(List.Item.Detail, { markdown: ${JSON.stringify(`# Inline Row Detail\n\n![Selected Red](${inlineURL})`)} }) }),
    h(List.Item, { id: 'loopback', title: 'Loopback Row', detail: h(List.Item.Detail, { markdown: ${JSON.stringify(`# Loopback Row Detail\n\n![Selected Blue](${imageURL})`)} }) }))
}
exports.default = function Command() {
  const { push } = useNavigation()
  return h(Detail, { markdown: ${JSON.stringify(markdown)},
    metadata: h(Detail.Metadata, null,
      h(Detail.Metadata.Link, { title: 'Fixture Website', text: 'Owned Metadata Link', target: ${JSON.stringify(linkURL)} }),
      h(Detail.Metadata.Link, { title: ${JSON.stringify(fallbackLinkName)}, text: '  ', target: ${JSON.stringify(linkURL)} })),
    actions: h(ActionPanel, null, h(Action, { title: 'Show Selected Media', onAction: () => push(h(SelectedMedia)) })) })
}
`

export function prepareDetailMediaProof(fixture, userData) {
  writeFileSync(join(fixture, 'package.json'), JSON.stringify(manifest), { flag: 'wx', mode: 0o600 })
  writeFileSync(join(fixture, 'show.js'), source, { flag: 'wx', mode: 0o600 })
  assert.deepEqual(fingerprintMacBundle(fixture), sourceSeal)
  const install = new UserRaycastInstall(join(userData, 'launcher', 'user-raycast-install'))
  const candidate = install.prepare(fixture, 'show')
  assert.deepEqual([candidate.extensionId, candidate.command, candidate.title, candidate.digest], [manifest.name, 'show', title, digest])
  install.approve(digest)
  install.enable()
  assert.equal(install.status().enabled, true)
  return { fixture, startupArgs: [], identity: { installationId: 'legacy', extensionId: candidate.extensionId, command: candidate.command,
    digest, sourceSeal, imageURL, linkURL, inlineSha256: hash(inline), loopbackSha256: hash(loopback) } }
}

async function readImage(page, alt, bytes) {
  const image = page.locator('[data-slot="detail-markdown-image"]').getByRole('img', { name: alt, exact: true })
  await page.waitForFunction(name => [...document.querySelectorAll('[data-slot="detail-markdown-image"] img')]
    .some(node => node.alt === name && node.complete && node.naturalWidth > 0 && node.naturalHeight > 0), alt)
  const { source, ...state } = await image.evaluate(node => {
    const { left, right, top, width, height } = node.getBoundingClientRect()
    return { source: node.currentSrc, natural: [node.naturalWidth, node.naturalHeight], left, right, top, width, height,
      title: node.title, size: [node.style.width, node.style.height, node.style.maxWidth],
      bodyRight: node.closest('[data-slot="detail-text"]').getBoundingClientRect().right }
  })
  const prefix = 'data:image/png;base64,'
  assert.ok(source.startsWith(prefix), alt)
  const sha256 = hash(Buffer.from(source.slice(prefix.length), 'base64'))
  assert.equal(sha256, hash(bytes), alt)
  assert.deepEqual(state.natural, [32, 32], alt)
  assert.ok(state.width > 0 && state.height > 0 && state.right <= state.bodyRight, alt)
  return { ...state, alt, sha256 }
}

async function capture(page, shot, name, samples) {
  const bytes = await shot(name)
  const points = samples.map(({ image }) => ({ name: image.alt, x: image.left + image.width / 2, y: image.top + image.height / 2 }))
  const pixels = await screenshotSamples(page, bytes, points)
  for (const [index, { expected }] of samples.entries()) assertPixel(pixels[index].rgba, expected, points[index].name)
  return { pixels, sha256: hash(bytes) }
}

export async function runDetailMediaProof(page, { fixtures, phase, shot, activeChildren, cdp }) {
  const { fixture, identity } = fixtures
  const search = page.locator('#launcher-search')
  const panel = page.locator('[aria-label="Extension Detail"]')
  const button = name => page.getByRole('button', { name, exact: true })
  const heading = name => panel.getByRole('heading', { name, exact: true })
  const browserRequests = []
  const observe = request => { if (/^https?:/u.test(request.url())) browserRequests.push(request.url()) }
  let flow
  phase('detail-media-loopback-start')
  const server = await startImageProofServer(imageURL, loopback)
  page.on('request', observe)
  try {
    phase('detail-media-standalone')
    const loadedRenderer = await readLoadedRenderer(page, cdp)
    assert.deepEqual(activeChildren(), [])
    await search.fill(title)
    await page.locator('[data-result-id="user-raycast:legacy:show"][aria-selected="true"]').waitFor()
    await search.press('Enter')
    await heading('Markdown Media').waitFor()
    const [child] = await waitFor(activeChildren, children => children.length === 1, 15000)
    const installed = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
    assert.deepEqual([installed.selectedId, installed.digest, installed.enabled], [identity.installationId, identity.digest, true])
    const inlineImage = await readImage(page, 'Inline Red', inline)
    const loopbackImage = await readImage(page, 'Loopback Blue', loopback)
    assert.deepEqual([inlineImage.title, inlineImage.width, inlineImage.height, inlineImage.size], ['Inline Fixture', 640, 64, ['640px', '64px', '100%']])
    assert.deepEqual([loopbackImage.title, loopbackImage.width, loopbackImage.height], ['Loopback Fixture', 32, 32])
    assert.equal(await panel.locator('[data-slot="detail-image-unavailable"]').textContent(), 'Image Unavailable')
    const rootCapture = await capture(page, shot, 'packaged-detail-media.png', [{ image: inlineImage, expected: red }, { image: loopbackImage, expected: blue }])

    let narrow
    try {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 480, height: 949, deviceScaleFactor: 2, mobile: false })
      await page.waitForFunction(() => innerWidth === 480)
      narrow = await readImage(page, 'Inline Red', inline)
      assert.ok(narrow.left >= 0 && narrow.bodyRight <= 480 && narrow.width < inlineImage.width)
    } finally {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false })
    }

    phase('detail-media-link-guard')
    const markdownLink = panel.getByRole('link', { name: 'Owned Markdown Link', exact: true })
    const metadata = panel.getByRole('region', { name: 'Detail Metadata', exact: true })
    const metadataLink = metadata.getByRole('link', { name: 'Owned Metadata Link', exact: true })
    const fallbackLink = metadata.getByRole('link', { name: fallbackLinkName, exact: true })
    const links = []
    for (const control of [markdownLink, metadataLink, fallbackLink]) {
      const state = await control.evaluate(node => ({ tag: node.tagName, href: node.getAttribute('href'), id: node.dataset.userRaycastAction, html: node.outerHTML }))
      assert.equal(state.tag, 'BUTTON'); assert.equal(state.href, null); assert.ok(state.id)
      assert.ok(!state.html.includes(linkURL))
      links.push(state.id)
    }
    assert.equal(new Set(links).size, 3)
    const { nodes } = await cdp.send('Accessibility.getFullAXTree')
    const metadataRegion = nodes.filter(node => !node.ignored && node.role?.value === 'region' && node.name?.value === 'Detail Metadata')
    assert.equal(metadataRegion.length, 1)
    const accessibleLinks = ['Owned Markdown Link', 'Owned Metadata Link', fallbackLinkName].map(name => {
      const found = nodes.filter(node => !node.ignored && node.role?.value === 'link' && node.name?.value === name)
      assert.equal(found.length, 1, name)
      assert.ok(found[0].properties?.some(property => property.name === 'focusable' && property.value?.value === true), name)
      return name
    })
    await fallbackLink.press('Enter')
    const alert = page.getByRole('alert').filter({ hasText: 'Browser is unavailable for this owner' })
    await alert.waitFor()
    const guardedLink = await alert.textContent()
    assert.equal(await fallbackLink.isEnabled(), true)

    phase('detail-media-selection')
    await button('Show Selected Media').click()
    await heading('Inline Row Detail').waitFor()
    const first = await readImage(page, 'Selected Red', inline)
    const collectionSearch = page.getByRole('searchbox', { name: 'Search Extension', exact: true })
    await collectionSearch.press('ArrowDown')
    await heading('Loopback Row Detail').waitFor()
    await page.locator('[data-item-id="loopback"][aria-selected="true"]').waitFor()
    await page.locator('[aria-label="Search Extension"][placeholder="Loopback Selected"]').waitFor()
    const second = await readImage(page, 'Selected Blue', loopback)
    assert.equal(await panel.getByRole('img', { name: 'Selected Red', exact: true }).count(), 0)
    const selectedCapture = await capture(page, shot, 'packaged-detail-media-selected.png', [{ image: second, expected: blue }])
    await button('Back').click()
    await heading('Markdown Media').waitFor()
    const back = await readImage(page, 'Loopback Blue', loopback)
    assert.deepEqual(activeChildren(), [child])
    await button('Back to Search').click()
    await search.waitFor()
    await waitFor(activeChildren, children => children.length === 0, 15000)
    assert.deepEqual(fingerprintMacBundle(fixture), identity.sourceSeal)
    flow = { children: [child], loadedRenderer, inlineImage, loopbackImage, rootCapture, narrow, links, accessibleLinks,
      metadataRegion: 'Detail Metadata', guardedLink, guardedLinkName: fallbackLinkName, first, second, selectedCapture, back }
  } finally {
    page.off('request', observe)
    await server.close()
  }
  assert.deepEqual(browserRequests, [])
  assert.ok(server.requests.length > 0)
  assert.ok(server.requests.every(row => row.method === 'GET' && row.path === '/image.png' && row.status === 200))
  return { ...flow, browserRequests, imageRequests: server.requests, serverClosed: true }
}
