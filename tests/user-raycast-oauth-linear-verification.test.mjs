import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkLinearRemoval } from './fixtures/linear-revocation-verification.mjs'

const access = 'fake-access', refresh = 'fake-refresh'
const denial = { errors: [{ extensions: { type: 'authentication error' } }] }
const viewer = { data: { viewer: { id: 'synthetic-viewer-id' } } }

async function exercise(t, options = {}) {
  const result = {
    authorizationCompleted: true, tokenExchangeStatus: 200, queryStatus: 200, querySucceeded: true,
    cleanupStatus: 'unconfirmed', cleanupCounts: { attempted: 2, confirmed: 1, failed: 1 },
    cleanupReasons: ['http-401'], failure: 'cleanup-failed', localTokensCleared: true,
    ...options.result,
  }
  const before = structuredClone(result)
  const events = []
  const mock = t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url === 'https://api.linear.app/oauth/revoke') {
      const type = init.body.get('token_type_hint')
      events.push(type)
      if (options.overlap && type === 'refresh_token') await new Promise(resolve => setImmediate(resolve))
      const status = type === 'refresh_token' ? options.refreshStatus ?? 200 : options.accessStatus ?? 401
      return new Response('private provider detail', { status })
    }
    events.push('check')
    if (options.timeout) throw new DOMException('private timeout detail', 'TimeoutError')
    return Response.json(options.body ?? denial, { status: options.status ?? 401 })
  })
  const send = (token, hint) => fetch('https://api.linear.app/oauth/revoke', {
    method: 'POST', redirect: 'manual', body: new URLSearchParams({ token, token_type_hint: hint }),
  })
  const check = await checkLinearRemoval({
    accessToken: access, refreshToken: refresh, result,
    validUntil: performance.now() + (options.remaining ?? 60000),
    remove: async () => {
      if (options.reverse) await send(access, 'access_token')
      if (options.overlap) {
        await Promise.all([send(refresh, 'refresh_token'), send(access, 'access_token')])
        return
      }
      await send(refresh, 'refresh_token')
      if (!options.reverse) await send(options.mismatch ? refresh : access, 'access_token')
      if (options.extra) await send(access, 'access_token')
    },
    readSmallJSON: response => response.json(),
  })
  assert.equal(globalThis.fetch, mock)
  assert.deepEqual(result, before, 'direct revocation diagnostics must remain unchanged')
  assert.equal(mock.mock.calls.length, events.length)
  assert.equal(events.filter(event => event === 'check').length, options.skip ? 0 : 1)
  if (!options.skip) {
    assert.deepEqual(events, ['refresh_token', 'access_token', 'check'])
    const [url, init] = mock.mock.calls.at(-1).arguments
    assert.equal(url, 'https://api.linear.app/graphql')
    assert.equal(init.method, 'POST')
    assert.equal(init.headers.authorization, 'Bearer ' + access)
    assert.deepEqual(JSON.parse(init.body), { query: 'query { viewer { id } }' })
    assert.equal(init.redirect, 'error')
    assert.equal(init.cache, 'no-store')
    assert.ok(init.signal instanceof AbortSignal)
  }
  return check
}

test('separately verifies loss of previously working access after confirmed refresh revocation', async t => {
  assert.equal(await exercise(t), 'denied')
})

test('a surviving grant remains visible to the owner without revealing account data', async t => {
  assert.equal(await exercise(t, { status: 200, body: viewer }), 'still-active')
})

for (const [name, options] of Object.entries({
  'bare HTTP refusal': { body: {} },
  'mixed data and error': { body: { ...denial, ...viewer } },
  'ambiguous error': { body: { errors: [...denial.errors, { message: 'provider detail' }] } },
  'untrusted message': { body: { errors: [{ message: 'authentication error' }] } },
  'rate limit': { status: 429 },
  'timeout': { timeout: true },
})) test('no proof from ' + name, async t => {
  assert.equal(await exercise(t, options), 'inconclusive')
})

for (const [name, options] of Object.entries({
  'both confirmed': { accessStatus: 200 },
  'refresh refused': { refreshStatus: 401, accessStatus: 200 },
  'both refused': { refreshStatus: 401 },
  'out of order': { reverse: true },
  'overlapping responses': { overlap: true },
  'wrong credential': { mismatch: true },
  'extra revoke': { extra: true },
  'access expiring': { remaining: 100 },
  'missing local cleanup': { result: { localTokensCleared: false } },
  'initial read failed': { result: { querySucceeded: false } },
  'incomplete counts': { result: { cleanupCounts: undefined } },
  'inconsistent reasons': { result: { cleanupReasons: ['http-401', 'timeout'] } },
})) test('no additional read for ' + name, async t => {
  assert.equal(await exercise(t, { ...options, skip: true }), 'not-run')
})

test('an aborted SDK cleanup restores the transport without probing', async t => {
  const mock = t.mock.method(globalThis, 'fetch', () => assert.fail('unexpected request'))
  const error = new DOMException('cancelled', 'AbortError')
  await assert.rejects(checkLinearRemoval({ remove: async () => { throw error } }), error)
  assert.equal(globalThis.fetch, mock)
  assert.equal(mock.mock.callCount(), 0)
})
