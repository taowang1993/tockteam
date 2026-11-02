import assert from 'node:assert/strict'
import { Readable, Writable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { types } from 'node:util'
import { createGunzip, crc32 as updateCrc32 } from 'node:zlib'

const MAX_COMPRESSED = 16 * 1024 * 1024
const MAX_DECODED = 128 * 1024 * 1024
const MAX_CHUNK = 65536
function integer(value, min, max, name) {
  assert.ok(Number.isSafeInteger(value) && value >= min && value <= max, name + ' is outside its bound')
}

export function parseGzipFrame(header, footer, compressedBytes) {
  assert.ok(header instanceof Uint8Array && header.byteLength === 10, 'Gzip header must be ten bytes')
  assert.ok(footer instanceof Uint8Array && footer.byteLength === 8, 'Gzip footer must be eight bytes')
  integer(compressedBytes, 20, MAX_COMPRESSED, 'Compressed bytes')
  const h = Buffer.from(header), f = Buffer.from(footer)
  assert.equal(h.readUInt16LE(0), 0x8b1f, 'Gzip magic is invalid')
  assert.equal(h[2], 8, 'Gzip must use deflate')
  assert.equal(h[3], 0, 'Only the pinned fixed gzip header is supported')
  const decodedBytes = f.readUInt32LE(4), crc32 = f.readUInt32LE(0)
  integer(decodedBytes, 0, MAX_DECODED, 'Decoded bytes')
  return Object.freeze({ compressedBytes, decodedBytes, crc32 })
}

// Consumers receive provisional chunks. Trust their content only after this
// promise resolves: checksum, exact size, and member/trailing checks finish last.
// Input and consumers are trusted synchronous tooling, not arbitrary runtimes.
export async function inflateSingleGzip(chunks, options) {
  assert.ok(options && typeof options === 'object' && !Array.isArray(options))
  const { compressedBytes, decodedBytes, crc32, onChunk, timeoutMs = 30000 } = options
  integer(compressedBytes, 20, MAX_COMPRESSED, 'Compressed bytes')
  integer(decodedBytes, 0, MAX_DECODED, 'Decoded bytes')
  integer(crc32, 0, 0xffffffff, 'CRC-32')
  integer(timeoutMs, 1, 300000, 'Timeout')
  assert.equal(typeof onChunk, 'function', 'A synchronous chunk consumer is required')
  assert.ok(!types.isAsyncFunction(onChunk), 'An async gzip consumer is unavailable')
  assert.ok(chunks && typeof chunks[Symbol.iterator] === 'function', 'A synchronous byte iterable is required')
  let inputBytes = 0, outputBytes = 0, checksum = 0
  function* guardedChunks() {
    for (const chunk of chunks) {
      assert.ok(chunk instanceof Uint8Array && chunk.byteLength >= 1 && chunk.byteLength <= MAX_CHUNK, 'Compressed chunks must contain 1..65,536 bytes')
      assert.ok(inputBytes + chunk.byteLength <= compressedBytes, 'Compressed input exceeds its exact bound')
      inputBytes += chunk.byteLength
      yield Buffer.from(chunk)
    }
    assert.equal(inputBytes, compressedBytes, 'Compressed input is truncated')
  }
  const input = Readable.from(guardedChunks(), { objectMode: false, highWaterMark: MAX_CHUNK })
  // Available in the pinned Node v24.20.0. Fixtures prove that this rejects both
  // concatenated gzip members and trailing zero/nonzero bytes.
  const inflater = createGunzip({ chunkSize: 16384, rejectGarbageAfterEnd: true })
  const sink = new Writable({
    highWaterMark: 16384,
    write(chunk, _encoding, done) {
      try {
        assert.ok(outputBytes + chunk.byteLength <= decodedBytes, 'Expanded gzip exceeds its exact bound')
        outputBytes += chunk.byteLength
        checksum = updateCrc32(chunk, checksum)
        const returned = onChunk(Buffer.from(chunk))
        if (returned && typeof returned.then === 'function') Promise.resolve(returned).catch(() => {})
        assert.equal(returned, undefined, 'The gzip consumer must return undefined synchronously')
        done()
      } catch (error) { done(error) }
    },
  })
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new Error('Gzip decode deadline exceeded')), timeoutMs)
  try {
    await pipeline(input, inflater, sink, { signal: controller.signal })
    assert.equal(inputBytes, compressedBytes, 'Compressed input count differs')
    assert.equal(inflater.bytesWritten, compressedBytes, 'Gzip engine input count differs')
    assert.equal(outputBytes, decodedBytes, 'Decoded gzip size differs')
    assert.equal(checksum, crc32, 'Decoded gzip CRC-32 differs')
    return Object.freeze({ compressedBytes, decodedBytes, crc32: checksum, complete: true })
  } finally {
    clearTimeout(timer)
  }
}
