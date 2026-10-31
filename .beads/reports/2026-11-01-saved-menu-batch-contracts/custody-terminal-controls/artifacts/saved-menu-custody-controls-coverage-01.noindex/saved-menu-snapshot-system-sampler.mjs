import { statfsSync } from 'node:fs'
import { freemem, totalmem } from 'node:os'
import { isAbsolute, resolve } from 'node:path'
import { types } from 'node:util'

const runtime = process

function ownValue(value, key) {
  if (!value || typeof value !== 'object' || types.isProxy(value)) throw new TypeError('Invalid native sample object')
  const descriptor = Object.getOwnPropertyDescriptor(value, key)
  if (!descriptor || !Object.hasOwn(descriptor, 'value')) throw new TypeError(`Native sample ${key} is not an own data value`)
  return descriptor.value
}

function runtimeFunction(key) {
  const fn = ownValue(runtime, key)
  if (typeof fn !== 'function' || types.isProxy(fn) || types.isAsyncFunction(fn) || types.isGeneratorFunction(fn)) {
    throw new TypeError(`Require an own synchronous native process function: ${key}`)
  }
  return fn
}

// Capture once; later mutations of process or builtin ESM bindings cannot replace these queries.
const readAvailable = runtimeFunction('availableMemory'), readConstraint = runtimeFunction('constrainedMemory')
const readMemory = runtimeFunction('memoryUsage'), invoke = Reflect.apply
const readDisk = statfsSync, readFree = freemem, readTotal = totalmem

function nativeFailure(api, error) {
  const record = { api, message: 'Native resource query failed' }
  if (typeof error === 'string') record.message = error.slice(0, 1000)
  else if (error && typeof error === 'object' && !types.isProxy(error)) {
    for (const [key, limit] of [['message', 1000], ['code', 64]]) {
      const descriptor = Object.getOwnPropertyDescriptor(error, key)
      if (descriptor && Object.hasOwn(descriptor, 'value') && typeof descriptor.value === 'string') {
        record[key] = descriptor.value.slice(0, limit)
      }
    }
  }
  Object.defineProperty(record, 'error', { value: error })
  return Object.freeze(record)
}

/** Read-only mapping of the pinned Node APIs; values are estimates, not reservations. */
export function readSnapshotSystemResources(directory) {
  if (typeof directory !== 'string' || !isAbsolute(directory) || resolve(directory) !== directory || directory.includes('\0')) {
    throw new TypeError('Require a canonical absolute sampling path')
  }
  const values = {}, failures = []
  function capture(api, read) {
    try { return { ok: true, value: read() } }
    catch (error) { failures.push(nativeFailure(api, error)); return { ok: false } }
  }
  function sample(field, api, read) {
    const result = capture(api, read)
    values[field] = result.ok ? result.value : null
  }
  sample('availableMemory', 'process.availableMemory', () => invoke(readAvailable, runtime, []))
  sample('constrainedMemory', 'process.constrainedMemory', () => invoke(readConstraint, runtime, []))
  sample('freeMemory', 'os.freemem', () => readFree())
  sample('totalMemory', 'os.totalmem', () => readTotal())
  const memory = capture('process.memoryUsage', () => invoke(readMemory, runtime, []))
  for (const field of ['rss', 'heapTotal', 'heapUsed', 'external', 'arrayBuffers']) {
    values[field] = null
    if (memory.ok) sample(field, `process.memoryUsage.${field}`, () => ownValue(memory.value, field))
  }
  sample('diskFreeBytes', 'fs.statfsSync', () => {
    const disk = readDisk(directory, { bigint: true })
    const blockSize = ownValue(disk, 'bsize'), availableBlocks = ownValue(disk, 'bavail')
    if (typeof blockSize !== 'bigint' || blockSize <= 0n || typeof availableBlocks !== 'bigint' || availableBlocks < 0n) {
      throw new TypeError('Invalid native filesystem block sample')
    }
    const diskBytes = availableBlocks * blockSize
    if (diskBytes > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError('Available disk bytes exceed the safe integer range')
    return Number(diskBytes)
  })
  return Object.freeze({ values: Object.freeze(values), failures: Object.freeze(failures) })
}
