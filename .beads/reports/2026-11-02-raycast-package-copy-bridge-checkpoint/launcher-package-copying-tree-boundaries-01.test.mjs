import test from 'node:test'
import assert from 'node:assert/strict'
import { createCopyingTreeVerifier } from './launcher-package-copying-tree-01.mjs'
import { copyingTreeFixture } from './launcher-package-copying-tree-fixture-01.mjs'

function capture(operation) {
  let threw = false
  let value
  try { operation() } catch (error) { threw = true; value = error }
  assert.equal(threw, true, 'operation must throw, including when its value is falsy')
  return { threw, value }
}

function create(f) {
  return createCopyingTreeVerifier(f.source, f.copy, f.options)
}

function copyThrough(tree, rows) {
  for (const row of rows) tree.consume(row)
  return tree
}

test('rejects extra row keys without invoking a destination callback for that row', () => {
  const f = copyingTreeFixture()
  const tree = create(f)
  const error = capture(() => tree.consume({ ...f.rows[0], extra: true })).value
  assert.ok(error instanceof Error)
  assert.equal(f.writes.length, 0)
  assert.equal(f.finishes.length, 0)
})

test('rejects a source directory mode mismatch before copying that directory', () => {
  const f = copyingTreeFixture()
  const tree = create(f)
  const row = { ...f.rows[0], mode: 0o40700 }
  capture(() => tree.consume(row))
  assert.equal(f.writes.length, 0)
  assert.equal(f.finishes.length, 0)
})

test('rejects a source file mode mismatch before invoking its file copy callback', () => {
  const f = copyingTreeFixture()
  f.ids.get('tree/data').mode = String(0o100600)
  const tree = create(f)
  tree.consume(f.rows[0])
  const before = f.writes.length
  capture(() => tree.consume(f.rows[1]))
  assert.equal(f.writes.length, before)
  assert.equal(f.writes.some(row => row.kind === 'file'), false)
})

test('rejects a source link-target mismatch before copying the link', () => {
  const f = copyingTreeFixture()
  f.source.readLink = () => 'other'
  const tree = create(f)
  for (const row of f.rows.slice(0, 3)) tree.consume(row)
  const before = f.writes.length
  capture(() => tree.consume(f.rows[3]))
  assert.equal(f.writes.length, before)
  assert.equal(f.writes.some(row => row.kind === 'symlink'), false)
})

test('keeps a provisional file copy failed when its measured source digest is wrong', () => {
  const f = copyingTreeFixture()
  const original = f.copy.file
  f.copy.file = (row, id) => {
    const result = original(row, id)
    return { ...result, source: { ...result.source, sha256: '0'.repeat(64) } }
  }
  const tree = create(f)
  tree.consume(f.rows[0])
  const failure = capture(() => tree.consume(f.rows[1]))
  assert.ok(f.writes.some(row => row.kind === 'file'), 'the provisional copy callback ran')
  assert.equal(f.finishes.length, 0)
  assert.strictEqual(capture(() => tree.finish()).value, failure.value)
  assert.equal(f.finishes.length, 0)
})

test('latches a directory callback error before later rows or finish', () => {
  const f = copyingTreeFixture()
  const problem = new Error('directory copy failed')
  f.copy.directory = () => { throw problem }
  const tree = create(f)
  const failure = capture(() => tree.consume(f.rows[0]))
  assert.strictEqual(failure.value, problem)
  assert.strictEqual(capture(() => tree.consume(f.rows[1])).value, problem)
  assert.strictEqual(capture(() => tree.finish()).value, problem)
  assert.equal(f.finishes.length, 0)
})

test('latches a file callback error after the source row reaches its copy port', () => {
  const f = copyingTreeFixture()
  const problem = new Error('file copy failed')
  f.copy.file = () => { throw problem }
  const tree = create(f)
  tree.consume(f.rows[0])
  const failure = capture(() => tree.consume(f.rows[1]))
  assert.strictEqual(failure.value, problem)
  assert.strictEqual(capture(() => tree.consume(f.rows[2])).value, problem)
  assert.equal(f.finishes.length, 0)
})

test('latches a falsy symlink callback error', () => {
  const f = copyingTreeFixture()
  f.copy.symlink = () => { throw undefined }
  const tree = create(f)
  for (const row of f.rows.slice(0, 3)) tree.consume(row)
  assert.equal(capture(() => tree.consume(f.rows[3])).value, undefined)
  assert.equal(capture(() => tree.finish()).value, undefined)
  assert.equal(f.finishes.length, 0)
})

test('latches a falsy finish callback error', () => {
  const f = copyingTreeFixture()
  let called = false
  f.copy.finish = () => { called = true; throw null }
  const tree = create(f)
  copyThrough(tree, f.rows)
  assert.equal(capture(() => tree.finish()).value, null)
  assert.equal(called, true)
  assert.equal(capture(() => tree.finish()).value, null)
})

test('rejects missing and asynchronous copy ports before reading source rows', () => {
  const missing = copyingTreeFixture()
  delete missing.copy.file
  assert.throws(() => create(missing), /Missing copy port file/)
  assert.equal(missing.readPaths.length, 0)

  const asynchronous = copyingTreeFixture()
  asynchronous.copy.directory = async () => {}
  assert.throws(() => create(asynchronous), /Copy ports must be synchronous/)
  assert.equal(asynchronous.readPaths.length, 0)
})

test('rejects thenable copy ports, absorbs their rejection, and latches the failure', () => {
  const f = copyingTreeFixture()
  f.copy.directory = () => Promise.reject(new Error('thenable rejected'))
  const tree = create(f)
  const failure = capture(() => tree.consume(f.rows[0]))
  assert.ok(failure.value instanceof Error)
  assert.match(failure.value.message, /synchronously/)
  assert.strictEqual(capture(() => tree.finish()).value, failure.value)
  assert.equal(f.finishes.length, 0)
})

test('a post-read request before finish fails sticky without invoking copy finish', () => {
  const f = copyingTreeFixture()
  const tree = create(f)
  const failure = capture(() => tree.verifyPostRead())
  assert.ok(failure.value instanceof Error)
  assert.match(failure.value.message, /before finishing/)
  assert.strictEqual(capture(() => tree.finish()).value, failure.value)
  assert.equal(f.finishes.length, 0)
})

test('refuses source rows after finish', () => {
  const f = copyingTreeFixture()
  const tree = create(f)
  copyThrough(tree, f.rows)
  const result = tree.finish()
  assert.equal(result.copiesProvisional, true)
  capture(() => tree.consume(f.rows[0]))
  assert.equal(f.finishes.length, 1)
})

test('post-read name drift rejects while copied outputs remain provisional', () => {
  const f = copyingTreeFixture()
  const tree = create(f)
  copyThrough(tree, f.rows)
  assert.equal(tree.finish().copiesProvisional, true)
  f.names.set('tree', ['data', 'empty', 'link', 'new-entry'])
  const failure = capture(() => tree.verifyPostRead())
  assert.ok(failure.value instanceof Error)
  assert.equal(f.writes.length, 4)
  assert.strictEqual(capture(() => tree.verifyPostRead()).value, failure.value)
})

test('post-read metadata drift rejects while copied outputs remain provisional', () => {
  const f = copyingTreeFixture()
  const tree = create(f)
  copyThrough(tree, f.rows)
  assert.equal(tree.finish().copiesProvisional, true)
  const identity = f.ids.get('tree/data')
  f.ids.set('tree/data', { ...identity, ctimeNs: '2' })
  const failure = capture(() => tree.verifyPostRead())
  assert.ok(failure.value instanceof Error)
  assert.equal(f.writes.length, 4)
})

test('snapshots the caller row before a copy callback mutates it', () => {
  const f = copyingTreeFixture()
  const caller = { ...f.rows[1] }
  const original = f.copy.file
  f.copy.file = (row, id) => {
    caller.sha256 = '0'.repeat(64)
    caller.path = 'attacker/changed'
    return original(row, id)
  }
  const tree = create(f)
  tree.consume(f.rows[0])
  tree.consume(caller)
  tree.consume(f.rows[2])
  tree.consume(f.rows[3])
  assert.equal(caller.path, 'attacker/changed')
  assert.equal(f.writes.find(row => row.kind === 'file').row.path, 'tree/data')
  assert.equal(tree.finish().copiesProvisional, true)
})


test('rejects a file copy result that is not marked provisional and latches failure', () => {
  const f = copyingTreeFixture()
  const original = f.copy.file
  f.copy.file = (row, id) => {
    const result = original(row, id)
    return { ...result, provisional: false }
  }
  const tree = create(f)
  tree.consume(f.rows[0])
  const failure = capture(() => tree.consume(f.rows[1]))
  assert.ok(failure.value instanceof Error)
  assert.match(failure.value.message, /remain provisional/)
  assert.ok(f.writes.some(row => row.kind === 'file'), 'the provisional file effect remains recorded')
  assert.strictEqual(capture(() => tree.finish()).value, failure.value)
  assert.equal(f.finishes.length, 0)
})
