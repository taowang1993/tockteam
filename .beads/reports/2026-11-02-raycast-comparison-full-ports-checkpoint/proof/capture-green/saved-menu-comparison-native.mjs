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

const resultKeys = ['digests', 'threadsStarted', 'threadsJoined', 'peakActive', 'pendingThreads', 'spanBytes', 'backingBytes']
const resultValues = (raw, jobCount, submitted) => {
  if (!raw || typeof raw !== 'object' || types.isProxy(raw) ||
      (Object.getPrototypeOf(raw) !== Object.prototype && Object.getPrototypeOf(raw) !== null)) throw new TypeError('Require a plain native result')
  const descriptors = Object.getOwnPropertyDescriptors(raw), keys = Reflect.ownKeys(descriptors)
  if (keys.length !== resultKeys.length || keys.some(key => typeof key !== 'string' || !resultKeys.includes(key))) throw new TypeError('Unexpected native result fields')
  const values = Object.create(null)
  for (const key of resultKeys) {
    const descriptor = descriptors[key]
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) throw new TypeError('Native results require own data')
    values[key] = descriptor.value
  }
  const returned = values.digests
  if (types.isProxy(returned) || !Array.isArray(returned) || returned.length !== jobCount) throw new TypeError('Invalid native digest array')
  const allowed = new Set(['length', ...Array.from({ length: jobCount }, (_, index) => String(index))])
  const digestKeys = Reflect.ownKeys(returned)
  if (digestKeys.length !== jobCount + 1 || digestKeys.some(key => !allowed.has(key))) throw new TypeError('Unexpected native digest fields')
  const digests = []
  for (let index = 0; index < jobCount; index++) {
    const value = own(returned, index)
    if (typeof value !== 'string' || !/^[a-f0-9]{64}$/u.test(value)) throw new TypeError('Invalid native digest')
    digests.push(value)
  }
  if (values.threadsStarted !== 4 || values.threadsJoined !== 4 || values.pendingThreads !== 0 ||
      !Number.isSafeInteger(values.peakActive) || values.peakActive < 1 || values.peakActive > 4 ||
      !Number.isSafeInteger(values.spanBytes) || values.spanBytes !== submitted.spanBytes ||
      !Number.isSafeInteger(values.backingBytes) || values.backingBytes !== submitted.backingBytes) throw new TypeError('Invalid native worker statistics')
  return { ...values, digests: Object.freeze(digests) }
}

/** The digest port is trusted first-party code; this module never loads an addon. */
export function createSavedMenuNativeHashBackend({ digestJobs }) {
  if (typeof digestJobs !== 'function' || types.isAsyncFunction(digestJobs)) throw new TypeError('A synchronous native hash port is required')
  const calls = [], promises = createSnapshotPromiseObserver()
  let failed = false, firstFailure, calling = false
  const remember = error => { if (!failed) { failed = true; firstFailure = error }; return firstFailure }
  return Object.freeze({
    hashBatch(jobs) {
      if (failed) throw firstFailure
      if (calling) throw remember(new TypeError('Native hash calls cannot reenter'))
      calling = true
      try {
        if (calls.length >= 64) throw new TypeError('Native batch observation count exceeds its bound')
        const submitted = inputBytes(jobs)
        const jobCount = jobs.length, raw = digestJobs(jobs, 4)
        if (promises.observe(raw) !== 'not-a-promise') throw new TypeError('Native hashing must finish synchronously')
        if (failed) throw firstFailure
        const result = resultValues(raw, jobCount, submitted), digests = result.digests
        calls.push(Object.freeze({ jobCount, digests, threadsStarted: result.threadsStarted,
          threadsJoined: result.threadsJoined, peakActive: result.peakActive, pendingThreads: result.pendingThreads,
          spanBytes: result.spanBytes, backingBytes: result.backingBytes }))
        return digests
      } catch (error) { throw remember(error) }
      finally { calling = false }
    },
    snapshot: () => Object.freeze({ failed, calls: Object.freeze([...calls]) }),
    portRejection: promises.snapshot,
  })
}
