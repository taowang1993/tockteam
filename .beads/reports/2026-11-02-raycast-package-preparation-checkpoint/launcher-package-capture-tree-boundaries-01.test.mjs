import assert from 'node:assert/strict'
import { test } from 'node:test'
import { captureTreeInventory } from './launcher-package-capture-tree-01.mjs'
import { captureFixture } from './launcher-package-capture-tree-fixture-01.mjs'

function setup() { return captureFixture() }
function cloneId(id, changes = {}) { return { ...id, ...Object.fromEntries(Object.entries(changes).map(([k,v]) => [k, String(v)])) } }
function addDir(f, path, ino, names = []) {
  f.entries.set(path, { identity: cloneId(f.entries.get('tool').identity, { ino, mode: 0o40755, size: 0, mtimeNs: ino, ctimeNs: ino }), names })
}
function addFile(f, path, ino, bytes = Buffer.from('abc'), mode = 0o100644) {
  const root = f.entries.get('tool').identity
  f.entries.set(path, { identity: cloneId(root, { ino, mode, size: bytes.length, mtimeNs: ino, ctimeNs: ino }), content: Buffer.from(bytes) })
}
function addLink(f, path, ino, target, mode = 0o120777) {
  const root = f.entries.get('tool').identity
  f.entries.set(path, { identity: cloneId(root, { ino, mode, size: Buffer.byteLength(target), mtimeNs: ino, ctimeNs: ino }), target })
}
function input(f, options = {}) { return captureTreeInventory(f.ports, { ...f.options, ...options }) }
function causeMatch(pattern) { return error => { assert.match(String(error?.message), pattern); return true } }

// Read-only fake ports only. These tests do not touch OS paths.
test('captures the initial unknown tree in canonical row order and reports no execution admission', () => {
  const f = setup(), result = input(f)
  assert.equal(result.snapshotComplete, true)
  assert.equal(result.toolExecutionAdmitted, false)
  assert.deepEqual(result.counts, { entries: 2, files: 1, directories: 1, symlinks: 0, fileBytes: 3 })
  assert.deepEqual(result.records.map(record => record.row.path), ['tool', 'tool/item'])
  assert.equal(result.records[1].row.sha256, f.digest(Buffer.from('abc')))
  assert.equal(result.rawLiteralLinksOnly, true)
  assert.equal(result.noTotalHeapBoundClaim, true)
})

test('deep-freezes snapshot records, rows, identities, and counts', () => {
  const result = input(setup())
  assert.ok(Object.isFrozen(result) && Object.isFrozen(result.records) && Object.isFrozen(result.counts))
  for (const record of result.records) assert.ok(Object.isFrozen(record) && Object.isFrozen(record.row) && Object.isFrozen(record.identity))
  assert.throws(() => { result.records[0].row.path = 'changed' }, TypeError)
})

test('captures a zero-byte file and nested directories', () => {
  const f = setup()
  f.entries.get('tool').names = ['sub']
  addDir(f, 'tool/sub', 3, ['empty'])
  addFile(f, 'tool/sub/empty', 4, Buffer.alloc(0))
  const result = input(f)
  assert.deepEqual(result.counts, { entries: 3, files: 1, directories: 2, symlinks: 0, fileBytes: 0 })
  assert.deepEqual(result.records.map(r => r.row.path), ['tool', 'tool/sub', 'tool/sub/empty'])
  assert.equal(result.records[2].row.bytes, 0)
})

test('captures an empty root directory', () => {
  const f = setup(); f.entries.get('tool').names = []
  const result = input(f)
  assert.deepEqual(result.counts, { entries: 1, files: 0, directories: 1, symlinks: 0, fileBytes: 0 })
})

test('preserves a dangling or external symlink literal without claiming it is safe', () => {
  const f = setup(); f.entries.get('tool').names = ['item', 'link']
  addLink(f, 'tool/link', 3, '../../outside/target')
  const result = input(f)
  assert.deepEqual(result.records[2].row, { path: 'tool/link', symlink: '../../outside/target', mode: 0o120777 })
  assert.equal(result.rawLiteralLinksOnly, true)
  assert.equal(result.toolExecutionAdmitted, false)
})

test('rejects same-size content mutation between first and second hash passes despite forged stable identity', () => {
  const f = setup(), original = f.ports.hashFile.bind(f.ports)
  let first = true
  const ports = { ...f.ports, hashFile(path, bytes, identity) {
    const measured = original(path, bytes, identity)
    if (first) { first = false; f.entries.get(path).content = Buffer.from('xyz') }
    return measured
  } }
  assert.throws(() => captureTreeInventory(ports, f.options), causeMatch(/File SHA-256 differs/))
})

test('rejects file identity drift after the first payload read', () => {
  const f = setup(), original = f.ports.hashFile.bind(f.ports)
  const ports = { ...f.ports, hashFile(path, bytes, identity) {
    const measured = original(path, bytes, identity)
    f.entries.get(path).identity.ino = String(Number(f.entries.get(path).identity.ino) + 20)
    return measured
  } }
  assert.throws(() => captureTreeInventory(ports, f.options))
})

test('rejects root identity drift during file hashing', () => {
  const f = setup(), original = f.ports.hashFile.bind(f.ports)
  const ports = { ...f.ports, hashFile(path, bytes, identity) {
    const measured = original(path, bytes, identity)
    f.entries.get('tool').identity.ctimeNs = '77'
    return measured
  } }
  assert.throws(() => captureTreeInventory(ports, f.options), causeMatch(/Source ancestor changed/))
})

test('rejects changed namespace during the verifier second pass', () => {
  const f = setup(), originalHash = f.ports.hashFile.bind(f.ports), originalNames = f.ports.names.bind(f.ports)
  let hashes = 0
  const ports = { ...f.ports,
    hashFile(path, bytes, identity) {
      const result = originalHash(path, bytes, identity)
      if (++hashes === 1) f.entries.get('tool').names = []
      return result
    },
    names(path, maxCount, maxBytes) { return originalNames(path, maxCount, maxBytes) },
  }
  assert.throws(() => captureTreeInventory(ports, f.options))
})

test('rejects namespace mutation during post-read verification', () => {
  const f = setup(), originalHash = f.ports.hashFile.bind(f.ports)
  let hashes = 0
  const ports = { ...f.ports, hashFile(path, bytes, identity) {
    const result = originalHash(path, bytes, identity)
    if (++hashes === 2) f.entries.get('tool').names = []
    return result
  } }
  assert.throws(() => captureTreeInventory(ports, f.options))
  assert.equal(hashes, 2, 'The mutation must occur after both payload reads')
})

test('requires an explicit complete EOF seal from names', () => {
  const f = setup()
  const ports = { ...f.ports, names(path, count, bytes) { const value = f.ports.names(path, count, bytes); return { ...value, complete: false } } }
  assert.throws(() => captureTreeInventory(ports, f.options), causeMatch(/EOF seal/))
})

test('rejects duplicate names, path separators, and malformed UTF-8 strings', () => {
  for (const names of [['item', 'item'], ['bad/name'], ['bad\ud800']]) {
    const f = setup(); f.entries.get('tool').names = names
    assert.throws(() => input(f))
  }
})

test('rejects non-normalized root values', () => {
  for (const root of ['', '.', '..', 'a/b', '/tool']) {
    const f = setup()
    assert.throws(() => input(f, { root }))
  }
})

test('rejects paths deeper than the fixed 64-component cap', () => {
  const f = setup()
  let parent = 'tool'
  for (let i = 0; i < 64; i++) {
    const child = `${parent}/d`
    f.entries.get(parent).names = ['d']
    addDir(f, child, i + 10, [])
    parent = child
  }
  assert.throws(() => input(f), causeMatch(/depth/i))
})

test('rejects entry-count overflow before hashing file payloads', () => {
  const f = setup(), original = f.ports.hashFile.bind(f.ports)
  let hashes = 0
  const ports = { ...f.ports, names(path, count, bytes) { return { names: [...f.entries.get(path).names], complete: true } }, hashFile(...args) { hashes++; return original(...args) } }
  assert.throws(() => captureTreeInventory(ports, { ...f.options, maxEntries: 1 }))
  assert.equal(hashes, 0)
})

test('rejects encoded metadata budget before the first payload hash', () => {
  const f = setup(), original = f.ports.hashFile.bind(f.ports)
  let hashes = 0
  const ports = { ...f.ports, hashFile(...args) { hashes++; return original(...args) } }
  assert.throws(() => captureTreeInventory(ports, { ...f.options, maxEncodedBytes: 2 }), causeMatch(/metadata exceeds its cap/))
  assert.equal(hashes, 0)
})

test('rejects wrong ownership and write permissions', () => {
  for (const change of [
    id => { id.uid = '999' },
    id => { id.mode = String(0o100666) },
    id => { id.mode = String(0o104755) },
    id => { id.mode = String(0o140755) },
  ]) {
    const f = setup(); change(f.entries.get('tool/item').identity)
    assert.throws(() => input(f))
  }
})

test('rejects special bits and group/other write on directories', () => {
  for (const mode of [0o41755, 0o40775]) {
    const f = setup(); f.entries.get('tool').identity.mode = String(mode)
    assert.throws(() => input(f))
  }
})

test('rejects malformed measured SHA and identity', () => {
  const f = setup(), original = f.ports.hashFile.bind(f.ports)
  const badSha = { ...f.ports, hashFile(...args) { return { ...original(...args), sha256: 'nope' } } }
  assert.throws(() => captureTreeInventory(badSha, f.options))
  const badIdentity = { ...f.ports, hashFile(...args) { return { ...original(...args), identity: { dev: '1' } } } }
  assert.throws(() => captureTreeInventory(badIdentity, f.options))
})

test('rejects a symlink literal changed between passes', () => {
  const f = setup(); f.entries.get('tool').names = ['item', 'link']; addLink(f, 'tool/link', 3, 'missing')
  const original = f.ports.readLink.bind(f.ports); let reads = 0
  const ports = { ...f.ports, readLink(path) { const value = original(path); return ++reads === 1 ? value : 'changed' } }
  assert.throws(() => captureTreeInventory(ports, f.options), causeMatch(/Symlink target differs/))
})

test('rejects native async port methods and thenable port results', () => {
  const f = setup()
  assert.throws(() => captureTreeInventory({ ...f.ports, stat: async path => f.ports.stat(path) }, f.options), /synchronous/)
  const thenable = { then(resolve) { resolve(f.ports.stat('tool')) } }
  assert.throws(() => captureTreeInventory({ ...f.ports, stat() { return thenable } }, f.options), /synchronous/)
})
