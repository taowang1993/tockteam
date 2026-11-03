import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHash } from 'node:crypto'
import { loadPinnedJsonParser } from './launcher-build-json-parser-loader-01.mjs'
import { readPinnedJsonArray } from './launcher-build-sealed-json-array-01.mjs'
import { makeToolPayloadRowsFixture } from './launcher-package-tool-payload-row-verifier-fixture-02.mjs'
import { verifyToolPayloadRows } from './launcher-package-tool-payload-row-verifier-02.mjs'

test('seals three payload arrays and normalizes their complete VM rows', async () => {
  const fixture = makeToolPayloadRowsFixture()
  const expected = {
    schema: 'synthetic-payload-layout/v1',
    controls: [{ syntheticOnly: true, packageExecutionAdmitted: false }],
    rootSummaries: fixture.rootSummaries,
    records: fixture.records,
  }
  const bytes = Buffer.from(JSON.stringify(expected) + '\n')
  assert.ok(bytes.length < 65536)
  const path = '/synthetic/payload-layout.json'
  const identity = { dev: '1', ino: '2', uid: '501', mode: '33152', size: String(bytes.length), mtimeNs: '1', ctimeNs: '1' }
  const source = { path, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), identity }
  const stat = { ...Object.fromEntries(Object.entries(identity).map(([key, value]) => [key, BigInt(value)])), isFile: () => true, isSymbolicLink: () => false }
  let active = false, opens = 0, closes = 0, eofChecks = 0, dataReads = 0
  const descriptor = 77
  // This descriptor and path exist only inside these synthetic I/O functions.
  const io = {
    realpathSync(value) { assert.equal(value, path); return path },
    lstatSync(value) { assert.equal(value, path); return stat },
    openSync(value) { assert.equal(value, path); assert.equal(active, false); active = true; opens++; return descriptor },
    fstatSync(value) { assert.equal(value, descriptor); assert.equal(active, true); return stat },
    readSync(value, out, offset, length, position) {
      assert.equal(value, descriptor); assert.equal(active, true)
      assert.ok(length > 0 && length <= 65536)
      if (position === bytes.length) { eofChecks++; return 0 }
      assert.ok(position >= 0 && position < bytes.length)
      const count = Math.min(length, bytes.length - position)
      bytes.copy(out, offset, position, position + count); dataReads++; return count
    },
    closeSync(value) { assert.equal(value, descriptor); assert.equal(active, true); active = false; closes++ },
  }
  const Parser = loadPinnedJsonParser(), decoded = {}
  for (const key of ['controls', 'rootSummaries', 'records']) {
    decoded[key] = []
    const seal = await readPinnedJsonArray({
      source, Parser, arrayKey: key, expectedCount: expected[key].length,
      onRow(value) {
        const text = JSON.stringify(value)
        assert.ok(Buffer.byteLength(text) <= 65536)
        decoded[key].push(JSON.parse(text))
      },
    }, io)
    assert.deepEqual(seal, { rows: expected[key].length, bytes: source.bytes, sha256: source.sha256, complete: true })
    assert.equal(active, false)
    assert.deepEqual(decoded[key], expected[key])
  }
  assert.deepEqual({ opens, closes, eofChecks, dataReads }, { opens: 3, closes: 3, eofChecks: 6, dataReads: 6 })
  const verified = verifyToolPayloadRows({ ...fixture, records: decoded.records, rootSummaries: decoded.rootSummaries })
  assert.equal(verified.verified, true)
  assert.equal(verified.recordsSha256, createHash('sha256').update(JSON.stringify(fixture.records)).digest('hex'))
  assert.equal(verified.rootSummariesSha256, createHash('sha256').update(JSON.stringify(fixture.rootSummaries)).digest('hex'))
  assert.equal(verified.actualTargetFilesystemQueried, false)
  assert.equal(verified.packageExecutionAdmitted, false)
})
