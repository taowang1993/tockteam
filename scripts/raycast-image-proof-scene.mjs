import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readdirSync, lstatSync, writeFileSync, mkdirSync, realpathSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'
import { waitFor } from './launcher-packaged-smoke.mjs'

const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const loopbackColor = Object.freeze([232, 145, 24, 255])
function pngChunk(type, data) {
  const name = Buffer.from(type, 'ascii'), checksumInput = Buffer.concat([name, data])
  const result = Buffer.allocUnsafe(12 + data.length)
  result.writeUInt32BE(data.length, 0); name.copy(result, 4); data.copy(result, 8); result.writeUInt32BE(crc32(checksumInput), 8 + data.length)
  return result
}

export function solidPng(rgba) {
  assert.ok(Array.isArray(rgba) && rgba.length === 4 && rgba.every(value => Number.isInteger(value) && value >= 0 && value <= 255))
  const raw = Buffer.alloc((1 + 32 * 4) * 32)
  for (let y = 0; y < 32; y++) {
    const row = y * (1 + 32 * 4); raw[row] = 0
    for (let x = 0; x < 32; x++) for (let channel = 0; channel < 4; channel++) raw[row + 1 + x * 4 + channel] = rgba[channel]
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(32, 0); header.writeUInt32BE(32, 4); header[8] = 8; header[9] = 6
  const srgb = Buffer.from([0]), gamma = Buffer.alloc(4); gamma.writeUInt32BE(45455, 0)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', header), pngChunk('gAMA', gamma), pngChunk('sRGB', srgb),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })), pngChunk('IEND', Buffer.alloc(0)),
  ])
}

function requireLoopbackImageURL(value) {
  assert.equal(typeof value, 'string', 'A loopback image URL is required')
  const match = /^http:\/\/127\.0\.0\.1:(\d{1,5})\/image\.png$/u.exec(value)
  assert.ok(match, 'Image URL must be exactly http://127.0.0.1:<port>/image.png without credentials, query, or fragment')
  const port = Number(match[1])
  assert.ok(Number.isInteger(port) && port >= 1 && port <= 65535, 'Loopback image URL port must be valid')
  return value
}

export function prepareImageProofFixture(directory, remoteURL) {
  const url = requireLoopbackImageURL(remoteURL), directoryStat = lstatSync(directory)
  assert.ok(directoryStat.isDirectory() && !directoryStat.isSymbolicLink(), 'Image fixture root must be a real directory')
  assert.equal(realpathSync(directory), directory)
  assert.ok(directoryStat.uid === process.getuid() && (directoryStat.mode & 0o077) === 0, 'Image fixture root must be private and owned')
  assert.deepEqual(readdirSync(directory), [], 'Image fixture root must be empty')

  const colors = Object.freeze({
    red: Object.freeze([240, 16, 32, 255]), blue: Object.freeze([24, 48, 232, 255]),
    lightGreen: Object.freeze([24, 216, 48, 255]), darkGreen: Object.freeze([8, 112, 32, 255]),
    white: Object.freeze([255, 255, 255, 255]),
  })
  const images = Object.fromEntries(Object.entries(colors).map(([name, rgba]) => [name, solidPng(rgba)]))
  const redPNG = images.red, blueData = `data:image/png;base64,${images.blue.toString('base64')}`
  const lightGreenData = `data:image/png;base64,${images.lightGreen.toString('base64')}`
  const darkGreenData = `data:image/png;base64,${images.darkGreen.toString('base64')}`
  const whiteData = `data:image/png;base64,${images.white.toString('base64')}`
  const pair = { source: { light: 'owned-red.png', dark: blueData } }

  const manifest = {
    name: 'image-pixel-proof', title: 'Image Fidelity Proof', author: 'Fixture Author',
    commands: [{ name: 'show', title: 'Show Images', mode: 'view' }],
  }
  const command = `Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1500)
const React = require('react')
const { Grid, List, Detail, Form, Image, ActionPanel, Action, useNavigation } = require('@raycast/api')
global.fetch = () => { throw new Error('Command fetch is disabled; Host owns declared image resources') }
const pair = ${JSON.stringify(pair)}
const remoteURL = ${JSON.stringify(url)}
const blue = ${JSON.stringify(blueData)}
const green = { light: ${JSON.stringify(lightGreenData)}, dark: ${JSON.stringify(darkGreenData)} }
const white = ${JSON.stringify(whiteData)}

function BackAction() {
  const { pop } = useNavigation()
  return React.createElement(ActionPanel, null, React.createElement(Action, { title: 'Back to Images', onAction: pop }))
}
function ListScene() {
  const { pop } = useNavigation()
  const [calls, setCalls] = React.useState(0)
  return React.createElement(List, null,
    React.createElement(List.Item, { id: 'list-pair', title: 'Pair Image', subtitle: 'Image Action Calls ' + calls,
      icon: pair, accessories: [{ icon: pair, text: 'Pair Accessory' }], actions: React.createElement(ActionPanel, null,
        React.createElement(Action, { title: 'Pair Action', icon: pair, onAction: () => {} }),
        React.createElement(Action, { title: 'Fallback Action', icon: { source: { light: 'missing-owned.png', dark: blue }, fallback: green }, onAction: () => setCalls(n => n + 1) }),
        React.createElement(Action, { title: 'Dark Fallback Action', icon: { source: { light: 'owned-red.png', dark: 'missing-owned.png' }, fallback: green }, onAction: () => {} }),
        React.createElement(Action, { title: 'Loopback Action', icon: remoteURL, onAction: () => {} }),
        React.createElement(Action, { title: 'Tinted Action', icon: { source: white, tintColor: { light: '#ff0000', dark: '#0000ff', adjustContrast: false } }, onAction: () => {} }),
        React.createElement(Action, { title: 'Circle Action', icon: { source: 'owned-red.png', mask: Image.Mask.Circle }, onAction: () => {} }),
        React.createElement(Action, { title: 'Rounded Action', icon: { source: 'owned-red.png', mask: Image.Mask.RoundedRectangle }, onAction: () => {} }),
        React.createElement(Action, { title: 'Back to Images', onAction: pop })) }))
}
function DetailScene() {
  return React.createElement(Detail, { markdown: '![Owned Red](owned-red.png?raycast-width=32&raycast-height=32)', metadata: React.createElement(Detail.Metadata, null, React.createElement(Detail.Metadata.Label, { title: 'Pair Image', icon: pair })), actions: React.createElement(BackAction) })
}
function PickerScene() {
  return React.createElement(Form, { actions: React.createElement(BackAction) }, React.createElement(Form.Dropdown, { id: 'image-picker', title: 'Image Picker', value: 'pair', onChange: () => {} }, React.createElement(Form.Dropdown.Item, { value: 'pair', title: 'Pair Image', icon: pair })))
}
function Root() {
  const { push } = useNavigation()
  const actions = React.createElement(ActionPanel, null,
    React.createElement(Action, { title: 'Show List Images', onAction: () => push(React.createElement(ListScene)) }),
    React.createElement(Action, { title: 'Show Detail Images', onAction: () => push(React.createElement(DetailScene)) }),
    React.createElement(Action, { title: 'Show Picker Images', onAction: () => push(React.createElement(PickerScene)) }))
  return React.createElement(Grid, { columns: 4, inset: 'md', actions },
    React.createElement(Grid.Item, { id: 'pair', title: 'Pair Image', content: pair }),
    React.createElement(Grid.Item, { id: 'fallback', title: 'Fallback Image', content: { source: { light: 'missing-owned.png', dark: blue }, fallback: green } }),
    React.createElement(Grid.Item, { id: 'asset', title: 'Owned Asset', content: 'owned-red.png' }),
    React.createElement(Grid.Item, { id: 'data', title: 'Inline Data', content: ${JSON.stringify(`data:image/png;base64,${redPNG.toString('base64')}`)} }),
    React.createElement(Grid.Item, { id: 'url', title: 'Loopback URL', content: remoteURL }),
    React.createElement(Grid.Item, { id: 'tint', title: 'Dynamic Tint', content: { source: white, tintColor: { light: '#ff0000', dark: '#0000ff', adjustContrast: false } } }),
    React.createElement(Grid.Item, { id: 'circle', title: 'Circle Mask', content: { source: 'owned-red.png', mask: Image.Mask.Circle } }),
    React.createElement(Grid.Item, { id: 'rounded', title: 'Rounded Mask', content: { source: 'owned-red.png', mask: Image.Mask.RoundedRectangle } }))
}
exports.default = Root
`

  writeFileSync(join(directory, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600, flag: 'wx' })
  writeFileSync(join(directory, 'show.js'), command, { mode: 0o600, flag: 'wx' })
  mkdirSync(join(directory, 'assets'), { mode: 0o700 })
  writeFileSync(join(directory, 'assets/owned-red.png'), redPNG, { mode: 0o600, flag: 'wx' })
  return Object.freeze({
    command: 'show', title: 'Image Fidelity Proof', remoteURL: url, remoteBytes: solidPng(loopbackColor),
    asset: Object.freeze({ name: 'owned-red.png', sha256: hash(redPNG), dimensions: [32, 32], rgba: colors.red }),
    expectedColors: colors,
    items: Object.freeze(['pair', 'fallback', 'asset', 'data', 'url', 'tint', 'circle', 'rounded']),
  })
}

/** A single owned loopback resource, closed by the existing packaged-proof stop path. */
export async function startImageProofServer(remoteURL, bytes) {
  const url = new URL(requireLoopbackImageURL(remoteURL))
  assert.ok(Buffer.isBuffer(bytes) && bytes.length <= 16384 && bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')))
  const requests = [], body = Buffer.from(bytes)
  const server = createServer((request, response) => {
    const status = requests.length >= 64 ? 429 : request.method === 'GET' && request.url === '/image.png' ? 200 : 404
    if (requests.length <= 64) requests.push({ method: request.method, path: request.url, status, recordedAt: new Date().toISOString() })
    response.writeHead(status, { 'content-type': 'image/png', 'content-length': status === 200 ? body.length : 0, 'cache-control': 'no-store' })
    response.end(status === 200 ? body : undefined)
  })
  server.requestTimeout = server.headersTimeout = 5000
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject)
      server.listen(Number(url.port || 80), '127.0.0.1', () => { server.off('error', reject); resolve() })
    })
  } catch (error) { server.close(); throw error }
  let closed = false
  return {
    requests,
    close: async () => {
      if (closed) return
      closed = true
      await new Promise((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve())
        server.closeAllConnections()
      })
    },
  }
}

export function assertPixel(actual, expected, label) {
  assert.equal(actual.length, 4, label)
  for (let channel = 0; channel < 4; channel++) assert.ok(Math.abs(actual[channel] - expected[channel]) <= 2, label + ' channel ' + channel + ': expected ' + expected[channel] + ', got ' + actual[channel])
}

/** Decode the actual whole-page screenshot in Chromium, then read only selected pixels. */
export async function screenshotSamples(page, bytes, points) {
  assert.ok(bytes.length <= 8 * 1024 * 1024 && points.length <= 32)
  return page.evaluate(async ({ png, points }) => {
    const binary = Uint8Array.from(atob(png), value => value.charCodeAt(0))
    const bitmap = await createImageBitmap(new Blob([binary], { type: 'image/png' }))
    try {
      if (bitmap.width !== 3024 || bitmap.height !== 1898) throw Error('Screenshot decoder geometry changed')
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1
      const context = canvas.getContext('2d', { willReadFrequently: true })
      if (!context) throw Error('Screenshot pixel context unavailable')
      return points.map(point => {
        const x = Math.floor(point.x * devicePixelRatio), y = Math.floor(point.y * devicePixelRatio)
        if (x < 0 || y < 0 || x >= bitmap.width || y >= bitmap.height) throw Error('Screenshot point outside owned viewport')
        context.clearRect(0, 0, 1, 1); context.drawImage(bitmap, x, y, 1, 1, 0, 0, 1, 1)
        return { name: point.name, x, y, rgba: Array.from(context.getImageData(0, 0, 1, 1).data) }
      })
    } finally { bitmap.close() }
  }, { png: bytes.toString('base64'), points })
}

export async function runImageProof(page, { phase, shot, theme, activeChildren }) {
  assert.ok(theme === 'light' || theme === 'dark')
  const light = theme === 'light', red = [240, 16, 32, 255], blue = [24, 48, 232, 255]
  const pairColor = light ? red : blue, tintColor = light ? [255, 0, 0, 255] : [0, 0, 255, 255]
  const result = { theme, scenes: [], actualBrowserDecode: true, actualScreenshotPixels: true }
  const gridFrame = id => '[data-item-id="' + id + '"] [data-slot="grid-content"] [data-grid-image-light]'
  const dialog = page.getByRole('dialog', { name: 'Extension Actions', exact: true })
  const actionIcon = title => '[role="dialog"][aria-label="Extension Actions"] [role="option"][aria-label="' + title + '"] [data-slot="action-icon"] [data-grid-image-light]'
  const action = async name => {
    if (!await dialog.isVisible()) await page.getByRole('button', { name: 'Actions', exact: true }).click()
    await dialog.getByRole('option', { name, exact: true }).click()
  }
  const capture = async (scene, specifications) => {
    phase('image-' + theme + '-' + scene)
    for (const specification of specifications) {
      await page.locator(specification.selector).waitFor({ state: 'visible' })
      await page.waitForFunction(selector => {
        const frame = document.querySelector(selector), image = frame?.querySelector('img')
        return image?.complete === true && image.naturalWidth > 0 && image.naturalHeight > 0
      }, specification.selector)
    }
    const elements = await page.evaluate(specifications => specifications.map(specification => {
      const element = document.querySelector(specification.selector), image = element.querySelector('img'), bounds = element.getBoundingClientRect()
      if (bounds.width < 8 || bounds.height < 8) throw Error('Image frame too small to sample')
      const actionIcon = element.closest('[data-slot="action-icon"]')
      if (actionIcon && (actionIcon.getAttribute('aria-hidden') !== 'true' || !image.currentSrc.startsWith('data:image/png;base64,'))) {
        throw Error('Action icons must remain decorative and receive inert PNG data')
      }
      let backdrop
      if (specification.mask) {
        backdrop = { x: bounds.x - 4, y: bounds.y + bounds.height * 0.02 }
        const backdropOwner = actionIcon?.parentElement ?? element.parentElement
        if (document.elementFromPoint(backdrop.x, backdrop.y) !== backdropOwner) throw Error('Mask backdrop sample must belong to the adjacent empty padding')
      }
      return { name: specification.name, selector: specification.selector, bounds: { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height }, backdrop, natural: [image.naturalWidth, image.naturalHeight], sourceShaInput: image.currentSrc }
    }), specifications)
    for (const element of elements) {
      assert.deepEqual(element.natural, [32, 32], element.name + ' real decoder dimensions')
      element.currentSrcSha256 = hash(element.sourceShaInput); delete element.sourceShaInput
    }
    const points = elements.map(element => ({ name: element.name, x: element.bounds.x + element.bounds.width / 2, y: element.bounds.y + element.bounds.height / 2 }))
    const masks = specifications.filter(specification => specification.mask)
    for (const { name, mask } of masks) {
      const { bounds, backdrop } = elements.find(element => element.name === name)
      points.push({ name: name + '-clipped', x: bounds.x + bounds.width * 0.02, y: bounds.y + bounds.height * 0.02 })
      points.push({ name: name + '-backdrop', ...backdrop })
      if (mask === 'rounded') points.push({ name: name + '-interior', x: bounds.x + bounds.width * 0.1, y: bounds.y + bounds.height * 0.1 })
    }
    const bytes = await shot('packaged-images-' + theme + '-' + scene + '.png', theme)
    const pixels = await screenshotSamples(page, bytes, points)
    for (const specification of specifications) assertPixel(pixels.find(pixel => pixel.name === specification.name).rgba, specification.expected, theme + ' ' + specification.name)
    for (const { name, mask, expected } of masks) {
      const backdrop = pixels.find(pixel => pixel.name === name + '-backdrop').rgba
      assert.ok(backdrop.some((value, index) => index < 3 && Math.abs(value - expected[index]) > 20), 'The adjacent mask backdrop differs from the mask source')
      assertPixel(pixels.find(pixel => pixel.name === name + '-clipped').rgba, backdrop, name + ' clipped corner reveals the adjacent backdrop')
      if (mask === 'rounded') assertPixel(pixels.find(pixel => pixel.name === name + '-interior').rgba, expected, name + ' preserves its interior corner')
    }
    result.scenes.push({ scene, elements, pixels, screenshotSha256: hash(bytes) })
  }

  assert.deepEqual(activeChildren(), [])
  await page.waitForFunction(theme => document.documentElement.style.colorScheme === theme, theme)
  await page.locator('#launcher-search').fill('Show Images')
  await page.getByRole('option').filter({ hasText: 'Show Images' }).first().waitFor()
  await page.locator('#launcher-search').press('Enter')
  await page.locator(gridFrame('pair')).waitFor({ state: 'visible' })
  const [child] = await waitFor(activeChildren, children => children.length === 1, 15000)
  await capture('grid', [
    { name: 'pair', selector: gridFrame('pair'), expected: pairColor },
    { name: 'fallback', selector: gridFrame('fallback'), expected: light ? [24, 216, 48, 255] : blue },
    ...['asset', 'data'].map(name => ({ name, selector: gridFrame(name), expected: red })),
    { name: 'url', selector: gridFrame('url'), expected: loopbackColor },
    { name: 'tint', selector: gridFrame('tint'), expected: tintColor },
    ...['circle', 'rounded'].map(name => ({ name, selector: gridFrame(name), expected: red, mask: name })),
  ])

  await action('Show List Images')
  await page.locator('[data-item-id="list-pair"]').waitFor()
  await page.getByRole('button', { name: 'Actions', exact: true }).click()
  await capture('list-actions', [
    { name: 'list-icon', selector: '[data-item-id="list-pair"] [data-slot="item-icon"] [data-grid-image-light]', expected: pairColor },
    { name: 'list-accessory', selector: '[data-item-id="list-pair"] [data-slot="item-accessories"] [data-grid-image-light]', expected: pairColor },
    { name: 'action-icon', selector: actionIcon('Pair Action'), expected: pairColor },
    { name: 'action-fallback-light', selector: actionIcon('Fallback Action'), expected: light ? [24, 216, 48, 255] : blue },
    { name: 'action-fallback-dark', selector: actionIcon('Dark Fallback Action'), expected: light ? red : [8, 112, 32, 255] },
    { name: 'action-url', selector: actionIcon('Loopback Action'), expected: loopbackColor },
    { name: 'action-tint', selector: actionIcon('Tinted Action'), expected: tintColor },
    { name: 'action-circle', selector: actionIcon('Circle Action'), expected: red, mask: 'circle' },
    { name: 'action-rounded', selector: actionIcon('Rounded Action'), expected: red, mask: 'rounded' },
  ])
  await action('Fallback Action')
  await page.locator('[data-item-id="list-pair"]').getByText('Image Action Calls 1', { exact: true }).waitFor()
  await action('Back to Images')
  await page.locator(gridFrame('pair')).waitFor()

  await action('Show Detail Images')
  await page.getByLabel('Extension Detail', { exact: true }).waitFor()
  await capture('detail', [
    { name: 'markdown-image', selector: '[data-slot="detail-markdown-image"]', expected: [240, 16, 32, 255] },
    { name: 'metadata-icon', selector: '[data-slot="detail-metadata-icon"] [data-grid-image-light]', expected: pairColor },
  ])
  await action('Back to Images')
  await page.locator(gridFrame('pair')).waitFor()

  await action('Show Picker Images')
  const picker = page.getByRole('combobox', { name: 'Search Image Picker', exact: true })
  await picker.click()
  await capture('picker', [
    { name: 'dropdown-icon', selector: '[role="listbox"] [role="option"] [data-slot="dropdown-icon"] [data-grid-image-light]', expected: pairColor },
  ])
  await picker.press('Escape')
  await action('Back to Images')
  await page.locator(gridFrame('pair')).waitFor()
  assert.deepEqual(activeChildren(), [child])
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await page.locator('#launcher-search').waitFor()
  await waitFor(activeChildren, children => children.length === 0, 15000)
  return { ...result, children: [child], childRetired: true, actionCalls: 1 }
}
