import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isUserRaycastEvent } from '../src/user-raycast-contract.ts'

const event = { sessionId: 'owned-session', revision: 3, eventId: 'action-1', kind: 'menuAction', clickType: 'right-click' }
test('typed menu events carry only an exact current-session click choice', () => {
  assert.equal(isUserRaycastEvent(event), true); assert.equal(isUserRaycastEvent({ ...event, clickType: 'left-click' }), true)
  for (const value of [undefined, null, true, 1, 'left', 'right', 'middle-click', { type: 'left-click' }]) assert.equal(isUserRaycastEvent({ ...event, clickType: value }), false)
  for (const extra of [{ value: '' }, { requestId: 'request-1' }, { target: '/private/not-authority' }, { modifiers: ['cmd'] }]) assert.equal(isUserRaycastEvent({ ...event, ...extra }), false)
  for (const sessionId of [undefined, '', 's'.repeat(129)]) assert.equal(isUserRaycastEvent({ ...event, sessionId }), false)
  assert.equal(isUserRaycastEvent({ ...event, revision: -1 }), false)
  assert.equal(isUserRaycastEvent({ ...event, kind: 'action' }), false)
})

test('typed menu click input rejects inherited data and accessors without reading the click accessor', () => {
  assert.equal(isUserRaycastEvent(Object.create(event)), false)
  let reads = 0
  const accessor = { ...event }; Object.defineProperty(accessor, 'clickType', { enumerable: true, get: () => { reads++; return 'left-click' } })
  assert.equal(isUserRaycastEvent(accessor), false); assert.equal(reads, 0)
})
