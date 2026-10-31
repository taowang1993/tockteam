import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { controlledParent } from './saved-menu-custody-parent-fixture.mjs'

test('unconfirmed fake child close ends the parent drain with failure and preserves its temporary root', { timeout: 5000 }, async t => {
  const result = await controlledParent(t, 'close-unconfirmed')
  assert.equal(result.boundedReturn, true)
  assert.equal(result.mainFailure, undefined)
  assert.equal(result.spawns, 1)
  assert.equal(result.report.lifecycleDrained, false)
  assert.equal(result.report.lifecycleAbandoned, true)
  assert.equal(result.report.actorStopConfirmed, false)
  assert.equal(result.report.temporaryAbsent, false)
  assert.equal(result.report.complete, false)
  assert.equal(existsSync(join(result.root, 'success-tmp.noindex')), true)
  assert.ok(result.events.includes('handle:disconnect'))
  assert.ok(result.events.includes('handle:unref'))
})
