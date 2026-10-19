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

type Api = typeof import('../src/trusted-raycast-compat-api.ts')
async function apiFixture(t: TestContext): Promise<Api> {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-oauth-token-set-')), identity = lstatSync(root)
  const oldId = process.env.TOCKTEAM_USER_RAYCAST_ID, oldFetch = globalThis.fetch
  assert.equal(identity.mode & 0o777, 0o700)
  t.diagnostic('Owned token-set fixture: '+JSON.stringify({ path: root, dev: identity.dev, ino: identity.ino }))
  t.after(() => {
    if (oldId === undefined) delete process.env.TOCKTEAM_USER_RAYCAST_ID; else process.env.TOCKTEAM_USER_RAYCAST_ID = oldId
    globalThis.fetch = oldFetch; rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false)
    t.diagnostic('Removed token-set fixture: '+root)
  })
  const descriptor = trustedRaycastDescriptors['google-translate']
  const bytes = admitTrustedRaycastArtifact(descriptor, resolve('plugins/trusted-raycast/vendor/google-translate.tar'))
  // Only the reviewed React dependency is extracted; no third-party extension is loaded.
  execFileSync('/usr/bin/tar', ['xf', '-', '-C', root, `${descriptor.artifactRoot}/runtime/node_modules/react`], { input: bytes, timeout: 5000 })
  symlinkSync(join(root, descriptor.artifactRoot, 'runtime/node_modules'), join(root, 'node_modules'))
  await buildUserRaycast(root)
  process.env.TOCKTEAM_USER_RAYCAST_ID = 'linear'
  globalThis.fetch = async () => new Response(null, { status: 200 })
  return import(pathToFileURL(join(root, 'api.mjs')).href) as Promise<Api>
}

test('the public PKCE client accepts TokenSetOptions and returns complete token metadata', async t => {
  const { OAuth } = await apiFixture(t), client = new OAuth.PKCEClient({ providerId: 'linear', redirectMethod: OAuth.RedirectMethod.Web })
  const storedAt = Date.parse('2026-10-20T00:00:00.123Z')
  t.mock.method(Date, 'now', () => storedAt)
  await client.setTokens({ accessToken: 'fake-access', refreshToken: 'fake-refresh', idToken: 'fake-id', expiresIn: 3600, scope: 'read offline' })
  const tokens = await client.getTokens()
  assert.ok(tokens)
  assert.equal(tokens.accessToken, 'fake-access'); assert.equal(tokens.refreshToken, 'fake-refresh'); assert.equal(tokens.idToken, 'fake-id')
  assert.equal(tokens.expiresIn, 3600); assert.equal(tokens.scope, 'read offline'); assert.equal(tokens.updatedAt.toISOString(), '2026-10-20T00:00:00.123Z')
  assert.equal(tokens.isExpired(), false)
  await client.removeTokens(); assert.equal(await client.getTokens(), null)
})

test('scope arrays in either input form become an independent space-delimited scope list', async t => {
  const { OAuth } = await apiFixture(t), client = new OAuth.PKCEClient({ providerId: 'linear', redirectMethod: OAuth.RedirectMethod.Web })
  const scope = ['read', 'offline']
  await client.setTokens({ access_token: 'fake-array', scope }); scope.push('changed')
  assert.equal((await client.getTokens())!.scope, 'read offline')
  await client.setTokens({ accessToken: 'fake-camel-array', scope: ['profile', 'email'] }); assert.equal((await client.getTokens())!.scope, 'profile email')
  await client.setTokens({ accessToken: 'fake-empty-array', scope: [] }); assert.equal((await client.getTokens())!.scope, '')
  await client.removeTokens()
})

test('token expiry uses the reference thirty-second early margin', async t => {
  const { OAuth } = await apiFixture(t), client = new OAuth.PKCEClient({ providerId: 'linear', redirectMethod: OAuth.RedirectMethod.Web })
  let now = 1_000; t.mock.method(Date, 'now', () => now)
  await client.setTokens({ access_token: 'fake-buffer', expires_in: 60 })
  const tokens = (await client.getTokens())!; now += 29_999; assert.equal(tokens.isExpired(), false); now++; assert.equal(tokens.isExpired(), true)
  await client.removeTokens()
})

test('standard token responses retain scope and expiry without caller or returned-object mutation', async t => {
  const { OAuth } = await apiFixture(t), client = new OAuth.PKCEClient({ providerId: 'linear', redirectMethod: OAuth.RedirectMethod.Web })
  let now = Date.parse('2026-10-20T01:00:00.456Z')
  t.mock.method(Date, 'now', () => now)
  const raw = { access_token: 'fake-original', refresh_token: 'fake-refresh', id_token: 'fake-id', expires_in: 60.5, scope: 'read offline', token_type: 'Bearer' }
  await client.setTokens(raw); raw.access_token = 'fake-changed'; raw.expires_in = 0; raw.scope = 'changed'
  const first = (await client.getTokens())!
  assert.equal(first.accessToken, 'fake-original'); assert.equal(first.expiresIn, 60.5); assert.equal(first.scope, 'read offline')
  assert.equal(first.isExpired(), false)
  first.updatedAt.setFullYear(1900)
  Object.assign(first, { accessToken: 'fake-caller-corruption', refreshToken: 'fake-wrong-refresh', expiresIn: 0, scope: 'wrong' })
  const second = (await client.getTokens())!
  assert.notEqual(second, first); assert.notEqual(second.updatedAt, first.updatedAt)
  assert.equal(second.accessToken, 'fake-original'); assert.equal(second.refreshToken, 'fake-refresh'); assert.equal(second.scope, 'read offline')
  assert.equal(second.updatedAt.toISOString(), '2026-10-20T01:00:00.456Z')
  now += 30_499; assert.equal(second.isExpired(), false); now++; assert.equal(second.isExpired(), true)
  const revoked: string[] = []
  globalThis.fetch = async (_url, options) => { revoked.push(new URLSearchParams(String(options?.body)).get('token')!); return new Response(null, { status: 200 }) }
  await client.removeTokens(); assert.deepEqual(revoked.sort(), ['fake-original', 'fake-refresh'])
})

test('optional token metadata, no expiry and immediate expiry keep their public meanings', async t => {
  const { OAuth } = await apiFixture(t), client = new OAuth.PKCEClient({ providerId: 'linear', redirectMethod: OAuth.RedirectMethod.Web })
  let now = 100_000; t.mock.method(Date, 'now', () => now)
  await client.setTokens({ accessToken: 'fake-no-expiry', scope: '', refreshToken: '', idToken: '' })
  const forever = (await client.getTokens())!; assert.equal(forever.scope, ''); assert.equal(forever.refreshToken, ''); assert.equal(forever.idToken, '')
  assert.equal(Object.hasOwn(forever, 'expiresIn'), false); now += 100_000_000; assert.equal(forever.isExpired(), false)
  await client.setTokens({ access_token: 'fake-expired', expires_in: 0 }); assert.equal((await client.getTokens())!.isExpired(), true)
  await client.removeTokens(); assert.equal(await client.getTokens(), null)
})

test('a rejected token input leaves the previous set available and never exposes input contents', async t => {
  const { OAuth } = await apiFixture(t), client = new OAuth.PKCEClient({ providerId: 'linear', redirectMethod: OAuth.RedirectMethod.Web })
  await client.setTokens({ access_token: 'fake-preserved', refresh_token: 'fake-refresh', scope: 'read' })
  let invoked = false
  const getter = { get accessToken() { invoked = true; throw Error('fake-secret-from-getter') } }
  for (const raw of [null, [], {}, { accessToken: '' }, { accessToken: 'fake-secret', expiresIn: NaN }, { accessToken: 'fake-secret', refreshToken: false }, { access_token: 'fake-secret', scope: {} }, getter]) {
    await assert.rejects(client.setTokens(raw as Parameters<typeof client.setTokens>[0]), error => error instanceof Error && error.message === 'Invalid OAuth token set' && !JSON.stringify(error).includes('fake-secret'))
    assert.equal((await client.getTokens())!.accessToken, 'fake-preserved'); assert.equal((await client.getTokens())!.scope, 'read')
  }
  assert.equal(invoked, false)
  await client.removeTokens()
})

test('token replacement snapshots its input before waiting and records when cleanup actually releases storage', async t => {
  const { OAuth } = await apiFixture(t), client = new OAuth.PKCEClient({ providerId: 'linear', redirectMethod: OAuth.RedirectMethod.Web })
  let now = 100_000; t.mock.method(Date, 'now', () => now)
  await client.setTokens({ accessToken: 'fake-previous' })
  let release!: (response: Response) => void
  globalThis.fetch = async () => new Promise<Response>(resolve => { release = resolve })
  t.after(() => release?.(new Response(null, { status: 200 })))
  const removing = client.removeTokens(), raw = { accessToken: 'fake-new', expiresIn: 90, scope: 'new' }, storing = client.setTokens(raw)
  raw.accessToken = 'fake-late-change'; raw.scope = 'changed'
  assert.equal(await client.getTokens(), null)
  now += 10_000; release(new Response(null, { status: 200 })); await removing; await storing
  const tokens = (await client.getTokens())!; assert.equal(tokens.accessToken, 'fake-new'); assert.equal(tokens.scope, 'new'); assert.equal(tokens.updatedAt.getTime(), now); assert.equal(tokens.isExpired(), false)
  globalThis.fetch = async () => new Response(null, { status: 200 }); await client.removeTokens()
})
