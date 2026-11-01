import assert from 'node:assert/strict'
import test from 'node:test'
import { createFullSetupProgressCoalescer } from './saved-menu-full-setup-progress.mjs'

test('An idle setup observer retains its request and drains only after it settles', async () => {
  const sent = []
  let release
  const options = {
    request(stage, metadata) {
      assert.strictEqual(this, options)
      sent.push({ stage, metadata })
      return new Promise(resolve => { release = resolve })
    },
  }
  const progress = createFullSetupProgressCoalescer(options)
  const metadata = { resourceReads: 64, fixtureRoot: null }
  assert.equal(sent.length, 0)
  try {
    progress.observe('setup-current', metadata)
    assert.equal(sent.length, 1)
    assert.equal(sent[0].stage, 'setup-current')
    assert.deepEqual(sent[0].metadata, metadata)
    assert.notStrictEqual(sent[0].metadata, metadata)
    metadata.resourceReads = 128
    assert.equal(sent[0].metadata.resourceReads, 64)
    assert.equal(progress.snapshot().inFlight, true)
    const drain = progress.drain()
    assert.strictEqual(progress.drain(), drain)
    let settled = false
    drain.then(() => { settled = true }, () => { settled = true })
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(settled, false)
    release(Object.freeze({ acknowledged: true }))
    await drain
    assert.equal(progress.snapshot().requestsStarted, 1)
    assert.equal(progress.snapshot().requestsCompleted, 1)
    assert.equal(progress.snapshot().inFlight, false)
    assert.equal(progress.snapshot().drained, true)
    assert.strictEqual(progress.drain(), drain)
    assert.throws(() => progress.observe('setup-current', { resourceReads: 129 }))
    assert.equal(sent.length, 1)
    assert.doesNotThrow(() => progress.throwIfFailed())
  } finally {
    if (release) release(undefined)
  }
})
