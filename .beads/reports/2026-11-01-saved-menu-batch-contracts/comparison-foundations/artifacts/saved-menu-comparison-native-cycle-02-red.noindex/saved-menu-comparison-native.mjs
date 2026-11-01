import { types } from 'node:util'
import { createSnapshotPromiseObserver } from './saved-menu-snapshot-port-promises.mjs'

const typedPrototype = Object.getPrototypeOf(Uint8Array.prototype)
const typed = Object.fromEntries(['buffer', 'byteOffset', 'byteLength'].map(key => [key, Object.getOwnPropertyDescriptor(typedPrototype, key).get]))
const backing = Object.fromEntries(['byteLength', 'resizable', 'detached'].map(key => [key, Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, key).get]))
const get = (accessor, value) => Reflect.apply(accessor, value, [])
const own = (array, index) => {
  const slot = Object.getOwnPropertyDescriptor(array, String(index))
  if (!slot || !Object.hasOwn(slot, 'value')) throw new TypeError('Hash arrays require dense own data')
  return slot.value
}
const inputBytes = jobs => {
  if (types.isProxy(jobs) || !Array.isArray(jobs) || jobs.length < 1 || jobs.length > 8) throw new TypeError('Require one to eight hash jobs')
  let spanBytes = 0, backingBytes = 0
  const seen = new Set()
  for (let index = 0; index < jobs.length; index++) {
    const spans = own(jobs, index)
    if (types.isProxy(spans) || !Array.isArray(spans) || spans.length > 512) throw new TypeError('Require bounded span arrays')
    let jobBytes = 0
    for (let part = 0; part < spans.length; part++) {
      const span = own(spans, part)
      if (types.isProxy(span) || !types.isUint8Array(span)) throw new TypeError('Require Uint8Array spans')
      const buffer = get(typed.buffer, span)
      if (!types.isArrayBuffer(buffer) || get(backing.resizable, buffer) || get(backing.detached, buffer)) throw new TypeError('Require fixed ordinary byte storage')
      const length = get(typed.byteLength, span), offset = get(typed.byteOffset, span), full = get(backing.byteLength, buffer)
      if (offset > full || length > full - offset || length > 17 * 1024 ** 2 - jobBytes || length > 136 * 1024 ** 2 - spanBytes) throw new TypeError('Hash spans exceed byte limits')
      if (!seen.has(buffer)) {
        if (full > 136 * 1024 ** 2 - backingBytes) throw new TypeError('Hash backing storage exceeds its bound')
        seen.add(buffer); backingBytes += full
      }
      jobBytes += length; spanBytes += length
    }
  }
  return { spanBytes, backingBytes }
}

/** The digest port is trusted first-party code; this module never loads an addon. */
export function createSavedMenuNativeHashBackend({ digestJobs }) {
  if (typeof digestJobs !== 'function' || types.isAsyncFunction(digestJobs)) throw new TypeError('A synchronous native hash port is required')
  const calls = [], promises = createSnapshotPromiseObserver()
  let failed = false, firstFailure
  return Object.freeze({
    hashBatch(jobs) {
      if (failed) throw firstFailure
      try {
        if (calls.length >= 64) throw new TypeError('Native batch observation count exceeds its bound')
        const submitted = inputBytes(jobs)
        const result = digestJobs(jobs, 4)
        if (promises.observe(result) !== 'not-a-promise') throw new TypeError('Native hashing must finish synchronously')
        if (!result || !Array.isArray(result.digests) || result.digests.length !== jobs.length ||
            result.digests.some(value => typeof value !== 'string' || !/^[a-f0-9]{64}$/u.test(value))) throw new TypeError('Invalid native digests')
        if (result.threadsStarted !== 4 || result.threadsJoined !== 4 || result.pendingThreads !== 0 ||
            !Number.isSafeInteger(result.peakActive) || result.peakActive < 1 || result.peakActive > 4 ||
            !Number.isSafeInteger(result.spanBytes) || result.spanBytes < 0 || result.spanBytes > 136 * 1024 ** 2 ||
            !Number.isSafeInteger(result.backingBytes) || result.backingBytes < 0 || result.backingBytes > 136 * 1024 ** 2 ||
            result.spanBytes !== submitted.spanBytes || result.backingBytes !== submitted.backingBytes) throw new TypeError('Invalid native worker statistics')
        const digests = Object.freeze([...result.digests])
        calls.push(Object.freeze({ jobCount: jobs.length, digests, threadsStarted: result.threadsStarted,
          threadsJoined: result.threadsJoined, peakActive: result.peakActive, pendingThreads: result.pendingThreads,
          spanBytes: result.spanBytes, backingBytes: result.backingBytes }))
        return digests
      } catch (error) { failed = true; firstFailure = error; throw error }
    },
    snapshot: () => Object.freeze({ failed, calls: Object.freeze([...calls]) }),
    portRejection: promises.snapshot,
  })
}
