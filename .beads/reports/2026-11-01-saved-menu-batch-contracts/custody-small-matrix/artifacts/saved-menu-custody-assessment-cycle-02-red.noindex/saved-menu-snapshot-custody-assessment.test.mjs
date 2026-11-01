import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assessSnapshotCustodyPhase } from './saved-menu-snapshot-custody-assessment.mjs'
import { custodyEvidence } from './saved-menu-custody-assessment-fixture.mjs'

test('a positive report cannot certify a nonzero actual invocation exit', () => {
  const evidence = custodyEvidence()
  const assessment = assessSnapshotCustodyPhase(evidence)
  assert.equal(assessment.evidenceConsistent, true)
  assert.equal(assessment.requiresExternalAuthentication, true)
  evidence.exitCode = 1
  assert.throws(() => assessSnapshotCustodyPhase(evidence), TypeError)
})
