import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isUserRaycastEvent } from '../src/user-raycast-contract.ts'

const opened = () => ({ sessionId: 'owned-session', revision: 0, eventId: 'submenu-0', requestId: 'submenu-request-1', kind: 'submenuOpened' })
const searched = (value = '懒加载 🔎') => ({ sessionId: 'owned-session', revision: 0, eventId: 'submenu-0', requestId: 'submenu-request-1', kind: 'submenuSearchChanged', value })
const omit = (value: Record<string, unknown>, key: string): Record<string, unknown> => {
  const copy = { ...value }
  delete copy[key]
  return copy
}

test('accepts exact submenu event shapes across structured-clone and JSON transport', () => {
  for (const event of [opened(), searched()]) {
    assert.equal(isUserRaycastEvent(event), true)
    assert.equal(isUserRaycastEvent(structuredClone(event)), true)
    assert.equal(isUserRaycastEvent(JSON.parse(JSON.stringify(event))), true)
  }
})

test('requires exact kind-specific keys and rejects cross-kind values', () => {
  assert.equal(isUserRaycastEvent({ ...opened(), value: undefined }), false, 'An own undefined value is still forbidden on open')
  assert.equal(isUserRaycastEvent({ ...opened(), value: 'unexpected' }), false)
  assert.equal(isUserRaycastEvent(omit(opened(), 'requestId')), false)
  assert.equal(isUserRaycastEvent(omit(opened(), 'eventId')), false)
  assert.equal(isUserRaycastEvent(omit(opened(), 'sessionId')), false)
  assert.equal(isUserRaycastEvent(omit(opened(), 'revision')), false)
  assert.equal(isUserRaycastEvent(omit(opened(), 'kind')), false)

  for (const key of ['sessionId', 'revision', 'eventId', 'requestId', 'kind']) assert.equal(isUserRaycastEvent(omit(searched(), key)), false, `Search requires ${key}`)
  assert.equal(isUserRaycastEvent(omit(searched(), 'value')), false, 'Search requires its own string value')
  assert.equal(isUserRaycastEvent({ ...searched(), value: undefined }), false)
  assert.equal(isUserRaycastEvent({ ...searched(), extra: true }), false)
  assert.equal(isUserRaycastEvent({ ...opened(), extra: true }), false)
})

test('enforces submenu identifiers, revision bounds, and canonical request sequences', () => {
  const maxId = 'x'.repeat(128)
  for (const event of [opened(), searched()]) assert.equal(isUserRaycastEvent({ ...event, sessionId: maxId, eventId: maxId }), true)
  assert.equal(isUserRaycastEvent({ ...opened(), revision: Number.MAX_SAFE_INTEGER }), true)
  assert.equal(isUserRaycastEvent({ ...searched(), revision: Number.MAX_SAFE_INTEGER }), true)
  assert.equal(isUserRaycastEvent({ ...opened(), requestId: `submenu-request-${Number.MAX_SAFE_INTEGER}` }), true)
  assert.equal(isUserRaycastEvent({ ...searched(), requestId: `submenu-request-${Number.MAX_SAFE_INTEGER}` }), true)

  for (const change of [
    { sessionId: '' }, { sessionId: 1 }, { sessionId: 'x'.repeat(129) },
    { eventId: '' }, { eventId: null }, { eventId: 'x'.repeat(129) }, { kind: 'action' }, { kind: 1 },
    { revision: -1 }, { revision: 0.5 }, { revision: Number.NaN }, { revision: Number.POSITIVE_INFINITY }, { revision: Number.MAX_SAFE_INTEGER + 1 }, { revision: '0' },
  ]) for (const event of [opened(), searched()]) assert.equal(isUserRaycastEvent({ ...event, ...change }), false, `Rejected common field override: ${JSON.stringify(change)}`)

  for (const requestId of [
    '', 'submenu-request-0', 'submenu-request-01', 'submenu-request-+1', 'submenu-request--1',
    'submenu-request--0', 'submenu-request-1e3', 'submenu-request- 1', 'submenu-request-1 ',
    'submenu-request-9007199254740992', 'other-request-1', 1, null,
    'submenu-request-1\n', 'submenu-request-1\r', 'submenu-request-1\u2028', 'submenu-request-1\u2029',
  ]) {
    assert.equal(isUserRaycastEvent({ ...opened(), requestId }), false, `Rejected request ID: ${String(requestId)}`)
    assert.equal(isUserRaycastEvent({ ...searched(), requestId }), false, `Rejected search request ID: ${String(requestId)}`)
  }
})

test('search values must be own bounded strings measured in UTF-16 code units', () => {
  for (const value of [null, undefined, 1, false, [], {}]) assert.equal(isUserRaycastEvent({ ...searched(), value }), false)
  const exactLimit = '😀'.repeat(8192)
  assert.equal(exactLimit.length, 16384)
  assert.equal(isUserRaycastEvent(searched(exactLimit)), true)
  assert.equal(isUserRaycastEvent(searched(`${exactLimit}x`)), false)
})

test('keeps ordinary action, search, and field event wire shapes valid', () => {
  assert.equal(isUserRaycastEvent({ revision: 0, eventId: 'action-0', kind: 'action' }), true)
  assert.equal(isUserRaycastEvent({ sessionId: 'owned-session', revision: 0, eventId: 'search', requestId: 'search-request-1', kind: 'searchChanged', value: 'query' }), true)
  assert.equal(isUserRaycastEvent({ sessionId: 'owned-session', revision: 0, eventId: 'field-0', requestId: 'field-request-1', kind: 'fieldChanged', value: 'draft' }), true)
})
