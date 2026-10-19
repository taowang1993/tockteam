import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { isUserRaycastGridImageProjection } from '../src/user-raycast-grid-content.ts'
import { createUserRaycastGridImage, paintUserRaycastGridImage } from '../src/user-raycast-grid-image-renderer.ts'
import { userRaycastItemIconContent } from '../src/user-raycast-item-icon.ts'

const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const { JSDOM } = require('jsdom') as { JSDOM: new (html?: string) => { window: Window & typeof globalThis & { close(): void } } }

test('Host accepts a ready light image with a dark image still loading', () => {
  assert.equal(isUserRaycastGridImageProjection({ contentLight: png, contentStateDark: 'loading' }), true)
})

test('image packets require one ready source or a recognized state per appearance', () => {
  const valid = [
    { contentStateLight: 'loading', contentStateDark: 'unavailable' },
    { contentLight: png, contentDark: png },
    { contentLight: png, contentStateDark: 'loading', contentFallbackLight: png },
    { contentStateLight: 'unavailable', contentStateDark: 'unavailable', contentFallbackStateDark: 'loading' },
  ]
  for (const packet of valid) assert.equal(isUserRaycastGridImageProjection(packet), true, JSON.stringify(packet))

  const invalid = [
    { contentStateLight: 'loading' },
    { contentLight: png, contentStateDark: 'loading', contentDark: png },
    { contentLight: png, contentStateDark: 'failed' },
    { contentLight: png, contentStateDark: 'loading', contentRenderingDark: 'template' },
    { contentLight: png, contentDark: png, contentFallbackStateLight: 'loading', contentFallbackLight: png },
    { contentLight: png, contentStateDark: 'unavailable', contentFallbackRenderingDark: 'template' },
    { contentLight: png, contentDark: png, contentStateLight: 'loading' },
  ]
  for (const packet of invalid) assert.equal(isUserRaycastGridImageProjection(packet), false, JSON.stringify(packet))
})

test('pending and unavailable images are accessible inert placeholders and repaint by appearance', () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>')
  try {
    const document = dom.window.document as Document
    document.documentElement.style.colorScheme = 'dark'
    const frame = createUserRaycastGridImage(document, {
      title: 'Preview', contentLight: png, contentStateDark: 'loading',
    }, 'cover', () => true, () => assert.fail('pending artwork cannot report a decode failure'))
    document.body.append(frame)
    assert.equal(frame.getAttribute('role'), 'img')
    assert.equal(frame.getAttribute('aria-label'), 'Loading Image…: Preview')
    assert.equal(frame.querySelector('img'), null)
    assert.equal(frame.querySelector('[style*="url("]'), null)
    assert.equal(frame.style.position, 'relative')

    document.documentElement.style.colorScheme = 'light'
    paintUserRaycastGridImage(frame)
    assert.equal(frame.querySelector('img')?.getAttribute('src'), png)
    assert.equal(frame.hasAttribute('aria-label'), false)

    document.documentElement.style.colorScheme = 'dark'
    paintUserRaycastGridImage(frame)
    assert.equal(frame.getAttribute('aria-label'), 'Loading Image…: Preview')
    assert.equal(frame.querySelector('img'), null)

    const unavailable = createUserRaycastGridImage(document, {
      title: 'Unavailable Preview', contentStateLight: 'unavailable', contentStateDark: 'unavailable',
    }, 'cover', () => true, () => assert.fail('an unavailable image has no decode attempt'))
    assert.equal(unavailable.getAttribute('role'), 'img')
    assert.equal(unavailable.getAttribute('aria-label'), 'Image Unavailable: Unavailable Preview')
    assert.equal(unavailable.querySelector('img'), null)
    assert.equal(unavailable.querySelector('[style*="url("]'), null)
  } finally { dom.window.close() }
})

test('fallback data is used for unavailable primaries, while loading primaries stay inert', () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>')
  try {
    const document = dom.window.document as Document
    document.documentElement.style.colorScheme = 'dark'
    const fallback = createUserRaycastGridImage(document, {
      contentLight: png, contentStateDark: 'unavailable', contentFallbackDark: png,
    }, 'contain', () => true, () => assert.fail('valid fallback should load'))
    document.body.append(fallback)
    assert.equal(fallback.querySelector('img')?.getAttribute('src'), png)
    assert.equal(fallback.hasAttribute('aria-label'), false)

    const loading = createUserRaycastGridImage(document, {
      contentLight: png, contentStateDark: 'loading', contentFallbackDark: png,
    }, 'contain', () => true, () => assert.fail('pending primary must not load a fallback'))
    assert.equal(loading.getAttribute('aria-label'), 'Loading Image…: Image Content')
    assert.equal(loading.querySelector('img'), null)
  } finally { dom.window.close() }
})

test('item-icon packets preserve per-appearance pending states', () => {
  assert.deepEqual(userRaycastItemIconContent({ iconLight: png, iconStateDark: 'loading', iconFallbackStateDark: 'unavailable' }), {
    contentLight: png, contentStateDark: 'loading', contentFallbackStateDark: 'unavailable',
  })
})

test('stale and detached image failures cannot report or replace artwork', () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>')
  try {
    const document = dom.window.document as Document
    document.documentElement.style.colorScheme = 'dark'
    let current = true, failures = 0
    const frame = createUserRaycastGridImage(document, {
      contentLight: png, contentDark: png, contentFallbackLight: png, contentFallbackDark: png,
    }, 'contain', () => current, () => { failures++ })
    document.body.append(frame)
    const primary = frame.querySelector('img')!
    primary.dispatchEvent(new dom.window.Event('error'))
    const fallback = frame.querySelector('img')!
    assert.notEqual(fallback, primary)
    current = false
    fallback.dispatchEvent(new dom.window.Event('error'))
    assert.equal(frame.querySelector('img'), fallback)
    assert.equal(failures, 0)

    current = true
    frame.remove()
    paintUserRaycastGridImage(frame)
    assert.equal(frame.querySelector('img'), fallback)
    assert.equal(failures, 0)
  } finally { dom.window.close() }
})
