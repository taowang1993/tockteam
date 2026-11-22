import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readdirSync, lstatSync, writeFileSync, mkdirSync, realpathSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { menuGIF, menuJPEG, menuWebP } from '../tests/fixtures/user-raycast-menu-rasters.ts'
import { canonicalUserRaycastSVG } from '../src/user-raycast-svg.ts'

const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const loopbackColor = Object.freeze([232, 145, 24, 255])
const rasterTint = Object.freeze({ light: '#2468ac', dark: '#c0ffee', adjustContrast: false })
const actionSVG = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect width="32" height="32" fill="#a11aff"/></svg>').toString('base64')}`
const canonicalActionSVG = canonicalUserRaycastSVG(actionSVG)
const decodeRaster = source => Buffer.from(source.slice(source.indexOf(',') + 1), 'base64')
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

function requireLoopbackImageURL(value, widerRasters) {
  assert.equal(typeof value, 'string', 'A loopback image URL is required')
  const match = /^http:\/\/127\.0\.0\.1:(\d{1,5})\/image\.(png|webp)$/u.exec(value)
  const extension = widerRasters ? 'webp' : 'png'
  assert.ok(match?.[2] === extension, 'Image URL must be exactly http://127.0.0.1:<port>/image.' + extension + ' without credentials, query, or fragment')
  const port = Number(match[1])
  assert.ok(Number.isInteger(port) && port >= 1 && port <= 65535, 'Loopback image URL port must be valid')
  return value
}

export function prepareImageProofFixture(directory, remoteURL, { widerRasters = false } = {}) {
  const url = requireLoopbackImageURL(remoteURL, widerRasters), directoryStat = lstatSync(directory)
  assert.ok(directoryStat.isDirectory() && !directoryStat.isSymbolicLink(), 'Image fixture root must be a real directory')
  assert.equal(realpathSync(directory), directory)
  assert.ok(directoryStat.uid === process.getuid() && (directoryStat.mode & 0o077) === 0, 'Image fixture root must be private and owned')
  assert.deepEqual(readdirSync(directory), [], 'Image fixture root must be empty')
  if (widerRasters) return prepareRasterFixture(directory, url)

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

function prepareRasterFixture(directory, remoteURL) {
  const asset = 'owned-raster.jpg'
  const bytes = decodeRaster(menuJPEG)
  const manifest = {
    name: 'raster-image-proof', title: 'Raster Image Proof', author: 'Fixture Author',
    commands: [{ name: 'show', title: 'Show Images', mode: 'view' }],
  }
  const command = `Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1500)
const React = require('react')
const { Grid, List, Detail, Form, Image, ActionPanel, Action, useNavigation } = require('@raycast/api')
global.fetch = () => { throw Error('Host owns declared image resources') }
const h = React.createElement
const sources = ${JSON.stringify({ JPEG: asset, GIF: menuGIF, WebP: remoteURL })}
const tintColor = ${JSON.stringify(rasterTint)}
const svgIcon = ${JSON.stringify(actionSVG)}
const names = Object.keys(sources)
const icon = (name, source = sources[name]) => ({ source, mask: Image.Mask.Circle, tintColor })

function BackAction() {
  const { pop } = useNavigation()
  return h(ActionPanel, null, h(Action, { title: 'Back to Images', onAction: pop }))
}
function ListScene() {
  const { pop } = useNavigation()
  const [calls, setCalls] = React.useState(0)
  return h(List, null, h(List.Item, {
    id: 'raster-list', title: 'Raster Actions', subtitle: 'Raster Action Calls ' + calls,
    actions: h(ActionPanel, null,
      ...names.map(name => h(Action, {
        key: name, title: name + ' Action', icon: icon(name), onAction: () => setCalls(value => value + 1),
      })),
      h(Action, { title: 'SVG Action', icon: svgIcon, onAction: () => {} }),
      h(Action.CopyToClipboard, { title: 'Copy Image', content: 'Clipboard Icon Sample', icon: icon('JPEG') }),
      h(Action.Paste, { title: 'Paste Image', content: 'Clipboard Icon Sample', icon: icon('GIF') }),
      h(Action, { title: 'Back to Images', onAction: pop })),
  }))
}
function DetailScene() {
  return h(Detail, {
    markdown: 'Owned raster metadata',
    metadata: h(Detail.Metadata, null, ...names.map(name => h(Detail.Metadata.Label, { key: name, title: name, icon: icon(name) }))),
    actions: h(BackAction),
  })
}
function PickerScene() {
  return h(Form, { actions: h(BackAction) }, h(Form.Dropdown, {
    id: 'image-picker', title: 'Image Picker', value: 'JPEG', onChange: () => {},
  }, ...names.map(name => h(Form.Dropdown.Item, {
    key: name, value: name, title: name,
    icon: name === 'WebP' ? { ...icon(name, 'missing-owned.webp'), fallback: sources.WebP } : icon(name),
  }))))
}
exports.default = function Root() {
  const { push } = useNavigation()
  const actions = h(ActionPanel, null,
    h(Action, { title: 'Show List Images', onAction: () => push(h(ListScene)) }),
    h(Action, { title: 'Show Detail Images', onAction: () => push(h(DetailScene)) }),
    h(Action, { title: 'Show Picker Images', onAction: () => push(h(PickerScene)) }))
  return h(Grid, { columns: 4, inset: 'md', actions }, ...names.map(name => h(Grid.Item, {
    key: name, id: 'raster-' + name.toLowerCase(), title: name, content: icon(name),
  })))
}
`
  writeFileSync(join(directory, 'package.json'), JSON.stringify(manifest, null, 2) + '\n', { mode: 0o600, flag: 'wx' })
  writeFileSync(join(directory, 'show.js'), command, { mode: 0o600, flag: 'wx' })
  mkdirSync(join(directory, 'assets'), { mode: 0o700 })
  writeFileSync(join(directory, 'assets', asset), bytes, { mode: 0o600, flag: 'wx' })
  return Object.freeze({
    command: 'show', title: manifest.title, remoteURL, remoteBytes: decodeRaster(menuWebP),
    asset: Object.freeze({ name: asset, sha256: hash(bytes), dimensions: [2, 2] }),
  })
}

/** Exact wider ActionPanel icon sources and browser-decoded expectations; the default PNG scene does not call this. */
export function widerActionIconSpecifications(remoteURL, theme) {
  assert.ok(theme === 'light' || theme === 'dark')
  const fetchURL = requireLoopbackImageURL(remoteURL, true)
  const expected = theme === 'light' ? [36, 104, 172, 255] : [192, 255, 238, 255]
  const raster = (name, title, source, expectedMime, extra = {}) => Object.freeze({
    name, title, source, expectedMime, natural: Object.freeze([2, 2]),
    expected: Object.freeze([...expected]), mask: 'circle', actionPanel: true, ...extra,
  })
  return Object.freeze([
    raster('JPEG', 'JPEG Action', menuJPEG, 'image/jpeg', { rasterSurface: true }),
    raster('GIF', 'GIF Action', menuGIF, 'image/gif', { rasterSurface: true }),
    raster('WebP', 'WebP Action', menuWebP, 'image/webp', { rasterSurface: true, fetchURL }),
    Object.freeze({ name: 'svg-action', title: 'SVG Action', source: canonicalActionSVG, expectedMime: 'image/svg+xml', natural: Object.freeze([32, 32]), expected: Object.freeze([161, 26, 255, 255]), actionPanel: true }),
    raster('copy-image', 'Copy Image', menuJPEG, 'image/jpeg'),
    raster('paste-image', 'Paste Image', menuGIF, 'image/gif'),
  ])
}

/** A single owned loopback resource, closed by the existing packaged-proof stop path. */
export async function startImageProofServer(remoteURL, bytes, { widerRasters = false } = {}) {
  const url = new URL(requireLoopbackImageURL(remoteURL, widerRasters))
  assert.ok(Buffer.isBuffer(bytes) && bytes.length <= 16384)
  if (widerRasters) assert.ok(bytes.equals(decodeRaster(menuWebP)), 'Unexpected WebP fixture bytes')
  else assert.ok(bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')))
  const mime = widerRasters ? 'image/webp' : 'image/png'
  const requests = [], body = Buffer.from(bytes)
  const server = createServer((request, response) => {
    const status = requests.length >= 64 ? 429 : request.method === 'GET' && request.url === url.pathname ? 200 : 404
    if (requests.length <= 64) requests.push({ method: request.method, path: request.url, status, recordedAt: new Date().toISOString() })
    response.writeHead(status, { 'content-type': mime, 'content-length': status === 200 ? body.length : 0, 'cache-control': 'no-store' })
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

/** Serializable installed-page geometry and hit-test readback; kept pure for inert DOM coverage. */
export function readImageProofFrames(specifications, doc = document) {
  return specifications.map(specification => {
    const element = doc.querySelectorAll(specification.selector)[specification.index ?? 0]
    const image = element.querySelector('img'), bounds = element.getBoundingClientRect()
    if (bounds.width < 8 || bounds.height < 8) throw Error('Image frame too small to sample')
    if (specification.mustBeVisible) {
      const owner = element.closest('[role="dialog"]')
      const ownerBounds = owner?.getBoundingClientRect()
      const results = owner?.querySelector('[role="listbox"]')
      const resultsBounds = results?.getBoundingClientRect()
      const view = doc.defaultView
      if (!ownerBounds || bounds.x < ownerBounds.x || bounds.y < ownerBounds.y
        || bounds.right > ownerBounds.right || bounds.bottom > ownerBounds.bottom
        || !resultsBounds || bounds.x < resultsBounds.x || bounds.y < resultsBounds.y
        || bounds.right > resultsBounds.right || bounds.bottom > resultsBounds.bottom
        || bounds.x < 0 || bounds.y < 0 || bounds.right > (view?.innerWidth ?? 0) || bounds.bottom > (view?.innerHeight ?? 0)) {
        throw Error('Requested action icon is outside the visible Action Panel viewport')
      }
      const topHit = doc.elementsFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)[0]
      const visibleAtCenter = topHit !== undefined && (topHit === element || element.contains(topHit))
      if (!visibleAtCenter) throw Error('Requested action icon is occluded in the screenshot viewport')
    }
    const actionIcon = element.closest('[data-slot="action-icon"]')
    if (actionIcon && (actionIcon.getAttribute('aria-hidden') !== 'true' || (specification.source === undefined && !image.currentSrc.startsWith('data:image/png;base64,')))) {
      throw Error('Action icons must remain decorative and receive inert image data')
    }
    let backdrop
    if (specification.mask && specification.source === undefined) {
      backdrop = { x: bounds.x - 4, y: bounds.y + bounds.height * 0.02 }
      const backdropOwner = actionIcon?.parentElement ?? element.parentElement
      if (doc.elementFromPoint(backdrop.x, backdrop.y) !== backdropOwner) throw Error('Mask backdrop sample must belong to the adjacent empty padding')
    } else if (specification.mask && !doc.defaultView?.getComputedStyle(element).clipPath.startsWith('circle(')) throw Error('Raster image lost its Circle mask')
    const observedMime = /^data:(image\/[a-z0-9.+-]+);base64,/iu.exec(image.currentSrc)?.[1]
    return { name: specification.name, selector: specification.selector, bounds: { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height }, backdrop, natural: [image.naturalWidth, image.naturalHeight], sourceShaInput: image.currentSrc, ...(observedMime ? { mime: observedMime } : {}) }
  })
}

export async function runImageProof(page, { phase, shot, theme, activeChildren, widerRasters = false, remoteURL }) {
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
      const { selector, index, source } = specification
      const locator = page.locator(selector)
      await (index === undefined ? locator : locator.nth(index)).waitFor({ state: 'visible' })
      await page.waitForFunction(({ selector, index, source }) => {
        const frame = document.querySelectorAll(selector)[index ?? 0], image = frame?.querySelector('img')
        return image?.complete === true && image.naturalWidth > 0 && image.naturalHeight > 0
          && (source === undefined || image.currentSrc === source)
      }, { selector, index, source })
    }
    const elements = await page.evaluate(readImageProofFrames, specifications)
    for (const [index, element] of elements.entries()) {
      const source = specifications[index].source
      assert.deepEqual(element.natural, specifications[index].natural ?? (source === undefined ? [32, 32] : [2, 2]), element.name + ' real decoder dimensions')
      if (specifications[index].expectedMime !== undefined) assert.equal(element.mime, specifications[index].expectedMime, element.name + ' MIME from the actual renderer source')
      if (source !== undefined) assert.equal(element.sourceShaInput, source, element.name + ' exact source bytes')
      element.currentSrcSha256 = hash(element.sourceShaInput); delete element.sourceShaInput
    }
    const points = elements.map(element => ({ name: element.name, x: element.bounds.x + element.bounds.width / 2, y: element.bounds.y + element.bounds.height / 2 }))
    const masks = specifications.filter(specification => specification.mask)
    for (const { name, mask, source } of masks) {
      const { bounds, backdrop } = elements.find(element => element.name === name)
      points.push({ name: name + '-clipped', x: bounds.x + bounds.width * 0.02, y: bounds.y + bounds.height * 0.02 })
      if (source === undefined) points.push({ name: name + '-backdrop', ...backdrop })
      if (mask === 'rounded') points.push({ name: name + '-interior', x: bounds.x + bounds.width * 0.1, y: bounds.y + bounds.height * 0.1 })
    }
    const bytes = await shot('packaged-images-' + theme + '-' + scene + '.png', theme)
    const pixels = await screenshotSamples(page, bytes, points)
    for (const specification of specifications) assertPixel(pixels.find(pixel => pixel.name === specification.name).rgba, specification.expected, theme + ' ' + specification.name)
    for (const { name, mask, expected, source } of masks) {
      const corner = pixels.find(pixel => pixel.name === name + '-clipped').rgba
      if (source !== undefined) {
        assert.ok(corner.slice(0, 3).some((value, index) => Math.abs(value - expected[index]) > 20), name + ' clipped corner differs from its tint')
        continue
      }
      const backdrop = pixels.find(pixel => pixel.name === name + '-backdrop').rgba
      assert.ok(backdrop.some((value, index) => index < 3 && Math.abs(value - expected[index]) > 20), 'The adjacent mask backdrop differs from the mask source')
      assertPixel(corner, backdrop, name + ' clipped corner reveals the adjacent backdrop')
      if (mask === 'rounded') assertPixel(pixels.find(pixel => pixel.name === name + '-interior').rgba, expected, name + ' preserves its interior corner')
    }
    result.scenes.push({ scene, elements, pixels, screenshotSha256: hash(bytes) })
  }

  assert.deepEqual(activeChildren(), [])
  await page.waitForFunction(theme => document.documentElement.style.colorScheme === theme, theme)
  await page.locator('#launcher-search').fill('Show Images')
  await page.getByRole('option').filter({ hasText: 'Show Images' }).first().waitFor()
  await page.locator('#launcher-search').press('Enter')
  const firstGrid = gridFrame(widerRasters ? 'raster-jpeg' : 'pair')
  await page.locator(firstGrid).waitFor({ state: 'visible' })
  const [child] = await waitFor(activeChildren, children => children.length === 1, 15000)
  if (widerRasters) {
    await runRasterScenes(page, { action, actionIcon, capture, gridFrame, firstGrid, light, remoteURL })
    result.widerRasters = true
  } else {
    await runPngScenes(page, { action, actionIcon, capture, gridFrame, light, red, blue, pairColor, tintColor })
  }
  assert.deepEqual(activeChildren(), [child])
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await page.locator('#launcher-search').waitFor()
  await waitFor(activeChildren, children => children.length === 0, 15000)
  return { ...result, children: [child], childRetired: true, actionCalls: 1 }
}

async function runPngScenes(page, { action, actionIcon, capture, gridFrame, light, red, blue, pairColor, tintColor }) {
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
  const form = page.getByRole('form', { name: 'Extension Form', exact: true })
  const picker = form.getByRole('combobox', { name: 'Image Picker', exact: true })
  await picker.click()
  await capture('picker', [
    { name: 'dropdown-icon', selector: '[role="listbox"] [role="option"] [data-slot="dropdown-icon"] [data-grid-image-light]', expected: pairColor },
  ])
  await picker.press('Escape')
  await form.getByRole('button', { name: 'Back to Images', exact: true }).click()
  await page.locator(gridFrame('pair')).waitFor()
}

async function runRasterScenes(page, { action, actionIcon, capture, gridFrame, firstGrid, light, remoteURL }) {
  const specifications = widerActionIconSpecifications(remoteURL, light ? 'light' : 'dark')
  const rasterSurfaces = specifications.filter(specification => specification.rasterSurface)
  const captureRasterSurface = (specification, selector, index) => ({ ...specification, selector, index })
  const back = async () => {
    await action('Back to Images')
    await page.locator(firstGrid).waitFor()
  }
  await capture('grid', rasterSurfaces.map(specification => captureRasterSurface(specification,
    gridFrame('raster-' + specification.name.toLowerCase()))))

  await action('Show List Images')
  const list = page.locator('[data-item-id="raster-list"]')
  await list.waitFor()
  await page.getByRole('button', { name: 'Actions', exact: true }).click()
  await capture('list-actions', specifications.filter(specification => specification.actionPanel).map(specification => ({
    ...specification, selector: actionIcon(specification.title), mustBeVisible: true,
  })))
  await action('WebP Action')
  await list.getByText('Raster Action Calls 1', { exact: true }).waitFor()
  await back()

  await action('Show Detail Images')
  await page.getByLabel('Extension Detail', { exact: true }).waitFor()
  await capture('detail', rasterSurfaces.map((specification, index) => captureRasterSurface(specification,
    '[data-slot="detail-metadata-icon"] [data-grid-image-light]', index)))
  await back()

  await action('Show Picker Images')
  const form = page.getByRole('form', { name: 'Extension Form', exact: true })
  const picker = form.getByRole('combobox', { name: 'Image Picker', exact: true })
  await picker.click()
  await capture('picker', rasterSurfaces.map((specification, index) => captureRasterSurface(specification,
    '[role="listbox"] [role="option"] [data-slot="dropdown-icon"] [data-grid-image-light]', index)))
  await picker.press('Escape')
  await form.getByRole('button', { name: 'Back to Images', exact: true }).click()
  await page.locator(firstGrid).waitFor()
}
