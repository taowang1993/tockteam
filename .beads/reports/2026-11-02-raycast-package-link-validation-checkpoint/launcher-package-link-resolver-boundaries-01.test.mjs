import test from 'node:test'
import assert from 'node:assert/strict'
import { LITERAL_LINK_LIMITS, resolveLiteralLink } from './launcher-package-link-resolver-01.mjs'

function mapLookup(entries) {
  const table = new Map(Object.entries(entries))
  const seen = []
  return { seen, lookup(path) { seen.push(path); return table.has(path) ? table.get(path) : null } }
}

test('resolves a root-contained literal target with a complete namespace', () => {
  const { lookup, seen } = mapLookup({})
  const result = resolveLiteralLink({ root: 'tree', path: 'tree/dir/link', target: 'assets/file', lookup })
  assert.deepEqual(result, { status: 'resolved', path: 'tree/dir/assets/file', expansions: 0 })
  assert.ok(seen.every(path => path.startsWith('tree/')))
  assert.ok(Object.isFrozen(result))
})

test('allows parent components only before an ordinary target name', () => {
  const { lookup } = mapLookup({})
  const result = resolveLiteralLink({ root: 'tree', path: 'tree/dir/link', target: '../shared/file', lookup })
  assert.equal(result.status, 'resolved')
  assert.equal(result.path, 'tree/shared/file')
})

test('expands an indirect alias and keeps the suffix under the fixed root', () => {
  const { lookup, seen } = mapLookup({ 'tree/dir/link': { target: '../real' } })
  const result = resolveLiteralLink({ root: 'tree', path: 'tree/source', target: 'dir/link/child/file', lookup })
  assert.equal(result.status, 'resolved')
  assert.equal(result.path, 'tree/real/child/file')
  assert.equal(result.expansions, 1)
  assert.ok(seen.every(path => path.startsWith('tree/')))
})

test('reports the first known pending alias', () => {
  const { lookup } = mapLookup({ 'tree/dir/link': { pending: true } })
  const result = resolveLiteralLink({ root: 'tree', path: 'tree/source', target: 'dir/link/child', lookup })
  assert.deepEqual(result, { status: 'needs-target', path: 'tree/dir/link/child', linkPath: 'tree/dir/link', expansions: 0 })
})

test('detects a self-cycle after one alias expansion', () => {
  const { lookup } = mapLookup({ 'tree/a': { target: 'a' } })
  const result = resolveLiteralLink({ root: 'tree', path: 'tree/source', target: 'a', lookup })
  assert.equal(result.status, 'cycle')
  assert.equal(result.path, 'tree/a')
  assert.equal(result.expansions, 1)
})

test('bounds a growing alias path by the path-depth limit', () => {
  const { lookup } = mapLookup({ 'tree/a': { target: 'a/x' } })
  const result = resolveLiteralLink({ root: 'tree', path: 'tree/source', target: 'a', lookup })
  assert.equal(result.status, 'limit')
  assert.equal(result.reason, 'path-depth')
  assert.equal(result.expansions, 63)
})

test('resolves a chain of exactly 64 aliases', () => {
  const links = {}
  for (let index = 0; index < 64; index += 1) {
    links['tree/link' + index] = { target: index === 63 ? 'leaf' : 'link' + (index + 1) }
  }
  const { lookup } = mapLookup(links)
  const result = resolveLiteralLink({ root: 'tree', path: 'tree/source', target: 'link0', lookup })
  assert.equal(result.status, 'resolved')
  assert.equal(result.path, 'tree/leaf')
  assert.equal(result.expansions, 64)
})

test('returns an expansion limit when a 65th alias would be followed', () => {
  const links = {}
  for (let index = 0; index < 65; index += 1) {
    links['tree/link' + index] = { target: index === 64 ? 'leaf' : 'link' + (index + 1) }
  }
  const { lookup } = mapLookup(links)
  const result = resolveLiteralLink({ root: 'tree', path: 'tree/source', target: 'link0', lookup })
  assert.equal(result.status, 'limit')
  assert.equal(result.reason, 'expansions')
  assert.equal(result.expansions, 64)
})

test('accepts a resolved path exactly at the byte limit', () => {
  const { lookup } = mapLookup({})
  const target = 'x'.repeat(4091)
  const result = resolveLiteralLink({ root: 'tree', path: 'tree/source', target, lookup })
  assert.equal(Buffer.byteLength(result.path), LITERAL_LINK_LIMITS.pathBytes)
  assert.equal(result.status, 'resolved')
})

test('returns a byte limit when the normalized path exceeds its bound', () => {
  const { lookup } = mapLookup({})
  const result = resolveLiteralLink({ root: 'tree', path: 'tree/source', target: 'x'.repeat(4092), lookup })
  assert.equal(result.status, 'limit')
  assert.equal(result.reason, 'path-bytes')
})

test('accepts a path at the depth limit and limits the next component', () => {
  const { lookup } = mapLookup({})
  const within = resolveLiteralLink({ root: 'tree', path: 'tree/source', target: Array(63).fill('x').join('/'), lookup })
  assert.equal(within.status, 'resolved')
  assert.equal(within.path.split('/').length, LITERAL_LINK_LIMITS.pathDepth)
  const over = resolveLiteralLink({ root: 'tree', path: 'tree/source', target: Array(64).fill('x').join('/'), lookup })
  assert.equal(over.status, 'limit')
  assert.equal(over.reason, 'path-depth')
})

test('rejects absolute, escaping, and parent-after-name targets', () => {
  const { lookup } = mapLookup({})
  for (const target of ['/outside/file', '../../outside/file', 'name/../other']) {
    assert.throws(() => resolveLiteralLink({ root: 'tree', path: 'tree/link', target, lookup }))
  }
})

test('rejects invalid roots, source paths, and non-UTF8 or NUL strings', () => {
  const { lookup } = mapLookup({})
  for (const root of ['/tree', 'tree/../x', 'tree//x', '']) {
    assert.throws(() => resolveLiteralLink({ root, path: 'tree/link', target: 'file', lookup }))
  }
  for (const path of ['elsewhere/link', 'tree/../link', 'tree//link', 'tree/./link', 'tree/\0link', 'tree/\uD800']) {
    assert.throws(() => resolveLiteralLink({ root: 'tree', path, target: 'file', lookup }))
  }
  assert.throws(() => resolveLiteralLink({ root: 'tree', path: 'tree/link', target: 'bad\0target', lookup }))
})

test('distinguishes null namespace entries from malformed lookup results', () => {
  const { lookup } = mapLookup({})
  assert.equal(resolveLiteralLink({ root: 'tree', path: 'tree/link', target: 'file', lookup }).status, 'resolved')
  for (const entry of [{}, { pending: false }, { pending: true, extra: 1 }, { target: 'file', extra: 1 }, []]) {
    assert.throws(() => resolveLiteralLink({ root: 'tree', path: 'tree/link', target: 'file', lookup: () => entry }))
  }
})

test('rejects async and thenable lookups without leaving an unhandled rejection', () => {
  assert.throws(() => resolveLiteralLink({ root: 'tree', path: 'tree/link', target: 'file', lookup: async () => null }), /synchronous/)
  const result = () => resolveLiteralLink({ root: 'tree', path: 'tree/link', target: 'file', lookup: () => Promise.reject(new Error('lookup rejected')) })
  assert.throws(result, /synchronously/)
})

test('snapshots options before lookup callbacks mutate their object', () => {
  const options = { root: 'tree', path: 'tree/link', target: 'original', lookup: null }
  options.lookup = () => { options.root = 'elsewhere'; options.path = 'elsewhere/link'; options.target = 'outside'; return null }
  const result = resolveLiteralLink(options)
  assert.equal(result.status, 'resolved')
  assert.equal(result.path, 'tree/original')
  assert.ok(Object.isFrozen(result))
})

test('exports immutable resolver limits', () => {
  assert.ok(Object.isFrozen(LITERAL_LINK_LIMITS))
  assert.deepEqual(LITERAL_LINK_LIMITS, { pathBytes: 4096, pathDepth: 64, expansions: 64 })
})
