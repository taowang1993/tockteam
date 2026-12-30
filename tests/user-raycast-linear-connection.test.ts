import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createUserRaycastOAuthClients } from '../src/user-raycast-oauth-client.ts'
import { isUserRaycastAuthUrl } from '../src/user-raycast-contract.ts'
// @ts-expect-error First-party JavaScript inside a prepared package.
import { linearConnection } from '../scripts/linear-connection.mjs'

const clientId = 'a'.repeat(32)
const requested = 'read,issues:create'

function setup(scope: unknown = 'issues:create read') {
  const requests: [string, RequestInit][] = []
  let stored = false, revoked = false, authorization: unknown
  const api = { OAuth: { RedirectMethod: { Web: 'web' }, PKCEClient: class {
    async authorizationRequest(options: unknown) {
      authorization = options
      return { redirectURI: 'http://127.0.0.1:38437/linear/callback', codeVerifier: 'test' }
    }
    async authorize() { return { authorizationCode: 'fake' } }
    async setTokens() { stored = true }
    async getTokens() { return stored && !revoked ? { accessToken: 'dummy', isExpired: () => false } : null }
    async removeTokens() { revoked = true }
  } } }
  const request = async (url: string, options: RequestInit) => {
    requests.push([url, options])
    if (url.endsWith('/token')) return Response.json({ access_token: 'dummy', refresh_token: 'rotating', scope, expires_in: 300 })
    return Response.json({ data: { ok: true } })
  }
  return { connection: linearConnection(api, clientId, requested, request), requests, auth: () => authorization, revoked: () => revoked }
}

test('No background sign-in, one PKCE exchange, fixed endpoints and an in-memory access token', async () => {
  const { connection, requests, auth } = setup()
  await assert.rejects(connection.graph('query'), /sign in/i)
  assert.equal(requests.length, 0)
  await Promise.all([connection.connect(), connection.connect()])
  assert.deepEqual(auth(), { clientId, scope: requested, endpoint: 'https://linear.app/oauth/authorize', extraParameters: { actor: 'user' } })
  assert.deepEqual(await connection.graph('query', { sample: true }), { ok: true })
  assert.deepEqual(requests.map(([url]) => url), ['https://api.linear.app/oauth/token', 'https://api.linear.app/graphql'])
  assert.equal((requests[0]![1].body as URLSearchParams).get('code_verifier'), 'test')
  assert.equal(new Headers(requests[1]![1].headers).get('authorization'), 'Bearer dummy')
  for (const [, options] of requests) {
    assert.equal(options.redirect, 'error')
    assert.equal(options.method, 'POST')
    assert.ok(options.signal)
  }
  await connection.disconnect()
  await assert.rejects(connection.graph('query'))
  assert.equal(requests.length, 2)
})

for (const scope of ['read', 'read write', ['read', 'issues:create', 'admin'], null]) {
  test('An unexpected grant is revoked before a data request is sent', async () => {
    const { connection, requests, revoked } = setup(scope)
    await assert.rejects(connection.connect(), /permission/i)
    assert.equal(revoked(), true)
    await assert.rejects(connection.graph('query'))
    assert.equal(requests.length, 1)
  })
}

function clients(linearActionScope?: string) {
  return createUserRaycastOAuthClients({ extensionId: () => 'linear', owner: () => Symbol.for('owner'),
    credentials: () => undefined, authUrl: () => undefined, linearActionScope })
}
const options = { providerId: 'linear', providerName: 'Linear', redirectMethod: 'web' }
const authorize = (scope: string) => ({ scope, clientId, endpoint: 'https://linear.app/oauth/authorize', extraParameters: { actor: 'user' } })

test('Only the exact command scope can use the separate browser presenter', async () => {
  const { OAuth } = clients(requested)
  const client = new OAuth.PKCEClient(options)
  const request = await client.authorizationRequest(authorize(requested))
  assert.equal(isUserRaycastAuthUrl(request.toURL()), false)
  for (const scope of ['read', 'read,write', 'read,comments:create', 'read,issues:create,admin']) {
    await assert.rejects(client.authorizationRequest(authorize(scope)))
  }
  await assert.rejects(client.authorize(request), /unavailable/)
  const views = clients().OAuth
  await assert.rejects(new views.PKCEClient(options).authorizationRequest(authorize(requested)))
})
