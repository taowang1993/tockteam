import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

let variants = 0
async function controlledSampler(fixture) {
  const name = 'saved-menu-snapshot-system-sampler.mjs'
  const bytes = readFileSync(new URL(`./${name}`, import.meta.url))
  const frozen = JSON.parse(readFileSync(new URL('./frozen.json', import.meta.url)))
  assert.equal(createHash('sha256').update(bytes).digest('hex'), frozen.files.find(row => row.name === name)?.sha256)
  assert.ok(bytes.length < 65536)
  let source = bytes.toString('utf8')
  assert.ok(Buffer.from(source).equals(bytes))
  const key = `__tockteamSnapshotSamplerFixture${++variants}`
  assert.equal(Object.hasOwn(globalThis, key), false)
  const replaceOnce = (before, after) => {
    assert.equal(source.split(before).length, 2, 'Require one exact first-party injection seam')
    source = source.replace(before, after)
  }
  replaceOnce("import { statfsSync } from 'node:fs'", `const { statfsSync } = globalThis[${JSON.stringify(key)}].fs`)
  replaceOnce("import { freemem, totalmem } from 'node:os'", `const { freemem, totalmem } = globalThis[${JSON.stringify(key)}].os`)
  replaceOnce('const runtime = process', `const runtime = globalThis[${JSON.stringify(key)}].runtime`)
  assert.doesNotMatch(source, /from 'node:(?:fs|os)'|const runtime = process/u)
  Object.defineProperty(globalThis, key, { value: fixture, configurable: true })
  try { return await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`) }
  finally { delete globalThis[key] }
}

test('sampler maps unprivileged available filesystem blocks to disk bytes', async () => {
  const GiB = 1024 ** 3, path = '/fixture/snapshot-cache', calls = []
  const fixture = {
    runtime: {
      availableMemory: () => 8 * GiB,
      constrainedMemory: () => 0,
      memoryUsage: () => ({ rss: 64 * 1024 ** 2, heapTotal: 8 * 1024 ** 2, heapUsed: 4 * 1024 ** 2, external: 1024, arrayBuffers: 512 }),
    },
    os: { freemem: () => GiB, totalmem: () => 32 * GiB },
    fs: { statfsSync: (directory, options) => {
      calls.push({ directory, options })
      return { bsize: 4096n, bfree: BigInt(30 * GiB) / 4096n, bavail: BigInt(11 * GiB) / 4096n }
    } },
  }
  const { readSnapshotSystemResources } = await controlledSampler(fixture)
  const result = readSnapshotSystemResources(path)
  assert.equal(result.values.diskFreeBytes, 11 * GiB)
  assert.deepEqual(calls, [{ directory: path, options: { bigint: true } }])
  assert.equal(result.values.availableMemory, 8 * GiB)
  assert.equal(result.values.constrainedMemory, 0)
  assert.deepEqual(result.failures, [])
})

test('sampler retains completed readings and the original filesystem failure', async () => {
  const GiB = 1024 ** 3, failure = new Error('Injected statfs failure')
  const fixture = {
    runtime: {
      availableMemory: () => 8 * GiB,
      constrainedMemory: () => 0,
      memoryUsage: () => ({ rss: 64 * 1024 ** 2, heapTotal: 8 * 1024 ** 2, heapUsed: 4 * 1024 ** 2, external: 1024, arrayBuffers: 512 }),
    },
    os: { freemem: () => GiB, totalmem: () => 32 * GiB },
    fs: { statfsSync: () => { throw failure } },
  }
  const { readSnapshotSystemResources } = await controlledSampler(fixture)
  let result
  assert.doesNotThrow(() => { result = readSnapshotSystemResources('/fixture/snapshot-cache') })
  assert.equal(result.values.availableMemory, 8 * GiB)
  assert.equal(result.values.rss, 64 * 1024 ** 2)
  assert.equal(result.values.diskFreeBytes, null)
  assert.equal(result.failures.length, 1)
  assert.equal(result.failures[0].api, 'fs.statfsSync')
  assert.equal(result.failures[0].message, failure.message)
  assert.equal(result.failures[0].error, failure)
  assert.equal(Object.getOwnPropertyDescriptor(result.failures[0], 'error').enumerable, false)
  assert.ok(Object.isFrozen(result.failures[0]))
  assert.ok(Object.isFrozen(result.failures))
  assert.match(JSON.stringify(result), /Injected statfs failure/u)
})

test('sampler retains original synchronous process API bindings after import', async () => {
  const GiB = 1024 ** 3, calls = [], memory = { rss: 32 * 1024 ** 2, heapTotal: 1024, heapUsed: 512, external: 256, arrayBuffers: 128 }
  const fixture = {
    runtime: {
      availableMemory() { assert.equal(this, fixture.runtime); calls.push('available'); return 8 * GiB },
      constrainedMemory() { assert.equal(this, fixture.runtime); calls.push('constraint'); return 0 },
      memoryUsage() { assert.equal(this, fixture.runtime); calls.push('usage'); return memory },
    },
    os: { freemem: () => GiB, totalmem: () => 32 * GiB },
    fs: { statfsSync: () => ({ bsize: 4096n, bavail: BigInt(16 * GiB) / 4096n }) },
  }
  const { readSnapshotSystemResources } = await controlledSampler(fixture)
  let traps = 0
  for (const field of ['availableMemory', 'constrainedMemory', 'memoryUsage']) {
    Object.defineProperty(fixture.runtime, field, { configurable: true, get() { traps++; throw new Error('Replaced process API getter ran') } })
  }
  const result = readSnapshotSystemResources('/fixture/snapshot-cache')
  assert.equal(traps, 0, 'Sampling must use the original captured functions')
  assert.deepEqual(calls, ['available', 'constraint', 'usage'])
  assert.equal(result.values.availableMemory, 8 * GiB)
  assert.equal(result.values.constrainedMemory, 0)
  assert.equal(result.values.rss, memory.rss)
  assert.deepEqual(result.failures, [])
})
