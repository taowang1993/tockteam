import assert from 'node:assert/strict'
import { deflateSync, crc32 } from 'node:zlib'
import { test } from 'node:test'
import { createUserRaycastMenuArtwork } from '../src/user-raycast-menu-artwork.ts'
import { fileIconPNG } from './fixtures/user-raycast-file-icon.ts'
import { isUserRaycastMenuTree } from '../src/user-raycast-menu.ts'
import { userRaycastMenuRaster } from '../src/user-raycast-menu-raster.ts'
import { menuGIF } from './fixtures/user-raycast-menu-rasters.ts'
import { userRaycastSVGModel } from '../src/user-raycast-svg-model.ts'
import { userRaycastImageThemePalette } from '../src/user-raycast-image-tint.ts'

type Chunk = Readonly<{ type: string; data: Buffer }>
const chunk = (type: string, data: Buffer): Buffer => {
  const value = Buffer.alloc(data.length + 12)
  value.writeUInt32BE(data.length, 0); value.write(type, 4); data.copy(value, 8)
  value.writeUInt32BE(crc32(value.subarray(4, value.length - 4)), value.length - 4)
  return value
}
function rasterPNG(width: number, height: number, options: { colorType?: 2 | 6; before?: readonly Chunk[]; after?: readonly Chunk[]; noise?: boolean } = {}): string {
  const colorType = options.colorType ?? 6, channels = colorType === 6 ? 4 : 3
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = colorType
  const raw = Buffer.alloc(height * (width * channels + 1))
  let state = 0x12345678
  for (let row = 0; row < height; row++) {
    const start = row * (width * channels + 1); raw[start] = 0
    if (options.noise) for (let index = start + 1; index < start + width * channels + 1; index++) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      raw[index] = state >>> 24
    }
  }
  const bytes = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header),
    ...(options.before ?? []).map(value => chunk(value.type, value.data)),
    chunk('IDAT', deflateSync(raw)),
    ...(options.after ?? []).map(value => chunk(value.type, value.data)),
    chunk('IEND', Buffer.alloc(0)),
  ])
  return `data:image/png;base64,${bytes.toString('base64')}`
}
const decodedChunks = (dataURI: string): string[] => {
  const match = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/u.exec(dataURI)
  assert.ok(match, 'projected artwork retains its MIME-bearing PNG data URI')
  const bytes = Buffer.from(match[1]!, 'base64'), result: string[] = []
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const size = bytes.readUInt32BE(offset)
    result.push(bytes.toString('ascii', offset + 4, offset + 8))
    offset += size + 12
  }
  return result
}

test('SVG artwork preserves leading BOM text through bounded private character units', () => {
  const source = 'data:image/svg+xml;base64,' + Buffer.from('<svg><text>&#xFEFF;A</text></svg>').toString('base64')
  const output = createUserRaycastMenuArtwork()({ iconLight: source })!
  assert.ok(output.light)
  const wire = Buffer.from(output.light.split(',')[1]!, 'base64').toString('utf8')
  assert.equal(wire.includes('\ufeff'), false, 'literal BOM bytes cannot be consumed as a UTF8 signature by Foundation')
  assert.equal(JSON.parse(wire).version, 2)
  assert.deepEqual(JSON.parse(wire).nodes[1].children, [{ utf16: [0xfeff, 65] }])
  assert.equal(JSON.parse(wire).work.text, 4)
})

test('private SVG character units distinguish literal escape text and preserve every appearance', () => {
  const svg = (text: string) => 'data:image/svg+xml;base64,' + Buffer.from(`<svg><text>${text}</text></svg>`).toString('base64')
  const bom = svg('&#xFEFF;A'), literal = svg('\\ufeffA')
  const output = createUserRaycastMenuArtwork()({ iconLight: bom, iconDark: bom, iconFallbackLight: bom, iconFallbackDark: literal })!
  for (const key of ['light', 'dark', 'fallbackLight'] as const) {
    const model = JSON.parse(Buffer.from(output[key].split(',')[1]!, 'base64').toString('utf8'))
    assert.equal(model.version, 2); assert.deepEqual(model.nodes[1].children, [{ utf16: [0xfeff,65] }]); assert.equal(model.work.text, 4)
  }
  const unchanged = JSON.parse(Buffer.from(output.fallbackDark.split(',')[1]!, 'base64').toString('utf8'))
  assert.equal(unchanged.version, 1); assert.deepEqual(unchanged.nodes[1].children, ['\\ufeffA'])
})

test('private SVG wire checks the exact byte limit after character-unit encoding', () => {
  const svg = (text: string) => 'data:image/svg+xml;base64,' + Buffer.from(`<svg><text>${text}</text></svg>`).toString('base64')
  const prefix = '\ufeff'.repeat(8000)
  const base = createUserRaycastMenuArtwork()({ iconLight: svg(prefix) })!.light
  const gap = 65536 - Buffer.from(base.split(',')[1]!, 'base64').length
  const tabs = gap % 3 === 0 ? 3 : gap % 3 === 1 ? 2 : 1
  const padding = (gap - tabs * 2) / 3
  assert.ok(Number.isInteger(padding) && padding >= 0)
  const exact = prefix + 'A'.repeat(padding) + '\t'.repeat(tabs)
  const accepted = createUserRaycastMenuArtwork()({ iconLight: svg(exact), iconDark: fileIconPNG })!
  assert.equal(Buffer.from(accepted.light.split(',')[1]!, 'base64').length, 65536)
  assert.equal(accepted.dark, fileIconPNG)
  // Changing the final unit9 to unit10 grows only its numeric wire spelling.
  const over = exact.slice(0,-1) + '\n'
  const raw = userRaycastSVGModel(svg(over))
  const wire = JSON.stringify({ ...raw, version: 2, nodes: [raw.nodes[0], { ...raw.nodes[1], children: [{ utf16: Array.from({ length: over.length }, (_,i) => over.charCodeAt(i)) }] }] })
  assert.equal(Buffer.byteLength(wire), 65537)
  const refused = createUserRaycastMenuArtwork()({ iconLight: svg(over), iconDark: fileIconPNG })!
  assert.equal(refused.light, ''); assert.equal(refused.dark, fileIconPNG)
})

test('menu artwork returns MIME-bearing static PNGs and canonical tint, mask, and template metadata', () => {
  const projector = createUserRaycastMenuArtwork()
  const dark = rasterPNG(1, 1), fallbackLight = rasterPNG(2, 1), fallbackDark = rasterPNG(1, 2)
  const output = projector({
    iconLight: fileIconPNG, iconDark: dark, iconFallbackLight: fallbackLight, iconFallbackDark: fallbackDark,
    iconRenderingLight: 'template', iconRenderingDark: 'template', iconFallbackRenderingLight: 'template', iconFallbackRenderingDark: 'template',
    iconTintLight: '#f008', iconTintDark: '#1234',
    iconTintAdjustContrast: false, iconMask: 'circle',
  })
  assert.ok(output)
  assert.equal(output.light, fileIconPNG); assert.equal(output.dark, dark)
  assert.equal(output.fallbackLight, fallbackLight)
  assert.equal(output.fallbackDark, fallbackDark)
  assert.equal(output.templateLight, true); assert.equal(output.templateDark, true)
  assert.equal(output.fallbackTemplateLight, true); assert.equal(output.fallbackTemplateDark, true)
  assert.deepEqual([output.orientationLight, output.orientationDark, output.fallbackOrientationLight, output.fallbackOrientationDark], [1, 1, 1, 1])
  assert.equal(output.tintLight, '#ff000088'); assert.equal(output.tintDark, '#11223344'); assert.equal(output.mask, 'circle')
  assert.ok(Object.isFrozen(output))
  assert.equal(projector({ title: 'No artwork' }), null)
})

test('menu artwork strips ancillary metadata and animation chunks before native decoding', () => {
  const iccp = Buffer.concat([Buffer.from('Profile\0\0'), deflateSync(Buffer.from('private profile metadata'))])
  const actl = Buffer.alloc(8); actl.writeUInt32BE(1, 0); actl.writeUInt32BE(0, 4)
  const fctl = Buffer.alloc(26); fctl.writeUInt32BE(0, 0); fctl.writeUInt32BE(64, 4); fctl.writeUInt32BE(64, 8); fctl.writeUInt16BE(1, 20); fctl.writeUInt16BE(10, 22)
  const source = rasterPNG(64, 64, { before: [
    { type: 'tEXt', data: Buffer.from('Comment\0private metadata') }, { type: 'iCCP', data: iccp },
    { type: 'acTL', data: actl }, { type: 'fcTL', data: fctl },
  ] })
  const result = createUserRaycastMenuArtwork()({ iconLight: source, iconDark: source })
  assert.ok(result)
  assert.deepEqual(decodedChunks(result.light), ['IHDR', 'IDAT', 'IEND'])
  assert.deepEqual(decodedChunks(result.dark), ['IHDR', 'IDAT', 'IEND'])
  assert.equal(result.light, result.dark)
  assert.ok(!result.light.includes('private'))
})

test('bad PNG resources fail independently while valid siblings keep their artwork', () => {
  const good = rasterPNG(2, 2), crcBad = Buffer.from(good.slice('data:image/png;base64,'.length), 'base64')
  crcBad[crcBad.length - 5] = crcBad[crcBad.length - 5]! ^ 1
  const tooLarge = rasterPNG(257, 1)
  const truncated = good.slice(0, -12)
  const cases = [
    { value: 'data:image/svg+xml;base64,' + Buffer.from('<svg><script/></svg>').toString('base64'), label: 'active SVG' },
    { value: `data:image/png;base64,${crcBad.toString('base64')}`, label: 'CRC mismatch' },
    { value: tooLarge, label: 'oversized dimensions' },
    { value: truncated, label: 'truncated chunks' },
  ]
  for (const { value, label } of cases) {
    const output = createUserRaycastMenuArtwork()({ iconLight: value, iconDark: good })
    assert.ok(output, `${label} still returns a finite menu artwork descriptor`)
    assert.equal(output.light, '', `${label} is omitted independently`)
    assert.equal(output.dark, good, 'A valid counterpart remains available as a MIME-bearing data URI')
    assert.equal(output.templateLight, false)
  }
})

test('a PNG-shaped container without its header cannot reach native artwork', () => {
  const payload = Buffer.alloc(13); payload.writeUInt32BE(64, 0); payload.writeUInt32BE(64, 4)
  const source = 'data:image/png;base64,' + Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IDAT', payload), chunk('IEND', Buffer.alloc(0))]).toString('base64')
  const props = { iconLight: source, iconDark: source }
  assert.equal(isUserRaycastMenuTree({ type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props, children: [] }] }), false, 'The existing Host gate rejects the missing header')
  assert.equal(createUserRaycastMenuArtwork()(props)!.light, '', 'The private projector independently agrees with that gate')
})

test('transparency metadata is retained only in its valid single pre-IDAT form', () => {
  const transparency = Buffer.from([0, 0, 0, 0, 0, 0])
  const valid = rasterPNG(2, 2, { colorType: 2, before: [{ type: 'tRNS', data: transparency }] })
  const duplicate = rasterPNG(2, 2, { colorType: 2, before: [{ type: 'tRNS', data: transparency }, { type: 'tRNS', data: transparency }] })
  const afterData = rasterPNG(2, 2, { colorType: 2, after: [{ type: 'tRNS', data: transparency }] })
  const project = createUserRaycastMenuArtwork()
  const accepted = project({ iconLight: valid })!
  assert.deepEqual(decodedChunks(accepted.light), ['IHDR', 'tRNS', 'IDAT', 'IEND'])
  for (const malformed of [duplicate, afterData]) assert.equal(project({ iconLight: malformed })!.light, '')
})

test('one projector counts duplicate appearances against both bounded image budgets across calls', () => {
  const pixelProjector = createUserRaycastMenuArtwork(), largePixel = rasterPNG(256, 256)
  for (let call = 0; call < 4; call++) {
    const value = pixelProjector({ iconLight: largePixel, iconDark: largePixel, iconFallbackLight: largePixel, iconFallbackDark: largePixel })!
    assert.ok([value.light, value.dark, value.fallbackLight, value.fallbackDark].every(Boolean))
  }
  const overPixels = pixelProjector({ iconLight: largePixel })!
  assert.equal(overPixels.light, '', 'The cumulative decoded-pixel budget counts every repeated appearance')

  const byteProjector = createUserRaycastMenuArtwork(), sizable = rasterPNG(64, 64, { noise: true })
  let admitted = 0, returnedBytes = 0, omitted = 0
  for (let call = 0; call < 8; call++) {
    const output = byteProjector({ iconLight: sizable, iconDark: sizable })!
    for (const image of [output.light, output.dark]) {
      if (image) { admitted++; returnedBytes += image.length } else omitted++
    }
  }
  assert.ok(admitted > 0 && omitted > 0)
  assert.ok(returnedBytes <= 256 * 1024)
})

test('animated raster work counts every logical canvas before choosing optional menu artwork', () => {
  const value = userRaycastMenuRaster(Buffer.from(menuGIF.split(',')[1]!, 'base64'), 'image/gif')!
  const tableEnd = 13 + 3 * (1 << ((value.bytes[10]! & 7) + 1)), header = Buffer.from(value.bytes.subarray(0, tableEnd))
  header.writeUInt16LE(256, 6); header.writeUInt16LE(256, 8)
  const frame = value.bytes.subarray(tableEnd, value.bytes.length - 1)
  const animated = (frames: number): string => 'data:image/gif;base64,' + Buffer.concat([header, ...Array.from({ length: frames }, () => frame), Buffer.from([0x3b])]).toString('base64')
  const admitted = createUserRaycastMenuArtwork()({ iconLight: animated(15), iconDark: fileIconPNG, iconFallbackLight: fileIconPNG, iconFallbackDark: fileIconPNG })!
  assert.match(admitted.light, /^data:image\/gif;base64,/)
  assert.equal(admitted.dark, fileIconPNG)
  const exhausted = createUserRaycastMenuArtwork()({ iconLight: animated(16), iconDark: fileIconPNG })!
  assert.match(exhausted.light, /^data:image\/gif;base64,/)
  assert.equal(exhausted.dark, '', 'The retained sixteen-frame canvas already consumes the pixel allowance')
  const omitted = createUserRaycastMenuArtwork()({ iconLight: animated(17), iconDark: fileIconPNG })!
  assert.equal(omitted.light, '', 'A single image cannot exceed the aggregate decoded work allowance')
  assert.equal(omitted.dark, fileIconPNG, 'A rejected optional image does not consume the valid counterpart budget')
})

const svg = (xml: string): string => `data:image/svg+xml;base64,${Buffer.from(xml).toString('base64')}`
const drawingPrefix = 'data:application/vnd.tockteam.svg+json;base64,'
test('menu SVG artwork preserves all four themed drawing models and outer image policy', () => {
  const source = svg('<svg viewBox="0 0 24 24"><path fill="raycast-primary-text" d="M0 0h24v24z"/></svg>')
  const props = { iconLight: source, iconDark: source, iconFallbackLight: source, iconFallbackDark: source,
    iconRenderingLight: 'template', iconFallbackRenderingDark: 'template', iconTintLight: '#f008', iconTintDark: '#1234', iconTintAdjustContrast: false, iconMask: 'roundedRectangle' }
  assert.equal(isUserRaycastMenuTree({ type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props, children: [] }] }), true)
  const output = createUserRaycastMenuArtwork()(props)!
  for (const key of ['light', 'dark', 'fallbackLight', 'fallbackDark'] as const) {
    assert.ok(output[key].startsWith(drawingPrefix), `${key} carries closed drawing data`)
    const bytes = Buffer.from(output[key].slice(drawingPrefix.length), 'base64')
    assert.ok(bytes.length <= 65536)
    const mode = key === 'light' || key === 'fallbackLight' ? 'light' : 'dark'
    assert.deepEqual(JSON.parse(bytes.toString()), userRaycastSVGModel(source, userRaycastImageThemePalette({ mode, skinId: null, revision: 1 })))
    assert.ok(!bytes.includes(Buffer.from('<svg')))
  }
  assert.notEqual(output.light, output.dark)
  assert.equal(output.light, output.fallbackLight); assert.equal(output.dark, output.fallbackDark)
  assert.deepEqual([output.templateLight, output.templateDark, output.fallbackTemplateLight, output.fallbackTemplateDark], [true, false, false, true])
  assert.deepEqual([output.orientationLight, output.orientationDark, output.fallbackOrientationLight, output.fallbackOrientationDark], [1, 1, 1, 1])
  assert.equal(output.tintLight, '#ff000088'); assert.equal(output.tintDark, '#11223344'); assert.equal(output.mask, 'roundedRectangle')
  assert.equal(isUserRaycastMenuTree({ type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props: { iconLight: output.light }, children: [] }] }), false, 'Private drawing data is never admitted as an extension resource')
})

test('SVG failures and expanded work budgets preserve independently admitted siblings', () => {
  const expanded = svg(`<svg><defs><g id="part"><image href="${fileIconPNG}" width="1" height="1"/></g></defs>${'<use href="#part"/>'.repeat(32)}</svg>`)
  const cost = userRaycastSVGModel(expanded).work.pixels, project = createUserRaycastMenuArtwork()
  const count = Math.floor((1024 * 1024) / cost)
  for (let index = 0; index < count; index++) assert.ok(project({ iconLight: expanded })!.light.startsWith(drawingPrefix))
  const limited = project({ iconLight: expanded, iconDark: fileIconPNG })!
  assert.equal(limited.light, '', 'Per-instance embedded-image work consumes the projection allowance')
  assert.equal(limited.dark, fileIconPNG, 'Rejected SVG does not charge the remaining pixel or byte allowance')
  const derivedLarge = svg('<svg>' + `<path d="M0 0${'l.001 .002'.repeat(390)}"/>`.repeat(16) + '</svg>')
  for (const invalid of [svg('<svg><script/></svg>'), svg('<svg><use id="loop" href="#loop"/></svg>'), derivedLarge,
    drawingPrefix + Buffer.from('{}').toString('base64'), 'data:image/svg+xml;base64,not-canonical', svg('<svg><path d="bad"/></svg>')]) {
    const result = createUserRaycastMenuArtwork()({ iconLight: invalid, iconDark: fileIconPNG, iconRenderingLight: 'template' })!
    assert.equal(result.light, ''); assert.equal(result.templateLight, false); assert.equal(result.dark, fileIconPNG)
  }
  assert.ok(createUserRaycastMenuArtwork()({ iconLight: svg('<svg/>') })!.light.startsWith(drawingPrefix), 'A passive empty SVG remains valid empty artwork')
})

test('SVG derived bytes share the existing cumulative artwork allowance with raster data', () => {
  const source = svg('<svg><text>' + 'A'.repeat(40000) + '</text></svg>'), project = createUserRaycastMenuArtwork()
  let encodedBytes = 0, admitted = 0, rejected = 0
  for (let index = 0; index < 8; index++) {
    const result = project({ iconLight: source, iconDark: fileIconPNG })!
    for (const value of [result.light, result.dark]) { encodedBytes += value.length; if (value) admitted++; else rejected++ }
  }
  assert.ok(admitted > 0 && rejected > 0); assert.ok(encodedBytes <= 256 * 1024)
})
