import assert from 'node:assert/strict'
import { inflateSync, crc32 } from 'node:zlib'
import { test } from 'node:test'
import { createNativeArtworkFixtures } from '../scripts/raycast-native-artwork-fixtures.mjs'

const signature = Buffer.from('89504e470d0a1a0a', 'hex')

type Chunk = { type: string; data: Buffer }
function readChunks(bytes: Buffer): Chunk[] {
  assert.deepEqual(bytes.subarray(0, 8), signature)
  let offset = 8
  const chunks: Chunk[] = []
  while (offset < bytes.length) {
    assert.ok(offset + 12 <= bytes.length, 'complete PNG chunk header and CRC')
    const length = bytes.readUInt32BE(offset)
    assert.ok(length <= bytes.length - offset - 12, 'PNG chunk remains within input')
    const type = bytes.toString('ascii', offset + 4, offset + 8)
    const data = bytes.subarray(offset + 8, offset + 8 + length)
    const expectedCrc = bytes.readUInt32BE(offset + 8 + length)
    assert.equal(crc32(bytes.subarray(offset + 4, offset + 8 + length)), expectedCrc, `${type} CRC`)
    chunks.push({ type, data })
    offset += length + 12
    if (type === 'IEND') break
  }
  assert.equal(offset, bytes.length)
  return chunks
}

function decodePng(bytes: Buffer) {
  const chunks = readChunks(bytes)
  const headerChunk = chunks.find(chunk => chunk.type === 'IHDR')
  assert.ok(headerChunk)
  assert.equal(headerChunk.data.length, 13)
  const header = { width: headerChunk.data.readUInt32BE(0), height: headerChunk.data.readUInt32BE(4), depth: headerChunk.data[8], color: headerChunk.data[9] }
  assert.deepEqual(chunks.find(chunk => chunk.type === 'sRGB')?.data, Buffer.from([0]))
  assert.equal(header.depth, 8)
  assert.equal(header.color, 6)
  const imageData = chunks.filter(chunk => chunk.type === 'IDAT').map(chunk => chunk.data)
  assert.ok(imageData.length > 0)
  const rowBytes = header.width * 4
  const raw = inflateSync(Buffer.concat(imageData), { maxOutputLength: (rowBytes + 1) * header.height })
  assert.equal(raw.length, (rowBytes + 1) * header.height)
  const pixels: number[][] = []
  for (let y = 0; y < header.height; y++) {
    const row = y * (rowBytes + 1)
    assert.equal(raw[row], 0, 'PNG uses filter 0')
    for (let x = 0; x < header.width; x++) pixels.push([...raw.subarray(row + 1 + x * 4, row + 1 + x * 4 + 4)])
  }
  return { ...header, pixels }
}

test('creates the asymmetric tight PNG with the requested four quadrant colors', () => {
  const [fixture] = createNativeArtworkFixtures()
  assert.ok(fixture)
  assert.equal(fixture.id, 'asymmetric-tight')
  assert.equal(fixture.width, 12)
  assert.equal(fixture.height, 20)
  const decoded = decodePng(fixture.png)
  assert.deepEqual([decoded.width, decoded.height], [12, 20])
  const at = (x: number, y: number) => decoded.pixels[y * decoded.width + x]
  assert.deepEqual(at(2, 3), [240, 16, 32, 255])
  assert.deepEqual(at(9, 3), [16, 32, 240, 255])
  assert.deepEqual(at(2, 15), [24, 216, 48, 255])
  assert.deepEqual(at(9, 15), [240, 216, 16, 255])
})

test('creates the padded and blank fixtures with transparent zero-alpha pixels', () => {
  const fixtures = createNativeArtworkFixtures()
  assert.deepEqual(fixtures.map(({ id, width, height }) => [id, width, height]), [
    ['asymmetric-tight', 12, 20],
    ['asymmetric-padded', 30, 40],
    ['transparent-blank', 8, 8],
    ['malformed-decode', 12, 20],
  ])
  const padded = decodePng(fixtures[1].png)
  const at = (x: number, y: number) => padded.pixels[y * padded.width + x]
  assert.deepEqual(at(7, 11), [240, 16, 32, 255])
  assert.deepEqual(at(13, 11), [16, 32, 240, 255])
  assert.deepEqual(at(7, 21), [24, 216, 48, 255])
  assert.deepEqual(at(18, 30), [240, 216, 16, 255])
  assert.deepEqual(at(6, 11), [0, 0, 0, 0])
  assert.deepEqual(at(19, 30), [0, 0, 0, 0])
  assert.deepEqual(at(7, 10), [0, 0, 0, 0])
  assert.deepEqual(at(7, 31), [0, 0, 0, 0])
  const blank = decodePng(fixtures[2].png)
  assert.deepEqual([blank.width, blank.height], [8, 8])
  assert.ok(blank.pixels.every(pixel => pixel.every(channel => channel === 0)))
})

test('creates a CRC-valid header-only malformed PNG for native decoder rejection', () => {
  const fixture = createNativeArtworkFixtures()[3]
  const chunks = readChunks(fixture.png)
  assert.ok(fixture.png.length >= 45 && fixture.png.length <= 65_536)
  assert.deepEqual(chunks.map(({ type }) => type), ['IHDR', 'sRGB', 'IEND'])
  assert.equal(chunks.find(chunk => chunk.type === 'IHDR')?.data.readUInt32BE(0), 12)
  const header = chunks.find(chunk => chunk.type === 'IHDR')?.data
  assert.equal(header?.readUInt32BE(4), 20)
  assert.deepEqual([...header?.subarray(8) ?? []], [8, 6, 0, 0, 0])
  assert.deepEqual(chunks.find(chunk => chunk.type === 'IEND')?.data, Buffer.alloc(0))
  assert.deepEqual(chunks.find(chunk => chunk.type === 'sRGB')?.data, Buffer.from([0]))
})

test('returns fresh arrays and independent mutable PNG buffers on every call', () => {
  const first = createNativeArtworkFixtures()
  const second = createNativeArtworkFixtures()
  assert.notStrictEqual(first, second)
  assert.notStrictEqual(first[0], second[0])
  assert.notStrictEqual(first[0].png, second[0].png)
  const firstTight = first[0]
  const secondTight = second[0]
  const original = secondTight.png.readUInt8(0)
  const firstByte = firstTight.png.readUInt8(0)
  firstTight.png[0] = firstByte ^ 0xff
  assert.equal(secondTight.png.readUInt8(0), original)
  assert.deepEqual(decodePng(secondTight.png).pixels[0], [240, 16, 32, 255])
})
