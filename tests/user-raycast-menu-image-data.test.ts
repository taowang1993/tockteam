import assert from 'node:assert/strict'
import { deflateSync, crc32 } from 'node:zlib'
import { test } from 'node:test'
import { userRaycastMenuImageData } from '../src/user-raycast-menu-image-data.ts'
import { userRaycastMenuRaster } from '../src/user-raycast-menu-raster.ts'
import { menuGIF, menuJPEG, menuWebP } from './fixtures/user-raycast-menu-rasters.ts'

const decode = (value: string): Buffer => Buffer.from(value.slice(value.indexOf(',') + 1), 'base64')
const chunk = (type: string, data: Buffer): Buffer => {
  const value = Buffer.alloc(data.length + 12)
  value.writeUInt32BE(data.length, 0); value.write(type, 4); data.copy(value, 8)
  value.writeUInt32BE(crc32(value.subarray(4, value.length - 4)), value.length - 4)
  return value
}
function png(width: number, height = 1): string {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6
  const raw = Buffer.alloc(height * (width * 4 + 1))
  return `data:image/png;base64,${Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]).toString('base64')}`
}
function widerJPEG(width: number): Buffer {
  const bytes = decode(menuJPEG), marker = bytes.indexOf(Buffer.from([0xff, 0xc0]))
  assert.ok(marker > 0, 'fixture has a baseline JPEG frame header')
  bytes.writeUInt16BE(width, marker + 7)
  return bytes
}
function widerGIF(width: number): Buffer {
  const bytes = decode(menuGIF)
  bytes.writeUInt16LE(width, 6)
  return bytes
}
function widerWebP(width: number): Buffer {
  const bytes = decode(menuWebP), marker = bytes.indexOf(Buffer.from('VP8L'))
  assert.ok(marker > 0, 'fixture has a lossless WebP image chunk')
  const data = marker + 8, value = bytes.readUInt32LE(data + 1)
  bytes.writeUInt32LE((value & ~0x3fff) | (width - 1), data + 1)
  bytes.writeUInt32LE(bytes.length - 8, 4)
  return bytes
}
function dataURI(bytes: Buffer, mime: string): string { return `data:${mime};base64,${bytes.toString('base64')}` }

test('menu image defaults retain the 256-pixel raster limit while SVG callers can opt into 4096', () => {
  const wide: [Buffer, string, string][] = [
    [widerJPEG(4096), 'image/jpeg', dataURI(widerJPEG(4096), 'image/jpeg')],
    [widerGIF(4096), 'image/gif', dataURI(widerGIF(4096), 'image/gif')],
    [widerWebP(4096), 'image/webp', dataURI(widerWebP(4096), 'image/webp')],
  ]
  for (const [bytes, mime, source] of wide) {
    assert.equal(userRaycastMenuRaster(bytes, mime), undefined, `${mime} uses the default limit`)
    assert.equal(userRaycastMenuImageData(source), undefined, `${mime} image data uses the default limit`)
    const raster = userRaycastMenuRaster(bytes, mime, 4096)
    const image = userRaycastMenuImageData(source, 4096)
    assert.ok(raster, `${mime} declared dimensions reach the opt-in raster limit`)
    assert.ok(image, `${mime} declared dimensions reach the opt-in image-data limit`)
    assert.equal(raster.width, 4096); assert.equal(image.pixels, 4096 * 2)
  }
})

test('PNG image data accepts the explicit 4096 side limit and rejects values beyond it', () => {
  for (const width of [257, 4096]) {
    const source = png(width)
    assert.equal(userRaycastMenuImageData(source), undefined, `${width} remains outside the default limit`)
    const value = userRaycastMenuImageData(source, 4096)
    assert.ok(value, `${width} is admitted with the SVG dimension limit`)
    assert.equal(value.pixels, width)
  }
  assert.equal(userRaycastMenuImageData(png(4097), 4096), undefined)
  assert.equal(userRaycastMenuImageData(png(1, 4097), 4096), undefined)
})

test('image data and raster helpers reject unsupported dimension options and malformed sources', () => {
  const small = png(2), bytes = decode(small)
  assert.equal(userRaycastMenuImageData(small, 512 as 256 | 4096), undefined)
  assert.equal(userRaycastMenuRaster(decode(menuJPEG), 'image/jpeg', 512 as 256 | 4096), undefined)
  const badCRC = Buffer.from(bytes); badCRC[badCRC.length - 5] = badCRC[badCRC.length - 5]! ^ 1
  assert.equal(userRaycastMenuImageData(dataURI(badCRC, 'image/png'), 4096), undefined)
  assert.equal(userRaycastMenuImageData(`data:image/jpeg;base64,${Buffer.alloc(65537).toString('base64')}`, 4096), undefined)
  const base64 = bytes.toString('base64'), pad = base64.endsWith('==') ? 3 : base64.endsWith('=') ? 2 : -1
  assert.ok(pad > 0, 'PNG test fixture has unused base64 padding bits')
  const index = base64.length - pad, alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  const original = alphabet.indexOf(base64[index]!)
  const noncanonical = base64.slice(0, index) + alphabet[original | 1] + base64.slice(index + 1)
  assert.equal(Buffer.from(noncanonical, 'base64').compare(bytes), 0)
  assert.equal(userRaycastMenuImageData(`data:image/png;base64,${noncanonical}`, 4096), undefined)
})
