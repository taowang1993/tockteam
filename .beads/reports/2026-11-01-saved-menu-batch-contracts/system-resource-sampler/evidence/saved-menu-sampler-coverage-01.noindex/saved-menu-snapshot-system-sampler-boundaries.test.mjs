import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

let variants = 0
const samplerSHA = '57bdccd26cb6b3ec37e1dbaaffd32b1b29c728f3d26686a3e21005587478e4ed'
const primaryTestSHA = 'eee029cea6fed24da04c80b682db0d56a40d98178df738a953d2109aac735ae5'
const sourceURL = new URL('./saved-menu-snapshot-system-sampler.mjs', import.meta.url)
const frozenURL = new URL('./frozen.json', import.meta.url)
const primaryTestURL = new URL('./saved-menu-snapshot-system-sampler.test.mjs', import.meta.url)
const memoryFields = ['rss', 'heapTotal', 'heapUsed', 'external', 'arrayBuffers']

function digest(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

async function controlledSampler(fixture) {
  const name = 'saved-menu-snapshot-system-sampler.mjs'
  const bytes = readFileSync(sourceURL)
  const frozen = JSON.parse(readFileSync(frozenURL))
  const primaryBytes = readFileSync(primaryTestURL)
  assert.equal(digest(bytes), samplerSHA)
  assert.equal(digest(bytes), frozen.files.find(row => row.name === name)?.sha256)
  assert.equal(digest(primaryBytes), primaryTestSHA)
  assert.equal(digest(primaryBytes), frozen.files.find(row => row.name === 'saved-menu-snapshot-system-sampler.test.mjs')?.sha256)
  assert.ok(bytes.length < 65536)
  let source = bytes.toString('utf8')
  assert.ok(Buffer.from(source).equals(bytes))
  const key = `__tockteamSnapshotSamplerBoundariesFixture${++variants}`
  assert.equal(Object.hasOwn(globalThis, key), false)
  const replaceOnce = (before, after) => {
    assert.equal(source.split(before).length, 2, 'require one exact first-party injection seam')
    source = source.replace(before, after)
  }
  replaceOnce("import { statfsSync } from 'node:fs'", `const { statfsSync } = globalThis[${JSON.stringify(key)}].fs`)
  replaceOnce("import { freemem, totalmem } from 'node:os'", `const { freemem, totalmem } = globalThis[${JSON.stringify(key)}].os`)
  replaceOnce('const runtime = process', `const runtime = globalThis[${JSON.stringify(key)}].runtime`)
  assert.doesNotMatch(source, /from 'node:(?:fs|os)'|const runtime = process/u)
  Object.defineProperty(globalThis, key, { value: fixture, configurable: true })
  try {
    return await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
  } finally {
    delete globalThis[key]
  }
}

function makeFixture(overrides = {}) {
  const calls = []
  const memory = { rss: 8192, heapTotal: 4096, heapUsed: 2048, external: 512, arrayBuffers: 256 }
  const fixture = {
    calls,
    runtime: {
      availableMemory: () => { calls.push('process.availableMemory'); return 8 * 1024 ** 3 },
      constrainedMemory: () => { calls.push('process.constrainedMemory'); return 0 },
      memoryUsage: () => { calls.push('process.memoryUsage'); return memory },
      ...overrides.runtime,
    },
    os: {
      freemem: () => { calls.push('os.freemem'); return 2 * 1024 ** 3 },
      totalmem: () => { calls.push('os.totalmem'); return 32 * 1024 ** 3 },
      ...overrides.os,
    },
    fs: {
      statfsSync: (directory, options) => {
        calls.push({ api: 'fs.statfsSync', directory, options })
        return { bsize: 4096n, bavail: 3n, bfree: 99n }
      },
      ...overrides.fs,
    },
  }
  if (Object.hasOwn(overrides, 'memory')) fixture.runtime.memoryUsage = () => { calls.push('process.memoryUsage'); return overrides.memory }
  return fixture
}

test('returns all memory fields and an immutable complete result using available filesystem blocks', async () => {
  const path = '/fixture/snapshot-cache'
  const fixture = makeFixture()
  const { readSnapshotSystemResources } = await controlledSampler(fixture)
  const result = readSnapshotSystemResources(path)
  assert.deepEqual(result.values, {
    availableMemory: 8 * 1024 ** 3,
    constrainedMemory: 0,
    freeMemory: 2 * 1024 ** 3,
    totalMemory: 32 * 1024 ** 3,
    rss: 8192,
    heapTotal: 4096,
    heapUsed: 2048,
    external: 512,
    arrayBuffers: 256,
    diskFreeBytes: 12288,
  })
  assert.deepEqual(result.failures, [])
  assert.equal(Object.isFrozen(result), true)
  assert.equal(Object.isFrozen(result.values), true)
  assert.equal(Object.isFrozen(result.failures), true)
  assert.deepEqual(fixture.calls.at(-1), { api: 'fs.statfsSync', directory: path, options: { bigint: true } })
  assert.equal(fixture.calls.length, 6)
  assert.throws(() => { result.values.rss = 1 }, TypeError)
})

test('independent scalar API failures preserve other values and their original errors', async () => {
  const cases = [
    ['availableMemory', 'process.availableMemory', 'runtime', 'availableMemory'],
    ['constrainedMemory', 'process.constrainedMemory', 'runtime', 'constrainedMemory'],
    ['freeMemory', 'os.freemem', 'os', 'freemem'],
    ['totalMemory', 'os.totalmem', 'os', 'totalmem'],
  ]
  for (const [valueField, api, group, method] of cases) {
    const cause = new Error(`failure:${api}`)
    const fixture = makeFixture({ [group]: { [method]: () => { fixture.calls.push(api); throw cause } } })
    const { readSnapshotSystemResources } = await controlledSampler(fixture)
    const result = readSnapshotSystemResources('/fixture/snapshot-cache')
    assert.equal(result.values[valueField], null)
    const expectedValues = {
      availableMemory: 8 * 1024 ** 3,
      constrainedMemory: 0,
      freeMemory: 2 * 1024 ** 3,
      totalMemory: 32 * 1024 ** 3,
      rss: 8192,
      heapTotal: 4096,
      heapUsed: 2048,
      external: 512,
      arrayBuffers: 256,
      diskFreeBytes: 12288,
    }
    expectedValues[valueField] = null
    assert.deepEqual(result.values, expectedValues)
    assert.equal(result.failures.length, 1)
    assert.equal(result.failures[0].api, api)
    assert.equal(result.failures[0].error, cause)
    assert.equal(Object.getOwnPropertyDescriptor(result.failures[0], 'error').enumerable, false)
    assert.ok(Object.isFrozen(result.failures[0]))
  }
})

test('a memoryUsage failure records one cause, nulls its five fields, and still samples disk', async () => {
  const cause = new Error('memoryUsage unavailable')
  const fixture = makeFixture({ runtime: { memoryUsage: () => { fixture.calls.push('process.memoryUsage'); throw cause } } })
  const { readSnapshotSystemResources } = await controlledSampler(fixture)
  const result = readSnapshotSystemResources('/fixture/snapshot-cache')
  for (const field of memoryFields) assert.equal(result.values[field], null)
  assert.equal(result.values.diskFreeBytes, 12288)
  assert.equal(result.failures.length, 1)
  assert.equal(result.failures[0].api, 'process.memoryUsage')
  assert.equal(result.failures[0].error, cause)
  assert.ok(fixture.calls.some(call => call?.api === 'fs.statfsSync'))
})

test('missing, inherited, accessor, and proxy memory fields fail without invoking traps or getters', async () => {
  let getterCalls = 0
  let proxyCalls = 0
  const missing = { rss: 1, heapTotal: 2, heapUsed: 3, arrayBuffers: 5 }
  const inherited = Object.assign(Object.create({ external: 4 }), { rss: 1, heapTotal: 2, heapUsed: 3, arrayBuffers: 5 })
  const accessor = { rss: 1, heapTotal: 2, heapUsed: 3, external: 4, arrayBuffers: 5 }
  Object.defineProperty(accessor, 'heapUsed', { enumerable: true, configurable: true, get() { getterCalls++; return 3 } })
  const proxied = new Proxy({ rss: 1, heapTotal: 2, heapUsed: 3, external: 4, arrayBuffers: 5 }, {
    getPrototypeOf() { proxyCalls++; return Object.prototype },
    getOwnPropertyDescriptor() { proxyCalls++; return { configurable: true, enumerable: true, value: 1 } },
    get() { proxyCalls++; return 1 },
  })
  for (const [memory, expectedFailures, expectedField] of [[missing, 1, 'external'], [inherited, 1, 'external'], [accessor, 1, 'heapUsed'], [proxied, 5, null]]) {
    const fixture = makeFixture({ memory })
    const { readSnapshotSystemResources } = await controlledSampler(fixture)
    const result = readSnapshotSystemResources('/fixture/snapshot-cache')
    assert.equal(result.failures.filter(row => row.api.startsWith('process.memoryUsage.')).length, expectedFailures)
    if (expectedField) assert.equal(result.values[expectedField], null)
    if (memory === proxied) for (const field of memoryFields) assert.equal(result.values[field], null)
  }
  assert.equal(getterCalls, 0)
  assert.equal(proxyCalls, 0)
})

test('statfs accepts own data on a class instance and calculates from bavail rather than bfree', async () => {
  class FilesystemStats {
    constructor() { this.bsize = 7n; this.bavail = 6n; this.bfree = 1000n }
  }
  const fixture = makeFixture({ fs: { statfsSync: () => new FilesystemStats() } })
  const { readSnapshotSystemResources } = await controlledSampler(fixture)
  const result = readSnapshotSystemResources('/fixture/snapshot-cache')
  assert.equal(result.values.diskFreeBytes, 42)
  assert.deepEqual(result.failures, [])
})

test('disk arithmetic rejects invalid bigint samples and accepts zero or the exact safe integer limit', async () => {
  const invalid = [
    ['zero block size', { bsize: 0n, bavail: 1n }],
    ['negative block size', { bsize: -1n, bavail: 1n }],
    ['non-bigint block size', { bsize: 1, bavail: 1n }],
    ['negative available blocks', { bsize: 1n, bavail: -1n }],
    ['non-bigint available blocks', { bsize: 1n, bavail: 1 }],
    ['unsafe product', { bsize: 2n, bavail: BigInt(Number.MAX_SAFE_INTEGER) }],
  ]
  for (const [label, stats] of invalid) {
    const fixture = makeFixture({ fs: { statfsSync: () => stats } })
    const { readSnapshotSystemResources } = await controlledSampler(fixture)
    const result = readSnapshotSystemResources('/fixture/snapshot-cache')
    assert.equal(result.values.diskFreeBytes, null)
    assert.equal(result.failures.length, 1)
    assert.equal(result.failures[0].api, 'fs.statfsSync')
    const ExpectedError = label === 'unsafe product' ? RangeError : TypeError
    assert.ok(result.failures[0].error instanceof ExpectedError, label)
    assert.equal(result.failures[0].message, result.failures[0].error.message, label)
    assert.ok(Object.isFrozen(result.failures[0]))
  }
  const zeroFixture = makeFixture({ fs: { statfsSync: () => ({ bsize: 4096n, bavail: 0n }) } })
  const zeroSampler = await controlledSampler(zeroFixture)
  const zero = zeroSampler.readSnapshotSystemResources('/fixture/snapshot-cache')
  assert.equal(zero.values.diskFreeBytes, 0)
  assert.deepEqual(zero.failures, [])

  const maxFixture = makeFixture({ fs: { statfsSync: () => ({ bsize: 1n, bavail: BigInt(Number.MAX_SAFE_INTEGER) }) } })
  const maxSampler = await controlledSampler(maxFixture)
  const maximum = maxSampler.readSnapshotSystemResources('/fixture/snapshot-cache')
  assert.equal(maximum.values.diskFreeBytes, Number.MAX_SAFE_INTEGER)
  assert.deepEqual(maximum.failures, [])
})

test('noncanonical paths are refused before any injected sampling API runs', async () => {
  const invalidPaths = ['relative/path', '/fixture/../snapshot-cache', '/fixture/snapshot-cache/', '/fixture/\0cache', 12]
  for (const directory of invalidPaths) {
    const fixture = makeFixture()
    const { readSnapshotSystemResources } = await controlledSampler(fixture)
    assert.throws(() => readSnapshotSystemResources(directory), TypeError)
    assert.deepEqual(fixture.calls, [])
  }
})

test('failure diagnostics bound safe own data and retain opaque original errors without invoking hooks', async () => {
  const message = 'm'.repeat(1100)
  const code = 'c'.repeat(80)
  let getterCalls = 0
  const dataError = new Error('initial')
  Object.defineProperty(dataError, 'message', { value: message, configurable: true })
  Object.defineProperty(dataError, 'code', { value: code, configurable: true })
  Object.defineProperty(dataError, 'toJSON', { configurable: true, get() { getterCalls++; return () => ({}) } })
  const fixture = makeFixture({ runtime: { availableMemory: () => { throw dataError } } })
  const { readSnapshotSystemResources } = await controlledSampler(fixture)
  const result = readSnapshotSystemResources('/fixture/snapshot-cache')
  const failure = result.failures[0]
  assert.equal(failure.message.length, 1000)
  assert.equal(failure.code.length, 64)
  assert.equal(failure.error, dataError)
  assert.equal(Object.getOwnPropertyDescriptor(failure, 'error').enumerable, false)
  assert.ok(Object.isFrozen(failure))
  JSON.stringify(result)
  assert.equal(getterCalls, 0)

  let proxyCalls = 0
  const proxyError = new Proxy({}, {
    getPrototypeOf() { proxyCalls++; return Object.prototype },
    getOwnPropertyDescriptor() { proxyCalls++; return { configurable: true, enumerable: true, value: 'trap' } },
    get() { proxyCalls++; return 'trap' },
  })
  const proxyFixture = makeFixture({ os: { freemem: () => { throw proxyError } } })
  const proxySampler = await controlledSampler(proxyFixture)
  const proxyResult = proxySampler.readSnapshotSystemResources('/fixture/snapshot-cache')
  assert.equal(proxyResult.failures[0].message, 'Native resource query failed')
  assert.equal(proxyResult.failures[0].error, proxyError)
  assert.equal(proxyCalls, 0)

  const accessorError = {}
  for (const key of ['message', 'code', 'toJSON']) {
    Object.defineProperty(accessorError, key, { get() { getterCalls++; throw new Error('Error accessor ran') } })
  }
  const accessorFixture = makeFixture({ os: { totalmem: () => { throw accessorError } } })
  const accessorSampler = await controlledSampler(accessorFixture)
  const accessorResult = accessorSampler.readSnapshotSystemResources('/fixture/snapshot-cache')
  assert.equal(accessorResult.failures[0].message, 'Native resource query failed')
  assert.equal(Object.hasOwn(accessorResult.failures[0], 'code'), false)
  assert.equal(accessorResult.failures[0].error, accessorError)
  JSON.stringify(accessorResult)
  assert.equal(getterCalls, 0)

  const stringFixture = makeFixture({ os: { totalmem: () => { throw 's'.repeat(1200) } } })
  const stringSampler = await controlledSampler(stringFixture)
  const stringResult = stringSampler.readSnapshotSystemResources('/fixture/snapshot-cache')
  assert.equal(stringResult.failures[0].message.length, 1000)
  assert.equal(stringResult.failures[0].error.length, 1200)
})

test('all ten scalar and memory field failures remain bounded immutable wrappers', async () => {
  const causes = new Map()
  const longError = api => {
    const error = new Error(`${api}:${'x'.repeat(1200)}`)
    causes.set(api, error)
    return error
  }
  const fixture = makeFixture({
    runtime: {
      availableMemory: () => { throw longError('process.availableMemory') },
      constrainedMemory: () => { throw longError('process.constrainedMemory') },
      memoryUsage: () => ({}),
    },
    os: {
      freemem: () => { throw longError('os.freemem') },
      totalmem: () => { throw longError('os.totalmem') },
    },
    fs: { statfsSync: () => { throw longError('fs.statfsSync') } },
  })
  const { readSnapshotSystemResources } = await controlledSampler(fixture)
  const result = readSnapshotSystemResources('/fixture/snapshot-cache')
  assert.equal(result.failures.length, 10)
  assert.equal(Object.isFrozen(result.failures), true)
  for (const failure of result.failures) {
    assert.ok(Object.isFrozen(failure))
    assert.ok(failure.message.length <= 1000)
    if (causes.has(failure.api)) assert.equal(failure.error, causes.get(failure.api))
    assert.equal(Object.getOwnPropertyDescriptor(failure, 'error').enumerable, false)
  }
  for (const field of ['availableMemory', 'constrainedMemory', 'freeMemory', 'totalMemory', ...memoryFields, 'diskFreeBytes']) {
    assert.equal(result.values[field], null)
  }
})

test('process binding validation rejects accessors, inherited values, async and proxy functions without invocation', async () => {
  let traps = 0
  const proxied = new Proxy(() => 1, {
    get() { traps++; throw new Error('Function get trap ran') },
    apply() { traps++; throw new Error('Function apply trap ran') },
  })
  const cases = [
    fixture => { delete fixture.runtime.availableMemory },
    fixture => { const fn = fixture.runtime.availableMemory; delete fixture.runtime.availableMemory; Object.setPrototypeOf(fixture.runtime, { availableMemory: fn }) },
    fixture => { Object.defineProperty(fixture.runtime, 'availableMemory', { get() { traps++; throw new Error('Binding getter ran') } }) },
    fixture => { fixture.runtime.constrainedMemory = null },
    fixture => { fixture.runtime.memoryUsage = async () => { traps++; return {} } },
    fixture => { fixture.runtime.availableMemory = function * () { traps++; yield 1 } },
    fixture => { fixture.runtime.constrainedMemory = proxied },
  ]
  for (const mutate of cases) {
    const fixture = makeFixture()
    mutate(fixture)
    await assert.rejects(controlledSampler(fixture), TypeError)
    assert.deepEqual(fixture.calls, [])
  }
  assert.equal(traps, 0)
})

test('filesystem sample accessors, inherited fields and proxies are refused without invoking them', async () => {
  let traps = 0
  const accessor = { bavail: 1n }
  Object.defineProperty(accessor, 'bsize', { get() { traps++; return 4096n } })
  const inherited = Object.assign(Object.create({ bsize: 4096n }), { bavail: 1n })
  const proxied = new Proxy({ bsize: 4096n, bavail: 1n }, {
    get() { traps++; return 4096n },
    getOwnPropertyDescriptor() { traps++; return undefined },
  })
  for (const stats of [accessor, inherited, proxied]) {
    const fixture = makeFixture({ fs: { statfsSync: () => stats } })
    const { readSnapshotSystemResources } = await controlledSampler(fixture)
    const result = readSnapshotSystemResources('/fixture/snapshot-cache')
    assert.equal(result.values.diskFreeBytes, null)
    assert.equal(result.failures.length, 1)
    assert.equal(result.failures[0].api, 'fs.statfsSync')
    assert.equal(result.values.rss, 8192)
  }
  assert.equal(traps, 0)
})
