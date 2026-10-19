import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { prepareUserRaycastBrowserImage, userRaycastBrowserImagePalette } from '../src/user-raycast-image-browser-palette.ts'
import { decodeUserRaycastSVG, USER_RAYCAST_IMAGE_BYTES } from '../src/user-raycast-grid-content.ts'
import { isUserRaycastBrowserImageSource } from '../src/user-raycast-svg-content.ts'
import { userRaycastImageThemePalette } from '../src/user-raycast-image-tint.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const data = (svg: string): string => `data:image/svg+xml,${encodeURIComponent(svg)}`
const theme = { mode: 'dark', skinId: null, revision: 0 } as const

test('browser SVG palette resolution preserves passive text and references without inserting XML in the UI', () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  try {
    const input = data('<svg width="24" height="24"><defs><linearGradient id="raycast-red"><stop stop-color="raycast-red"/></linearGradient></defs><rect fill="url(#raycast-red)" style="stroke:raycast-primary-text;fill:raycast-blue"/><text>raycast-red &amp; 界 🙂</text></svg>')
    const prepared = prepareUserRaycastBrowserImage(document, input)
    assert.equal(prepared.usesPalette, true)
    assert.throws(() => prepared.resolve(), /palette/iu)
    const palette = userRaycastImageThemePalette(theme)
    const first = prepared.resolve(palette), svg = decodeUserRaycastSVG(first)!
    assert.match(first, /^data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+$/u)
    assert.equal(isUserRaycastBrowserImageSource(document, first), true)
    assert.ok(svg.includes(`stop-color="${palette['raycast-red']}"`))
    assert.ok(svg.includes(`style="stroke:${palette['raycast-primary-text']};fill:${palette['raycast-blue']}"`))
    assert.match(svg, /id="raycast-red"/u); assert.match(svg, /fill="url\(#raycast-red\)"/u)
    assert.match(svg, /raycast-red &amp; 界 🙂/u)
    assert.equal(prepared.resolve({ ...palette }), first)
    const other = prepared.resolve({ ...palette, 'raycast-red': '#010203ff' })
    assert.notEqual(other, first)
    assert.ok(decodeUserRaycastSVG(other)!.includes('stop-color="#010203ff"'))
    assert.ok(decodeUserRaycastSVG(first)!.includes(`stop-color="${palette['raycast-red']}"`), 'Earlier bytes remain immutable')
    assert.throws(() => prepared.resolve({ ...palette, 'raycast-red': 'url(https://example.invalid/)' }), /palette/iu)
    assert.equal(document.body.childNodes.length, 0)
  } finally { dom.window.close() }
})

test('browser preparation retains its independent passive-SVG and resource bounds', () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  try {
    for (const source of [
      'https://example.invalid/private.svg', 'file:///private/icon.svg', data('<svg onload="alert(1)"/>'),
      data('<svg><use href="https://example.invalid/private.svg"/></svg>'), data('<svg><path fill="url(file:///private/secret)"/></svg>'),
      data('<svg><rect style="fill:u\\72l(https://example.invalid/)"/></svg>'), data('<svg width="4096" height="4096"/>'),
      data('<svg><g>'.repeat(34) + '</g></svg>'.repeat(34)), data('<svg><text>' + 'A'.repeat(USER_RAYCAST_IMAGE_BYTES) + '</text></svg>'),
    ]) assert.throws(() => prepareUserRaycastBrowserImage(document, source), /invalid|oversized/iu)
    const safe = prepareUserRaycastBrowserImage(document, data('<svg width="1" height="1"><rect fill="red"/></svg>'))
    assert.equal(safe.usesPalette, false)
    assert.match(safe.resolve(), /^data:image\/svg\+xml;base64,/u)
    assert.equal(document.body.childNodes.length, 0)
  } finally { dom.window.close() }
})

test('browser admission and palette rewriting preserve semicolons inside quoted font names', () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  try {
    const input = data('<svg style="font-family:&quot;A; B;fill:raycast-red&quot;;fill:raycast-blue"/>')
    const prepared = prepareUserRaycastBrowserImage(document, input), palette = userRaycastImageThemePalette(theme)
    assert.equal(prepared.usesPalette, true)
    const svg = decodeUserRaycastSVG(prepared.resolve(palette))!
    const parsed = new dom.window.DOMParser().parseFromString(svg, 'image/svg+xml')
    assert.equal(parsed.documentElement.getAttribute('style'), `font-family:"A; B;fill:raycast-red";fill:${palette['raycast-blue']}`)
    assert.equal(isUserRaycastBrowserImageSource(document, prepared.resolve(palette)), true)
    assert.throws(() => prepareUserRaycastBrowserImage(document, data('<svg style="font-family:&quot;A; B&quot;;fill:url(https://example.invalid/paint)"/>')), /invalid/i)
    assert.equal(document.body.childNodes.length, 0)
  } finally { dom.window.close() }
})

test('browser palette cache follows the real root tokens and keeps documents independent', () => {
  const one = new JSDOM('<!doctype html><html><body></body></html>'), two = new JSDOM('<!doctype html><html><body></body></html>')
  const apply = (document: Document, primary: string) => {
    document.documentElement.style.colorScheme = 'dark'
    for (const [key, value] of Object.entries({ '--dsw-alias-label-primary': primary, '--dsw-alias-label-secondary': '#aaa', '--dsw-alias-bg-overlay': '#1b1b1b' })) document.documentElement.style.setProperty(key, value)
  }
  try {
    apply(one.window.document, '#eee'); apply(two.window.document, '#ddd')
    const first = userRaycastBrowserImagePalette(one.window.document)
    assert.equal(userRaycastBrowserImagePalette(one.window.document), first)
    assert.notDeepEqual(userRaycastBrowserImagePalette(two.window.document), first)
    apply(one.window.document, '#ccc')
    assert.notDeepEqual(userRaycastBrowserImagePalette(one.window.document), first)
    assert.equal(first['raycast-primary-text'], '#eeeeeeff')
    one.window.document.documentElement.style.setProperty('--dsw-alias-bg-overlay', '#fff8')
    assert.throws(() => userRaycastBrowserImagePalette(one.window.document), /invalid/iu)
    apply(one.window.document, '#ccc')
    assert.equal(userRaycastBrowserImagePalette(one.window.document)['raycast-primary-text'], '#ccccccff')
  } finally { one.window.close(); two.window.close() }
})
