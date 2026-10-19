import assert from 'node:assert/strict'
import { createServer, type Server } from 'node:http'
import { setTimeout as delay } from 'node:timers/promises'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import { fileIconPNG } from './fixtures/user-raycast-file-icon.ts'
import { menuGIF, menuJPEG, menuWebP } from './fixtures/user-raycast-menu-rasters.ts'

type ProjectedNode = { type: string; props: Record<string, unknown>; children: ProjectedNode[] }
const nodes = (root: unknown): ProjectedNode[] => {
  const found: ProjectedNode[] = []
  const visit = (value: unknown): void => {
    if (!value || typeof value !== 'object') return
    const node = value as ProjectedNode
    if (typeof node.type === 'string' && node.props && Array.isArray(node.children)) {
      found.push(node)
      for (const child of node.children) visit(child)
    }
  }
  visit(root)
  return found
}
const waitUntil = async (predicate: () => boolean, label: string): Promise<void> => {
  const deadline = Date.now() + 5000
  while (!predicate()) {
    if (Date.now() >= deadline) throw new Error(`Timed out waiting for ${label}`)
    await delay(10)
  }
}
const listen = (server: Server): Promise<void> => new Promise((resolve, reject) => {
  server.once('error', reject)
  server.listen(0, '127.0.0.1', () => { server.removeListener('error', reject); resolve() })
})
const close = (server: Server): Promise<void> => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
const url = (server: Server, path: string): string => {
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  return `http://127.0.0.1:${address.port}${path}`
}
const imageNodeTypes = new Set(['raycast-menu-bar', 'raycast-menu-item', 'raycast-menu-submenu'])
const rasterBytes = (dataURI: string): Buffer => {
  const match = /^data:image\/[a-z0-9.+-]+;base64,([A-Za-z0-9+/]+={0,2})$/u.exec(dataURI)
  assert.ok(match)
  return Buffer.from(match[1]!, 'base64')
}

test('JPEG, GIF, and WebP menu artwork retain MIME and orientation through the owned runtime', { timeout: 20000 }, async t => {
  const resources = new Map([
    ['/source.jpg', { mime: 'image/jpeg', bytes: rasterBytes(menuJPEG) }],
    ['/source.gif', { mime: 'image/gif', bytes: rasterBytes(menuGIF) }],
    ['/fallback.webp', { mime: 'image/webp', bytes: rasterBytes(menuWebP) }],
  ])
  const requests: string[] = []
  const server = createServer((request, response) => {
    const path = request.url ?? ''
    requests.push(path)
    const resource = resources.get(path)
    if (!resource) { response.writeHead(404).end(); return }
    response.writeHead(200, { 'content-type': resource.mime }).end(resource.bytes)
  })
  await listen(server)
  t.after(() => close(server))

  const source = {
    light: url(server, '/source.jpg'),
    dark: url(server, '/source.gif'),
  }
  const fallback = {
    light: url(server, '/fallback.webp'),
    dark: fileIconPNG,
  }
  const icon = { source, fallback, mask: 'circle', tintColor: { light: '#123456', dark: '#abcdef', adjustContrast: false } }
  const module = `const icon=${JSON.stringify(icon)};exports.default=()=>React.createElement(api.MenuBarExtra,{title:'Raster Menu',icon},React.createElement(api.MenuBarExtra.Item,{title:'Run Raster Action',icon,onAction:async()=>api.updateCommandMetadata({subtitle:'Raster Action Finished'})}),React.createElement(api.MenuBarExtra.Submenu,{title:'More Raster Artwork',icon},React.createElement(api.MenuBarExtra.Item,{title:'Nested Raster',icon})))`
  const f = await commandOwnerFixture(t, module, 'menu-bar', {}, 'menu-raster-runtime')

  try {
    await f.open()
    const first = await f.ready()
    const settled = await f.waitRuntime(message => (message.type === 'ready' || message.type === 'patch')
      && nodes(message.root).filter(node => imageNodeTypes.has(node.type)).length === 4
      && nodes(message.root).filter(node => imageNodeTypes.has(node.type)).every(node =>
        typeof node.props.iconLight === 'string' && node.props.iconLight.startsWith('data:image/jpeg;base64,')
        && typeof node.props.iconDark === 'string' && node.props.iconDark.startsWith('data:image/gif;base64,')
        && typeof node.props.iconFallbackLight === 'string' && node.props.iconFallbackLight.startsWith('data:image/webp;base64,')
        && node.props.iconFallbackDark === fileIconPNG))
    assert.equal(nodes(first.root).filter(node => imageNodeTypes.has(node.type)).length, 4)
    assert.deepEqual([...requests].sort(), ['/fallback.webp', '/source.gif', '/source.jpg'], 'identical menu nodes share each remote raster read')

    const root = nodes(settled.root).find(node => node.type === 'raycast-menu-bar')!
    assert.equal(root.props.iconMask, 'circle')
    assert.equal(root.props.iconTintLight, '#123456')
    assert.equal(root.props.iconTintDark, '#abcdef')
    const hostJSON = JSON.stringify(settled.root)
    assert.doesNotMatch(hostJSON, /127\.0\.0\.1|source\.jpg|source\.gif|fallback\.webp/u)
    assert.equal(rasterBytes(String(root.props.iconLight)).includes(Buffer.from('Lavc')), true, 'The Host retains the original resolved JPEG')

    const native = f.menuSnapshots.at(-1)!
    assert.ok(native.artwork)
    assert.match(native.artwork.light, /^data:image\/jpeg;base64,/u)
    assert.match(native.artwork.dark, /^data:image\/gif;base64,/u)
    assert.match(native.artwork.fallbackLight, /^data:image\/webp;base64,/u)
    assert.equal(native.artwork.fallbackDark, fileIconPNG)
    assert.equal(rasterBytes(native.artwork.light).includes(Buffer.from('Lavc')), false, 'JPEG comment metadata is removed before the native decoder')
    assert.deepEqual([
      native.artwork.orientationLight, native.artwork.orientationDark,
      native.artwork.fallbackOrientationLight, native.artwork.fallbackOrientationDark,
    ], [1, 1, 1, 1])
    assert.equal(native.artwork.mask, 'circle')

    const saved = f.install.menuRecords()[0]!.button!
    assert.match(String(saved.iconLight), /^data:image\/jpeg;base64,/u)
    assert.match(String(saved.iconDark), /^data:image\/gif;base64,/u)
    assert.match(String(saved.iconFallbackLight), /^data:image\/webp;base64,/u)
    assert.equal(saved.iconFallbackDark, fileIconPNG, 'cold state keeps the resolved inline PNG fallback')
    assert.equal(saved.iconLight, menuJPEG, 'Cold state retains the original data so orientation can be reprojected after restart')
    assert.doesNotMatch(JSON.stringify(saved), /127\.0\.0\.1|source\.jpg|source\.gif|fallback\.webp/u)

    const action = native.rows.find(row => row.title === 'Run Raster Action')!
    assert.ok(action.eventId)
    f.menuClick(native.generation, action.eventId, 'left-click')
    await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Raster Action Finished')
    assert.deepEqual(f.errors, [])
    assert.equal(f.nativeCalls(), 0)
    await waitUntil(() => f.owner.liveCommandCount === 0, 'menu runtime retirement after raster reads')
  } finally { await f.owner.close() }
})
