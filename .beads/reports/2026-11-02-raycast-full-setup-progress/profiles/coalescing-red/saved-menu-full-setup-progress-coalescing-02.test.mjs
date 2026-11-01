import assert from 'node:assert/strict'
import test from 'node:test'
import { createFullSetupProgressCoalescer } from './saved-menu-full-setup-progress.mjs'

test('setup progress keeps only the latest observation behind one pending request', { timeout: 5000 }, async () => {
  const sent = [], resolvers = []
  let cleaning = false
  let resolveSecondRequestEntered
  const secondRequestEntered = new Promise(resolve => { resolveSecondRequestEntered = resolve })
  const options = {
    request(stage, metadata) {
      assert.strictEqual(this, options)
      sent.push({ stage, metadata })
      let resolve
      const promise = new Promise(done => { resolve = done })
      resolvers.push(resolve)
      if (cleaning) resolve(undefined)
      if (sent.length === 2) resolveSecondRequestEntered()
      return promise
    },
  }
  const progress = createFullSetupProgressCoalescer(options)
  const metadataA = { resourceReads: 64, fixtureRoot: null }
  const metadataB = { resourceReads: 128, fixtureRoot: 'private-root' }
  const metadataC = { resourceReads: 192, fixtureRoot: 'private-root' }
  let drain

  try {
    progress.observe('setup-current', metadataA)
    assert.doesNotThrow(() => progress.observe('setup-current', metadataB))
    progress.observe('setup-current', metadataC)
    assert.equal(sent.length, 1)
    const queued = progress.snapshot()
    assert.equal(queued.observations, 3)
    assert.equal(queued.requestsStarted, 1)
    assert.equal(queued.coalesced, 1)
    assert.equal(queued.queued, true)
    assert.equal(queued.inFlight, true)

    metadataC.resourceReads = 999
    resolvers[0](undefined)
    await secondRequestEntered

    assert.equal(sent.length, 2)
    assert.equal(sent[1].stage, 'setup-current')
    assert.deepEqual(sent[1].metadata, { resourceReads: 192, fixtureRoot: 'private-root' })
    assert.notStrictEqual(sent[1].metadata, metadataC)
    assert.equal(Object.isFrozen(sent[1].metadata), true)
    assert.equal(sent.some(row => row.metadata === metadataB), false)

    drain = progress.drain()
    assert.strictEqual(progress.drain(), drain)
    const secondAcknowledgement = Object.freeze({ acknowledged: true, request: 2 })
    resolvers[1](secondAcknowledgement)
    await drain

    const finished = progress.snapshot()
    assert.equal(finished.observations, 3)
    assert.equal(finished.requestsStarted, 2)
    assert.equal(finished.requestsCompleted, 2)
    assert.equal(finished.coalesced, 1)
    assert.equal(finished.queued, false)
    assert.equal(finished.inFlight, false)
    assert.equal(finished.drained, true)
    assert.equal(finished.failed, false)
    assert.strictEqual(progress.drain(), drain)
    assert.throws(() => progress.observe('setup-current', { resourceReads: 256, fixtureRoot: null }))
    assert.doesNotThrow(() => progress.throwIfFailed())
    assert.equal(sent.length, 2)
  } finally {
    cleaning = true
    for (const resolve of resolvers) resolve(undefined)
    try { await progress.drain() } catch { /* Drain rejection is cleanup after an assertion failure. */ }
  }
})
