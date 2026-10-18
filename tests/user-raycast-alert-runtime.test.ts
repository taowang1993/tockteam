import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { commandOwnerFixture, sourceAction } from './fixtures/user-raycast-command-owner.ts'
import { userRaycastAlertDocument } from '../src/user-raycast-alert-document.ts'
import { bindUserRaycastAlertArtwork } from '../src/user-raycast-alert-art-renderer.ts'
import { snapshotUserRaycastAlertOptions } from '../src/user-raycast-alert-contract.ts'
import type { LauncherThemeProjection } from '../src/launcher-theme.ts'
import { canonicalUserRaycastSVG } from '../src/user-raycast-svg.ts'
import { userRaycastImageThemePalette } from '../src/user-raycast-image-tint.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom') as {
  JSDOM: new (html: string, options?: { pretendToBeVisual?: boolean }) => { window: Window & typeof globalThis & { close(): void } }
}

test('a view keeps its accepted action while awaiting a confirmation and the selected callback retains its original effect', { timeout: 15000 }, async t => {
  const started = Promise.withResolvers<void>(), answer = Promise.withResolvers<{ confirmed: boolean; remember: boolean }>(), closed = Promise.withResolvers<void>(), cleanup = Promise.withResolvers<void>()
  const copied: string[] = [], seen: any[] = []
  const f = await commandOwnerFixture(t,
    `exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Question',actions:React.createElement(api.ActionPanel,null,${sourceAction('Ask Question', `const value=await api.confirmAlert({title:'Keep the Command Open?',primaryAction:{title:'Continue',onAction:async()=>{await api.Clipboard.copy('Original Confirmation Actor');await api.updateCommandMetadata({subtitle:'Callback Finished'})}},dismissAction:{title:'Cancel',onAction:()=>{throw Error('Wrong Callback')}}});if(!value)throw Error('Wrong Answer');await api.updateCommandMetadata({subtitle:'Answer Finished'})`)})}))`,
    'view', {}, 'alert-original-action', { alert: async (owner: any, request: any, current: any, signal: any) => {
      assert.equal(owner.webContentsId, 61); assert.ok(current()); assert.equal(signal.aborted, false); seen.push(request); started.resolve()
      return { result: answer.promise, closed: closed.promise, close: async () => { await cleanup.promise; closed.resolve() } }
    }, native: { copyText: async (_owner, text) => { copied.push(text) } } })
  try {
    await f.open(); await f.invoke('Ask Question')
    const first = await Promise.race([started.promise.then(() => 'question'), f.waitRuntime(message => message.type === 'outcome').then(() => 'outcome')])
    assert.equal(first, 'question', 'the command must reach its Host question provider before completing')
    assert.equal(seen[0].title, 'Keep the Command Open?'); assert.equal(seen[0].origin.sessionId, (await f.ready()).sessionId)
    assert.equal(JSON.stringify(seen[0]).includes('onAction'), false); assert.deepEqual(copied, [])
    answer.resolve({ confirmed: true, remember: false }); await new Promise<void>(resolve => setImmediate(resolve))
    assert.deepEqual(copied, [], 'the accepted callback cannot run before dialog cleanup is confirmed')
    cleanup.resolve(); await f.wait(message => message.type === 'metadata' && message.subtitle === 'Callback Finished')
    await f.wait(message => message.type === 'metadata' && message.subtitle === 'Answer Finished')
    const outcome = await f.waitRuntime(message => message.type === 'outcome')
    assert.equal(outcome.succeeded, true); assert.deepEqual(copied, ['Original Confirmation Actor']); assert.equal(f.owner.liveCommandCount, 1)
    assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  } finally { answer.resolve({ confirmed: false, remember: false }); cleanup.resolve(); closed.resolve(); await f.owner.close() }
})

test('a module-startup confirmation gets its answer before ready and dismisses only the question', { timeout: 15000 }, async t => {
  const started = Promise.withResolvers<void>(), answer = Promise.withResolvers<{ confirmed: boolean; remember: boolean }>(), closed = Promise.withResolvers<void>()
  const f = await commandOwnerFixture(t, { module: `let dismissed=false;const answer=await api.confirmAlert({title:'Startup Question',dismissAction:{title:'Keep Working',onAction:()=>{dismissed=true}}});if(answer||!dismissed)throw Error('Incorrect Startup Answer');export default()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Original Command'}))` }, 'view', {}, 'alert-startup-answer', {
    alert: async (_owner, request) => { assert.equal(request.origin.revision, 0); started.resolve(); return { result: answer.promise, closed: closed.promise, close: () => { closed.resolve() } } },
  })
  try {
    const opening = f.open(); await started.promise
    assert.equal(f.runtimeMessages.some(message => message.type === 'ready'), false, 'startup cannot wait for the command screen before showing its question')
    answer.resolve({ confirmed: false, remember: false }); await opening
    const ready = await f.ready(); assert.ok(JSON.stringify(ready.root).includes('Original Command'))
    assert.equal(f.owner.liveCommandCount, 1); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  } finally { answer.resolve({ confirmed: false, remember: false }); closed.resolve(); await f.owner.close() }
})

test('startup artwork resolves through the existing child and a remembered answer skips a second lookup', { timeout: 15000 }, async t => {
  let presentations = 0
  const resolved: unknown[] = []
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><circle cx="8" cy="8" r="6" fill="#258754"/></svg>'
  const f = await commandOwnerFixture(t, { module: `const question={title:'Asset Startup Question',icon:'owned.svg',rememberUserChoice:true};const first=await api.confirmAlert(question);const second=await api.confirmAlert(question);if(first!==false||second!==false)throw Error('Wrong Remembered Answer');export default()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Artwork Startup Finished'}))` }, 'view', {}, 'alert-startup-artwork', {
    assets: { 'owned.svg': svg },
    alert: async (_owner, request) => {
      presentations++
      assert.equal(request.icon, 'owned.svg')
      assert.equal(typeof request.resolveArtwork, 'function')
      const result = Promise.withResolvers<{ confirmed: boolean; remember: boolean }>(), closed = Promise.withResolvers<void>()
      const artwork = request.resolveArtwork!('dark')
      assert.equal(request.resolveArtwork!('dark'), artwork, 'one exact artwork request is shared')
      void artwork.then(value => { resolved.push(value); result.resolve({ confirmed: false, remember: true }) }, result.reject)
      return { result: result.promise, closed: closed.promise, close: () => { closed.resolve() } }
    },
  })
  try {
    await f.open()
    assert.equal(presentations, 1, 'the second identical question uses the saved answer without a presenter or artwork request')
    assert.equal(resolved.length, 1)
    assert.equal(typeof resolved[0], 'string')
    const data = resolved[0] as string
    assert.match(data, /^data:image\/svg\+xml;base64,/)
    assert.match(Buffer.from(data.split(',')[1]!, 'base64').toString('utf8'), /fill="#258754"/)
    assert.equal(JSON.stringify(resolved).includes('owned.svg'), false)
    assert.ok(JSON.stringify((await f.ready()).root).includes('Artwork Startup Finished'))
    assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
  } finally { await f.owner.close() }
})

test('child startup artwork resolves the selected dark fallback, preserving transforms in the desktop document before answer', { timeout: 15000 }, async t => {
  let captured: any, artwork: unknown, answerSent = false
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><defs><linearGradient id="captured-gradient"><stop offset="0" stop-color="raycast-primary-text"/><stop offset="1" style="stop-color:raycast-red"/></linearGradient></defs><circle id="captured-shape" cx="8" cy="8" r="6" fill="url(#captured-gradient)"/></svg>'
  const theme: LauncherThemeProjection = { mode: 'dark', skinId: null, revision: 3 }
  const sourceData = canonicalUserRaycastSVG(`data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`)
  const fallbackData = canonicalUserRaycastSVG(sourceData, userRaycastImageThemePalette(theme))
  const childBytes = Buffer.from(sourceData.split(',')[1]!, 'base64').toString()
  assert.match(childBytes, /raycast-primary-text/u)
  assert.match(childBytes, /raycast-red/u)
  const f = await commandOwnerFixture(t, { module: `const answer=await api.confirmAlert({title:'Theme-Aware Startup Artwork',icon:{source:{light:'light-primary.svg',dark:'missing-dark-primary.svg'},fallback:{light:'missing-unused-fallback.svg',dark:'dark-fallback.svg'},mask:'roundedRectangle',tintColor:{light:'#ffffff',dark:'#123456',adjustContrast:false}}});if(answer!==true)throw Error('Wrong Artwork Answer');export default()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Artwork Fallback Finished'}))` }, 'view', {}, 'alert-theme-owned-artwork', {
    assets: { 'light-primary.svg': svg, 'dark-fallback.svg': svg },
    alert: async (_owner, request) => {
      captured = request
      assert.equal(typeof request.resolveArtwork, 'function')
      const resolved = await request.resolveArtwork!('dark')
      artwork = resolved
      assert.deepEqual(resolved, {
        source: sourceData,
        mask: 'roundedRectangle', tintColor: { light: '#ffffff', dark: '#123456', adjustContrast: false },
      }, 'the selected missing primary uses its selected fallback and preserves transforms')
      assert.equal(JSON.stringify(resolved).includes('missing-dark-primary.svg'), false)
      assert.equal(JSON.stringify(resolved).includes('missing-unused-fallback.svg'), false)
      assert.equal(JSON.stringify(resolved).includes('light-primary.svg'), false)

      const { origin: _origin, resolveArtwork: _resolve, ...display } = request
      const dom = new JSDOM(userRaycastAlertDocument(display, theme, resolved), { pretendToBeVisual: true })
      const { document } = dom.window
      const frame = document.querySelector<HTMLElement>('#alert-art-frame')!
      const image = document.querySelector<HTMLImageElement>('#alert-art')!
      const style = document.querySelector('style')!.textContent!
      const csp = document.querySelector('meta[http-equiv="Content-Security-Policy"]')!.getAttribute('content')!
      assert.equal(frame.dataset.mask, 'roundedRectangle')
      assert.equal(image.getAttribute('data-source'), fallbackData)
      const decoded = Buffer.from(fallbackData.split(',')[1]!, 'base64').toString()
      assert.match(decoded, /id="captured-gradient"/u)
      assert.match(decoded, /id="captured-shape"/u)
      assert.match(decoded, new RegExp(`stop-color="${userRaycastImageThemePalette(theme)['raycast-primary-text']}"`, 'u'))
      assert.match(decoded, new RegExp(`style="stop-color:${userRaycastImageThemePalette(theme)['raycast-red']}"`, 'u'))
      assert.equal(document.querySelector('#alert-title')!.textContent, 'Theme-Aware Startup Artwork')
      assert.equal(image.hasAttribute('src'), false, 'the browser binder assigns the inert data source after installing errors')
      assert.ok(style.includes('--dsw-alias-bg-overlay:#1B1B1B'))
      assert.ok(style.includes('mask-image:url("data:image/svg+xml;base64,'))
      assert.ok(style.includes('#123456ff'))
      assert.match(csp, /img-src data:/u); assert.match(csp, /style-src 'sha256-/u)
      assert.doesNotMatch(dom.window.document.documentElement.outerHTML, /(?:file:\/\/|https?:\/\/)/iu)
      dom.window.close()
      assert.equal(answerSent, false, 'artwork/document validation completes before the confirmation answer')
      return { result: Promise.resolve({ confirmed: true, remember: false }), closed: Promise.resolve(), close: async () => {} }
    },
  })
  try {
    await f.open()
    answerSent = true
    assert.equal(typeof artwork, 'object')
    assert.equal(captured.origin.revision, 0)
    assert.ok(JSON.stringify((await f.ready()).root).includes('Artwork Fallback Finished'))
    assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
  } finally { await f.owner.close() }
})

test('child artwork classifies built-in primary and fallback independently from emoji artwork', { timeout: 15000 }, async t => {
  const resolved: any[] = [], requests: any[] = []
  assert.throws(() => snapshotUserRaycastAlertOptions({ title: 'Raw Marker', icon: { source: '🙂', sourceRendering: 'template' } }), /Invalid alert options/u)
  const module = `const first=await api.confirmAlert({title:'Built-in Primary',icon:{source:api.Icon.Star,fallback:'🙂',mask:null,tintColor:null}});const second=await api.confirmAlert({title:'Built-in Fallback',icon:{source:'🙂',fallback:api.Icon.Checkmark,mask:null,tintColor:null}});if(first!==true||second!==true)throw Error('Wrong Glyph Answer');export default()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Glyph Artwork Finished'}))`
  const f = await commandOwnerFixture(t, { module }, 'view', {}, 'alert-glyph-artwork', {
    alert: async (_owner, request) => {
      requests.push(request)
      const artwork: any = await request.resolveArtwork!('dark')
      resolved.push(artwork)
      assert.equal(typeof artwork.source, 'string')
      assert.equal(typeof artwork.fallback, 'string')
      for (const key of ['source', 'fallback']) {
        assert.equal(canonicalUserRaycastSVG(artwork[key]), artwork[key])
        assert.match(Buffer.from(artwork[key].split(',')[1]!, 'base64').toString('utf8'), /^<svg\b/u)
      }
      assert.deepEqual({ mask: artwork.mask, tintColor: artwork.tintColor }, { mask: null, tintColor: null })
      assert.equal(JSON.stringify(artwork).includes(f.root), false)
      const { origin: _origin, resolveArtwork: _resolve, ...display } = request
      const theme: LauncherThemeProjection = { mode: 'dark', skinId: null, revision: 3 }
      const dom = new JSDOM(userRaycastAlertDocument(display, theme, artwork), { pretendToBeVisual: true })
      try {
        const { document } = dom.window
        const frame = document.querySelector<HTMLElement>('#alert-art-frame')!
        assert.equal(frame.dataset.mask, undefined)
        assert.ok(document.querySelector('#alert-art-tint'), 'built-in template artwork receives the default text tint')
        const primary = document.querySelector<HTMLImageElement>('#alert-art')!
        const fallback = document.querySelector<HTMLImageElement>('#alert-art-fallback')!
        assert.equal(primary.dataset.source, artwork.source)
        assert.equal(fallback.dataset.source, artwork.fallback)
        assert.equal(primary.hasAttribute('src'), false)
        assert.equal(fallback.hasAttribute('src'), false)
        assert.ok(document.querySelector('style')!.textContent!.includes('var(--dsw-alias-label-primary)'))
        const dispose = bindUserRaycastAlertArtwork(document, () => true)
        assert.equal(primary.getAttribute('src'), artwork.source)
        assert.equal(fallback.hasAttribute('src'), false, 'fallback bytes load only after the primary reports an error')
        primary.dispatchEvent(new dom.window.Event('error'))
        assert.equal(frame.dataset.image, 'fallback')
        assert.equal(fallback.getAttribute('src'), artwork.fallback)
        dispose()
        assert.doesNotMatch(document.documentElement.outerHTML, /(?:file:\/\/|https?:\/\/)/iu)
      } finally { dom.window.close() }
      return { result: Promise.resolve({ confirmed: true, remember: false }), closed: Promise.resolve(), close: async () => {} }
    },
  })
  try {
    await f.open()
    assert.equal(requests.length, 2)
    assert.deepEqual(requests.map(request => request.title), ['Built-in Primary', 'Built-in Fallback'])
    assert.equal('sourceRendering' in requests[0].icon, false)
    assert.equal('fallbackRendering' in requests[0].icon, false)
    assert.equal(resolved[0].sourceRendering, 'template')
    assert.equal(resolved[0].fallbackRendering, undefined)
    assert.equal(resolved[1].sourceRendering, undefined)
    assert.equal(resolved[1].fallbackRendering, 'template')
    assert.ok(JSON.stringify((await f.ready()).root).includes('Glyph Artwork Finished'))
    assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
  } finally { await f.owner.close() }
})

test('a refused question rejects the command without pretending the user dismissed it', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=async()=>{await api.confirmAlert({title:'Unavailable',dismissAction:{title:'Cancel',onAction:async()=>{await api.updateCommandMetadata({subtitle:'Must Not Dismiss'})}}});await api.updateCommandMetadata({subtitle:'Must Not Finish'})}`, 'no-view', {}, 'alert-refused-answer', {
    alert: async () => { throw undefined },
  })
  await f.open()
  const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(run.succeeded, false); assert.match(run.message!, /Confirmation failed/)
  assert.equal(f.messages.some(message => message.type === 'metadata'), false)
  await f.owner.close(); assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.nativeCalls(), 0)
})
