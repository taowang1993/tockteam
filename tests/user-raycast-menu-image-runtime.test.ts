import assert from 'node:assert/strict'
import { createServer, type Server } from 'node:http'
import { setTimeout as delay } from 'node:timers/promises'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import { fileIconPNG } from './fixtures/user-raycast-file-icon.ts'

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

test('menu artwork shares pending remote and Finder reads, then saves resolved appearances without blocking actions', { timeout: 20000 }, async t => {
  const requested: string[] = [], allRequested = Promise.withResolvers<void>(), responseGate = Promise.withResolvers<void>()
  const server = createServer((request, response) => {
    requested.push(request.url ?? '')
    if (requested.length === 2) allRequested.resolve()
    void responseGate.promise.then(() => response.writeHead(200, { 'content-type': 'image/png' }).end(Buffer.from(fileIconPNG.split(',')[1]!, 'base64')))
  })
  await listen(server)
  t.after(async () => { responseGate.resolve(); await close(server) })
  const appPath = '/fixture/Menu Artwork.app', darkRemote = url(server, '/dark.png'), lightFallback = url(server, '/light-fallback.png')
  const icon = {
    source: { light: { fileIcon: appPath }, dark: darkRemote },
    fallback: { light: lightFallback, dark: { fileIcon: appPath } },
    mask: 'circle', tintColor: { light: '#123456', dark: '#abcdef', adjustContrast: false },
  }
  const module = `const icon=${JSON.stringify(icon)};exports.default=()=>React.createElement(api.MenuBarExtra,{title:'Artwork Menu',icon},React.createElement(api.MenuBarExtra.Item,{title:'Run Artwork Action',icon,onAction:async event=>api.updateCommandMetadata({subtitle:'Artwork Action '+event.type})}),React.createElement(api.MenuBarExtra.Submenu,{title:'More Artwork',icon},React.createElement(api.MenuBarExtra.Item,{title:'Nested Image',icon})))`
  let appReads = 0
  const f = await commandOwnerFixture(t, module, 'menu-bar', {}, 'menu-image-runtime')
  f.holdApplications(async () => { appReads++; return fileIconPNG })
  try {
    await f.open().catch(error => { t.diagnostic(`Runtime=${JSON.stringify(f.runtimeMessages)}; errors=${JSON.stringify(f.errors)}`); throw error })
    const first = await f.ready(), initial = nodes(first.root).filter(node => imageNodeTypes.has(node.type))
    assert.equal(initial.length, 4, 'root button, row, submenu, and nested row retain separate menu structure')
    assert.ok(initial.some(node => node.props.iconStateDark === 'loading' || node.props.iconFallbackStateLight === 'loading'))
    await allRequested.promise
    assert.deepEqual(requested.sort(), ['/dark.png', '/light-fallback.png'], 'repeated owners share one read per remote source')
    await delay(140)
    assert.equal(f.owner.liveCommandCount, 1, 'the menu command remains alive past its idle interval while image reads are pending')
    assert.equal(f.managers[0]!.menuActive, true)

    responseGate.resolve()
    const finalFrame = await f.waitRuntime(message => (message.type === 'ready' || message.type === 'patch') && nodes(message.root).filter(node => imageNodeTypes.has(node.type)).length === 4
      && nodes(message.root).filter(node => imageNodeTypes.has(node.type)).every(node => node.props.iconLight === fileIconPNG && node.props.iconDark === fileIconPNG
        && node.props.iconFallbackLight === fileIconPNG && node.props.iconFallbackDark === fileIconPNG && node.props.iconMask === 'circle'))
    assert.equal(appReads, 1, 'all menu nodes share the same Finder image resource')
    const hostJSON = JSON.stringify(finalFrame.root)
    assert.doesNotMatch(hostJSON, /Menu Artwork\.app|127\.0\.0\.1|dark\.png|light-fallback\.png/u)
    assert.equal(f.install.menuRecords()[0]!.button?.iconLight, fileIconPNG, 'the settled button saves the resolved light artwork')
    assert.equal(f.install.menuRecords()[0]!.button?.iconDark, fileIconPNG, 'the settled button saves the resolved dark artwork')
    assert.equal(f.install.menuRecords()[0]!.button?.iconFallbackLight, fileIconPNG)
    assert.equal(f.install.menuRecords()[0]!.button?.iconFallbackDark, fileIconPNG)
    const native = f.menuSnapshots.at(-1)!, action = native.rows.find(row => row.title === 'Run Artwork Action')!
    assert.ok(action.eventId)
    f.menuClick(native.generation, action.eventId, 'right-click')
    await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Artwork Action right-click')
    assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
    await waitUntil(() => f.owner.liveCommandCount === 0, 'menu runtime retirement after images settle')
  } finally { responseGate.resolve(); await f.owner.close() }
})

test('failed remote menu artwork stays unavailable while its local fallback and action remain usable', { timeout: 20000 }, async t => {
  const requests: string[] = [], server = createServer((request, response) => {
    requests.push(request.url ?? '')
    response.writeHead(404).end()
  })
  await listen(server)
  t.after(() => close(server))
  const remote = url(server, '/missing.png'), appPath = '/fixture/Menu Fallback.app'
  const icon = { source: { light: remote, dark: remote }, fallback: { light: { fileIcon: appPath }, dark: { fileIcon: appPath } }, mask: 'roundedRectangle' }
  const module = `const icon=${JSON.stringify(icon)};exports.default=()=>React.createElement(api.MenuBarExtra,{title:'Fallback Menu',icon},React.createElement(api.MenuBarExtra.Item,{title:'Still Runs',onAction:async()=>api.updateCommandMetadata({subtitle:'Fallback Action Finished'})}))`
  let appReads = 0
  const f = await commandOwnerFixture(t, module, 'menu-bar', {}, 'menu-image-fallback-runtime')
  f.holdApplications(async () => { appReads++; return fileIconPNG })
  try {
    await f.open().catch(error => { t.diagnostic(`Runtime=${JSON.stringify(f.runtimeMessages)}; errors=${JSON.stringify(f.errors)}`); throw error })
    await f.ready()
    const frame = await f.waitRuntime(message => (message.type === 'ready' || message.type === 'patch') && nodes(message.root).some(node => node.type === 'raycast-menu-bar'
      && node.props.iconStateDark === 'unavailable' && node.props.iconFallbackDark === fileIconPNG))
    const root = nodes(frame.root).find(node => node.type === 'raycast-menu-bar')!
    assert.equal(root.props.iconFallbackLight, fileIconPNG)
    assert.equal(root.props.iconFallbackDark, fileIconPNG)
    assert.equal(root.props.iconDark, undefined)
    assert.doesNotMatch(JSON.stringify(frame.root), /Menu Fallback\.app|127\.0\.0\.1|missing\.png/u)
    assert.deepEqual(requests, ['/missing.png'], 'the shared dark/light URL is fetched once')
    assert.equal(appReads, 1, 'the two local fallback appearances share one Finder read')
    const native = f.menuSnapshots.at(-1)!, action = native.rows.find(row => row.title === 'Still Runs')!
    f.menuClick(native.generation, action.eventId, 'left-click')
    await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Fallback Action Finished')
    assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  } finally { await f.owner.close() }
})
