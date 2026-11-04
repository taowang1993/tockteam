import assert from 'node:assert/strict'
import test from 'node:test'
import { planAsarEntrySpan } from './launcher-package-asar-entry-span-01.mjs'

test('plans a packed entry and rejects out-of-archive or unsafe spans', () => {
  const input = { archiveBytes: 64, headerSize: 8, entry: { offset: '4', size: 8 }, mode: 'retained' }
  assert.deepEqual(planAsarEntrySpan(input), {
    start: 20, endExclusive: 28, bytes: 8, mode: 'retained', chunkBytes: 65536,
  })
  assert.throws(() => planAsarEntrySpan({ ...input, archiveBytes: 27 }), /Invalid ASAR entry span/)
  assert.throws(() => planAsarEntrySpan({
    archiveBytes: Number.MAX_SAFE_INTEGER, headerSize: 8,
    entry: { offset: String(Number.MAX_SAFE_INTEGER), size: 0 }, mode: 'retained',
  }), /Invalid ASAR entry span/)
})
