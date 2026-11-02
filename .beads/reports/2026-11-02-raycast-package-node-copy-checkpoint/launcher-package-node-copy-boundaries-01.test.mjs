import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { createNodeTreeCopyPorts } from './launcher-package-node-copy-01.mjs'
import { identity, nodeCopyFixture } from './launcher-package-node-copy-fixture-01.mjs'

const rootPath = '/fixture/source/tree'
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
function setup() {
  const fixture = nodeCopyFixture()
  fixture.options.sourceRootIdentity = identity(fixture.nodes.get(rootPath).stat)
  return fixture
}
function ports(fixture, io = fixture.io) {
  return createNodeTreeCopyPorts(fixture.options, io)
}
function causeText(error) {
  const parts = [], seen = new Set()
  function visit(current) {
    if (!current || seen.has(current)) return
    seen.add(current); parts.push(String(current.message))
    visit(current.cause)
    if (Array.isArray(current.errors)) current.errors.forEach(visit)
  }
  visit(error)
  return parts.join('\n')
}
function fileDescription(fixture, path, bytes) {
  const node = fixture.nodes.get(path)
  return { path: path.slice('/fixture/source/'.length), bytes: bytes.length, sha256: hash(bytes), mode: Number(node.stat.mode) }
}
function sourceIdentity(fixture, path) { return identity(fixture.nodes.get(path).stat) }

// Each case uses only the in-memory fixture filesystem.
test('copies and finalizes the fixed root with frozen provisional counts', () => {
  const f = setup(), p = ports(f)
  p.directory({ path: 'tree', directory: true, mode: 0o40555 })
  const result = p.finish()
  assert.deepEqual(Object.fromEntries(['entries','directories','files','symlinks','fileBytes','provisional'].map(key => [key,result[key]])), { entries: 1, directories: 1, files: 0, symlinks: 0, fileBytes: 0, provisional: true })
  assert.equal(Object.isFrozen(result), true)
  assert.equal(Number(f.nodes.get('/fixture/destination/tree').stat.mode), 0o40555)
})

test('rejects destination base drift before creating the root', t => {
  const f = setup(), p = ports(f)
  f.nodes.get('/fixture/destination').stat.ctimeNs++
  let first
  try { p.directory({ path: 'tree', directory: true, mode: 0o40555 }) } catch (e) { first = e }
  assert.ok(first)
  assert.equal(f.nodes.has('/fixture/destination/tree'), false)
  assert.throws(() => p.finish(), e => e === first)
})

test('wraps a false outer guard and keeps the same sticky failure', () => {
  const f = setup()
  f.options.guardSource = () => { throw null }
  const p = ports(f)
  let first
  try { p.directory({ path: 'tree', directory: true, mode: 0o40555 }) } catch (e) { first = e }
  assert.ok(first)
  assert.equal(first.cause, null)
  assert.throws(() => p.directory({ path: 'tree', directory: true, mode: 0o40555 }), e => e === first)
  assert.equal(f.nodes.has('/fixture/destination/tree'), false)
})

test('rejects asynchronous guards at construction', () => {
  const f = setup()
  f.options.guardDestination = async () => {}
  assert.throws(() => ports(f), /synchronous/)
})

test('preserves a pre-existing destination root', () => {
  const f = setup(), existing = f.addDirectory('/fixture/destination/tree', 0o40755)
  f.options.destinationBaseIdentity = identity(f.nodes.get('/fixture/destination').stat)
  const ino = existing.stat.ino
  f.options.sourceRootIdentity = identity(f.nodes.get(rootPath).stat)
  const p = ports(f)
  assert.throws(() => p.directory({ path: 'tree', directory: true, mode: 0o40555 }), /Private tree copy stopped/)
  assert.equal(f.nodes.get('/fixture/destination/tree').stat.ino, ino)
})

test('rejects unsafe and non-normalized root paths before filesystem changes', () => {
  for (const root of ['../tree', 'a/b', '.', '']) {
    const f = setup(); f.options.root = root
    assert.throws(() => ports(f))
    assert.equal(f.nodes.has('/fixture/destination/tree'), false)
  }
})

test('rejects paths outside the root and traversal components', () => {
  for (const path of ['other', 'tree/../escape', 'tree//child', 'tree/./child']) {
    const f = setup(), p = ports(f)
    assert.throws(() => p.directory({ path, directory: true, mode: 0o40755 }), /Private tree copy stopped/)
    assert.equal(f.nodes.has('/fixture/destination/tree'), false)
  }
})

test('rejects a destination parent replaced before a child entry', () => {
  const f = setup(), p = ports(f)
  p.directory({ path: 'tree', directory: true, mode: 0o40555 })
  const parent = f.nodes.get('/fixture/destination/tree')
  parent.stat.ino += 1000n
  let first
  try { p.directory({ path: 'tree/child', directory: true, mode: 0o40755 }) } catch (e) { first = e }
  assert.ok(first)
  assert.equal(f.nodes.has('/fixture/destination/tree/child'), false)
  assert.match(causeText(first), /Destination parent changed|Destination ancestor changed|identity changed/)
})

test('rejects special permission bits on directories before creating them', () => {
  const f = setup()
  f.nodes.get(rootPath).stat.mode = 0o41555n
  f.options.sourceRootIdentity = identity(f.nodes.get(rootPath).stat)
  let p
  assert.throws(() => {
    p = ports(f)
    p.directory({ path: 'tree', directory: true, mode: 0o41555 })
  })
  assert.equal(f.nodes.has('/fixture/destination/tree'), false)
})

test('rejects special permission bits on files before opening a destination file', () => {
  const f = setup(), bytes = Buffer.from('payload')
  const source = f.addFile(rootPath + '/file', bytes, 0o104755)
  f.options.sourceRootIdentity = identity(f.nodes.get(rootPath).stat)
  const p = ports(f)
  p.directory({ path: 'tree', directory: true, mode: 0o40555 })
  assert.throws(() => p.file(fileDescription(f, rootPath + '/file', bytes), identity(source.stat)), /Private tree copy stopped/)
  assert.equal(f.nodes.has('/fixture/destination/tree/file'), false)
})

test('closes file descriptors and preserves partial output after source ancestor drift during reads', () => {
  const f = setup(), bytes = Buffer.alloc(30000, 0x6a)
  const source = f.addFile(rootPath + '/large', bytes)
  f.options.sourceRootIdentity = identity(f.nodes.get(rootPath).stat)
  let changed = false
  const io = { ...f.io, readSync(...args) {
    const n = f.io.readSync(...args)
    if (!changed && n) { changed = true; f.nodes.get(rootPath).stat.ctimeNs++ }
    return n
  } }
  const p = ports(f, io)
  p.directory({ path: 'tree', directory: true, mode: 0o40555 })
  let first
  try { p.file(fileDescription(f, rootPath + '/large', bytes), identity(source.stat)) } catch (e) { first = e }
  assert.ok(first)
  assert.match(causeText(first), /Source ancestor changed/)
  assert.equal(f.fds.size, 0)
  assert.ok(f.closed.size >= 1)
  assert.ok(f.nodes.has('/fixture/destination/tree/large'))
  assert.throws(() => p.finish(), e => e === first)
})

test('closes file descriptors and preserves partial output after destination ancestor drift during reads', () => {
  const f = setup(), bytes = Buffer.alloc(30000, 0x6b)
  const source = f.addFile(rootPath + '/large', bytes)
  f.options.sourceRootIdentity = identity(f.nodes.get(rootPath).stat)
  let changed = false
  const io = { ...f.io, readSync(...args) {
    const n = f.io.readSync(...args)
    if (!changed && n) { changed = true; f.nodes.get('/fixture/destination/tree').stat.ctimeNs++ }
    return n
  } }
  const p = ports(f, io)
  p.directory({ path: 'tree', directory: true, mode: 0o40555 })
  let first
  try { p.file(fileDescription(f, rootPath + '/large', bytes), identity(source.stat)) } catch (e) { first = e }
  assert.ok(first)
  assert.match(causeText(first), /Destination parent changed|Destination ancestor changed/)
  assert.equal(f.fds.size, 0)
  assert.ok(f.closed.size >= 1)
  assert.ok(f.nodes.has('/fixture/destination/tree/large'))
})

test('keeps a successful file result provisional without claiming a destination hash', () => {
  const f = setup(), bytes = Buffer.from('verified source payload')
  const source = f.addFile(rootPath + '/file', bytes)
  f.options.sourceRootIdentity = identity(f.nodes.get(rootPath).stat)
  const p = ports(f)
  p.directory({ path: 'tree', directory: true, mode: 0o40555 })
  const result = p.file(fileDescription(f, rootPath + '/file', bytes), identity(source.stat))
  assert.equal(result.provisional, true)
  assert.equal(Object.hasOwn(result, 'sha256'), false)
  assert.equal(f.nodes.get('/fixture/destination/tree/file').content.toString(), bytes.toString())
  assert.equal(p.finish().files, 1)
})

test('rejects file content hash mismatch and closes descriptors', () => {
  const f = setup(), bytes = Buffer.from('payload')
  const source = f.addFile(rootPath + '/file', bytes)
  f.options.sourceRootIdentity = identity(f.nodes.get(rootPath).stat)
  const p = ports(f)
  p.directory({ path: 'tree', directory: true, mode: 0o40555 })
  const row = fileDescription(f, rootPath + '/file', bytes); row.sha256 = '0'.repeat(64)
  let first
  try { p.file(row, identity(source.stat)) } catch (e) { first = e }
  assert.ok(first)
  assert.equal(f.fds.size, 0)
  assert.ok(f.closed.size >= 1)
  assert.throws(() => p.finish(), e => e === first)
})

test('wraps source read failures, closes descriptors, and preserves output', () => {
  const f = setup(), bytes = Buffer.alloc(20000, 0x61)
  const source = f.addFile(rootPath + '/file', bytes)
  f.options.sourceRootIdentity = identity(f.nodes.get(rootPath).stat)
  const io = { ...f.io, readSync() { throw new Error('injected source read failure') } }
  const p = ports(f, io)
  p.directory({ path: 'tree', directory: true, mode: 0o40555 })
  let first
  try { p.file(fileDescription(f, rootPath + '/file', bytes), identity(source.stat)) } catch (e) { first = e }
  assert.ok(first)
  assert.match(causeText(first), /injected source read failure/)
  assert.equal(f.fds.size, 0)
  assert.ok(f.nodes.has('/fixture/destination/tree/file'))
})

test('preserves a valid relative link literal and final link mode', () => {
  const f = setup()
  f.addDirectory(rootPath + '/sub', 0o40755)
  f.addFile(rootPath + '/data', Buffer.from('x'))
  f.addLink(rootPath + '/sub/alias', '../data')
  f.options.sourceRootIdentity = identity(f.nodes.get(rootPath).stat)
  f.options.lookup = path => path === 'tree/sub/alias' ? { target: '../data' } : null
  const p = ports(f)
  p.directory({ path: 'tree', directory: true, mode: 0o40555 })
  p.directory({ path: 'tree/sub', directory: true, mode: 0o40755 })
  p.symlink({ path: 'tree/sub/alias', symlink: '../data', mode: 0o120755 })
  assert.equal(f.nodes.get('/fixture/destination/tree/sub/alias').target, '../data')
  assert.equal(Number(f.nodes.get('/fixture/destination/tree/sub/alias').stat.mode), 0o120755)
  assert.equal(p.finish().symlinks, 1)
})

test('rejects link mode drift against the authenticated full link mode', () => {
  const f = setup()
  f.addLink(rootPath + '/link', 'target')
  f.options.sourceRootIdentity = identity(f.nodes.get(rootPath).stat)
  f.options.lookup = path => path === 'tree/link' ? { target: 'target' } : null
  const p = ports(f)
  p.directory({ path: 'tree', directory: true, mode: 0o40555 })
  assert.throws(() => p.symlink({ path: 'tree/link', symlink: 'target', mode: 0o120755 | 0o4000 }), /Private tree copy stopped/)
  assert.equal(f.nodes.has('/fixture/destination/tree/link'), false)
})


test('rejects source link mode drift independently of its literal', () => {
  const f = setup()
  const link = f.addLink(rootPath + '/link', 'target', 0o120700)
  f.options.sourceRootIdentity = identity(f.nodes.get(rootPath).stat)
  f.options.lookup = path => path === 'tree/link' ? { target: 'target' } : null
  const p = ports(f)
  p.directory({ path: 'tree', directory: true, mode: 0o40555 })
  assert.throws(() => p.symlink({ path: 'tree/link', symlink: 'target', mode: 0o120755 }), /Private tree copy stopped/)
  assert.equal(f.nodes.has('/fixture/destination/tree/link'), false)
  assert.equal(Number(link.stat.mode), 0o120700)
})

test('rejects source link literal drift independently of its mode', () => {
  const f = setup()
  const link = f.addLink(rootPath + '/link', 'target', 0o120755)
  f.options.sourceRootIdentity = identity(f.nodes.get(rootPath).stat)
  f.options.lookup = path => path === 'tree/link' ? { target: 'different' } : null
  const p = ports(f)
  p.directory({ path: 'tree', directory: true, mode: 0o40555 })
  assert.throws(() => p.symlink({ path: 'tree/link', symlink: 'different', mode: 0o120755 }), /Private tree copy stopped/)
  assert.equal(f.nodes.has('/fixture/destination/tree/link'), false)
  assert.equal(link.target, 'target')
})

test('wraps close failures after closing descriptors and preserves provisional output', () => {
  const f = setup(), bytes = Buffer.from('close failure payload')
  const source = f.addFile(rootPath + '/file', bytes)
  f.options.sourceRootIdentity = identity(f.nodes.get(rootPath).stat)
  const io = { ...f.io, closeSync(fd) { const descriptor = f.fds.get(fd); f.io.closeSync(fd); if (descriptor?.path.endsWith('/file')) throw new Error('injected close failure') } }
  const p = ports(f, io)
  p.directory({ path: 'tree', directory: true, mode: 0o40555 })
  let first
  try { p.file(fileDescription(f, rootPath + '/file', bytes), identity(source.stat)) } catch (e) { first = e }
  assert.ok(first)
  assert.match(causeText(first), /injected close failure/)
  assert.equal(f.fds.size, 0)
  assert.ok(f.nodes.has('/fixture/destination/tree/file'))
  assert.throws(() => p.finish(), e => e === first)
})

test('rejects link cycles, escapes, internal parent traversal, and unresolved targets before creation', () => {
  for (const target of ['link', '../../escape', 'dir/../file', '/absolute', 'missing']) {
    const f = setup()
    f.addLink(rootPath + '/link', target)
    f.options.sourceRootIdentity = identity(f.nodes.get(rootPath).stat)
    f.options.lookup = path => path === 'tree/link' ? { target } : (target === 'missing' && path === 'tree/missing' ? { pending: true } : null)
    const p = ports(f)
    p.directory({ path: 'tree', directory: true, mode: 0o40555 })
    assert.throws(() => p.symlink({ path: 'tree/link', symlink: target, mode: 0o120755 }), /Private tree copy stopped/)
    assert.equal(f.nodes.has('/fixture/destination/tree/link'), false)
  }
})

test('rejects use after finish with a sticky provisional failure', () => {
  const f = setup(), p = ports(f)
  p.directory({ path: 'tree', directory: true, mode: 0o40555 })
  p.finish()
  let first
  try { p.directory({ path: 'tree/extra', directory: true, mode: 0o40755 }) } catch (e) { first = e }
  assert.ok(first)
  assert.match(first.message, /Private tree copy stopped/)
  assert.throws(() => p.finish(), e => e === first)
})
