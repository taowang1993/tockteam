import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

async function lifecycle() {
  const name = 'saved-menu-snapshot-lifecycle.mjs', bytes = readFileSync(new URL(`./${name}`, import.meta.url))
  const frozen = JSON.parse(readFileSync(new URL('./frozen.json', import.meta.url)))
  assert.equal(createHash('sha256').update(bytes).digest('hex'), frozen.files.find(row => row.name === name)?.sha256)
  return import(`./${name}`)
}

test('an admission refusal prevents work while actor and fixture cleanup still complete', async () => {
  const { runSnapshotLifecycle } = await lifecycle()
  const denied = new Error('Injected resource admission refusal'), order = [], records = []
  let failure
  try {
    await runSnapshotLifecycle({
      admit() { order.push('admit'); throw denied },
      work() { order.push('work'); return 'must not run' },
      stopActors() { order.push('stop-actors'); return true },
      removeFixture() { order.push('remove-fixture'); return true },
      checkpoint(stage, metadata) { records.push({ stage, metadata }); return true },
    })
  } catch (error) { failure = error }
  assert.ok(failure, 'A refused admission must reject the lifecycle')
  assert.equal(failure.cause, denied)
  assert.deepEqual(order, ['admit', 'stop-actors', 'remove-fixture'])
  assert.equal(failure.outcome.admitted, false)
  assert.equal(failure.outcome.workStarted, false)
  assert.equal(failure.outcome.workCompleted, false)
  assert.equal(failure.outcome.actorsStopped, true)
  assert.equal(failure.outcome.fixtureRemoved, true)
  assert.equal(failure.outcome.terminalEvidenceWritten, true)
  assert.equal(failure.outcome.success, false)
  assert.equal(failure.outcome.failureCount, 1)
  assert.ok(Object.isFrozen(failure.outcome))
  assert.deepEqual(records.map(record => record.stage), ['actors-stopped', 'fixture-removed', 'terminal-evidence'])
  for (const record of records) {
    assert.ok(Object.isFrozen(record.metadata))
    assert.equal(record.metadata.successClaim, false)
    for (const value of Object.values(record.metadata)) assert.ok(value === null || ['number', 'boolean', 'string'].includes(typeof value))
  }
})
