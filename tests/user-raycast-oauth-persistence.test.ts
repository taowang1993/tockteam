import assert from 'node:assert/strict'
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
import type { UserRaycastOAuthCredentialProvider } from '../src/user-raycast-oauth-credential-contract.ts'

const baseHost = () => ({ native: async () => { throw Error('Native prohibited') }, selection: async () => '', toast: () => {} })
const unavailable = (error: unknown): boolean => error instanceof Error && error.message === 'OAuth credentials are unavailable' && error.cause === undefined

async function apiFixture(t: TestContext): Promise<typeof import('../src/trusted-raycast-compat-api.ts')> {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-oauth-persistence-')), identity = lstatSync(root), oldId = process.env.TOCKTEAM_USER_RAYCAST_ID
  t.diagnostic('Owned OAuth persistence fixture: '+JSON.stringify({ path: root, dev: identity.dev, ino: identity.ino }))
  t.after(() => {
    if (oldId === undefined) delete process.env.TOCKTEAM_USER_RAYCAST_ID; else process.env.TOCKTEAM_USER_RAYCAST_ID = oldId
    rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false)
    t.diagnostic('Removed OAuth persistence fixture: '+root)
  })
  const descriptor = trustedRaycastDescriptors['google-translate'], bytes = admitTrustedRaycastArtifact(descriptor, resolve('plugins/trusted-raycast/vendor/google-translate.tar'))
  execFileSync('/usr/bin/tar', ['xf', '-', '-C', root, `${descriptor.artifactRoot}/runtime/node_modules/react`], { input: bytes, timeout: 5000 })
  symlinkSync(join(root, descriptor.artifactRoot, 'runtime/node_modules'), join(root, 'node_modules'))
  await buildUserRaycast(root); process.env.TOCKTEAM_USER_RAYCAST_ID = 'oauth-persistence-fixture'
  return import(pathToFileURL(join(root, 'api.mjs')).href)
}

test('non-Linear public clients share Host-owned tokens and preserve metadata across fresh clients', async t => {
  const api = await apiFixture(t), saved = new Map<string, unknown>(), at = Date.parse('2026-10-20T04:05:06.789Z')
  const host = {
    native: async () => { throw Error('Native prohibited') }, selection: async () => '', toast: () => {},
    oauthCredentials: async (request: { kind: string; providerId: string; tokens?: unknown }) => {
      if (request.kind === 'get') return saved.get(request.providerId) ?? null
      if (request.kind === 'set') saved.set(request.providerId, { values: request.tokens, updatedAt: at })
      else if (request.kind === 'remove') saved.delete(request.providerId)
      else throw Error('Unexpected private request')
      return null
    },
  }
  api.configureCompatibility(host)
  const options = { providerName: 'Example', providerId: 'example', redirectMethod: api.OAuth.RedirectMethod.Web }
  const first = new api.OAuth.PKCEClient(options)
  assert.equal(await first.getTokens(), undefined)
  const input = { accessToken: 'fake-private-access', refreshToken: 'fake-private-refresh', idToken: 'fake-private-id', expiresIn: 3600, scope: ['read', 'offline'] }
  await first.setTokens(input); input.accessToken = 'caller change'; input.scope.push('changed')
  const fresh = new api.OAuth.PKCEClient(options), tokens = await fresh.getTokens()
  assert.ok(tokens)
  assert.deepEqual({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken, idToken: tokens.idToken, expiresIn: tokens.expiresIn, scope: tokens.scope, updatedAt: tokens.updatedAt.toISOString() }, {
    accessToken: 'fake-private-access', refreshToken: 'fake-private-refresh', idToken: 'fake-private-id', expiresIn: 3600, scope: 'read offline', updatedAt: '2026-10-20T04:05:06.789Z',
  })
  Object.assign(tokens, { accessToken: 'returned change' }); tokens.updatedAt.setTime(0)
  assert.equal((await first.getTokens())?.accessToken, 'fake-private-access')
  assert.equal((await first.getTokens())?.updatedAt.getTime(), at)
  await fresh.removeTokens(); assert.equal(await first.getTokens(), undefined)
})

test('default and explicit providers stay separate and client options are captured at construction', async t => {
  const api = await apiFixture(t), saved = new Map<string, unknown>()
  api.configureCompatibility({ ...baseHost(), oauthCredentials: async request => {
    if (request.kind === 'get') return saved.get(request.providerId) ?? null
    if (request.kind === 'set') saved.set(request.providerId, { values: request.tokens, updatedAt: 1000 })
    else saved.delete(request.providerId)
    return null
  } })
  const options = { providerName: 'Example', redirectMethod: api.OAuth.RedirectMethod.Web }, first = new api.OAuth.PKCEClient(options)
  options.providerName = 'Changed display'; Object.assign(options, { providerId: 'other' }); Object.assign(first, { providerId: 'other' })
  await first.setTokens({ access_token: 'fake-default' })
  const fresh = new api.OAuth.PKCEClient({ providerName: 'Fresh', redirectMethod: 'web' }), other = new api.OAuth.PKCEClient({ providerId: 'other', redirectMethod: 'web' })
  assert.equal((await fresh.getTokens())?.accessToken, 'fake-default'); assert.equal(await other.getTokens(), undefined)
  await other.setTokens({ accessToken: 'fake-other' }); await first.removeTokens()
  assert.equal(await fresh.getTokens(), undefined); assert.equal((await other.getTokens())?.accessToken, 'fake-other')
})

test('unavailable or secret-throwing Host storage never falls back to an in-memory token copy', async t => {
  const api = await apiFixture(t)
  for (const provider of [undefined, async () => { throw Error('fake-private-Host-secret') }]) {
    api.configureCompatibility({ ...baseHost(), ...(provider ? { oauthCredentials: provider } : {}) })
    const client = new api.OAuth.PKCEClient({ providerId: 'unavailable', redirectMethod: 'web' })
    for (const operation of [() => client.getTokens(), () => client.setTokens({ accessToken: 'fake-private-token' }), () => client.removeTokens()]) await assert.rejects(operation(), unavailable)
  }
})

test('public clients reject invalid token inputs before invoking Host storage', async t => {
  const api = await apiFixture(t); let calls = 0, getters = 0
  api.configureCompatibility({ ...baseHost(), oauthCredentials: async () => { calls++; return null } })
  const client = new api.OAuth.PKCEClient({ redirectMethod: 'web' })
  const input = Object.defineProperty({}, 'accessToken', { enumerable: true, get() { getters++; throw Error('fake-token-secret') } })
  for (const raw of [input, { accessToken: '' }, { access_token: 'x'.repeat(8193) }]) await assert.rejects(client.setTokens(raw as Parameters<typeof client.setTokens>[0]), /Invalid OAuth token set/u)
  assert.equal(calls, 0); assert.equal(getters, 0)
})

test('malformed private results cannot become public tokens or successful mutations', async t => {
  const api = await apiFixture(t)
  const valid = { values: { accessToken: 'fake-result' }, updatedAt: 1000 }
  for (const raw of [undefined, { ...valid, extra: true }, { ...valid, updatedAt: 0.5 }, { ...valid, values: { accessToken: '' } }, { ...valid, values: { accessToken: 'fake-result', unknown: 'private' } }]) {
    api.configureCompatibility({ ...baseHost(), oauthCredentials: async () => raw })
    const client = new api.OAuth.PKCEClient({ redirectMethod: 'web' })
    await assert.rejects(client.getTokens(), unavailable)
    await assert.rejects(client.setTokens({ accessToken: 'fake-input' }), unavailable)
    await assert.rejects(client.removeTokens(), unavailable)
  }
})

test('replacement Host ownership revokes retained clients and an in-flight private result', async t => {
  const api = await apiFixture(t), reply = Promise.withResolvers<unknown>(); let oldCalls = 0, nextCalls = 0
  api.configureCompatibility({ ...baseHost(), oauthCredentials: async () => { oldCalls++; return reply.promise } })
  const old = new api.OAuth.PKCEClient({ redirectMethod: 'web' }), pending = old.getTokens(), rejected = assert.rejects(pending, unavailable)
  api.configureCompatibility({ ...baseHost(), oauthCredentials: async () => { nextCalls++; return null } })
  reply.resolve({ values: { accessToken: 'fake-retired-secret' }, updatedAt: 1000 }); await rejected
  await assert.rejects(old.getTokens(), unavailable); assert.equal(oldCalls, 1); assert.equal(nextCalls, 0)
  assert.equal(await new api.OAuth.PKCEClient({ redirectMethod: 'web' }).getTokens(), undefined); assert.equal(nextCalls, 1)
})

test('new provider storage does not grant sign-in or URL-handler authority', async t => {
  const api = await apiFixture(t); let offered = 0, stored = 0
  api.configureCompatibility({ ...baseHost(), oauthCredentials: async () => { stored++; return null }, authUrl: () => { offered++ } })
  for (const redirectMethod of Object.values(api.OAuth.RedirectMethod)) {
    const client = new api.OAuth.PKCEClient({ providerName: 'Example', redirectMethod })
    await assert.rejects(client.authorizationRequest({ endpoint: 'https://example.invalid/authorize', clientId: 'fake', scope: 'read' }), /provider registration is unavailable/u)
    await assert.rejects(client.authorize({ url: 'https://example.invalid/authorize' }), /provider registration is unavailable/u)
  }
  assert.equal(offered, 0); assert.equal(stored, 0)
})

test('client options reject null, accessors and Proxy errors without invoking or exposing them', async t => {
  const api = await apiFixture(t); let reads = 0
  for (const raw of [
    { redirectMethod: 'web', providerId: null }, { redirectMethod: 'web', providerName: null }, { redirectMethod: 'web', description: null },
    { redirectMethod: 'raycast' }, { redirectMethod: 'web', providerId: 'x'.repeat(129) },
    Object.defineProperty({ redirectMethod: 'web' }, 'providerId', { enumerable: true, get() { reads++; throw Error('fake-option-secret') } }),
    new Proxy({ redirectMethod: 'web' }, { ownKeys() { throw Error('fake-option-secret') } }),
  ]) assert.throws(() => new api.OAuth.PKCEClient(raw as ConstructorParameters<typeof api.OAuth.PKCEClient>[0]), error => error instanceof Error && error.message === 'Invalid OAuth client options')
  assert.equal(reads, 0)
  const provider: UserRaycastOAuthCredentialProvider = async () => null
  api.configureCompatibility({ ...baseHost(), oauthCredentials: provider })
  const client = new api.OAuth.PKCEClient({ redirectMethod: 'web' })
  const getter = Object.defineProperty(baseHost(), 'oauthCredentials', { enumerable: true, get() { reads++; throw Error('fake-option-secret') } })
  assert.throws(() => api.configureCompatibility(getter), /Invalid OAuth credential provider/u)
  assert.equal(reads, 0); assert.equal(await client.getTokens(), undefined)
})
