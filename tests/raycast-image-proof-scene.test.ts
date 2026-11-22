import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { Script } from 'node:vm'
import test from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { resolveUserRaycastImageAsset } from '../src/user-raycast-image-assets.ts'
import { menuGIF, menuJPEG, menuWebP } from './fixtures/user-raycast-menu-rasters.ts'
// @ts-expect-error First-party packaged image verification scene.
const { prepareImageProofFixture, startImageProofServer, widerActionIconSpecifications } = await import('../scripts/raycast-image-proof-scene.mjs')
// Existing first-party loopback port helper; no application launch.
const { freePort } = await import('../scripts/launcher-packaged-smoke.mjs')

test('packaged image fixture admits its command and resolves its approved asset', t => {
  const root = mkdtempSync(join(resolve(import.meta.dirname, '../.cache'), 'raycast-image-fixture.noindex-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = join(root, 'source'); mkdirSync(source, { mode: 0o700 })
  const fixture = prepareImageProofFixture(source, 'http://127.0.0.1:48888/image.png')
  const command = readFileSync(join(source, 'show.js'), 'utf8')
  assert.doesNotMatch(command, /SVG Action|Copy Image|Paste Image/u, 'default scene keeps its original action list')
  const install = new UserRaycastInstall(join(root, 'installed'))
  const candidate = install.prepare(source, 'show')
  assert.equal(candidate.extensionId, 'image-pixel-proof')
  assert.equal(candidate.command, 'show')
  new Script(readFileSync(join(source, 'show.js'), 'utf8'))
  const data = resolveUserRaycastImageAsset('owned-red.png', join(source, 'assets'))
  assert.match(data, /^data:image\/png;base64,/u)
  const bytes = Buffer.from(data.slice(data.indexOf(',') + 1), 'base64')
  assert.equal(createHash('sha256').update(bytes).digest('hex'), fixture.asset.sha256)
  assert.equal(bytes.readUInt32BE(16), 32); assert.equal(bytes.readUInt32BE(20), 32)
})

test('packaged image fixture rejects outside URLs before creating any files', t => {
  const root = mkdtempSync(join(resolve(import.meta.dirname, '../.cache'), 'raycast-image-url.noindex-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const url of ['https://example.com/image.png', 'http://localhost:48888/image.png', 'http://user:pass@127.0.0.1:48888/image.png', 'http://127.0.0.1:0/image.png', 'http://127.0.0.1:65536/image.png', 'http://127.0.0.1:48888/image.png?query', 'http://127.0.0.1:48888/image.png#fragment']) {
    assert.throws(() => prepareImageProofFixture(root, url))
    assert.deepEqual(readdirSync(root), [])
  }
})

test('the packaged Action Panel fixture supplies distinct image sources and its own callback', t => {
  const root = mkdtempSync(join(resolve(import.meta.dirname, '../.cache'), 'raycast-action-images.noindex-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const url = 'http://127.0.0.1:48888/image.png'
  prepareImageProofFixture(root, url)
  type Icon = string | { source: string | { light: string, dark: string }, fallback?: { light: string, dark: string }, mask?: string, tintColor?: { light: string, dark: string, adjustContrast: boolean } }
  type Element = { type: () => Element, props: { title?: string, subtitle?: string, actions: Element, icon?: Icon, onAction(): void }, children: Element[] }
  const exports = {} as { default(): Element }
  let screen: Element | undefined
  let calls = 0
  const React = {
    createElement: (type: Element['type'], props: Element['props'], ...children: Element[]) => ({ type, props, children }),
    useState: () => [calls, (update: (current: number) => number) => { calls = update(calls) }],
  }
  const api = { Action: 'action', ActionPanel: 'panel', List: { Item: 'row' }, Grid: { Item: 'tile' }, Detail: {}, Form: {},
    Image: { Mask: { Circle: 'circle', RoundedRectangle: 'roundedRectangle' } }, useNavigation: () => ({ push: (next: Element) => { screen = next }, pop() {} }) }
  new Script(readFileSync(join(root, 'show.js'), 'utf8')).runInNewContext({
    exports, global: {}, Atomics: { wait() {} }, require: (name: string) => name === 'react' ? React : api,
  }, { timeout: 1000 })
  const open = exports.default().props.actions.children.find(action => action.props.title === 'Show List Images')
  assert.ok(open)
  open.props.onAction()
  assert.ok(screen)
  const row = () => screen!.type().children[0]!
  const actions = new Map(row().props.actions.children.map(action => [action.props.title, action.props]))
  assert.deepEqual([...actions.keys()], ['Pair Action', 'Fallback Action', 'Dark Fallback Action', 'Loopback Action',
    'Tinted Action', 'Circle Action', 'Rounded Action', 'Back to Images'])
  assert.equal(actions.get('Loopback Action')?.icon, url)
  for (const [title, appearance] of [['Fallback Action', 'light'], ['Dark Fallback Action', 'dark']] as const) {
    const icon = actions.get(title)?.icon
    assert.ok(icon && typeof icon !== 'string' && typeof icon.source !== 'string')
    assert.equal(icon.source[appearance], 'missing-owned.png')
    assert.match(icon.fallback?.[appearance] ?? '', /^data:image\/png;base64,/u)
  }
  const tinted = actions.get('Tinted Action')?.icon
  assert.ok(tinted && typeof tinted !== 'string' && tinted.tintColor)
  assert.deepEqual([tinted.tintColor.light, tinted.tintColor.dark, tinted.tintColor.adjustContrast], ['#ff0000', '#0000ff', false])
  for (const [title, mask] of [['Circle Action', 'circle'], ['Rounded Action', 'roundedRectangle']]) {
    const icon = actions.get(title)?.icon
    assert.ok(icon && typeof icon !== 'string')
    assert.equal(icon.mask, mask)
  }
  actions.get('Fallback Action')?.onAction()
  assert.equal(row().props.subtitle, 'Image Action Calls 1')
})

test('packaged image server serves only the declared PNG and closes its own connections', async t => {
  const root = mkdtempSync(join(resolve(import.meta.dirname, '../.cache'), 'raycast-image-server.noindex-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const url = `http://127.0.0.1:${await freePort()}/image.png`
  const fixture = prepareImageProofFixture(root, url)
  const bytes = fixture.remoteBytes as Buffer
  assert.notEqual(createHash('sha256').update(bytes).digest('hex'), fixture.asset.sha256)
  const server = await startImageProofServer(url, bytes)
  t.after(() => server.close())
  const response = await fetch(url)
  assert.equal(response.status, 200)
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes)
  const rejected = await fetch(url.replace('/image.png', '/other.png'))
  assert.equal(rejected.status, 404); await rejected.arrayBuffer()
  assert.deepEqual(server.requests.map((request: { status: number }) => request.status), [200, 404])
  await server.close(); await server.close()
})

test('the wider raster proof uses an owned JPEG, inline GIF, and a fixed WebP endpoint', async t => {
  const root = mkdtempSync(join(resolve(import.meta.dirname, '../.cache'), 'raycast-raster-fixture.noindex-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = join(root, 'source'); mkdirSync(source, { mode: 0o700 })
  const url = `http://127.0.0.1:${await freePort()}/image.webp`
  assert.throws(() => prepareImageProofFixture(source, url))
  assert.deepEqual(readdirSync(source), [])
  const fixture = prepareImageProofFixture(source, url, { widerRasters: true })
  const command = readFileSync(join(source, 'show.js'), 'utf8')
  new Script(command)
  assert.match(command, /title: 'SVG Action'/u)
  assert.match(command, /Action\.CopyToClipboard, \{ title: 'Copy Image', content: 'Clipboard Icon Sample'/u)
  assert.match(command, /Action\.Paste, \{ title: 'Paste Image', content: 'Clipboard Icon Sample'/u)
  type IconExpectation = { title: string; expectedMime: string; natural: readonly number[]; expected: readonly number[]; source: string; fetchURL?: string }
  const light: readonly IconExpectation[] = widerActionIconSpecifications(url, 'light')
  const dark: readonly IconExpectation[] = widerActionIconSpecifications(url, 'dark')
  assert.deepEqual(light.map(spec => [spec.title, spec.expectedMime, spec.natural]), [
    ['JPEG Action', 'image/jpeg', [2, 2]], ['GIF Action', 'image/gif', [2, 2]],
    ['WebP Action', 'image/webp', [2, 2]], ['SVG Action', 'image/svg+xml', [32, 32]],
    ['Copy Image', 'image/jpeg', [2, 2]], ['Paste Image', 'image/gif', [2, 2]],
  ])
  assert.deepEqual(light.filter(spec => spec.expectedMime !== 'image/svg+xml').map(spec => spec.expected), Array(5).fill([36, 104, 172, 255]))
  assert.deepEqual(dark.filter(spec => spec.expectedMime !== 'image/svg+xml').map(spec => spec.expected), Array(5).fill([192, 255, 238, 255]))
  const svg = light.find(spec => spec.title === 'SVG Action')
  assert.ok(svg)
  assert.match(resolveUserRaycastImageAsset(svg.source, join(source, 'assets')), /^data:image\/svg\+xml;base64,/u)
  assert.deepEqual(svg.expected, [161, 26, 255, 255])
  assert.equal(light.find(spec => spec.title === 'WebP Action')?.source, menuWebP)
  assert.equal(light.find(spec => spec.title === 'WebP Action')?.fetchURL, url)
  assert.equal(resolveUserRaycastImageAsset(fixture.asset.name, join(source, 'assets')), menuJPEG)
  assert.ok(command.includes(menuGIF) && command.includes(url))
  const install = new UserRaycastInstall(join(root, 'installed'))
  assert.equal(install.prepare(source, 'show').command, 'show')
  const server = await startImageProofServer(url, fixture.remoteBytes, { widerRasters: true })
  t.after(() => server.close())
  const response = await fetch(url)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('content-type'), 'image/webp')
  assert.equal(`data:image/webp;base64,${Buffer.from(await response.arrayBuffer()).toString('base64')}`, menuWebP)
  const rejected = await fetch(url.replace('/image.webp', '/image.png'))
  assert.equal(rejected.status, 404); await rejected.arrayBuffer()
  assert.deepEqual(server.requests.map((request: { status: number }) => request.status), [200, 404])
  await server.close()
})
