import assert from 'node:assert/strict'
import test from 'node:test'
import { createSavedMenuNativeHashBackend } from './saved-menu-comparison-native.mjs'

test('native byte statistics must match the exact submitted spans and unique full backing stores', () => {
  const backing = new ArrayBuffer(32), other = new ArrayBuffer(3)
  const jobs = [[new Uint8Array(backing, 1, 5), new Uint8Array(backing, 2, 7)], [new Uint8Array(other)]]
  const digests = ['a'.repeat(64), 'b'.repeat(64)]
  for (const mismatch of [null, 'spanBytes', 'backingBytes']) {
    let calls = 0
    const backend = createSavedMenuNativeHashBackend({ digestJobs(actual, threads) {
      calls++
      assert.strictEqual(actual, jobs)
      assert.equal(threads, 4)
      return { digests, threadsStarted: 4, threadsJoined: 4, peakActive: 2, pendingThreads: 0,
        spanBytes: mismatch === 'spanBytes' ? 14 : 15,
        backingBytes: mismatch === 'backingBytes' ? 34 : 35 }
    } })
    if (mismatch) {
      assert.throws(() => backend.hashBatch(jobs), TypeError, `${mismatch} below the cap still must match the submitted batch`)
      assert.equal(backend.snapshot().failed, true)
      assert.deepEqual(backend.snapshot().calls, [])
    } else {
      const result = backend.hashBatch(jobs)
      assert.deepEqual(result, digests)
      assert.equal(Object.isFrozen(result), true)
      assert.equal(backend.snapshot().failed, false)
      assert.equal(backend.snapshot().calls[0].spanBytes, 15)
      assert.equal(backend.snapshot().calls[0].backingBytes, 35)
    }
    assert.equal(calls, 1)
  }
})
