import { crc32, deflateSync } from 'node:zlib'

const signature = Buffer.from('89504e470d0a1a0a', 'hex')
const colors = {
  topLeft: [240, 16, 32, 255],
  topRight: [16, 32, 240, 255],
  bottomLeft: [24, 216, 48, 255],
  bottomRight: [240, 216, 16, 255],
}

function chunk(type, data = Buffer.alloc(0)) {
  const typeBytes = Buffer.from(type, 'ascii')
  const output = Buffer.alloc(data.length + 12)
  output.writeUInt32BE(data.length, 0)
  typeBytes.copy(output, 4)
  data.copy(output, 8)
  output.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])), data.length + 8)
  return output
}

function png(width, height, pixelAt, { includeImageData = true } = {}) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8
  header[9] = 6
  const chunks = [chunk('IHDR', header), chunk('sRGB', Buffer.from([0]))]
  if (includeImageData) {
    const stride = width * 4
    const raw = Buffer.alloc((stride + 1) * height)
    for (let y = 0; y < height; y++) {
      const row = y * (stride + 1)
      raw[row] = 0
      for (let x = 0; x < width; x++) {
        const rgba = pixelAt(x, y)
        for (let channel = 0; channel < 4; channel++) raw[row + 1 + x * 4 + channel] = rgba[channel]
      }
    }
    chunks.push(chunk('IDAT', deflateSync(raw, { level: 9 })))
  }
  chunks.push(chunk('IEND'))
  return Buffer.concat([signature, ...chunks])
}

function asymmetricPixel(x, y) {
  return y < 10 ? (x < 6 ? colors.topLeft : colors.topRight) : (x < 6 ? colors.bottomLeft : colors.bottomRight)
}

function asymmetricPaddedPixel(x, y) {
  const localX = x - 7
  const localY = y - 11
  if (localX < 0 || localX >= 12 || localY < 0 || localY >= 20) return [0, 0, 0, 0]
  return asymmetricPixel(localX, localY)
}

export function createNativeArtworkFixtures() {
  return Object.freeze([
    Object.freeze({ id: 'asymmetric-tight', width: 12, height: 20, png: png(12, 20, asymmetricPixel) }),
    Object.freeze({ id: 'asymmetric-padded', width: 30, height: 40, png: png(30, 40, asymmetricPaddedPixel) }),
    Object.freeze({ id: 'transparent-blank', width: 8, height: 8, png: png(8, 8, () => [0, 0, 0, 0]) }),
    Object.freeze({ id: 'malformed-decode', width: 12, height: 20, png: png(12, 20, () => [0, 0, 0, 0], { includeImageData: false }) }),
  ])
}
