import assert from 'node:assert/strict'
import test from 'node:test'
import { decodeAsarHeaderFrame } from './launcher-package-asar-header-frame-01.mjs'

test('decodes a contained canonical header frame before payload reads', () => {
  const prefix = Buffer.from([4,0,0,0,16,0,0,0])
  const headerPrefix = Buffer.from([12,0,0,0,7,0,0,0])
  assert.deepEqual(decodeAsarHeaderFrame({ prefix, headerPrefix, archiveBytes: 29 }), {
    headerSize: 16, jsonBytes: 7, paddingBytes: 1, headerStart: 8, jsonStart: 16, jsonEndExclusive: 23, dataStart: 24,
  }, 'The bounded frame must expose its contained JSON span')
  assert.throws(() => decodeAsarHeaderFrame({ prefix, headerPrefix, archiveBytes: 23 }), /Invalid ASAR header frame/)
})
