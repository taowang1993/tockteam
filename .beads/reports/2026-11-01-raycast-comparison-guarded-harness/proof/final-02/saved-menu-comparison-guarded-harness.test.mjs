import assert from 'node:assert/strict'
import test from 'node:test'
import { createGuardedSavedMenuComparison } from './saved-menu-comparison-guarded-harness.mjs'

test('a refused resource boundary prevents fixture creation and still permits cleanup', async () => {
  let factories = 0, setupCalls = 0, cleanupCalls = 0, readings = 0, ownerChecks = 0, firstFailure
  const guarded = createGuardedSavedMenuComparison({
    createHarness() {
      factories++
      return { async setup() { setupCalls++ }, async runParity() { throw Error('Parity must not run') },
        async runCase() { throw Error('Cases must not run') }, async dispose() { cleanupCalls++ } }
    },
    readResources() {
      readings++
      return { availableMemory: 4 * 1024 ** 3, constrainedMemory: 0, freeMemory: 512 * 1024 ** 2 - 1,
        totalMemory: 8 * 1024 ** 3, rss: 1024, heapTotal: 1024, heapUsed: 512, external: 0, arrayBuffers: 0, diskFreeBytes: 12 * 1024 ** 3 }
    },
    now() { return 0 },
    ensureCurrent() { ownerChecks++ },
  })
  await assert.rejects(guarded.setup(), error => { firstFailure = error; return error.code === 'SNAPSHOT_RESOURCE_REFUSED' })
  assert.equal(factories, 0, 'No fixture factory is called after resource refusal')
  assert.equal(setupCalls, 0)
  assert.equal(readings, 1)
  assert.equal(guarded.snapshot().resources.length, 1)
  assert.equal(guarded.snapshot().resources[0].passed, false)
  assert.match(guarded.snapshot().resources[0].issues, /Free memory below 512 MiB/u)
  assert.strictEqual(guarded.snapshot().firstFailure, firstFailure)
  const beforeCleanup = { readings, ownerChecks }
  await guarded.dispose()
  await guarded.dispose()
  assert.equal(cleanupCalls, 0, 'No fixture exists to remove')
  assert.deepEqual({ readings, ownerChecks }, beforeCleanup, 'Cleanup does not reenter failed work guards')
  assert.equal(guarded.snapshot().disposed, true)
  await assert.rejects(guarded.runParity(), error => error === firstFailure)
})
