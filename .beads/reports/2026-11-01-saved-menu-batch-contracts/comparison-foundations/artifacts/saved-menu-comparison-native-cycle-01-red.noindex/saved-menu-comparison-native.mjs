import { types } from 'node:util'
import { createSnapshotPromiseObserver } from './saved-menu-snapshot-port-promises.mjs'

/** The digest port is trusted first-party code; this module never loads an addon. */
export function createSavedMenuNativeHashBackend({ digestJobs }) {
  if (typeof digestJobs !== 'function' || types.isAsyncFunction(digestJobs)) throw new TypeError('A synchronous native hash port is required')
  const calls = [], promises = createSnapshotPromiseObserver()
  let failed = false, firstFailure
  return Object.freeze({
    hashBatch(jobs) {
      if (failed) throw firstFailure
      try {
        if (!Array.isArray(jobs) || jobs.length < 1 || jobs.length > 8) throw new TypeError('Require one to eight hash jobs')
        const result = digestJobs(jobs, 4)
        if (promises.observe(result) !== 'not-a-promise') throw new TypeError('Native hashing must finish synchronously')
        if (!result || !Array.isArray(result.digests) || result.digests.length !== jobs.length ||
            result.digests.some(value => typeof value !== 'string' || !/^[a-f0-9]{64}$/u.test(value))) throw new TypeError('Invalid native digests')
        if (result.threadsStarted !== 4 || result.threadsJoined !== 4 || result.pendingThreads !== 0 ||
            !Number.isSafeInteger(result.peakActive) || result.peakActive < 1 || result.peakActive > 4 ||
            !Number.isSafeInteger(result.spanBytes) || result.spanBytes < 0 || result.spanBytes > 136 * 1024 ** 2 ||
            !Number.isSafeInteger(result.backingBytes) || result.backingBytes < 0 || result.backingBytes > 136 * 1024 ** 2) throw new TypeError('Invalid native worker statistics')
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
