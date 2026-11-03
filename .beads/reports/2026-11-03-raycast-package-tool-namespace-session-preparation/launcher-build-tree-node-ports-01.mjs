import assert from 'node:assert/strict'
import nodeFs from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, isAbsolute, resolve } from 'node:path'

const FIELDS = ['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const full = stat => Object.fromEntries(FIELDS.map(key => [key, String(stat[key])]))
const fixed = id => Object.fromEntries(['dev','ino','uid','mode'].map(key => [key,id[key]]))
function integer(value, low, high, label) {
  assert.ok(Number.isSafeInteger(value) && value >= low && value <= high, label + ' is outside its bound')
}
function snapshot(value) {
  assert.ok(value && typeof value === 'object' && !Array.isArray(value), 'Missing captured file identity')
  const copy = {}
  for (const key of FIELDS) {
    const item = value[key], signed = key === 'mtimeNs' || key === 'ctimeNs'
    assert.ok(typeof item === 'string' && item.length <= 64 && (signed ? /^-?(?:0|[1-9][0-9]*)$/ : /^(?:0|[1-9][0-9]*)$/).test(item), 'Invalid captured identity')
    copy[key] = item
  }
  return copy
}
function text(value, max, label) {
  assert.ok(typeof value === 'string' && Buffer.byteLength(value) <= max && !value.includes('\0')
    && Buffer.from(value).toString('utf8') === value, 'Invalid ' + label)
}
function closed(resource, operation, close) {
  const errors = []; let result
  try { result = operation(resource) } catch (error) { errors.push(error) }
  try { close(resource) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Filesystem read and close failed', { cause: errors[0] })
  return result
}
const decode = raw => {
  assert.ok(Buffer.isBuffer(raw), 'Filesystem must supply raw UTF-8 bytes')
  return new TextDecoder('utf-8', { fatal:true, ignoreBOM:true }).decode(raw)
}

// Read-only standard Node ports for the authenticated inventory verifier.
// io is a trusted synchronous core-fs port (injectable for private fixtures).
// stat uses lstat leaf semantics; the verifier separately checks known ancestors.
// Canonical paths and repeated identities do not make an atomic filesystem view.
export function createNodeInventoryPorts(base, io = nodeFs) {
  assert.ok(typeof base === 'string' && isAbsolute(base) && resolve(base) === base)
  assert.equal(io.realpathSync(base), base)
  const baseStat = io.lstatSync(base, { bigint:true }), uid = BigInt(process.getuid())
  assert.ok(baseStat.isDirectory() && !baseStat.isSymbolicLink() && baseStat.uid === uid && (Number(baseStat.mode) & 0o022) === 0)
  const basePin = fixed(full(baseStat))
  function guardBase() {
    const stat = io.lstatSync(base, { bigint:true })
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
    assert.deepEqual(fixed(full(stat)), basePin, 'Base directory identity changed')
  }
  function location(relative) {
    text(relative, 4096, 'relative path')
    assert.ok(relative.length > 0 && relative.split('/').every(part => part && part !== '.' && part !== '..'), 'Path must be normalized and relative')
    guardBase()
    return base + '/' + relative
  }
  function canonicalParent(path) {
    assert.equal(io.realpathSync(dirname(path)), dirname(path), 'Parent directory is not canonical')
  }
  function stat(relative) {
    const path = location(relative), captured = full(io.lstatSync(path, { bigint:true }))
    guardBase()
    return captured
  }
  function directoryBefore(path) {
    assert.equal(io.realpathSync(path), path, 'Directory is not canonical')
    const stat = io.lstatSync(path, { bigint:true })
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === uid)
    return full(stat)
  }
  function names(relative, maxCount, maxUtf8Bytes) {
    integer(maxCount, 0, 300000, 'Directory name count')
    integer(maxUtf8Bytes, 0, 16 * 1024 * 1024, 'Directory name bytes')
    const path = location(relative), before = directoryBefore(path)
    const dir = io.opendirSync(path, { encoding:'buffer', bufferSize:32 })
    const values = []; let used = 0, eof = false
    closed(dir, handle => {
      while (true) {
        const entry = handle.readSync()
        if (entry === null) { eof = true; break }
        assert.ok(entry && typeof entry === 'object', 'Invalid directory entry')
        const name = decode(entry.name)
        text(name, 4096, 'directory name')
        assert.ok(name.length > 0 && name !== '.' && name !== '..' && !name.includes('/'), 'Invalid directory component')
        assert.ok(values.length + 1 <= maxCount, 'Directory name count exceeds its bound')
        used += Buffer.byteLength(name)
        assert.ok(used <= maxUtf8Bytes, 'Directory name bytes exceed their bound')
        values.push(name)
      }
      assert.deepEqual(full(io.lstatSync(path, { bigint:true })), before, 'Directory changed during enumeration')
    }, handle => handle.closeSync())
    assert.equal(eof, true)
    assert.deepEqual(full(io.lstatSync(path, { bigint:true })), before, 'Directory changed after close')
    assert.equal(io.realpathSync(path), path)
    guardBase()
    // This seal is returned only after actual EOF, successful close, and checks.
    return { names:values, complete:true }
  }
  function readLink(relative) {
    const path = location(relative)
    canonicalParent(path)
    const before = io.lstatSync(path, { bigint:true })
    assert.ok(before.isSymbolicLink() && before.uid === uid, 'Expected an owned symlink')
    const captured = full(before), value = decode(io.readlinkSync(path, { encoding:'buffer' }))
    text(value, 4096, 'symlink target'); assert.ok(value.length > 0)
    assert.deepEqual(full(io.lstatSync(path, { bigint:true })), captured, 'Symlink identity changed')
    canonicalParent(path); guardBase()
    return value
  }
  function hashFile(relative, exactBytes, capturedIdentity) {
    integer(exactBytes, 0, Number.MAX_SAFE_INTEGER - 1, 'File bytes')
    const expected = snapshot(capturedIdentity), path = location(relative)
    assert.equal(Number(expected.size), exactBytes, 'Captured size differs from supplied byte count')
    const before = io.lstatSync(path, { bigint:true })
    assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === uid, 'Expected an owned regular file')
    assert.deepEqual(full(before), expected, 'File identity differs before open')
    assert.equal(io.realpathSync(path), path, 'File is not canonical')
    const fd = io.openSync(path, nodeFs.constants.O_RDONLY | nodeFs.constants.O_NOFOLLOW | nodeFs.constants.O_NONBLOCK)
    const result = closed(fd, descriptor => {
      const initial = io.fstatSync(descriptor, { bigint:true })
      assert.ok(initial.isFile() && initial.uid === uid)
      assert.deepEqual(full(initial), expected, 'Opened descriptor identity differs')
      const digest = createHash('sha256'), buffer = Buffer.alloc(65536)
      let total = 0
      while (true) {
        const available = Math.min(buffer.length, exactBytes + 1 - total)
        assert.ok(available > 0)
        const count = io.readSync(descriptor, buffer, 0, available, null)
        integer(count, 0, available, 'Read byte count')
        if (count === 0) break
        total += count
        assert.ok(total <= exactBytes, 'File exceeds its exact byte bound')
        digest.update(buffer.subarray(0,count))
      }
      assert.equal(total, exactBytes, 'File was truncated')
      assert.deepEqual(full(io.fstatSync(descriptor, { bigint:true })), expected, 'Descriptor identity changed')
      assert.deepEqual(full(io.lstatSync(path, { bigint:true })), expected, 'File path identity changed')
      return { sha256:digest.digest('hex'), identity:{ ...expected } }
    }, descriptor => io.closeSync(descriptor))
    assert.deepEqual(full(io.lstatSync(path, { bigint:true })), expected, 'File changed after close')
    canonicalParent(path); guardBase()
    return result
  }
  return Object.freeze({ stat, names, readLink, hashFile })
}
