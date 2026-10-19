import assert from 'node:assert/strict'
import { test } from 'node:test'
import { snapshotUserRaycastOAuthTokens, userRaycastOAuthTokenSet } from '../src/user-raycast-oauth-tokens.ts'

test('snapshots complete camelCase and snake_case token metadata without provider extras', () => {
  assert.deepEqual(snapshotUserRaycastOAuthTokens({ accessToken: 'access', refreshToken: 'refresh', idToken: 'identity', expiresIn: 90, scope: 'read offline' }), {
    accessToken: 'access', refreshToken: 'refresh', idToken: 'identity', expiresIn: 90, scope: 'read offline',
  })
  assert.deepEqual(snapshotUserRaycastOAuthTokens({ access_token: 'access', refresh_token: 'refresh', id_token: 'identity', expires_in: 90, scope: 'read offline', token_type: 'Bearer', vendor: { account: 'private' } }), {
    accessToken: 'access', refreshToken: 'refresh', idToken: 'identity', expiresIn: 90, scope: 'read offline',
  })
  assert.deepEqual(snapshotUserRaycastOAuthTokens({ access_token: 'access', refresh_token: undefined, id_token: undefined, expires_in: undefined, scope: undefined }), { accessToken: 'access' })
  assert.deepEqual(snapshotUserRaycastOAuthTokens({ accessToken: 'access', token_type: 'Bearer' }), { accessToken: 'access' })
})

test('expiry uses only the supplied clock and applies the thirty-second early buffer', () => {
  let now = 10_000
  let calls = 0
  const set = userRaycastOAuthTokenSet(snapshotUserRaycastOAuthTokens({ access_token: 'secret', expires_in: 40 }), 1_000, () => { calls++; return now })
  assert.equal(set.isExpired(), false)
  assert.equal(calls, 1)
  now = 10_999
  assert.equal(set.isExpired(), false)
  now = 11_000
  assert.equal(set.isExpired(), true)
  assert.equal(calls, 3)
  const noExpiry = userRaycastOAuthTokenSet(snapshotUserRaycastOAuthTokens({ access_token: 'secret' }), 1_000, () => { throw Error('clock must not be consulted without expiry') })
  assert.equal(noExpiry.isExpired(), false)
})

test('zero, fractional and negative expiries are finite and evaluated as supplied', () => {
  const atZero = userRaycastOAuthTokenSet(snapshotUserRaycastOAuthTokens({ access_token: 'a', expires_in: 0 }), 10_000, () => 10_000)
  assert.equal(atZero.isExpired(), true)
  const fractional = userRaycastOAuthTokenSet(snapshotUserRaycastOAuthTokens({ access_token: 'a', expires_in: 30.5 }), 10_000, () => 10_500)
  assert.equal(fractional.isExpired(), true)
  const negative = userRaycastOAuthTokenSet(snapshotUserRaycastOAuthTokens({ access_token: 'a', expires_in: -1 }), 10_000, () => 10_000)
  assert.equal(negative.isExpired(), true)
})

test('returned mutable dates and values cannot change the captured token expiry', () => {
  let now = 11_000
  const source = { accessToken: 'access', expiresIn: 40, scope: 'read' }
  const values = snapshotUserRaycastOAuthTokens(source)
  source.accessToken = 'mutated source'
  source.expiresIn = 1
  const set = userRaycastOAuthTokenSet(values, 1_000, () => now)
  set.updatedAt.setTime(1_000_000)
  ;(set as { expiresIn?: number }).expiresIn = 100
  assert.equal(set.accessToken, 'access')
  assert.equal(set.isExpired(), true, 'expiry remains based on captured primitive expiresIn and updatedAt')
  now = 10_999
  const nextView = userRaycastOAuthTokenSet(values, 1_000, () => now)
  assert.equal(nextView.updatedAt.getTime(), 1_000)
  assert.equal(nextView.isExpired(), false)
})

test('rejects mixed aliases, getters, malformed known fields, oversized data and non-data objects generically', () => {
  let calls = 0
  const getter = Object.defineProperty({ access_token: 'access' }, 'scope', { enumerable: true, get() { calls++; return 'never' } })
  const cases: Array<unknown> = [
    null, [], {}, { accessToken: 'a', access_token: 'a' }, { access_token: 'a', accessToken: 'a' },
    getter, { access_token: 'a', refresh_token: 7 }, { access_token: '' }, { access_token: 'a', scope: 'x\n' },
    { access_token: 'a', scope: 'x'.repeat(8193) }, { access_token: 'a', scope: '\ud800' },
    { access_token: 'a', expires_in: NaN }, { access_token: 'a', expires_in: Infinity },
    { access_token: 'a', expires_in: Number.MAX_VALUE }, { access_token: 'a', expires_in: 1e20 },
  ]
  const tooMany = { access_token: 'a' } as Record<string, unknown>
  for (let i = 0; i < 64; i++) tooMany[`extra${i}`] = i
  cases.push(tooMany)
  for (const value of cases) assert.throws(() => snapshotUserRaycastOAuthTokens(value), { message: 'Invalid OAuth token set' })
  assert.deepEqual(snapshotUserRaycastOAuthTokens(Object.assign(Object.create({ refresh_token: 'inherited' }), { access_token: 'a' })), { accessToken: 'a' })
  assert.equal(calls, 0, 'known-field accessors are never invoked')
})

test('credential text limits count UTF-8 bytes and preserve exact opaque characters', () => {
  const token = '🔑'.repeat(2048)
  for (const field of ['accessToken', 'refreshToken', 'idToken', 'scope']) {
    assert.equal((snapshotUserRaycastOAuthTokens({ accessToken: 'fake-access+/= 文', [field]: token }) as Record<string, unknown>)[field], token)
    for (const invalid of [token+'x', '\ud800', 'bad\0token', 'bad\r\ntoken', '\u007f']) {
      assert.throws(() => snapshotUserRaycastOAuthTokens({ accessToken: 'fake-access', [field]: invalid }), { message: 'Invalid OAuth token set' })
    }
  }
  assert.equal(snapshotUserRaycastOAuthTokens({ access_token: 'fake-access+/= 文' }).accessToken, 'fake-access+/= 文')
})

test('descriptor failures are sanitized and ignored provider getters never run', () => {
  let calls = 0
  const extra = { access_token: 'fake-token', get provider_account() { calls++; throw Error('fake-secret') } }
  assert.deepEqual(snapshotUserRaycastOAuthTokens(extra), { accessToken: 'fake-token' }); assert.equal(calls, 0)
  assert.throws(() => snapshotUserRaycastOAuthTokens(new Proxy({}, { ownKeys() { throw Error('fake-secret') } })), { message: 'Invalid OAuth token set' })
  assert.throws(() => snapshotUserRaycastOAuthTokens(Object.defineProperty({}, 'access_token', { value: 'fake-token' })), { message: 'Invalid OAuth token set' })
})

test('scope arrays are bounded data snapshots without invoking element or Proxy getters', () => {
  let calls = 0
  const scope = new Proxy(['read', 'offline'], { get() { calls++; throw Error('fake-secret') } })
  assert.equal(snapshotUserRaycastOAuthTokens({ access_token: 'fake-access', scope }).scope, 'read offline'); assert.equal(calls, 0)
  const getter = Object.defineProperty(['read'], '0', { get() { calls++; return 'wrong' } })
  for (const invalid of [getter, Array(1), [null], ['read', 1], Array(257).fill('a'), ['a'.repeat(8192), 'b']]) {
    assert.throws(() => snapshotUserRaycastOAuthTokens({ access_token: 'fake-access', scope: invalid }), { message: 'Invalid OAuth token set' })
  }
  assert.equal(calls, 0)
  const source = ['read', 'offline'], values = snapshotUserRaycastOAuthTokens({ accessToken: 'fake-access', scope: source }); source[0] = 'changed'
  assert.equal(values.scope, 'read offline')
})

test('overlong scope lists are rejected before inspecting their entries', () => {
  let inspected = 0
  const scope = new Proxy(Array(257).fill('read'), { getOwnPropertyDescriptor(target, key) { if (key !== 'length') inspected++; return Reflect.getOwnPropertyDescriptor(target, key) } })
  assert.throws(() => snapshotUserRaycastOAuthTokens({ access_token: 'fake-access', scope }), { message: 'Invalid OAuth token set' })
  assert.equal(inspected, 0)
})
