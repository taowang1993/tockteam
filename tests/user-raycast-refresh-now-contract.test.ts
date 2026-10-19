import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isUserRaycastStatus } from '../src/user-raycast-contract.ts'

const digest = 'a'.repeat(64), id = 'b'.repeat(64)
const base = { digest, enabled: true, hasPrevious: false, installed: true, selectedId: id, installations: [
  { id, digest, installed: true, enabled: true, hasPrevious: false,
    extension: { extensionId: 'refresh-now-fixture', command: 'daily', title: 'Refresh Now Fixture', digest, mode: 'no-view' } },
] }
const cold = { command: 'daily', title: 'Daily Summary', interval: 60_000, configured: false, enabled: false, requiresManualRun: true }

test('Refresh Now history is visible on an untouched Off row without opting into recurring refresh', () => {
  assert.equal(isUserRaycastStatus({ ...base, backgroundRefresh: [
    { ...cold, lastRun: 1_792_328_400_000 },
    { ...cold, command: 'weekly', lastRun: 1_792_328_400_000, lastError: 'The last refresh could not complete.' },
  ] }), true)
  assert.equal(isUserRaycastStatus({ ...base, backgroundRefresh: [cold] }), true)
  assert.equal(isUserRaycastStatus({ ...base, backgroundRefresh: [{ ...cold, lastError: 'No completed refresh is recorded.' }] }), false)
})

test('cold Off history still obeys enabled and manual-input constraints', () => {
  assert.equal(isUserRaycastStatus({ ...base, backgroundRefresh: [{ ...cold, enabled: true }] }), false)
  assert.equal(isUserRaycastStatus({ ...base, backgroundRefresh: [{ ...cold, enabled: true, requiresManualRun: true }] }), false)
  assert.equal(isUserRaycastStatus({ ...base, backgroundRefresh: [{ ...cold, configured: true, enabled: true, requiresManualRun: true }] }), false)
})
