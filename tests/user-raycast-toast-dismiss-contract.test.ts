import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isUserRaycastEvent, isUserRaycastViewMessage } from '../src/user-raycast-contract.ts'

const request = { sessionId: 'session', revision: 2, eventId: 'toast-dismiss', kind: 'toastDismiss', toastId: 'toast-1', toastRevision: 1 }
const confirmed = { type: 'toast-dismissed', extensionId: 'fixture', sessionId: 'session', revision: 2, toastId: 'toast-1', toastRevision: 1, disposition: 'dismissed' }

test('dismissal carries exact notification identity without granting an action or native permission', () => {
  assert.equal(isUserRaycastEvent(request), true)
  for (const patch of [{ sessionId: '' }, { revision: -1 }, { revision: 0.5 }, { eventId: 'toast-action-1' }, { toastId: 'toast-0' }, { toastId: 'foreign' }, { toastRevision: 0 }, { toastRevision: Number.MAX_SAFE_INTEGER + 1 }, { value: 'effect' }, { requestId: 'native-1' }, { disposition: 'dismissed' }, { succeeded: true }]) {
    assert.equal(isUserRaycastEvent({ ...request, ...patch }), false, JSON.stringify(patch))
  }
  for (const key of Object.keys(request)) { const value = { ...request } as Record<string, unknown>; delete value[key]; assert.equal(isUserRaycastEvent(value), false, key) }
})

test('the launcher accepts only exact dismissed or superseded notification results', () => {
  assert.equal(isUserRaycastViewMessage(confirmed), true)
  assert.equal(isUserRaycastViewMessage({ ...confirmed, disposition: 'superseded' }), true)
  for (const patch of [{ sessionId: '' }, { toastRevision: 0 }, { toastId: 'toast-0' }, { disposition: 'applied' }, { disposition: 'suppressed' }, { eventId: 'toast-action-1' }, { succeeded: true }, { primaryAction: {} }]) {
    assert.equal(isUserRaycastViewMessage({ ...confirmed, ...patch }), false, JSON.stringify(patch))
  }
})
