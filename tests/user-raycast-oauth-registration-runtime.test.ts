import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { createServer } from 'node:http'
import { setTimeout as delay } from 'node:timers/promises'

const registration = { endpoint: 'https://example.invalid/oauth/authorize', clientId: 'fake-independent-client', redirectURI: 'http://127.0.0.1:41237/tockteam/callback' }
const module = `
const {OAuth,List}=api,client=new OAuth.PKCEClient({providerId:'example',redirectMethod:OAuth.RedirectMethod.Web});
exports.default=function RegisteredRequest(){const [result,setResult]=React.useState('Loading');React.useEffect(()=>{void(async()=>{try{
const request=await client.authorizationRequest({endpoint:${JSON.stringify(registration.endpoint)},clientId:${JSON.stringify(registration.clientId)},scope:'read',extraParameters:{audience:'fake-api'}});
const url=new URL(request.toURL());let authorizeUnavailable=false;try{await client.authorize(request)}catch(e){authorizeUnavailable=['OAuth provider registration is unavailable','OAuth authorization is unavailable'].includes(e.message)};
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

async function independentRegistration() {
  const probe = createServer()
  try {
    await new Promise<void>((resolve, reject) => { probe.once('error', reject); probe.listen(0, '127.0.0.1', resolve) })
    return { ...registration, redirectURI: `http://127.0.0.1:${(probe.address() as { port: number }).port}/tockteam/callback` }
  } finally { if (probe.listening) await new Promise<void>(resolve => probe.close(() => resolve())) }
}
const authorizeModule = `
const {OAuth,List}=api,client=new OAuth.PKCEClient({providerId:'example',redirectMethod:OAuth.RedirectMethod.Web});
exports.default=function RegisteredAuthorization(){const [result,setResult]=React.useState('Loading');React.useEffect(()=>{void(async()=>{try{
const request=await client.authorizationRequest({endpoint:${JSON.stringify(registration.endpoint)},clientId:${JSON.stringify(registration.clientId)},scope:'read'});
const result=await client.authorize(request);setResult(JSON.stringify({codeMatches:result.authorizationCode==='fake-private-child-code'}));
}catch(e){setResult('Fixture Error: '+e.message)}})()},[]);return React.createElement(List,null,React.createElement(List.Item,{title:'Registered Request',subtitle:result}))};`

test('a real first-party child completes registered loopback authorization through a private Manager presenter', { timeout: 20000 }, async t => {
  const approved = await independentRegistration(); let presentations = 0
  const f = await commandOwnerFixture(t, authorizeModule, 'view', {}, 'registered-fixture', {
    oauthRegistration: () => approved,
    presentOAuth: async (owner, query, current, signal) => {
      presentations++; assert.equal(current(), true); assert.equal(signal.aborted, false)
      const origin = query.origin
      assert.equal(owner.webContentsId, 61)
      assert.equal(origin.extensionId, 'registered-fixture'); assert.equal(origin.command, 'source')
      assert.equal(origin.digest, f.selected.digest); assert.equal(query.providerId, 'example'); assert.equal(query.redirectMethod, 'web')
      const url = new URL(query.url), callback = new URL(url.searchParams.get('redirect_uri')!)
      assert.equal(callback.href, approved.redirectURI)
      callback.searchParams.set('state', url.searchParams.get('state')!); callback.searchParams.set('code', 'fake-private-child-code')
      assert.equal((await fetch(callback, { signal: AbortSignal.any([signal, AbortSignal.timeout(1000)]) })).status, 200)
    },
  })
  await f.open(); await f.ready()
  const result = await f.waitRuntime(message => typeof summary(message) === 'string' && summary(message) !== 'Loading')
  assert.equal(summary(result), '{"codeMatches":true}'); assert.equal(presentations, 1)
  assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
  assert.doesNotMatch(JSON.stringify(f.messages), /fake-private-child-code|codeVerifier|oauth-credentials|oauth-result|oauth-finished/u)
  await f.owner.close()
  await assert.rejects(fetch(approved.redirectURI, { signal: AbortSignal.timeout(1000) }))
})

for (const scenario of ['changed-registration', 'presenter-throws', 'revoked-presenter'] as const) test('a real authorization rejects '+scenario+' and closes its listener', { timeout: 20000 }, async t => {
  const approved = await independentRegistration(); let registrations = 0, presentations = 0
  const f = await commandOwnerFixture(t, authorizeModule, 'view', {}, 'registered-fixture', {
    oauthRegistration: () => ++registrations > 1 && scenario === 'changed-registration' ? { ...approved, clientId: 'changed-private-client' } : approved,
    presentOAuth: () => {
      presentations++
      if (scenario === 'revoked-presenter') f.install.disable()
      else throw Error('fake-private-presentation-secret')
    },
  })
  await f.open(); await f.ready()
  const result = await f.waitRuntime(message => typeof summary(message) === 'string' && summary(message) !== 'Loading')
  assert.equal(summary(result), 'Fixture Error: OAuth authorization is unavailable')
  assert.equal(registrations, 2); assert.equal(presentations, scenario === 'changed-registration' ? 0 : 1)
  assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
  assert.doesNotMatch(JSON.stringify(f.messages), /fake-private-presentation-secret|changed-private-client|codeVerifier|oauth-credentials|oauth-result|oauth-finished/u)
  await f.owner.close()
  await assert.rejects(fetch(approved.redirectURI, { signal: AbortSignal.timeout(1000) }))
})

test('closing a real command aborts cooperative OAuth presentation and closes its callback listener', { timeout: 20000 }, async t => {
  const approved = await independentRegistration(), entered = Promise.withResolvers<void>()
  let aborted = false
  const f = await commandOwnerFixture(t, authorizeModule, 'view', {}, 'registered-fixture', {
    oauthRegistration: () => approved,
    presentOAuth: async (_owner, _query, _current, signal) => {
      entered.resolve()
      await new Promise<void>(resolve => signal.addEventListener('abort', () => { aborted = true; resolve() }, { once: true }))
    },
  })
  await f.open(); await f.ready(); await entered.promise
  assert.equal(f.owner.liveCommandCount, 1)
  await f.owner.close()
  assert.equal(aborted, true); assert.equal(f.owner.liveCommandCount, 0)
  assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
  await assert.rejects(fetch(approved.redirectURI, { signal: AbortSignal.timeout(1000) }))
})

test('failed OAuth presentation cleanup stops the real child and retains custody until retry', { timeout: 20000 }, async t => {
  const approved = await independentRegistration(), entered = Promise.withResolvers<void>(), settle = Promise.withResolvers<void>()
  const f = await commandOwnerFixture(t, authorizeModule, 'view', {}, 'registered-fixture', {
    oauthRegistration: () => approved,
    presentOAuth: async () => { entered.resolve(); await settle.promise },
  })
  try {
    await f.open(); await f.ready(); await entered.promise
    await assert.rejects(f.owner.close(), /Command teardown could not be completed/u)
    assert.equal(f.owner.liveCommandCount, 1)
    await assert.rejects(f.open(), /busy|cleanup|closed/iu)
    assert.equal(f.managers.length, 1)
    await assert.rejects(fetch(approved.redirectURI, { signal: AbortSignal.timeout(1000) }))
    settle.resolve(); await f.owner.close()
    assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.nativeCalls(), 0)
  } finally { settle.resolve(); await f.owner.close() }
})

const authorizationBody = `
const client=new api.OAuth.PKCEClient({providerId:'example',redirectMethod:api.OAuth.RedirectMethod.Web});
const request=await client.authorizationRequest({endpoint:${JSON.stringify(registration.endpoint)},clientId:${JSON.stringify(registration.clientId)},scope:'read'});
await client.authorize(request);await api.updateCommandMetadata({subtitle:'Authorization Completed'});
`
const noViewAuthorization = `exports.default=async()=>{${authorizationBody}}`

test('a user-started no-view command stays owned while registered authorization completes', { timeout: 20000 }, async t => {
  const approved = await independentRegistration(), entered = Promise.withResolvers<URL>(), finish = Promise.withResolvers<void>()
  const f = await commandOwnerFixture(t, noViewAuthorization, 'no-view', {}, 'registered-fixture', {
    oauthRegistration: () => approved,
    presentOAuth: async (_owner, query) => { entered.resolve(new URL(query.url)); await finish.promise },
  })
  try {
    await f.open(); const url = await entered.promise
    assert.equal(f.owner.liveCommandCount, 1)
    assert.equal(f.runtimeMessages.some(message => message.type === 'outcome'), false)
    const callback = new URL(url.searchParams.get('redirect_uri')!)
    callback.searchParams.set('state', url.searchParams.get('state')!); callback.searchParams.set('code', 'fake-no-view-code')
    assert.equal((await fetch(callback, { signal: AbortSignal.timeout(1000) })).status, 200)
    finish.resolve()
    assert.equal((await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')).succeeded, true)
    await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Authorization Completed')
    await f.owner.close(); assert.equal(f.owner.liveCommandCount, 0)
    assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
  } finally { finish.resolve(); await f.owner.close() }
})

test('a background no-view command cannot invoke registered OAuth presentation', { timeout: 20000 }, async t => {
  const approved = await independentRegistration(); let presentations = 0
  const f = await commandOwnerFixture(t, noViewAuthorization, 'no-view', {}, 'registered-fixture', {
    oauthRegistration: () => approved, presentOAuth: () => { presentations++ },
  })
  await f.owner.start({ webContentsId: 61 }, { launchType: 'background' })
  const result = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(result.succeeded, false); assert.equal(result.message, 'Error: OAuth authorization is unavailable')
  assert.equal(presentations, 0); assert.equal(f.nativeCalls(), 0)
  await f.owner.close(); assert.equal(f.owner.liveCommandCount, 0)
  await assert.rejects(fetch(approved.redirectURI, { signal: AbortSignal.timeout(1000) }))
})

test('an accepted menu action keeps registered sign-in owned after its fake menu closes', { timeout: 20000 }, async t => {
  const approved = await independentRegistration(), entered = Promise.withResolvers<URL>(), finish = Promise.withResolvers<void>()
  const menuModule = `exports.default=()=>React.createElement(api.MenuBarExtra,{title:'OAuth Fixture'},React.createElement(api.MenuBarExtra.Item,{title:'Sign In',onAction:async()=>{${authorizationBody}}}))`
  const f = await commandOwnerFixture(t, menuModule, 'menu-bar', {}, 'registered-fixture', {
    oauthRegistration: () => approved,
    presentOAuth: async (_owner, query, current) => { assert.equal(current(), true); entered.resolve(new URL(query.url)); await finish.promise },
  })
  try {
    await f.open(); await f.ready(); f.menuTracking(true)
    const snapshot = f.menuSnapshots.at(-1)!
    f.menuClick(snapshot.generation, snapshot.rows[0]!.eventId, 'left-click')
    const url = await entered.promise
    f.menuTracking(false); await delay(180)
    assert.equal(f.owner.liveCommandCount, 1); assert.equal(f.managers.length, 1)
    const callback = new URL(url.searchParams.get('redirect_uri')!)
    callback.searchParams.set('state', url.searchParams.get('state')!); callback.searchParams.set('code', 'fake-menu-code')
    assert.equal((await fetch(callback, { signal: AbortSignal.timeout(1000) })).status, 200)
    finish.resolve()
    await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Authorization Completed')
    assert.equal((await f.waitRuntime(message => message.type === 'outcome')).succeeded, true)
    await f.owner.close(); assert.equal(f.owner.liveCommandCount, 0)
    assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
  } finally { finish.resolve(); await f.owner.close() }
})
