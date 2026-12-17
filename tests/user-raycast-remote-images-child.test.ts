import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { after, test, type TestContext } from 'node:test'
import { stop } from 'esbuild'
// @ts-expect-error First-party private build helper is JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { fileIconPNG } from './fixtures/user-raycast-file-icon.ts'
import { menuGIF, menuJPEG, menuWebP } from './fixtures/user-raycast-menu-rasters.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { canonicalUserRaycastSVG } from '../src/user-raycast-svg.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }
const nodes = (node: Node): Node[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
type ManagerOptions = ConstructorParameters<typeof UserRaycastManager>[0]
type FixtureOptions = Pick<ManagerOptions, 'applicationLookup'>
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64')
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><rect width="24" height="24" fill="#3078b0"/></svg>'
const menuRasterRoutes = new Map<string, readonly [string, string]>([
  ['/menu.jpeg', ['image/jpeg', menuJPEG]],
  ['/menu.gif', ['image/gif', menuGIF]],
  ['/menu.webp', ['image/webp', menuWebP]],
])
const waitFor = async (check: () => boolean, label: string, timeout = 10000): Promise<void> => {
  const deadline = performance.now() + timeout
  while (!check() && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 5))
  assert.ok(check(), label)
}
after(() => stop())

async function fixture(t: TestContext, makeSource: (base: string, otherBase: string) => string, options: FixtureOptions = {}) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-remote-images-child-'))
  const folder = join(root, 'source'), runtime = join(root, 'runtime')
  const install = new UserRaycastInstall(join(root, 'installed'))
  const children = observeSpawnedChildren(t), retirements = new Set<CapturedChildRetirement>()
  const owner = { webContentsId: 83 }, messages: UserRaycastMessage[] = [], requests: string[] = [], otherRequests: string[] = [], errors: string[] = []
  let manager: UserRaycastManager | undefined
  let heldAborts = 0
  let otherBase = ''
  const respondWithPNG = (response: import('node:http').ServerResponse, data = png): void => {
    response.writeHead(200, { 'content-type': 'image/png', 'content-length': String(data.byteLength) })
    response.end(data)
  }
  const otherServer = createServer((request, response) => {
    otherRequests.push(request.url ?? '')
    const path = new URL(request.url ?? '/', 'http://127.0.0.1').pathname
    if (path !== '/pixel.png') { response.writeHead(404); response.end(); return }
    respondWithPNG(response)
  })
  const server = createServer((request, response) => {
    const path = request.url ?? ''
    requests.push(path)
    const route = new URL(path, 'http://127.0.0.1').pathname
    if (route === '/hold.png') {
      request.on('close', () => { if (!response.writableEnded) heldAborts++ })
      return
    }
    if (route === '/redirect.png') { response.writeHead(302, { location: `${otherBase}/pixel.png` }); response.end(); return }
    if (route === '/invalid-redirect.png') { response.writeHead(302, { location: `${otherBase.replace('http://', 'http://user:pass@')}/never.png` }); response.end(); return }
    if (route === '/vector.svg') { response.writeHead(200, { 'content-type': 'image/svg+xml' }); response.end(svg); return }
    const raster = menuRasterRoutes.get(route)
    if (raster) {
      const [contentType, dataURI] = raster
      const data = Buffer.from(dataURI.slice(dataURI.indexOf(',') + 1), 'base64')
      response.writeHead(200, { 'content-type': contentType, 'content-length': String(data.byteLength) })
      response.end(data); return
    }
    if (/^\/target-\d+\.png$/.test(route)) { respondWithPNG(response); return }
    if (/^\/large-\d+\.png$/.test(route)) {
      const large = Buffer.alloc(50 * 1024); png.copy(large, 0, 0, 33)
      large.writeUInt32BE(0, large.length - 12); large.write('IEND', large.length - 8); respondWithPNG(response, large); return
    }
    if (route !== '/pixel.png' && route !== '/replacement.png') {
      response.writeHead(404); response.end(); return
    }
    response.writeHead(200, { 'content-type': 'image/png', 'content-length': String(png.byteLength) })
    response.end(png)
  })
  t.after(async () => {
    try {
      await manager?.close()
      for (const receipt of retirements) {
        receipt.assertRetired()
        t.diagnostic(`Retired SDK fixture child: ${receipt.pid}`)
      }
    } finally {
      await Promise.all([server, otherServer].map(value => new Promise<void>(resolve => value.close(() => resolve()))))
    }
    rmSync(root, { recursive: true })
    assert.equal(existsSync(root), false, 'Owned remote-image fixture root must be removed')
    t.diagnostic(`Removed SDK fixture root: ${basename(root)}`)
  })
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => { server.off('error', reject); resolve() })
  })
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const base = `http://127.0.0.1:${address.port}`
  await new Promise<void>((resolve, reject) => {
    otherServer.once('error', reject)
    otherServer.listen(0, '127.0.0.1', () => { otherServer.off('error', reject); resolve() })
  })
  const otherAddress = otherServer.address()
  assert.ok(otherAddress && typeof otherAddress === 'object')
  otherBase = `http://127.0.0.1:${otherAddress.port}`
  await buildUserRaycast(runtime)
  mkdirSync(join(folder, 'assets'), { recursive: true })
  writeFileSync(join(folder, 'assets', 'pixel.png'), png)
  writeFileSync(join(folder, 'assets', 'vector.svg'), svg)
  writeFileSync(join(folder, 'assets', 'vector@dark.svg'), svg.replace('#3078b0', '#d95238'))
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'remote-image-child', title: 'Remote Image Child', commands: [{ name: 'show', title: 'Show', mode: 'view' }] }))
  const source = makeSource(base, otherBase)
  writeFileSync(join(folder, 'show.js'), source)
  manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact, ...options,
    onSession: () => { if (manager?.childPid) retirements.add(children.capture(manager.childPid)) },
    onMessage: (_owner, message) => { messages.push(message) },
    onError: (_owner, error) => { errors.push(error.message) },
  })
  const chosen = install.prepare(folder, 'show'); install.approve(chosen.digest); install.enable()
  let startError: unknown
  try { await manager.start(owner) } catch (error) { startError = error }
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  await waitFor(() => Boolean(latest() || messages.some(message => message.type === 'error') || errors.length), 'Selected first-party child did not publish its initial tree or an owned validation error')
  return { errors, heldAborts: () => heldAborts, latest, manager, messages, otherRequests, requests, startError, url: (path: string) => `${base}${path}`, otherURL: (path: string) => `${otherBase}${path}` }
}

test('Grid and List FileIcon sources resolve through the injected Desktop reader', { timeout: 20000 }, async t => {
  const path = '/fixture/Example.app', calls: unknown[] = []
  const f = await fixture(t, () => `const React=require('react');const{Grid,List,Detail,Form,ActionPanel,Action}=require('@raycast/api');const icon={fileIcon:${JSON.stringify(path)}};exports.default=()=>React.createElement(React.Fragment,null,
    React.createElement(Grid,null,React.createElement(Grid.Item,{id:'file-icon-grid',title:'File Icon',content:icon,accessory:{icon,tooltip:'Finder Accessory'}}),React.createElement(Grid.EmptyView,{title:'Empty',icon})),
    React.createElement(List,{searchBarAccessory:React.createElement(List.Dropdown,{tooltip:'Types'},React.createElement(List.Dropdown.Item,{value:'one',title:'One',icon}))},React.createElement(List.Item,{id:'file-icon-list',title:'File Icon',icon,accessories:[{icon,text:'Finder'}],actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Open Finder Item',icon,onAction:()=>{}}))})),
    React.createElement(Form,null,React.createElement(Form.Dropdown,{id:'choice',title:'Choice',value:'one',onChange:()=>{}},React.createElement(Form.Dropdown.Item,{value:'one',title:'One',icon}))),
    React.createElement(Detail,{markdown:'Readable Detail',metadata:React.createElement(Detail.Metadata,null,React.createElement(Detail.Metadata.Label,{title:'Finder Label',icon}),React.createElement(Detail.Metadata.TagList,{title:'Finder Tags'},React.createElement(Detail.Metadata.TagList.Item,{text:'Finder Tag',icon})))}))`, {
    applicationLookup: async (owner, request, isCurrent, signal) => {
      assert.deepEqual(owner, { webContentsId: 83 })
      assert.equal(isCurrent(), true); assert.equal(signal.aborted, false)
      calls.push(request)
      const input = request as unknown as { kind: string; path?: string }
      assert.equal(input.kind, 'file-icon'); assert.equal(input.path, path)
      return fileIconPNG
    },
  })
  await waitFor(() => calls.length === 1, `Grid and List FileIcon reads should reach one shared Desktop provider; child errors: ${f.errors.join('; ')}`)
  await waitFor(() => {
    const all = nodes(f.latest().root as Node)
    return all.some(node => node.type === 'raycast-grid-item' && node.props.contentDark === fileIconPNG)
      && all.some(node => node.type === 'raycast-list-item' && node.props.iconDark === fileIconPNG)
  }, 'Validated FileIcon data did not reach both inert image projections')
  const tree = f.latest().root as Node, all = nodes(tree)
  assert.equal(calls.length, 1)
  assert.ok(all.some(node => node.type === 'raycast-grid-item' && node.props.contentDark === fileIconPNG))
  assert.ok(all.some(node => node.type === 'raycast-list-item' && node.props.iconDark === fileIconPNG))
  for (const type of ['raycast-grid-accessory', 'raycast-list-accessory', 'raycast-action', 'raycast-dropdown-item', 'raycast-form-dropdown-item', 'raycast-detail-label', 'raycast-detail-tag', 'raycast-empty']) {
    assert.ok(all.some(node => node.type === type && node.props.iconDark === fileIconPNG), `Shared Finder data reaches ${type}`)
  }
  assert.ok(!JSON.stringify(tree).includes(path), 'Private file paths never reach the child projection')
})

test('replacing a FileIcon source cancels its old lookup and publishes only the current icon', { timeout: 20000 }, async t => {
  const oldPath = '/fixture/Old.app', newPath = '/fixture/New.app', requests: string[] = []
  let oldAborts = 0
  const f = await fixture(t, () => `const React=require('react');const{List,ActionPanel,Action}=require('@raycast/api');exports.default=()=>{const[path,setPath]=React.useState(${JSON.stringify(oldPath)});return React.createElement(List,null,React.createElement(List.Item,{id:'changing-icon',title:'Current File',icon:{fileIcon:path},actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Replace Icon',onAction:()=>setPath(${JSON.stringify(newPath)})}))}))}`, {
    applicationLookup: async (_owner, request, isCurrent, signal) => {
      const input = request as unknown as { kind: string; path?: string }
      assert.equal(input.kind, 'file-icon'); assert.equal(isCurrent(), true); assert.equal(signal.aborted, false)
      requests.push(input.path ?? '')
      if (input.path === oldPath) return await new Promise<string>(resolve => signal.addEventListener('abort', () => { oldAborts++; resolve(fileIconPNG) }, { once: true }))
      assert.equal(input.path, newPath)
      return fileIconPNG
    },
  })
  await waitFor(() => requests.includes(oldPath), 'Initial FileIcon lookup did not start')
  const old = f.latest(), action = nodes(old.root as Node).find(node => node.type === 'raycast-action' && node.props.title === 'Replace Icon')!
  await f.manager.send({ webContentsId: 83 }, { kind: 'action', revision: old.revision, eventId: String(action.props.actionEventId), sessionId: old.sessionId })
  await waitFor(() => f.messages.some(message => message.type === 'outcome' && message.eventId === action.props.actionEventId && message.revision === old.revision), 'FileIcon replacement action was not acknowledged')
  await waitFor(() => oldAborts === 1 && requests.includes(newPath), 'Replacing the FileIcon did not cancel the old lookup and request the new path')
  await waitFor(() => {
    const item = nodes(f.latest().root as Node).find(node => node.type === 'raycast-list-item')
    return item?.props.iconDark === fileIconPNG
  }, 'Current FileIcon did not resolve after replacing the old lookup')
  const current = f.latest(), item = nodes(current.root as Node).find(node => node.type === 'raycast-list-item')!
  assert.deepEqual(requests, [oldPath, newPath])
  assert.equal(item.props.iconDark, fileIconPNG)
  assert.ok(!JSON.stringify(current.root).includes(oldPath) && !JSON.stringify(current.root).includes(newPath), 'Private FileIcon paths never reach the child projection')
})

test('closing the selected owner aborts an in-flight FileIcon lookup', { timeout: 20000 }, async t => {
  const path = '/fixture/Closing.app'
  let started = false, aborted = 0
  const f = await fixture(t, () => `const React=require('react');const{List}=require('@raycast/api');exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{id:'closing-icon',title:'Closing',icon:{fileIcon:${JSON.stringify(path)}}}))`, {
    applicationLookup: async (_owner, request, isCurrent, signal) => {
      const input = request as unknown as { kind: string; path?: string }
      assert.equal(input.kind, 'file-icon'); assert.equal(input.path, path); assert.equal(isCurrent(), true); assert.equal(signal.aborted, false)
      started = true
      return await new Promise<string>(resolve => signal.addEventListener('abort', () => { aborted++; resolve(fileIconPNG) }, { once: true }))
    },
  })
  await waitFor(() => started, 'Initial FileIcon lookup did not start')
  await f.manager.close()
  assert.equal(aborted, 1, 'Closing the selected owner aborts its outstanding native lookup')
  assert.equal(f.latest().root !== undefined, true, 'Late provider settlement cannot erase the last accepted tree')
  assert.ok(!JSON.stringify(f.latest().root).includes(path), 'Private FileIcon path never reaches the child projection')
})

test('an invalid FileIcon reply falls back locally while preserving ordinary content and actions', { timeout: 20000 }, async t => {
  const path = '/fixture/Invalid.app'
  const f = await fixture(t, () => `const React=require('react');const{Grid,ActionPanel,Action}=require('@raycast/api');exports.default=()=>React.createElement(Grid,null,React.createElement(Grid.Item,{id:'fallback-icon',title:'Readable Title',content:{source:{fileIcon:${JSON.stringify(path)}},fallback:'pixel.png'},actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Still Available',onAction:()=>{}}))}))`, {
    applicationLookup: async (_owner, request) => {
      const input = request as unknown as { kind: string; path?: string }
      assert.equal(input.kind, 'file-icon'); assert.equal(input.path, path)
      return 'data:image/png;base64,AAAA'
    },
  })
  await waitFor(() => {
    const all = nodes(f.latest().root as Node), item = all.find(node => node.type === 'raycast-grid-item')
    return item?.props.contentStateDark === 'unavailable' && typeof item.props.contentFallbackDark === 'string'
  }, 'Invalid FileIcon data did not become unavailable with its local fallback')
  const all = nodes(f.latest().root as Node), item = all.find(node => node.type === 'raycast-grid-item')!
  assert.equal(item.props.title, 'Readable Title')
  assert.equal(item.props.contentStateDark, 'unavailable')
  assert.equal(item.props.contentFallbackDark, `data:image/png;base64,${png.toString('base64')}`)
  assert.ok(all.some(node => node.type === 'raycast-action' && node.props.title === 'Still Available'))
  assert.ok(!JSON.stringify(f.latest().root).includes(path), 'Private FileIcon path never reaches the child projection')
})

test('a FileIcon packet omitted by the presentation budget starts no Desktop read', { timeout: 20000 }, async t => {
  const path = '/fixture/Omitted.app'
  let calls = 0
  const f = await fixture(t, base => {
    const rows = Array.from({ length: 16 }, (_, index) => `React.createElement(Grid.Item,{id:'file-limit-${index}',title:${JSON.stringify('T'.repeat(16340))}${index === 0 ? `,content:{value:{fileIcon:${JSON.stringify(path)}},tooltip:${JSON.stringify('t'.repeat(512))}}` : ''}})`).join(',')
    return `const React=require('react');const{Grid,ActionPanel,Action}=require('@raycast/api');exports.default=()=>React.createElement(Grid,{actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Keep Finder Action',onAction:async()=>{await fetch(${JSON.stringify(`${base}/barrier`)})}}))},${rows})`
  }, { applicationLookup: async () => { calls++; return fileIconPNG } })
  const frame = f.latest(), all = nodes(frame.root as Node), rows = all.filter(node => node.type === 'raycast-grid-item')
  assert.equal(rows.length, 16); assert.equal(rows[0]!.props.title, 'T'.repeat(16340))
  assert.equal(rows[0]!.props.contentDark, undefined); assert.equal(rows[0]!.props.contentStateDark, undefined)
  const action = all.find(node => node.type === 'raycast-action' && node.props.title === 'Keep Finder Action')!
  assert.ok(action)
  await f.manager.send({ webContentsId: 83 }, { kind: 'action', revision: frame.revision, eventId: String(action.props.actionEventId), sessionId: frame.sessionId })
  await waitFor(() => f.messages.some(message => message.type === 'outcome' && message.eventId === action.props.actionEventId), 'The retained action did not finish its owned round trip')
  assert.equal(calls, 0, 'Omitted Finder artwork never reaches the Desktop reader')
  assert.deepEqual(f.requests, ['/barrier'])
  assert.ok(!JSON.stringify(frame.root).includes(path))
})

test('a normal Grid ImageLike URL resolves through the selected first-party child', { timeout: 20000 }, async t => {
  const f = await fixture(t, base => `const React=require('react');const{Grid,Image}=require('@raycast/api');exports.default=()=>React.createElement(Grid,null,React.createElement(Grid.Item,{id:'remote',title:'Remote Image',content:{source:{light:${JSON.stringify(`${base}/pixel.png`)},dark:${JSON.stringify(`${base}/pixel.png`)}},mask:Image.Mask.Circle}}))`)
  const { url } = f
  await waitFor(() => f.requests.length > 0, 'Grid ImageLike URL was not fetched from the loopback server')
  await waitFor(() => {
    const item = nodes(f.latest().root as Node).find(node => node.type === 'raycast-grid-item')
    return typeof item?.props.contentDark === 'string' && item.props.contentDark.startsWith('data:image/')
  }, 'Grid ImageLike URL did not resolve to a bounded data image')
  const item = nodes(f.latest().root as Node).find(node => node.type === 'raycast-grid-item')!
  assert.equal(item.props.contentDark, `data:image/png;base64,${png.toString('base64')}`)
  assert.equal(item.props.contentLight, item.props.contentDark)
  assert.deepEqual(f.requests, ['/pixel.png'], 'Identical light/dark URLs share one bounded fetch')
  assert.ok(!JSON.stringify(f.latest().root).includes(url('/pixel.png')), 'Raw remote URLs never cross into the general projection')
})

test('a shared icon fallback resolves the dark asset without changing explicit choices or the network request', { timeout: 20000 }, async t => {
  const f = await fixture(t, base => [
    "const React=require('react');const{List}=require('@raycast/api');",
    "exports.default=()=>React.createElement(List,null,",
    "React.createElement(List.Item,{id:'implicit',title:'Automatic',icon:{source:"+JSON.stringify(base+'/missing.png')+",fallback:'vector.svg'}}),",
    "React.createElement(List.Item,{id:'explicit',title:'Explicit',icon:{source:"+JSON.stringify(base+'/missing.png')+",fallback:{light:'vector.svg',dark:'vector.svg'}}}))",
  ].join(''))
  assert.ifError(f.startError)
  const artwork = (value: string) => canonicalUserRaycastSVG('data:image/svg+xml;base64,' + Buffer.from(value).toString('base64'))
  const light = artwork(svg), dark = artwork(svg.replace('#3078b0', '#d95238'))
  const row = (id: string) => nodes(f.latest().root as Node).find(node => node.props.id === id)?.props
  // Check the declared fallback bytes after the primary request learned it was unavailable.
  await waitFor(() => row('implicit')?.iconStateDark === 'unavailable' && row('explicit')?.iconStateDark === 'unavailable', 'The request did not reach its bounded fallback')
  assert.deepEqual([row('implicit')?.iconFallbackLight, row('implicit')?.iconFallbackDark], [light, dark])
  assert.deepEqual([row('explicit')?.iconFallbackLight, row('explicit')?.iconFallbackDark], [light, light])
  assert.deepEqual(f.requests, ['/missing.png'])
  assert.doesNotMatch(JSON.stringify(f.latest().root), /vector(?:@dark)?\.svg|DarkExplicit/u)
})

test('a loopback Grid SVG resolves as passive data without publishing its URL', { timeout: 20000 }, async t => {
  const f = await fixture(t, base => `const React=require('react');const{Grid}=require('@raycast/api');exports.default=()=>React.createElement(Grid,null,React.createElement(Grid.Item,{id:'vector',title:'Remote SVG',content:${JSON.stringify(base + '/vector.svg')}}))`)
  const item = () => nodes(f.latest().root as Node).find(node => node.props.id === 'vector')
  const prefix = 'data:image/svg+xml;base64,'
  await waitFor(() => String(item()?.props.contentDark ?? '').startsWith(prefix), 'The owned SVG did not resolve as passive image data')
  const { contentLight, contentDark } = item()!.props
  assert.equal(contentLight, contentDark)
  const decoded = Buffer.from(String(contentDark).slice(prefix.length), 'base64').toString('utf8')
  assert.match(decoded, /<rect\b[^>]*\bfill="#3078b0"/u)
  assert.deepEqual(f.requests, ['/vector.svg'])
  assert.ok(!JSON.stringify(f.latest().root).includes(f.url('/vector.svg')))
})

test('JPEG, GIF and WebP ImageLike targets become inert bytes shared across appearances and consumers', { timeout: 20000 }, async t => {
  const f = await fixture(t, base => {
    const jpeg = `${base}/menu.jpeg`, gif = `${base}/menu.gif`, webp = `${base}/menu.webp`
    return `const React=require('react');const{Grid,List}=require('@raycast/api');exports.default=()=>React.createElement(React.Fragment,null,
      React.createElement(Grid,null,React.createElement(Grid.Item,{id:'raster-variants',title:'Raster Variants',content:{source:{light:${JSON.stringify(jpeg)},dark:${JSON.stringify(gif)}},fallback:${JSON.stringify(webp)}}}),
        React.createElement(Grid.Item,{id:'same-raster',title:'Same Raster',content:${JSON.stringify(jpeg)}})),
      React.createElement(List,null,React.createElement(List.Item,{id:'raster-icon',title:'Raster Icon',icon:${JSON.stringify(gif)}})))`
  })
  assert.ifError(f.startError)
  await waitFor(() => {
    const all = nodes(f.latest().root as Node)
    const variants = all.find(node => node.props.id === 'raster-variants')
    const same = all.find(node => node.props.id === 'same-raster')
    const icon = all.find(node => node.props.id === 'raster-icon')
    return variants?.props.contentLight === menuJPEG && variants.props.contentDark === menuGIF
      && variants.props.contentFallbackLight === menuWebP && variants.props.contentFallbackDark === menuWebP
      && same?.props.contentLight === menuJPEG && same.props.contentDark === menuJPEG
      && icon?.props.iconLight === menuGIF && icon.props.iconDark === menuGIF
  }, 'Raster bytes did not resolve exactly for each appearance and consumer')
  const tree = f.latest().root as Node, all = nodes(tree)
  assert.deepEqual(f.requests.map(value => new URL(value, 'http://127.0.0.1').pathname).sort(), ['/menu.gif', '/menu.jpeg', '/menu.webp'])
  const imageFields = all.flatMap(node => Object.entries(node.props)
    .filter(([key]) => /^(?:content|icon)(?:Light|Dark|FallbackLight|FallbackDark)$|^source$/.test(key))
    .map(([, value]) => value))
  assert.ok(!imageFields.some(value => typeof value === 'string' && /^https?:/u.test(value)), 'Raw remote URLs never reach image projection fields')
  assert.ok(!JSON.stringify(tree).includes(f.url('/menu.')), 'Raw raster URLs never reach the child projection')
})

test('one private pool deduplicates ImageLike URLs across collection icons, actions, Detail metadata and Markdown', { timeout: 20000 }, async t => {
  const f = await fixture(t, base => {
    const image = `${base}/pixel.png`
    return `global.fetch=()=>{throw Error('User fetch override must not intercept Host image resources')};const React=require('react');const{Grid,List,Detail,Form,ActionPanel,Action}=require('@raycast/api');const image=${JSON.stringify(image)};\nexports.default=()=>React.createElement(React.Fragment,null,
      React.createElement(Grid,null,React.createElement(Grid.Item,{id:'shared',title:'Shared',content:{source:image,fallback:image}}),React.createElement(Grid.EmptyView,{title:'Empty',icon:image})),
      React.createElement(List,null,React.createElement(List.Item,{id:'shared-list',title:'Shared List',icon:image,accessories:[{icon:image,text:'Shared'}],actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Shared Action',icon:image,onAction:()=>{}}))})),
      React.createElement(Form,null,React.createElement(Form.Dropdown,{id:'choice',title:'Choice',value:'one',onChange:()=>{}},React.createElement(Form.Dropdown.Item,{value:'one',title:'One',icon:image}))),
      React.createElement(Detail,{markdown:'![Shared]('+image+')',metadata:React.createElement(Detail.Metadata,null,React.createElement(Detail.Metadata.Label,{title:'Shared Metadata',icon:image}))}))`
  })
  await waitFor(() => f.requests.length > 0, 'Cross-surface ImageLike target was not fetched')
  await waitFor(() => {
    const all = nodes(f.latest().root as Node)
    const grid = all.find(node => node.type === 'raycast-grid-item')
    const markdown = all.find(node => node.type === 'raycast-detail-markdown-image')
    return typeof grid?.props.contentDark === 'string' && grid.props.contentDark.startsWith('data:image/')
      && markdown?.props.status === 'ready'
  }, 'Shared image resources did not resolve across the selected tree')
  const tree = f.latest().root as Node, all = nodes(tree), dataSource = `data:image/png;base64,${png.toString('base64')}`
  assert.deepEqual(f.requests, ['/pixel.png'], 'Grid variants, fallback, item/action/accessory/metadata icons and Markdown share one fetch')
  const imageNodes = all.filter(node => Object.values(node.props).some(value => value === dataSource))
  assert.ok(imageNodes.some(node => node.type === 'raycast-grid-item'))
  assert.ok(imageNodes.some(node => node.type === 'raycast-list-item'))
  assert.ok(imageNodes.some(node => node.type === 'raycast-list-accessory'))
  assert.ok(imageNodes.some(node => node.type === 'raycast-action'))
  assert.ok(imageNodes.some(node => node.type === 'raycast-detail-label'))
  assert.ok(imageNodes.some(node => node.type === 'raycast-form-dropdown-item'))
  assert.ok(imageNodes.some(node => node.type === 'raycast-empty'))
  assert.ok(all.some(node => node.type === 'raycast-detail-markdown-image' && node.props.source === dataSource))
  const imageFields = all.flatMap(node => Object.entries(node.props).filter(([key]) => /^(?:content|icon)(?:Light|Dark|FallbackLight|FallbackDark)$|^source$/.test(key)).map(([, value]) => value))
  assert.ok(!imageFields.some(value => value === f.url('/pixel.png')), 'Image resource fields never contain the original URL (authored Markdown remains intact)')
})

test('replacing a selected URL aborts its old request and publishes only the current image', { timeout: 20000 }, async t => {
  const f = await fixture(t, base => `const React=require('react');const{Grid,ActionPanel,Action}=require('@raycast/api');exports.default=()=>{const[source,setSource]=React.useState(${JSON.stringify(`${base}/hold.png`)});return React.createElement(Grid,null,React.createElement(Grid.Item,{id:'changing',title:'Changing',content:{source},actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Replace Image',onAction:()=>setSource(${JSON.stringify(`${base}/replacement.png`)})}))}))}`)
  const old = f.latest(), oldItem = nodes(old.root as Node).find(node => node.type === 'raycast-grid-item')!
  assert.equal(oldItem.props.contentStateDark, 'loading')
  await waitFor(() => f.requests.includes('/hold.png'), 'Old remote image request did not start')
  const action = nodes(old.root as Node).find(node => node.type === 'raycast-action' && node.props.title === 'Replace Image')!
  await f.manager.send({ webContentsId: 83 }, { kind: 'action', revision: old.revision, eventId: String(action.props.actionEventId), sessionId: old.sessionId })
  await waitFor(() => f.messages.some(message => message.type === 'outcome' && message.eventId === action.props.actionEventId && message.revision === old.revision), 'Image replacement action was not acknowledged')
  await waitFor(() => f.requests.includes('/replacement.png') && f.heldAborts() > 0, 'Replacing the image did not fetch the new URL and abort the old request')
  await waitFor(() => {
    const item = nodes(f.latest().root as Node).find(node => node.type === 'raycast-grid-item')
    return item?.props.contentDark === `data:image/png;base64,${png.toString('base64')}`
  }, 'Current replacement image did not resolve')
  const current = nodes(f.latest().root as Node).find(node => node.type === 'raycast-grid-item')!
  assert.equal(current.props.contentDark, `data:image/png;base64,${png.toString('base64')}`)
  assert.equal(current.props.contentStateDark, undefined)
  assert.ok(!JSON.stringify(f.latest().root).includes(f.url('/hold.png')), 'Retired URL never appears in the current projection')
})

test('closing the selected image owner aborts its outstanding loopback request', { timeout: 20000 }, async t => {
  const f = await fixture(t, base => `const React=require('react');const{Grid}=require('@raycast/api');exports.default=()=>React.createElement(Grid,null,React.createElement(Grid.Item,{id:'held',title:'Held',content:${JSON.stringify(`${base}/hold.png`)}}))`)
  assert.equal(nodes(f.latest().root as Node).find(node => node.type === 'raycast-grid-item')?.props.contentStateDark, 'loading')
  await waitFor(() => f.requests.includes('/hold.png'), 'Held image request did not start')
  await f.manager.close()
  await waitFor(() => f.heldAborts() > 0, 'Closing the owner did not abort the outstanding image request')
})

test('remote target count and aggregate URL byte limits leave over-budget images unavailable', { timeout: 30000 }, async t => {
  const f = await fixture(t, base => {
    const items = Array.from({ length: 256 }, (_, index) => `React.createElement(Grid.Item,{id:'target-${index}',title:'Target ${index}',content:${JSON.stringify(`${base}/target-${index}.png`)}})`).join(',')
    return `const React=require('react');const{Grid,Detail}=require('@raycast/api');exports.default=()=>React.createElement(React.Fragment,null,React.createElement(Grid,null,${items}),React.createElement(Detail,{markdown:${JSON.stringify(`![Extra](${base}/target-256.png)`)}}))`
  })
  await waitFor(() => f.requests.length === 256, 'The 256 admitted distinct image targets did not complete', 25000)
  const countRows = nodes(f.latest().root as Node).filter(node => node.type === 'raycast-grid-item')
  assert.equal(countRows.length, 256)
  assert.equal(countRows[0]!.props.contentDark, `data:image/png;base64,${png.toString('base64')}`)
  const extraMarkdown = nodes(f.latest().root as Node).find(node => node.type === 'raycast-detail-markdown-image')!
  assert.equal(extraMarkdown.props.source, undefined)
  assert.equal(extraMarkdown.props.status, 'unavailable')
  assert.ok(!f.requests.some(path => new URL(path, 'http://127.0.0.1').pathname === '/target-256.png'))

  const aggregate = await fixture(t, base => {
    const suffix = 'x'.repeat(3800)
    const items = Array.from({ length: 70 }, (_, index) => `React.createElement(Grid.Item,{id:'bytes-${index}',title:'Bytes ${index}',content:${JSON.stringify(`${base}/target-${index}.png?${suffix}`)}})`).join(',')
    return `const React=require('react');const{Grid}=require('@raycast/api');exports.default=()=>React.createElement(Grid,null,${items})`
  })
  await waitFor(() => nodes(aggregate.latest().root as Node).filter(node => node.type === 'raycast-grid-item').every(row => typeof row.props.contentDark === 'string' || row.props.contentStateDark === 'unavailable'), 'Aggregate target byte limit did not settle all admitted and excess rows')
  const rows = nodes(aggregate.latest().root as Node).filter(node => node.type === 'raycast-grid-item')
  assert.equal(rows.length, 70)
  assert.ok(aggregate.requests.length > 0 && aggregate.requests.length < 70, 'Aggregate source-byte admission bounds the requested targets')
  assert.ok(rows.slice(aggregate.requests.length).every(row => row.props.contentDark === undefined && row.props.contentStateDark === 'unavailable'))
})

test('mixed remote and local fallback images remain pending independently by appearance', { timeout: 20000 }, async t => {
  const f = await fixture(t, base => `const React=require('react');const{Grid,Icon}=require('@raycast/api');exports.default=()=>React.createElement(Grid,null,React.createElement(Grid.Item,{id:'mixed',title:'Mixed',content:{source:{light:${JSON.stringify(`${base}/hold.png`)},dark:Icon.Star},fallback:{light:'pixel.png',dark:'pixel.png'}}}))`)
  const item = nodes(f.latest().root as Node).find(node => node.type === 'raycast-grid-item')!
  assert.equal(item.props.contentStateLight, 'loading')
  assert.equal(item.props.contentStateDark, undefined, 'Resolved local built-in artwork is independent of the pending remote Light source')
  assert.equal(typeof item.props.contentDark, 'string')
  assert.ok(String(item.props.contentDark).startsWith('data:image/'))
  assert.equal(typeof item.props.contentFallbackLight, 'string')
  assert.ok(String(item.props.contentFallbackLight).startsWith('data:image/'), 'A local raster fallback resolves while the remote primary is pending')
  await waitFor(() => f.requests.includes('/hold.png'), 'Remote Light source did not begin loading')
})

test('optional image data that exceeds the shared presentation allowance preserves text and actions', { timeout: 20000 }, async t => {
  const f = await fixture(t, base => {
    const rows = Array.from({ length: 6 }, (_, index) => `React.createElement(Grid.Item,{id:'large-${index}',title:'Readable Item ${index}',content:${JSON.stringify(`${base}/large-${index}.png`)}})`).join(',')
    return `const React=require('react');const{Grid,ActionPanel,Action}=require('@raycast/api');exports.default=()=>React.createElement(Grid,{actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Still Available',onAction:()=>{}}))},${rows})`
  })
  await waitFor(() => {
    const rows = nodes(f.latest().root as Node).filter(node => node.type === 'raycast-grid-item')
    return rows.some(row => typeof row.props.contentDark === 'string' && row.props.contentDark.startsWith('data:image/'))
      && rows.some(row => row.props.contentStateDark === 'unavailable')
  }, 'Optional image budget did not produce both admitted and unavailable artwork')
  const all = nodes(f.latest().root as Node), rows = all.filter(node => node.type === 'raycast-grid-item')
  assert.equal(rows.length, 6)
  assert.deepEqual(rows.map(row => row.props.title), Array.from({ length: 6 }, (_, index) => `Readable Item ${index}`))
  assert.ok(rows.some(row => typeof row.props.contentDark === 'string'))
  assert.ok(rows.some(row => row.props.contentStateDark === 'unavailable'))
  assert.ok(all.some(node => node.type === 'raycast-action' && node.props.title === 'Still Available'))
  assert.equal(f.messages.some(message => message.type === 'error'), false)
})

test('a generic image packet omitted for text-budget pressure never starts its optional download', { timeout: 20000 }, async t => {
  const f = await fixture(t, base => {
    const titles = Array.from({ length: 16 }, (_, index) => {
      const url = JSON.stringify(`${base}/pixel.png`), tooltip = JSON.stringify('t'.repeat(512))
      const content = index === 0 ? `,content:{value:{source:${url}},tooltip:${tooltip}}` : ''
      return `React.createElement(Grid.Item,{id:'near-limit-${index}',title:${JSON.stringify('T'.repeat(16340))}${content}})`
    }).join(',')
    return `const React=require('react');const{Grid,ActionPanel,Action}=require('@raycast/api');exports.default=()=>React.createElement(Grid,{actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Keep Text Action',onAction:async()=>{await fetch(${JSON.stringify(`${base}/barrier`)})}}))},${titles})`
  })
  const frame = f.latest()
  assert.ok(frame, `Ordinary projection should remain valid: ${f.errors.join('; ')}`)
  const all = nodes(frame.root as Node), rows = all.filter(node => node.type === 'raycast-grid-item')
  assert.equal(rows.length, 16)
  assert.equal(rows[0]!.props.title, 'T'.repeat(16340))
  assert.equal(rows[0]!.props.contentDark, undefined)
  assert.equal(rows[0]!.props.contentStateDark, undefined)
  const action = all.find(node => node.type === 'raycast-action' && node.props.title === 'Keep Text Action')!
  assert.ok(action)
  await f.manager.send({ webContentsId: 83 }, { kind: 'action', revision: frame.revision, eventId: String(action.props.actionEventId), sessionId: frame.sessionId })
  await waitFor(() => f.messages.some(message => message.type === 'outcome' && message.eventId === action.props.actionEventId), 'The retained action did not finish its owned loopback round trip')
  assert.deepEqual(f.requests, ['/barrier'], 'After a child action and loopback round trip, omitted artwork has not fetched its URL')
  assert.equal(f.messages.some(message => message.type === 'error'), false)
})

test('bounded cross-origin redirects resolve; HTTP errors and credential redirects fail closed', { timeout: 20000 }, async t => {
  const f = await fixture(t, base => `const React=require('react');const{Grid}=require('@raycast/api');exports.default=()=>React.createElement(Grid,null,
    React.createElement(Grid.Item,{id:'redirect',title:'Redirect',content:${JSON.stringify(`${base}/redirect.png`)}}),
    React.createElement(Grid.Item,{id:'missing',title:'Missing',content:${JSON.stringify(`${base}/missing.png`)}}),
    React.createElement(Grid.Item,{id:'invalid-redirect',title:'Invalid Redirect',content:${JSON.stringify(`${base}/invalid-redirect.png`)}}))`)
  await waitFor(() => f.requests.includes('/redirect.png') && f.requests.includes('/missing.png') && f.requests.includes('/invalid-redirect.png') && f.otherRequests.includes('/pixel.png'), 'Both owned loopback servers should record the bounded redirect flow')
  await waitFor(() => {
    const rows = nodes(f.latest().root as Node).filter(node => node.type === 'raycast-grid-item')
    return rows.length === 3 && rows[0]?.props.contentDark === `data:image/png;base64,${png.toString('base64')}`
      && rows.slice(1).every(node => node.props.contentStateDark === 'unavailable')
  }, 'Redirect success and failure states did not settle')
  const rows = nodes(f.latest().root as Node).filter(node => node.type === 'raycast-grid-item')
  assert.equal(rows.length, 3)
  assert.equal(rows[0]!.props.contentDark, `data:image/png;base64,${png.toString('base64')}`)
  assert.ok(rows.slice(1).every(row => row.props.contentDark === undefined && row.props.contentStateDark === 'unavailable'))
  assert.ok(!JSON.stringify(rows).includes(f.url('/redirect.png')))
  assert.ok(!JSON.stringify(f.latest().root).includes(f.url('/missing.png')))
  assert.ok(!JSON.stringify(rows).includes(f.url('/invalid-redirect.png')))
  assert.deepEqual(f.requests.map(value => new URL(value, 'http://127.0.0.1').pathname).sort(), ['/invalid-redirect.png', '/missing.png', '/redirect.png'])
  assert.deepEqual(f.otherRequests, ['/pixel.png'], 'Only the valid redirect reaches the second loopback server; credentials never do')
})

test('caller-forged private remote-image status fields are rejected by the selected child', { timeout: 20000 }, async t => {
  const f = await fixture(t, () => `const React=require('react');exports.default=()=>React.createElement('raycast-grid-item',{id:'forged',title:'Forged',contentDark:'data:image/png;base64,${png.toString('base64')}',contentStateDark:'ready'})`)
  const error = f.messages.find(message => message.type === 'error')
  assert.ok(f.startError || error || f.errors.length, 'A caller cannot supply Host-owned remote-image state or ready data fields')
  assert.match(`${error?.message ?? ''} ${f.errors.join(' ')} ${String(f.startError ?? '')}`, /image resource state|caller-supplied/i)
})

test('an omitted FileIcon cannot invalidate an icon-only accessory or discard a Detail tag action', { timeout: 20000 }, async t => {
  let calls = 0
  const f = await fixture(t, () => `
    const React = require('react'), { Grid, List, Detail } = require('@raycast/api')
    const el = React.createElement, icon = { value: { fileIcon: '/fixture/Omitted.app' }, tooltip: 't'.repeat(512) }
    const rows = Array.from({ length: 16 }, (_, i) => el(Grid.Item, {
      key: i, id: 'r' + i, title: 'T'.repeat(16350), accessory: i === 0 ? { icon } : undefined,
    }))
    const tags = el(Detail.Metadata.TagList, { title: 'Notes' },
      el(Detail.Metadata.TagList.Item, { icon, onAction: () => {} }))
    exports.default = () => el(React.Fragment, null, el(Grid, null, ...rows),
      el(List, null, el(List.Item, { id: 'list', title: 'List', accessories: [{ text: 'East' }, { icon }, { text: 'West' }] })),
      el(Detail, { metadata: el(Detail.Metadata, null, tags) }))
  `, { applicationLookup: async () => { calls++; return fileIconPNG } })
  assert.equal(f.startError, undefined)
  const frame = f.latest(), all = nodes(frame.root as Node)
  assert.equal(all.filter(item => item.type === 'raycast-grid-item').length, 16)
  assert.equal(all.find(item => item.type === 'raycast-grid-accessory'), undefined)
  assert.deepEqual(all.filter(item => item.type === 'raycast-list-accessory').map(item => item.props.value), ['East', 'West'])
  const tag = all.find(item => item.type === 'raycast-detail-tag')!
  assert.equal(tag.props.text, '')
  assert.equal(typeof tag.props.actionEventId, 'string')
  await f.manager.send({ webContentsId: 83 }, { kind: 'action', revision: frame.revision, eventId: String(tag.props.actionEventId), sessionId: frame.sessionId })
  await waitFor(() => f.messages.some(message => message.type === 'outcome' && message.eventId === tag.props.actionEventId), 'The tag action did not finish')
  assert.equal(calls, 0)
  assert.deepEqual(f.errors, [])
  assert.ok(!JSON.stringify(frame.root).includes('/fixture/Omitted.app'))
})
