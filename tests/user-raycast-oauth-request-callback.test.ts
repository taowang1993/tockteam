import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { request as httpRequest, createServer, type Server } from 'node:http'
import { test } from 'node:test'
import {
  authorizeUserRaycastPkceRequest,
  createUserRaycastPkceRequest,
  type UserRaycastPkceRequest,
} from '../src/user-raycast-oauth.ts'

const endpoint = 'https://oauth.example.test/authorize?tenant=demo'

async function freePort(): Promise<number> {
  const server = createServer()
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => { server.off('error', reject); resolve() })
  })
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const port = address.port
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
  return port
}

async function closeServer(server: Server): Promise<void> {
  if (!server.listening) return
  server.closeAllConnections()
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
}

function listen(server: Server, port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => { server.off('error', reject); resolve() })
  })
}

function send(url: string, options: { method?: string; host?: string } = {}): Promise<number> {
  const target = new URL(url)
  return sendRaw(Number(target.port), `${target.pathname}${target.search}`, options)
}

function sendRaw(port: number, path: string, options: { method?: string; host?: string } = {}): Promise<number> {
  return new Promise((resolve, reject) => {
    const request = httpRequest({
      host: '127.0.0.1', port, path,
      method: options.method ?? 'GET', headers: options.host ? { host: options.host } : undefined,
    }, response => {
      response.resume()
      response.once('end', () => resolve(response.statusCode ?? 0))
    })
    request.once('error', reject)
    request.end()
  })
}

function makeRequest(port: number, extraParameters?: Record<string, string>): UserRaycastPkceRequest {
  return createUserRaycastPkceRequest({
    endpoint, clientId: 'example-client', scope: 'read write', extraParameters,
    redirectURI: `http://127.0.0.1:${port}/custom/callback`,
  })
}

async function completeFromUrl(url: string, code = 'authorization-code'): Promise<void> {
  const authorize = new URL(url)
  const redirect = new URL(authorize.searchParams.get('redirect_uri')!)
  redirect.searchParams.set('state', authorize.searchParams.get('state')!)
  redirect.searchParams.set('code', code)
  assert.equal(await send(redirect.href), 200)
}

async function assertPortCanBeRebound(port: number): Promise<void> {
  const server = createServer()
  try { await listen(server, port) } finally { await closeServer(server) }
}

test('creates a frozen request with an S256 challenge, configured scope, and provider parameters', async () => {
  const port = await freePort()
  const request = makeRequest(port, { actor: 'user', prompt: 'consent' })
  const url = new URL(request.toURL())

  assert.ok(Object.isFrozen(request))
  assert.equal(request.redirectURI, `http://127.0.0.1:${port}/custom/callback`)
  assert.equal(url.origin, 'https://oauth.example.test')
  assert.equal(url.searchParams.get('tenant'), 'demo')
  assert.equal(url.searchParams.get('client_id'), 'example-client')
  assert.equal(url.searchParams.get('scope'), 'read write')
  assert.equal(url.searchParams.get('actor'), 'user')
  assert.equal(url.searchParams.get('prompt'), 'consent')
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256')
  assert.equal(url.searchParams.get('code_challenge'), createHash('sha256').update(request.codeVerifier).digest('base64url'))
  assert.equal(url.searchParams.get('state'), request.state)
  assert.equal(url.searchParams.get('redirect_uri'), request.redirectURI)
  await assertPortCanBeRebound(port)
})

test('keeps its authorization URL independent from caller mutations and starts no listener at creation', async () => {
  const port = await freePort()
  const extraParameters = { prompt: 'consent' }
  const options = { endpoint, clientId: 'example-client', scope: 'read', extraParameters, redirectURI: `http://127.0.0.1:${port}/oauth/return` }
  const request = createUserRaycastPkceRequest(options)
  const before = request.toURL()
  extraParameters.prompt = 'login'
  options.scope = 'write'

  assert.equal(request.toURL(), before)
  assert.equal(new URL(request.toURL()).searchParams.get('prompt'), 'consent')
  assert.equal(new URL(request.toURL()).searchParams.get('scope'), 'read')
  await assertPortCanBeRebound(port)
})

test('allows safe URL customization while preserving the exact issued OAuth fields', async () => {
  const port = await freePort()
  const request = makeRequest(port)
  let offered = ''
  const resultPromise = authorizeUserRaycastPkceRequest(request, {
    url: ` ${request.toURL()}&ui_locales=en `,
    onAuthorizeUrl: async url => { offered = url; await completeFromUrl(url) },
    timeoutMs: 1000,
  })
  const result = await resultPromise
  const offeredUrl = new URL(offered)
  assert.equal(offered, `${request.toURL()}&ui_locales=en`)
  assert.equal(offeredUrl.searchParams.get('ui_locales'), 'en')
  assert.equal(offeredUrl.searchParams.get('state'), request.state)
  assert.equal(offeredUrl.searchParams.get('client_id'), request.clientId)
  assert.equal(result.code, 'authorization-code')
  assert.equal(result.codeVerifier, request.codeVerifier)
  assert.equal(result.redirectURI, request.redirectURI)
})

test('does not reread a custom authorization URL after callback binding begins', async () => {
  const port = await freePort()
  const request = makeRequest(port)
  const safeUrl = `${request.toURL()}&ui_locales=en`
  const options: { onAuthorizeUrl: (url: string) => void; url: string } = {
    url: safeUrl,
    onAuthorizeUrl: () => {},
  }
  let offered = ''
  options.onAuthorizeUrl = url => { offered = url; throw new Error('captured offered URL') }

  const pending = authorizeUserRaycastPkceRequest(request, options)
  options.url = 'https://attacker.example.test/collect'
  await assert.rejects(pending, /captured offered URL/)

  assert.equal(offered, safeUrl)
  await assertPortCanBeRebound(port)
})

test('rejects customized URLs that change reserved fields, duplicate them, or change origin or path', async () => {
  const port = await freePort()
  const request = makeRequest(port)
  const original = new URL(request.toURL())
  const invalidUrls = [
    `${request.toURL()}#`,
    `${request.toURL()}&state=forged`,
    `${request.toURL()}&state=${encodeURIComponent(request.state)}`,
    'https://other.example.test/authorize',
    'https://oauth.example.test/other-path',
  ]
  for (const url of invalidUrls) {
    let offered = false
    await assert.rejects(authorizeUserRaycastPkceRequest(request, { url, timeoutMs: 1000, onAuthorizeUrl: () => { offered = true; throw Error('Invalid URL was offered') } }), /Invalid OAuth authorization request/)
    assert.equal(offered, false)
  }
  assert.equal(new URL(request.toURL()).searchParams.get('state'), original.searchParams.get('state'))
  await assertPortCanBeRebound(port)
})

test('accepts only an issued request and allows an issued request to authorize once', async () => {
  const port = await freePort()
  const request = makeRequest(port)
  const result = await authorizeUserRaycastPkceRequest(request, { onAuthorizeUrl: completeFromUrl, timeoutMs: 1000 })
  assert.equal(result.code, 'authorization-code')
  await assert.rejects(authorizeUserRaycastPkceRequest(request, { onAuthorizeUrl: () => {} }), /no longer current/)
  await assert.rejects(authorizeUserRaycastPkceRequest({ ...request }, { onAuthorizeUrl: () => {} }), /no longer current/)
  await assertPortCanBeRebound(port)
})

test('a callback cannot complete sign-in before URL presentation succeeds', async () => {
  const port = await freePort(), request = makeRequest(port)
  await assert.rejects(authorizeUserRaycastPkceRequest(request, {
    timeoutMs: 1000,
    onAuthorizeUrl: async url => { await completeFromUrl(url); throw Error('Presentation was declined') },
  }), /Presentation was declined/u)
  await assertPortCanBeRebound(port)
})

for (const mode of ['timeout', 'cancel'] as const) test('a received callback still respects '+mode+' while presentation is pending', async () => {
  const port = await freePort(), request = makeRequest(port), hold = Promise.withResolvers<void>(), controller = new AbortController()
  try {
    await assert.rejects(authorizeUserRaycastPkceRequest(request, {
      timeoutMs: 30, signal: controller.signal,
      onAuthorizeUrl: async url => { await completeFromUrl(url); if (mode === 'cancel') controller.abort(); await hold.promise },
    }), mode === 'cancel' ? /was canceled/u : /timed out/u)
    await assertPortCanBeRebound(port)
  } finally { hold.resolve() }
})

test('ignores wrong method, host, path, and state, then rejects ambiguous or unsafe callback values', async t => {
  const port = await freePort()
  const request = makeRequest(port)
  let redirect = ''
  const controller = new AbortController()
  const pending = authorizeUserRaycastPkceRequest(request, {
    onAuthorizeUrl: url => { redirect = new URL(url).searchParams.get('redirect_uri')! },
    signal: controller.signal, timeoutMs: 2000,
  })
  t.after(async () => { controller.abort(); await pending.catch(() => {}) })
  try {
    const deadline = Date.now() + 1000
    while (!redirect && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 1))
    assert.ok(redirect, 'authorization URL should be offered promptly')
    const callback = new URL(redirect)
    const state = request.state
    const callbackWith = (query: string, path = callback.pathname) => `http://127.0.0.1:${port}${path}?${query}`
    assert.equal(await sendRaw(port, `/wrong/../custom/callback?state=${state}&code=x`), 404)
    assert.equal(await sendRaw(port, `/custom/callback?state=${state}&code=x#`), 404)
    assert.equal(await send(callbackWith(`state=${state}&code=x`), { method: 'POST' }), 404)
    assert.equal(await send(callbackWith(`state=${state}&code=x`), { host: `localhost:${port}` }), 404)
    assert.equal(await send(callbackWith(`state=${state}&code=x`, '/wrong/path')), 404)
    assert.equal(await send(callbackWith('state=wrong&code=x')), 400)
    assert.equal(await send(callbackWith(`state=${state}&state=${state}&code=x`)), 404)
    assert.equal(await send(callbackWith(`state=${state}&code=x&code=y`)), 400)
    assert.equal(await send(callbackWith(`state=${state}&error=access_denied&code=x`)), 400)
    assert.equal(await send(callbackWith(`state=${state}&code=${'x'.repeat(2049)}`)), 400)
    assert.equal(await send(callbackWith(`state=${state}&code=%00`)), 400)
    assert.equal(await send(callbackWith(`state=${state}&code=accepted`)), 200)
    assert.equal((await pending).code, 'accepted')
  } finally {
    controller.abort()
    await pending.catch(() => {})
  }
  await assertPortCanBeRebound(port)
})

test('completes sign-in at an independently registered double-slash callback', async t => {
  const port = await freePort()
  t.after(() => assertPortCanBeRebound(port))
  const redirectURI = 'http://127.0.0.1:' + port + '//'
  const request = createUserRaycastPkceRequest({ endpoint, clientId: 'example-client', scope: 'read', redirectURI })
  const result = await authorizeUserRaycastPkceRequest(request, {
    timeoutMs: 2000,
    onAuthorizeUrl: async url => {
      assert.equal(new URL(url).searchParams.get('redirect_uri'), redirectURI)
      assert.equal(await sendRaw(port, '/?state=' + request.state + '&code=wrong-path'), 404)
      await completeFromUrl(url, 'double-slash-code')
    },
  })
  assert.deepEqual(result, { code: 'double-slash-code', codeVerifier: request.codeVerifier, redirectURI })
})

test('treats a provider denial as cancellation and releases the callback port', async () => {
  const port = await freePort()
  const request = makeRequest(port)
  await assert.rejects(authorizeUserRaycastPkceRequest(request, {
    onAuthorizeUrl: async url => {
      const callback = new URL(new URL(url).searchParams.get('redirect_uri')!)
      callback.searchParams.set('state', request.state)
      callback.searchParams.set('error', 'access_denied')
      assert.equal(await send(callback.href), 200)
    }, timeoutMs: 1000,
  }), /canceled/)
  await assertPortCanBeRebound(port)
})

test('releases the callback listener after caller cancellation, timeout, or URL callback failure', async t => {
  for (const mode of ['abort', 'timeout', 'callback-error'] as const) {
    await t.test(mode, async () => {
      const port = await freePort()
      const request = makeRequest(port)
      const controller = new AbortController()
      const onAuthorizeUrl = mode === 'abort'
        ? () => { controller.abort() }
        : mode === 'callback-error'
          ? () => { throw new Error('caller callback failed') }
          : () => {}
      await assert.rejects(authorizeUserRaycastPkceRequest(request, {
        onAuthorizeUrl, signal: controller.signal, timeoutMs: mode === 'timeout' ? 5 : 1000,
      }))
      await assertPortCanBeRebound(port)
    })
  }
})

test('leaves an occupied callback port untouched and never offers an authorization URL', async () => {
  const port = await freePort()
  const existing = createServer((_request, response) => response.end('existing listener'))
  try {
    await listen(existing, port)
    const request = makeRequest(port)
    let offered = false
    await assert.rejects(authorizeUserRaycastPkceRequest(request, { onAuthorizeUrl: () => { offered = true } }))
    assert.equal(offered, false)
    const status = await send(`http://127.0.0.1:${port}/health`)
    assert.equal(status, 200)
  } finally {
    await closeServer(existing)
  }
  await assertPortCanBeRebound(port)
})

test('rejects malformed request and authorization options without invoking accessors', async () => {
  const port = await freePort()
  let getterCalls = 0
  const accessorOptions = Object.defineProperty({ endpoint, clientId: 'example-client', scope: '', redirectURI: `http://127.0.0.1:${port}/callback` }, 'extraParameters', {
    enumerable: true, get() { getterCalls++; throw new Error('must not run') },
  })
  assert.throws(() => createUserRaycastPkceRequest(accessorOptions), /Invalid OAuth authorization request/)
  assert.equal(getterCalls, 0)

  const request = makeRequest(port)
  let urlGetterCalls = 0
  const options = Object.defineProperty({ onAuthorizeUrl: () => {} }, 'url', {
    enumerable: true, get() { urlGetterCalls++; throw new Error('must not run') },
  })
  await assert.rejects(authorizeUserRaycastPkceRequest(request, options), /Invalid OAuth authorization request/)
  assert.equal(urlGetterCalls, 0)
  await assert.rejects(authorizeUserRaycastPkceRequest(request, { onAuthorizeUrl: () => {}, timeoutMs: 300_001 }), /Invalid OAuth (?:sign-in options|authorization request)/)
  await assertPortCanBeRebound(port)
})

test('rejects unsafe, malformed, and oversized request inputs before binding a callback', async () => {
  const port = await freePort()
  const base = { endpoint, clientId: 'example-client', scope: 'read', redirectURI: `http://127.0.0.1:${port}/callback` }
  const invalid: Array<[string, Record<string, unknown>]> = [
    ['external HTTP endpoint', { ...base, endpoint: 'http://oauth.example.test/authorize' }],
    ['endpoint credentials', { ...base, endpoint: 'https://user:pass@oauth.example.test/authorize' }],
    ['endpoint fragment', { ...base, endpoint: 'https://oauth.example.test/authorize#fragment' }],
    ['empty endpoint fragment', { ...base, endpoint: 'https://oauth.example.test/authorize#' }],
    ['callback external host', { ...base, redirectURI: `http://localhost:${port}/callback` }],
    ['callback HTTPS scheme', { ...base, redirectURI: `https://127.0.0.1:${port}/callback` }],
    ['callback query', { ...base, redirectURI: `http://127.0.0.1:${port}/callback?next=elsewhere` }],
    ['callback fragment', { ...base, redirectURI: `http://127.0.0.1:${port}/callback#fragment` }],
    ['empty callback fragment', { ...base, redirectURI: `http://127.0.0.1:${port}/callback#` }],
    ['empty callback query', { ...base, redirectURI: `http://127.0.0.1:${port}/callback?` }],
    ['callback zero port', { ...base, redirectURI: 'http://127.0.0.1:0/callback' }],
    ['missing client ID', { ...base, clientId: undefined }],
    ['empty client ID', { ...base, clientId: '' }],
    ['oversized client ID', { ...base, clientId: 'x'.repeat(1025) }],
    ['missing scope', { ...base, scope: undefined }],
    ['oversized scope', { ...base, scope: 'x'.repeat(2049) }],
    ['reserved extra parameter', { ...base, extraParameters: { state: 'forged' } }],
    ['oversized extra parameter', { ...base, extraParameters: { prompt: 'x'.repeat(2049) } }],
    ['too many extra parameters', { ...base, extraParameters: Object.fromEntries(Array.from({ length: 33 }, (_, i) => [`x${i}`, 'v'])) }],
    ['control character in extra parameter', { ...base, extraParameters: { prompt: 'bad\u0000value' } }],
  ]
  for (const [label, options] of invalid) {
    assert.throws(() => createUserRaycastPkceRequest(options as never), /Invalid OAuth authorization request/, label)
  }

  const hostile = new Proxy(base, { ownKeys() { throw new Error('sensitive proxy failure') } })
  assert.throws(() => createUserRaycastPkceRequest(hostile), error => {
    assert.match(String(error), /Invalid OAuth authorization request/)
    assert.doesNotMatch(String(error), /sensitive proxy failure/)
    return true
  })
  await assertPortCanBeRebound(port)
})
