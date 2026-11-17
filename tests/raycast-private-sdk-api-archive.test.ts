import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
// @ts-expect-error Private JavaScript helper; namespace import keeps the missing API observable.
import * as bundle from '../scripts/raycast-private-bundle.mjs'

const refresh = (bundle as unknown as Record<string, (...args: unknown[]) => unknown>).refreshUnpackedSdkApiArchive
const ready = typeof refresh === 'function'
const sha = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
const blockSize = 4 * 1024 * 1024
const originalApi = Buffer.from("export const originalApi = true;\n")
const replacementApi = Buffer.from("export const replacementApi = true;\n")
const packedMain = Buffer.from('packed main payload')
const packedOther = Buffer.from('another packed member')
const unpackedOther = Buffer.from('unpacked member')
const blockHashes = (bytes: Buffer) => {
  const blocks: string[] = []
  for (let offset = 0; offset <= bytes.length; offset += blockSize) blocks.push(sha(bytes.subarray(offset, offset + blockSize)))
  return blocks
}
const integrity = (bytes: Buffer) => ({ algorithm: 'SHA256', hash: sha(bytes), blockSize, blocks: blockHashes(bytes) })
const archiveHeader = (api: Buffer = originalApi) => ({
  files: {
    dist: { files: {
      'main.js': { size: packedMain.length, offset: '0', integrity: integrity(packedMain) },
      'user-raycast': { files: {
        'api.mjs': { size: api.length, unpacked: true, integrity: integrity(api) },
        'other.js': { size: packedOther.length, offset: String(packedMain.length), integrity: integrity(packedOther) },
        'other.node': { size: unpackedOther.length, unpacked: true, integrity: integrity(unpackedOther) },
      } },
    } },
  },
})
function archiveWithHeaderBytes(jsonBytes: Buffer, payload: Buffer = Buffer.concat([packedMain, packedOther]), prefixValue = 4) {
  const padding = (4 - jsonBytes.length % 4) % 4
  const pickleLength = 8 + jsonBytes.length + padding
  const pickle = Buffer.alloc(pickleLength)
  pickle.writeUInt32LE(pickleLength - 4, 0)
  pickle.writeUInt32LE(jsonBytes.length, 4)
  jsonBytes.copy(pickle, 8)
  const prefix = Buffer.alloc(8)
  prefix.writeUInt32LE(prefixValue, 0)
  prefix.writeUInt32LE(pickleLength, 4)
  return Buffer.concat([prefix, pickle, payload])
}
const makeArchive = (header = archiveHeader(), payload?: Buffer) => archiveWithHeaderBytes(Buffer.from(JSON.stringify(header)), payload)
function parseArchive(archive: Buffer) {
  assert.ok(Buffer.isBuffer(archive) && archive.length >= 16)
  assert.equal(archive.readUInt32LE(0), 4)
  const pickleLength = archive.readUInt32LE(4)
  assert.ok(pickleLength >= 8 && pickleLength % 4 === 0)
  assert.ok(8 + pickleLength <= archive.length)
  assert.equal(archive.readUInt32LE(8), pickleLength - 4)
  const jsonLength = archive.readUInt32LE(12)
  assert.ok(jsonLength <= pickleLength - 8)
  const header = JSON.parse(archive.subarray(16, 16 + jsonLength).toString('utf8'))
  return { header, pickle: archive.subarray(8, 8 + pickleLength), payload: archive.subarray(8 + pickleLength) }
}
function getTarget(header: any) { return header.files.dist.files['user-raycast'].files['api.mjs'] }
const invoke = (...args: unknown[]) => refresh!(...args)

test('the private bundle module exports the bounded SDK API archive refresher', () => {
  assert.equal(typeof refresh, 'function')
})

test('the refreshed toy archive interoperates with the installed ASAR reader', { skip: !ready }, t => {
  const require = createRequire(import.meta.url)
  const asar = require('../node_modules/.pnpm/@electron+asar@3.4.1/node_modules/@electron/asar/lib/asar.js')
  const root = mkdtempSync(join(tmpdir(), 'tockteam-sdk-api-asar-reader-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const archivePath = join(root, 'toy.asar')
  const replacement = Buffer.from(replacementApi)
  const result = invoke(makeArchive(), originalApi, replacement) as any
  writeFileSync(archivePath, result.archive, { flag: 'wx', mode: 0o600 })
  const unpackedTarget = join(root, 'toy.asar.unpacked', 'dist/user-raycast/api.mjs')
  mkdirSync(join(root, 'toy.asar.unpacked', 'dist/user-raycast'), { recursive: true, mode: 0o700 })
  writeFileSync(unpackedTarget, replacement, { flag: 'wx', mode: 0o600 })
  const raw = asar.getRawHeader(archivePath)
  const target = getTarget(raw.header)
  assert.equal(target.unpacked, true)
  assert.equal(target.size, replacement.length)
  assert.deepEqual(target.integrity, integrity(replacement))
  assert.deepEqual(asar.extractFile(archivePath, 'dist/main.js'), packedMain)
  assert.deepEqual(asar.extractFile(archivePath, 'dist/user-raycast/api.mjs'), replacement)
})

test('refreshes only the fixed unpacked API member and preserves all packed bytes and inputs', { skip: !ready }, () => {
  const archive = makeArchive(), originalArchive = Buffer.from(archive), original = Buffer.from(originalApi), replacement = Buffer.from(replacementApi)
  const before = parseArchive(archive), originalHeader = structuredClone(before.header)
  const result = invoke(archive, originalApi, replacementApi) as any
  assert.ok(Buffer.isBuffer(result.archive))
  assert.deepEqual(archive, originalArchive); assert.deepEqual(originalApi, original); assert.deepEqual(replacementApi, replacement)
  const after = parseArchive(result.archive), target = getTarget(after.header)
  assert.equal(target.size, replacementApi.length); assert.deepEqual(target.integrity, integrity(replacementApi)); assert.equal(target.unpacked, true)
  const expectedHeader = structuredClone(originalHeader); getTarget(expectedHeader).size = replacementApi.length; getTarget(expectedHeader).integrity = integrity(replacementApi)
  assert.deepEqual(after.header, expectedHeader, 'Every non-target header entry must remain unchanged')
  assert.deepEqual(after.payload, before.payload, 'The complete original packed payload must be byte-identical')
  assert.deepEqual(after.payload, Buffer.concat([packedMain, packedOther]))
  assert.equal(result.changedMembers.length, 1); assert.deepEqual(result.changedMembers, ['dist/user-raycast/api.mjs'])
  assert.equal(result.originalPackedPayloadPreserved, true); assert.equal(result.packedPayloadSha256, sha(before.payload))
  assert.match(result.headerHash, /^[a-f0-9]{64}$/); assert.match(result.originalHeaderHash, /^[a-f0-9]{64}$/)
  assert.notEqual(result.headerHash, result.originalHeaderHash)
})

test('updates multi-block API integrity with SHA256 for each ASAR block', { skip: !ready }, () => {
  const replacement = Buffer.alloc(blockSize + 37, 0x5a)
  const result = invoke(makeArchive(), originalApi, replacement) as any
  const after = parseArchive(result.archive), target = getTarget(after.header)
  assert.equal(target.size, replacement.length)
  assert.equal(target.integrity.hash, sha(replacement))
  assert.deepEqual(target.integrity.blocks, [sha(replacement.subarray(0, blockSize)), sha(replacement.subarray(blockSize))])
})

test('includes ASAR final empty block integrity at an exact block boundary', { skip: !ready }, () => {
  const replacement = Buffer.alloc(blockSize, 0x39)
  const result = invoke(makeArchive(), originalApi, replacement) as any
  const after = parseArchive(result.archive), target = getTarget(after.header)
  assert.equal(target.size, blockSize)
  assert.equal(target.integrity.hash, sha(replacement))
  assert.deepEqual(target.integrity.blocks, [sha(replacement), sha(Buffer.alloc(0))])
})

test('rejects API metadata that does not authenticate the exact original bytes', { skip: !ready }, () => {
  for (const mutate of [
    (h: any) => { getTarget(h).size++ },
    (h: any) => { getTarget(h).integrity.hash = '0'.repeat(64) },
    (h: any) => { getTarget(h).integrity.blocks = ['0'.repeat(64)] },
  ]) { const h = archiveHeader(); mutate(h); assert.throws(() => invoke(makeArchive(h), originalApi, replacementApi)) }
})

test('rejects nonstandard integrity block sizes before expanding block hashes', { skip: !ready }, () => {
  const original = Buffer.from('a'), header = archiveHeader(original), target = getTarget(header)
  target.integrity.blockSize = 1
  target.integrity.blocks = [sha(original), sha(Buffer.alloc(0))]
  assert.throws(() => invoke(makeArchive(header), original, Buffer.from('abc')), /block size/iu)
})

test('rejects missing, packed, linked, or directory API targets', { skip: !ready }, () => {
  const missing = archiveHeader(); Reflect.deleteProperty(missing.files.dist.files['user-raycast'].files, 'api.mjs')
  const packed = archiveHeader(); delete getTarget(packed).unpacked
  const linked = archiveHeader(); getTarget(linked).link = 'other.js'
  const directory = archiveHeader(); getTarget(directory).files = {}
  for (const h of [missing, packed, linked, directory]) assert.throws(() => invoke(makeArchive(h), originalApi, replacementApi))
})

test('rejects malformed, truncated, invalid-pickle, invalid-UTF-8, and oversized headers', { skip: !ready }, () => {
  const valid = makeArchive()
  assert.throws(() => invoke(valid.subarray(0, 10), originalApi, replacementApi))
  const badPrefix = Buffer.from(valid); badPrefix.writeUInt32LE(3, 0); assert.throws(() => invoke(badPrefix, originalApi, replacementApi))
  const badPickleLength = Buffer.from(valid); badPickleLength.writeUInt32LE(badPickleLength.readUInt32LE(8) + 4, 8); assert.throws(() => invoke(badPickleLength, originalApi, replacementApi))
  const truncated = Buffer.from(valid.subarray(0, 8 + valid.readUInt32LE(4) - 1)); assert.throws(() => invoke(truncated, originalApi, replacementApi))
  const malformedJson = archiveWithHeaderBytes(Buffer.from('{"files":'))
  assert.throws(() => invoke(malformedJson, originalApi, replacementApi))
  const invalidUtf8Header = archiveWithHeaderBytes(Buffer.from([0xff, 0xfe, 0x80, 0x80]))
  assert.throws(() => invoke(invalidUtf8Header, originalApi, replacementApi))
  const tooLarge = Buffer.alloc(8); tooLarge.writeUInt32LE(4, 0); tooLarge.writeUInt32LE(64 * 1024 * 1024 + 1, 4)
  assert.throws(() => invoke(tooLarge, originalApi, replacementApi))
})

test('rejects empty, unchanged, invalid-UTF-8, oversized, or foreign-path replacement requests', { skip: !ready }, () => {
  assert.throws(() => invoke(makeArchive(), originalApi, Buffer.alloc(0)))
  assert.throws(() => invoke(makeArchive(), originalApi, originalApi))
  assert.throws(() => invoke(makeArchive(), originalApi, Buffer.from([0xc3, 0x28])))
  assert.throws(() => invoke(makeArchive(), originalApi, Buffer.alloc(8 * 1024 * 1024 + 1, 0x61)))
  assert.throws(() => invoke(makeArchive(), originalApi, replacementApi, 'dist/other.js'))
})

test('rejects archive growth beyond its bound before allocating the rewritten archive', { skip: !ready }, () => {
  const archive = Buffer.alloc(256 * 1024 ** 2)
  makeArchive().copy(archive)
  const replacement = Buffer.alloc(100_000, 0x61), concat = Buffer.concat
  let allocations = 0
  Buffer.concat = (...args) => { allocations++; return concat(...args) }
  try {
    assert.throws(() => invoke(archive, originalApi, replacement), /archive.*bound|ASAR.*bound/iu)
    assert.equal(allocations, 0, 'The archive cap must be enforced before allocating a larger output')
  } finally { Buffer.concat = concat }
})
