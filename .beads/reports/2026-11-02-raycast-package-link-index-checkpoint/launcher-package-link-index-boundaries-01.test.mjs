import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createCompactLinkIndex } from './launcher-package-link-index-01.mjs'
import { resolveLiteralLink } from './launcher-package-link-resolver-01.mjs'

function digest(rows) {
  return createHash('sha256').update(rows.map(row => JSON.stringify(row) + '\n').join('')).digest('hex')
}

function capture(operation) {
  let threw = false
  let value
  try { operation() } catch (error) { threw = true; value = error }
  assert.equal(threw, true, 'operation must throw')
  return value
}

test('seals an empty complete namespace and returns no link for its root', () => {
  const index = createCompactLinkIndex({ root: 'tree', expectedCount: 0, expectedRowsSha256: digest([]) })
  const sealed = index.seal()
  assert.deepEqual(sealed, {
    complete: true,
    count: 0,
    rowsSha256: digest([]),
    retainedEncodedBytes: 2,
    resolverReserveBytes: 278528,
    capBytes: 4194304,
  })
  assert.ok(Object.isFrozen(sealed))
  assert.strictEqual(index.seal(), sealed)
  assert.equal(index.lookup('tree'), null)
})

test('seals ordered rows and supplies the complete namespace to the pure resolver', () => {
  const rows = [{ path: 'tree/a', target: 'b' }, { path: 'tree/b', target: 'leaf' }]
  const index = createCompactLinkIndex({ root: 'tree', expectedCount: rows.length, expectedRowsSha256: digest(rows) })
  for (const row of rows) index.add(row)
  const sealed = index.seal()
  assert.equal(sealed.complete, true)
  assert.equal(sealed.count, 2)
  assert.equal(sealed.rowsSha256, digest(rows))
  assert.ok(sealed.retainedEncodedBytes + sealed.resolverReserveBytes <= sealed.capBytes)
  assert.ok(Object.isFrozen(sealed))
  const result = resolveLiteralLink({ root: 'tree', path: 'tree/source', target: 'a', lookup: index.lookup })
  assert.equal(result.status, 'resolved')
  assert.equal(result.path, 'tree/leaf')
  assert.equal(result.expansions, 2)
})

test('stores an absolute target as data while the separate resolver rejects it', () => {
  const rows = [{ path: 'tree/link', target: '/outside/file' }]
  const index = createCompactLinkIndex({ root: 'tree', expectedCount: 1, expectedRowsSha256: digest(rows) })
  index.add(rows[0])
  index.seal()
  const entry = index.lookup('tree/link')
  assert.deepEqual(entry, { target: '/outside/file' })
  assert.ok(Object.isFrozen(entry))
  assert.throws(() => resolveLiteralLink({ root: 'tree', path: 'tree/source', target: entry.target, lookup: index.lookup }), /Absolute link target/)
})

test('fails stickily when the complete expected row count is missing', () => {
  const rows = [{ path: 'tree/a', target: 'x' }, { path: 'tree/b', target: 'y' }]
  const index = createCompactLinkIndex({ root: 'tree', expectedCount: 2, expectedRowsSha256: digest(rows) })
  index.add(rows[0])
  const error = capture(() => index.seal())
  assert.match(error.message, /count differs/)
  assert.strictEqual(capture(() => index.add(rows[1])), error)
  assert.strictEqual(capture(() => index.seal()), error)
})

test('rejects an extra row against a zero-row index and latches failure', () => {
  const index = createCompactLinkIndex({ root: 'tree', expectedCount: 0, expectedRowsSha256: digest([]) })
  const error = capture(() => index.add({ path: 'tree/a', target: 'x' }))
  assert.match(error.message, /Too many link rows/)
  assert.strictEqual(capture(() => index.seal()), error)
})

test('rejects a descriptor digest mismatch at seal and latches failure', () => {
  const rows = [{ path: 'tree/a', target: 'x' }]
  const index = createCompactLinkIndex({ root: 'tree', expectedCount: 1, expectedRowsSha256: '0'.repeat(64) })
  index.add(rows[0])
  const error = capture(() => index.seal())
  assert.match(error.message, /digest differs/)
  assert.strictEqual(capture(() => index.lookup('tree/a')), error)
})

test('rejects duplicate link paths and latches failure', () => {
  const rows = [{ path: 'tree/a', target: 'x' }, { path: 'tree/a', target: 'y' }]
  const index = createCompactLinkIndex({ root: 'tree', expectedCount: 2, expectedRowsSha256: digest(rows) })
  index.add(rows[0])
  const error = capture(() => index.add(rows[1]))
  assert.match(error.message, /Duplicate link path/)
  assert.strictEqual(capture(() => index.seal()), error)
})

test('rejects malformed row keys and latches failure', () => {
  const rows = [{ path: 'tree/a', target: 'x' }]
  const index = createCompactLinkIndex({ root: 'tree', expectedCount: 1, expectedRowsSha256: digest(rows) })
  const error = capture(() => index.add({ path: 'tree/a', target: 'x', extra: true }))
  assert.ok(error instanceof Error)
  assert.strictEqual(capture(() => index.seal()), error)
})

test('rejects invalid roots, counts, and descriptor digests', () => {
  for (const root of ['/tree', 'tree/../other', 'tree//other', 'tree/\0x']) {
    assert.throws(() => createCompactLinkIndex({ root, expectedCount: 0, expectedRowsSha256: digest([]) }))
  }
  for (const expectedCount of [-1, 1.5, 300001, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => createCompactLinkIndex({ root: 'tree', expectedCount, expectedRowsSha256: digest([]) }))
  }
  for (const expectedRowsSha256 of ['abc', 'A'.repeat(64), null]) {
    assert.throws(() => createCompactLinkIndex({ root: 'tree', expectedCount: 0, expectedRowsSha256 }))
  }
})

test('rejects noncanonical, outside, deep, or invalid-UTF8 paths', () => {
  const goodRows = [{ path: 'tree/ok', target: 'x' }]
  for (const path of ['/tree/a', 'outside/a', 'tree/../a', 'tree//a', 'tree/./a', 'tree/\0a', 'tree/\uD800', 'tree/' + Array(64).fill('x').join('/')]) {
    const index = createCompactLinkIndex({ root: 'tree', expectedCount: 1, expectedRowsSha256: digest(goodRows) })
    const error = capture(() => index.add({ path, target: 'x' }))
    assert.ok(error instanceof Error)
    assert.strictEqual(capture(() => index.seal()), error)
  }
})

test('rejects empty, oversized, NUL, and invalid-UTF8 literal targets', () => {
  for (const target of ['', 'x'.repeat(4097), 'bad\0target', '\uD800']) {
    const rows = [{ path: 'tree/a', target }]
    const index = createCompactLinkIndex({ root: 'tree', expectedCount: 1, expectedRowsSha256: digest(rows) })
    assert.throws(() => index.add(rows[0]))
  }
})

test('snapshots caller row data when adding it', () => {
  const row = { path: 'tree/a', target: 'original' }
  const expectedRowsSha256 = digest([row])
  const index = createCompactLinkIndex({ root: 'tree', expectedCount: 1, expectedRowsSha256 })
  index.add(row)
  row.path = 'tree/changed'
  row.target = 'changed'
  const sealed = index.seal()
  assert.equal(sealed.rowsSha256, expectedRowsSha256)
  assert.deepEqual(index.lookup('tree/a'), { target: 'original' })
  assert.equal(index.lookup('tree/changed'), null)
})

test('snapshots constructor options before caller mutation', () => {
  const rows = [{ path: 'tree/a', target: 'x' }]
  const options = { root: 'tree', expectedCount: 1, expectedRowsSha256: digest(rows) }
  const index = createCompactLinkIndex(options)
  options.root = 'other'
  options.expectedCount = 0
  options.expectedRowsSha256 = '0'.repeat(64)
  index.add(rows[0])
  assert.equal(index.seal().count, 1)
  assert.deepEqual(index.lookup('tree/a'), { target: 'x' })
})

test('makes add-after-seal failure sticky', () => {
  const rows = [{ path: 'tree/a', target: 'x' }]
  const index = createCompactLinkIndex({ root: 'tree', expectedCount: 1, expectedRowsSha256: digest(rows) })
  index.add(rows[0])
  index.seal()
  const error = capture(() => index.add({ path: 'tree/b', target: 'y' }))
  assert.match(error.message, /after sealing/)
  assert.strictEqual(capture(() => index.lookup('tree/a')), error)
})

test('rejects invalid lookup paths after sealing and latches failure', () => {
  const rows = [{ path: 'tree/a', target: 'x' }]
  const index = createCompactLinkIndex({ root: 'tree', expectedCount: 1, expectedRowsSha256: digest(rows) })
  index.add(rows[0])
  index.seal()
  const error = capture(() => index.lookup('outside/a'))
  assert.match(error.message, /escapes the fixed root/)
  assert.strictEqual(capture(() => index.lookup('tree/a')), error)
})

test('fails before completing the namespace when encoded metadata budget is exceeded', () => {
  const index = createCompactLinkIndex({ root: 'tree', expectedCount: 1000, expectedRowsSha256: '0'.repeat(64) })
  const target = 'x'.repeat(4091)
  let accepted = 0
  let error
  for (let i = 0; i < 1000; i += 1) {
    try { index.add({ path: 'tree/link' + i, target }); accepted += 1 }
    catch (value) { error = value; break }
  }
  assert.ok(error instanceof Error)
  assert.match(error.message, /metadata budget/)
  assert.ok(accepted > 0 && accepted < 1000)
  assert.strictEqual(capture(() => index.seal()), error)
  assert.strictEqual(capture(() => index.lookup('tree/link0')), error)
})
