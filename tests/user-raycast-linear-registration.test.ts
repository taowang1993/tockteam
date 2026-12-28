import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bindLinearSearch, createUserRaycastOAuthRegistrations } from '../src/user-raycast-oauth-host.ts'
import { LINEAR_BUILD, LINEAR_SEARCH, LINEAR_VIEWS } from '../src/user-raycast-linear-package.ts'
import { createUserRaycastPkceRequest } from '../src/user-raycast-oauth.ts'
import { isUserRaycastAuthUrl } from '../src/user-raycast-contract.ts'

const origin = Object.freeze({ extensionId: 'linear', command: 'search-issues', digest: LINEAR_SEARCH.digest,
  sessionId: 'test', mode: 'view', launchType: 'userInitiated' } as const)
const row = Object.freeze({
  installationId: 'legacy', extensionId: origin.extensionId, digest: origin.digest, providerId: 'linear',
  endpoint: 'https://linear.app/oauth/authorize', clientId: 'b'.repeat(32), redirectURI: 'http://127.0.0.1:38437/linear/callback',
})
const live = () => true

test('only the separately reviewed user-initiated search can obtain the registered public ID', () => {
  const registry = createUserRaycastOAuthRegistrations(JSON.stringify([row]))
  let active = true
  const client = bindLinearSearch(origin, (source, query, current) => {
    assert.equal(source, origin)
    return registry.get({ ...source, installationId: 'legacy' }, query, current)
  }, () => active)!
  assert.equal(client.clientId, row.clientId)
  const request = createUserRaycastPkceRequest({ endpoint: row.endpoint, clientId: client.clientId, redirectURI: row.redirectURI, scope: 'read', extraParameters: { actor: 'user' } })
  assert.ok(isUserRaycastAuthUrl(request.toURL()))
  assert.ok(client.accepts(request.toURL(), live))
  for (const [key, value] of [['client_id', 'c'.repeat(32)], ['scope', 'read write'], ['actor', 'app'], ['redirect_uri', 'http://127.0.0.1:38438/linear/callback']] as const) {
    const url = new URL(request.toURL())
    url.searchParams.set(key, value)
    assert.equal(client.accepts(url.href, live), false)
  }
  active = false
  assert.equal(client.accepts(request.toURL(), () => active), false)
  for (const other of [{ ...origin, command: 'create-issue' }, { ...origin, extensionId: 'other' }, { ...origin, digest: LINEAR_BUILD.digest },
    { ...origin, mode: 'menu-bar' as const }, { ...origin, launchType: 'background' as const }]) {
    assert.equal(bindLinearSearch(other, () => assert.fail('unexpected registration lookup'), live), undefined)
  }
})

test('the corrected view package cannot inherit a prior registration', () => {
  const packages = [LINEAR_VIEWS.digest,
    '0a866591a9b758233b06abf5c23edfab221cd5d06aeff7f3b7bbcc416ef6bc07',
    'da4c951f6d0abe93a85f3ed6a46ca14087222956d68f23d988eb2f90441b3a30',
  ]
  const view = { ...origin, command: 'notifications' }
  for (const digest of packages) {
    const registry = createUserRaycastOAuthRegistrations(JSON.stringify([{ ...row, digest }]))
    const bind = (candidate: string) => bindLinearSearch({ ...view, digest: candidate },
      (source, query, current) => registry.get({ ...source, installationId: 'legacy' }, query, current), live)
    assert.ok(bind(digest))
    for (const other of packages) {
      if (other !== digest) assert.throws(() => bind(other), /registration/)
    }
  }
})

test('missing, mismatched or stale registrations cannot start or present sign-in', () => {
  assert.throws(() => bindLinearSearch(origin, undefined, live), /registration/)
  for (const change of [{ digest: LINEAR_BUILD.digest }, { installationId: 'a'.repeat(64) }, { extensionId: 'other' },
    { providerId: 'other' }, { endpoint: 'https://linear.oauth.raycast.com/authorize' }, { endpoint: row.endpoint + '?scope=write' },
    { redirectURI: 'http://127.0.0.1:38437/elsewhere' }, { clientId: 'client-secret-placeholder' }]) {
    const registry = createUserRaycastOAuthRegistrations(JSON.stringify([{ ...row, ...change }]))
    assert.throws(() => bindLinearSearch(origin, (source, query, current) =>
      registry.get({ ...source, installationId: 'legacy' }, query, current), live), /registration/)
  }
  const valid = { endpoint: row.endpoint, clientId: row.clientId, redirectURI: row.redirectURI }
  assert.throws(() => bindLinearSearch(origin, () => valid, () => false), /registration/)
  let current = valid
  const binding = bindLinearSearch(origin, () => current, live)!
  const request = createUserRaycastPkceRequest({ ...valid, scope: 'read', extraParameters: { actor: 'user' } })
  current = { ...valid, clientId: 'c'.repeat(32) }
  assert.equal(binding.accepts(request.toURL(), live), false)
})

test('each read-only Linear view requires the matching installation and package registration', () => {
  const registration = { ...row, digest: LINEAR_VIEWS.digest }
  const registry = createUserRaycastOAuthRegistrations(JSON.stringify([registration]))
  const request = createUserRaycastPkceRequest({ endpoint: row.endpoint, clientId: row.clientId,
    redirectURI: row.redirectURI, scope: 'read', extraParameters: { actor: 'user' } })
  const approved = { ...origin, digest: LINEAR_VIEWS.digest }
  for (const command of LINEAR_VIEWS.commands) {
    const view = { ...approved, command }
    const binding = bindLinearSearch(view, (source, query, current) =>
      registry.get({ ...source, installationId: 'legacy' }, query, current), live)
    assert.ok(binding, command)
    assert.equal(binding.clientId, row.clientId)
    assert.equal(binding.accepts(request.toURL(), live), true)
    const write = new URL(request.toURL())
    write.searchParams.set('scope', 'read write')
    assert.equal(binding.accepts(write.href, live), false)
    assert.equal(binding.accepts(request.toURL(), () => false), false)
    assert.throws(() => bindLinearSearch(view, () => undefined, live), /registration/)
    assert.throws(() => bindLinearSearch(view, (source, query, current) =>
      registry.get({ ...source, digest: LINEAR_SEARCH.digest, installationId: 'legacy' }, query, current), live), /registration/)
  }
  for (const other of [
    ...['unread-notifications', 'create-issue', 'create-project', 'create-issue-for-myself', 'quick-add-comment-to-issue',
      'favorites-extra'].map(command => ({ ...approved, command })),
    { ...approved, command: 'favorites', launchType: 'background' as const },
    { ...approved, command: 'favorites', mode: 'menu-bar' as const },
    { ...approved, command: 'favorites', extensionId: 'other' },
    { ...origin, command: 'favorites' },
  ]) {
    assert.equal(bindLinearSearch(other, () => assert.fail('unexpected registration lookup'), live), undefined)
  }
})
