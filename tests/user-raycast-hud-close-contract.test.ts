import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isUserRaycastEvent, isUserRaycastViewMessage } from '../src/user-raycast-contract.ts'

const hudClose = (overrides: Record<string, unknown> = {}) => ({
  type: 'hud-close', extensionId: 'fixture-extension', sessionId: 'session-a', revision: 7, hudRequestId: 'hud-1',
  hudOptions: { clearRootSearch: true, popToRootType: 'suspended' }, ...overrides,
})
const hudApplied = (overrides: Record<string, unknown> = {}) => ({
  sessionId: 'session-a', revision: 7, eventId: 'hud-close', kind: 'hudApplied', hudRequestId: 'hud-1', disposition: 'applied', ...overrides,
})

test('Host HUD close validates exact options for every supported value', () => {
  for (const clearRootSearch of [false, true]) {
    for (const popToRootType of ['default', 'immediate', 'suspended']) {
      assert.equal(isUserRaycastViewMessage(hudClose({ hudOptions: { clearRootSearch, popToRootType } })), true)
    }
  }
})

test('Host HUD close rejects missing, extra, malformed, and authority-shaped fields', () => {
  const valid = hudClose()
  const invalid = [
    { ...valid, type: undefined }, { ...valid, extensionId: 'Foreign.Extension' }, { ...valid, sessionId: '' },
    { ...valid, revision: -1 }, { ...valid, revision: 1.5 }, { ...valid, revision: Number.MAX_SAFE_INTEGER + 1 },
    { ...valid, hudRequestId: 'hud-0' }, { ...valid, hudRequestId: 'request-1' },
    { ...valid, nativeRequest: { kind: 'open' } }, { ...valid, eventId: 'action-1' }, { ...valid, title: 'Synthetic' },
    { ...valid, hudOptions: { popToRootType: 'default' } },
    { ...valid, hudOptions: { clearRootSearch: false } },
    { ...valid, hudOptions: { clearRootSearch: 1, popToRootType: 'default' } },
    { ...valid, hudOptions: { clearRootSearch: false, popToRootType: 'unknown' } },
    { ...valid, hudOptions: { clearRootSearch: false, popToRootType: 'default', extra: true } },
    { ...valid, hudOptions: [] }, { ...valid, hudOptions: null },
  ]
  for (const message of invalid) assert.equal(isUserRaycastViewMessage(message), false, JSON.stringify(message))
})

test('HUD applied receipts accept only the exact close event and both explicit dispositions', () => {
  assert.equal(isUserRaycastEvent(hudApplied()), true)
  assert.equal(isUserRaycastEvent(hudApplied({ disposition: 'discarded' })), true)
  for (const invalid of [
    { sessionId: '', revision: 7, eventId: 'hud-close', kind: 'hudApplied', hudRequestId: 'hud-1', disposition: 'applied' },
    { sessionId: 'session-a', revision: -1, eventId: 'hud-close', kind: 'hudApplied', hudRequestId: 'hud-1', disposition: 'applied' },
    { sessionId: 'session-a', revision: 7, eventId: 'other', kind: 'hudApplied', hudRequestId: 'hud-1', disposition: 'applied' },
    { sessionId: 'session-a', revision: 7, eventId: 'hud-close', kind: 'toastApplied', hudRequestId: 'hud-1', disposition: 'applied' },
    { sessionId: 'session-a', revision: 7, eventId: 'hud-close', kind: 'hudApplied', hudRequestId: 'hud-0', disposition: 'applied' },
    { sessionId: 'session-a', revision: 7, eventId: 'hud-close', kind: 'hudApplied', disposition: 'applied' },
    { sessionId: 'session-a', revision: 7, eventId: 'hud-close', kind: 'hudApplied', hudRequestId: 'hud-1', disposition: 'shown' },
    { ...hudApplied(), value: 'native' }, { ...hudApplied(), requestId: 'native-1' },
    { ...hudApplied(), extensionId: 'fixture-extension' }, { ...hudApplied(), native: { kind: 'copy' } },
  ]) assert.equal(isUserRaycastEvent(invalid), false, JSON.stringify(invalid))
})

test('validation confirms transport shape only; applied and discarded receipts remain distinct', () => {
  const close = hudClose(), applied = hudApplied(), discarded = hudApplied({ disposition: 'discarded' })
  assert.equal(isUserRaycastViewMessage(close), true)
  assert.equal(isUserRaycastEvent(applied), true)
  assert.equal(isUserRaycastEvent(discarded), true)
  assert.notEqual(applied.disposition, discarded.disposition)
})
