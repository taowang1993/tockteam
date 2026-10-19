import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { snapshotUserRaycastOAuthCredentialRequest, snapshotUserRaycastOAuthCredentialResult, snapshotUserRaycastStoredOAuthTokens } from '../src/user-raycast-oauth-credential-contract.ts'
import { createUserRaycastOAuthCredentialSession, type UserRaycastOAuthCredentialStore } from '../src/user-raycast-oauth-credential-session.ts'
import { createUserRaycastReadChannel } from '../src/user-raycast-read.ts'
import type { UserRaycastStoredOAuthTokens } from '../src/user-raycast-oauth-credentials.ts'
import type { UserRaycastOAuthCredentialRequest } from '../src/user-raycast-oauth-credential-contract.ts'
import type { UserRaycastOAuthTokenValues } from '../src/user-raycast-oauth-tokens.ts'

const identity = { extensionId: 'channel-extension', sessionId: 'channel-session' }
const secret = 'private-token-value'
const tokenValues = (): UserRaycastOAuthTokenValues => ({ accessToken: 'access-α', refreshToken: 'refresh', idToken: 'id', expiresIn: 3600, scope: 'calendar.read calendar.write' })
const stored = (values: UserRaycastOAuthTokenValues = tokenValues(), updatedAt = 1234): UserRaycastStoredOAuthTokens => ({ values, updatedAt })
const errorMessage = (value: unknown): string => value instanceof Error ? value.message : String(value)

function fixture(t: TestContext, options: { revision?: () => number; current?: () => boolean; timeoutMs?: number; stores?: Map<string, UserRaycastOAuthCredentialStore> } = {}) {
  let revision = 7
  const frames: object[] = [], stores = options.stores ?? new Map<string, UserRaycastOAuthCredentialStore>(), values = new Map<string, UserRaycastStoredOAuthTokens>()
  if (!options.stores) for (const providerId of ['provider-a', 'provider-b']) stores.set(providerId, {
      get: () => values.get(providerId),
      set: next => { values.set(providerId, stored(Object.freeze({ ...next }), 1234)) },
      remove: () => { values.delete(providerId) },
    })
  let session!: ReturnType<typeof createUserRaycastOAuthCredentialSession>
  const channel = createUserRaycastReadChannel(identityWithRevision(), frame => {
    frames.push(frame)
    const item = frame as Record<string, unknown>
    if (item.type === 'oauth-credentials' || item.type === 'oauth-cancel') session.receive(item)
  }, {
    channel: 'oauth', label: 'OAuth credentials', ...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }),
    isRequest: (value: unknown): value is UserRaycastOAuthCredentialRequest => snapshotUserRaycastOAuthCredentialRequest(value) !== undefined,
    snapshot: snapshotUserRaycastOAuthCredentialResult,
  })
  function identityWithRevision() { return { ...identity, revision: options.revision ?? (() => revision) } }
  session = createUserRaycastOAuthCredentialSession({
    ...identity, revision: options.revision ?? (() => revision), current: options.current ?? (() => true),
    store: (providerId, current) => { if (!current()) throw Error('stale'); const value = stores.get(providerId); if (!value) throw Error('unknown'); return value },
    send: frame => { frames.push(frame); channel.receive(frame) },
  })
  t.after(() => channel.close())
  const result = (index: number, extra: object = {}) => {
    const sent = frames.filter(frame => (frame as { type?: string }).type === 'oauth-credentials')[index] as Record<string, unknown>
    return { type: 'oauth-result', extensionId: identity.extensionId, sessionId: identity.sessionId, revision: sent.revision, requestId: sent.requestId, succeeded: true, result: null, ...extra }
  }
  return { channel, session, frames, stores, values, result, setRevision: (next: number) => { revision = next } }
}

test('OAuth requests and stored results are complete immutable snapshots with canonical token values', () => {
  const input = { kind: 'set', providerId: 'provider-a', tokens: { access_token: 'access-α', refresh_token: 'refresh', id_token: 'id', expires_in: 3600, scope: ['calendar.read', 'calendar.write'] } }
  const request = snapshotUserRaycastOAuthCredentialRequest(input)!
  assert.deepEqual(request, { kind: 'set', providerId: 'provider-a', tokens: tokenValues() })
  assert.ok(Object.isFrozen(request) && Object.isFrozen(request.tokens))
  input.tokens.scope[0] = 'mutated'
  assert.equal(request.tokens.scope, 'calendar.read calendar.write')

  const snapshot = snapshotUserRaycastStoredOAuthTokens({ values: tokenValues(), updatedAt: 1234 })!
  assert.deepEqual(snapshot, stored())
  assert.ok(Object.isFrozen(snapshot) && Object.isFrozen(snapshot.values))
  const result = snapshotUserRaycastOAuthCredentialResult({ kind: 'get', providerId: 'provider-a' }, snapshot)
  assert.deepEqual(result, snapshot)
  assert.notEqual(result, snapshot)
  assert.equal(snapshotUserRaycastOAuthCredentialResult({ kind: 'remove', providerId: 'provider-a' }, null), null)
  assert.equal(snapshotUserRaycastOAuthCredentialResult({ kind: 'set', providerId: 'provider-a', tokens: tokenValues() }, stored()), undefined)
})

test('OAuth snapshot boundaries reject accessors, proxies, malformed tokens, invalid timestamps, and foreign metadata without invoking getters', () => {
  let getterCalls = 0
  const accessor = Object.defineProperty({}, 'providerId', { enumerable: true, get() { getterCalls++; throw Error(secret) } })
  const throwingProxy = new Proxy({}, { ownKeys() { throw Error(secret) } })
  for (const request of [accessor, throwingProxy, null, [], { kind: 'get', providerId: '' }, { kind: 'remove', providerId: 'bad\nprovider' }, { kind: 'get', providerId: 'p'.repeat(129) }, { kind: 'get', providerId: 'provider-a', extra: true },
    { kind: 'set', providerId: 'provider-a', tokens: { accessToken: '', scope: 'read' } },
    { kind: 'set', providerId: 'provider-a', tokens: { accessToken: 'x'.repeat(8193) } },
    { kind: 'set', providerId: 'provider-a', tokens: { accessToken: 'x', scope: Array.from({ length: 257 }, () => 'read') } },
    { kind: 'set', providerId: 'provider-a', tokens: { accessToken: secret, expiresIn: Infinity } },
    { kind: 'set', providerId: 'provider-a', tokens: { accessToken: secret, refreshToken: secret, access_token: 'duplicate' } }]) {
    assert.equal(snapshotUserRaycastOAuthCredentialRequest(request), undefined)
  }
  assert.equal(snapshotUserRaycastStoredOAuthTokens({ values: tokenValues(), updatedAt: 1.5 }), undefined)
  assert.equal(snapshotUserRaycastStoredOAuthTokens({ values: { ...tokenValues(), tokenType: 'Bearer' }, updatedAt: 1234 }), undefined)
  assert.equal(snapshotUserRaycastStoredOAuthTokens({ values: tokenValues(), updatedAt: Number.MAX_SAFE_INTEGER + 1 }), undefined)
  assert.equal(getterCalls, 0)
})

test('private OAuth reads, writes, and removals reach only the named provider and preserve a fresh result snapshot', async t => {
  const f = fixture(t), providerA = f.stores.get('provider-a')!, providerB = f.stores.get('provider-b')!
  providerA.set(tokenValues()); providerB.set({ accessToken: 'other-provider-secret' })
  const first = f.channel.lookup({ kind: 'get', providerId: 'provider-a' })
  const got = await first as UserRaycastStoredOAuthTokens
  assert.deepEqual(got, stored())
  assert.ok(Object.isFrozen(got) && Object.isFrozen(got.values))
  const writing = f.channel.lookup({ kind: 'set', providerId: 'provider-a', tokens: { accessToken: 'replacement', scope: 'read write' } })
  assert.equal(await writing, null)
  assert.deepEqual(await f.channel.lookup({ kind: 'get', providerId: 'provider-a' }), stored({ accessToken: 'replacement', scope: 'read write' }))
  assert.deepEqual(await f.channel.lookup({ kind: 'get', providerId: 'provider-b' }), stored({ accessToken: 'other-provider-secret' }))
  assert.equal(await f.channel.lookup({ kind: 'remove', providerId: 'provider-a' }), null)
  assert.equal(await f.channel.lookup({ kind: 'get', providerId: 'provider-a' }), null)
  assert.equal(f.frames.filter(frame => (frame as { type?: string }).type === 'oauth-credentials').length, 6)
})

test('OAuth session rejects foreign, future, replayed, and malformed frames before store access, then accepts the next valid sequence', t => {
  let revision = 4, calls = 0
  const sent: object[] = [], session = createUserRaycastOAuthCredentialSession({
    ...identity, revision: () => revision, current: () => true,
    store: () => { calls++; return { get: () => undefined, set() {}, remove() {} } }, send: frame => sent.push(frame),
  })
  const frame = (overrides: object = {}) => ({ type: 'oauth-credentials', ...identity, revision, requestId: 'oauth-1', request: { kind: 'get', providerId: 'provider-a' }, ...overrides })
  for (const bad of [
    frame({ extensionId: 'foreign' }), frame({ sessionId: 'foreign' }), frame({ revision: revision + 1 }), frame({ requestId: 'oauth-2' }),
    frame({ requestId: 'oauth-01' }), frame({ extra: true }),
    { type: 'oauth-cancel', ...identity, revision, requestId: 'oauth-1' },
  ]) assert.throws(() => session.receive(bad), /Unowned/)
  assert.throws(() => session.receive(frame({ request: { kind: 'set', providerId: 'provider-a', tokens: { accessToken: 'bad', expiresIn: NaN } } })), /Invalid/)
  assert.equal(calls, 0)
  assert.equal(session.receive(frame()), true)
  assert.equal(calls, 1)
  assert.equal((sent[0] as { succeeded: boolean }).succeeded, true)
  revision++
  assert.throws(() => session.receive(frame({ requestId: 'oauth-1' })), /Unowned/)
  assert.throws(() => session.receive({ type: 'oauth-cancel', ...identity, revision, requestId: 'oauth-9' }), /Unowned/)
  assert.equal(calls, 1)
})

test('OAuth store failures and stale approvals return only generic failures and leave the sequence usable', async t => {
  let current = true
  const stores = new Map<string, UserRaycastOAuthCredentialStore>([['provider-a', {
    get: () => { throw Error(`backend failure ${secret}`) }, set: () => { throw Error(`backend failure ${secret}`) }, remove: () => { throw Error(`backend failure ${secret}`) },
  }], ['provider-b', {
    get: () => stored({ accessToken: 'available' }), set() {}, remove() {},
  }]])
  const f = fixture(t, { current: () => current, stores })
  const failedGet = f.channel.lookup({ kind: 'get', providerId: 'provider-a' })
  await assert.rejects(failedGet, error => error instanceof Error && error.message === 'OAuth credentials are unavailable' && !error.message.includes(secret))
  const failure = f.frames.find(frame => (frame as { type?: string }).type === 'oauth-result') as Record<string, unknown>
  assert.deepEqual(failure, { type: 'oauth-result', ...identity, revision: 7, requestId: 'oauth-1', succeeded: false, message: 'OAuth credentials are unavailable' })

  current = false
  const stale = f.channel.lookup({ kind: 'remove', providerId: 'provider-a' })
  await assert.rejects(stale, /OAuth credentials are unavailable/)
  current = true
  const next = f.channel.lookup({ kind: 'get', providerId: 'provider-b' })
  assert.deepEqual(await next, stored({ accessToken: 'available' }))
  assert.deepEqual(f.frames.filter(frame => (frame as { type?: string }).type === 'oauth-credentials').map(frame => (frame as { requestId: string }).requestId), ['oauth-1', 'oauth-2', 'oauth-3'])
})

test('OAuth synchronous commits survive cancellation, reject reentrant receives, and ignore late results after abort, deadline, or close', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let session!: ReturnType<typeof createUserRaycastOAuthCredentialSession>, reentrantRejected = false, answerRequests = true
  const sent: object[] = [], values = new Map<string, UserRaycastStoredOAuthTokens>()
  const channel = createUserRaycastReadChannel({ ...identity, revision: () => 2 }, frame => { sent.push(frame); if (answerRequests && (frame as { type?: string }).type === 'oauth-credentials') session.receive(frame) }, {
    channel: 'oauth', label: 'OAuth credentials', timeoutMs: 25,
    isRequest: (value: unknown): value is UserRaycastOAuthCredentialRequest => snapshotUserRaycastOAuthCredentialRequest(value) !== undefined,
    snapshot: snapshotUserRaycastOAuthCredentialResult,
  })
  session = createUserRaycastOAuthCredentialSession({ ...identity, revision: () => 2, current: () => true, store: providerId => ({
    get: () => values.get(providerId),
    set: tokens => {
      values.set(providerId, stored(Object.freeze({ ...tokens }), 4321))
      try { session.receive({ type: 'oauth-credentials', ...identity, revision: 2, requestId: 'oauth-2', request: { kind: 'get', providerId } }) }
      catch { reentrantRejected = true }
      session.receive({ type: 'oauth-cancel', ...identity, revision: 2, requestId: 'oauth-1' })
    }, remove: () => { values.delete(providerId) },
  }), send: frame => { sent.push(frame); channel.receive(frame) } })
  t.after(() => { channel.close(); t.mock.timers.reset() })

  const committed = channel.lookup({ kind: 'set', providerId: 'provider-a', tokens: { accessToken: 'committed' } })
  assert.equal(await committed, null)
  assert.equal(values.get('provider-a')?.values.accessToken, 'committed')
  assert.equal(reentrantRejected, true)
  assert.equal((sent.find(frame => (frame as { type?: string }).type === 'oauth-result') as { succeeded: boolean }).succeeded, true)

  answerRequests = false
  const abortController = new AbortController(), aborted = channel.lookup({ kind: 'get', providerId: 'provider-a' }, abortController.signal).catch(error => error)
  abortController.abort()
  assert.match(errorMessage(await aborted), /no longer current/)
  const timed = channel.lookup({ kind: 'get', providerId: 'provider-a' }).catch(error => error)
  t.mock.timers.tick(25)
  assert.match(errorMessage(await timed), /timed out/)
  const closed = channel.lookup({ kind: 'get', providerId: 'provider-a' }).catch(error => error)
  const request = sent.filter(frame => (frame as { type?: string }).type === 'oauth-credentials').at(-1) as Record<string, unknown>
  channel.close()
  assert.match(errorMessage(await closed), /closed/)
  const late = { type: 'oauth-result', ...identity, revision: request.revision, requestId: request.requestId, succeeded: true, result: stored({ accessToken: secret }) }
  assert.equal(channel.receive(late), true)
  assert.equal(values.get('provider-a')?.values.accessToken, 'committed')
})
