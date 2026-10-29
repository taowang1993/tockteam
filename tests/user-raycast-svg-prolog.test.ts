import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRequire } from 'node:module'
import { decodeUserRaycastSVG } from '../src/user-raycast-grid-content.ts'
import { canonicalUserRaycastSVG } from '../src/user-raycast-svg.ts'
import { parseUserRaycastBrowserSVG } from '../src/user-raycast-svg-content.ts'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const { JSDOM } = require('jsdom')

const header = '<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">'
const drawing = '<svg viewBox="0 0 20 20"><rect width="20" height="20" fill="white"/></svg>'
const data = (value: string) => `data:image/svg+xml;base64,${Buffer.from(value).toString('base64')}`

test('a standard passive SVG 1.1 export header is removed before image parsing', () => {
  const input = `<?xml version="1.0" encoding="UTF-8"?>\n<!-- Exported Artwork -->\n${header}\n${drawing}`
  const decoded = decodeUserRaycastSVG(data(input))
  assert.ok(decoded)
  assert.equal(decoded.includes('<!DOCTYPE'), false)
  const canonical = decodeUserRaycastSVG(canonicalUserRaycastSVG(data(input)))!
  assert.match(canonical, /<rect /)
  assert.equal(canonical.includes('svg11.dtd'), false)
  const dom = new JSDOM('<!doctype html><html><body></body></html>')
  try {
    for (const metadata of [header, header.replaceAll('"', "'").replace('svg PUBLIC', 'svg\nPUBLIC')]) {
      const parsed = parseUserRaycastBrowserSVG(dom.window.document, data(metadata + drawing))
      assert.ok(parsed)
      assert.equal(parsed.doctype, null)
      assert.equal(parsed.documentElement.tagName, 'svg')
    }
    assert.equal(dom.window.document.body.children.length, 0)
  } finally { dom.window.close() }
})

test('only one fixed header in the prolog can be discarded; entities and external declarations remain refused', () => {
  for (const input of [header.replace('www.w3.org', 'example.test') + drawing,
    header.replace('PUBLIC', 'SYSTEM') + drawing, header.replace('SVG 1.1', 'SVG 1.0') + drawing,
    header.replace('>', ' [<!ENTITY x "value">]>') + drawing,
    '<!ENTITY x "value">' + header + drawing, header + header + drawing,
    drawing + header, `<g/>${header}${drawing}`, `<!--${header}-->${drawing}`,
    header + drawing.replace('white', '&x;')]) {
    assert.throws(() => canonicalUserRaycastSVG(data(input)), /Invalid|unsupported/)
  }
})

test('discarding passive metadata does not increase the image byte allowance', () => {
  assert.equal(decodeUserRaycastSVG(data(' '.repeat(65536) + header + drawing)), undefined)
})
