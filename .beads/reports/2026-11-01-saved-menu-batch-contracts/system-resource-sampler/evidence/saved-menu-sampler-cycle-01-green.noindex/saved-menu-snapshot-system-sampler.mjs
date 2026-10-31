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

/** Read-only mapping of the pinned Node APIs; values are estimates, not reservations. */
export function readSnapshotSystemResources(directory) {
  if (typeof directory !== 'string' || !isAbsolute(directory) || resolve(directory) !== directory || directory.includes('\0')) {
    throw new TypeError('Require a canonical absolute sampling path')
  }
  const values = {
    availableMemory: runtime.availableMemory(), constrainedMemory: runtime.constrainedMemory(),
    freeMemory: freemem(), totalMemory: totalmem(),
  }
  const memory = runtime.memoryUsage()
  for (const field of ['rss', 'heapTotal', 'heapUsed', 'external', 'arrayBuffers']) values[field] = ownValue(memory, field)
  const disk = statfsSync(directory, { bigint: true })
  const blockSize = ownValue(disk, 'bsize'), availableBlocks = ownValue(disk, 'bavail')
  if (typeof blockSize !== 'bigint' || blockSize <= 0n || typeof availableBlocks !== 'bigint' || availableBlocks < 0n) {
    throw new TypeError('Invalid native filesystem block sample')
  }
  const diskBytes = availableBlocks * blockSize
  if (diskBytes > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError('Available disk bytes exceed the safe integer range')
  values.diskFreeBytes = Number(diskBytes)
  return Object.freeze({ values: Object.freeze(values), failures: Object.freeze([]) })
}
