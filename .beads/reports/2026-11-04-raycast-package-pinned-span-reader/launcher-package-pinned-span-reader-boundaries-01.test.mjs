import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { join } from 'node:path'
import { lstatSync } from 'node:fs'
import { createPinnedSpanFixture } from './launcher-package-pinned-span-fixture-01.mjs'
import { readPinnedFileSpan } from './launcher-package-pinned-span-reader-01.mjs'

const fixtures = []
let common
function fresh(bytes = 64) { const fixture = createPinnedSpanFixture(bytes); fixtures.push(fixture); return fixture }
function base() { return common ??= fresh(131093) }
function span(start, bytes, mode = 'retained') { return { start, endExclusive: start + bytes, bytes, mode, chunkBytes: 65536 } }
function request(fixture, range = span(20, 8), overrides = {}) {
  return { sourcePin: fixture.sourcePin, range, byteBudget: range.bytes, guardSource: fixture.guardSource, ...overrides }
}
function code(value) { return error => error?.code === value }
after(() => {
  for (const fixture of fixtures) console.log(JSON.stringify({ fixtureFinal: fixture.manifest(), fixtureRetained: true }))
})

test('rejects malformed input and exceeded limits before the source callback', () => {
  const f = base()
  let guards = 0
  const check = changes => {
    const input = { ...request(f), ...changes, guardSource: () => { guards++; f.guardSource() } }
    const before = guards
    assert.throws(() => readPinnedFileSpan(input), code('ERR_PINNED_SPAN_INPUT'))
    assert.equal(guards, before, 'Preflight must not call the source guard')
  }
  for (const byteBudget of [-0, -1, 1.5, NaN, Infinity, '8', 7, 8388609]) check({ byteBudget })
  for (const range of [
    span(0, 65537), span(0, 1, 'Retained'), { ...span(0, 8), chunkBytes: 1 },
    { ...span(0, 8), start: -0 }, { ...span(0, 8), bytes: 7 },
    span(131090, 4), { ...span(0, 8), endExclusive: Number.MAX_SAFE_INTEGER + 1 },
  ]) check({ range, byteBudget: 8388608 })
  const largePin = { ...f.sourcePin, bytes: 8388609, identity: { ...f.sourcePin.identity, size: '8388609' } }
  check({ sourcePin: largePin, range: span(0, 8388609, 'streamed-hash'), byteBudget: 8388609 })
  for (const expectedSpanSha256 of ['', 'g'.repeat(64), 'A'.repeat(64), '0'.repeat(63), '0'.repeat(64) + '\n', null, 0]) check({ expectedSpanSha256 })
  for (const path of [
    f.sourcePin.path + '\0', f.sourcePin.path + '\ud800', join(f.root, 'x'.repeat(4097)),
    f.root + '/./fixture.bin', f.root.slice(process.cwd().length + 1) + '/fixture.bin',
  ]) check({ sourcePin: { ...f.sourcePin, path } })
  for (const identity of [
    { ...f.sourcePin.identity, uid: '-1' }, { ...f.sourcePin.identity, mode: '33152\n' },
    { ...f.sourcePin.identity, size: '0131093' }, { ...f.sourcePin.identity, ino: '18446744073709551616' },
  ]) check({ sourcePin: { ...f.sourcePin, identity } })
  check({ sourcePin: { ...f.sourcePin, sha256: 'not-a-digest' } })
})

test('reads the retained cap and an empty EOF span without claiming a whole-file digest', () => {
  const f = base(), range = span(0, 65536)
  const result = readPinnedFileSpan(request(f, range, { sourcePin: { ...f.sourcePin, sha256: '0'.repeat(64) },
    expectedSpanSha256: f.expectedSha256(0, 65536) }))
  assert.deepEqual(result.content, f.expectedContent(0, 65536))
  assert.equal(result.bytes, 65536); assert.equal(result.sourceClosed, true); assert.equal(result.sourceIdentityMatched, true)
  assert.equal(result.expectedSpanDigestMatched, true); assert.equal(result.sourcePinDigestVerifiedByThisRead, false)
  assert.equal(Object.isFrozen(result), true); assert.equal(Object.isFrozen(result.range), true)
  const empty = readPinnedFileSpan(request(f, span(131093, 0), { expectedSpanSha256: f.expectedSha256(131093, 0) }))
  assert.equal(empty.content.length, 0); assert.equal(empty.bytes, 0); assert.equal(empty.readCalls, 0); assert.equal(empty.sourceClosed, true)
})

test('hashes a real multi-chunk span and returns no retained body', () => {
  const f = base(), result = readPinnedFileSpan(request(f, span(20, 131073, 'streamed-hash'),
    { expectedSpanSha256: f.expectedSha256(20, 131073) }))
  assert.equal(result.content, null); assert.equal(result.bytes, 131073)
  assert.equal(result.sha256, f.expectedSha256(20, 131073))
  assert.ok(result.readCalls >= 3); assert.equal(result.range.chunkBytes, 65536)
  assert.equal(result.sourceClosed, true); assert.equal(result.expectedSpanDigestMatched, true)
  console.log(JSON.stringify({ streamedResult: result }))
})

test('binds detached source and range records before invoking trusted callbacks', () => {
  const f = base(), sourcePin = JSON.parse(JSON.stringify(f.sourcePin)), range = span(20, 8)
  const result = readPinnedFileSpan({ sourcePin, range, byteBudget: 8, expectedSpanSha256: f.expectedSha256(20, 8),
    guardSource() {
      f.guardSource(); sourcePin.path = join(f.root, 'never-created.bin'); sourcePin.bytes = 0
      sourcePin.identity.ino = '0'; range.start = 0; range.endExclusive = 0; range.bytes = 0; range.mode = 'streamed-hash'
    } })
  assert.deepEqual(result.content, f.expectedContent(20, 8)); assert.equal(result.range.start, 20); assert.equal(result.bytes, 8)
})

test('preserves a trusted guard failure and rejects a bad span hash', () => {
  const f = base()
  assert.throws(() => readPinnedFileSpan(request(f, span(20, 8), { expectedSpanSha256: '0'.repeat(64) })), code('ERR_PINNED_SPAN_DIGEST'))
  const marker = new Error('Owned guard stopped the read')
  let calls = 0
  assert.throws(() => readPinnedFileSpan(request(f, span(20, 8), { guardSource() {
    f.guardSource(); if (++calls === 2) throw marker
  } })), error => error === marker)
  assert.equal(calls, 2)
  assert.throws(() => readPinnedFileSpan(request(f, span(20, 8), { guardSource: () => false })), code('ERR_PINNED_SPAN_GUARD'))
})

test('rejects directories, final symlinks, hard links, and unsafe permission modes', () => {
  const f = base()
  assert.throws(() => readPinnedFileSpan(request(f, span(0, 1),
    { sourcePin: { ...f.sourcePin, path: f.root } })), code('ERR_PINNED_SPAN_TYPE'))
  const symbolic = fresh(), symlinkPin = symbolic.makeSymlinkPin()
  assert.equal(lstatSync(symlinkPin.path, { bigint: true }).isSymbolicLink(), true)
  assert.throws(() => readPinnedFileSpan(request(symbolic, span(0, 1), { sourcePin: symlinkPin })), code('ERR_PINNED_SPAN_TYPE'))
  const linked = fresh(), hardlinkPin = linked.makeHardlinkPin()
  assert.equal(lstatSync(hardlinkPin.path, { bigint: true }).nlink, 2n)
  assert.throws(() => readPinnedFileSpan(request(linked, span(0, 1), { sourcePin: hardlinkPin })), code('ERR_PINNED_SPAN_TYPE'))
  const writable = fresh()
  for (const mode of [0o620, 0o602]) {
    const sourcePin = writable.setOwnedMode(mode)
    let called = false
    assert.throws(() => readPinnedFileSpan(request(writable, span(0, 1),
      { sourcePin, guardSource: () => { called = true; writable.guardSource() } })), code('ERR_PINNED_SPAN_INPUT'))
    assert.equal(called, false)
  }
})

test('detects an intentional owned identity change and stops reading', () => {
  const f = fresh()
  let calls = 0
  assert.throws(() => readPinnedFileSpan(request(f, span(0, 32), { guardSource() {
    f.guardSource(); if (++calls === 2) f.truncateOwnedByOne()
  } })), code('ERR_PINNED_SPAN_IDENTITY'))
  assert.equal(calls, 2)
  assert.equal(lstatSync(f.sourcePin.path, { bigint: true }).size, 63n)
})
