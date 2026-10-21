import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createUserRaycastOAuthRegistrations } from '../src/user-raycast-oauth-host.ts'

const identity = Object.freeze({
  installationId: 'legacy',
  extensionId: 'com_example_calendar',
  digest: 'a'.repeat(64),
})
const registration = Object.freeze({
  installationId: identity.installationId,
  extensionId: identity.extensionId,
  digest: identity.digest,
  providerId: 'calendar.oauth',
  endpoint: 'https://example.invalid/oauth/authorize',
  clientId: 'fake-client-id',
  redirectURI: 'http://127.0.0.1:38437/calendar/callback',
})
const query = Object.freeze({ providerId: registration.providerId, redirectMethod: 'web' })
const config = (rows: readonly object[]) => JSON.stringify(rows)

test('Host registration lookup returns a frozen independent registration for an exact current identity', () => {
  let currentChecks = 0
  const registry = createUserRaycastOAuthRegistrations(config([registration]))
  const result = registry.get(identity, query, () => { currentChecks += 1; return true })

  assert.deepEqual(result, {
    endpoint: registration.endpoint,
    clientId: registration.clientId,
    redirectURI: registration.redirectURI,
  })
  assert.equal(Object.isFrozen(result), true)
  assert.equal(currentChecks, 2)
  assert.throws(() => { (result as { clientId: string }).clientId = 'changed' }, TypeError)
  assert.equal(registry.get(identity, query, () => true)?.clientId, registration.clientId)
})

test('Host registration lookup admits only exact identity, provider, web redirect, and current-session state', () => {
  const registry = createUserRaycastOAuthRegistrations(config([registration]))
  const no = () => true
  assert.equal(registry.get({ ...identity, installationId: 'b'.repeat(64) }, query, no), undefined)
  assert.equal(registry.get({ ...identity, extensionId: 'com_example_mail' }, query, no), undefined)
  assert.equal(registry.get({ ...identity, digest: 'b'.repeat(64) }, query, no), undefined)
  assert.equal(registry.get(identity, { ...query, providerId: 'other.oauth' }, no), undefined)
  assert.equal(registry.get(identity, { ...query, redirectMethod: 'raycast' }, no), undefined)

  let checks = 0
  assert.equal(registry.get(identity, query, () => ++checks === 1), undefined)
  assert.equal(checks, 2)
  checks = 0
  assert.equal(registry.get(identity, query, () => { checks += 1; return false }), undefined)
  assert.equal(checks, 1)
  assert.equal(registry.get(identity, query, () => { throw new Error('stale session') }), undefined)
})

test('Host registration lookup accepts a loopback HTTP provider endpoint', () => {
  const loopback = { ...registration, endpoint: 'http://127.0.0.1:43210/oauth/authorize' }
  assert.deepEqual(
    createUserRaycastOAuthRegistrations(config([loopback])).get(identity, query, () => true),
    { endpoint: loopback.endpoint, clientId: registration.clientId, redirectURI: registration.redirectURI },
  )
})

test('malformed or invalid Host registration configuration disables the whole registry', () => {
  const invalidRows = [
    { ...registration, extra: 'unexpected' },
    { ...registration, installationId: 'bad-installation' },
    { ...registration, extensionId: 'Bad Extension' },
    { ...registration, digest: 'a'.repeat(63) },
    { ...registration, providerId: 'x'.repeat(129) },
    { ...registration, endpoint: 'http://example.invalid/oauth' },
    { ...registration, endpoint: 'http://localhost:43210/oauth' },
    { ...registration, endpoint: 'https://user@example.invalid/oauth' },
    { ...registration, clientId: '' },
    { ...registration, redirectURI: 'raycast://oauth' },
    { ...registration, redirectURI: 'http://127.0.0.1:0/callback' },
    { ...registration, redirectURI: 'http://localhost:38437/callback' },
  ]
  const invalidConfigs: Array<string | undefined> = [
    undefined,
    '{',
    JSON.stringify({ registrations: [registration] }),
    ' '.repeat(64 * 1024 + 1),
    config(Array.from({ length: 33 }, (_, index) => ({ ...registration, providerId: `provider-${index}` }))),
    ...invalidRows.map(row => config([registration, row])),
    config([registration, registration]),
  ]

  for (const raw of invalidConfigs) {
    assert.equal(createUserRaycastOAuthRegistrations(raw).get(identity, query, () => true), undefined)
  }
})

test('Host registration configuration accepts the documented 64 KiB limit', () => {
  const compact = config([registration])
  const raw = compact + ' '.repeat(64 * 1024 - Buffer.byteLength(compact))

  assert.equal(Buffer.byteLength(raw), 64 * 1024)
  assert.equal(createUserRaycastOAuthRegistrations(raw).get(identity, query, () => true)?.clientId, registration.clientId)
})

test('Host registrations separate pinned versions and accept all 32 bounded entries', () => {
  const entries = Array.from({ length: 32 }, (_, index) => ({ ...registration, digest: index.toString(16).padStart(64, '0'), clientId: `fake-client-${index}` }))
  const registry = createUserRaycastOAuthRegistrations(config(entries))
  entries.forEach((entry, index) => assert.equal(registry.get({ ...identity, digest: entry.digest }, query, () => true)?.clientId, `fake-client-${index}`))
})
