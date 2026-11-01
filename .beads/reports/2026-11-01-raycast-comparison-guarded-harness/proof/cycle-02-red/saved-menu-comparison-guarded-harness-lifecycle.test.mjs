import assert from 'node:assert/strict'
import test from 'node:test'
import { createGuardedSavedMenuComparison } from './saved-menu-comparison-guarded-harness.mjs'

const healthy = () => ({ availableMemory: 4 * 1024 ** 3, constrainedMemory: 0, freeMemory: 512 * 1024 ** 2,
  totalMemory: 8 * 1024 ** 3, rss: 1024, heapTotal: 1024, heapUsed: 512, external: 0, arrayBuffers: 0, diskFreeBytes: 12 * 1024 ** 3 })

test('bound generators cannot masquerade as completed comparison lifecycle work', async () => {
  for (const kind of ['ordinary', 'async']) for (const field of ['setup', 'runParity', 'runCase', 'dispose']) {
    let executed = 0, admittedWork = 0
    const method = (kind === 'ordinary' ? function* () { executed++ } : async function* () { executed++ }).bind({})
    const fixture = { async setup() { admittedWork++ }, async runParity() {}, async runCase() {}, async dispose() {} }
    fixture[field] = method
    const wrapper = createGuardedSavedMenuComparison({ createHarness: () => fixture, readResources: healthy,
      now: () => 0, ensureCurrent() {} })
    await assert.rejects(wrapper.setup(), error => error instanceof TypeError && /lifecycle/u.test(error.message),
      kind + ' bound generator at ' + field + ' must be rejected before lifecycle work')
    assert.equal(executed, 0)
    assert.equal(admittedWork, 0)
    assert.equal(wrapper.snapshot().completedCases, 0)
    await wrapper.dispose()
  }
})
