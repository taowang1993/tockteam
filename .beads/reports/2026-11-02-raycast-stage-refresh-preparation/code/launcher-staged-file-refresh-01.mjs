import assert from 'node:assert/strict'
import * as nodeFs from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { types } from 'node:util'

const FIELDS = ['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const full = stat => Object.fromEntries(FIELDS.map(key => [key, String(stat[key])]))
const fixed = identity => Object.fromEntries(['dev','ino','uid','mode'].map(key => [key, identity[key]]))
const sameDirectory = identity => Object.fromEntries(['dev','ino','uid','mode','size'].map(key => [key, identity[key]]))
function captured(value) {
  assert.ok(value && typeof value === 'object' && !Array.isArray(value))
  return Object.fromEntries(FIELDS.map(key => {
    const item = value[key]
    assert.ok(typeof item === 'string' && item.length <= 64 && (key.endsWith('Ns') ? /^-?(?:0|[1-9][0-9]*)$/ : /^(?:0|[1-9][0-9]*)$/).test(item), 'Invalid identity')
    return [key, item]
  }))
}
function bounded(value, maximum, label) {
  assert.ok(Number.isSafeInteger(value) && value >= 0 && value <= maximum, 'Invalid ' + label)
}
function normalized(value) {
  assert.ok(typeof value === 'string' && value.length > 0 && Buffer.byteLength(value) <= 4096 && !value.includes('\0') && Buffer.from(value).toString() === value)
  assert.ok(value.split('/').every(part => part && part !== '.' && part !== '..'), 'Path must be relative and normalized')
  return value
}
function filePin(value, uid, mode) {
  assert.ok(value && typeof value === 'object')
  bounded(value.bytes, 16 * 1024 * 1024, 'file byte bound')
  assert.match(value.sha256, /^[a-f0-9]{64}$/)
  const identity = captured(value.identity)
  assert.equal(identity.size, String(value.bytes))
  assert.equal(Number(identity.uid), uid)
  assert.equal(Number(identity.mode), mode)
  return { bytes: value.bytes, sha256: value.sha256, identity }
}
function closed(fd, operation, close) {
  const errors = []; let result
  try { result = operation(fd) } catch (error) { errors.push(error) }
  try { close(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'File operation and close failed', { cause: errors[0] })
  return result
}

// Trusted synchronous core-fs ports support private fixtures. This is an
// ordinary-drift guard, not an atomic compare-and-swap or same-user sandbox.
// Every old copy and next copy is sealed before the first rename. On failure,
// preserve all files and the attached receipt; callers must never auto-replay.
export function refreshPinnedFiles(options, io = nodeFs) {
  assert.ok(options && typeof options === 'object')
  const { base, owner } = options, uid = process.getuid()
  assert.ok(isAbsolute(base) && resolve(base) === base)
  assert.ok(owner && isAbsolute(owner.path) && resolve(owner.path) === owner.path && owner.path.startsWith(base + '/'))
  assert.equal(io.realpathSync(base), base)
  const ownerIdentity = fixed(owner.identity)
  assert.equal(ownerIdentity.uid, String(uid)); assert.equal(ownerIdentity.mode, String(0o40700))
  assert.equal(owner.marker.path, join(owner.path, 'owner.json'))
  const marker = { path: owner.marker.path, ...filePin(owner.marker, uid, 0o100600) }
  assert.ok(marker.bytes > 0 && marker.bytes <= 65536)
  assert.ok(Array.isArray(options.files) && options.files.length === 4)
  const names = new Set(), neededDirectories = new Set(['.'])
  function parents(path) {
    for (let current = dirname(path); current !== '.'; current = dirname(current)) neededDirectories.add(current)
  }
  parents(relative(base, owner.path))
  const files = Array.from(options.files, row => {
    const source = normalized(row.source), target = normalized(row.target)
    for (const path of [source, target]) {
      assert.ok(!names.has(path), 'Duplicate source or target'); names.add(path); parents(path)
      assert.ok(!join(base, path).startsWith(owner.path + '/') && join(base, path) !== owner.path)
    }
    return { source, target, sourcePin: filePin(row.sourcePin, uid, 0o100644), targetPin: filePin(row.targetPin, uid, 0o100644) }
  })
  assert.ok(Array.isArray(options.directories) && options.directories.length <= 128)
  const directories = new Map()
  for (const row of options.directories) {
    const path = row.path === '.' ? '.' : normalized(row.path), identity = captured(row.identity)
    assert.ok(neededDirectories.has(path) && !directories.has(path), 'Unexpected or duplicate directory')
    assert.equal(Number(identity.mode) & 0o170000, 0o040000)
    assert.equal(Number(identity.mode) & 0o022, 0); assert.equal(identity.uid, String(uid))
    assert.equal(identity.dev, ownerIdentity.dev, 'Source, owner, and targets must share one device')
    directories.set(path, identity)
  }
  assert.equal(directories.size, neededDirectories.size, 'Missing ancestor directory pin')
  assert.equal(typeof (options.onProgress ?? (() => {})), 'function')
  assert.ok(!types.isAsyncFunction(options.onProgress), 'Progress must be synchronous')
  const live = new Map(files.flatMap(row => [[join(base, row.source), row.sourcePin], [join(base, row.target), row.targetPin]]))
  const owned = new Map()
  const receipt = { status: 'preparing', prepared: [], replacements: [], pendingRename: null, createdPaths: [], createdFiles: [], parentDirectories: [] }
  const snapshot = () => JSON.parse(JSON.stringify(receipt))
  function emit(phase) {
    const result = options.onProgress?.({ phase, receipt: snapshot() })
    if (result && typeof result.then === 'function') {
      Promise.resolve(result).catch(() => {})
      throw new Error('Progress must return synchronously')
    }
  }
  function metadata(path, pin) {
    assert.equal(io.realpathSync(path), path, 'File is not canonical')
    const stat = io.lstatSync(path, { bigint: true })
    assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.uid === BigInt(uid) && (Number(stat.mode) & 0o022) === 0)
    assert.equal(stat.nlink, 1n, 'File must have exactly one link')
    assert.deepEqual(full(stat), pin.identity, 'File identity changed: ' + path)
  }
  function guardDirectories() {
    assert.equal(io.realpathSync(owner.path), owner.path)
    const stat = io.lstatSync(owner.path, { bigint: true })
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
    assert.deepEqual(fixed(full(stat)), ownerIdentity, 'Owner identity changed')
    for (const [path, expected] of directories) {
      const absolute = join(base, path)
      assert.equal(io.realpathSync(absolute), absolute)
      const stat = io.lstatSync(absolute, { bigint: true })
      assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
      assert.deepEqual(full(stat), expected, 'Ancestor directory changed: ' + path)
    }
  }
  function readPinned(path, pin, guard, output) {
    guard(); metadata(path, pin)
    const fd = io.openSync(path, nodeFs.constants.O_RDONLY | nodeFs.constants.O_NOFOLLOW | nodeFs.constants.O_NONBLOCK)
    const result = closed(fd, descriptor => {
      const check = () => {
        const stat = io.fstatSync(descriptor, { bigint: true })
        assert.ok(stat.isFile() && stat.uid === BigInt(uid)); assert.equal(stat.nlink, 1n)
        assert.deepEqual(full(stat), pin.identity); metadata(path, pin); guard()
      }
      check()
      const digest = createHash('sha256'), buffer = Buffer.alloc(65536); let total = 0
      while (true) {
        check()
        const available = Math.min(buffer.length, pin.bytes + 1 - total)
        assert.ok(available > 0)
        const count = io.readSync(descriptor, buffer, 0, available, null)
        bounded(count, available, 'read count')
        if (count === 0) break
        total += count; assert.ok(total <= pin.bytes, 'File exceeded its exact byte bound')
        digest.update(buffer.subarray(0, count))
        if (output !== undefined) {
          for (let at = 0; at < count;) {
            const written = io.writeSync(output, buffer, at, count - at)
            assert.ok(Number.isSafeInteger(written) && written > 0 && written <= count - at, 'Invalid write count')
            at += written
          }
        }
      }
      assert.equal(total, pin.bytes, 'File was truncated')
      assert.equal(digest.digest('hex'), pin.sha256, 'File digest changed')
      check(); return true
    }, descriptor => io.closeSync(descriptor))
    metadata(path, pin); guard(); return result
  }
  function guard() {
    guardDirectories()
    readPinned(marker.path, marker, () => {})
    for (const [path, pin] of live) metadata(path, pin)
    for (const [path, pin] of owned) metadata(path, pin)
  }
  function createCopy(inputPath, pin, outputPath, mode) {
    guard()
    const fd = io.openSync(outputPath, nodeFs.constants.O_WRONLY | nodeFs.constants.O_CREAT | nodeFs.constants.O_EXCL | nodeFs.constants.O_NOFOLLOW, mode)
    receipt.createdPaths.push(outputPath)
    const creation = { path: outputPath, expectedBytes: pin.bytes, expectedSha256: pin.sha256, initialIdentity: null, finalIdentity: null, closedSuccessfully: false, sealedPin: null }
    receipt.createdFiles.push(creation)
    const identity = closed(fd, descriptor => {
      const initial = io.fstatSync(descriptor, { bigint: true })
      creation.initialIdentity = full(initial)
      assert.ok(initial.isFile() && initial.uid === BigInt(uid)); assert.equal(initial.nlink, 1n)
      assert.equal(initial.dev.toString(), ownerIdentity.dev); assert.equal(Number(initial.mode), 0o100000 | mode)
      readPinned(inputPath, pin, guard, descriptor)
      io.fsyncSync(descriptor)
      const after = io.fstatSync(descriptor, { bigint: true })
      assert.deepEqual(fixed(full(after)), fixed(full(initial)), 'Created copy identity changed during writing')
      creation.finalIdentity = full(after)
      assert.equal(after.size, BigInt(pin.bytes)); assert.equal(after.nlink, 1n)
      return full(after)
    }, descriptor => { io.closeSync(descriptor); creation.closedSuccessfully = true })
    const output = { path: outputPath, bytes: pin.bytes, sha256: pin.sha256, identity }
    owned.set(outputPath, output); readPinned(outputPath, output, guard); creation.sealedPin = output; return output
  }
  function syncDirectory(path, identity) {
    const fd = io.openSync(path, nodeFs.constants.O_RDONLY | nodeFs.constants.O_DIRECTORY | nodeFs.constants.O_NOFOLLOW | nodeFs.constants.O_NONBLOCK)
    closed(fd, descriptor => {
      assert.deepEqual(full(io.fstatSync(descriptor, { bigint: true })), identity)
      io.fsyncSync(descriptor)
      assert.deepEqual(full(io.fstatSync(descriptor, { bigint: true })), identity)
    }, descriptor => io.closeSync(descriptor))
  }
  try {
    guard(); emit('prepare')
    for (let index = 0; index < files.length; index++) {
      const row = files[index], suffix = String(index).padStart(2, '0')
      const backup = createCopy(join(base, row.target), row.targetPin, join(owner.path, 'backup-' + suffix + '.bin'), 0o600)
      const next = createCopy(join(base, row.source), row.sourcePin, join(owner.path, 'next-' + suffix + '.bin'), 0o644)
      receipt.prepared.push({ source: row.source, target: row.target, backup, next })
    }
    guard(); receipt.status = 'prepared'; emit('prepared')
    for (let index = 0; index < files.length; index++) {
      const row = files[index], prepared = receipt.prepared[index], targetPath = join(base, row.target)
      receipt.pendingRename = row.target; emit('beforeRename'); guard()
      readPinned(join(base, row.source), row.sourcePin, guard)
      readPinned(targetPath, row.targetPin, guard)
      readPinned(prepared.backup.path, prepared.backup, guard)
      readPinned(prepared.next.path, prepared.next, guard)
      guard()
      io.renameSync(prepared.next.path, targetPath)
      const replacement = { source: row.source, target: row.target, backup: prepared.backup, previous: row.targetPin, temporary: prepared.next, published: null }
      receipt.replacements.push(replacement); owned.delete(prepared.next.path)
      const parent = dirname(row.target), parentPath = join(base, parent), parentIdentity = full(io.lstatSync(parentPath, { bigint: true }))
      assert.deepEqual(sameDirectory(parentIdentity), sameDirectory(directories.get(parent)), 'Target parent changed beyond its timestamps')
      directories.set(parent, parentIdentity)
      const stat = io.lstatSync(targetPath, { bigint: true }), published = { path: targetPath, bytes: prepared.next.bytes, sha256: prepared.next.sha256, identity: full(stat) }
      assert.deepEqual(fixed(published.identity), fixed(prepared.next.identity), 'Published file differs from the staged inode')
      assert.equal(published.identity.size, prepared.next.identity.size)
      assert.equal(published.identity.mtimeNs, prepared.next.identity.mtimeNs)
      live.set(targetPath, published); replacement.published = published
      readPinned(targetPath, published, guard); syncDirectory(parentPath, parentIdentity)
      receipt.pendingRename = null; emit('renamed')
    }
    guard(); receipt.status = 'complete'
    receipt.parentDirectories = [...new Set(files.map(row => dirname(row.target)))].map(path => ({ path, identity: directories.get(path) }))
    emit('complete'); return snapshot()
  } catch (cause) {
    receipt.status = 'failed'
    const error = new Error('Pinned file refresh stopped; preserve all recorded files and do not replay', { cause })
    error.receipt = snapshot()
    throw error
  }
}

const DESKTOP_REFRESH_MAPPINGS = [
 ['dist/client.js', '.stage/dsh-runtime/node_modules/@tockteam/desktop/dist/client.js'],
 ['dist/client.js.map', '.stage/dsh-runtime/node_modules/@tockteam/desktop/dist/client.js.map'],
 ['dist/plugins/skins/client.js', '.stage/dsh-runtime/node_modules/@tockteam/skins/dist/client.js'],
 ['dist/plugins/trusted-raycast/runtime.js', '.stage/dsh-runtime/node_modules/@tockteam/trusted-raycast/dist/runtime.js'],
]

// The actual desktop caller must pass this returned snapshot to the generic
// copy mechanism. A subset or substituted mapping is never a complete plan.
export function createDesktopRefreshPlan(files) {
 assert.ok(Array.isArray(files)); assert.equal(files.length, 4, 'Desktop refresh requires all four approved files')
 const uid = process.getuid()
 return Array.from(files, (row, index) => {
  const [source, target] = DESKTOP_REFRESH_MAPPINGS[index]
  assert.ok(row && typeof row === 'object')
  assert.equal(row.source, source, 'Desktop source mapping differs')
  assert.equal(row.target, target, 'Desktop target mapping differs')
  return { source, target, sourcePin: filePin(row.sourcePin, uid, 0o100644), targetPin: filePin(row.targetPin, uid, 0o100644) }
 })
}
