import assert from 'node:assert/strict'
import { test } from 'node:test'
import { userRaycastRefreshDelay, userRaycastRefreshInterval } from '../src/user-raycast-refresh-policy.ts'

test('refresh intervals parse supported units and apply surface minimums', () => {
  assert.equal(userRaycastRefreshInterval('10s', 'menu-bar'), 10_000)
  assert.equal(userRaycastRefreshInterval('2m', 'menu-bar'), 120_000)
  assert.equal(userRaycastRefreshInterval('3h', 'no-view'), 10_800_000)
  assert.equal(userRaycastRefreshInterval('1d', 'no-view'), 86_400_000)
  assert.equal(userRaycastRefreshInterval('1s', 'menu-bar'), 10_000)
  assert.equal(userRaycastRefreshInterval('59s', 'no-view'), 60_000)
  assert.equal(userRaycastRefreshInterval('10s', 'no-view'), 60_000)
  assert.equal(userRaycastRefreshInterval('60s', 'no-view'), 60_000)
})

test('invalid, missing, malformed, and overflowing refresh intervals are absent', () => {
  for (const value of [undefined, null, '', ' 10s', '10s ', '+10s', '-10s', '0s', '00s', '01m', '1.5h', '1 S', '10sec', '10w', '9007199254740991d']) {
    assert.equal(userRaycastRefreshInterval(value, 'menu-bar'), undefined, String(value))
  }
  assert.equal(userRaycastRefreshInterval('9007199254740991s', 'menu-bar'), undefined, 'unit conversion must remain safe')
  assert.equal(userRaycastRefreshInterval('366d', 'menu-bar'), undefined)
  assert.equal(userRaycastRefreshInterval('365d', 'no-view'), 365 * 24 * 60 * 60 * 1000)
})

test('retry delays grow exponentially, cap at one day, and preserve longer base intervals', () => {
  assert.equal(userRaycastRefreshDelay(10_000, 0), 10_000)
  assert.equal(userRaycastRefreshDelay(10_000, 1), 20_000)
  assert.equal(userRaycastRefreshDelay(10_000, 2), 40_000)
  assert.equal(userRaycastRefreshDelay(10_000, 16), 86_400_000)
  assert.equal(userRaycastRefreshDelay(3 * 86_400_000, 16), 3 * 86_400_000)
})

test('direct retry-delay inputs must satisfy the helper bounds', () => {
  for (const interval of [0, -1, NaN, Infinity, 1.5, 365 * 86_400_000 + 1]) {
    assert.throws(() => userRaycastRefreshDelay(interval, 0))
  }
  for (const failures of [-1, 17, 1.5, NaN, Infinity]) {
    assert.throws(() => userRaycastRefreshDelay(10_000, failures))
  }
})
