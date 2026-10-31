import assert from 'node:assert/strict'
import fs from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { controlledParent } from './saved-menu-custody-parent-fixture.mjs'

test('a temporary root created before its failed identity capture is preserved and never claimed absent', { timeout: 5000 }, async t => {
  const f = await controlledParent(t, 'temporary-pin')
  assert.equal(fs.existsSync(join(f.root, 'success-tmp.noindex')), true)
  assert.equal(f.report.lifecycleOutcome.fixtureRemoved, false)
  assert.equal(f.report.temporaryAbsent, false)
  assert.equal(f.report.complete, false)
  assert.equal(f.lifecycleFailure.failures.find(row => row.stage === 'work').error, f.captureError)
})

test('a failed refusal checkpoint retains the original resource error and diagnostic write error', { timeout: 5000 }, async t => {
  const f = await controlledParent(t, 'refusal-write')
  const admission = f.lifecycleFailure.failures.find(row => row.stage === 'admission').error
  assert.ok(admission instanceof AggregateError)
  assert.equal(admission.errors[0].code, 'SNAPSHOT_RESOURCE_REFUSED')
  assert.equal(admission.errors[1], f.writeError)
  assert.equal(f.report.complete, false)
})
