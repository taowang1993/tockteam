import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createServer, Server } from 'node:http'
import { test, type TestContext } from 'node:test'
// @ts-expect-error First-party private-runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { admitTrustedRaycastArtifact } from '../src/trusted-raycast-artifact-admission.ts'
import { trustedRaycastDescriptors } from '../src/trusted-raycast-descriptors.ts'

type Api = typeof import('../src/trusted-raycast-compat-api.ts')
async function apiFixture(t: TestContext): Promise<Api> {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-oauth-registration-')), identity = lstatSync(root), oldId = process.env.TOCKTEAM_USER_RAYCAST_ID
  let api: Api | undefined
  t.diagnostic('Owned OAuth registration fixture: '+JSON.stringify({ path: root, dev: identity.dev, ino: identity.ino }))
  t.after(async () => {
    try { await api?.revokeUserRaycastOAuthTokens() }
    finally {
      if (oldId === undefined) delete process.env.TOCKTEAM_USER_RAYCAST_ID; else process.env.TOCKTEAM_USER_RAYCAST_ID = oldId
      rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false)
      t.diagnostic('Removed OAuth registration fixture: '+root)
    }
  })
  const descriptor = trustedRaycastDescriptors['google-translate'], bytes = admitTrustedRaycastArtifact(descriptor, resolve('plugins/trusted-raycast/vendor/google-translate.tar'))
  execFileSync('/usr/bin/tar', ['xf', '-', '-C', root, `${descriptor.artifactRoot}/runtime/node_modules/react`], { input: bytes, timeout: 5000 })
  symlinkSync(join(root, descriptor.artifactRoot, 'runtime/node_modules'), join(root, 'node_modules'))
  await buildUserRaycast(root); process.env.TOCKTEAM_USER_RAYCAST_ID = 'registered-fixture'
  api = await import(pathToFileURL(join(root, 'api.mjs')).href)
  return api!
}

const registration = { endpoint: 'https://example.invalid/oauth/authorize', clientId: 'fake-independent-client', redirectURI: 'http://127.0.0.1:41237/tockteam/callback' }
const parameters = () => ({ endpoint: registration.endpoint, clientId: registration.clientId, scope: 'read offline', extraParameters: { audience: 'fake-api' } })
const baseHost = () => ({ native: async () => { throw Error('Native prohibited') }, selection: async () => '', toast: () => {} })
const unavailable = (error: unknown) => error instanceof Error && error.message === 'OAuth provider registration is unavailable' && error.cause === undefined

test('a generic public client creates complete independent PKCE values from its Host registration', async t => {
  const api = await apiFixture(t), calls: unknown[] = []
  const host = {
    native: async () => { throw Error('Native prohibited') }, selection: async () => '', toast: () => {},
    oauthRegistration: async (request: unknown) => { calls.push(request); return registration },
  }
  api.configureCompatibility(host)
  const { OAuth } = api
  const client = new OAuth.PKCEClient({ providerId: 'example', redirectMethod: OAuth.RedirectMethod.Web })
  const request = await client.authorizationRequest(parameters())
  assert.deepEqual(calls, [{ providerId: 'example', redirectMethod: 'web' }])
  assert.ok(Object.isFrozen(request))
  assert.equal(request.redirectURI, registration.redirectURI)
  assert.equal(request.clientId, registration.clientId)
  assert.match(request.codeVerifier, /^[A-Za-z0-9_-]{43}$/u)
  assert.match(request.state, /^[A-Za-z0-9_-]{43}$/u)
  assert.equal(request.codeChallenge, createHash('sha256').update(request.codeVerifier).digest('base64url'))
  const url = new URL(request.toURL())
  assert.equal(url.origin + url.pathname, registration.endpoint)
  for (const [key, value] of Object.entries({ client_id: registration.clientId, redirect_uri: registration.redirectURI, state: request.state, code_challenge: request.codeChallenge, code_challenge_method: 'S256', response_type: 'code', scope: 'read offline', audience: 'fake-api' })) assert.deepEqual(url.searchParams.getAll(key), [value])
  const next = await client.authorizationRequest(parameters())
  assert.notEqual(request.state, next.state); assert.notEqual(request.codeVerifier, next.codeVerifier)
})

test('registration and client identities are captured and cannot be replaced while public options await the Host', async t => {
  const api = await apiFixture(t), result = Promise.withResolvers<unknown>(), seen: unknown[] = []
  api.configureCompatibility({ ...baseHost(), oauthRegistration: async query => { seen.push(query); return result.promise } })
  const options = { providerId: 'example', redirectMethod: 'web' }, client = new api.OAuth.PKCEClient(options), input = parameters()
  const pending = client.authorizationRequest(input)
  Object.assign(options, { providerId: 'foreign', redirectMethod: 'app' }); Object.assign(client, { providerId: 'foreign', redirectMethod: 'app' })
  input.endpoint = 'https://foreign.invalid/authorize'; input.clientId = 'foreign'; input.extraParameters.audience = 'changed'
  result.resolve({ ...registration })
  const request = await pending
  assert.deepEqual(seen, [{ providerId: 'example', redirectMethod: 'web' }]); assert.ok(Object.isFrozen(seen[0]))
  assert.equal(new URL(request.toURL()).searchParams.get('audience'), 'fake-api')
  assert.equal(request.clientId, registration.clientId)
  await assert.rejects(client.authorize(request), unavailable)
})

test('malformed public options are rejected before consulting Host registration', async t => {
  const api = await apiFixture(t); let calls = 0, getters = 0
  api.configureCompatibility({ ...baseHost(), oauthRegistration: async () => { calls++; return registration } })
  const client = new api.OAuth.PKCEClient({ redirectMethod: 'web' })
  for (const raw of [null, [], { ...parameters(), clientId: '' }, { ...parameters(), extraParameters: { state: 'foreign' } },
    Object.defineProperty(parameters(), 'endpoint', { enumerable: true, get() { getters++; throw Error('fake-secret') } }),
    new Proxy(parameters(), { ownKeys() { throw Error('fake-secret') } }), { ...parameters(), redirectURI: registration.redirectURI }]) {
    await assert.rejects(client.authorizationRequest(raw as ReturnType<typeof parameters>), error => error instanceof Error && error.message === 'Invalid OAuth authorization request' && error.cause === undefined)
  }
  assert.equal(calls, 0); assert.equal(getters, 0)
})

test('missing, foreign, unsafe and secret-throwing registrations fail without granting callback authority', async t => {
  const api = await apiFixture(t); let getters = 0
  const invalid = [undefined, null, { ...registration, clientId: 'foreign' }, { ...registration, endpoint: 'https://foreign.invalid/authorize' },
    { ...registration, redirectURI: 'raycast://oauth' }, { ...registration, redirectURI: 'com.raycast:/oauth' }, { ...registration, redirectURI: 'http://127.0.0.1:0/callback' },
    { ...registration, redirectURI: registration.redirectURI+'?' }, { ...registration, redirectURI: registration.redirectURI+'#' }, { ...registration, redirectURI: 'http://localhost:41237/callback' },
    { ...registration, extra: 'foreign' }, new Proxy({}, { ownKeys() { throw Error('fake-private-secret') } }),
    Object.defineProperty({ ...registration }, 'clientId', { enumerable: true, get() { getters++; throw Error('fake-private-secret') } })]
  for (const raw of invalid) {
    api.configureCompatibility({ ...baseHost(), oauthRegistration: async () => raw })
    await assert.rejects(new api.OAuth.PKCEClient({ redirectMethod: 'web' }).authorizationRequest(parameters()), unavailable)
  }
  api.configureCompatibility({ ...baseHost(), oauthRegistration: async () => { throw Error('fake-private-secret') } })
  await assert.rejects(new api.OAuth.PKCEClient({ redirectMethod: 'web' }).authorizationRequest(parameters()), unavailable)
  assert.equal(getters, 0)
})

test('replacement configuration rejects retained clients and in-flight registration results', async t => {
  const api = await apiFixture(t), result = Promise.withResolvers<unknown>(); let oldCalls = 0, nextCalls = 0
  api.configureCompatibility({ ...baseHost(), oauthRegistration: async () => { oldCalls++; return result.promise } })
  const client = new api.OAuth.PKCEClient({ redirectMethod: 'web' }), pending = client.authorizationRequest(parameters()), rejected = assert.rejects(pending, unavailable)
  api.configureCompatibility({ ...baseHost(), oauthRegistration: async () => { nextCalls++; return registration } })
  result.resolve(registration); await rejected; await assert.rejects(client.authorizationRequest(parameters()), unavailable)
  await new api.OAuth.PKCEClient({ redirectMethod: 'web' }).authorizationRequest(parameters())
  assert.equal(oldCalls, 1); assert.equal(nextCalls, 1)
})

test('registration configuration rejects accessors without replacing current ownership and never grants other redirect methods', async t => {
  const api = await apiFixture(t); let reads = 0, calls = 0
  api.configureCompatibility({ ...baseHost(), oauthRegistration: async () => { calls++; return registration } })
  const client = new api.OAuth.PKCEClient({ redirectMethod: 'web' })
  const accessor = Object.defineProperty(baseHost(), 'oauthRegistration', { enumerable: true, get() { reads++; throw Error('fake-secret') } })
  assert.throws(() => api.configureCompatibility(accessor), /Invalid OAuth registration provider/u)
  await client.authorizationRequest(parameters())
  for (const redirectMethod of ['app', 'appURI', 'clientIdMetadataDocument']) await assert.rejects(new api.OAuth.PKCEClient({ redirectMethod }).authorizationRequest(parameters()), unavailable)
  assert.equal(reads, 0); assert.equal(calls, 1)
})

async function independentRegistration() {
  const probe = createServer()
  try {
    await new Promise<void>((resolve, reject) => { probe.once('error', reject); probe.listen(0, '127.0.0.1', resolve) })
    return { ...registration, redirectURI: `http://127.0.0.1:${(probe.address() as { port: number }).port}/tockteam/callback` }
  } finally { if (probe.listening) await new Promise<void>(resolve => probe.close(() => resolve())) }
}

for (const retirement of ['replacement', 'removal'] as const) test(retirement+' during callback-listener cleanup rejects the old authorization result', { timeout: 20000 }, async t => {
  const api = await apiFixture(t), approved = await independentRegistration()
  const host = { ...baseHost(), oauthCredentials: async () => null, oauthRegistration: async () => approved, oauthAuthorizeUrl: async (query: { url: string }) => {
    const url = new URL(query.url), callback = new URL(url.searchParams.get('redirect_uri')!)
    callback.searchParams.set('state', url.searchParams.get('state')!); callback.searchParams.set('code', 'fake-retired-code')
    assert.equal((await fetch(callback, { signal: AbortSignal.timeout(1000) })).status, 200)
    return null
  } }
  api.configureCompatibility(host)
  const client = new api.OAuth.PKCEClient({ providerId: 'example', redirectMethod: 'web' }), request = await client.authorizationRequest(parameters())
  const close = Server.prototype.close; let retired = false, removing: Promise<void> | undefined
  t.mock.method(Server.prototype, 'close', function (this: Server, ...args: Parameters<Server['close']>) {
    const address = this.address()
    if (address && typeof address !== 'string' && address.port === Number(new URL(approved.redirectURI).port)) {
      retired = true
      if (retirement === 'replacement') api.configureCompatibility(baseHost()); else removing = client.removeTokens()
    }
    return close.apply(this, args)
  })
  try {
    await assert.rejects(client.authorize(request), error => error instanceof Error && error.message === 'OAuth authorization is unavailable')
    assert.equal(retired, true)
    if (removing) await removing
    await assert.rejects(fetch(approved.redirectURI, { signal: AbortSignal.timeout(1000) }))
  } finally { t.mock.restoreAll() }
})

test('a generic public client authorizes its authentic registered request through a private fake presenter', { timeout: 20000 }, async t => {
  const api = await apiFixture(t), approved = await independentRegistration(), offered: unknown[] = []
  const host = {
    ...baseHost(), oauthRegistration: async () => approved,
    oauthAuthorizeUrl: async (query: { providerId: string; redirectMethod: string; url: string }, signal: AbortSignal) => {
      assert.equal(signal.aborted, false); assert.ok(Object.isFrozen(query)); offered.push(query)
      assert.equal(query.providerId, 'example'); assert.equal(query.redirectMethod, 'web')
      const url = new URL(query.url), callback = new URL(url.searchParams.get('redirect_uri')!)
      assert.equal(callback.href, approved.redirectURI)
      callback.searchParams.set('state', url.searchParams.get('state')!); callback.searchParams.set('code', 'fake-owned-authorization-code')
      assert.equal((await fetch(callback, { signal: AbortSignal.timeout(1000) })).status, 200)
      return null
    },
  }
  api.configureCompatibility(host)
  const client = new api.OAuth.PKCEClient({ providerId: 'example', redirectMethod: 'web' })
  const request = await client.authorizationRequest(parameters())
  assert.deepEqual(await client.authorize(request), { authorizationCode: 'fake-owned-authorization-code' })
  assert.equal(offered.length, 1)
  await assert.rejects(fetch(approved.redirectURI, { signal: AbortSignal.timeout(1000) }))
  await assert.rejects(client.authorize(request), /no longer current/u)
  assert.equal(offered.length, 1)
})

test('public authorization preserves reserved PKCE identity while allowing an extra prompt parameter', { timeout: 20000 }, async t => {
  const api = await apiFixture(t), approved = await independentRegistration(), presented: string[] = []
  api.configureCompatibility({
    ...baseHost(), oauthRegistration: async () => approved,
    oauthAuthorizeUrl: async ({ url }) => {
      const offered = new URL(url); presented.push(url)
      assert.equal(offered.searchParams.get('prompt'), 'consent')
      const callback = new URL(offered.searchParams.get('redirect_uri')!)
      callback.searchParams.set('state', offered.searchParams.get('state')!); callback.searchParams.set('code', 'fake-prompt-code')
      assert.equal((await fetch(callback)).status, 200)
      return null
    },
  })
  const client = new api.OAuth.PKCEClient({ providerId: 'example', redirectMethod: 'web' })
  const request = await client.authorizationRequest(parameters()), original = new URL(request.toURL()), custom = new URL(original)
  custom.searchParams.set('prompt', 'consent')
  assert.deepEqual(await client.authorize({ url: custom.href }), { authorizationCode: 'fake-prompt-code' })
  const offered = new URL(presented[0]!)
  for (const key of ['client_id', 'redirect_uri', 'state', 'code_challenge', 'code_challenge_method', 'response_type', 'scope', 'audience']) {
    assert.deepEqual(offered.searchParams.getAll(key), original.searchParams.getAll(key))
  }
  assert.equal(offered.searchParams.get('prompt'), 'consent')
  await assert.rejects(fetch(approved.redirectURI))
})

test('copied, cross-client, replayed, changed-reserved, accessor, and Proxy authorization inputs are rejected before presentation', { timeout: 20000 }, async t => {
  const api = await apiFixture(t), approvedA = await independentRegistration(), approvedB = await independentRegistration()
  let offers = 0
  api.configureCompatibility({ ...baseHost(), oauthRegistration: async query => query.providerId === 'a' ? approvedA : approvedB,
    oauthAuthorizeUrl: async () => { offers++; return null } })
  const clientA = new api.OAuth.PKCEClient({ providerId: 'a', redirectMethod: 'web' }), clientB = new api.OAuth.PKCEClient({ providerId: 'b', redirectMethod: 'web' })
  const requestA = await clientA.authorizationRequest(parameters()), requestB = await clientB.authorizationRequest(parameters())
  await assert.rejects(clientA.authorize({ ...requestA }), /Invalid OAuth authorization request/u)
  await assert.rejects(clientB.authorize(requestA), /Invalid OAuth authorization request/u)
  const changed = new URL(requestB.toURL()); changed.searchParams.set('state', 'attacker-state')
  await assert.rejects(clientB.authorize({ url: changed.href }), /Invalid OAuth authorization request/u)
  let getters = 0
  const invalid = [Object.defineProperty({}, 'url', { enumerable: true, get() { getters++; throw Error('secret') } }), new Proxy({}, { ownKeys() { throw Error('secret') } })]
  for (const raw of invalid) await assert.rejects(clientB.authorize(raw as Parameters<typeof clientB.authorize>[0]), /Invalid OAuth authorization request/u)
  assert.equal(getters, 0)
  assert.equal(offers, 0)

  const approvedC = await independentRegistration()
  api.configureCompatibility({ ...baseHost(), oauthRegistration: async () => approvedC,
    oauthAuthorizeUrl: async ({ url }) => {
      const authorize = new URL(url), callback = new URL(authorize.searchParams.get('redirect_uri')!)
      callback.searchParams.set('state', authorize.searchParams.get('state')!); callback.searchParams.set('code', 'once')
      await fetch(callback); return null
    } })
  const consumedClient = new api.OAuth.PKCEClient({ providerId: 'consumed', redirectMethod: 'web' })
  const consumedRequest = await consumedClient.authorizationRequest(parameters())
  assert.deepEqual(await consumedClient.authorize(consumedRequest), { authorizationCode: 'once' })
  await assert.rejects(consumedClient.authorize(consumedRequest), /no longer current/u)
  await assert.rejects(fetch(approvedC.redirectURI))
  assert.equal(offers, 0)
})

test('removeTokens aborts pending authorization and waits for its callback listener to close before removal', { timeout: 20000 }, async t => {
  const api = await apiFixture(t), approved = await independentRegistration(), entered = Promise.withResolvers<void>(), removed = Promise.withResolvers<void>()
  let stored = false
  const host = {
    ...baseHost(), oauthRegistration: async () => approved,
    oauthCredentials: async (request: { kind: string }) => { if (request.kind === 'set') stored = true; if (request.kind === 'remove') { assert.equal(stored, true); await assert.rejects(fetch(approved.redirectURI)); removed.resolve() } return null },
    oauthAuthorizeUrl: async (_query: unknown, signal: AbortSignal) => { entered.resolve(); await new Promise<void>(resolve => signal.addEventListener('abort', () => resolve(), { once: true })); throw Error('canceled') },
  }
  api.configureCompatibility(host)
  const client = new api.OAuth.PKCEClient({ providerId: 'remove-case', redirectMethod: 'web' })
  await client.setTokens({ accessToken: 'persistent-fixture-token' })
  const request = await client.authorizationRequest(parameters()), authorization = client.authorize(request)
  await entered.promise
  const removing = client.removeTokens()
  await assert.rejects(authorization, /OAuth sign-in was canceled/u)
  await removing; await removed.promise
  assert.equal(stored, true)
})

test('replacement compatibility configuration cancels pending public authorization', { timeout: 20000 }, async t => {
  const api = await apiFixture(t), approved = await independentRegistration(), entered = Promise.withResolvers<void>()
  let signal!: AbortSignal
  api.configureCompatibility({ ...baseHost(), oauthRegistration: async () => approved,
    oauthAuthorizeUrl: async (_query: unknown, current: AbortSignal) => {
      signal = current; entered.resolve()
      await new Promise<void>(resolve => current.addEventListener('abort', () => resolve(), { once: true }))
      throw Error('canceled')
    } })
  const client = new api.OAuth.PKCEClient({ providerId: 'replace-case', redirectMethod: 'web' })
  const request = await client.authorizationRequest(parameters()), authorization = client.authorize(request)
  await entered.promise
  api.configureCompatibility({ ...baseHost(), oauthRegistration: async () => approved, oauthAuthorizeUrl: async () => null })
  await assert.rejects(authorization, /OAuth sign-in was canceled/u)
  assert.equal(signal.aborted, true)
  await assert.rejects(fetch(approved.redirectURI))
})

test('token revocation cancels generic sign-in without deleting generic persistent tokens', { timeout: 20000 }, async t => {
  const api = await apiFixture(t), approved = await independentRegistration(), entered = Promise.withResolvers<void>()
  const tokens = new Map<string, unknown>(); let removals = 0
  api.configureCompatibility({ ...baseHost(), oauthRegistration: async () => approved,
    oauthCredentials: async request => { if (request.kind === 'set') tokens.set(request.providerId, request.tokens); if (request.kind === 'remove') { removals++; tokens.delete(request.providerId) } return null },
    oauthAuthorizeUrl: async (_query: unknown, signal: AbortSignal) => {
      entered.resolve()
      await new Promise<void>(resolve => signal.addEventListener('abort', () => resolve(), { once: true }))
      throw Error('canceled')
    } })
  const client = new api.OAuth.PKCEClient({ providerId: 'retained', redirectMethod: 'web' })
  await client.setTokens({ accessToken: 'must-remain' })
  const request = await client.authorizationRequest(parameters()), authorization = client.authorize(request)
  await entered.promise
  await api.revokeUserRaycastOAuthTokens()
  await assert.rejects(authorization, /OAuth sign-in was canceled/u)
  assert.equal(removals, 0)
  assert.ok(tokens.has('retained'))
  await assert.rejects(fetch(approved.redirectURI))
})

test('eight simultaneous public authorizations own separate listeners and the ninth is rejected, then all listeners close', { timeout: 30000 }, async t => {
  const api = await apiFixture(t), registrations = await Promise.all(Array.from({ length: 9 }, () => independentRegistration()))
  let offered = 0
  api.configureCompatibility({ ...baseHost(), oauthRegistration: async query => registrations[Number(query.providerId.slice(1))], oauthCredentials: async () => null,
    oauthAuthorizeUrl: async (_query: unknown, signal: AbortSignal) => {
      offered++
      await new Promise<void>(resolve => signal.addEventListener('abort', () => resolve(), { once: true }))
      throw Error('canceled')
    } })
  const clients = registrations.slice(0, 8).map((_, index) => new api.OAuth.PKCEClient({ providerId: `p${index}`, redirectMethod: 'web' }))
  const requests = await Promise.all(clients.map(client => client.authorizationRequest(parameters())))
  const pending = clients.map((client, index) => client.authorize(requests[index]!).catch(error => error))
  const deadline = Date.now() + 3000
  while (offered !== 8 && Date.now() < deadline) await new Promise(resolve => setImmediate(resolve))
  assert.equal(offered, 8)
  const ninth = new api.OAuth.PKCEClient({ providerId: 'p8', redirectMethod: 'web' }), ninthRequest = await ninth.authorizationRequest(parameters())
  await assert.rejects(ninth.authorize(ninthRequest), /OAuth sign-in is busy/u)
  await Promise.all(clients.map(client => client.removeTokens()))
  const outcomes = await Promise.all(pending)
  assert.ok(outcomes.every(error => error instanceof Error))
  for (const approved of registrations) await assert.rejects(fetch(approved.redirectURI))
})

test('authorization rejects if its presenter throws after delivering a valid callback', { timeout: 20000 }, async t => {
  const api = await apiFixture(t), approved = await independentRegistration()
  api.configureCompatibility({ ...baseHost(), oauthRegistration: async () => approved,
    oauthAuthorizeUrl: async ({ url }) => {
      const authorize = new URL(url), callback = new URL(authorize.searchParams.get('redirect_uri')!)
      callback.searchParams.set('state', authorize.searchParams.get('state')!); callback.searchParams.set('code', 'must-not-escape')
      assert.equal((await fetch(callback)).status, 200)
      throw Error('fake private presenter failure')
    } })
  const client = new api.OAuth.PKCEClient({ providerId: 'throw-after-callback', redirectMethod: 'web' })
  const request = await client.authorizationRequest(parameters())
  await assert.rejects(client.authorize(request), /OAuth authorization is unavailable/u)
  await assert.rejects(fetch(approved.redirectURI))
})
