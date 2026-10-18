import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isUserRaycastEvent } from '../src/user-raycast-contract.ts'

const receipt = { sessionId: 'session', revision: 0, eventId: 'toast-presentation', kind: 'toastApplied', toastId: 'toast-1', toastRevision: 1, toastOperation: 'show', disposition: 'applied' } as const

test('a Toast application receipt carries the exact captured notification operation and result', () => {
  for (const toastOperation of ['show', 'update', 'hide']) for (const disposition of ['applied', 'discarded']) {
    assert.equal(isUserRaycastEvent({ ...receipt, toastOperation, disposition }), true)
  }
})

test('a Toast application receipt cannot carry action permission or claim Host policy suppression', () => {
  for (const patch of [
    { sessionId: '' }, { sessionId: undefined }, { revision: -1 }, { revision: 0.5 }, { eventId: 'toast-action-1' },
    { toastId: 'toast-0' }, { toastId: 'foreign' }, { toastRevision: 0 }, { toastRevision: Number.MAX_SAFE_INTEGER + 1 },
    { toastOperation: 'remove' }, { disposition: 'suppressed' }, { disposition: 'painted' }, { disposition: true },
    { value: 'effect' }, { requestId: 'native-1' }, { succeeded: true }, { message: 'Extra' },
  ]) assert.equal(isUserRaycastEvent({ ...receipt, ...patch }), false, JSON.stringify(patch))
  for (const key of Object.keys(receipt)) {
    const missing = { ...receipt } as Record<string, unknown>
    delete missing[key]
    assert.equal(isUserRaycastEvent(missing), false, key)
  }
})
