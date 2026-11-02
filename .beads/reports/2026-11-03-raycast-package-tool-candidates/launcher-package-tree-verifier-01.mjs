import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { posix } from 'node:path'
import { types } from 'node:util'

const FIELDS = ['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const MAX_ENTRIES = 300000, MAX_NAMES = 16 * 1024 * 1024
const sha = () => createHash('sha256')
const encoded = value => Buffer.byteLength(value, 'utf8')
function integer(value, low, high, label) {
  assert.ok(Number.isSafeInteger(value) && value >= low && value <= high, label + ' is outside its bound')
}
function sync(value) {
  if (value && typeof value.then === 'function') {
    Promise.resolve(value).catch(() => {})
    throw new Error('Filesystem ports must return synchronously')
  }
  return value
}
function identity(value) {
  sync(value)
  assert.ok(value && typeof value === 'object' && !Array.isArray(value), 'Missing file identity')
  const out = {}
  for (const key of FIELDS) {
    const text = value[key], signed = key === 'mtimeNs' || key === 'ctimeNs'
    assert.ok(typeof text === 'string' && text.length <= 64 && (signed ? /^-?(?:0|[1-9][0-9]*)$/ : /^(?:0|[1-9][0-9]*)$/).test(text), 'Invalid identity field ' + key)
    out[key] = text
  }
  integer(Number(out.mode), 0, 0xffffffff, 'Mode')
  integer(Number(out.uid), 0, 0xffffffff, 'UID')
  integer(Number(out.size), 0, Number.MAX_SAFE_INTEGER, 'Size')
  return Object.freeze(out)
}
const same = (actual, expected, path) => assert.deepEqual(actual, expected, 'Filesystem identity changed: ' + path)
function text(value, maximum, label) {
  assert.ok(typeof value === 'string' && encoded(value) <= maximum && !value.includes('\0')
    && Buffer.from(value, 'utf8').toString('utf8') === value, 'Invalid ' + label)
}
function type(mode) {
  const bits = mode & 0o170000
  if (bits === 0o040000) return 'directory'
  if (bits === 0o100000) return 'file'
  if (bits === 0o120000) return 'symlink'
  throw new Error('Unsupported filesystem type')
}

// A verifier for authenticated rows with checked descriptions for trusted ports. The
// caller must preflight the expected source before any live-root read and seal
// its gzip/hash/parser completion before finish()/verifyPostRead() are accepted.
// names() must return { names, complete: true } only after reaching directory
// EOF; it must throw on count/byte overflow, never return a truncated prefix.
// Ports are trusted synchronous tooling. This is not a filesystem sandbox.
export function createInventoryTreeVerifier(ports, options) {
  assert.ok(options && typeof options === 'object' && !Array.isArray(options))
  const { root, uid, expectedEntries, expectedFiles, expectedDirectories, expectedSymlinks, expectedFileBytes,
    maxNameBytes = 1024, maxActiveNameBytes = MAX_NAMES, maxDepth = 64, maxPathBytes = 4096 } = options
  integer(uid, 0, 0xffffffff, 'Owner UID')
  integer(expectedEntries, 1, MAX_ENTRIES, 'Entry count')
  integer(expectedFiles, 0, MAX_ENTRIES, 'File count')
  integer(expectedDirectories, 1, MAX_ENTRIES, 'Directory count')
  integer(expectedSymlinks, 0, MAX_ENTRIES, 'Symlink count')
  integer(expectedFileBytes, 0, Number.MAX_SAFE_INTEGER, 'File bytes')
  assert.equal(expectedFiles + expectedDirectories + expectedSymlinks, expectedEntries, 'Expected counts differ')
  integer(maxNameBytes, 1, 4096, 'Name bytes')
  integer(maxActiveNameBytes, 1, MAX_NAMES, 'Active name bytes')
  integer(maxDepth, 1, 64, 'Depth')
  integer(maxPathBytes, 1, 4096, 'Path bytes')
  function path(value) {
    text(value, maxPathBytes, 'inventory path')
    assert.ok(value.length > 0 && value.split('/').every(part => part && part !== '.' && part !== '..'), 'Inventory path is not normalized')
    assert.ok(value.split('/').length <= maxDepth, 'Inventory path is too deep')
  }
  path(root)
  assert.ok(ports && typeof ports === 'object')
  const io = Object.fromEntries(['stat','names','readLink','hashFile'].map(key => {
    const method = ports[key]
    assert.equal(typeof method, 'function', 'Missing filesystem port ' + key)
    assert.ok(!types.isAsyncFunction(method), 'Async filesystem port is unavailable')
    return [key, method]
  }))
  const counts = { entries: 0, files: 0, directories: 0, symlinks: 0, fileBytes: 0 }
  const stack = [], directories = new Map()
  let namedEntries = 0, activeNameBytes = 0, finished, verified, failed = false, failure

  const stat = path => identity(sync(io.stat(path)))
  function ancestors() {
    for (const cursor of stack) same(stat(cursor.path), cursor.identity, cursor.path)
  }
  function names(path, countLimit, byteLimit) {
    const listing = sync(io.names(path, countLimit, byteLimit))
    assert.ok(listing && typeof listing === 'object' && !Array.isArray(listing) && listing.complete === true, 'Directory listing lacks an EOF seal: ' + path)
    const result = listing.names
    assert.ok(Array.isArray(result) && result.length <= countLimit, 'Directory name count exceeds its bound: ' + path)
    let bytes = 0
    const seen = new Set()
    for (const name of result) {
      text(name, maxNameBytes, 'directory name')
      assert.ok(name.length > 0 && name !== '.' && name !== '..' && !name.includes('/'), 'Invalid directory component')
      assert.ok(!seen.has(name), 'Duplicate directory name')
      seen.add(name); bytes += encoded(name)
      assert.ok(bytes <= byteLimit, 'Directory name bytes exceed their bound: ' + path)
    }
    const sorted = [...result].sort(), digest = sha()
    for (const name of sorted) digest.update(JSON.stringify(name) + '\n')
    return { values: sorted, bytes, sha256: digest.digest('hex') }
  }
  function childDigest(digest, name, id, target) {
    digest.update(JSON.stringify({ name, identity: id, symlink: target }) + '\n')
  }
  function closeCursor() {
    const cursor = stack.at(-1)
    same(stat(cursor.path), cursor.identity, cursor.path)
    assert.equal(cursor.index, cursor.names.length)
    assert.equal(cursor.childCount, cursor.names.length)
    assert.equal(cursor.remainingBytes, 0)
    assert.ok(directories.size < expectedDirectories)
    directories.set(cursor.path, Object.freeze({
      path: cursor.path, identity: cursor.identity, childCount: cursor.childCount,
      namesBytes: cursor.namesBytes, namesSha256: cursor.namesSha256,
      metadataSha256: cursor.children.digest('hex'),
    }))
    stack.pop()
  }
  function nextPath() {
    while (stack.length && stack.at(-1).index === stack.at(-1).names.length) closeCursor()
    if (!stack.length) return undefined
    const cursor = stack.at(-1), index = cursor.index++, name = cursor.names[index]
    cursor.names[index] = undefined
    const bytes = encoded(name)
    cursor.remainingBytes -= bytes; activeNameBytes -= bytes
    assert.ok(activeNameBytes >= 0 && cursor.remainingBytes >= 0)
    return cursor.path + '/' + name
  }
  function row(value) {
    assert.ok(value && typeof value === 'object' && !Array.isArray(value), 'Expected an inventory row')
    const selected = { path: value.path, mode: value.mode }
    path(selected.path)
    assert.ok(selected.path === root || selected.path.startsWith(root + '/'), 'Row escapes the fixed root')
    integer(selected.mode, 0, 0xffffffff, 'Inventory mode')
    const kind = type(selected.mode)
    if (Object.hasOwn(value, 'directory')) {
      assert.deepEqual(Object.keys(value), ['path','directory','mode'])
      assert.equal(value.directory, true); assert.equal(kind, 'directory')
    } else if (Object.hasOwn(value, 'symlink')) {
      assert.deepEqual(Object.keys(value), ['path','symlink','mode'])
      text(value.symlink, 4096, 'symlink target'); assert.ok(value.symlink.length > 0)
      assert.equal(kind, 'symlink'); selected.symlink = value.symlink
    } else {
      assert.deepEqual(Object.keys(value), ['path','bytes','sha256','mode'])
      integer(value.bytes, 0, expectedFileBytes, 'Inventory file bytes')
      assert.match(value.sha256, /^[a-f0-9]{64}$/); assert.equal(kind, 'file')
      selected.bytes = value.bytes; selected.sha256 = value.sha256
    }
    return { ...selected, kind }
  }
  function consume(value) {
    assert.equal(finished, undefined, 'Cannot consume after finishing')
    assert.ok(counts.entries < expectedEntries, 'Too many expected rows')
    const expected = row(value)
    if (counts.entries === 0) {
      assert.equal(expected.path, root); assert.equal(expected.kind, 'directory')
    } else assert.equal(nextPath(), expected.path, 'Current path differs from the expected inventory')
    if (expected.kind === 'file') {
      assert.ok(counts.files < expectedFiles && counts.fileBytes + expected.bytes <= expectedFileBytes, 'File totals exceed their bound')
    } else if (expected.kind === 'directory') assert.ok(counts.directories < expectedDirectories, 'Too many directories')
    else assert.ok(counts.symlinks < expectedSymlinks, 'Too many symlinks')
    ancestors()
    const id = stat(expected.path)
    assert.equal(Number(id.uid), uid, 'Filesystem owner differs: ' + expected.path)
    assert.equal(Number(id.mode), expected.mode, 'Filesystem mode differs: ' + expected.path)
    assert.equal(type(Number(id.mode)), expected.kind)
    let target
    if (expected.kind === 'directory') {
      same(stat(expected.path), id, expected.path)
      const listed = names(expected.path, expectedEntries - 1 - namedEntries, maxActiveNameBytes - activeNameBytes)
      same(stat(expected.path), id, expected.path); ancestors()
      namedEntries += listed.values.length; activeNameBytes += listed.bytes
      if (stack.length) {
        const parent = stack.at(-1)
        childDigest(parent.children, posix.basename(expected.path), id); parent.childCount++
      }
      assert.ok(stack.length + 1 <= maxDepth)
      stack.push({ path: expected.path, identity: id, names: listed.values, index: 0,
        remainingBytes: listed.bytes, namesBytes: listed.bytes, namesSha256: listed.sha256, children: sha(), childCount: 0 })
      counts.directories++
    } else {
      if (expected.kind === 'file') {
        assert.equal(Number(id.size), expected.bytes, 'Filesystem file size differs: ' + expected.path)
        ancestors()
        // The trusted hash port may create only provisional private output. Its
        // description is detached from caller rows; overall source/tree seals
        // still decide acceptance after all rows and descriptor reads close.
        const description = Object.freeze({
          path: expected.path, bytes: expected.bytes, sha256: expected.sha256, mode: expected.mode,
        })
        const measured = sync(io.hashFile(expected.path, expected.bytes, id, description))
        assert.ok(measured && typeof measured === 'object')
        assert.equal(measured.sha256, expected.sha256, 'File SHA-256 differs: ' + expected.path)
        same(identity(measured.identity), id, expected.path)
        same(stat(expected.path), id, expected.path); ancestors()
        counts.files++; counts.fileBytes += expected.bytes
      } else {
        target = sync(io.readLink(expected.path)); text(target, 4096, 'symlink target')
        assert.equal(target, expected.symlink, 'Symlink target differs: ' + expected.path)
        same(stat(expected.path), id, expected.path); ancestors()
        counts.symlinks++
      }
      const parent = stack.at(-1)
      assert.ok(parent, 'A leaf has no active parent')
      childDigest(parent.children, posix.basename(expected.path), id, target); parent.childCount++
    }
    counts.entries++
  }
  function finish() {
    if (finished) return finished
    assert.deepEqual(counts, { entries: expectedEntries, files: expectedFiles, directories: expectedDirectories,
      symlinks: expectedSymlinks, fileBytes: expectedFileBytes }, 'Tree totals differ')
    assert.equal(nextPath(), undefined, 'Current tree has an unlisted path')
    assert.equal(stack.length, 0); assert.equal(activeNameBytes, 0)
    assert.equal(namedEntries, expectedEntries - 1); assert.equal(directories.size, expectedDirectories)
    const digest = sha()
    for (const summary of directories.values()) digest.update(JSON.stringify(summary) + '\n')
    finished = Object.freeze({ ...counts, postReadVerified: false, metadataSha256: digest.digest('hex') })
    return finished
  }
  function postAncestors(path) {
    const parents = []
    for (let current = path;; current = posix.dirname(current)) {
      const summary = directories.get(current)
      assert.ok(summary, 'Post-read path lacks a known directory')
      parents.push(summary)
      if (current === root) break
    }
    for (const summary of parents.reverse()) same(stat(summary.path), summary.identity, summary.path)
  }
  function verifyPostRead() {
    assert.ok(finished, 'Cannot verify post-read state before finishing')
    if (verified) return verified
    const digest = sha()
    for (const summary of directories.values()) {
      postAncestors(summary.path)
      const listed = names(summary.path, summary.childCount, summary.namesBytes)
      assert.equal(listed.values.length, summary.childCount)
      assert.equal(listed.sha256, summary.namesSha256, 'Directory names changed: ' + summary.path)
      const metadata = sha()
      for (const name of listed.values) {
        const path = summary.path + '/' + name, id = stat(path)
        let target
        if (type(Number(id.mode)) === 'symlink') {
          target = sync(io.readLink(path)); text(target, 4096, 'post-read symlink target')
          same(stat(path), id, path)
        }
        childDigest(metadata, name, id, target)
      }
      const actual = { ...summary, namesSha256: listed.sha256, metadataSha256: metadata.digest('hex') }
      assert.equal(actual.metadataSha256, summary.metadataSha256, 'Child metadata changed: ' + summary.path)
      postAncestors(summary.path)
      digest.update(JSON.stringify(actual) + '\n')
    }
    assert.equal(digest.digest('hex'), finished.metadataSha256)
    verified = Object.freeze({ ...finished, postReadVerified: true })
    return verified
  }
  function guarded(operation) {
    return (...args) => {
      if (failed) throw failure
      try { return operation(...args) }
      catch (error) {
        failed = true; failure = error
        stack.length = 0; directories.clear(); activeNameBytes = 0
        throw failure
      }
    }
  }
  return Object.freeze({ consume: guarded(consume), finish: guarded(finish), verifyPostRead: guarded(verifyPostRead) })
}
