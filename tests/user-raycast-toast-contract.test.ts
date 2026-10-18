import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isUserRaycastEvent, isUserRaycastViewMessage } from '../src/user-raycast-contract.ts'
import { isUserRaycastToastProjection } from '../src/user-raycast-toast-contract.ts'

const action = (eventId = 'toast-action-1') => ({ title: 'Open', eventId })
const projection = (overrides: Record<string, unknown> = {}) => ({
  type: 'toast', extensionId: 'fixture-extension', sessionId: 'session-1', revision: 4,
  title: 'Title', message: 'Body', style: 'success', feedbackKind: 'toast',
  toastId: 'toast-1', toastRevision: 1, toastOperation: 'show', ...overrides,
})

test('lifecycle Toast frames admit complete inert identity and action snapshots', () => {
  const shown = projection({ primaryAction: action(), secondaryAction: { ...action('toast-action-2'), shortcut: '{"modifiers":["cmd"],"key":"o"}' } })
  assert.equal(isUserRaycastToastProjection(shown), true)
  assert.equal(isUserRaycastViewMessage(shown), true)
  for (const operation of ['show', 'update', 'hide']) {
    const frame = projection({ toastOperation: operation, ...(operation === 'hide' ? {} : { primaryAction: action() }) })
    assert.equal(isUserRaycastToastProjection(frame), true, operation)
    assert.equal(isUserRaycastViewMessage(frame), true, operation)
  }
})

test('partial lifecycle metadata and unknown or executable fields are rejected', () => {
  const valid = projection()
  for (const partial of [
    { toastId: 'toast-1' }, { toastRevision: 1 }, { toastOperation: 'show' },
    { primaryAction: action() }, { secondaryAction: action() },
  ]) {
    const frame = { type: 'toast', extensionId: 'fixture-extension', sessionId: 'session-1', revision: 4, title: 'Title', message: 'Body', style: 'success', ...partial }
    assert.equal(isUserRaycastViewMessage(frame), false, JSON.stringify(partial))
  }
  assert.equal(isUserRaycastToastProjection({ ...valid, extra: true }), false)
  assert.equal(isUserRaycastToastProjection({ ...valid, primaryAction: { ...action(), callback: () => {} } }), false)
  assert.equal(isUserRaycastToastProjection({ ...valid, primaryAction: { ...action(), onAction: () => {} } }), false)
  assert.equal(isUserRaycastToastProjection({ ...valid, primaryAction: action(), secondaryAction: action() }), false)
})

test('action IDs, serialized shortcuts, hide shape and message text stay bounded and inert', () => {
  const base = projection()
  for (const eventId of ['', 'toast-action-0', 'action-1', 'toast-action-10000000000000000']) {
    assert.equal(isUserRaycastToastProjection({ ...base, primaryAction: action(eventId) }), false, eventId)
  }
  for (const shortcut of ['not-json', '{"modifiers":["cmd","cmd"],"key":"o"}', '{"modifiers":["mystery"],"key":"o"}', '{"modifiers":["cmd"],"key":"🚀"}']) {
    assert.equal(isUserRaycastToastProjection({ ...base, primaryAction: { ...action(), shortcut } }), false, shortcut)
  }
  assert.equal(isUserRaycastToastProjection({ ...base, toastOperation: 'hide', primaryAction: action() }), false)
  assert.equal(isUserRaycastToastProjection({ ...base, toastOperation: 'hide', secondaryAction: action('toast-action-2') }), false)
  for (const frame of [
    { ...base, feedbackKind: 'hud' }, { ...base, title: '\ud800' }, { ...base, message: '\ud800' },
    { ...base, title: 'x'.repeat(513) }, { ...base, message: 'x'.repeat(4097) },
  ]) assert.equal(isUserRaycastToastProjection(frame), false)
})

test('Toast projection identity and version fields require safe nonempty values', () => {
  const base = projection()
  for (const frame of [
    { ...base, extensionId: '' }, { ...base, sessionId: '' }, { ...base, sessionId: 'x'.repeat(129) },
    { ...base, toastId: '' }, { ...base, toastId: 'toast-0' }, { ...base, toastRevision: 0 },
    { ...base, toastRevision: -1 }, { ...base, toastRevision: Number.MAX_SAFE_INTEGER + 1 },
    { ...base, revision: -1 }, { ...base, revision: Number.MAX_SAFE_INTEGER + 1 },
    { ...base, toastOperation: 'delete' }, { ...base, type: 'hud' },
  ]) assert.equal(isUserRaycastViewMessage(frame), false, JSON.stringify(frame))
})

test('typed toastAction events require a current full identity and opaque action ID', () => {
  const event = { sessionId: 'session-1', revision: 4, eventId: 'toast-action-1', kind: 'toastAction', toastId: 'toast-1', toastRevision: 1 }
  assert.equal(isUserRaycastEvent(event), true)
  for (const invalid of [
    { ...event, sessionId: '' }, { ...event, sessionId: 'x'.repeat(129) }, { ...event, toastId: '' },
    { ...event, toastId: 'toast-0' }, { ...event, toastRevision: 0 }, { ...event, toastRevision: 1.5 },
    { ...event, revision: -1 }, { ...event, revision: Number.MAX_SAFE_INTEGER + 1 }, { ...event, eventId: 'action-1' },
    { ...event, onAction: () => {} }, { ...event, value: 'injected' },
  ]) assert.equal(isUserRaycastEvent(invalid), false, JSON.stringify(invalid))
})

test('legacy plain Toast and HUD messages retain their established shapes', () => {
  const plain = { type: 'toast', extensionId: 'fixture-extension', sessionId: 'session-1', revision: 0, title: 'Legacy', message: 'Body', style: 'success' }
  assert.equal(isUserRaycastViewMessage(plain), true)
  assert.equal(isUserRaycastViewMessage({ ...plain, feedbackKind: 'toast' }), true)
  assert.equal(isUserRaycastViewMessage({ ...plain, feedbackKind: 'hud' }), true)
})
