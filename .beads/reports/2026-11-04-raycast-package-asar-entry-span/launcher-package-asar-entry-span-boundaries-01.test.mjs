import assert from 'node:assert/strict'
import test from 'node:test'
import { planAsarEntrySpan } from './launcher-package-asar-entry-span-01.mjs'

const invalid = input => assert.throws(() => planAsarEntrySpan(input), /Invalid ASAR entry span/)
const validInput = (overrides = {}) => ({
  archiveBytes: 1000, headerSize: 16, entry: { offset: '0', size: 1 }, mode: 'retained', ...overrides,
})

test('rejects noncanonical, non-string, and oversized offsets', () => {
  for (const offset of ['', '00', '01', '+1', '-1', ' 1', '1 ', '1e0', '0x1', 0, 1, null, undefined,
    '1'.repeat(17), '9007199254740992', '0\n', '1\r', '0\u2028', '0\u2029']) {
    invalid(validInput({ entry: { offset, size: 1 } }))
  }
})

test('rejects invalid byte counters, header sizes, entry shapes, and modes', () => {
  for (const archiveBytes of [-0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, NaN, Infinity, '1000', null]) {
    invalid(validInput({ archiveBytes }))
  }
  for (const headerSize of [7, 1.5, -0, 0x100000000, NaN, Infinity, '16']) invalid(validInput({ headerSize }))
  for (const entry of [null, [], 'entry', {}, { offset: '0' }, { size: 1 }]) invalid(validInput({ entry }))
  for (const size of [-0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, NaN, Infinity, '1', null]) {
    invalid(validInput({ entry: { offset: '0', size } }))
  }
  for (const mode of ['Retained', 'streamed', null, undefined]) invalid(validInput({ mode }))
  for (const input of [null, [], 'input', {}, { entry: { offset: '0', size: 1 } }]) invalid(input)
  invalid(validInput({ archiveBytes: 23 }))
  assert.equal(planAsarEntrySpan(validInput({
    archiveBytes: 0xffffffff + 8, headerSize: 0xffffffff, entry: { offset: '0', size: 0 },
  })).start, 0xffffffff + 8)
})

test('rejects directory, link, and unpacked entry markers', () => {
  for (const entry of [
    { offset: '0', size: 1, files: {} }, { offset: '0', size: 1, files: undefined },
    { offset: '0', size: 1, link: 'target' }, { offset: '0', size: 1, link: undefined },
    { offset: '0', size: 1, unpacked: true }, { offset: '0', size: 1, unpacked: null },
    { offset: '0', size: 1, unpacked: 'false' },
  ]) invalid(validInput({ entry }))
  assert.equal(planAsarEntrySpan(validInput({ entry: { offset: '0', size: 1, unpacked: false } })).bytes, 1)
})

test('checks EOF boundaries and safe-integer arithmetic', () => {
  assert.deepEqual(planAsarEntrySpan(validInput({
    archiveBytes: 25, headerSize: 16, entry: { offset: '1', size: 0 },
  })), { start: 25, endExclusive: 25, bytes: 0, mode: 'retained', chunkBytes: 65536 })
  const max = Number.MAX_SAFE_INTEGER
  assert.deepEqual(planAsarEntrySpan(validInput({
    archiveBytes: max, headerSize: 8, entry: { offset: String(BigInt(max) - 17n), size: 1 },
  })), { start: max - 1, endExclusive: max, bytes: 1, mode: 'retained', chunkBytes: 65536 })
  invalid(validInput({ archiveBytes: max, headerSize: 8, entry: { offset: String(BigInt(max) - 17n), size: 2 } }))
  invalid(validInput({ archiveBytes: 100, headerSize: 16, entry: { offset: '84', size: 1 } }))
  assert.deepEqual(planAsarEntrySpan(validInput({
    archiveBytes: 16, headerSize: 8, entry: { offset: '0', size: 0 },
  })), { start: 16, endExclusive: 16, bytes: 0, mode: 'retained', chunkBytes: 65536 })
})

test('limits retained spans while streamed hashes declare a fixed chunk', () => {
  const atLimit = planAsarEntrySpan(validInput({
    archiveBytes: 65560, headerSize: 16, entry: { offset: '0', size: 65536 },
  }))
  assert.equal(atLimit.bytes, 65536)
  invalid(validInput({ archiveBytes: 65561, headerSize: 16, entry: { offset: '0', size: 65537 } }))
  const streamed = planAsarEntrySpan(validInput({
    archiveBytes: 65561, headerSize: 16, entry: { offset: '0', size: 65537 }, mode: 'streamed-hash',
  }))
  assert.deepEqual(streamed, { start: 24, endExclusive: 65561, bytes: 65537, mode: 'streamed-hash', chunkBytes: 65536 })
})

test('returns an exact frozen plan and preserves opaque integrity metadata', () => {
  const input = validInput({ entry: { offset: '3', size: 4, integrity: { algorithm: 'sha256', blockSize: 4 } } })
  const before = structuredClone(input), plan = planAsarEntrySpan(input)
  assert.deepEqual(plan, { start: 27, endExclusive: 31, bytes: 4, mode: 'retained', chunkBytes: 65536 })
  assert.deepEqual(Object.keys(plan), ['start', 'endExclusive', 'bytes', 'mode', 'chunkBytes'])
  assert.equal(Object.isFrozen(plan), true)
  assert.deepEqual(input, before)
})
