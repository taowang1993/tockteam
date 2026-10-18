import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { AlertActionStyle, snapshotUserRaycastAlertOptions, type UserRaycastAlertRequest } from '../src/user-raycast-alert-contract.ts'
import type { LauncherThemeProjection } from '../src/launcher-theme.ts'
import { userRaycastAlertDocument } from '../src/user-raycast-alert-document.ts'
import { bindUserRaycastAlert } from '../src/user-raycast-alert-renderer.ts'
import { userRaycastImageTint } from '../src/user-raycast-image-tint.ts'
import { TOCKTEAM_SKINS } from '../plugins/skins/src/skins.ts'
import { decodeUserRaycastSVG } from '../src/user-raycast-grid-content.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom') as {
  JSDOM: new (html: string, options?: { pretendToBeVisual?: boolean }) => { window: Window & typeof globalThis & { close(): void } }
}
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
const gif = 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='
const theme = (mode: 'light' | 'dark'): LauncherThemeProjection => ({ mode, skinId: null, revision: 3 })
const request = (icon: unknown): UserRaycastAlertRequest => snapshotUserRaycastAlertOptions({
  title: 'Confirm this action?', message: 'Continue?', primaryAction: { title: 'Continue', style: AlertActionStyle.Default },
  dismissAction: { title: 'Cancel', style: AlertActionStyle.Cancel }, rememberUserChoice: false, icon,
}).request
const domFor = (mode: 'light' | 'dark', icon: unknown) => new JSDOM(userRaycastAlertDocument(request(icon), theme(mode), icon as any), { pretendToBeVisual: true })

test('artwork selects the active theme variant and exposes a data-only fallback only after primary failure', () => {
  const variants = { source: { light: gif, dark: png }, fallback: { light: png, dark: gif }, mask: 'circle' }
  for (const mode of ['light', 'dark'] as const) {
    const dom = domFor(mode, variants), { document } = dom.window
    const frame = document.querySelector<HTMLElement>('#alert-art-frame')!
    const primary = document.querySelector<HTMLImageElement>('#alert-art')!
    const fallback = document.querySelector<HTMLImageElement>('#alert-art-fallback')!
    assert.ok(frame)
    assert.equal(frame.dataset.image, 'primary')
    assert.equal(frame.dataset.mask, 'circle')
    assert.equal(primary.hasAttribute('src'), false, 'image loading waits for the binding to install its error handler')
    assert.equal(primary.getAttribute('data-source'), mode === 'light' ? gif : png)
    assert.equal(fallback.hasAttribute('src'), false, 'fallback bytes stay unrequested until the primary fails')
    assert.equal(fallback.getAttribute('data-source'), mode === 'light' ? png : gif)

    const dispose = bindUserRaycastAlert(document, () => {})
    assert.equal(primary.getAttribute('src'), mode === 'light' ? gif : png)
    primary.dispatchEvent(new dom.window.Event('error'))
    assert.equal(frame.dataset.image, 'fallback')
    assert.equal(primary.hidden, true)
    assert.equal(fallback.hidden, false)
    assert.equal(fallback.getAttribute('src'), mode === 'light' ? png : gif)
    primary.dispatchEvent(new dom.window.Event('error'))
    assert.equal(frame.dataset.image, 'fallback', 'primary failure switches only once')
    fallback.dispatchEvent(new dom.window.Event('error'))
    assert.equal(frame.dataset.image, 'failed')
    assert.equal(frame.hidden, false, 'the reserved artwork slot remains in the layout')
    assert.equal(primary.hidden, true); assert.equal(fallback.hidden, true)
    dispose(); dom.window.close()
  }
})

test('tinted masked artwork stays within the hashed stylesheet and survives a fallback switch', () => {
  const icon = {
    source: { light: gif, dark: png }, fallback: { light: png, dark: gif },
    mask: 'roundedRectangle', tintColor: { light: '#fff', dark: '#111', adjustContrast: false },
  }
  const dom = domFor('dark', icon), { document } = dom.window
  const frame = document.querySelector<HTMLElement>('#alert-art-frame')!
  const tint = document.querySelector<HTMLElement>('#alert-art-tint')!
  const style = document.querySelector('style')!.textContent!
  const policy = document.querySelector('meta[http-equiv="Content-Security-Policy"]')!.getAttribute('content')!
  assert.equal(frame.dataset.mask, 'roundedRectangle')
  assert.ok(tint)
  assert.match(style, /#111111ff/u)
  assert.match(style, /mask-image:url\("data:image\/(?:svg\+xml|png);base64,/u)
  assert.match(policy, /img-src data:/u)
  assert.match(policy, /style-src 'sha256-[A-Za-z0-9+/=]+'/u)
  assert.ok(policy.includes(`style-src 'sha256-${createHash('sha256').update(style).digest('base64')}'`))
  assert.equal(document.querySelector('[style], script, iframe, link'), null)
  assert.doesNotMatch(style, /unsafe|https?:\/\//iu)
  const primary = document.querySelector<HTMLImageElement>('#alert-art')!
  const fallback = document.querySelector<HTMLImageElement>('#alert-art-fallback')!
  const dispose = bindUserRaycastAlert(document, () => {})
  primary.dispatchEvent(new dom.window.Event('error'))
  assert.equal(frame.dataset.image, 'fallback')
  assert.equal(document.querySelector('#alert-art-tint'), tint, 'decorative tint remains attached to the masked frame')
  fallback.dispatchEvent(new dom.window.Event('error'))
  assert.equal(frame.dataset.image, 'failed')
  assert.equal(tint.hidden, true)
  dispose(); dom.window.close()
})

test('template rendering follows the captured text color independently from a full-color fallback', () => {
  for (const template of ['sourceRendering', 'fallbackRendering']) {
    const art = { source: png, fallback: gif, [template]: 'template' as const }
    // Rendering modes belong only to resolved data, never the caller's SDK request.
    const dom = new JSDOM(userRaycastAlertDocument(request({ source: png, fallback: gif }), theme('dark'), art), { pretendToBeVisual: true })
    const { document } = dom.window
    const primary = document.querySelector<HTMLImageElement>('#alert-art')!
    const fallback = document.querySelector<HTMLImageElement>('#alert-art-fallback')!
    const paint = document.querySelector<HTMLElement>('#alert-art-tint')!
    const css = document.querySelector('style')!.textContent!
    assert.ok(paint)
    assert.match(css, /background-color:var\(--dsw-alias-label-primary\)/u)
    assert.equal(dom.window.getComputedStyle(primary).opacity === '0', template === 'sourceRendering')
    assert.equal(dom.window.getComputedStyle(paint).display === 'none', template !== 'sourceRendering')
    const dispose = bindUserRaycastAlert(document, () => {})
    primary.dispatchEvent(new dom.window.Event('error'))
    assert.equal(dom.window.getComputedStyle(fallback).opacity === '0', template === 'fallbackRendering')
    assert.equal(dom.window.getComputedStyle(paint).display === 'none', template !== 'fallbackRendering')
    assert.equal(paint.hidden, false)
    fallback.dispatchEvent(new dom.window.Event('error'))
    assert.equal(paint.hidden, true)
    dispose(); dom.window.close()
  }
})

test('embedded SVG paint names use the captured confirmation palette across all eight appearances', () => {
  const svg = `data:image/svg+xml,${encodeURIComponent('<svg width="24" height="24"><title>raycast-red</title><rect width="24" height="24" fill="raycast-primary-text" stroke="raycast-red"/></svg>')}`
  const projections: LauncherThemeProjection[] = [null, ...TOCKTEAM_SKINS.map(skin => skin.id)].flatMap(skinId => ['light', 'dark'].map(mode => ({ mode, skinId, revision: 3 } as LauncherThemeProjection)))
  for (const projection of projections) {
    const dom = new JSDOM(userRaycastAlertDocument(request({ source: svg, fallback: svg }), projection, { source: svg, fallback: svg }))
    try {
      for (const id of ['alert-art', 'alert-art-fallback']) {
        const source = dom.window.document.querySelector<HTMLImageElement>(`#${id}`)!.dataset.source!
        const decoded = decodeUserRaycastSVG(source)!
        assert.ok(decoded.includes(`fill="${userRaycastImageTint('raycast-primary-text', projection)}"`))
        assert.ok(decoded.includes(`stroke="${userRaycastImageTint('raycast-red', projection)}"`))
        assert.match(decoded, /<title>raycast-red<\/title>/u)
      }
      assert.equal(dom.window.document.querySelector('#alert-art-tint'), null, 'Paint colors in ordinary SVG artwork do not turn it into a monochrome template')
    } finally { dom.window.close() }
  }
})

test('passive SVG is canonicalized before entering CSS and malformed browser artwork cannot start loading', () => {
  const svg = `data:image/svg+xml,${encodeURIComponent('<svg width="1" height="1"><title>Literal &quot; ) ; text</title><rect width="1" height="1" fill="red"/></svg>')}`
  const dom = domFor('dark', { source: svg, fallback: gif, tintColor: 'raycast-red' }), { document } = dom.window
  const primary = document.querySelector<HTMLImageElement>('#alert-art')!
  assert.match(primary.dataset.source!, /^data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+$/u)
  const css = document.querySelector('style')!.textContent!
  assert.match(css, /mask-image:url\("data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+"\)/u)
  assert.doesNotMatch(css, /Literal|%22|&quot;/u)
  const fallback = document.querySelector<HTMLImageElement>('#alert-art-fallback')!
  fallback.dataset.source = 'https://example.invalid/private.svg'
  assert.throws(() => bindUserRaycastAlert(document, () => {}), /artwork|incomplete/iu)
  assert.equal(primary.hasAttribute('src'), false, 'validate every source before loading any image')
  assert.equal(fallback.hasAttribute('src'), false)
  dom.window.close()
})

test('artwork inputs reject paths, remote URLs, and malformed projections without external resources', () => {
  for (const icon of [
    { source: '/private/icon.png' }, { source: 'https://example.invalid/icon.png' },
    { source: 'data:text/html,<script>x</script>' }, { source: png, fallback: 'https://example.invalid/fallback.png' },
    { source: png, mask: 'square' }, { source: png, unexpected: true },
  ]) {
    assert.throws(() => userRaycastAlertDocument(request(icon), theme('dark'), icon as any), /alert|art|image|icon|options|source|mask/iu)
  }
  const valid = new JSDOM(userRaycastAlertDocument(request({ source: png }), theme('dark'), { source: png } as any))
  const policy = valid.window.document.querySelector('meta[http-equiv="Content-Security-Policy"]')!.getAttribute('content')!
  assert.match(policy, /img-src data:/u)
  assert.equal(valid.window.document.querySelector('img')?.getAttribute('data-source'), png)
  assert.equal(valid.window.document.querySelector('img')?.hasAttribute('src'), false)
  valid.window.close()
})

test('disposing the image binding fences late primary and fallback failures', () => {
  const icon = { source: png, fallback: gif, mask: 'circle' }
  const dom = domFor('dark', icon), { document } = dom.window
  const frame = document.querySelector<HTMLElement>('#alert-art-frame')!
  const primary = document.querySelector<HTMLImageElement>('#alert-art')!
  const fallback = document.querySelector<HTMLImageElement>('#alert-art-fallback')!
  const dispose = bindUserRaycastAlert(document, () => {})
  dispose()
  primary.dispatchEvent(new dom.window.Event('error'))
  assert.equal(frame.dataset.image, 'primary')
  assert.equal(fallback.hasAttribute('src'), false)
  dom.window.close()
})

test('an already-broken complete primary is replaced on bind and submitted dialogs ignore late image failures', () => {
  const icon = { source: png, fallback: gif, mask: 'circle' }
  const broken = domFor('dark', icon), brokenDocument = broken.window.document
  const brokenFrame = brokenDocument.querySelector<HTMLElement>('#alert-art-frame')!
  const brokenPrimary = brokenDocument.querySelector<HTMLImageElement>('#alert-art')!
  Object.defineProperty(brokenPrimary, 'complete', { configurable: true, value: true })
  Object.defineProperty(brokenPrimary, 'naturalWidth', { configurable: true, value: 0 })
  const disposeBroken = bindUserRaycastAlert(brokenDocument, () => {})
  assert.equal(brokenFrame.dataset.image, 'fallback')
  assert.equal(brokenDocument.querySelector<HTMLImageElement>('#alert-art-fallback')?.getAttribute('src'), gif)
  disposeBroken(); broken.window.close()

  const submitted = domFor('dark', icon), document = submitted.window.document
  const frame = document.querySelector<HTMLElement>('#alert-art-frame')!
  const primary = document.querySelector<HTMLImageElement>('#alert-art')!
  const fallback = document.querySelector<HTMLImageElement>('#alert-art-fallback')!
  const dispose = bindUserRaycastAlert(document, () => {})
  document.querySelector<HTMLButtonElement>('#alert-primary')!.click()
  primary.dispatchEvent(new submitted.window.Event('error'))
  assert.equal(frame.dataset.image, 'primary')
  assert.equal(fallback.hasAttribute('src'), false)
  dispose(); submitted.window.close()
})
