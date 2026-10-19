import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test, type TestContext } from 'node:test'
// @ts-expect-error First-party private-runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { admitTrustedRaycastArtifact } from '../src/trusted-raycast-artifact-admission.ts'
import { trustedRaycastDescriptors } from '../src/trusted-raycast-descriptors.ts'

type Api = typeof import('../src/trusted-raycast-compat-api.ts')
async function apiFixture(t: TestContext): Promise<Api> {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-oauth-registration-')), identity = lstatSync(root), oldId = process.env.TOCKTEAM_USER_RAYCAST_ID
  t.diagnostic('Owned OAuth registration fixture: '+JSON.stringify({ path: root, dev: identity.dev, ino: identity.ino }))
  t.after(() => {
    if (oldId === undefined) delete process.env.TOCKTEAM_USER_RAYCAST_ID; else process.env.TOCKTEAM_USER_RAYCAST_ID = oldId
    rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false)
    t.diagnostic('Removed OAuth registration fixture: '+root)
  })
  const descriptor = trustedRaycastDescriptors['google-translate'], bytes = admitTrustedRaycastArtifact(descriptor, resolve('plugins/trusted-raycast/vendor/google-translate.tar'))
  execFileSync('/usr/bin/tar', ['xf', '-', '-C', root, `${descriptor.artifactRoot}/runtime/node_modules/react`], { input: bytes, timeout: 5000 })
  symlinkSync(join(root, descriptor.artifactRoot, 'runtime/node_modules'), join(root, 'node_modules'))
  await buildUserRaycast(root); process.env.TOCKTEAM_USER_RAYCAST_ID = 'registered-fixture'
  return import(pathToFileURL(join(root, 'api.mjs')).href)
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
