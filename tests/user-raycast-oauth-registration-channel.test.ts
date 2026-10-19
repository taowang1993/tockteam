import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { snapshotUserRaycastOAuthRequest, snapshotUserRaycastOAuthResult } from '../src/user-raycast-oauth-credential-contract.ts'
import { createUserRaycastOAuthCredentialSession, type UserRaycastOAuthCredentialStore } from '../src/user-raycast-oauth-credential-session.ts'
import { createUserRaycastReadChannel } from '../src/user-raycast-read.ts'
import type { UserRaycastOAuthRequest } from '../src/user-raycast-oauth-credential-contract.ts'

const identity = { extensionId: 'registration-extension', sessionId: 'registration-session' }
const registration = Object.freeze({ endpoint: 'https://login.example.test/oauth/authorize', clientId: 'public-client-42', redirectURI: 'http://127.0.0.1:43821/independent/callback' })
const query = Object.freeze({ kind: 'registration', providerId: 'provider-a', redirectMethod: 'web' as const })

function registrationFrame(revision = 3, overrides: object = {}) {
  return { type: 'oauth-credentials', ...identity, revision, requestId: 'oauth-1', request: query, ...overrides }
}

test('OAuth registration requests and results are exact immutable snapshots', () => {
  const source: { kind: 'registration'; providerId: string; redirectMethod: 'web' } = { ...query }
  const request = snapshotUserRaycastOAuthRequest(source)!
  assert.deepEqual(request, query)
  assert.ok(Object.isFrozen(request))
  source.providerId = 'mutated'
  assert.equal(request.providerId, 'provider-a')

  const sourceResult: { endpoint: string; clientId: string; redirectURI: string } = { ...registration }
  const result = snapshotUserRaycastOAuthResult(request, sourceResult)!
  assert.deepEqual(result, registration)
  assert.ok(Object.isFrozen(result))
  assert.notEqual(result, sourceResult)
  sourceResult.clientId = 'mutated'
  assert.equal(result.clientId, registration.clientId)
  assert.equal(snapshotUserRaycastOAuthResult({ kind: 'get', providerId: 'provider-a' }, registration), undefined)
})

test('registration contract rejects other redirect methods and unsafe or non-loopback callbacks', () => {
  for (const redirectMethod of ['app', 'appURI', 'raycast', 'Raycast', 'web+https', 'remote'] as const) {
    assert.equal(snapshotUserRaycastOAuthRequest({ ...query, redirectMethod }), undefined)
  }
  for (const redirectURI of [
    'raycast://oauth', 'raycast://extensions/callback', 'tockteam://oauth/callback', 'https://127.0.0.1:43821/callback',
    'http://localhost:43821/callback', 'http://127.0.0.2:43821/callback', 'http://192.168.1.4:43821/callback',
    'http://user@127.0.0.1:43821/callback', 'http://127.0.0.1:43821/callback?code=x', 'http://127.0.0.1:43821/callback#fragment',
    'http://127.0.0.1/callback', 'http://127.0.0.1:0/callback', 'http://127.0.0.1:43821/../callback',
    'http://127.0.0.1:43821/%2e%2e/callback', 'http://127.0.0.1:43821/callback\\bad',
  ]) assert.equal(snapshotUserRaycastOAuthResult(query, { ...registration, redirectURI }), undefined, redirectURI)
})

test('registration snapshots reject accessors, proxies, extra fields, and malformed endpoint or client data', () => {
  let getterCalls = 0
  const accessor = Object.defineProperty({ kind: 'registration', redirectMethod: 'web' }, 'providerId', {
    enumerable: true, get() { getterCalls++; throw Error('private getter') },
  })
  const throwingProxy = new Proxy({}, { ownKeys() { throw Error('private proxy') } })
  assert.equal(snapshotUserRaycastOAuthRequest(accessor), undefined)
  assert.equal(snapshotUserRaycastOAuthRequest(throwingProxy), undefined)
  assert.equal(snapshotUserRaycastOAuthRequest({ ...query, extra: true }), undefined)
  assert.equal(snapshotUserRaycastOAuthRequest({ ...query, providerId: 'bad\nprovider' }), undefined)
  assert.equal(snapshotUserRaycastOAuthRequest({ ...query, providerId: 'p'.repeat(129) }), undefined)
  assert.equal(getterCalls, 0)

  for (const raw of [
    { ...registration, endpoint: 'http://login.example.test/oauth' },
    { ...registration, endpoint: 'https://user:pass@login.example.test/oauth' },
    { ...registration, endpoint: 'https://login.example.test/oauth#fragment' },
    { ...registration, clientId: '' },
    { ...registration, redirectURI: registration.redirectURI, extra: true },
    Object.defineProperty({ endpoint: registration.endpoint, redirectURI: registration.redirectURI }, 'clientId', { enumerable: true, get() { getterCalls++; throw Error('private getter') } }),
    new Proxy({ ...registration }, { ownKeys() { throw Error('private proxy') } }),
  ]) assert.equal(snapshotUserRaycastOAuthResult(query, raw), undefined)
  assert.equal(getterCalls, 0)
})

test('registration resolves without touching token storage and preserves provider and callback data', () => {
  let registrationCalls = 0, storeCalls = 0, current = true
  const sent: object[] = []
  const session = createUserRaycastOAuthCredentialSession({
    ...identity, revision: () => 3, current: () => current,
    registration: (request, isCurrent) => { registrationCalls++; assert.equal(isCurrent(), true); assert.deepEqual(request, { providerId: 'provider-a', redirectMethod: 'web' }); return registration },
    store: () => { storeCalls++; throw Error('store must not be reached') }, send: frame => sent.push(frame),
  })
  assert.equal(session.receive(registrationFrame()), true)
  assert.equal(registrationCalls, 1)
  assert.equal(storeCalls, 0)
  assert.deepEqual(sent[0], { type: 'oauth-result', ...identity, revision: 3, requestId: 'oauth-1', succeeded: true, result: registration })
})

test('registration session enforces identity, exact sequence, freshness, sanitized failures, then accepts a token request', () => {
  let revision = 3, current = true, tokenCalls = 0
  const sent: object[] = []
  const store: UserRaycastOAuthCredentialStore = { get: () => { tokenCalls++; return undefined }, set() {}, remove() {} }
  const session = createUserRaycastOAuthCredentialSession({
    ...identity, revision: () => revision, current: () => current,
    registration: () => { current = false; return registration },
    store: () => store, send: frame => sent.push(frame),
  })
  assert.throws(() => session.receive(registrationFrame(3, { extensionId: 'foreign' })), /Unowned/)
  assert.throws(() => session.receive(registrationFrame(3, { sessionId: 'foreign' })), /Unowned/)
  assert.throws(() => session.receive(registrationFrame(3, { requestId: 'oauth-2' })), /Unowned/)
  assert.throws(() => session.receive(registrationFrame(3, { revision: 4 })), /Unowned/)
  assert.equal(session.receive(registrationFrame()), true)
  assert.deepEqual(sent[0], { type: 'oauth-result', ...identity, revision: 3, requestId: 'oauth-1', succeeded: false, message: 'OAuth provider registration is unavailable' })
  assert.doesNotMatch(JSON.stringify(sent), /login\.example|public-client|private/)
  assert.throws(() => session.receive(registrationFrame()), /Unowned/)
  current = true
  revision++
  assert.equal(session.receive({ type: 'oauth-credentials', ...identity, revision, requestId: 'oauth-2', request: { kind: 'get', providerId: 'provider-a' } }), true)
  assert.equal(tokenCalls, 1)
  assert.deepEqual(sent[1], { type: 'oauth-result', ...identity, revision, requestId: 'oauth-2', succeeded: true, result: null })
})

test('registration resolver errors and malformed results become generic failures without consuming future sequence handling', () => {
  let calls = 0
  const sent: object[] = []
  const session = createUserRaycastOAuthCredentialSession({
    ...identity, revision: () => 0, current: () => true,
    registration: () => { calls++; if (calls === 1) throw Error('private resolver detail'); return { ...registration, redirectURI: 'https://remote.example/callback' } },
    send: frame => sent.push(frame),
  })
  assert.equal(session.receive(registrationFrame(0)), true)
  assert.equal(session.receive(registrationFrame(0, { requestId: 'oauth-2' })), true)
  assert.deepEqual(sent, [1, 2].map(index => ({ type: 'oauth-result', ...identity, revision: 0, requestId: `oauth-${index}`, succeeded: false, message: 'OAuth provider registration is unavailable' })))
  assert.doesNotMatch(JSON.stringify(sent), /private resolver detail|remote\.example/)
})

function registrationChannelFixture(t: TestContext, timeoutMs = 20) {
  const frames: object[] = []
  const channel = createUserRaycastReadChannel({ ...identity, revision: () => 5 }, frame => frames.push(frame), {
    channel: 'oauth', label: 'OAuth credentials', timeoutMs,
    isRequest: (value: unknown): value is UserRaycastOAuthRequest => snapshotUserRaycastOAuthRequest(value) !== undefined,
    snapshot: snapshotUserRaycastOAuthResult,
  })
  t.after(() => channel.close())
  return { channel, frames }
}

test('registration read-channel request times out and closes with the existing private-channel behavior', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const f = registrationChannelFixture(t)
  const timed = f.channel.lookup(query).catch(error => error)
  t.mock.timers.tick(20)
  const timeout = await timed
  assert.ok(timeout instanceof Error)
  assert.equal(timeout.message, 'OAuth credentials timed out')
  assert.deepEqual(f.frames.map(frame => (frame as { type: string }).type), ['oauth-credentials', 'oauth-cancel'])

  const closedFixture = registrationChannelFixture(t)
  const pending = closedFixture.channel.lookup(query).catch(error => error)
  closedFixture.channel.close()
  const closed = await pending
  assert.ok(closed instanceof Error)
  assert.equal(closed.message, 'OAuth credentials is closed')
  assert.equal(closedFixture.channel.receive({ type: 'oauth-result', ...identity, revision: 5, requestId: 'oauth-1', succeeded: true, result: registration }), true)
  t.mock.timers.reset()
})
