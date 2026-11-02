import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { join, dirname, posix } from 'node:path'

const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const fields = ['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const full = stat => Object.fromEntries(fields.map(key => [key, String(stat[key])]))
const fixed = id => Object.fromEntries(['dev','ino','uid','mode'].map(key => [key,id[key]]))
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const histories = []
function folder(path) {
  assert.equal(fs.realpathSync(path), path)
  const stat = fs.lstatSync(path, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (Number(stat.mode) & 0o022) === 0)
  return fixed(full(stat))
}
function using(fd, operation) {
  const errors = []; let result
  try { result = operation() } catch (error) { errors.push(error) }
  try { fs.closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Fixture operation and close failed')
  return result
}
function digestFile(path, expected) {
  const fd = fs.openSync(path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK)
  return using(fd, () => {
    assert.deepEqual(full(fs.fstatSync(fd, { bigint: true })), expected)
    const hash = createHash('sha256'), buffer = Buffer.alloc(65536)
    let count = 0
    while (true) {
      const n = fs.readSync(fd, buffer, 0, Math.min(buffer.length, Number(expected.size) + 1 - count), null)
      if (!n) break
      count += n; assert.ok(count <= Number(expected.size)); hash.update(buffer.subarray(0,n))
    }
    assert.equal(count, Number(expected.size))
    assert.deepEqual(full(fs.fstatSync(fd, { bigint: true })), expected)
    assert.deepEqual(full(fs.lstatSync(path, { bigint: true })), expected)
    return hash.digest('hex')
  })
}

// Test scaffolding only. Every mutation names a fresh registered fixture path;
// cleanup refuses unknown names, changed identities, and symlink traversal.
export async function withOwnedTreeFixture(callback) {
  assert.equal(typeof callback, 'function')
  const workPin = folder(work)
  const root = fs.mkdtempSync(join(work, 'launcher-tree-ports-fixture.noindex-'))
  const rootStat = fs.lstatSync(root, { bigint: true })
  assert.ok(rootStat.isDirectory() && !rootStat.isSymbolicLink() && rootStat.uid === BigInt(process.getuid()))
  assert.equal(Number(rootStat.mode) & 0o777, 0o700)
  assert.equal(fs.realpathSync(root), root)
  const nodes = new Map([['', { kind:'directory', id:full(rootStat) }]])
  let created = 1, cleaned = false
  function normalize(relative, allowRoot = false) {
    assert.equal(typeof relative, 'string')
    assert.ok(Buffer.byteLength(relative) <= 4096 && !relative.includes('\0') && Buffer.from(relative).toString() === relative)
    const path = relative.normalize('NFD')
    assert.ok(Buffer.byteLength(path) <= 4096, 'Normalized fixture path exceeds 4096 bytes')
    assert.ok((allowRoot && path === '') || (path.length > 0 && path.split('/').every(part => part && part !== '.' && part !== '..')))
    return path
  }
  const absolute = relative => { const path = normalize(relative, true); return path ? root + '/' + path : root }
  const parent = relative => { const p = posix.dirname(relative); return p === '.' ? '' : p }
  function children(relative) {
    return [...nodes.keys()].filter(path => path !== '' && parent(path) === relative).map(path => posix.basename(path)).sort()
  }
  function names(relative) {
    return fs.readdirSync(absolute(relative), { encoding:'buffer' }).map(raw => new TextDecoder('utf-8', { fatal:true, ignoreBOM:true }).decode(raw)).sort()
  }
  function guard() {
    assert.deepEqual(folder(work), workPin)
    assert.equal(fs.realpathSync(root), root)
    for (const [relative, record] of nodes) {
      const path = absolute(relative), stat = fs.lstatSync(path, { bigint:true })
      assert.deepEqual(full(stat), record.id, 'Fixture identity changed: ' + relative)
      assert.equal(stat.uid, BigInt(process.getuid()))
      if (record.kind === 'directory') {
        assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
        assert.equal(fs.realpathSync(path), path)
        assert.deepEqual(names(relative), children(relative), 'Unknown fixture directory entry')
      } else if (record.kind === 'file') {
        assert.ok(stat.isFile() && !stat.isSymbolicLink())
      } else {
        assert.ok(stat.isSymbolicLink())
        assert.equal(fs.readlinkSync(path, 'utf8'), record.target)
      }
    }
  }
  function advanceParent(relative, old) {
    const current = full(fs.lstatSync(absolute(relative), { bigint:true }))
    assert.deepEqual(fixed(current), fixed(old))
    nodes.get(relative).id = current
    assert.deepEqual(names(relative), children(relative))
  }
  function ensureParents(relative) {
    const p = parent(relative)
    if (p && !nodes.has(p)) mkdir(p)
    assert.equal(nodes.get(p)?.kind, 'directory')
  }
  function absent(relative) {
    assert.ok(!nodes.has(relative), 'Fixture path is already registered')
    assert.throws(() => fs.lstatSync(absolute(relative)), { code:'ENOENT' })
    assert.ok(nodes.size < 64, 'Fixture path count exceeds its bound')
  }
  function mkdir(input) {
    const relative = normalize(input)
    if (nodes.has(relative)) { assert.equal(nodes.get(relative).kind, 'directory'); guard(); return absolute(relative) }
    ensureParents(relative); guard(); absent(relative)
    const p = parent(relative), old = nodes.get(p).id
    fs.mkdirSync(absolute(relative), { mode:0o700 })
    const stat = fs.lstatSync(absolute(relative), { bigint:true })
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink()); assert.equal(stat.uid, BigInt(process.getuid()))
    assert.equal(Number(stat.mode) & 0o777, 0o700)
    nodes.set(relative, { kind:'directory', id:full(stat) }); created++
    advanceParent(p, old); guard()
    return absolute(relative)
  }
  function content(value) {
    const bytes = Buffer.isBuffer(value) ? value : Buffer.from(value, 'utf8')
    assert.ok(bytes.length <= 262144, 'Fixture file exceeds 256 KiB')
    return bytes
  }
  function file(input, value, mode = 0o600) {
    const relative = normalize(input), bytes = content(value)
    assert.ok(Number.isSafeInteger(mode) && mode >= 0 && mode <= 0o777)
    ensureParents(relative); guard(); absent(relative)
    const p = parent(relative), old = nodes.get(p).id
    const fd = fs.openSync(absolute(relative), fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK, mode)
    const id = using(fd, () => {
      const stat = fs.fstatSync(fd, { bigint:true })
      assert.ok(stat.isFile() && stat.uid === BigInt(process.getuid()))
      fs.fchmodSync(fd, mode)
      fs.writeFileSync(fd, bytes); fs.fsyncSync(fd)
      return full(fs.fstatSync(fd, { bigint:true }))
    })
    assert.deepEqual(full(fs.lstatSync(absolute(relative), { bigint:true })), id)
    assert.equal(digestFile(absolute(relative), id), sha(bytes))
    nodes.set(relative, { kind:'file', id, bytes:bytes.length, sha256:sha(bytes) }); created++
    advanceParent(p, old); guard()
    return absolute(relative)
  }
  function target(relative, value) {
    assert.ok(typeof value === 'string' && value.length > 0 && !value.startsWith('/') && !value.includes('\0') && Buffer.byteLength(value) <= 4096)
    const resolved = posix.resolve('/fixture', parent(relative), value)
    assert.ok(resolved === '/fixture' || resolved.startsWith('/fixture/'), 'Fixture symlink escapes its root')
    return value
  }
  function symlink(input, value) {
    const relative = normalize(input), destination = target(relative, value)
    ensureParents(relative); guard(); absent(relative)
    const p = parent(relative), old = nodes.get(p).id
    fs.symlinkSync(destination, absolute(relative))
    const stat = fs.lstatSync(absolute(relative), { bigint:true })
    assert.ok(stat.isSymbolicLink()); assert.equal(stat.uid, BigInt(process.getuid()))
    nodes.set(relative, { kind:'symlink', id:full(stat), target:destination }); created++
    advanceParent(p, old); guard()
    return absolute(relative)
  }
  function write(input, value) {
    const relative = normalize(input), bytes = content(value)
    guard()
    const record = nodes.get(relative); assert.equal(record?.kind, 'file')
    const fd = fs.openSync(absolute(relative), fs.constants.O_WRONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK)
    const id = using(fd, () => {
      assert.deepEqual(full(fs.fstatSync(fd, { bigint:true })), record.id)
      fs.ftruncateSync(fd, 0); fs.writeFileSync(fd, bytes); fs.fsyncSync(fd)
      return full(fs.fstatSync(fd, { bigint:true }))
    })
    assert.deepEqual(fixed(id), fixed(record.id))
    assert.deepEqual(full(fs.lstatSync(absolute(relative), { bigint:true })), id)
    assert.equal(digestFile(absolute(relative), id), sha(bytes))
    record.id = id; record.bytes = bytes.length; record.sha256 = sha(bytes)
    guard()
  }
  function replaceSymlink(input, value) {
    const relative = normalize(input); target(relative, value); guard()
    const record = nodes.get(relative); assert.equal(record?.kind, 'symlink')
    const p = parent(relative), old = nodes.get(p).id
    fs.unlinkSync(absolute(relative)); nodes.delete(relative); advanceParent(p, old); guard()
    return symlink(relative, value)
  }
  function cleanup() {
    guard()
    const order = [...nodes.keys()].sort((a,b) => b.split('/').length - a.split('/').length || (a < b ? 1 : -1))
    for (const relative of order) {
      guard()
      const record = nodes.get(relative)
      assert.deepEqual(full(fs.lstatSync(absolute(relative), { bigint:true })), record.id)
      const p = relative === '' ? undefined : parent(relative), old = p === undefined ? undefined : nodes.get(p).id
      if (record.kind === 'directory') { assert.deepEqual(names(relative), []); fs.rmdirSync(absolute(relative)) }
      else fs.unlinkSync(absolute(relative))
      nodes.delete(relative)
      if (p !== undefined) advanceParent(p, old)
    }
    assert.throws(() => fs.lstatSync(root), { code:'ENOENT' })
    assert.deepEqual(folder(work), workPin); cleaned = true
  }
  const fx = Object.freeze({ root, mkdir, file, symlink, write, replaceSymlink, absolute,
    identity(input) { const relative = normalize(input, true); guard(); assert.ok(nodes.has(relative)); return { ...nodes.get(relative).id } } })
  const errors = []; let result
  try { result = await callback(fx) } catch (error) { errors.push(error) }
  try { cleanup() } catch (error) {
    errors.push(error)
    process.stderr.write(JSON.stringify({ event:'fixture-preserved', root, nodes:[...nodes].map(([path,record]) => ({ path, ...record })) }) + '\n')
  }
  histories.push(Object.freeze({ root, createdPaths:created, removedAll:cleaned }))
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Fixture callback and cleanup failed')
  return result
}
export const treeFixtureHistory = () => histories.map(row => ({ ...row }))
