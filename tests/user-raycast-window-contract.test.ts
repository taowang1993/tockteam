import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isUserRaycastEvent, isUserRaycastViewMessage } from '../src/user-raycast-contract.ts'
import { isUserRaycastWindowCloseRequest } from '../src/user-raycast-window-contract.ts'

const options = Object.freeze({ clearRootSearch: true, popToRootType: 'suspended' as const })
const request = { clearRootSearch: true, popToRootType: 'suspended' }
const message = { type: 'window-close', extensionId: 'fixture-extension', sessionId: 'window-session', revision: 5, windowRequestId: 'window-1', windowOptions: options }
const receipt = (fields: object = {}) => ({ sessionId: 'window-session', revision: 5, eventId: 'window-close', kind: 'windowApplied', windowRequestId: 'window-1', disposition: 'applied', ...fields })

test('window close requests accept only a finite exact options record without target identity', () => {
  for (const value of [request, Object.assign(Object.create(null), request)]) assert.equal(isUserRaycastWindowCloseRequest(value), true)
  const getter = Object.defineProperty({ popToRootType: 'default' }, 'clearRootSearch', { enumerable: true, get() { throw Error('must not run') } })
  for (const value of [null, [], {}, { clearRootSearch: true }, { popToRootType: 'default' }, { clearRootSearch: 1, popToRootType: 'default' },
    { clearRootSearch: true, popToRootType: 'root' }, { ...request, extra: true }, Object.assign(Object.create({ inherited: true }), request), getter,
    { ...request, [Symbol('extra')]: true }, { ...request, extensionId: 'forged' }, { ...request, sessionId: 'forged' }, { ...request, revision: 0 }, { ...request, windowRequestId: 'window-1' }]) {
    assert.equal(isUserRaycastWindowCloseRequest(value), false)
  }
})

test('Host accepts only the owner-bound close projection with safe sequence identity and options', () => {
  assert.equal(isUserRaycastViewMessage(message), true)
  for (const change of [
    { type: 'hud-close' }, { windowRequestId: 'window-0' }, { windowRequestId: 'window-01' }, { windowRequestId: 'window-10000000000000000' },
    { windowOptions: { clearRootSearch: true } }, { windowOptions: { clearRootSearch: true, popToRootType: 'invalid' } },
    { requestId: 'window-1' }, { owner: { webContentsId: 1 } }, { target: 'other-window' }, { revision: -1 }, { revision: Number.MAX_SAFE_INTEGER + 1 },
  ]) assert.equal(isUserRaycastViewMessage({ ...message, ...change }), false)
  assert.equal(isUserRaycastViewMessage({ ...message, extensionId: '!' }), false)
  assert.equal(isUserRaycastViewMessage({ ...message, sessionId: '' }), false)
})

test('window close receipt accepts only the matching protocol event and either applied or discarded disposition', () => {
  assert.equal(isUserRaycastEvent(receipt()), true)
  assert.equal(isUserRaycastEvent(receipt({ disposition: 'discarded' })), true)
  for (const change of [
    { eventId: 'window-close-1' }, { eventId: 'hud-close' }, { kind: 'windowClosed' }, { disposition: 'dismissed' },
    { windowRequestId: 'window-0' }, { windowRequestId: 'window-01' }, { windowRequestId: 'window-10000000000000000' },
    { revision: -1 }, { revision: Number.MAX_SAFE_INTEGER + 1 }, { requestId: 'window-1' }, { extensionId: 'forged' },
    { owner: { webContentsId: 1 } }, { target: 'other-window' }, { value: null },
  ]) assert.equal(isUserRaycastEvent(receipt(change)), false)
})
