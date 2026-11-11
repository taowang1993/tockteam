import assert from 'node:assert/strict'
import { totalmem } from 'node:os'
import test from 'node:test'
// @ts-expect-error First-party proof-only macOS resource reader.
const { parseMacProofMemory, readMacProofMemory } = await import('../scripts/user-raycast-proof-mac-resources.mjs')

function snapshot(pageSize = 16384) {
  return `Mach Virtual Memory Statistics: (page size of ${pageSize} bytes)\nPages free: 131072.\nPages active: 3000000.\nPages inactive: 1048576.\nPages speculative: 65536.\nPages purgeable: 8192.\nFile-backed pages: 2000000.\n`
}

test('Mac proof estimate counts reclaimable memory and restores speculative pages once', () => {
  const value = parseMacProofMemory(snapshot())
  assert.equal(value.freeMemory, 3 * 1024 ** 3)
  assert.equal(value.availableMemory, 19.125 * 1024 ** 3)
  assert.ok(value.freeMemory < 4 * 1024 ** 3)
  assert.ok(value.availableMemory >= 6.25 * 1024 ** 3)
})

test('Mac memory estimates scale with the reported page size and accept CRLF', () => {
  const value = parseMacProofMemory(snapshot(4096).replaceAll('\n', '\r\n'))
  assert.equal(value.freeMemory, 0.75 * 1024 ** 3)
  assert.equal(value.availableMemory, 4.78125 * 1024 ** 3)
})

test('Mac memory estimates keep a genuinely depleted machine below admission', () => {
  const value = parseMacProofMemory(snapshot().replace('1048576.', '0.').replace('8192.', '0.'))
  assert.equal(value.availableMemory, 3 * 1024 ** 3)
  assert.ok(value.availableMemory < 4 * 1024 ** 3)
})

test('Mac memory estimates refuse missing or duplicate counters', () => {
  for (const name of ['free', 'speculative', 'inactive', 'purgeable']) {
    const row = snapshot().split('\n').find(line => line.startsWith('Pages ' + name + ':'))!
    assert.throws(() => parseMacProofMemory(snapshot().replace(row + '\n', '')), /memory count/u)
    assert.throws(() => parseMacProofMemory(snapshot() + row + '\n'), /memory count/u)
  }
})

test('Mac memory estimates refuse malformed, negative, fractional or overflowing counters', () => {
  for (const count of ['-1', '1.5', 'NaN', 'Infinity', '1e6', '9007199254740992', '999999999999999999999']) {
    assert.throws(() => parseMacProofMemory(snapshot().replace('131072.', count + '.')), /memory count|safe integer/u)
  }
})

test('Mac memory estimates refuse invalid page sizes, truncated and oversized output', () => {
  for (const value of [null, '', snapshot(0), snapshot(8192), snapshot().slice(1), snapshot() + '\0', snapshot() + 'x'.repeat(65536)]) {
    assert.throws(() => parseMacProofMemory(value), /memory/u)
  }
})

test('Mac proof sampler reads actual bounded OS statistics', { skip: process.platform !== 'darwin' }, () => {
  const value = readMacProofMemory()
  assert.ok(Number.isSafeInteger(value.availableMemory) && value.availableMemory >= value.freeMemory)
  assert.ok(value.availableMemory <= totalmem())
  assert.ok([4096, 16384].includes(value.pageSize))
})
