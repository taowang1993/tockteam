import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { decodeUserRaycastSVG } from '../src/user-raycast-grid-content.ts'
import { canonicalUserRaycastSVG, isUserRaycastSVGSource } from '../src/user-raycast-svg.ts'
import { isUserRaycastBrowserImageSource } from '../src/user-raycast-svg-content.ts'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const { JSDOM } = require('jsdom')
const data = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
const wrap = (content: string, attrs = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80" viewBox="0 0 120 80" ${attrs}>${content}</svg>`
const palette = Object.freeze({
  'raycast-blue': '#010203ff', 'raycast-green': '#040506ff', 'raycast-magenta': '#070809ff', 'raycast-orange': '#101112ff',
  'raycast-purple': '#131415ff', 'raycast-red': '#161718ff', 'raycast-yellow': '#192021ff', 'raycast-primary-text': '#222324ff', 'raycast-secondary-text': '#252627ff',
})

const safe = [
  wrap('<rect width="120" height="80" fill="#647ee5"/>'),
  wrap('<defs><linearGradient id="shade"><stop offset="0" stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><path d="M0 0H120V80H0Z" fill="url(#shade)"/>'),
  wrap('<defs><path id="shape" d="M0 0H20V20Z"/></defs><use href="#shape" style="fill:red;stroke:blue;stroke-width:2"/>'),
  wrap('<text x="10" y="20">&lt;literal&gt; &amp; 界 🌍</text>'),
  '<?xml version="1.0" encoding="UTF-8"?>' + wrap('<circle cx="20" cy="20" r="10"/>'),
  wrap('<!-- &not-a-valid-entity; is a comment --><text><![CDATA[&copy; & literal]]></text>'),
  wrap('<text x="&#49;&#48;" y="&#x32;0">&#x754C; &#127757; &amp;#x72; &quot;Quoted&quot;</text>'),
]
const unsafe = [
  wrap('<script>alert(1)</script>'), wrap('<foreignObject><body>HTML</body></foreignObject>'), wrap('<rect onload="alert(1)"/>'),
  wrap('<use href="https://example.invalid/external.svg#shape"/>'), wrap('<use href="file:///private/secret"/>'),
  wrap('<use xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="javascript:alert(1)"/>'),
  wrap('<use href="&#x68;ttps://example.invalid/external.svg"/>'),
  wrap('<rect fill="url(https://example.invalid/paint.svg)"/>'), wrap('<rect fill="u&#x72;l(https://example.invalid/paint.svg)"/>'),
  wrap('<rect style="fill:url(https://example.invalid/paint.svg)"/>'), wrap('<rect style="fill:u\\72l(https://example.invalid/paint.svg)"/>'),
  wrap('<rect style="background-image:url(#shape)"/>'), wrap('<image href="data:image/svg+xml,%3Csvg/%3E"/>'),
  wrap('<rect/><iframe/>'), wrap('<rect></path>'), '<svg/><svg/>', '<html/>',
  '<!DOCTYPE svg [<!ENTITY secret SYSTEM "file:///private/secret">]>' + wrap('<text>&secret;</text>'),
  '<?xml-stylesheet href="https://example.invalid/style.css"?>' + wrap('<rect/>'),
  wrap('<rect/>') + '<?xml-stylesheet href="https://example.invalid/style.css"?>',
  wrap('<rect/>', 'unknown="ignored"'), wrap('<rect/>', 'xmlns:custom="https://example.invalid/ns"'),
  '<svg width="4097" height="80"/>', '<svg viewBox="0 0 4096 4096"/>', wrap('<text>' + '界'.repeat(22000) + '</text>'),
  wrap('<g>'.repeat(33) + '<rect/>' + '</g>'.repeat(33)), wrap('<rect/>'.repeat(513)),
  wrap('<text>&copy;</text>'), wrap('<text>&bogus;</text>'), wrap('<text>&#0;</text>'), wrap('<text>&#x1F;</text>'),
  wrap('<text>&#xD800;</text>'), wrap('<text>&#1114112;</text>'), wrap('<text>&#x80;</text>'),
  '<svg width="4096" height="4096"/>', '<svg width="4096" viewBox="0 0 1 1"/>', '<svg height="4096" viewBox="0 0 1 1"/>',
]

test('passive SVG shapes, local gradients, fragments, Unicode and declarations remain images in both validators', () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  try {
    for (const svg of safe) for (const source of [data(svg), 'data:image/svg+xml,' + encodeURIComponent(svg), 'data:image/svg+xml;utf8,' + encodeURIComponent(svg)]) {
      assert.equal(decodeUserRaycastSVG(source), svg)
      const canonical = canonicalUserRaycastSVG(source)
      assert.equal(isUserRaycastSVGSource(canonical), true)
      assert.equal(canonicalUserRaycastSVG(canonical), canonical, 'Canonical artwork must remain stable on repeated child/Host admission')
      assert.equal(isUserRaycastBrowserImageSource(document, source), true, source)
      assert.equal(isUserRaycastBrowserImageSource(document, canonical), true)
    }
    assert.equal(document.body.children.length, 0, 'Validation must never insert parsed SVG into the app document')
  } finally { dom.window.close() }
})

test('SVG declared and inferred intrinsic dimensions retain the raster pixel and axis bounds', () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  try {
    for (const svg of ['<svg width="4096" height="4096"/>', '<svg width="4096" viewBox="0 0 1 1"/>', '<svg height="4096" viewBox="0 0 1 1"/>']) {
      assert.equal(isUserRaycastSVGSource(data(svg)), false)
      assert.equal(isUserRaycastBrowserImageSource(document, data(svg)), false)
    }
    const boundary = data('<svg width="2048" height="4096"/>')
    assert.equal(isUserRaycastSVGSource(boundary), true)
    assert.equal(isUserRaycastBrowserImageSource(document, boundary), true)
  } finally { dom.window.close() }
})

test('SVG view-box XML whitespace remains valid in Host and browser admission with intrinsic bounds intact', () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  try {
    for (const space of ['\t', '\n', '\r', '&#x9;', '&#xA;', '&#xD;']) {
      const source = data(`<svg width="24" viewBox="0${space}0${space}24${space}12"/>`)
      assert.equal(isUserRaycastSVGSource(source), true)
      assert.equal(isUserRaycastBrowserImageSource(document, source), true)
      assert.equal(isUserRaycastSVGSource(canonicalUserRaycastSVG(source)), true)
      const oversized = data(`<svg width="4096" viewBox="0${space}0${space}1${space}1"/>`)
      assert.equal(isUserRaycastSVGSource(oversized), false)
      assert.equal(isUserRaycastBrowserImageSource(document, oversized), false)
    }
    assert.equal(document.body.childNodes.length, 0)
  } finally { dom.window.close() }
})

test('child/Host and browser independently reject executable, external, entity, malformed and oversized vector packets', () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  try {
    for (const svg of unsafe) {
      const source = data(svg)
      assert.equal(isUserRaycastSVGSource(source), false, svg.slice(0, 200))
      assert.equal(isUserRaycastBrowserImageSource(document, source), false, svg.slice(0, 200))
      assert.throws(() => canonicalUserRaycastSVG(source))
    }
    for (const source of ['data:image/svg+xml,%xx', 'data:image/svg+xml;base64,AA==', 'data:image/svg+xml;base64,/w==', 'https://example.invalid/image.svg', 'file:///private/secret.svg']) {
      assert.equal(isUserRaycastSVGSource(source), false)
      assert.equal(isUserRaycastBrowserImageSource(document, source), false)
    }
    assert.equal(document.body.children.length, 0)
  } finally { dom.window.close() }
})

test('SVG color names resolve only in paint attributes and style values, preserving text, IDs and references', () => {
  const source = data(wrap('<title>raycast-red</title><defs><linearGradient id="raycast-red"><stop stop-color="raycast-green"/></linearGradient></defs><path id="raycast-blue" fill="raycast-red" stroke="raycast-primary-text" style="color:raycast-secondary-text;fill:url(#raycast-red) raycast-blue;stroke-width:2"/><use href="#raycast-blue" fill="url(#raycast-red)"/><text font-family="raycast-red">raycast-blue</text>'))
  const result = decodeUserRaycastSVG(canonicalUserRaycastSVG(source, palette))!
  assert.match(result, /stop-color="#040506ff"/u)
  assert.match(result, /fill="#161718ff"/u)
  assert.match(result, /stroke="#222324ff"/u)
  assert.match(result, /style="color:#252627ff;fill:url\(#raycast-red\) #010203ff;stroke-width:2"/u)
  assert.match(result, /id="raycast-blue"/u); assert.match(result, /href="#raycast-blue"/u)
  assert.match(result, /fill="url\(#raycast-red\)"/u)
  assert.match(result, /<title>raycast-red<\/title>/u)
  assert.match(result, /font-family="raycast-red">raycast-blue<\/text>/u)
  assert.match(decodeUserRaycastSVG(canonicalUserRaycastSVG(source))!, /stop-color="raycast-green"/u, 'Without a selected palette, source admission remains theme-neutral')
})

test('invalid palettes cannot introduce resources or getters and palette substitution retains SVG bounds', () => {
  let reads = 0
  const getter = { ...palette }; Object.defineProperty(getter, 'raycast-red', { enumerable: true, get() { reads++; return '#123456ff' } })
  for (const colors of [{ ...palette, extra: '#123456ff' }, { ...palette, 'raycast-red': 'url(https://example.invalid/)' }, { 'raycast-red': '#123456ff' }, getter, Object.assign(Object.create(palette), {})]) {
    assert.throws(() => canonicalUserRaycastSVG(data(wrap('<path fill="raycast-red"/>')), colors as typeof palette), /palette/iu)
  }
  assert.equal(reads, 0)
  for (const svg of unsafe) assert.throws(() => canonicalUserRaycastSVG(data(svg), palette))
  assert.equal(canonicalUserRaycastSVG(data(wrap('<rect fill="unknown-color"/>')), palette), canonicalUserRaycastSVG(data(wrap('<rect fill="unknown-color"/>'))))
})

test('palette paint replacement accepts case-insensitive local URL functions and CSS priority', () => {
  for (const url of ['url', 'URL', 'Url']) for (const priority of ['!important', '! IMPORTANT']) {
    const source = data(wrap(`<path fill="${url}(#missing) raycast-red" style="stroke:${url}('#missing') raycast-blue ${priority};fill:raycast-green ${priority}"/>`))
    const result = decodeUserRaycastSVG(canonicalUserRaycastSVG(source, palette))!
    assert.ok(result.includes(`fill="${url}(#missing) ${palette['raycast-red']}"`))
    assert.ok(result.includes(`stroke:${url}('#missing') ${palette['raycast-blue']} ${priority}`))
    assert.ok(result.includes(`fill:${palette['raycast-green']} ${priority}`))
  }
})
