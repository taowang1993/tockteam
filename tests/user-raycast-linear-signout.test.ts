import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { USER_RAYCAST_LINEAR_REVOKE_MS } from '../src/user-raycast-contract.ts'
import { createUserRaycastOAuthClients } from '../src/user-raycast-oauth-client.ts'

const active = { data: { viewer: { id: 'private-sample-id' } } }
const denied = { errors: [{ extensions: { type: 'authentication error' } }] }
const access = 'sample-access', refresh = 'sample-refresh'

function fixture(t: TestContext, options: {
  registered?: boolean, before?: () => Response, after?: () => Response,
  refreshStatus?: number, accessStatus?: number,
  revokeDelay?: { refresh: number, access: number },
} = {}) {
  const owner = Symbol()
  const host = { extensionId: () => 'linear', owner: () => owner, credentials: () => undefined, authUrl: () => undefined,
    verifyLinearAccess: options.registered ?? true }
  const { OAuth, revokeUserRaycastOAuthTokens } = createUserRaycastOAuthClients(host)
  const client = new OAuth.PKCEClient({ providerId: 'linear', redirectMethod: OAuth.RedirectMethod.Web })
  const events: string[] = []
  const requests: RequestInit[] = []
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (url === 'https://api.linear.app/oauth/revoke') {
      const hint = (init.body as URLSearchParams).get('token_type_hint')!
      events.push(hint)
      if (options.revokeDelay) {
        const ms = hint === 'refresh_token' ? options.revokeDelay.refresh : options.revokeDelay.access
        await delay(ms, undefined, { signal: init.signal ?? undefined })
      }
      return new Response(null, { status: hint === 'refresh_token' ? options.refreshStatus ?? 200 : options.accessStatus ?? 401 })
    }
    events.push(url)
    requests.push(init)
    return requests.length === 1 ? options.before?.() ?? Response.json(active)
      : options.after?.() ?? Response.json(denied, { status: 401 })
  })
  return { client, stop: revokeUserRaycastOAuthTokens, events, requests }
}

const viewer = 'https://api.linear.app/graphql'
const pair = { accessToken: access, refreshToken: refresh, expiresIn: 3600 }

const request = { scope: 'read', clientId: 'a'.repeat(32), endpoint: 'https://linear.app/oauth/authorize', extraParameters: { actor: 'user' } }

test('Linear cannot start another grant during or after an unconfirmed sign-out', async t => {
  const { client, stop, events } = fixture(t, { registered: false, refreshStatus: 503, accessStatus: 200 })
  const prepared = await client.authorizationRequest(request)
  await client.setTokens(pair)
  const removing = assert.rejects(client.removeTokens(), { cause: ['http-503'] })
  await assert.rejects(client.authorizationRequest(request), /sign-out/)
  await removing
  await assert.rejects(client.authorizationRequest(request), /sign-out/)
  await assert.rejects(client.authorize(prepared), /sign-out/)
  await assert.rejects(stop(), { cause: ['http-503'] })
  assert.equal(await client.getTokens(), null)
  assert.deepEqual(events, ['refresh_token', 'access_token'])
})

test('after confirmed Linear sign-out a new grant has its own cleanup', async t => {
  const { client, stop, events } = fixture(t, { registered: false, accessStatus: 200 })
  await client.setTokens(pair)
  await client.removeTokens()
  await client.authorizationRequest(request)
  await client.setTokens({ ...pair, accessToken: 'next-access', refreshToken: 'next-refresh' })
  await stop()
  assert.deepEqual(events, ['refresh_token', 'access_token', 'refresh_token', 'access_token'])
})

test('a registered Linear command can verify that the same working grant is denied after mixed revocation', async t => {
  const { client, stop, events, requests } = fixture(t)
  await client.setTokens(pair)
  await new Promise(resolve => setImmediate(resolve))
  await Promise.all([client.removeTokens(), stop()])
  assert.equal(await client.getTokens(), null)
  await stop()
  assert.deepEqual(events, [viewer, 'refresh_token', 'access_token', viewer])
  for (const request of requests) {
    assert.equal(request.method, 'POST')
    assert.equal(request.redirect, 'error')
    assert.equal(request.cache, 'no-store')
    assert.equal(new Headers(request.headers).get('authorization'), 'Bearer ' + access)
    assert.deepEqual(JSON.parse(String(request.body)), { query: 'query { viewer { id } }' })
    assert.ok(request.signal instanceof AbortSignal)
  }
})

test('Linear confirms a delayed sign-out only after a previously working grant is denied', async t => {
  // Replay the two response times measured during Quick Add Comment to Issue.
  const { client, stop, events } = fixture(t, { revokeDelay: { refresh: 2887, access: 1719 } })
  await client.setTokens(pair)
  await new Promise(resolve => setImmediate(resolve))
  await stop()
  assert.equal(await client.getTokens(), null)
  assert.deepEqual(events, [viewer, 'refresh_token', 'access_token', viewer])
})

// A revocation failure must remain visible when either read is inconclusive.
for (const [label, after] of Object.entries({
  'still active': () => Response.json(active),
  'bare denial': () => Response.json({}, { status: 401 }),
  'data with errors': () => Response.json({ ...active, ...denied }, { status: 401 }),
  'unrecognized error': () => Response.json({ errors: [...denied.errors, {}] }, { status: 401 }),
  'permission error': () => Response.json({ errors: [{ extensions: { type: 'permission error' } }] }, { status: 401 }),
  'server failure': () => Response.json(denied, { status: 503 }),
  'malformed JSON': () => new Response('secret provider reply', { status: 401 }),
  'oversize JSON': () => Response.json({ ...denied, message: 'x'.repeat(8193) }, { status: 401 }),
  'oversize header': () => Response.json(denied, { status: 401, headers: { 'content-length': '9000' } }),
  'timeout': () => { throw new DOMException('private timeout detail', 'TimeoutError') },
})) test('Linear preserves direct revocation diagnostics when verification encounters ' + label, async t => {
  const { client, stop, events } = fixture(t, { after })
  await client.setTokens(pair)
  await new Promise(resolve => setImmediate(resolve))
  const check = { cause: ['http-401'], cleanupPair: { refresh: 'confirmed', access: 'http-401' },
    cleanupCounts: { attempted: 2, confirmed: 1, failed: 1 } }
  await assert.rejects(stop(), check)
  await assert.rejects(stop(), check)
  assert.equal(await client.getTokens(), null)
  assert.deepEqual(events, [viewer, 'refresh_token', 'access_token', viewer])
})

test('Linear needs a successful baseline before accepting an authentication failure', async t => {
  const { client, stop, events } = fixture(t, { before: () => Response.json(denied, { status: 401 }) })
  await client.setTokens(pair)
  await new Promise(resolve => setImmediate(resolve))
  await assert.rejects(stop(), { cause: ['http-401'] })
  assert.deepEqual(events, [viewer, 'refresh_token', 'access_token'])
})

test('unregistered commands never make extra account requests', async t => {
  const { client, stop, events } = fixture(t, { registered: false })
  await client.setTokens(pair)
  await assert.rejects(stop(), { cause: ['http-401'] })
  assert.deepEqual(events, ['refresh_token', 'access_token'])
})

test('incomplete baseline cannot delay sign-out or establish a denial', async t => {
  const { client, stop, events, requests } = fixture(t)
  await client.setTokens(pair)
  await assert.rejects(stop(), { cause: ['http-401'] })
  assert.equal(requests[0]?.signal?.aborted, true)
  assert.deepEqual(events, [viewer, 'refresh_token', 'access_token'])
})

for (const expiresIn of [0, 4]) test('near expiry keeps the warning at ' + expiresIn + ' seconds', async t => {
  const { client, stop, events } = fixture(t)
  await client.setTokens({ ...pair, expiresIn })
  await assert.rejects(stop(), { cause: ['http-401'] })
  assert.deepEqual(events, ['refresh_token', 'access_token'])
})

for (const [refreshStatus, accessStatus] of [[200, 200], [401, 200], [400, 401], [200, 400]] as const) {
  test('no repeat read for direct results ' + refreshStatus + '/' + accessStatus, async t => {
    const { client, stop, events } = fixture(t, { refreshStatus, accessStatus })
    await client.setTokens(pair)
    await new Promise(resolve => setImmediate(resolve))
    if (refreshStatus === 200 && accessStatus === 200) await stop()
    else await assert.rejects(stop(), /could not be confirmed/)
    assert.deepEqual(events, [viewer, 'refresh_token', 'access_token'])
  })
}

test('a replacement token cannot borrow a previous successful read', async t => {
  const { client, stop, events } = fixture(t)
  await client.setTokens(pair)
  await new Promise(resolve => setImmediate(resolve))
  await client.setTokens({ ...pair, accessToken: 'replacement' })
  await new Promise(resolve => setImmediate(resolve))
  await assert.rejects(stop(), { cause: ['http-401'] })
  assert.deepEqual(events, [viewer, viewer, 'refresh_token', 'access_token'])
})

test('a provider response after the verification deadline cannot clear a warning', async t => {
  let now = 0
  t.mock.method(performance, 'now', () => now)
  const { client, stop } = fixture(t, { after: () => {
    now += 2 * USER_RAYCAST_LINEAR_REVOKE_MS + 100
    return Response.json(denied, { status: 401 })
  } })
  await client.setTokens(pair)
  await new Promise(resolve => setImmediate(resolve))
  await assert.rejects(stop(), { cause: ['http-401'] })
})

test('an expired baseline does not trigger another request', async t => {
  let now = 0
  t.mock.method(performance, 'now', () => now)
  const { client, stop, events } = fixture(t)
  await client.setTokens(pair)
  await new Promise(resolve => setImmediate(resolve))
  now += pair.expiresIn * 1000
  await assert.rejects(stop(), { cause: ['http-401'] })
  assert.deepEqual(events, [viewer, 'refresh_token', 'access_token'])
})
