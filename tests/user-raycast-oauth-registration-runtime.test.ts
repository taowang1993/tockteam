import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'

const registration = { endpoint: 'https://example.invalid/oauth/authorize', clientId: 'fake-independent-client', redirectURI: 'http://127.0.0.1:41237/tockteam/callback' }
const module = `
const {OAuth,List}=api,client=new OAuth.PKCEClient({providerId:'example',redirectMethod:OAuth.RedirectMethod.Web});
exports.default=function RegisteredRequest(){const [result,setResult]=React.useState('Loading');React.useEffect(()=>{void(async()=>{try{
const request=await client.authorizationRequest({endpoint:${JSON.stringify(registration.endpoint)},clientId:${JSON.stringify(registration.clientId)},scope:'read',extraParameters:{audience:'fake-api'}});
const url=new URL(request.toURL());let authorizeUnavailable=false;try{await client.authorize(request)}catch(e){authorizeUnavailable=e.message==='OAuth provider registration is unavailable'};
setResult(JSON.stringify({callback:request.redirectURI,client:request.clientId,immutable:Object.isFrozen(request),challenge:request.codeChallenge===require('crypto').createHash('sha256').update(request.codeVerifier).digest('base64url'),stateMatches:url.searchParams.get('state')===request.state,audience:url.searchParams.get('audience'),authorizeUnavailable}));
}catch(e){setResult('Fixture Error: '+e.message)}})()},[]);return React.createElement(List,null,React.createElement(List.Item,{title:'Registered Request',subtitle:result}))};`
function summary(message: UserRaycastMessage): string | undefined {
  const root = message.root as { children?: Array<{ children?: Array<{ props?: { title?: string; subtitle?: string } }> }> } | undefined
  return root?.children?.[0]?.children?.find(node => node.props?.title === 'Registered Request')?.props?.subtitle
}

test('a real first-party child gets only its current Manager-owned registration and creates a public request', { timeout: 20000 }, async t => {
  const seen: unknown[] = []
  const f = await commandOwnerFixture(t, module, 'view', {}, 'registered-fixture', { oauthRegistration: (origin, query, current) => {
    assert.equal(current(), true); seen.push({ origin, query }); return registration
  } })
  await f.open(); await f.ready()
  const result = await f.waitRuntime(message => typeof summary(message) === 'string' && summary(message) !== 'Loading')
  assert.equal(summary(result), JSON.stringify({ callback: registration.redirectURI, client: registration.clientId, immutable: true, challenge: true, stateMatches: true, audience: 'fake-api', authorizeUnavailable: true }))
  assert.deepEqual(seen, [{ origin: { extensionId: 'registered-fixture', command: 'source', digest: f.selected.digest, sessionId: result.sessionId, mode: 'view', launchType: 'userInitiated' }, query: { providerId: 'example', redirectMethod: 'web' } }])
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  assert.equal(f.messages.some(message => String(message.type).startsWith('oauth-')), false)
  await f.owner.close()
})

for (const scenario of ['missing', 'foreign', 'revoked', 'throws'] as const) test('a real child rejects '+scenario+' registration without secret disclosure or native effects', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, module, 'view', {}, 'registered-fixture', scenario === 'missing' ? {} : { oauthRegistration: (_origin, _query, current) => {
    assert.equal(current(), true)
    if (scenario === 'throws') throw Error('fake-private-registration-secret')
    if (scenario === 'revoked') f.install.disable()
    return scenario === 'foreign' ? { ...registration, clientId: 'foreign-private-client' } : registration
  } })
  await f.open(); await f.ready()
  const result = await f.waitRuntime(message => typeof summary(message) === 'string' && summary(message) !== 'Loading')
  assert.equal(summary(result), 'Fixture Error: OAuth provider registration is unavailable')
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  assert.doesNotMatch(JSON.stringify(f.messages), /fake-private-registration-secret|foreign-private-client|codeVerifier|oauth-credentials|oauth-result/u)
  await f.owner.close()
})
