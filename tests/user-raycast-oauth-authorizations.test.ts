import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test, type TestContext } from 'node:test'
import {
  snapshotUserRaycastOAuthAuthorizationLease,
  snapshotUserRaycastOAuthRequest,
  snapshotUserRaycastOAuthResult,
} from '../src/user-raycast-oauth-credential-contract.ts'
import { createUserRaycastOAuthCredentialSession } from '../src/user-raycast-oauth-credential-session.ts'
import { createUserRaycastPkceRequest, isUserRaycastPkceAuthorizationUrl, snapshotUserRaycastPkceRegistration } from '../src/user-raycast-oauth.ts'

const identity = { extensionId: 'authorization-extension', sessionId: 'authorization-session' }
const registration = Object.freeze({ endpoint: 'https://login.example.test/authorize?tenant=one&tenant=two', clientId: 'client-public-id', redirectURI: 'http://127.0.0.1:45231/installed/callback' })
const credentials = Object.freeze({ kind: 'get', providerId: 'provider-one' })
const authorizationFrame = (requestId = 'oauth-1', revision = 4, url = authorizationUrl()) => ({
  type: 'oauth-credentials', ...identity, revision, requestId,
  request: { kind: 'authorize', providerId: 'provider-one', redirectMethod: 'web', url },
})

function authorizationUrl(reg: { endpoint: string; clientId: string; redirectURI: string } = registration, options: { endpoint?: string; extraParameters?: Record<string, string> } = {}): string {
  const request = createUserRaycastPkceRequest({ endpoint: options.endpoint ?? reg.endpoint, clientId: reg.clientId, scope: 'read write',
    ...(options.extraParameters ? { extraParameters: options.extraParameters } : {}), redirectURI: reg.redirectURI })
  return request.toURL()
}

function fixture(t: TestContext, overrides: {
  current?: () => boolean; canPresent?: () => boolean; registration?: (query: { providerId: string; redirectMethod: string }, current: () => boolean) => unknown;
  present?: (query: { providerId: string; redirectMethod: string; url: string }, current: () => boolean, signal: AbortSignal) => void | Promise<void>;
} = {}) {
  let revision = 4
  const sent: object[] = [], errors: Error[] = [], counts = { begin: 0, end: 0, present: 0 }
  const session = createUserRaycastOAuthCredentialSession({
    ...identity, revision: () => revision, current: overrides.current ?? (() => true), canPresent: overrides.canPresent ?? (() => true),
    registration: overrides.registration ?? (() => registration),
    present: overrides.present ?? (() => { counts.present++ }),
    store: () => ({ get: () => undefined, set() {}, remove() {} }),
    begin: () => { counts.begin++ }, end: () => { counts.end++ }, onError: error => errors.push(error), send: frame => sent.push(frame),
  })
  t.after(async () => { try { await session.close() } catch { /* A test owns and settles any controlled presenter before teardown. */ } })
  return { session, sent, errors, counts, setRevision: (value: number) => { revision = value } }
}

async function waitFor(predicate: () => boolean, message: string): Promise<void> {
  const deadline = Date.now() + 2000
  while (!predicate() && Date.now() < deadline) await new Promise(resolve => setImmediate(resolve))
  assert.ok(predicate(), message)
}

test('authorization URL admission validates endpoint, callback and complete S256 identity while preserving fixed endpoint query values', () => {
  const request = createUserRaycastPkceRequest({ endpoint: registration.endpoint, clientId: registration.clientId, scope: 'read write',
    extraParameters: { prompt: 'consent' }, redirectURI: registration.redirectURI })
  const url = request.toURL(), parsed = new URL(url)
  assert.equal(isUserRaycastPkceAuthorizationUrl(url, registration), true)
  assert.deepEqual(parsed.searchParams.getAll('tenant'), ['one', 'two'])
  assert.deepEqual(parsed.searchParams.getAll('prompt'), ['consent'])
  assert.deepEqual(parsed.searchParams.getAll('client_id'), [registration.clientId])
  assert.deepEqual(parsed.searchParams.getAll('redirect_uri'), [registration.redirectURI])
  assert.deepEqual(parsed.searchParams.getAll('state'), [request.state])
  assert.deepEqual(parsed.searchParams.getAll('code_challenge'), [request.codeChallenge])
  assert.deepEqual(parsed.searchParams.getAll('code_challenge_method'), ['S256'])
  assert.deepEqual(parsed.searchParams.getAll('response_type'), ['code'])
  assert.equal(request.codeChallenge, createHash('sha256').update(request.codeVerifier).digest('base64url'))
  assert.equal(isUserRaycastPkceAuthorizationUrl('https://user:pass@login.example.test/authorize', registration), false)
})

test('authorization URL admission rejects duplicated reserved fields, changed fixed queries, and unsafe URLs', () => {
  const valid = new URL(authorizationUrl())
  const duplicate = new URL(valid); duplicate.searchParams.append('state', valid.searchParams.get('state')!)
  const wrongClient = new URL(valid); wrongClient.searchParams.set('client_id', 'other')
  const wrongCallback = new URL(valid); wrongCallback.searchParams.set('redirect_uri', 'http://127.0.0.1:45232/callback')
  const missingChallenge = new URL(valid); missingChallenge.searchParams.delete('code_challenge')
  const extraFixedValue = new URL(valid); extraFixedValue.searchParams.set('tenant', 'foreign')
  const malformed = [
    '', 'https://login.example.test:443/authorize' + valid.search,
    valid.href.replace('https://login.example.test/', 'https://user@login.example.test/'),
    valid.href + '#fragment', valid.href.replace('/authorize?', '/elsewhere?'),
    duplicate.href, wrongClient.href, wrongCallback.href, missingChallenge.href, extraFixedValue.href,
    valid.href.replace('code_challenge_method=S256', 'code_challenge_method=plain'),
    valid.href.replace('response_type=code', 'response_type=token'),
    valid.href.replace('state=', 'state=%0A'),
  ]
  for (const value of malformed) assert.equal(isUserRaycastPkceAuthorizationUrl(value, registration), false, value)
  assert.equal(snapshotUserRaycastPkceRegistration({ ...registration, redirectURI: 'https://127.0.0.1/callback' }), undefined)
})

test('authorize DTO and lease result snapshots copy exact fields and reject malformed data', () => {
  const url = authorizationUrl(), source = { kind: 'authorize', providerId: 'provider-one', redirectMethod: 'web', url }
  const request = snapshotUserRaycastOAuthRequest(source)!
  assert.deepEqual(request, source)
  assert.ok(Object.isFrozen(request))
  source.url = 'changed'
  assert.equal(request.url, url)
  assert.deepEqual(snapshotUserRaycastOAuthResult(request, { leaseId: 'oauth-8' }), { leaseId: 'oauth-8' })
  assert.ok(Object.isFrozen(snapshotUserRaycastOAuthAuthorizationLease({ leaseId: 'oauth-8' })))
  for (const invalid of [null, { leaseId: 'oauth-0' }, { leaseId: 'foreign' }, { leaseId: 'oauth-8', extra: true },
    new Proxy({}, { ownKeys() { throw Error('private') } })]) assert.equal(snapshotUserRaycastOAuthAuthorizationLease(invalid), undefined)
  assert.equal(snapshotUserRaycastOAuthRequest({ ...request, redirectMethod: 'app' }), undefined)
  assert.equal(snapshotUserRaycastOAuthRequest({ ...request, extra: true }), undefined)
})

test('successful authorization keeps the command busy and lease held until matching oauth-finished', async t => {
  const entered = Promise.withResolvers<void>(), releasePresenter = Promise.withResolvers<void>()
  const f = fixture(t, { present: async (query, current, signal) => { f.counts.present++; assert.equal(current(), true); assert.equal(signal.aborted, false); assert.equal(Object.isFrozen(query), true); entered.resolve(); await releasePresenter.promise } })
  assert.equal(f.session.receive(authorizationFrame()), true)
  await entered.promise
  releasePresenter.resolve(); await waitFor(() => f.sent.some(value => (value as { succeeded?: boolean }).succeeded === true), 'authorization result was not sent')
  assert.equal(f.session.busy, true); assert.deepEqual(f.counts, { begin: 1, end: 0, present: 1 })
  const result = f.sent.at(-1) as Record<string, unknown>
  assert.deepEqual(result, { type: 'oauth-result', ...identity, revision: 4, requestId: 'oauth-1', succeeded: true, result: { leaseId: 'oauth-1' } })
  assert.throws(() => f.session.receive({ type: 'oauth-finished', ...identity, revision: 4, requestId: 'oauth-2' }), /Unowned/u)
  assert.throws(() => f.session.receive({ type: 'oauth-finished', ...identity, revision: 5, requestId: 'oauth-1' }), /Unowned/u)
  assert.throws(() => f.session.receive({ type: 'oauth-finished', ...identity, revision: 4, requestId: 'oauth-1', extra: true }), /Unowned/u)
  assert.equal(f.session.busy, true)
  assert.equal(f.session.receive({ type: 'oauth-finished', ...identity, revision: 4, requestId: 'oauth-1' }), true)
  assert.equal(f.session.busy, false); assert.deepEqual(f.counts, { begin: 1, end: 1, present: 1 })
  assert.equal(f.session.receive({ type: 'oauth-finished', ...identity, revision: 4, requestId: 'oauth-1' }), true)
  assert.equal(f.session.busy, false)

  f.setRevision(5)
  assert.equal(f.session.receive({ type: 'oauth-credentials', ...identity, revision: 5, requestId: 'oauth-2', request: credentials }), true)
  await waitFor(() => f.sent.length >= 2, 'next credential request was not answered')
  assert.deepEqual(f.sent.at(-1), { type: 'oauth-result', ...identity, revision: 5, requestId: 'oauth-2', succeeded: true, result: null })
})

test('stale owner, hidden UI, changed registration, invalid URL, and presenter failures never grant presentation authority', async t => {
  for (const mode of ['stale', 'hidden', 'registration-changed', 'invalid-url', 'malformed-registration', 'throw'] as const) {
    let current = true, visible = true, presentations = 0
    const f = fixture(t, {
      current: () => current, canPresent: () => visible,
      registration: () => { if (mode === 'registration-changed') current = false; return mode === 'registration-changed' ? registration : mode === 'invalid-url' ? { ...registration, clientId: 'other' } : mode === 'malformed-registration' ? { ...registration, redirectURI: 'raycast://callback' } : registration },
      present: async () => { presentations++; f.counts.present++; if (mode === 'throw') throw Error('secret presenter failure') }
    })
    if (mode === 'stale') current = false
    if (mode === 'hidden') visible = false
    const url = authorizationUrl()
    assert.equal(f.session.receive(authorizationFrame('oauth-1', 4, url)), true)
    await waitFor(() => f.sent.length > 0, `${mode} did not return a result`)
    assert.deepEqual(f.sent[0], { type: 'oauth-result', ...identity, revision: 4, requestId: 'oauth-1', succeeded: false, message: 'OAuth authorization is unavailable' })
    assert.equal(presentations, mode === 'throw' ? 1 : 0)
    assert.equal(f.session.busy, false); assert.deepEqual(f.counts, { begin: 1, end: 1, present: presentations })
    assert.doesNotMatch(JSON.stringify(f.sent), /secret presenter failure|example\.test|client-public-id/)
    await f.session.close()
  }
})

test('oauth-cancel cooperatively aborts the presenter and releases its lease', async t => {
  const entered = Promise.withResolvers<void>()
  const f = fixture(t, { present: async (_query, _current, signal) => { entered.resolve(); await new Promise<void>(resolve => signal.addEventListener('abort', () => resolve(), { once: true })) } })
  assert.equal(f.session.receive(authorizationFrame()), true); await entered.promise
  assert.equal(f.session.busy, true)
  assert.equal(f.session.receive({ type: 'oauth-cancel', ...identity, revision: 4, requestId: 'oauth-1' }), true)
  await waitFor(() => !f.session.busy, 'canceled presenter did not release its lease')
  assert.deepEqual(f.sent.at(-1), { type: 'oauth-result', ...identity, revision: 4, requestId: 'oauth-1', succeeded: false, message: 'OAuth authorization is unavailable' })
  assert.deepEqual(f.counts, { begin: 1, end: 1, present: 0 })
})

test('presentation that outlives visible authority cannot grant a successful lease', async t => {
  let visible = true
  const f = fixture(t, { canPresent: () => visible, present: () => { visible = false } })
  assert.equal(f.session.receive(authorizationFrame()), true)
  await waitFor(() => f.sent.length > 0, 'retired presentation did not return a result')
  assert.deepEqual(f.sent[0], { type: 'oauth-result', ...identity, revision: 4, requestId: 'oauth-1', succeeded: false, message: 'OAuth authorization is unavailable' })
  assert.equal(f.session.busy, false)
})

for (const change of ['replace', 'revoke'] as const) test('a '+change+'d registration invalidates pending presentation and its current predicate', async t => {
  let approved: { endpoint: string; clientId: string; redirectURI: string } | undefined = registration
  let current: (() => boolean) | undefined
  const entered = Promise.withResolvers<void>(), finish = Promise.withResolvers<void>()
  const f = fixture(t, { registration: () => approved, present: async (_query, live) => { current = live; entered.resolve(); await finish.promise } })
  try {
    f.session.receive(authorizationFrame()); await entered.promise
    approved = change === 'replace' ? { ...registration, clientId: 'replacement-client' } : undefined
    const currentAfterChange = current!()
    finish.resolve(); await waitFor(() => f.sent.length === 1, 'retired registration did not return a result')
    assert.deepEqual(f.sent[0], { type: 'oauth-result', ...identity, revision: 4, requestId: 'oauth-1', succeeded: false, message: 'OAuth authorization is unavailable' })
    assert.equal(currentAfterChange, false); assert.equal(f.session.busy, false)
  } finally { finish.resolve(); await f.session.close() }
})

test('eight authorization leases bound retained work and matching completions restore capacity', async t => {
  const f = fixture(t)
  for (let sequence = 1; sequence <= 9; sequence++) assert.equal(f.session.receive(authorizationFrame(`oauth-${sequence}`)), true)
  await waitFor(() => f.sent.length === 9, 'bounded authorization requests did not settle')
  assert.equal(f.counts.present, 8); assert.equal(f.counts.begin, 8); assert.equal(f.counts.end, 0)
  assert.equal(f.sent.filter(frame => (frame as { succeeded: boolean }).succeeded).length, 8)
  assert.deepEqual(f.sent.find(frame => (frame as { requestId: string }).requestId === 'oauth-9'), { type: 'oauth-result', ...identity, revision: 4, requestId: 'oauth-9', succeeded: false, message: 'OAuth authorization is unavailable' })
  for (let sequence = 1; sequence <= 8; sequence++) f.session.receive({ type: 'oauth-finished', ...identity, revision: 4, requestId: `oauth-${sequence}` })
  assert.equal(f.session.busy, false); assert.equal(f.counts.end, 8)
  f.session.receive(authorizationFrame('oauth-10'))
  await waitFor(() => f.sent.length === 10, 'released capacity was not reusable')
  assert.equal(f.counts.present, 9); assert.equal((f.sent.at(-1) as { succeeded: boolean }).succeeded, true)
})

test('an unacknowledged authorization lease expires without retaining a command indefinitely', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const f = fixture(t)
  try {
    f.session.receive(authorizationFrame())
    await waitFor(() => f.sent.length === 1, 'presentation did not finish')
    t.mock.timers.tick(119999); assert.equal(f.session.busy, true)
    t.mock.timers.tick(1); assert.equal(f.session.busy, false)
    assert.equal(f.counts.end, 1); assert.deepEqual(f.errors.map(error => error.message), ['OAuth sign-in timed out'])
    assert.equal(f.sent.length, 1, 'an acknowledged presentation cannot receive a second result')
    await f.session.close()
  } finally { t.mock.timers.reset() }
})

test('cooperative close aborts the presenter and releases custody', async t => {
  const entered = Promise.withResolvers<void>()
  const f = fixture(t, { present: async (_query, _current, signal) => { entered.resolve(); await new Promise<void>(resolve => signal.addEventListener('abort', () => resolve(), { once: true })) } })
  assert.equal(f.session.receive(authorizationFrame()), true); await entered.promise
  await f.session.close()
  assert.equal(f.session.busy, false); assert.deepEqual(f.counts, { begin: 1, end: 1, present: 0 })
})

test('uncooperative close times out while retaining custody and succeeds after the presenter settles', { timeout: 10000 }, async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const presenter = Promise.withResolvers<void>(), entered = Promise.withResolvers<void>()
  const f = fixture(t, { present: async () => { f.counts.present++; entered.resolve(); await presenter.promise } })
  try {
    assert.equal(f.session.receive(authorizationFrame()), true); await entered.promise
    const closing = f.session.close()
    await new Promise(resolve => setImmediate(resolve))
    t.mock.timers.tick(1500)
    await assert.rejects(closing, /OAuth authorization cleanup could not be confirmed/u)
    assert.equal(f.session.busy, true); assert.deepEqual(f.counts, { begin: 1, end: 0, present: 1 })
    presenter.resolve()
    await waitFor(() => !f.session.busy, 'settled presenter did not release retained custody')
    await f.session.close()
    assert.deepEqual(f.counts, { begin: 1, end: 1, present: 1 })
  } finally {
    presenter.resolve()
    try { await f.session.close() } catch { /* The explicit retry above covers the expected timeout. */ }
    t.mock.timers.reset()
  }
})
