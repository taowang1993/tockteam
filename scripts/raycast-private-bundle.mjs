import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import * as nodeFs from 'node:fs'
import { createRequire } from 'node:module'
import { isAbsolute, join, relative, resolve } from 'node:path'

// Bundle seals cover physical archive bytes, including when called from Electron Main.
const filesystem = process.versions.electron && process.type === 'browser'
  ? createRequire(import.meta.url)('original-fs') : nodeFs

const FILE_CACHE_LIMIT = 600_000
const TREE_ENTRY_LIMIT = 350_000
const TREE_BYTE_LIMIT = 4 * 1024 ** 3
const LINK_TEXT_LIMIT = 4096
const SDK_API_BYTE_LIMIT = 8 * 1024 ** 2
const ASAR_HEADER_BYTE_LIMIT = 64 * 1024 ** 2
const ASAR_BLOCK_BYTE_SIZE = 4 * 1024 ** 2
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const fileCache = new Map()
const identity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const cacheIdentity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs', 'nlink'].map(key => [key, String(stat[key])]))
const sameIdentity = (left, right) => assert.deepEqual(cacheIdentity(left), cacheIdentity(right), 'App file or directory identity changed while sealing')

function readFileFingerprint(path, buffer, before) {
  assert.equal(filesystem.realpathSync(path), path, 'App file must not traverse links')
  const expected = identity(before), size = Number(before.size)
  assert.ok(before.isFile() && !before.isSymbolicLink(), 'App file must not be a special file')
  assert.ok(Number.isSafeInteger(size) && size >= 0, 'App file size is outside its bound')
  const fd = filesystem.openSync(path, filesystem.constants.O_RDONLY | filesystem.constants.O_NOFOLLOW | filesystem.constants.O_NONBLOCK)
  let failure
  try {
    assert.deepEqual(identity(filesystem.fstatSync(fd, { bigint: true })), expected, 'App file identity changed before reading')
    const digest = createHash('sha256')
    let bytes = 0
    while (bytes < size) {
      const count = filesystem.readSync(fd, buffer, 0, Math.min(buffer.length, size - bytes), bytes)
      assert.ok(count > 0, 'App file changed while reading')
      digest.update(buffer.subarray(0, count)); bytes += count
    }
    assert.equal(filesystem.readSync(fd, buffer, 0, 1, bytes), 0, 'App file grew while reading')
    assert.deepEqual(identity(filesystem.fstatSync(fd, { bigint: true })), expected, 'App file identity changed while reading')
    return { bytes, sha256: digest.digest('hex') }
  } catch (error) { failure = error; throw error }
  finally {
    try { filesystem.closeSync(fd) }
    catch (error) { if (failure) throw new AggregateError([failure, error], 'App file read and close failed'); throw error }
  }
}

function readTreeFileFingerprint(path, buffer, before) {
  assert.ok(before.isFile() && !before.isSymbolicLink(), 'App bundle contains a special file')
  const size = Number(before.size), key = path, expected = cacheIdentity(before)
  assert.ok(Number.isSafeInteger(size) && size >= 0, 'App file size is outside its bound')
  const cached = fileCache.get(key)
  if (cached && assertCacheEqual(cached.identity, expected)) {
    sameIdentity(filesystem.lstatSync(path, { bigint: true }), before)
    return { bytes: cached.bytes, sha256: cached.sha256 }
  }
  const fd = filesystem.openSync(path, filesystem.constants.O_RDONLY | filesystem.constants.O_NOFOLLOW | filesystem.constants.O_NONBLOCK)
  let failure
  try {
    assert.deepEqual(cacheIdentity(filesystem.fstatSync(fd, { bigint: true })), expected, 'App file identity changed before reading')
    const digest = createHash('sha256')
    let bytes = 0
    while (bytes < size) {
      const count = filesystem.readSync(fd, buffer, 0, Math.min(buffer.length, size - bytes), bytes)
      assert.ok(count > 0, 'App file changed while reading')
      digest.update(buffer.subarray(0, count)); bytes += count
    }
    assert.equal(filesystem.readSync(fd, buffer, 0, 1, bytes), 0, 'App file grew while reading')
    assert.deepEqual(cacheIdentity(filesystem.fstatSync(fd, { bigint: true })), expected, 'App file identity changed while reading')
    sameIdentity(filesystem.lstatSync(path, { bigint: true }), before)
    const result = { bytes, sha256: digest.digest('hex') }
    if (fileCache.has(key) || fileCache.size < FILE_CACHE_LIMIT) fileCache.set(key, { identity: expected, ...result })
    return result
  } catch (error) { failure = error; throw error }
  finally {
    try { filesystem.closeSync(fd) }
    catch (error) { if (failure) throw new AggregateError([failure, error], 'App file read and close failed'); throw error }
  }
}
function assertCacheEqual(left, right) {
  try { assert.deepEqual(left, right); return true }
  catch { return false }
}

/** Stream one regular file with bounded memory and preserve the direct-file custody checks. */
export function fingerprintMacBundleFile(path) {
  assert.ok(isAbsolute(path) && resolve(path) === path, 'Require a canonical absolute file')
  const before = filesystem.lstatSync(path, { bigint: true })
  const result = readFileFingerprint(path, Buffer.allocUnsafe(65536), before)
  assert.deepEqual(identity(filesystem.lstatSync(path, { bigint: true })), identity(before), 'App file path changed while reading')
  assert.equal(filesystem.realpathSync(path), path, 'App file path changed while reading')
  return result
}

/** Content seal compatible with schema 1; metadata cache stores no file bytes. */
export function fingerprintMacBundle(app) { return sealMacBundle(app) }

/** Return the unchanged schema-1 seal and verified rows captured during that same walk. */
export function snapshotMacBundle(app) {
  const entries = new Map()
  const bundle = sealMacBundle(app, entries)
  return { bundle, entries }
}

/** Refresh only the existing unpacked SDK API's integrity record, retaining every packed byte. */
export function refreshUnpackedSdkApiArchive(archive, originalApi, replacementApi) {
  assert.equal(arguments.length, 3, 'The SDK archive member is fixed')
  assert.ok(Buffer.isBuffer(archive) && archive.length >= 16 && archive.length <= 256 * 1024 ** 2, 'Invalid ASAR byte bound')
  const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
  for (const bytes of [originalApi, replacementApi]) {
    assert.ok(Buffer.isBuffer(bytes) && bytes.length > 0 && bytes.length <= SDK_API_BYTE_LIMIT, 'Invalid SDK API byte bound')
    utf8.decode(bytes)
  }
  assert.ok(!originalApi.equals(replacementApi), 'The replacement SDK API must change')
  assert.equal(archive.readUInt32LE(0), 4, 'Invalid ASAR size pickle')
  const headerSize = archive.readUInt32LE(4), jsonSize = archive.readUInt32LE(12)
  assert.ok(headerSize >= 8 && headerSize <= ASAR_HEADER_BYTE_LIMIT && headerSize % 4 === 0, 'Invalid ASAR header bound')
  assert.ok(8 + headerSize <= archive.length, 'Truncated ASAR header')
  assert.equal(archive.readUInt32LE(8), headerSize - 4, 'Invalid ASAR header pickle')
  assert.ok(jsonSize >= 2 && 8 + Math.ceil(jsonSize / 4) * 4 === headerSize, 'Invalid ASAR JSON length')
  const originalHeader = archive.subarray(16, 16 + jsonSize)
  const header = JSON.parse(utf8.decode(originalHeader))
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)
  assert.ok(object(header) && object(header.files), 'Invalid ASAR root')
  let directory = header
  for (const name of ['dist', 'user-raycast']) {
    assert.ok(Object.hasOwn(directory.files, name), 'Missing SDK API directory')
    directory = directory.files[name]
    assert.ok(object(directory) && object(directory.files) && !Object.hasOwn(directory, 'link'), 'Invalid SDK API directory')
  }
  assert.ok(Object.hasOwn(directory.files, 'api.mjs'), 'Missing SDK API member')
  const member = directory.files['api.mjs']
  assert.ok(object(member) && member.unpacked === true && !['files', 'link', 'offset'].some(key => Object.hasOwn(member, key)), 'Require the existing unpacked SDK API file')
  assert.equal(member.size, originalApi.length, 'SDK API size differs from the archive')
  const integrity = member.integrity
  assert.ok(object(integrity) && integrity.algorithm === 'SHA256', 'Require SHA256 SDK API integrity')
  assert.equal(integrity.blockSize, ASAR_BLOCK_BYTE_SIZE, 'Require the fixed ASAR integrity block size')
  const blocks = bytes => {
    const hashes = []
    // ASAR includes the final empty block when the file exactly fills a block.
    for (let offset = 0; offset <= bytes.length; offset += integrity.blockSize) hashes.push(sha256(bytes.subarray(offset, offset + integrity.blockSize)))
    return hashes
  }
  assert.equal(integrity.hash, sha256(originalApi), 'SDK API digest differs from the archive')
  assert.deepEqual(integrity.blocks, blocks(originalApi), 'SDK API blocks differ from the archive')
  member.size = replacementApi.length
  member.integrity = { ...integrity, hash: sha256(replacementApi), blocks: blocks(replacementApi) }
  const json = Buffer.from(JSON.stringify(header)), updatedHeaderSize = 8 + Math.ceil(json.length / 4) * 4
  assert.ok(updatedHeaderSize <= ASAR_HEADER_BYTE_LIMIT, 'Updated ASAR header exceeds its bound')
  const payload = archive.subarray(8 + headerSize)
  assert.ok(8 + updatedHeaderSize + payload.length <= 256 * 1024 ** 2, 'Updated ASAR exceeds its byte bound')
  const prefixAndHeader = Buffer.alloc(8 + updatedHeaderSize)
  prefixAndHeader.writeUInt32LE(4, 0)
  prefixAndHeader.writeUInt32LE(updatedHeaderSize, 4)
  prefixAndHeader.writeUInt32LE(updatedHeaderSize - 4, 8)
  prefixAndHeader.writeUInt32LE(json.length, 12)
  json.copy(prefixAndHeader, 16)
  const updated = Buffer.concat([prefixAndHeader, payload])
  return {
    archive: updated, headerHash: sha256(json), originalHeaderHash: sha256(originalHeader),
    packedPayloadSha256: sha256(payload), originalPackedPayloadPreserved: true,
    changedMembers: ['dist/user-raycast/api.mjs'],
  }
}

function sealMacBundle(app, entries) {
  assert.ok(isAbsolute(app) && resolve(app) === app, 'Require a canonical absolute bundle directory')
  const root = filesystem.lstatSync(app, { bigint: true })
  assert.ok(root.isDirectory() && !root.isSymbolicLink() && root.uid === BigInt(process.getuid()), 'Require an owned app directory')
  assert.equal(filesystem.realpathSync(app), app, 'App directory must not traverse links')
  const digest = createHash('sha256'), buffer = Buffer.allocUnsafe(65536), result = { files: 0, directories: 0, symlinks: 0, bytes: 0 }
  let treeEntries = 0, treeBytes = 0
  const verifyDirectory = (absolute, before) => {
    const after = filesystem.lstatSync(absolute, { bigint: true })
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'App directory changed type while sealing')
    sameIdentity(after, before)
    return after
  }
  const visit = path => {
    assert.ok(++treeEntries <= TREE_ENTRY_LIMIT, 'App bundle exceeds the entry bound')
    const absolute = path === '' ? app : join(app, path)
    const stat = filesystem.lstatSync(absolute, { bigint: true }), expected = cacheIdentity(stat), mode = Number(stat.mode) & 0o777
    if (path === '') assert.deepEqual(identity(stat), identity(root), 'App root changed before sealing')
    let entry, row
    if (stat.isSymbolicLink()) {
      const targetBefore = filesystem.realpathSync(absolute), rel = relative(app, targetBefore)
      assert.ok(rel !== '..' && !rel.startsWith('../') && !isAbsolute(rel), 'App link escapes the bundle')
      const link = filesystem.readlinkSync(absolute)
      assert.ok(Buffer.byteLength(link) <= LINK_TEXT_LIMIT, 'App link target exceeds its bound')
      assert.equal(filesystem.realpathSync(absolute), targetBefore, 'App link target changed while sealing')
      assert.deepEqual(cacheIdentity(filesystem.lstatSync(absolute, { bigint: true })), expected, 'App link changed while sealing')
      entry = [path, 'symlink', mode, link]
      row = { kind: 'symlink', mode, linkText: link }
      result.symlinks++
    } else if (stat.isDirectory()) {
      const directoryBefore = verifyDirectory(absolute, stat)
      const names = filesystem.readdirSync(absolute).sort()
      entry = [path, 'directory', mode]
      result.directories++
      digest.update(JSON.stringify(entry) + '\n')
      for (const name of names) visit(path === '' ? name : join(path, name))
      verifyDirectory(absolute, directoryBefore)
      if (entries) entries.set(path, { kind: 'directory', mode, rawMode: Number(stat.mode), dev: String(stat.dev), ino: String(stat.ino), uid: String(stat.uid), nlink: String(stat.nlink) })
      return
    } else {
      assert.ok(stat.isFile(), 'App bundle contains a special file')
      treeBytes += Number(stat.size)
      assert.ok(Number.isSafeInteger(treeBytes) && treeBytes <= TREE_BYTE_LIMIT, 'App bundle exceeds the byte bound')
      const file = readTreeFileFingerprint(absolute, buffer, stat)
      entry = [path, 'file', mode, file.bytes, file.sha256]
      row = { kind: 'file', mode, bytes: file.bytes, sha256: file.sha256 }
      result.files++
      result.bytes += file.bytes
    }
    digest.update(JSON.stringify(entry) + '\n')
    assert.deepEqual(cacheIdentity(filesystem.lstatSync(absolute, { bigint: true })), expected, 'App bundle entry changed while sealing')
    if (entries) entries.set(path, { ...row, rawMode: Number(stat.mode), dev: String(stat.dev), ino: String(stat.ino), uid: String(stat.uid), nlink: String(stat.nlink) })
  }
  visit('')
  assert.equal(filesystem.realpathSync(app), app, 'App root changed while sealing')
  assert.deepEqual(identity(filesystem.lstatSync(app, { bigint: true })), identity(root), 'App root changed while sealing')
  return { schemaVersion: 1, sha256: digest.digest('hex'), ...result }
}
