import assert from 'node:assert/strict'
import { test } from 'node:test'
import { controlledParent } from './saved-menu-custody-parent-fixture.mjs'

test('fake slow census calls share one actor-stop deadline and retain uncertainty', { timeout: 5000 }, async t => {
  const result = await controlledParent(t, 'cleanup-budget')
  assert.ok(result.fakeCleanupCensusCalls <= 5, `Expected at most five bounded fake cleanup/final census calls; received ${result.fakeCleanupCensusCalls}`)
  assert.equal(Boolean(result.mainFailure), false)
  assert.equal(result.report.actorStopBudgetMs, 16000)
  assert.equal(result.report.actorStopElapsedMs, 16000)
  assert.equal(result.report.actorStopConfirmed, false)
  assert.equal(result.report.temporaryAbsent, false)
  assert.equal(result.report.complete, false)
})
