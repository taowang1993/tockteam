import assert from 'node:assert/strict'
import { createServer, type Server } from 'node:http'
import { test } from 'node:test'
import { commandOwnerFixture, sourceAction } from './fixtures/user-raycast-command-owner.ts'
import { fileIconPNG } from './fixtures/user-raycast-file-icon.ts'
import { userRaycastAlertDocument } from '../src/user-raycast-alert-document.ts'
import type { LauncherThemeProjection } from '../src/launcher-theme.ts'
import { userRaycastImageTint } from '../src/user-raycast-image-tint.ts'

const theme: LauncherThemeProjection = { mode: 'dark', skinId: null, revision: 1 }
const waitForListening = (server: Server): Promise<void> => new Promise((resolve, reject) => {
  server.once('error', reject)
  server.listen(0, '127.0.0.1', () => { server.removeListener('error', reject); resolve() })
})
const closeServer = (server: Server): Promise<void> => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
const loopbackURL = (server: Server, path: string): string => {
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  return `http://127.0.0.1:${address.port}${path}`
}

test('startup confirmation resolves a private Finder icon before rendering or answering', { timeout: 20000 }, async t => {
  const artworkRead = Promise.withResolvers<string>(), started = Promise.withResolvers<void>()
  let artwork: unknown, document = '', callbackFailure: unknown
  const f = await commandOwnerFixture(t, { module: `const answer=await api.confirmAlert({title:'Finder Artwork Question',message:'Keep the selected command?',icon:{fileIcon:'/fixture/First Party.app',mask:'circle',tintColor:'#123456'},primaryAction:{title:'Continue'}});if(answer!==true)throw Error('Wrong answer');export default()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Finder Artwork Finished'}))` }, 'view', {}, 'alert-file-icon-runtime', {
    alert: async (_owner, request) => {
      started.resolve()
      try {
        const resolved = await request.resolveArtwork!('dark')
        artwork = resolved
        const { origin: _origin, resolveArtwork: _resolve, ...display } = request
        document = userRaycastAlertDocument(display, theme, resolved)
        assert.equal(f.runtimeMessages.some(message => message.type === 'ready'), false, 'Transient artwork cannot publish an empty startup document')
        assert.equal(document.includes('/fixture/First Party.app'), false, 'the private source path never enters the dialog document')
        assert.ok(document.includes(fileIconPNG), 'the approved data image is embedded for the private dialog')
        assert.match(document, /id="alert-art-frame"[^>]*data-mask="circle"/u)
        assert.ok(document.includes(userRaycastImageTint('#123456', theme)!))
        return { result: Promise.resolve({ confirmed: true, remember: false }), closed: Promise.resolve(), close: async () => {} }
      } catch (error) { callbackFailure = error; throw error }
    },
  })
  f.holdApplications(() => artworkRead.promise)
  try {
    const opening = f.open()
    await started.promise
    assert.equal(f.runtimeMessages.some(message => message.type === 'ready'), false, 'startup remains gated while the selected artwork is unresolved')
    artworkRead.resolve(fileIconPNG)
    await opening.catch(error => { t.diagnostic(`Alert presenter failure: ${String(callbackFailure)}; runtime=${JSON.stringify(f.runtimeMessages)}`); throw error })
    const ready = await f.ready()
    assert.match(JSON.stringify(ready.root), /Finder Artwork Finished/u)
    assert.doesNotMatch(JSON.stringify(ready.root), /First Party\.app|data:image\/png/u)
    assert.deepEqual(artwork, { source: fileIconPNG, mask: 'circle', tintColor: '#123456' })
    assert.match(document, /data:image\/png;base64,/u)
    assert.equal(f.nativeCalls(), 0)
    assert.deepEqual(f.errors, [])
  } finally {
    artworkRead.resolve(fileIconPNG)
    await f.owner.close()
  }
})

test('confirmation fetches only the selected remote appearance and uses its local fallback', { timeout: 20000 }, async t => {
  const requests: string[] = [], server = createServer((request, response) => {
    requests.push(request.url ?? '')
    if (request.url === '/dark-primary.png') {
      response.writeHead(200, { 'content-type': 'image/png' }).end(Buffer.from(fileIconPNG.split(',')[1]!, 'base64'))
      return
    }
    response.writeHead(200, { 'content-type': 'image/png' }).end(Buffer.from(fileIconPNG.split(',')[1]!, 'base64'))
  })
  await waitForListening(server)
  t.after(() => closeServer(server))
  const darkURL = loopbackURL(server, '/dark-primary.png')
  let resolved: unknown, callbackFailure: unknown
  const f = await commandOwnerFixture(t, { module: `const answer=await api.confirmAlert({title:'Selected Appearance',icon:{source:{light:${JSON.stringify(loopbackURL(server, '/unused-light.png'))},dark:${JSON.stringify(darkURL)}},fallback:{dark:{fileIcon:'/fixture/Fallback.app'}},mask:'roundedRectangle',tintColor:'#234567'}});if(answer!==true)throw Error('Wrong answer');export default()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Fallback Finished'}))` }, 'view', {}, 'alert-selected-appearance-runtime', {
    alert: async (_owner, request) => {
      try {
        const artwork = await request.resolveArtwork!('dark')
        resolved = artwork
        const { origin: _origin, resolveArtwork: _resolve, ...display } = request
        const html = userRaycastAlertDocument(display, theme, artwork)
        assert.doesNotMatch(html, /unused-light\.png|Fallback\.app/u)
        assert.match(html, /data-mask="roundedRectangle"/u)
        assert.ok(html.includes(userRaycastImageTint('#234567', theme)!))
        return { result: Promise.resolve({ confirmed: true, remember: false }), closed: Promise.resolve(), close: async () => {} }
      } catch (error) { callbackFailure = error; throw error }
    },
  })
  f.holdApplications(async () => fileIconPNG)
  try {
    await f.open().catch(error => { t.diagnostic(`Alert presenter failure: ${String(callbackFailure)}; runtime=${JSON.stringify(f.runtimeMessages)}`); throw error })
    assert.deepEqual(requests, ['/dark-primary.png'], 'the unselected light source is never requested')
    assert.deepEqual(resolved, { source: fileIconPNG, fallback: fileIconPNG, mask: 'roundedRectangle', tintColor: '#234567' })
    assert.match(JSON.stringify((await f.ready()).root), /Fallback Finished/u)
    assert.equal(f.nativeCalls(), 0)
    assert.deepEqual(f.errors, [])
  } finally { await f.owner.close() }
})

test('unavailable remote artwork leaves the confirmation and its answer usable', { timeout: 20000 }, async t => {
  const requests: string[] = [], server = createServer((request, response) => {
    requests.push(request.url ?? '')
    if (request.url === '/bad-fallback.png') response.writeHead(200, { 'content-type': 'image/png' }).end(Buffer.from('not a PNG'))
    else response.writeHead(404).end()
  })
  await waitForListening(server)
  t.after(() => closeServer(server))
  const missing = loopbackURL(server, '/missing.png'), invalid = loopbackURL(server, '/bad-fallback.png')
  let artwork: unknown, html = ''
  const f = await commandOwnerFixture(t, { module: `const answer=await api.confirmAlert({title:'Artwork Is Optional',message:'The question remains available.',icon:{source:${JSON.stringify(missing)},fallback:${JSON.stringify(invalid)}},primaryAction:{title:'Continue'}});if(answer!==true)throw Error('Wrong answer');export default()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Unavailable Artwork Finished'}))` }, 'view', {}, 'alert-unavailable-artwork-runtime', {
    alert: async (_owner, request) => {
      const resolved = await request.resolveArtwork!('dark')
      artwork = resolved
      const { origin: _origin, resolveArtwork: _resolve, ...display } = request
      html = userRaycastAlertDocument(display, theme, resolved)
      assert.match(html, /Artwork Is Optional/u)
      assert.match(html, /The question remains available\./u)
      assert.match(html, />Continue<\/button>/u)
      assert.doesNotMatch(html, /alert-art-frame|missing\.png|bad-fallback\.png/u)
      return { result: Promise.resolve({ confirmed: true, remember: false }), closed: Promise.resolve(), close: async () => {} }
    },
  })
  try {
    await f.open()
    assert.deepEqual([...requests].sort(), ['/bad-fallback.png', '/missing.png'])
    assert.equal(artwork, null)
    assert.match(JSON.stringify((await f.ready()).root), /Unavailable Artwork Finished/u)
    assert.equal(f.nativeCalls(), 0)
    assert.deepEqual(f.errors, [])
  } finally { await f.owner.close() }
})

test('closing a command while its confirmation artwork is pending makes a late reply inert', { timeout: 20000 }, async t => {
  const artworkRead = Promise.withResolvers<string>(), started = Promise.withResolvers<void>()
  let presentations = 0
  const f = await commandOwnerFixture(t, { module: `await api.confirmAlert({title:'Cancelled Artwork',icon:{fileIcon:'/fixture/Pending.app'}});throw Error('A closed command answered')` }, 'view', {}, 'alert-artwork-currentness-runtime', {
    alert: async (_owner, request) => {
      presentations++
      started.resolve()
      await request.resolveArtwork!('dark')
      return { result: Promise.resolve({ confirmed: true, remember: false }), closed: Promise.resolve(), close: async () => {} }
    },
  })
  f.holdApplications(() => artworkRead.promise)
  try {
    const opening = f.open()
    await started.promise
    assert.equal(f.runtimeMessages.some(message => message.type === 'ready'), false)
    await f.owner.close()
    artworkRead.resolve(fileIconPNG)
    await opening.catch(() => {})
    assert.equal(presentations, 1)
    assert.equal(f.runtimeMessages.some(message => message.type === 'ready'), false)
    assert.equal(f.messages.some(message => message.type === 'metadata'), false)
    assert.equal(f.nativeCalls(), 0)
  } finally {
    artworkRead.resolve(fileIconPNG)
    await f.owner.close()
  }
})

test('a live document and confirmation share one in-flight read for the same remote image', { timeout: 20000 }, async t => {
  const requests: string[] = [], requested = Promise.withResolvers<void>(), alertStarted = Promise.withResolvers<void>(), responseGate = Promise.withResolvers<void>()
  const server = createServer((request, response) => {
    requests.push(request.url ?? '')
    requested.resolve()
    void responseGate.promise.then(() => response.writeHead(200, { 'content-type': 'image/png' }).end(Buffer.from(fileIconPNG.split(',')[1]!, 'base64')))
  })
  await waitForListening(server)
  t.after(async () => { responseGate.resolve(); await closeServer(server) })
  const sharedURL = loopbackURL(server, '/shared.png')
  const f = await commandOwnerFixture(t, `exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{id:'shared-image',title:'Shared Image',icon:${JSON.stringify(sharedURL)},actions:React.createElement(api.ActionPanel,null,${sourceAction('Ask About Image', `const answer=await api.confirmAlert({title:'Shared Image Question',icon:${JSON.stringify(sharedURL)}});if(answer!==true)throw Error('Wrong answer')`)})}))`, 'view', {}, 'alert-live-image-dedupe-runtime', {
    alert: async (_owner, request) => {
      alertStarted.resolve()
      const image = await request.resolveArtwork!('dark')
      assert.equal(image, fileIconPNG)
      return { result: Promise.resolve({ confirmed: true, remember: false }), closed: Promise.resolve(), close: async () => {} }
    },
  })
  try {
    await f.open()
    await f.ready()
    await requested.promise
    const action = f.invoke('Ask About Image')
    await alertStarted.promise
    assert.deepEqual(requests, ['/shared.png'], 'the alert attaches to the live document’s existing read')
    responseGate.resolve()
    await action
    await f.waitRuntime(message => message.type === 'outcome' && message.succeeded === true)
    assert.deepEqual(requests, ['/shared.png'])
    assert.deepEqual(f.errors, [])
    assert.equal(f.nativeCalls(), 0)
  } finally { responseGate.resolve(); await f.owner.close() }
})
