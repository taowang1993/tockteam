import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { chmodSync, mkdtempSync, readFileSync, rmSync, lstatSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const repo = '/Users/taowang/projects/tockteam'
const fixture = new URL('./candidate/', import.meta.url)
const providerId = 'linear-manager-sample'
const registrationEndpoint = 'https://linear.app/oauth/authorize'
const redirectURI = 'http://127.0.0.1:38437/linear/callback'
const owner = Object.freeze({ webContentsId: 61 })
const escapeHtml = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const stage = fileURLToPath(new URL('.', import.meta.url))
const sourcePinPath = join(stage, 'source-pins.json')

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

function verifyPreparedBindings() {
  const pins = JSON.parse(readFileSync(sourcePinPath, 'utf8'))
  assert.equal(pins.schema, 'tockteam.linear-oauth-manager-sample-source-pins.v1')
  assert.equal(pins.runAllowed, true, 'Root must review and explicitly enable this one-attempt harness')
  assert.equal(pins.repository, repo)
  const self = fileURLToPath(import.meta.url)
  assert.equal(self, join(stage, pins.runnerFile.path))
  assert.equal(sha256(readFileSync(self)), pins.runnerFile.sha256, 'The reviewed runner changed')
  for (const row of pins.candidateFiles) {
    const path = join(stage, row.path)
    assert.equal(sha256(readFileSync(path)), row.sha256, `Candidate source changed: ${row.path}`)
  }
  for (const row of pins.hostSources) {
    const path = join(repo, row.path)
    assert.equal(sha256(readFileSync(path)), row.sha256, `First-party source changed: ${row.path}`)
  }
  for (const row of pins.externalSourceEvidence) {
    const path = row.path.startsWith('/') ? row.path : join(repo, row.path)
    assert.equal(sha256(readFileSync(path)), row.sha256, `Endpoint or query source evidence changed: ${row.path}`)
  }
  return pins
}

function pageForAuthorization() {
  const nonce = randomBytes(18).toString('base64url')
  let authorizationUrl
  let activePresentation
  let pageWasShown = false
  let redirectWasUsed = false
  let resolvePage
  const pageShown = new Promise(resolve => { resolvePage = resolve })
  const server = createServer((request, response) => {
    const address = server.address()
    const expectedHost = address && typeof address === 'object' ? `127.0.0.1:${address.port}` : ''
    const headers = {
      'cache-control': 'no-store',
      'content-security-policy': "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; style-src 'none'",
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
    }
    if (request.method !== 'GET' || request.headers.host !== expectedHost) {
      response.writeHead(404, headers).end()
      return
    }
    if (request.url === `/authorize/${nonce}` && authorizationUrl && !pageWasShown) {
      pageWasShown = true
      const link = `/continue/${nonce}`
      response.writeHead(200, { ...headers, 'content-type': 'text/html; charset=utf-8' })
        .end(`<!doctype html><meta charset="utf-8"><title>Linear Sign-In</title><p>Continue only if this is your approved TockTeam Linear Test sign-in.</p><p><a rel="noreferrer noopener" href="${escapeHtml(link)}">Continue to Linear</a></p>`)
      resolvePage()
      return
    }
    if (request.url === `/continue/${nonce}` && authorizationUrl && !redirectWasUsed
      && activePresentation && !activePresentation.signal.aborted && activePresentation.current()) {
      redirectWasUsed = true
      const destination = authorizationUrl
      authorizationUrl = undefined
      response.writeHead(303, { ...headers, location: destination }).end()
      return
    }
    response.writeHead(410, headers).end()
  })
  return {
    server,
    async listen() {
      await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve) })
      const address = server.address()
      assert.ok(address && typeof address === 'object')
      return `http://127.0.0.1:${address.port}/authorize/${nonce}`
    },
    async present(requestUrl, current, signal) {
      assert.equal(authorizationUrl, undefined, 'Only one authorization URL can be presented')
      assert.equal(pageWasShown, false)
      authorizationUrl = requestUrl
      activePresentation = { current, signal }
      const pageAddress = await this.pageAddress
      process.stderr.write(`Open this local page in a browser to continue the approved sign-in: ${pageAddress}\n`)
      await new Promise((resolve, reject) => {
        let settled = false
        const finish = callback => value => {
          if (settled) return
          settled = true
          signal.removeEventListener('abort', aborted)
          callback(value)
        }
        const succeed = finish(resolve), fail = finish(reject)
        const aborted = () => fail(Error('Owner authorization was canceled'))
        signal.addEventListener('abort', aborted, { once: true })
        if (signal.aborted) aborted()
        pageShown.then(() => current() && !signal.aborted ? succeed() : fail(Error('Owner authorization is no longer current')), fail)
      })
      assert.equal(current(), true)
      assert.equal(signal.aborted, false)
    },
    pageAddress: undefined,
    close() {
      authorizationUrl = undefined
      server.closeAllConnections()
      return server.listening ? new Promise(resolve => server.close(() => resolve())) : Promise.resolve()
    },
  }
}

function nodes(root, type) {
  const found = []
  const visit = node => {
    if (!node || typeof node !== 'object') return
    if (node.type === type) found.push(node)
    for (const child of node.children ?? []) visit(child)
  }
  visit(root)
  return found
}

function statusText(message) {
  if (!message?.root) return undefined
  const row = nodes(message.root, 'raycast-list-item').find(node => node.props?.title === 'Attempt Status')
  return typeof row?.props?.subtitle === 'string' ? row.props.subtitle : undefined
}

async function waitUntil(read, predicate, label, timeoutMs = 150_000) {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    const value = read()
    if (predicate(value)) return value
    if (Date.now() >= deadline) throw Error(`Timed out waiting for ${label}`)
    await new Promise(resolve => setTimeout(resolve, 20))
  }
}

test('one owner-approved Linear PKCE sample through the current Manager and SDK host', { timeout: 210_000 }, async t => {
  if (process.env.TOCKTEAM_LINEAR_OAUTH_ONE_ATTEMPT !== 'YES') {
    t.skip('requires fresh explicit owner authorization for one live provider attempt')
    return
  }
  const clientId = process.env.TOCKTEAM_LINEAR_TEST_CLIENT_ID
  if (typeof clientId !== 'string' || !/^[a-f0-9]{32}$/iu.test(clientId)) {
    t.skip('requires the existing test registration public Client ID as an explicit runtime environment input')
    return
  }

  verifyPreparedBindings()
  const [{ UserRaycastInstall }, { UserRaycastManager }, oauth, buildRuntime, retirement] = await Promise.all([
    import('/Users/taowang/projects/tockteam/src/user-raycast-install.ts'),
    import('/Users/taowang/projects/tockteam/src/user-raycast-manager.ts'),
    import('/Users/taowang/projects/tockteam/src/user-raycast-oauth.ts'),
    import('/Users/taowang/projects/tockteam/scripts/user-raycast-build.mjs'),
    import('/Users/taowang/projects/tockteam/tests/fixtures/user-raycast-child-retirement.ts'),
  ])
  const { isUserRaycastPkceAuthorizationUrl } = oauth
  const { buildUserRaycast } = buildRuntime
  const { observeSpawnedChildren } = retirement

  const root = mkdtempSync(join(tmpdir(), 'tockteam-linear-manager-one-attempt-'))
  chmodSync(root, 0o700)
  const rootIdentity = lstatSync(root, { bigint: true })
  assert.ok(rootIdentity.isDirectory() && !rootIdentity.isSymbolicLink() && (rootIdentity.mode & 0o777n) === 0o700n)
  const runtime = join(root, 'runtime')
  const installed = new UserRaycastInstall(join(root, 'installed'))
  const stores = new Map()
  const storeCounts = { sets: 0, removes: 0 }
  const messages = []
  const errors = []
  const childObserver = observeSpawnedChildren(t)
  let manager
  let selected
  let sessionId
  let receipt
  let retired = false
  const page = pageForAuthorization()
  page.pageAddress = await page.listen()
  const pageUrl = new URL(page.pageAddress)
  assert.equal(pageUrl.hostname, '127.0.0.1')
  assert.equal(pageUrl.pathname.startsWith('/authorize/'), true)

  t.after(async () => {
    try {
      if (manager) await manager.close()
      const spawned = childObserver.matching(args => args.some(arg => typeof arg === 'string' && /\/tockteam-user-raycast-[A-Za-z0-9]+\/child\.mjs$/u.test(arg)))
      if (spawned.length) {
        assert.equal(spawned.length, 1, 'Exactly one owned Manager child is permitted')
        assert.ok(receipt && spawned[0].pid === receipt.pid, 'The Manager child must have its original handle receipt')
        for (const child of spawned) child.assertRetired({ group: true })
        retired = true
      } else assert.equal(manager?.childPid, undefined, 'A child without an original-handle receipt remains owned')
    } finally {
      await page.close()
      if (!manager || manager.childPid === undefined || retired) {
        rmSync(root, { recursive: true, force: false })
        t.diagnostic(`Removed private one-attempt fixture root after owned-child retirement: ${root}`)
      } else t.diagnostic(`Retained private fixture root because Manager child retirement was not proved: ${root}`)
    }
  })

  await buildUserRaycast(runtime)
  selected = installed.prepare(fileURLToPath(fixture), 'search-issues')
  installed.approve(selected.digest)
  installed.enable()
  const approvedRegistration = Object.freeze({ endpoint: registrationEndpoint, clientId, redirectURI })
  const originMatches = origin => origin.extensionId === 'linear' && origin.command === 'search-issues'
    && origin.digest === selected.digest && origin.sessionId === sessionId && origin.mode === 'view' && origin.launchType === 'userInitiated'
  let presentationCount = 0
  const registrationCounts = { calls: 0 }
  const currentStore = (origin, provider, current) => {
    assert.ok(originMatches(origin) && current(), 'Credential callbacks must stay bound to the current admitted command')
    assert.equal(provider, providerId)
    let stored = stores.get(provider)
    return Object.freeze({
      get() {
        assert.ok(originMatches(origin) && current())
        return stored === undefined ? undefined : { values: stored, updatedAt: Date.now() }
      },
      set(tokens) {
        assert.ok(originMatches(origin) && current())
        assert.equal(stores.has(provider), false, 'Only one token write is admitted')
        stores.set(provider, Object.freeze({ ...tokens }))
        stored = stores.get(provider)
        storeCounts.sets++
      },
      remove() {
        assert.ok(originMatches(origin) && current())
        stores.delete(provider)
        stored = undefined
        storeCounts.removes++
      },
    })
  }

  manager = new UserRaycastManager({
    install: installed,
    runtime,
    nodePath: process.execPath,
    artifact: join(repo, 'plugins/trusted-raycast/vendor/google-translate.tar'),
    linearClientId: clientId,
    onSession(actualOwner, actualSessionId) {
      assert.equal(actualOwner.webContentsId, owner.webContentsId)
      assert.equal(sessionId, undefined)
      sessionId = actualSessionId
      receipt = childObserver.capture(manager.childPid)
      receipt.assertRunning()
    },
    oauthRegistration(origin, query, current) {
      registrationCounts.calls++
      assert.ok(originMatches(origin) && current())
      assert.deepEqual(query, { providerId, redirectMethod: 'web' })
      return approvedRegistration
    },
    oauthCredentials(origin, provider, current) {
      return currentStore(origin, provider, current)
    },
    async presentOAuth(actualOwner, query, current, signal) {
      presentationCount++
      assert.equal(presentationCount, 1, 'No repeated authorization presentation')
      assert.equal(actualOwner.webContentsId, owner.webContentsId)
      assert.ok(originMatches(query.origin) && current() && !signal.aborted)
      assert.equal(query.providerId, providerId)
      assert.equal(query.redirectMethod, 'web')
      assert.equal(isUserRaycastPkceAuthorizationUrl(query.url, approvedRegistration), true)
      await page.present(query.url, current, signal)
    },
    onMessage(actualOwner, message) {
      assert.equal(actualOwner.webContentsId, owner.webContentsId)
      messages.push(message)
    },
    onError(_actualOwner, error) { errors.push(error.message) },
  })
  await manager.start(owner, undefined, selected.digest, 'search-issues')
  const current = await waitUntil(() => messages.filter(message => message.root).at(-1), Boolean, 'the admitted command Form')
  const submitAction = nodes(current.root, 'raycast-action').find(node => node.props?.title === 'Start One Read-Only Sign-In')
  assert.ok(submitAction?.props?.actionEventId)
  assert.equal(errors.length, 0)
  await manager.send(owner, {
    sessionId: current.sessionId,
    revision: current.revision,
    eventId: submitAction.props.actionEventId,
    kind: 'action',
  })

  const finalText = await waitUntil(
    () => messages.filter(message => message.root).map(statusText).find(text => {
      try { const value = JSON.parse(text); return value && typeof value === 'object' && value.cleanupStatus !== undefined }
      catch { return false }
    }),
    Boolean,
    'the one-attempt status',
  )
  const result = JSON.parse(finalText)
  t.diagnostic(JSON.stringify({
    authorizationCompleted: result.authorizationCompleted,
    tokenExchangeStatus: result.tokenExchangeStatus,
    queryStatus: result.queryStatus,
    querySucceeded: result.querySucceeded,
    localTokensCleared: result.localTokensCleared,
    cleanupStatus: result.cleanupStatus,
    cleanupHttpStatuses: result.cleanupHttpStatuses ?? [],
    cleanupReasons: result.cleanupReasons,
    failure: result.failure,
  }))
  assert.equal(result.authorizationCompleted, true)
  assert.equal(result.tokenExchangeStatus, 200)
  assert.equal(result.queryStatus, 200)
  assert.equal(result.querySucceeded, true)
  assert.equal(result.localTokensCleared, true)
  assert.equal(result.cleanupStatus, 'confirmed')
  assert.ok(Array.isArray(result.cleanupHttpStatuses) && result.cleanupHttpStatuses.length > 0)
  assert.ok(result.cleanupHttpStatuses.every(status => status === 200))
  assert.equal(result.cleanupReasons.length, 0)
  assert.equal(result.failure, null)
  assert.deepEqual(errors, [])
  assert.equal(presentationCount, 1)
  assert.ok(registrationCounts.calls >= 2)
  assert.deepEqual(storeCounts, { sets: 1, removes: 1 })
  assert.equal(stores.size, 0)

  await manager.close()
  receipt.assertRetired({ group: true })
  retired = true
  assert.equal(manager.childPid, undefined)
})
