import assert from 'node:assert/strict'
import { totalmem } from 'node:os'
import test from 'node:test'
// @ts-expect-error First-party proof-only macOS resource reader.
const { parseMacProofMemory, readMacProofMemory, createMacProofMemoryReader } = await import('../scripts/user-raycast-proof-mac-resources.mjs')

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

test('Mac proof sampler records the kernel memory pressure level', { skip: process.platform !== 'darwin' }, () => {
  const value = readMacProofMemory()
  assert.ok([1, 2, 4].includes(value.pressureLevel), 'The sampler must expose normal, warning or critical kernel memory pressure')
})

const nativeMemory = () => ({ pageSize: 16384, freeMemory: 16 * 1024 ** 2,
  availableMemory: 8 * 1024 ** 3, totalMemory: 64 * 1024 ** 3, pressureLevel: 1 })

test('Direct Mac proof reader keeps raw free memory separate from reclaimable memory', () => {
  const sample = createMacProofMemoryReader(nativeMemory)()
  assert.equal(sample.freeMemory, 16 * 1024 ** 2)
  assert.equal(sample.availableMemory, 8 * 1024 ** 3)
  assert.equal(sample.pressureLevel, 1)
  assert.equal(sample.source, 'macOS-host-vm-info-libuv-1.52')
})

test('Direct Mac proof reader refuses warning, critical or unknown pressure despite abundant reclaimable memory', () => {
  for (const pressureLevel of [0, 2, 3, 4, 8]) {
    const read = createMacProofMemoryReader(() => ({ ...nativeMemory(), pressureLevel }))
    assert.throws(read, /memory pressure/u)
  }
})

test('Direct Mac proof reader samples again rather than retaining the previous result', () => {
  let samples = 0
  const read = createMacProofMemoryReader(() => ({ ...nativeMemory(), freeMemory: ++samples * 1024 ** 2 }))
  assert.equal(read().freeMemory, 1024 ** 2)
  assert.equal(read().freeMemory, 2 * 1024 ** 2)
})

test('Direct Mac proof reader rejects invalid or inconsistent native numbers', () => {
  for (const field of ['pageSize', 'freeMemory', 'availableMemory', 'totalMemory', 'pressureLevel']) {
    for (const value of [-1, NaN, Infinity, 1.5, Number.MAX_SAFE_INTEGER + 1, '1']) {
      assert.throws(createMacProofMemoryReader(() => ({ ...nativeMemory(), [field]: value })), /native memory/u)
    }
  }
  for (const change of [{ pageSize: 8192 }, { totalMemory: 0 }, { availableMemory: 1 },
    { availableMemory: 65 * 1024 ** 3 }]) {
    assert.throws(createMacProofMemoryReader(() => ({ ...nativeMemory(), ...change })), /native memory bounds/u)
  }
})

test('Direct Mac proof reader rejects missing or extra fields and non-record values', () => {
  const missing = nativeMemory() as Partial<ReturnType<typeof nativeMemory>>
  delete missing.pressureLevel
  for (const value of [null, undefined, [], new Date(), Promise.resolve(nativeMemory()), missing,
    { ...nativeMemory(), extra: 1 }, { ...nativeMemory(), [Symbol('extra')]: 1 }]) {
    assert.throws(createMacProofMemoryReader(() => value), /native memory/u)
  }
})

test('Direct Mac proof reader never invokes getters or proxy traps while validating records', () => {
  let traps = 0
  const getter = Object.defineProperty(nativeMemory(), 'pressureLevel', { get() { traps++; return 1 } })
  const proxy = new Proxy(nativeMemory(), { getPrototypeOf() { traps++; return Object.prototype } })
  for (const value of [getter, proxy]) assert.throws(createMacProofMemoryReader(() => value), /native memory/u)
  assert.equal(traps, 0)
})

test('Direct Mac proof reader rejects asynchronous or proxy readers before invocation', () => {
  let calls = 0
  const proxy = new Proxy(nativeMemory, { apply() { calls++; return nativeMemory() } })
  for (const reader of [null, 1, proxy, async () => { calls++; return nativeMemory() }, function* () { calls++; yield nativeMemory() }]) {
    assert.throws(() => createMacProofMemoryReader(reader), /synchronous native/u)
  }
  assert.equal(calls, 0)
})

test('Direct Mac proof reader preserves an OS query failure', () => {
  const failure = new Error('OS query failed')
  assert.throws(createMacProofMemoryReader(() => { throw failure }), error => error === failure)
})
