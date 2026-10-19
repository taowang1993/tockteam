import assert from 'node:assert/strict'
import { test } from 'node:test'
import { userRaycastSVGModel } from '../src/user-raycast-svg-model.ts'
import { fileIconPNG } from './fixtures/user-raycast-file-icon.ts'
import { crc32, deflateSync } from 'node:zlib'
import { userRaycastImageThemePalette } from '../src/user-raycast-image-tint.ts'
import { userRaycastEmojiSVG } from '../src/user-raycast-image-emoji.ts'

const data = (xml: string): string => `data:image/svg+xml;base64,${Buffer.from(xml).toString('base64')}`
test('SVG drawing data preserves shape lengths, transforms and viewport clipping inputs without raw markup', () => {
  const model = userRaycastSVGModel(data('<svg viewBox="0 0 24 12" preserveAspectRatio="xMaxYMin slice"><rect x="10%" y="2em" width="12" height="6" rx="2" transform="translate(2 3)" fill="red"/><path d="M0 0h4v2z"/></svg>'))
  assert.equal(model.version, 1)
  assert.deepEqual(model.nodes[0]!.viewBox, [0, 0, 24, 12])
  assert.deepEqual(model.nodes[0]!.aspect, [1, 0, 1])
  assert.deepEqual(model.nodes[0]!.children, [1, 2])
  assert.deepEqual(model.nodes[1]!.lengths, { x: [[10, '%']], y: [[2, 'em']], width: [[12, 'px']], height: [[6, 'px']], rx: [[2, 'px']] })
  assert.deepEqual(model.nodes[1]!.transform, [1, 0, 0, 1, 2, 3])
  assert.deepEqual(model.nodes[1]!.style, { fill: '#ff0000ff' })
  assert.deepEqual(model.nodes[2]!.path, [[0, 0, 0], [1, 4, 0], [1, 4, 2], [3]])
  assert.deepEqual(model.work, { nodes: 3, commands: 4, text: 0, offscreen: 0, pixels: 1024 })
  assert.ok(Object.isFrozen(model) && Object.isFrozen(model.nodes) && model.nodes.every(Object.isFrozen))
  assert.ok(!JSON.stringify(model).includes('<svg'))
})

test('SVG drawing data resolves local graphics, gradients, clips and masks to typed indices', () => {
  const model = userRaycastSVGModel(data(`<svg><defs>
    <linearGradient id="paint" x2="100%" gradientUnits="objectBoundingBox" gradientTransform="translate(.2 .3)"><stop offset="-20%" stop-color="red"/><stop offset="50%" stop-color="blue"/></linearGradient>
    <radialGradient cx="50%" cy="50%" r="75%"/>
    <clipPath id="clip" clipPathUnits="objectBoundingBox"><rect width="1" height="1"/></clipPath>
    <mask id="mask" maskUnits="userSpaceOnUse" maskContentUnits="objectBoundingBox" x="-10%" width="120%"><use href="#part"/></mask>
    <symbol id="part" viewBox="0 0 2 3"><circle r="1"/></symbol>
    </defs><g fill="url(#paint) red" clip-path="url(#clip)" mask="url(#mask)"><use href="#part" x="2" width="10" height="20"/></g>
    <rect fill="url(#clip) blue" stroke="url(#missing) currentColor" clip-path="url(#paint)"/><use href="#missing"/></svg>`))
  const { nodes } = model, gradient = nodes.findIndex(node => node.kind === 'linearGradient'), clip = nodes.findIndex(node => node.kind === 'clipPath'), mask = nodes.findIndex(node => node.kind === 'mask'), part = nodes.findIndex(node => node.kind === 'symbol')
  const group = nodes.find(node => node.kind === 'g')!
  assert.deepEqual(group.style, { fill: { ref: gradient, fallback: '#ff0000ff' }, 'clip-path': { ref: clip }, mask: { ref: mask } })
  assert.equal(nodes[gradient]!.units, 'objectBoundingBox')
  assert.deepEqual(nodes[gradient]!.gradientTransform, [1, 0, 0, 1, .2, .3])
  assert.deepEqual(nodes.filter(node => node.kind === 'stop').map(node => node.offset), [0, .5])
  assert.equal(nodes[mask]!.units, 'userSpaceOnUse'); assert.equal(nodes[mask]!.contentUnits, 'objectBoundingBox')
  assert.equal(nodes[clip]!.units, 'objectBoundingBox')
  assert.deepEqual(nodes.filter(node => node.kind === 'use').map(node => node.link), [part, part, -1])
  assert.deepEqual(nodes.at(-2)!.style, { fill: { ref: -1, fallback: '#0000ffff' }, stroke: { ref: -1, fallback: 'currentColor' }, 'clip-path': { ref: -1 } })
  assert.ok(!JSON.stringify(model).includes('url(') && !JSON.stringify(model).includes('"id"'))
})

test('SVG drawing data keeps ordered text/tspan positions and sanitized embedded raster without adding authority', () => {
  const model = userRaycastSVGModel(data(`<svg><title>Label</title><desc>Description</desc><text x="1 2em 30%" y="4" font-family="serif">A <tspan x="5" fill="blue">🙂</tspan> B</text><image href="${fileIconPNG}" x="0" y="2" width="3" height="4" preserveAspectRatio="none"/></svg>`))
  assert.deepEqual(model.nodes[3]!.children, ['A ', 4, ' B'])
  assert.deepEqual(model.nodes[3]!.lengths, { x: [[1, 'px'], [2, 'em'], [30, '%']], y: [[4, 'px']] })
  assert.deepEqual(model.nodes[4]!.children, ['🙂'])
  assert.deepEqual(model.nodes[1]!.children, []); assert.deepEqual(model.nodes[2]!.children, [])
  assert.deepEqual(model.nodes[5]!.image, { encoded: fileIconPNG, pixels: 4096, orientation: 1 })
  assert.deepEqual(model.nodes[5]!.aspect, [0, 0, 2])
  assert.equal(model.work.text, Buffer.byteLength('A 🙂 B'))
  assert.ok(Object.isFrozen(model.nodes[5]!.image))
})

test('SVG drawing work expands each use with its own inherited paint and skips unused definitions', () => {
  const model = userRaycastSVGModel(data('<svg><defs><linearGradient id="paint"><stop stop-color="red"/></linearGradient><g id="part"><path d="M0 0h1"/></g><g id="unused"><use href="#unused"/></g></defs><use href="#part" fill="url(#paint)"/><use href="#part"/></svg>'))
  // root + two uses + two groups + two paths + the first instance gradient and stop
  assert.deepEqual(model.work, { nodes: 9, commands: 4, text: 0, offscreen: 0, pixels: 1024 })
  const duplicate = userRaycastSVGModel(data('<svg><defs><circle id="first"/><rect id="first"/></defs><use href="#first"/></svg>'))
  assert.equal(duplicate.nodes.at(-1)!.link, 2)
  assert.throws(() => userRaycastSVGModel(data('<svg><defs><g id="cycle"><use href="#cycle"/></g></defs><use href="#cycle"/></svg>')), /SVG drawing model/)
  assert.throws(() => userRaycastSVGModel(data('<svg><defs><mask id="cycle"><rect width="1" height="1" mask="url(#cycle)"/></mask></defs><circle r="1" mask="url(#cycle)"/></svg>')), /SVG drawing model/)
})

test('SVG drawing work charges clipping, masking, group opacity and each embedded-image instance', () => {
  const model = userRaycastSVGModel(data(`<svg><defs><clipPath id="clip"><rect width="1" height="1"/></clipPath><mask id="mask"><circle r="1" fill="white"/></mask><image id="picture" href="${fileIconPNG}" width="1" height="1"/></defs><g opacity=".5" clip-path="url(#clip)" mask="url(#mask)"><use href="#picture"/><use href="#picture"/></g></svg>`))
  assert.equal(model.work.offscreen, 4, 'One clip, two mask surfaces, one group opacity')
  assert.equal(model.work.pixels, 1024 + 4 * 1024 + 2 * 4096)
  const masks = '<mask id="mask"><circle r="1"/></mask>'
  assert.throws(() => userRaycastSVGModel(data(`<svg><defs>${masks}</defs>${'<circle r="1" mask="url(#mask)"/>'.repeat(65)}</svg>`)), /SVG drawing model/)
})

test('SVG drawing work rejects exponential references and oversized derived models deterministically', () => {
  const groups = Array.from({ length: 14 }, (_, i) => `<g id="a${i}">${i ? `<use href="#a${i - 1}"/><use href="#a${i - 1}"/>` : '<path d="M0 0h1"/>'}</g>`).join('')
  assert.throws(() => userRaycastSVGModel(data(`<svg><defs>${groups}</defs><use href="#a13"/></svg>`)), /SVG drawing model/)
  const path = 'M0 0' + 'l.001 .002'.repeat(390)
  const source = `<svg>${`<path d="${path}"/>`.repeat(16)}</svg>`
  assert.ok(Buffer.byteLength(source) < 65536)
  assert.throws(() => userRaycastSVGModel(data(source)), /SVG drawing model/)
})

test('SVG drawing model accounts for every admitted visual kind and normalizes only meaningful attributes', () => {
  const model = userRaycastSVGModel(data('<svg x="1" y="2" width="100%" height="100%"><g><rect width="2" height="3" ry=".5ex"/><circle cx="1" cy="2" r="3"/><ellipse rx="4" ry="5"/><line x1="1" y1="2" x2="3" y2="4"/><polyline points="0,0 1,2 3,4"/><polygon points="0 0 1 2 3 4"/></g><path/><linearGradient/><radialGradient/><stop/><defs/><clipPath/><mask/><use/><image/><text><tspan/></text><title/><desc/><symbol/></svg>'))
  assert.deepEqual(new Set(model.nodes.map(node => node.kind)), new Set(['svg', 'g', 'defs', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'mask', 'use', 'image', 'text', 'tspan', 'title', 'desc', 'symbol']))
  assert.deepEqual(model.nodes.find(node => node.kind === 'polyline')!.path, [[0, 0, 0], [1, 1, 2], [1, 3, 4]])
  assert.deepEqual(model.nodes.find(node => node.kind === 'polygon')!.path, [[0, 0, 0], [1, 1, 2], [1, 3, 4], [3]])
  for (const node of model.nodes) {
    if (node.lengths) { assert.ok(Object.isFrozen(node.lengths)); for (const list of Object.values(node.lengths)) assert.ok(Object.isFrozen(list) && list.every(Object.isFrozen)) }
    if (node.viewBox) assert.ok(Object.isFrozen(node.viewBox))
    if (node.aspect) assert.ok(Object.isFrozen(node.aspect))
  }
})

test('SVG drawing model fails malformed geometry and extreme view boxes before native dispatch', () => {
  for (const content of ['<path d="Mbad"/>', '<polygon points="1 2 3"/>', '<g transform="scale(1e999)"/>']) assert.throws(() => userRaycastSVGModel(data(`<svg>${content}</svg>`)), /SVG drawing model/)
  assert.throws(() => userRaycastSVGModel(data('<svg viewBox="1e100 0 24 24"/>')), /SVG drawing model/)
  const model = userRaycastSVGModel(data('<svg preserveAspectRatio="garbage"><rect width="-1" rx="bad"/><text x="1,,2"/></svg>'))
  assert.deepEqual(model.nodes[0]!.aspect, [.5, .5, 0])
  assert.equal(model.nodes[1]!.lengths, undefined); assert.equal(model.nodes[2]!.lengths, undefined)
})

test('SVG embedded raster accepts the SVG axis range while preserving instance and projection pixel bounds', () => {
  const png = (width: number, height: number): string => {
    const chunk = (name: string, data: Buffer): Buffer => {
      const result = Buffer.alloc(data.length + 12)
      result.writeUInt32BE(data.length); result.write(name, 4); data.copy(result, 8)
      result.writeUInt32BE(crc32(result.subarray(4, result.length - 4)), result.length - 4)
      return result
    }
    const header = Buffer.alloc(13)
    header.writeUInt32BE(width); header.writeUInt32BE(height, 4); header[8] = 8 // Grayscale, one byte per pixel.
    return 'data:image/png;base64,' + Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header), chunk('IDAT', deflateSync(Buffer.alloc((width + 1) * height))), chunk('IEND', Buffer.alloc(0))]).toString('base64')
  }
  const narrow = png(4096, 1), model = userRaycastSVGModel(data(`<svg><image href="${narrow}" width="4" height="1"/></svg>`))
  assert.equal(model.nodes[1]!.image?.encoded, narrow)
  assert.equal(model.work.pixels, 1024 + 4096)
  assert.throws(() => userRaycastSVGModel(data(`<svg><image href="${png(1024, 1024)}" width="1" height="1"/></svg>`)), /SVG drawing model/)
  assert.throws(() => userRaycastSVGModel(data(`<svg><defs><image id="picture" href="${png(256, 256)}" width="1" height="1"/></defs>${'<use href="#picture"/>'.repeat(16)}</svg>`)), /SVG drawing model/)
})

test('SVG drawing model keeps both appearance palettes and the owned emoji font data', () => {
  for (const mode of ['light', 'dark'] as const) {
    const palette = userRaycastImageThemePalette({ mode, skinId: null, revision: 1 })
    const model = userRaycastSVGModel(data('<svg><circle fill="raycast-red" stroke="raycast-primary-text"/></svg>'), palette)
    assert.deepEqual(model.nodes[1]!.style, { fill: palette['raycast-red'], stroke: palette['raycast-primary-text'] })
  }
  const emoji = userRaycastSVGModel(data(userRaycastEmojiSVG('🙂')!))
  assert.equal(emoji.nodes[1]!.kind, 'text'); assert.deepEqual(emoji.nodes[1]!.children, ['🙂'])
  assert.deepEqual(emoji.nodes[1]!.style?.['font-family'], [{ kind: 'family', name: 'Apple Color Emoji' }, { kind: 'family', name: 'Segoe UI Emoji' }, { kind: 'generic', name: 'sans-serif' }])
})

test('SVG resource work inherits its definition context while use instances inherit their caller context', () => {
  const model = userRaycastSVGModel(data('<svg><defs><linearGradient id="paint"><stop/></linearGradient><mask id="mask"><rect width="1" height="1"/></mask></defs><g fill="url(#paint)"><circle r="1" mask="url(#mask)"/></g></svg>'))
  assert.deepEqual(model.work, { nodes: 7, commands: 0, text: 0, offscreen: 2, pixels: 3072 })
  const inherited = userRaycastSVGModel(data('<svg><defs><linearGradient id="paint"><stop/></linearGradient><clipPath id="clip"><rect width="1" height="1"/></clipPath></defs><g fill="url(#paint)" clip-path="url(#clip)"><circle r="1" fill="unset" clip-path="inherit"/></g></svg>'))
  assert.equal(inherited.work.offscreen, 2)
  assert.equal(inherited.work.nodes, 9)
})

test('SVG work follows the presentation attribute revealed by an inline layer rollback', () => {
  const model = userRaycastSVGModel(data('<svg><defs><linearGradient id="paint"><stop/></linearGradient></defs><g fill="url(#paint)"><circle fill="blue" style="fill:revert-layer!important"/></g></svg>'))
  assert.deepEqual(model.nodes.at(-1)!.style, { fill: '#0000ffff' })
  assert.equal(model.work.nodes, 3)
})

test('SVG view boxes preserve the full XML whitespace set through admission and drawing conversion', () => {
  for (const space of ['&#x9;', '&#xA;', '&#xD;']) {
    const model = userRaycastSVGModel(data(`<svg viewBox="0${space}0${space}24${space}12"><rect width="1" height="1"/></svg>`))
    assert.deepEqual(model.nodes[0]!.viewBox, [0, 0, 24, 12])
  }
})
