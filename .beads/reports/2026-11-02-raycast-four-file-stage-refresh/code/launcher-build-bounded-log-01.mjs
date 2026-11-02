import assert from 'node:assert/strict'

// The caller supplies a trusted synchronous write-all callback. No buffer is retained.
// Reservation is charged before that callback so a partial failure cannot permit a retry.
export function createBoundedBuildLog({ maxBytes, write }) {
  assert.ok(Number.isSafeInteger(maxBytes) && maxBytes >= 1 && maxBytes <= 8 * 1024 * 1024)
  assert.equal(typeof write, 'function')
  let observedBytes = 0, writtenBytes = 0, reservedBytes = 0, discardedBytes = 0
  let overflowed = false, failed = false
  const snapshot = () => Object.freeze({ maxBytes, observedBytes, writtenBytes, reservedBytes, discardedBytes, overflowed, failed })
  return Object.freeze({
    append(chunk) {
      assert.ok(Buffer.isBuffer(chunk), 'Expected a Buffer')
      const observed = observedBytes + chunk.length
      if (!Number.isSafeInteger(observed)) { failed = true; throw new Error('Log observation counter exceeded its bound') }
      observedBytes = observed
      if (failed) { discardedBytes += chunk.length; return snapshot() }
      const count = Math.min(chunk.length, maxBytes - reservedBytes)
      reservedBytes += count
      discardedBytes += chunk.length - count
      if (count < chunk.length) overflowed = true
      if (count > 0) {
        try { write(chunk.subarray(0, count)); writtenBytes += count }
        catch (error) { failed = true; throw error }
      }
      return snapshot()
    },
    snapshot,
  })
}
