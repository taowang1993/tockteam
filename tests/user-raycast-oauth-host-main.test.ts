import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer } from 'node:http'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'

const provider = { providerId: 'example', endpoint: 'https://example.invalid/oauth/authorize', clientId: 'fake-independent-client' }
const module = `if(process.env.TOCKTEAM_RAYCAST_OAUTH_REGISTRATIONS!==undefined)throw Error('Host registrations leaked');
const client=new api.OAuth.PKCEClient({providerId:'example',redirectMethod:api.OAuth.RedirectMethod.Web});
exports.default=()=>{const[result,setResult]=React.useState('Loading');React.useEffect(()=>{void(async()=>{try{
const request=await client.authorizationRequest({endpoint:${JSON.stringify(provider.endpoint)},clientId:${JSON.stringify(provider.clientId)},scope:'read'});
const result=await client.authorize(request);setResult(result.authorizationCode==='fake-host-code'?'Authorized':'Wrong Code');
}catch(e){setResult('Unavailable: '+e.message)}})()},[]);return React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Host Authorization',subtitle:result}))};`
const subtitle = (message: UserRaycastMessage): string | undefined => (message.root as any)?.children?.[0]?.children?.find((node: any) => node.props?.title === 'Host Authorization')?.props.subtitle
async function callbackAddress(): Promise<string> {
  const probe = createServer()
  try {
    await new Promise<void>((resolve, reject) => { probe.once('error', reject); probe.listen(0, '127.0.0.1', resolve) })
    return `http://127.0.0.1:${(probe.address() as { port: number }).port}/tockteam/callback`
  } finally { if (probe.listening) await new Promise<void>(resolve => probe.close(() => resolve())) }
}

test('production Main supplies an exact Host registration and presents only its current PKCE URL', { timeout: 20000 }, async t => {
  const redirectURI = await callbackAddress(); let opened = 0
  const f = await commandOwnerFixture(t, module, 'view', {}, 'host-oauth', {
    oauthRegistrations: identity => JSON.stringify([{ ...identity, ...provider, redirectURI }]),
    openOAuthURL: async (url, options) => {
      opened++; assert.equal(options.activate, true); assert.deepEqual(Object.keys(options), ['activate'])
      const request = new URL(url); assert.equal(request.origin, 'https://example.invalid')
      assert.equal(request.searchParams.get('client_id'), provider.clientId); assert.equal(request.searchParams.get('redirect_uri'), redirectURI)
      const callback = new URL(redirectURI); callback.searchParams.set('state', request.searchParams.get('state')!); callback.searchParams.set('code', 'fake-host-code')
      assert.equal((await fetch(callback, { signal: AbortSignal.timeout(1000) })).status, 200)
    },
  })
  await f.open(); await f.ready()
  const result = await f.waitRuntime(message => subtitle(message) !== undefined && subtitle(message) !== 'Loading')
  assert.equal(subtitle(result), 'Authorized'); assert.equal(opened, 1); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
  assert.doesNotMatch(JSON.stringify(f.messages), /fake-host-code|codeVerifier|oauth-result|oauth-credentials/u)
  await f.owner.close(); await assert.rejects(fetch(redirectURI, { signal: AbortSignal.timeout(1000) }))
})

for (const mismatch of ['absent', 'malformed', 'installation', 'extension', 'digest', 'provider'] as const) test('production Main never presents '+mismatch+' registration', { timeout: 20000 }, async t => {
  const redirectURI = await callbackAddress(); let opened = 0
  const f = await commandOwnerFixture(t, module, 'view', {}, 'host-oauth', {
    oauthRegistrations: identity => mismatch === 'absent' ? undefined : mismatch === 'malformed' ? '{bad' : JSON.stringify([{ ...identity, ...provider, redirectURI,
      ...(mismatch === 'installation' ? { installationId: 'f'.repeat(64) } : {}), ...(mismatch === 'extension' ? { extensionId: 'other' } : {}),
      ...(mismatch === 'digest' ? { digest: 'f'.repeat(64) } : {}), ...(mismatch === 'provider' ? { providerId: 'other' } : {}),
    }]),
    openOAuthURL: async () => { opened++ },
  })
  await f.open(); await f.ready()
  const result = await f.waitRuntime(message => subtitle(message) !== undefined && subtitle(message) !== 'Loading')
  assert.equal(subtitle(result), 'Unavailable: OAuth provider registration is unavailable'); assert.equal(opened, 0); assert.equal(f.nativeCalls(), 0)
  await f.owner.close()
})

test('production Main rejects a lost window after its pending fake opener settles', { timeout: 20000 }, async t => {
  const redirectURI = await callbackAddress(), entered = Promise.withResolvers<void>(), finish = Promise.withResolvers<void>()
  const f = await commandOwnerFixture(t, module, 'view', {}, 'host-oauth', {
    oauthRegistrations: identity => JSON.stringify([{ ...identity, ...provider, redirectURI }]),
    openOAuthURL: async () => { entered.resolve(); await finish.promise },
  })
  try {
    await f.open(); await f.ready(); await Promise.race([entered.promise, f.waitRuntime(message => subtitle(message)?.startsWith('Unavailable:') === true).then(() => assert.fail('Main did not connect its registered presenter'))])
    f.loseWindow(); finish.resolve()
    const result = await f.waitRuntime(message => subtitle(message)?.startsWith('Unavailable:') === true)
    assert.equal(subtitle(result), 'Unavailable: OAuth authorization is unavailable'); assert.equal(f.nativeCalls(), 0)
  } finally { finish.resolve(); await f.owner.close() }
  await assert.rejects(fetch(redirectURI, { signal: AbortSignal.timeout(1000) }))
})

const noViewModule = `const client=new api.OAuth.PKCEClient({providerId:'example',redirectMethod:api.OAuth.RedirectMethod.Web});
exports.default=async()=>{const request=await client.authorizationRequest({endpoint:${JSON.stringify(provider.endpoint)},clientId:${JSON.stringify(provider.clientId)},scope:'read'});await client.authorize(request)};`
for (const scenario of ['background', 'deny-effects'] as const) test('production Main never opens sign-in for '+scenario+' command execution', { timeout: 20000 }, async t => {
  const redirectURI = await callbackAddress(); let opened = 0
  const f = await commandOwnerFixture(t, noViewModule, 'no-view', {}, 'host-oauth', {
    oauthRegistrations: identity => JSON.stringify([{ ...identity, ...provider, redirectURI }]),
    openOAuthURL: async () => { opened++ },
  })
  if (scenario === 'deny-effects') f.denyEffects()
  await f.owner.start({ webContentsId: 61 }, { launchType: scenario === 'background' ? 'background' : 'userInitiated' })
  const result = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(result.succeeded, false)
  assert.equal(result.message, scenario === 'background' ? 'Error: OAuth authorization is unavailable' : 'Error: OAuth provider registration is unavailable')
  assert.equal(opened, 0); assert.equal(f.nativeCalls(), 0)
  await f.owner.close(); await assert.rejects(fetch(redirectURI, { signal: AbortSignal.timeout(1000) }))
})

test('production Main drains a pending fake opener on Disable and rejects its late callback', { timeout: 20000 }, async t => {
  const redirectURI = await callbackAddress(), entered = Promise.withResolvers<void>(), finish = Promise.withResolvers<void>()
  const f = await commandOwnerFixture(t, module, 'view', {}, 'host-oauth', {
    oauthRegistrations: identity => JSON.stringify([{ ...identity, ...provider, redirectURI }]),
    openOAuthURL: async () => { entered.resolve(); await finish.promise },
  })
  try {
    await f.open(); await f.ready(); await entered.promise
    const closing = f.mutate('disable')
    finish.resolve(); await closing
    assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.install.status().enabled, false)
    assert.equal(f.runtimeMessages.some(message => subtitle(message) === 'Authorized'), false); assert.equal(f.nativeCalls(), 0)
  } finally { finish.resolve(); await f.owner.close() }
  await assert.rejects(fetch(redirectURI, { signal: AbortSignal.timeout(1000) }))
})
