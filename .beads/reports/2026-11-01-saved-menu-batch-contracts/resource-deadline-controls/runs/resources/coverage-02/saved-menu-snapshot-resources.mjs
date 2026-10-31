import { types } from 'node:util'

const NativePromise = Promise, promisePrototype = Promise.prototype, promiseThen = Promise.prototype.then
const nativeSpecies = Object.getOwnPropertyDescriptor(NativePromise, Symbol.species)?.get
const reflectApply = Reflect.apply
const ignore = () => {}

function observeOrdinaryPromise(promise, rejected) {
  if (Object.getPrototypeOf(promise) !== promisePrototype) return 'unsupported-shape'
  const constructor = Object.getOwnPropertyDescriptor(promise, 'constructor') ?? Object.getOwnPropertyDescriptor(promisePrototype, 'constructor')
  const species = Object.getOwnPropertyDescriptor(NativePromise, Symbol.species)
  if (!constructor || !Object.hasOwn(constructor, 'value') || constructor.value !== NativePromise ||
      !species || species.get !== nativeSpecies || species.set !== undefined || Object.hasOwn(species, 'value')) return 'unsupported-shape'
  // Both callbacks return undefined: the observer never re-assimilates a fulfilled resource value.
  reflectApply(promiseThen, promise, [ignore, rejected])
  return 'observed-native-promise'
}

export const SNAPSHOT_RESOURCE_LIMITS = Object.freeze({
  minimumAvailableBytes: 4 * 1024 ** 3,
  minimumFreeBytes: 512 * 1024 ** 2,
  minimumTotalBytes: 8 * 1024 ** 3,
  minimumNonzeroConstraintBytes: 4 * 1024 ** 3,
  maximumRssBytes: 2 * 1024 ** 3,
  minimumDiskFreeBytes: 12 * 1024 ** 3,
})
const fields = ['availableMemory', 'constrainedMemory', 'freeMemory', 'totalMemory', 'rss', 'heapTotal', 'heapUsed', 'external', 'arrayBuffers', 'diskFreeBytes']

/** The injected reader is a trusted first-party port; this module performs no OS calls. */
export function createSnapshotResourceBoundary({ readResources }) {
  if (typeof readResources !== 'function' || types.isAsyncFunction(readResources)) throw new TypeError('A synchronous resource reader is required')
  const history = []
  let failure, rejection = Object.freeze({ observed: false })
  return Object.freeze({
    snapshots: () => Object.freeze([...history]),
    readerRejection: () => rejection,
    check(stage) {
      if (failure) throw new Error('Resource boundary is failed', { cause: failure })
      if (typeof stage !== 'string' || !/^[a-z0-9-]{1,80}$/u.test(stage)) throw new TypeError('Invalid resource stage')
      if (history.length >= 2048) { failure = new Error('Resource snapshot count exceeds its bound');throw failure }
      const values = Object.fromEntries(fields.map(field => [field, null])), issues = []
      let raw, cause
      try { raw = readResources() } catch (error) { cause = error;issues.push('Resource reader threw') }
      let promiseObservation = 'not-a-promise'
      if (types.isPromise(raw)) {
        promiseObservation = observeOrdinaryPromise(raw, reason => { rejection = Object.freeze({ observed: true, reason }) })
        issues.push('Resource reader returned a Promise')
      }
      const plain = raw && typeof raw === 'object' && !types.isProxy(raw) &&
        (Object.getPrototypeOf(raw) === null || Object.getPrototypeOf(raw) === Object.prototype)
      if (!plain) issues.push('Require a plain own-data resource record')
      else {
        const descriptors = Object.getOwnPropertyDescriptors(raw)
        if (Reflect.ownKeys(descriptors).some(key => typeof key !== 'string' || !fields.includes(key))) issues.push('Unexpected resource fields')
        for (const field of fields) {
          const descriptor = descriptors[field]
          if (!descriptor || !Object.hasOwn(descriptor, 'value')) { issues.push(`${field} is not an own data value`);continue }
          const value = descriptor.value
          if (typeof value === 'number' && Number.isFinite(value)) values[field] = value
          if (!Number.isSafeInteger(value) || value < 0) issues.push(`${field} must be a nonnegative safe integer`)
        }
      }
      const limit = SNAPSHOT_RESOURCE_LIMITS
      if (values.availableMemory !== null && values.availableMemory < limit.minimumAvailableBytes) issues.push('Available memory below 4 GiB')
      if (values.freeMemory !== null && values.freeMemory < limit.minimumFreeBytes) issues.push('Free memory below 512 MiB')
      if (values.totalMemory !== null && values.totalMemory < limit.minimumTotalBytes) issues.push('Total memory below 8 GiB')
      if (values.constrainedMemory !== null && values.constrainedMemory !== 0 && values.constrainedMemory < limit.minimumNonzeroConstraintBytes) issues.push('Known process memory limit below 4 GiB')
      if (values.rss !== null && values.rss > limit.maximumRssBytes) issues.push('Process RSS exceeds 2 GiB')
      if (values.diskFreeBytes !== null && values.diskFreeBytes < limit.minimumDiskFreeBytes) issues.push('Free disk below 12 GiB')
      // Preserve rejected finite magnitudes as text; floors use the original numeric readings above.
      const evidenceValues = Object.fromEntries(Object.entries(values).map(([field, value]) =>
        [field, typeof value === 'number' && Math.abs(value) > Number.MAX_SAFE_INTEGER ? String(value) : value]))
      const record = Object.freeze({ stage, ...evidenceValues, constrainedMemoryState: values.constrainedMemory === 0 ? 'unknown-zero' : 'known-or-invalid', promiseObservation, passed: issues.length === 0, issues: issues.join('; ').slice(0, 4096) })
      history.push(record)
      if (issues.length) {
        const error = new Error('Snapshot resource boundary refused', { cause })
        error.code = 'SNAPSHOT_RESOURCE_REFUSED';error.record = record
        failure = error
        throw error
      }
      return record
    },
  })
}
