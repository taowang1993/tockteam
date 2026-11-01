import assert from 'node:assert/strict'
import test from 'node:test'
import * as full from './saved-menu-comparison-full-harness.mjs'

// This uses controlled callbacks only; it never calls the real harness setup.
test('A pure full lifetime permits cleanup after a falsy work failure and blocks re-entry', async () => {
  assert.equal(typeof full.createFullSavedMenuLifetime, 'function')
  const lifetime = full.createFullSavedMenuLifetime()
  const calls = { current: 0, sample: 0, cleanup: 0, lateWork: 0 }
  const event = Object.freeze({ stage: 'controlled-work' })
  const ports = full.createFullSavedMenuWorkPorts({
    comparisonControls: {
      ensureCurrent() { calls.current++ },
      sample(value) { assert.strictEqual(value, event); calls.sample++; throw false },
      now() { throw new Error('The controlled lifetime must not read a clock') },
    },
    digestJobs() { throw new Error('The controlled lifetime must not digest jobs') },
    measure() { throw new Error('The controlled lifetime must not measure work') },
  }, lifetime.canCall)
  assert.equal(lifetime.canCall(), false)
  const readyValue = Object.freeze({ controlled: true })
  assert.strictEqual(await lifetime.prepare(() => {
    assert.equal(lifetime.snapshot().phase, 'preparing')
    assert.equal(lifetime.canCall(), true)
    ports.ensureCurrent()
    return readyValue
  }), readyValue)
  assert.equal(lifetime.snapshot().phase, 'ready')
  assert.equal(lifetime.canCall(), false)
  let rejected = false
  try {
    await lifetime.work(() => {
      assert.equal(lifetime.snapshot().phase, 'working')
      assert.equal(lifetime.canCall(), true)
      ports.sample(event)
    })
  } catch (reason) {
    rejected = true
    assert.strictEqual(reason, false)
  }
  assert.equal(rejected, true)
  assert.equal(lifetime.snapshot().phase, 'failed')
  assert.equal(lifetime.snapshot().failed, true)
  assert.equal(lifetime.canCall(), false)
  const cleanupValue = Object.freeze({ controlledCleanup: true })
  const first = await lifetime.dispose(() => {
    calls.cleanup++
    assert.equal(lifetime.snapshot().phase, 'disposing')
    assert.equal(lifetime.canCall(), false)
    assert.throws(() => ports.ensureCurrent(), /active owned work/u)
    return cleanupValue
  })
  const second = await lifetime.dispose(() => { throw new Error('Cleanup must not be replayed') })
  assert.strictEqual(first, cleanupValue)
  assert.strictEqual(second, first)
  assert.equal(lifetime.snapshot().phase, 'disposed')
  assert.equal(lifetime.snapshot().workActive, false)
  assert.equal(lifetime.snapshot().disposeAttempted, true)
  assert.equal(lifetime.snapshot().failed, true)
  await assert.rejects(async () => lifetime.work(() => { calls.lateWork++ }), /ready owned work/u)
  assert.deepEqual(calls, { current: 1, sample: 1, cleanup: 1, lateWork: 0 })
})
