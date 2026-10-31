import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { controlledParent } from './saved-menu-custody-parent-fixture.mjs'

test('late fake IPC settlement cannot remove an abandoned temporary root after the terminal report', { timeout: 5000 }, async t => {
  const result = await controlledParent(t, 'abandoned-after-close')
  assert.equal(result.boundedReturn, true)
  assert.equal(result.mainFailure, undefined)
  assert.equal(result.report.lifecycleAbandoned, true)
  assert.equal(result.report.actorStopConfirmed, true)
  assert.equal(result.report.complete, false)
  assert.equal(result.report.temporaryAbsent, false)
  assert.equal(existsSync(join(result.root, 'success-tmp.noindex')), true)
})

test('an oversized fake census still saves bounded diagnostic rows, totals and digests', { timeout: 5000 }, async t => {
  const result = await controlledParent(t, 'oversized-census')
  assert.equal(result.mainFailure, undefined)
  assert.ok(result.report)
  assert.equal(result.report.complete, false)
  assert.equal(result.report.actorStopConfirmed, false)
  assert.equal(result.report.temporaryAbsent, false)
  assert.equal(result.report.actorEvidenceTruncated, true)
  assert.equal(result.report.finalState.counts.unknownGroup, 120)
  assert.equal(result.report.finalState.unknownGroup.length, 64)
  assert.match(result.report.finalState.sha256.unknownGroup, /^[0-9a-f]{64}$/u)
  assert.ok(result.report.finalState.unknownGroup.every(row => row.command.length <= 256))
  assert.ok(readFileSync(join(result.root, 'success-result.json')).length <= 512 * 1024)
})
