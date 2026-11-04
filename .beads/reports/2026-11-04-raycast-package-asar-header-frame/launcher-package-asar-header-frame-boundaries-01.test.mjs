import assert from 'node:assert/strict'
import test from 'node:test'
import { decodeAsarHeaderFrame } from './launcher-package-asar-header-frame-01.mjs'

function frame(headerSize, jsonBytes, archiveBytes = 8 + headerSize) {
  const prefix = Buffer.alloc(8), headerPrefix = Buffer.alloc(8)
  prefix.writeUInt32LE(4, 0); prefix.writeUInt32LE(headerSize, 4)
  headerPrefix.writeUInt32LE(headerSize - 4, 0); headerPrefix.writeInt32LE(jsonBytes, 4)
  return { prefix, headerPrefix, archiveBytes }
}
const rejected = input => assert.throws(() => decodeAsarHeaderFrame(input), /Invalid ASAR header frame/)

test('accepts every JSON alignment class with exact contained spans', () => {
  for (const [jsonBytes, paddingBytes, headerSize] of [[2,2,12],[4,0,12],[5,3,16],[6,2,16],[7,1,16]]) {
    const result = decodeAsarHeaderFrame(frame(headerSize, jsonBytes))
    assert.deepEqual(result, { headerSize, jsonBytes, paddingBytes, headerStart:8, jsonStart:16,
      jsonEndExclusive:16+jsonBytes, dataStart:8+headerSize })
    assert.equal(Object.isFrozen(result), true)
  }
})

test('rejects invalid markers, payloads, alignment, and truncated archives', () => {
  for (const marker of [0,3,8,0xffffffff]) { const input=frame(12,4); input.prefix.writeUInt32LE(marker,0); rejected(input) }
  for (const [headerSize,jsonBytes,archiveBytes] of [[8,4,16],[13,5,21],[12,5,20],[20,5,28],[12,4,19],[12,0,20],[12,1,20],[4294967292,4,4294967300]]) {
    rejected(frame(headerSize,jsonBytes,archiveBytes))
  }
  for (const payload of [0,7,12,0xffffffff]) { const input=frame(12,4); input.headerPrefix.writeUInt32LE(payload,0); rejected(input) }
  const markerBE=frame(12,4); markerBE.prefix.writeUInt32BE(4,0); rejected(markerBE)
  const payloadBE=frame(12,4); payloadBE.headerPrefix.writeUInt32BE(8,0); rejected(payloadBE)
})

test('rejects malformed requests, buffer shapes, shared bytes, and unsafe counters', () => {
  const valid=frame(12,4)
  for (const input of [undefined,null,[],0,{},Object.create(valid),{prefix:valid.prefix,headerPrefix:valid.headerPrefix}]) rejected(input)
  for (const key of ['prefix','headerPrefix']) {
    const bytes=valid[key], shared=Buffer.from(new SharedArrayBuffer(8)); bytes.copy(shared)
    for (const value of [null,[],bytes.subarray(0,7),Buffer.concat([bytes,Buffer.from([0])]),Uint8Array.from(bytes),shared]) rejected({...valid,[key]:value})
  }
  for (const archiveBytes of [-0,-1,1.5,Number.MAX_SAFE_INTEGER+1,NaN,Infinity,'20',null,undefined,0n]) rejected({...valid,archiveBytes})
})

test('rejects signed-negative and oversized string lengths', () => {
  for (const length of [-1,-2147483648]) { const input=frame(12,4); input.headerPrefix.writeInt32LE(length,4); rejected(input) }
  const tooLong=frame(12,4); tooLong.headerPrefix.writeUInt32LE(0x80000000,4); rejected(tooLong)
  const badSize=frame(16,5); badSize.prefix.writeUInt32LE(15,4); rejected(badSize)
})

test('handles the signed maximum length as counters without a large allocation', () => {
  const input=frame(2147483656,2147483647,2147483664)
  const expected={headerSize:2147483656,jsonBytes:2147483647,paddingBytes:1,headerStart:8,jsonStart:16,
    jsonEndExclusive:2147483663,dataStart:2147483664}
  assert.deepEqual(decodeAsarHeaderFrame(input),expected)
  assert.deepEqual(decodeAsarHeaderFrame({...input,archiveBytes:Number.MAX_SAFE_INTEGER}),expected)
  rejected({...input,archiveBytes:2147483663})
})

test('returns exactly frozen detached scalars and preserves caller buffers', () => {
  const input=frame(16,5),prefixBefore=Buffer.from(input.prefix),headerBefore=Buffer.from(input.headerPrefix)
  const result=decodeAsarHeaderFrame(input)
  assert.deepEqual(Object.keys(result),['headerSize','jsonBytes','paddingBytes','headerStart','jsonStart','jsonEndExclusive','dataStart'])
  assert.equal(Object.isFrozen(result),true); assert.ok(Object.values(result).every(value=>typeof value==='number'))
  assert.deepEqual(input.prefix,prefixBefore); assert.deepEqual(input.headerPrefix,headerBefore)
  input.prefix.fill(0); input.headerPrefix.fill(0)
  assert.equal(result.headerSize,16); assert.equal(result.jsonBytes,5); assert.equal(result.dataStart,24)
})
