import assert from 'node:assert/strict'
import { test } from 'node:test'
import { userRaycastMenuRaster } from '../src/user-raycast-menu-raster.ts'
import { menuGIF, menuJPEG, menuRasterDimensions, menuWebP } from './fixtures/user-raycast-menu-rasters.ts'

const decode = (source: string): Buffer => Buffer.from(source.slice(source.indexOf(',') + 1), 'base64')
const u16 = (value: number): Buffer => { const bytes = Buffer.alloc(2); bytes.writeUInt16BE(value); return bytes }
const le16 = (value: number): Buffer => { const bytes = Buffer.alloc(2); bytes.writeUInt16LE(value); return bytes }

function tiff(value: number, little: boolean): Buffer {
  const bytes = Buffer.alloc(26)
  bytes.write(little ? 'II' : 'MM', 0, 'ascii')
  const w16 = (n: number, offset: number) => little ? bytes.writeUInt16LE(n, offset) : bytes.writeUInt16BE(n, offset)
  const w32 = (n: number, offset: number) => little ? bytes.writeUInt32LE(n, offset) : bytes.writeUInt32BE(n, offset)
  w16(42, 2); w32(8, 4); w16(1, 8)
  w16(0x112, 10); w16(3, 12); w32(1, 14)
  w16(value, 18); w32(0, 22)
  return bytes
}
const jpegSegment = (code: number, data: Buffer): Buffer => Buffer.concat([Buffer.from([255, code]), u16(data.length + 2), data])
function jpeg(options: { metadata?: Buffer[]; scans?: boolean; width?: number; height?: number; duplicateSOF?: boolean } = {}): Buffer {
  const width = options.width ?? 2, height = options.height ?? 2
  const sof = jpegSegment(options.scans ? 0xc2 : 0xc0, Buffer.from([8, height >> 8, height & 255, width >> 8, width & 255, 3, 1, 0x11, 0, 2, 0x11, 0, 3, 0x11, 0]))
  const sos = (components: number[]) => jpegSegment(0xda, Buffer.from([components.length, ...components.flatMap(id => [id, 0]), 0, 63, 0]))
  const scan = Buffer.from([0x21, 255, 0, 0x22, 255, 0xd0, 0x23])
  const parts = [Buffer.from([255, 0xd8]), ...(options.metadata ?? []), sof]
  if (options.duplicateSOF) parts.push(sof)
  if (options.scans) parts.push(sos([1]), scan, sos([2]), scan, sos([3]), scan)
  else parts.push(sos([1, 2, 3]), scan)
  parts.push(Buffer.from([255, 0xd9]))
  return Buffer.concat(parts)
}

function gifFrame(options: { x?: number; y?: number; width?: number; height?: number; localPalette?: boolean; transparent?: number } = {}): Buffer {
  const x = options.x ?? 0, y = options.y ?? 0, width = options.width ?? 2, height = options.height ?? 2
  const control = options.transparent === undefined ? [] : [Buffer.from([0x21, 0xf9, 4, 1, 0, 0, options.transparent, 0])]
  const descriptor = Buffer.alloc(10)
  descriptor[0] = 0x2c; descriptor.writeUInt16LE(x, 1); descriptor.writeUInt16LE(y, 3)
  descriptor.writeUInt16LE(width, 5); descriptor.writeUInt16LE(height, 7); descriptor[9] = options.localPalette ? 0x80 : 0
  const palette = options.localPalette ? Buffer.from([0, 0, 0, 255, 255, 255]) : Buffer.alloc(0)
  return Buffer.concat([...control, descriptor, palette, Buffer.from([2, 2, 0x44, 0x01, 0])])
}
function gif(width: number, height: number, frames: Buffer[], extensions: Buffer[] = []): Buffer {
  const header = Buffer.from('GIF89a', 'ascii'), screen = Buffer.alloc(7)
  screen.writeUInt16LE(width, 0); screen.writeUInt16LE(height, 2); screen[4] = 0x80
  return Buffer.concat([header, screen, Buffer.from([255, 0, 0, 0, 255, 0]), ...extensions, ...frames, Buffer.from([0x3b])])
}
const gifComment = (text = 'private metadata'): Buffer => Buffer.from([0x21, 0xfe, text.length, ...Buffer.from(text), 0])

test('GIF background indices stay inside a declared global palette', () => {
  const bytes = gif(2, 2, [gifFrame()]); bytes[11] = 255
  assert.equal(userRaycastMenuRaster(bytes, 'image/gif'), undefined)
})

test('GIF text graphics have bounded canvas geometry and count toward decode work', () => {
  const text = (width: number): Buffer => {
    const fields = Buffer.alloc(12); fields.writeUInt16LE(width, 4); fields.writeUInt16LE(2, 6); fields[8] = fields[9] = 1; fields[11] = 1
    return Buffer.concat([Buffer.from([0x21, 1, 12]), fields, Buffer.from([1, 88, 0])])
  }
  assert.equal(userRaycastMenuRaster(gif(2, 2, [gifFrame()], [text(65535)]), 'image/gif'), undefined)
  assert.equal(userRaycastMenuRaster(gif(2, 2, [gifFrame()], [text(2)]), 'image/gif')!.frames, 2)
})

function riffChunk(kind: string, data: Buffer): Buffer {
  const chunk = Buffer.alloc(8 + data.length + (data.length & 1)); chunk.write(kind, 0, 'ascii'); chunk.writeUInt32LE(data.length, 4); data.copy(chunk, 8); return chunk
}
function webp(chunks: Buffer[]): Buffer {
  const body = Buffer.concat([Buffer.from('WEBP'), ...chunks]), head = Buffer.alloc(8)
  head.write('RIFF'); head.writeUInt32LE(body.length, 4); return Buffer.concat([head, body])
}
function vp8l(width: number, height: number): Buffer {
  const data = Buffer.alloc(5); data[0] = 0x2f; data.writeUInt32LE((width - 1) | ((height - 1) << 14), 1); return riffChunk('VP8L', data)
}
function vp8(width: number, height: number): Buffer {
  const data = Buffer.alloc(10); data[3] = 0x9d; data[4] = 1; data[5] = 0x2a; data.writeUInt16LE(width, 6); data.writeUInt16LE(height, 8); return riffChunk('VP8 ', data)
}
function vp8x(width: number, height: number, flags = 0): Buffer {
  const data = Buffer.alloc(10); data[0] = flags; data.writeUIntLE(width - 1, 4, 3); data.writeUIntLE(height - 1, 7, 3); return riffChunk('VP8X', data)
}
function animFrame(x: number, y: number, width: number, height: number): Buffer {
  const fields = Buffer.alloc(16); fields.writeUIntLE(x / 2, 0, 3); fields.writeUIntLE(y / 2, 3, 3)
  fields.writeUIntLE(width - 1, 6, 3); fields.writeUIntLE(height - 1, 9, 3)
  return riffChunk('ANMF', Buffer.concat([fields, vp8l(width, height)]))
}

test('WebP animation permits bounded unknown frame extensions without forwarding them to a decoder', () => {
  const fields = Buffer.alloc(16); fields.writeUIntLE(1, 6, 3); fields.writeUIntLE(1, 9, 3)
  const image = decode(menuWebP).subarray(12), extension = riffChunk('zzzz', Buffer.from('private frame metadata'))
  const bytes = webp([vp8x(2, 2, 2), riffChunk('ANIM', Buffer.alloc(6)), riffChunk('ANMF', Buffer.concat([fields, image, extension]))])
  const parsed = userRaycastMenuRaster(bytes, 'image/webp')
  assert.ok(parsed)
  assert.equal(parsed.frames, 1)
  assert.equal(parsed.bytes.includes(Buffer.from('private frame metadata')), false)
})

test('generated JPEG, GIF and WebP fixtures have bounded dimensions and canonical data survives parsing', () => {
  assert.deepEqual(menuRasterDimensions, { width: 2, height: 2 })
  for (const [source, mime] of [[menuJPEG, 'image/jpeg'], [menuGIF, 'image/gif'], [menuWebP, 'image/webp']] as const) {
    const input = decode(source), parsed = userRaycastMenuRaster(input, mime)
    assert.ok(parsed, `${mime} fixture must parse`)
    assert.equal(parsed.width, 2); assert.equal(parsed.height, 2); assert.equal(parsed.frames, 1); assert.equal(parsed.orientation, 1)
    assert.ok(parsed.bytes.length <= input.length)
    assert.ok(userRaycastMenuRaster(parsed.bytes, mime), 'canonical output remains structurally valid')
    assert.equal(userRaycastMenuRaster(input, 'image/png'), undefined)
  }
  assert.equal(userRaycastMenuRaster(Buffer.alloc(65537), 'image/jpeg'), undefined)
})

test('binary raster signatures and chunk names retain all eight bits', () => {
  for (const [source, mime, positions] of [[menuGIF, 'image/gif', [0, 3, 5]], [menuWebP, 'image/webp', [0, 8, 12]]] as const) {
    for (const offset of positions) {
      const bytes = decode(source); bytes[offset] = bytes[offset]! | 0x80
      assert.equal(userRaycastMenuRaster(bytes, mime), undefined, `${mime} high-bit signature at ${offset}`)
    }
  }
  const metadata = tiff(8, true); metadata[0] = metadata[0]! | 0x80
  assert.equal(userRaycastMenuRaster(jpeg({ metadata: [jpegSegment(0xe1, Buffer.concat([Buffer.from('Exif\0\0'), metadata]))] }), 'image/jpeg')?.orientation, 1)
})

test('JPEG strips APP and comment metadata, preserves baseline/progressive scans, stuffing, and restart markers', () => {
  const adobe = jpegSegment(0xee, Buffer.from([65, 100, 111, 98, 101, 0, 100, 0, 0, 0, 0, 0]))
  for (const scans of [false, true]) {
    const input = jpeg({ scans, metadata: [jpegSegment(0xe0, Buffer.from('JFIF')), jpegSegment(0xe1, Buffer.concat([Buffer.from('Exif\0\0'), tiff(6, true)])), jpegSegment(0xfe, Buffer.from('comment')), adobe] })
    const parsed = userRaycastMenuRaster(input, 'image/jpeg')
    assert.ok(parsed); assert.equal(parsed.width, 2); assert.equal(parsed.height, 2); assert.equal(parsed.orientation, 6)
    assert.deepEqual(parsed.bytes, jpeg({ scans, metadata: [adobe] }), 'Adobe color transform is retained while other metadata is stripped')
    assert.ok(parsed.bytes.includes(Buffer.from([255, 0, 0x22, 255, 0xd0, 0x23])))
  }
})

test('JPEG reads only inline EXIF IFD0 orientation for both TIFF byte orders and defaults malformed tags safely', () => {
  for (const little of [false, true]) for (let value = 1; value <= 8; value++) {
    const bytes = jpeg({ metadata: [jpegSegment(0xe1, Buffer.concat([Buffer.from('Exif\0\0'), tiff(value, little)]))] })
    assert.equal(userRaycastMenuRaster(bytes, 'image/jpeg')?.orientation, value, `orientation ${value}, little=${little}`)
  }
  const malformed = [
    Buffer.from('II\x2a\x00\xff\xff\xff\xff'),
    Buffer.from('II\x2a\x00\x08\x00\x00\x00\x01\x00\x12\x01\x04\x00\x01\x00\x00\x00\x06\x00\x00\x00\x00\x00\x00\x00'),
  ]
  for (const value of malformed) assert.equal(userRaycastMenuRaster(jpeg({ metadata: [jpegSegment(0xe1, Buffer.concat([Buffer.from('Exif\0\0'), value]))] }), 'image/jpeg')?.orientation, 1)
  const duplicate = Buffer.alloc(38); tiff(3, true).copy(duplicate); duplicate.writeUInt16LE(2, 8)
  duplicate.writeUInt16LE(0x112, 22); duplicate.writeUInt16LE(3, 24); duplicate.writeUInt32LE(1, 26); duplicate.writeUInt16LE(7, 30)
  assert.equal(userRaycastMenuRaster(jpeg({ metadata: [jpegSegment(0xe1, Buffer.concat([Buffer.from('Exif\0\0'), duplicate]))] }), 'image/jpeg')?.orientation, 1)
})

test('JPEG rejects incomplete markers, malformed scans, duplicate frames and dimensions outside the bounded canvas', () => {
  const good = jpeg()
  const vectors = [
    good.subarray(0, good.length - 2), Buffer.concat([good.subarray(0, 2), Buffer.from([255, 0xe1, 0, 12, 1])]),
    jpeg({ duplicateSOF: true }), jpeg({ width: 257 }),
    Buffer.concat([good.subarray(0, good.length - 2), Buffer.from([255, 0xd9, 0])]),
  ]
  for (const bytes of vectors) assert.equal(userRaycastMenuRaster(bytes, 'image/jpeg'), undefined)
  const truncatedScan = Buffer.concat([good.subarray(0, good.length - 2), Buffer.from([255])])
  assert.equal(userRaycastMenuRaster(truncatedScan, 'image/jpeg'), undefined)
})

test('GIF strips loop/comment metadata while retaining canvas, transparency, palettes, and every bounded frame', () => {
  const loop = Buffer.from([0x21, 0xff, 11, ...Buffer.from('NETSCAPE2.0'), 3, 1, 0, 0, 0])
  const input = gif(4, 2, [gifFrame({ transparent: 1 }), gifFrame({ x: 2, width: 2, height: 2, localPalette: true })], [loop, gifComment()])
  const parsed = userRaycastMenuRaster(input, 'image/gif')
  assert.ok(parsed); assert.equal(parsed.width, 4); assert.equal(parsed.height, 2); assert.equal(parsed.frames, 2)
  assert.ok(!parsed.bytes.includes(Buffer.from('NETSCAPE2.0'))); assert.ok(!parsed.bytes.includes(Buffer.from('private metadata')))
  assert.ok(parsed.bytes.includes(Buffer.from([0x21, 0xf9, 4, 1, 0, 0, 1, 0])), 'transparency control is retained')
  assert.ok(userRaycastMenuRaster(parsed.bytes, 'image/gif'))
  assert.equal(userRaycastMenuRaster(gif(2, 2, [gifFrame({ x: 1, width: 2 })]), 'image/gif'), undefined)
  assert.equal(userRaycastMenuRaster(gif(2, 2, Array.from({ length: 129 }, () => gifFrame())), 'image/gif'), undefined)
})

test('GIF rejects bad subblocks, absent trailer, invalid palette references, and malformed frame geometry', () => {
  const good = gif(2, 2, [gifFrame()])
  assert.equal(userRaycastMenuRaster(good.subarray(0, good.length - 1), 'image/gif'), undefined)
  const malformed = Buffer.from(good); malformed[malformed.length - 2] = 0xff
  assert.equal(userRaycastMenuRaster(malformed, 'image/gif'), undefined)
  const noGlobalPalette = Buffer.from(good); noGlobalPalette[10] = 0
  assert.equal(userRaycastMenuRaster(noGlobalPalette, 'image/gif'), undefined)
  assert.equal(userRaycastMenuRaster(gif(0, 2, [gifFrame()]), 'image/gif'), undefined)
})

test('WebP strips metadata and orientation chunks while preserving lossless/lossy image data and animation frames', () => {
  const staticInput = webp([vp8x(2, 2, 0x2c), riffChunk('ICCP', Buffer.from([1, 2, 3])), riffChunk('EXIF', tiff(8, false)), vp8l(2, 2)])
  const staticResult = userRaycastMenuRaster(staticInput, 'image/webp')
  assert.ok(staticResult); assert.equal(staticResult.width, 2); assert.equal(staticResult.height, 2); assert.equal(staticResult.frames, 1); assert.equal(staticResult.orientation, 8)
  assert.ok(!staticResult.bytes.includes(Buffer.from('ICCP'))); assert.ok(!staticResult.bytes.includes(Buffer.from('EXIF')))
  assert.equal(staticResult.bytes[20], 0, 'metadata flags are cleared from canonical VP8X')
  assert.ok(userRaycastMenuRaster(webp([vp8(2, 2)]), 'image/webp'), 'bounded lossy VP8 framing is accepted without claiming bitstream decode')

  const animation = webp([vp8x(4, 2, 2), riffChunk('ANIM', Buffer.alloc(6)), animFrame(0, 0, 2, 2), animFrame(2, 0, 2, 2)])
  const result = userRaycastMenuRaster(animation, 'image/webp')
  assert.ok(result); assert.equal(result.width, 4); assert.equal(result.height, 2); assert.equal(result.frames, 2)
  assert.equal(userRaycastMenuRaster(result.bytes, 'image/webp')?.frames, 2, 'canonical animation retains all frames and canvas')
})

test('WebP rejects malformed RIFF chunks, duplicate headers, invalid animation frames, and chunks outside canvas', () => {
  const good = webp([vp8x(2, 2), vp8l(2, 2)])
  assert.equal(userRaycastMenuRaster(good.subarray(0, good.length - 1), 'image/webp'), undefined)
  assert.equal(userRaycastMenuRaster(webp([vp8x(2, 2), vp8x(2, 2), vp8l(2, 2)]), 'image/webp'), undefined)
  assert.equal(userRaycastMenuRaster(webp([vp8x(2, 2, 2), riffChunk('ANIM', Buffer.alloc(6)), animFrame(2, 0, 2, 2)]), 'image/webp'), undefined)
  const badPadding = webp([riffChunk('JUNK', Buffer.from([7])), vp8l(2, 2)]); badPadding[21] = 1
  assert.equal(userRaycastMenuRaster(badPadding, 'image/webp'), undefined)
  assert.equal(userRaycastMenuRaster(webp([riffChunk('VP8L', Buffer.from([0, 0, 0, 0, 0]))]), 'image/webp'), undefined)
})
