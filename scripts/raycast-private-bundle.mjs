import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, readlinkSync, realpathSync } from 'node:fs'
import { isAbsolute, join, relative, resolve } from 'node:path'

const identity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
function readFileFingerprint(path, buffer) {
  assert.ok(isAbsolute(path) && resolve(path) === path, 'Require a canonical absolute file')
  assert.equal(realpathSync(path), path, 'App file must not traverse links')
  const before = lstatSync(path, { bigint: true }), expected = identity(before), size = Number(before.size)
  assert.ok(before.isFile() && !before.isSymbolicLink(), 'App bundle contains a special file')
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
    assert.deepEqual(identity(lstatSync(path, { bigint: true })), expected, 'App file path changed while reading')
    return { bytes, sha256: digest.digest('hex') }
  } catch (error) { failure = error; throw error }
  finally {
    try { closeSync(fd) }
    catch (error) { if (failure) throw new AggregateError([failure, error], 'App file read and close failed'); throw error }
  }
}

/** Stream one regular file with bounded memory and reject ordinary identity drift. */
export function fingerprintMacBundleFile(path) {
  return readFileFingerprint(path, Buffer.allocUnsafe(65536))
}

/** A content seal that survives copying while binding every path, mode, link and file byte. */
export function fingerprintMacBundle(app) {
  // Installer pending/backup directories contain the same bundle before promotion.
  assert.ok(isAbsolute(app) && resolve(app) === app, 'Require a canonical absolute bundle directory')
  const root = lstatSync(app)
  assert.ok(root.isDirectory() && !root.isSymbolicLink() && root.uid === process.getuid(), 'Require an owned app directory')
  assert.equal(realpathSync(app), app, 'App directory must not traverse links')
  const digest = createHash('sha256'), buffer = Buffer.allocUnsafe(65536), result = { files: 0, directories: 0, symlinks: 0, bytes: 0 }
  const visit = path => {
    const absolute = join(app, path), stat = lstatSync(absolute), mode = stat.mode & 0o777
    let entry
    if (stat.isSymbolicLink()) {
      const target = realpathSync(absolute), rel = relative(app, target)
      assert.ok(rel !== '..' && !rel.startsWith('../') && !isAbsolute(rel), 'App link escapes the bundle')
      entry = [path, 'symlink', mode, readlinkSync(absolute)]; result.symlinks++
    } else if (stat.isDirectory()) {
      entry = [path, 'directory', mode]; result.directories++
    } else {
      assert.ok(stat.isFile(), 'App bundle contains a special file')
      const file = readFileFingerprint(absolute, buffer)
      entry = [path, 'file', mode, file.bytes, file.sha256]
      result.files++; result.bytes += file.bytes
    }
    digest.update(JSON.stringify(entry) + '\n')
    if (stat.isDirectory()) for (const name of readdirSync(absolute).sort()) visit(join(path, name))
  }
  visit('')
  return { schemaVersion: 1, sha256: digest.digest('hex'), ...result }
}
