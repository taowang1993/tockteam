import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test, type TestContext } from 'node:test'
// @ts-expect-error First-party private-runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { admitTrustedRaycastArtifact } from '../src/trusted-raycast-artifact-admission.ts'
import { trustedRaycastDescriptors } from '../src/trusted-raycast-descriptors.ts'
import { isUserRaycastAuthUrl } from '../src/user-raycast-contract.ts'

type Api = typeof import('../src/trusted-raycast-compat-api.ts')
async function apiFixture(t: TestContext): Promise<Api> {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-oauth-authorization-')), identity = lstatSync(root), oldId = process.env.TOCKTEAM_USER_RAYCAST_ID
  assert.equal(identity.mode & 0o777, 0o700)
  t.diagnostic('Owned authorization fixture: '+JSON.stringify({ path: root, dev: identity.dev, ino: identity.ino }))
  t.after(() => {
    if (oldId === undefined) delete process.env.TOCKTEAM_USER_RAYCAST_ID; else process.env.TOCKTEAM_USER_RAYCAST_ID = oldId
    rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false)
    t.diagnostic('Removed authorization fixture: '+root)
  })
  const descriptor = trustedRaycastDescriptors['google-translate'], bytes = admitTrustedRaycastArtifact(descriptor, resolve('plugins/trusted-raycast/vendor/google-translate.tar'))
  // Load the reviewed React dependency only, never the extension's source.
  execFileSync('/usr/bin/tar', ['xf', '-', '-C', root, `${descriptor.artifactRoot}/runtime/node_modules/react`], { input: bytes, timeout: 5000 })
  symlinkSync(join(root, descriptor.artifactRoot, 'runtime/node_modules'), join(root, 'node_modules'))
  await buildUserRaycast(root); process.env.TOCKTEAM_USER_RAYCAST_ID = 'linear'
  return import(pathToFileURL(join(root, 'api.mjs')).href) as Promise<Api>
}

test('the public authorization request exposes its complete PKCE values before sign-in', async t => {
  const { OAuth } = await apiFixture(t), client = new OAuth.PKCEClient({ providerId: 'linear', redirectMethod: OAuth.RedirectMethod.Web })
  const request = await client.authorizationRequest({ endpoint: 'https://linear.app/oauth/authorize', clientId: 'public-test-client', scope: 'read', extraParameters: { actor: 'user' } })
  assert.match(request.codeVerifier, /^[A-Za-z0-9_-]{43}$/)
  assert.equal(request.clientId, 'public-test-client')
  assert.match(request.state, /^[A-Za-z0-9_-]{43}$/)
  assert.equal(request.codeChallenge, createHash('sha256').update(request.codeVerifier).digest('base64url'))
  assert.equal(request.redirectURI, 'http://127.0.0.1:38437/linear/callback')
  const url = new URL(request.toURL())
  assert.equal(isUserRaycastAuthUrl(url.href), true)
  assert.equal(isUserRaycastAuthUrl(url.href+'#'), false)
  assert.equal(isUserRaycastAuthUrl(' '+url.href+' '), false)
  assert.equal(url.origin, 'https://linear.app'); assert.equal(url.pathname, '/oauth/authorize')
  for (const [key, value] of Object.entries({ client_id: request.clientId, code_challenge: request.codeChallenge, state: request.state, redirect_uri: request.redirectURI, response_type: 'code', code_challenge_method: 'S256', scope: 'read', actor: 'user' })) assert.deepEqual(url.searchParams.getAll(key), [value])
  const next = await client.authorizationRequest({ endpoint: 'https://linear.app/oauth/authorize', clientId: 'public-test-client', scope: 'read', extraParameters: { actor: 'user' } })
  assert.notEqual(next.state, request.state); assert.notEqual(next.codeVerifier, request.codeVerifier)
})

const linearOptions = () => ({ endpoint: 'https://linear.app/oauth/authorize', clientId: 'public-test-client', scope: 'read', extraParameters: { actor: 'user' } })
function authorizeProvider(api: Api, authUrl: (url: string) => void | Promise<void>): void {
  api.configureCompatibility({ native: async () => { throw Error('Native prohibited') }, selection: async () => '', toast: () => {}, authUrl })
}
async function accept(url: string): Promise<void> {
  const authorization = new URL(url), callback = new URL(authorization.searchParams.get('redirect_uri')!)
  callback.searchParams.set('state', authorization.searchParams.get('state')!); callback.searchParams.set('code', 'fake-authorization-code')
  assert.equal((await fetch(callback)).status, 200)
}

test('the public client admits its own original request or matching custom URL once', async t => {
  const api = await apiFixture(t), { OAuth } = api
  const first = new OAuth.PKCEClient({ providerId: 'linear', redirectMethod: OAuth.RedirectMethod.Web }), second = new OAuth.PKCEClient({ providerId: 'linear', redirectMethod: OAuth.RedirectMethod.Web })
  const request = await first.authorizationRequest(linearOptions()); let offers = 0
  const equivalent = new URL(request.toURL()); equivalent.searchParams.sort()
  authorizeProvider(api, async url => { offers++; assert.equal(url, equivalent.href); await accept(url) })
  await assert.rejects(second.authorize(request), /Invalid Linear OAuth authorization request/)
  await assert.rejects(first.authorize({ ...request }), /Invalid Linear OAuth authorization request/)
  for (const key of ['state', 'code_challenge', 'client_id', 'scope', 'redirect_uri', 'actor']) {
    const changed = new URL(request.toURL()); changed.searchParams.set(key, 'forged')
    await assert.rejects(first.authorize({ url: changed.href }), /Invalid .*OAuth authorization request|read-only/)
  }
  // This pilot keeps Main's exact read-only query policy; broader provider parameters remain gated.
  const extra = new URL(request.toURL()); extra.searchParams.set('prompt', 'consent')
  await assert.rejects(first.authorize({ url: extra.href }), /Invalid Linear OAuth authorization request/)
  await assert.rejects(first.authorize({ url: request.toURL()+'#' }), /Invalid (?:Linear )?OAuth authorization request/)
  assert.equal(offers, 0)
  const before = { verifier: request.codeVerifier, state: request.state, redirect: request.redirectURI }
  assert.deepEqual(await first.authorize({ url: equivalent.href }), { authorizationCode: 'fake-authorization-code' })
  assert.deepEqual({ verifier: request.codeVerifier, state: request.state, redirect: request.redirectURI }, before)
  await assert.rejects(first.authorize(request), /no longer current/); assert.equal(offers, 1)
  assert.equal(await fetch(request.redirectURI).then(() => 'open').catch(() => 'closed'), 'closed')
})

test('pending public sign-in rejects overlap and token removal cancels its owned callback', async t => {
  const api = await apiFixture(t), client = new api.OAuth.PKCEClient({ providerId: 'linear', redirectMethod: api.OAuth.RedirectMethod.Web })
  const request = await client.authorizationRequest(linearOptions()), offered = Promise.withResolvers<void>()
  authorizeProvider(api, () => { offered.resolve(); return new Promise<void>(() => {}) })
  const pending = client.authorize(request), rejected = assert.rejects(pending, /canceled/i)
  t.after(async () => { await client.removeTokens(); await rejected })
  await offered.promise
  await assert.rejects(client.authorize(request), /already pending/)
  await assert.rejects(client.authorizationRequest(linearOptions()), /already pending/)
  await client.removeTokens(); await rejected
  assert.equal(await fetch(request.redirectURI).then(() => 'open').catch(() => 'closed'), 'closed')
})

test('public authorization inputs reject getters and Proxy exceptions without revealing their text', async t => {
  const api = await apiFixture(t), client = new api.OAuth.PKCEClient({ providerId: 'linear', redirectMethod: api.OAuth.RedirectMethod.Web })
  let reads = 0
  const getter = Object.defineProperty(linearOptions(), 'endpoint', { enumerable: true, get() { reads++; throw Error('fake-input-secret') } })
  const proxy = new Proxy(linearOptions(), { ownKeys() { throw Error('fake-input-secret') } })
  for (const raw of [getter, proxy]) await assert.rejects(client.authorizationRequest(raw), error => error instanceof Error && !error.message.includes('fake-input-secret'))
  assert.equal(reads, 0)
  await client.authorizationRequest(linearOptions()); authorizeProvider(api, () => { throw Error('Must not offer a forged request') })
  const custom = new Proxy({ url: 'https://invalid.example' }, { getOwnPropertyDescriptor() { throw Error('fake-url-secret') } })
  await assert.rejects(client.authorize(custom), error => error instanceof Error && !error.message.includes('fake-url-secret'))
})
