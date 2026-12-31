import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { UserRaycastManager } from '../../src/user-raycast-manager.ts'
import { LINEAR_COMMANDS, linearActionScope } from '../../src/user-raycast-linear-package.ts'
// @ts-expect-error These static queries are embedded in the generated commands.
import { documents } from '../../scripts/linear-operations.mjs'

const registration = {
  endpoint: 'https://linear.app/oauth/authorize',
  clientId: 'c'.repeat(32),
  redirectURI: 'http://127.0.0.1:38437/linear/callback',
}
type ManagerOptions = ConstructorParameters<typeof UserRaycastManager>[0]

// Replace fetch only in the disposable worker. No changes to approved files,
// callback validation, credential handling or the host's real sign-out code.
export function fakeLinearProvider(runtime: string, example: unknown, names: string[]) {
  const file = join(runtime, 'child.mjs')
  const events = join(runtime, 'operations')
  const worker = `
import { appendFileSync as recordLinearFixture } from 'node:fs'
{
  const command = process.env.TOCKTEAM_USER_RAYCAST_COMMAND
  if (!${JSON.stringify(names)}.includes(command)) throw Error('Expected a first-party action')
  const data = ${JSON.stringify(example)}
  const record = kind => recordLinearFixture(${JSON.stringify(events)}, command + ' ' + kind + '\\n')
  let revoked = false
  globalThis.fetch = async (url, init) => {
    if (init.method !== 'POST') throw Error('Network disabled')
    if (url === 'https://api.linear.app/oauth/token') {
      if (init.body.get('code') !== 'fixture-only' || init.body.get('client_id') !== 'c'.repeat(32)
        || !init.body.get('code_verifier')) throw Error('Unexpected fixture request')
      record('token')
      return Response.json({ access_token: 'fixture-access', refresh_token: 'fixture-refresh', expires_in: 7200,
        scope: process.env.TOCKTEAM_LINEAR_ACTION_SCOPE.split(',').join(' ') })
    }
    if (url === 'https://api.linear.app/oauth/revoke') {
      const hint = init.body.get('token_type_hint')
      if (!['refresh_token', 'access_token'].includes(hint)) throw Error('Invalid token type')
      if (init.body.get('token') !== (hint === 'refresh_token' ? 'fixture-refresh' : 'fixture-access')) {
        throw Error('Unexpected token to revoke')
      }
      revoked = true
      record(hint)
      return new Response(null, { status: hint === 'refresh_token' ? 200 : 401 })
    }
    if (url !== 'https://api.linear.app/graphql' || new Headers(init.headers).get('authorization') !== 'Bearer fixture-access') {
      throw Error('Network disabled')
    }
    const { query } = JSON.parse(init.body)
    if (query === 'query { viewer { id } }') {
      record(revoked ? 'denied' : 'active')
      return revoked ? Response.json({ errors: [{ extensions: { type: 'authentication error' } }] }, { status: 401 })
        : Response.json({ data: { viewer: { id: 'fixture-viewer' } } })
    }
    if (revoked) throw Error('Access already ended')
    const kind = Object.entries(${JSON.stringify(documents)}).find(([, doc]) => query === doc)?.[0]
    if (!kind) throw Error('Unexpected request')
    record(kind)
    return Response.json({ data })
  }
}
`
  writeFileSync(file, worker + '\n' + readFileSync(file, 'utf8'))
  const options: Pick<ManagerOptions, 'oauthRegistration' | 'presentOAuth'> = {
    oauthRegistration: (origin, query) => names.includes(origin.command) && origin.digest === LINEAR_COMMANDS.digest
      && query.providerId === 'linear-actions' ? registration : undefined,
    presentOAuth: async (_owner, query, current, signal) => {
      assert.ok(current() && !signal.aborted)
      const { command, mode, extensionId, digest } = query.origin
      const url = new URL(query.url)
      assert.equal(query.providerId, 'linear-actions')
      assert.equal(url.origin + url.pathname, registration.endpoint)
      assert.equal(url.searchParams.get('scope'), linearActionScope(extensionId, digest, command, mode))
      assert.equal(url.searchParams.get('redirect_uri'), registration.redirectURI)
      const callback = new URL(registration.redirectURI)
      callback.searchParams.set('code', 'fixture-only')
      callback.searchParams.set('state', url.searchParams.get('state')!)
      const response = await fetch(callback, { redirect: 'error', signal: AbortSignal.any([signal, AbortSignal.timeout(3500)]) })
      assert.equal(response.status, 200)
      await response.text()
    },
  }
  function verify(name: string) {
    const requests = readFileSync(events, 'utf8').trim().split('\n').filter(line => line.startsWith(name + ' ')).map(line => line.split(' ')[1]!)
    assert.deepEqual(requests.filter(key => ['token', 'active', 'refresh_token', 'access_token', 'denied'].includes(key)),
      ['token', 'active', 'refresh_token', 'access_token', 'denied'])
    assert.deepEqual(requests.slice(0, 2), ['token', 'active'])
    assert.deepEqual(requests.slice(-3), ['refresh_token', 'access_token', 'denied'])
    const mutations = requests.filter(key => ['issueCreate', 'projectCreate', 'commentCreate', 'mark'].includes(key))
    const expected = name === 'create-project' ? 'projectCreate' : name === 'unread-notifications' ? 'mark'
      : name === 'quick-add-comment-to-issue' ? 'commentCreate' : 'issueCreate'
    assert.deepEqual(mutations, [expected])
  }
  return { options, verify }
}
