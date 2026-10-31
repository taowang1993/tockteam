import assert from 'node:assert/strict'
import { test } from 'node:test'
import { controlledParent } from './saved-menu-custody-parent-fixture.mjs'

test('a failed result save withholds terminal completion and retains its reason after confirmed cleanup', { timeout: 5000 }, async t => {
  const result = await controlledParent(t, 'result-write-failure')
  assert.equal(Boolean(result.mainFailure), false)
  assert.equal(result.report, null)
  const summary = JSON.parse(result.output.join('').trim())
  assert.equal(summary.actorStopConfirmed, true)
  assert.equal(summary.temporaryAbsent, true)
  assert.equal(summary.finalInspectionPassed, true)
  assert.equal(summary.complete, false)
  assert.equal(summary.resultSaved, false)
  assert.equal(summary.resultSaveFailure.message, result.writeError.message)
  assert.equal(summary.faults, 1)
  assert.equal(result.exitCode, 1)
})

test('a failed post-save owner check withholds terminal acknowledgment while preserving the saved assessment', { timeout: 5000 }, async t => {
  const result = await controlledParent(t, 'result-owner-failure')
  assert.equal(Boolean(result.mainFailure), false)
  assert.ok(result.report)
  const summary = JSON.parse(result.output.join('').trim())
  assert.equal(summary.complete, false)
  assert.equal(summary.resultSaved, false)
  assert.equal(summary.resultSaveFailure.message, result.writeError.message)
  assert.equal(summary.faults, 1)
  assert.equal(result.exitCode, 1)
  assert.equal(result.report.complete, true)
  assert.equal(result.report.completionAssessmentOnly, true)
})
