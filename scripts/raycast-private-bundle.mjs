import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, readlinkSync, realpathSync } from 'node:fs'
import { isAbsolute, join, relative, resolve } from 'node:path'

const FILE_CACHE_LIMIT = 600_000
const TREE_ENTRY_LIMIT = 350_000
const TREE_BYTE_LIMIT = 4 * 1024 ** 3
const LINK_TEXT_LIMIT = 4096
const fileCache = new Map()
const identity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const cacheIdentity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs', 'nlink'].map(key => [key, String(stat[key])]))
const sameIdentity = (left, right) => assert.deepEqual(cacheIdentity(left), cacheIdentity(right), 'App file or directory identity changed while sealing')

function readFileFingerprint(path, buffer, before) {
  assert.equal(realpathSync(path), path, 'App file must not traverse links')
  const expected = identity(before), size = Number(before.size)
  assert.ok(before.isFile() && !before.isSymbolicLink(), 'App file must not be a special file')
  assert.ok(Number.isSafeInteger(size) && size >= 0, 'App file size is outside its bound')
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  let failure
  try {
    assert.deepEqual(identity(fstatSync(fd, { bigint: true })), expected, 'App file identity changed before reading')
    const digest = createHash('sha256')
    let bytes = 0
    while (bytes < size) {
      const count = readSync(fd, buffer, 0, Math.min(buffer.length, size - bytes), bytes)
      assert.ok(count > 0, 'App file changed while reading')
      digest.update(buffer.subarray(0, count)); bytes += count
    }
    assert.equal(readSync(fd, buffer, 0, 1, bytes), 0, 'App file grew while reading')
    assert.deepEqual(identity(fstatSync(fd, { bigint: true })), expected, 'App file identity changed while reading')
    return { bytes, sha256: digest.digest('hex') }
  } catch (error) { failure = error; throw error }
  finally {
    try { closeSync(fd) }
    catch (error) { if (failure) throw new AggregateError([failure, error], 'App file read and close failed'); throw error }
  }
}

function readTreeFileFingerprint(path, buffer, before) {
  assert.ok(before.isFile() && !before.isSymbolicLink(), 'App bundle contains a special file')
  const size = Number(before.size), key = path, expected = cacheIdentity(before)
  assert.ok(Number.isSafeInteger(size) && size >= 0, 'App file size is outside its bound')
  const cached = fileCache.get(key)
  if (cached && assertCacheEqual(cached.identity, expected)) {
    sameIdentity(lstatSync(path, { bigint: true }), before)
    return { bytes: cached.bytes, sha256: cached.sha256 }
  }
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  let failure
  try {
    assert.deepEqual(cacheIdentity(fstatSync(fd, { bigint: true })), expected, 'App file identity changed before reading')
    const digest = createHash('sha256')
    let bytes = 0
    while (bytes < size) {
      const count = readSync(fd, buffer, 0, Math.min(buffer.length, size - bytes), bytes)
      assert.ok(count > 0, 'App file changed while reading')
      digest.update(buffer.subarray(0, count)); bytes += count
    }
    assert.equal(readSync(fd, buffer, 0, 1, bytes), 0, 'App file grew while reading')
    assert.deepEqual(cacheIdentity(fstatSync(fd, { bigint: true })), expected, 'App file identity changed while reading')
    sameIdentity(lstatSync(path, { bigint: true }), before)
    const result = { bytes, sha256: digest.digest('hex') }
    if (fileCache.has(key) || fileCache.size < FILE_CACHE_LIMIT) fileCache.set(key, { identity: expected, ...result })
    return result
  } catch (error) { failure = error; throw error }
  finally {
    try { closeSync(fd) }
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
  const before = lstatSync(path, { bigint: true })
  const result = readFileFingerprint(path, Buffer.allocUnsafe(65536), before)
  assert.deepEqual(identity(lstatSync(path, { bigint: true })), identity(before), 'App file path changed while reading')
  assert.equal(realpathSync(path), path, 'App file path changed while reading')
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

function sealMacBundle(app, entries) {
  assert.ok(isAbsolute(app) && resolve(app) === app, 'Require a canonical absolute bundle directory')
  const root = lstatSync(app, { bigint: true })
  assert.ok(root.isDirectory() && !root.isSymbolicLink() && root.uid === BigInt(process.getuid()), 'Require an owned app directory')
  assert.equal(realpathSync(app), app, 'App directory must not traverse links')
  const digest = createHash('sha256'), buffer = Buffer.allocUnsafe(65536), result = { files: 0, directories: 0, symlinks: 0, bytes: 0 }
  let treeEntries = 0, treeBytes = 0
  const verifyDirectory = (absolute, before) => {
    const after = lstatSync(absolute, { bigint: true })
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'App directory changed type while sealing')
    sameIdentity(after, before)
    return after
  }
  const visit = path => {
    assert.ok(++treeEntries <= TREE_ENTRY_LIMIT, 'App bundle exceeds the entry bound')
    const absolute = path === '' ? app : join(app, path)
    const stat = lstatSync(absolute, { bigint: true }), expected = cacheIdentity(stat), mode = Number(stat.mode) & 0o777
    if (path === '') assert.deepEqual(identity(stat), identity(root), 'App root changed before sealing')
    let entry, row
    if (stat.isSymbolicLink()) {
      const targetBefore = realpathSync(absolute), rel = relative(app, targetBefore)
      assert.ok(rel !== '..' && !rel.startsWith('../') && !isAbsolute(rel), 'App link escapes the bundle')
      const link = readlinkSync(absolute)
      assert.ok(Buffer.byteLength(link) <= LINK_TEXT_LIMIT, 'App link target exceeds its bound')
      assert.equal(realpathSync(absolute), targetBefore, 'App link target changed while sealing')
      assert.deepEqual(cacheIdentity(lstatSync(absolute, { bigint: true })), expected, 'App link changed while sealing')
      entry = [path, 'symlink', mode, link]
      row = { kind: 'symlink', mode, linkText: link }
      result.symlinks++
    } else if (stat.isDirectory()) {
      const directoryBefore = verifyDirectory(absolute, stat)
      const names = readdirSync(absolute).sort()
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
    assert.deepEqual(cacheIdentity(lstatSync(absolute, { bigint: true })), expected, 'App bundle entry changed while sealing')
    if (entries) entries.set(path, { ...row, rawMode: Number(stat.mode), dev: String(stat.dev), ino: String(stat.ino), uid: String(stat.uid), nlink: String(stat.nlink) })
  }
  visit('')
  assert.equal(realpathSync(app), app, 'App root changed while sealing')
  assert.deepEqual(identity(lstatSync(app, { bigint: true })), identity(root), 'App root changed while sealing')
  return { schemaVersion: 1, sha256: digest.digest('hex'), ...result }
}
