import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { appendFileSync, chmodSync, copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { request as httpRequest } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

const repo = '/Users/taowang/projects/tockteam'
const oldStage = '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-linear-oauth-new.noindex-ajeIob'
const oldCandidatePath = join(oldStage, 'candidate/search-issues.js')
const oldPackagePath = join(oldStage, 'candidate/package.json')
const oldRunnerPath = join(oldStage, 'manager-one-attempt.test.mjs')
const sourcePinsPath = join(oldStage, 'source-pins.json')
const runtimeSource = join(repo, '.cache/raycast-private-mac-package.noindex-dDaNco/output/mac-arm64/TockTeam Desktop.app/Contents/Resources/app.asar.unpacked/dist/user-raycast')
const artifactPath = join(repo, 'plugins/trusted-raycast/vendor/google-translate.tar')
const providerId = 'linear-manager-sample'
const endpoint = 'https://linear.app/oauth/authorize'
const redirectURI = 'http://127.0.0.1:38437/linear/callback'
const clientId = 'a'.repeat(32)
const owner = Object.freeze({ webContentsId: 71 })
const expectedHashes = Object.freeze({
  candidate: '2035093d0388e83e1130964dc1c00349f51a4592012c8e9140686b6cbe4c77ef',
  package: '23eb06f2d236ea3bc7a3092c2e746a05b6c7409e6aaeba6c40c89a4d2ec54938',
  runner: '4d9720a926521475a1685731187425586c8c3e2fa72c60f35384039ba3d0bb07',
  pins: 'f0a119138fc81e97de3404f81bcfb2b6329b6d04515894f2507b9f676a8f581f',
  api: '5f8d8a64352bd30f1be58e2e0d7b392b38107271c17a8f2c924e7052aa4c7b2e',
  child: 'c2e882057f9434ef395d6a8513b8d0907f61870e5101dd3fbc8059372651a360',
  artifact: '7a27b1a75d4ee978fab04281dd93e187a6c32fd1de5de1f01eb66ce7682ea3ac',
})
const runtimeFiles = Object.freeze([
  { name: 'api.mjs', bytes: 200051, sha256: expectedHashes.api },
  { name: 'child.mjs', bytes: 780198, sha256: expectedHashes.child },
])
const localRemovalCode = /\/tockteam-user-raycast-[A-Za-z0-9]+\/child\.mjs$/u

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

function verifyPinnedInputs() {
  assert.equal(sha256(readFileSync(oldCandidatePath)), expectedHashes.candidate)
  assert.equal(sha256(readFileSync(oldPackagePath)), expectedHashes.package)
  assert.equal(sha256(readFileSync(oldRunnerPath)), expectedHashes.runner)
  assert.equal(sha256(readFileSync(sourcePinsPath)), expectedHashes.pins)
  const pins = JSON.parse(readFileSync(sourcePinsPath, 'utf8'))
  const rows = new Map(pins.hostSources.map(row => [row.path, row.sha256]))
  for (const row of pins.hostSources) {
    assert.equal(sha256(readFileSync(join(repo, row.path))), row.sha256, 'Pinned Manager/API source changed: ' + row.path)
  }
  const artifactPin = pins.hostSources.find(row => row.path === 'plugins/trusted-raycast/vendor/google-translate.tar')
  assert.ok(artifactPin)
  assert.equal(artifactPin.sha256, expectedHashes.artifact)
  assert.equal(sha256(readFileSync(artifactPath)), expectedHashes.artifact)
  assert.equal(rows.get('src/user-raycast-manager.ts'), 'ab98b3166d80ec15d286aead6d242814a59602e6bb9142f348df136a244b61a4')
  for (const file of runtimeFiles) {
    const path = join(runtimeSource, file.name)
    const stat = lstatSync(path)
    assert.ok(stat.isFile() && !stat.isSymbolicLink(), 'Pinned compiled runtime must be a regular file: ' + file.name)
    assert.equal(stat.size, file.bytes, 'Pinned compiled runtime size changed: ' + file.name)
    assert.equal(sha256(readFileSync(path)), file.sha256, 'Pinned compiled runtime changed: ' + file.name)
  }
}

function writeFakeFetchPrefix(scenario, tracePath) {
  const lines = [
    "const offlineFs = require('node:fs')",
    'const offlineScenario = ' + JSON.stringify(scenario),
    'const offlineTracePath = ' + JSON.stringify(tracePath),
    "const offlineTokenEndpoint = 'https://api.linear.app/oauth/token'",
    "const offlineGraphQLEndpoint = 'https://api.linear.app/graphql'",
    "const offlineRevokeEndpoint = 'https://api.linear.app/oauth/revoke'",
    "const offlineNote = (operation, status) => offlineFs.appendFileSync(offlineTracePath, JSON.stringify({ operation, status }) + '\\n')",
    'globalThis.fetch = async (input, init = {}) => {',
    '  const target = input instanceof URL ? input.href : String(input)',
    "  const method = init.method ?? 'GET'",
    "  const headers = new Headers(init.headers)",
    '  if (target === offlineTokenEndpoint) {',
    "    if (method !== 'POST' || headers.get('content-type') !== 'application/x-www-form-urlencoded') throw Error('offline-token-request-invalid')",
    '    const form = new URLSearchParams(init.body)',
    "    if (form.get('grant_type') !== 'authorization_code' || form.get('code') !== 'synthetic-code' || form.get('client_id') !== " + JSON.stringify(clientId) + ' || form.get(\'redirect_uri\') !== ' + JSON.stringify(redirectURI) + ' || !/^[A-Za-z0-9_-]{43}$/u.test(form.get(\'code_verifier\') ?? \'\')) throw Error(\'offline-token-request-invalid\')',
    "    offlineNote('token', 200)",
    "    return new Response(JSON.stringify({ access_token: 'offline-access-token', refresh_token: 'offline-refresh-token' }), { status: 200, headers: { 'content-type': 'application/json' } })",
    '  }',
    '  if (target === offlineGraphQLEndpoint) {',
    "    if (method !== 'POST' || headers.get('content-type') !== 'application/json' || headers.get('authorization') !== 'Bearer offline-access-token') throw Error('offline-query-request-invalid')",
    "    const payload = JSON.parse(String(init.body))",
    "    if (JSON.stringify(payload) !== JSON.stringify({ query: 'query { viewer { id } }' })) throw Error('offline-query-request-invalid')",
    "    offlineNote('query', offlineScenario === 'shutdown-after-token-set' ? 'held' : 200)",
    "    if (offlineScenario === 'shutdown-after-token-set') return new Promise(() => {})",
    "    return new Response(JSON.stringify({ data: { viewer: { id: 'synthetic-viewer-id' } } }), { status: 200, headers: { 'content-type': 'application/json' } })",
    '  }',
    '  if (target === offlineRevokeEndpoint) {',
    "    if (method !== 'POST' || headers.get('content-type') !== 'application/x-www-form-urlencoded') throw Error('offline-revoke-request-invalid')",
    '    const form = new URLSearchParams(init.body)',
    "    if (form.size !== 1 || ![ 'offline-access-token', 'offline-refresh-token' ].includes(form.get('token') ?? '')) throw Error('offline-revoke-request-invalid')",
    "    const status = offlineScenario === 'revoke-401' ? 401 : 200",
    "    offlineNote('revoke', status)",
    '    return new Response(null, { status })',
    '  }',
    "  offlineNote('denied', 0)",
    "  throw Error('offline-network-request-denied')",
    '}',
  ]
  return lines.join('\n') + '\n'
}

function samePrivateRoot(path, expected) {
  try {
    const current = lstatSync(path, { bigint: true })
    return current.isDirectory() && !current.isSymbolicLink()
      && current.dev === expected.dev && current.ino === expected.ino && current.uid === expected.uid
      && (current.mode & 0o777n) === 0o700n
  } catch {
    return false
  }
}

function traceRows(path) {
  const text = readFileSync(path, 'utf8').trim()
  return text ? text.split('\n').map(line => JSON.parse(line)) : []
}

function findNodes(root, type) {
  const found = []
  const visit = node => {
    if (!node || typeof node !== 'object') return
    if (node.type === type) found.push(node)
    for (const child of node.children ?? []) visit(child)
  }
  visit(root)
  return found
}

function attemptStatus(message) {
  if (!message?.root) return undefined
  const item = findNodes(message.root, 'raycast-list-item').find(node => node.props?.title === 'Attempt Status')
  if (typeof item?.props?.subtitle !== 'string') return undefined
  try {
    const value = JSON.parse(item.props.subtitle)
    return value && typeof value === 'object' && value.cleanupStatus !== undefined ? value : undefined
  } catch {
    return undefined
  }
}

async function waitUntil(read, predicate, label, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    const value = read()
    if (predicate(value)) return value
    if (Date.now() >= deadline) throw Error('Timed out waiting for ' + label)
    await new Promise(resolve => setTimeout(resolve, 20))
  }
}

function simulateLinearRedirect(rawAuthorizationUrl) {
  const authorizationUrl = new URL(rawAuthorizationUrl)
  assert.equal(authorizationUrl.origin + authorizationUrl.pathname, endpoint)
  assert.equal(authorizationUrl.searchParams.get('client_id'), clientId)
  assert.equal(authorizationUrl.searchParams.get('scope'), 'read')
  assert.equal(authorizationUrl.searchParams.get('actor'), 'user')
  assert.equal(authorizationUrl.searchParams.get('response_type'), 'code')
  assert.equal(authorizationUrl.searchParams.get('code_challenge_method'), 'S256')
  const callback = new URL(authorizationUrl.searchParams.get('redirect_uri'))
  assert.equal(callback.origin + callback.pathname, redirectURI)
  const state = authorizationUrl.searchParams.get('state')
  assert.ok(state)
  callback.searchParams.set('code', 'synthetic-code')
  callback.searchParams.set('state', state)
  return new Promise((resolve, reject) => {
    const request = httpRequest(callback, { method: 'GET' }, response => {
      response.resume()
      response.once('end', () => {
        clearTimeout(timeout)
        resolve(response.statusCode)
      })
    })
    const timeout = setTimeout(() => request.destroy(Error('Loopback callback timed out')), 3000)
    request.once('error', error => {
      clearTimeout(timeout)
      reject(error)
    })
    request.once('close', () => clearTimeout(timeout))
    request.end()
  })
}

async function makeCase(t, scenario) {
  verifyPinnedInputs()
  const [{ UserRaycastInstall }, { UserRaycastManager }, oauth, { observeSpawnedChildren }] = await Promise.all([
    import(pathToFileURL(join(repo, 'src/user-raycast-install.ts')).href),
    import(pathToFileURL(join(repo, 'src/user-raycast-manager.ts')).href),
    import(pathToFileURL(join(repo, 'src/user-raycast-oauth.ts')).href),
    import(pathToFileURL(join(repo, 'tests/fixtures/user-raycast-child-retirement.ts')).href),
  ])
  const root = mkdtempSync(join(tmpdir(), 'tockteam-linear-oauth-offline-'))
  chmodSync(root, 0o700)
  const rootIdentity = lstatSync(root, { bigint: true })
  assert.ok(rootIdentity.isDirectory() && !rootIdentity.isSymbolicLink() && (rootIdentity.mode & 0o777n) === 0o700n)
  let manager
  let childObserver
  let sessionId
  let receipt
  let noChildSpawned = false
  let retirementProved = false
  const stores = new Map()
  const storeCounts = { sets: 0, removes: 0 }
  t.after(async () => {
    try {
      if (manager) await manager.close()
      const spawned = childObserver?.matching(args => args.some(arg => typeof arg === 'string' && localRemovalCode.test(arg))) ?? []
      if (spawned.length) {
        assert.equal(spawned.length, 1, 'Exactly one original Manager child is expected')
        assert.ok(receipt && spawned[0].pid === receipt.pid, 'The spawned child must match its original handle receipt')
        for (const child of spawned) child.assertRetired({ group: true })
        retirementProved = true
      } else {
        assert.equal(manager?.childPid, undefined, 'No observed child may remain owned')
        noChildSpawned = true
      }
    } finally {
      stores.clear()
      if (noChildSpawned || retirementProved) {
        if (samePrivateRoot(root, rootIdentity)) {
          rmSync(root, { recursive: true, force: false })
          t.diagnostic('Removed the exact private fixture root after child retirement or proven no-spawn.')
        } else {
          t.diagnostic('Retained the fixture because its captured directory identity or private mode changed.')
        }
      } else {
        t.diagnostic('Retained the fixture because original-child retirement was not proved.')
      }
    }
  })
  const runtime = join(root, 'runtime')
  mkdirSync(runtime, { mode: 0o700 })
  for (const file of runtimeFiles) copyFileSync(join(runtimeSource, file.name), join(runtime, file.name))
  const source = join(root, 'source')
  mkdirSync(source, { mode: 0o700 })
  writeFileSync(join(source, 'package.json'), readFileSync(oldPackagePath), { mode: 0o600 })
  const candidateBytes = readFileSync(oldCandidatePath)
  assert.equal(sha256(candidateBytes), expectedHashes.candidate)
  const tracePath = join(root, 'fake-provider-trace.jsonl')
  writeFileSync(tracePath, '', { mode: 0o600 })
  const candidateSource = Buffer.concat([Buffer.from(writeFakeFetchPrefix(scenario, tracePath)), candidateBytes])
  assert.ok(candidateSource.subarray(candidateSource.length - candidateBytes.length).equals(candidateBytes), 'The exact reviewed candidate must remain the source suffix')
  writeFileSync(join(source, 'search-issues.js'), candidateSource, { mode: 0o600 })
  const installed = new UserRaycastInstall(join(root, 'installed'))
  const selected = installed.prepare(source, 'search-issues')
  installed.approve(selected.digest)
  installed.enable()
  const observer = observeSpawnedChildren(t)
  childObserver = observer
  const messages = []
  const errors = []
  const registration = Object.freeze({ endpoint, clientId, redirectURI })
  const originMatches = origin => origin?.extensionId === 'linear' && origin.command === 'search-issues'
    && origin.digest === selected.digest && origin.sessionId === sessionId && origin.mode === 'view' && origin.launchType === 'userInitiated'
  let presentationCount = 0
  let registrationCount = 0

  const isCurrent = origin => {
    assert.ok(originMatches(origin))
    return true
  }
  const tokenStore = (origin, provider, current) => {
    assert.ok(isCurrent(origin) && current())
    assert.equal(provider, providerId)
    let stored = stores.get(provider)
    return Object.freeze({
      get() {
        assert.ok(isCurrent(origin) && current())
        return stored === undefined ? undefined : { values: stored, updatedAt: Date.now() }
      },
      set(tokens) {
        assert.ok(isCurrent(origin) && current())
        assert.equal(stores.has(provider), false, 'Only one token write is admitted')
        stored = Object.freeze({ ...tokens })
        stores.set(provider, stored)
        storeCounts.sets++
      },
      remove() {
        assert.ok(isCurrent(origin) && current())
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
    artifact: artifactPath,
    linearClientId: clientId,
    onSession(actualOwner, actualSessionId) {
      assert.equal(actualOwner.webContentsId, owner.webContentsId)
      assert.equal(sessionId, undefined)
      sessionId = actualSessionId
      receipt = childObserver.capture(manager.childPid)
      receipt.assertRunning()
    },
    oauthRegistration(origin, query, current) {
      registrationCount++
      assert.ok(originMatches(origin) && current())
      assert.deepEqual(query, { providerId, redirectMethod: 'web' })
      return registration
    },
    oauthCredentials(origin, provider, current) {
      return tokenStore(origin, provider, current)
    },
    async presentOAuth(actualOwner, query, current, signal) {
      presentationCount++
      assert.equal(presentationCount, 1, 'Only one authorization presentation is permitted')
      assert.equal(actualOwner.webContentsId, owner.webContentsId)
      assert.ok(originMatches(query.origin) && current() && !signal.aborted)
      assert.equal(query.providerId, providerId)
      assert.equal(query.redirectMethod, 'web')
      assert.equal(oauth.isUserRaycastPkceAuthorizationUrl(query.url, registration), true)
      const status = await simulateLinearRedirect(query.url)
      assert.equal(status, 200, 'Synthetic callback must be accepted by the current loopback listener')
      assert.ok(current() && !signal.aborted)
    },
    onMessage(actualOwner, message) {
      assert.equal(actualOwner.webContentsId, owner.webContentsId)
      messages.push(message)
    },
    onError(_actualOwner, error) {
      errors.push(error.message)
    },
  })

  async function startAndSubmit() {
    await manager.start(owner, undefined, selected.digest, 'search-issues')
    const initial = await waitUntil(() => messages.filter(message => message.root).at(-1), Boolean, 'the current command Form')
    const submitAction = findNodes(initial.root, 'raycast-action').find(node => node.props?.title === 'Start One Read-Only Sign-In')
    assert.ok(submitAction?.props?.actionEventId)
    await manager.send(owner, {
      sessionId: initial.sessionId,
      revision: initial.revision,
      eventId: submitAction.props.actionEventId,
      kind: 'action',
    })
  }

  return {
    root,
    manager,
    messages,
    errors,
    stores,
    storeCounts,
    startAndSubmit,
    trace: () => traceRows(tracePath),
    waitForStatus: () => waitUntil(() => messages.map(attemptStatus).find(Boolean), Boolean, 'the bounded attempt status'),
    waitForOperation: operation => waitUntil(() => traceRows(tracePath).find(row => row.operation === operation), Boolean, 'the fake ' + operation + ' call'),
    counts: { presentation: () => presentationCount, registrations: () => registrationCount },
  }
}

function assertOneNormalAttempt(harness, result, revokeStatus = 200) {
  assert.equal(result.authorizationCompleted, true)
  assert.equal(result.tokenExchangeStatus, 200)
  assert.equal(result.queryStatus, 200)
  assert.equal(result.querySucceeded, true)
  assert.equal(result.localTokensCleared, true)
  assert.equal(result.cleanupStatus, revokeStatus === 200 ? 'confirmed' : 'unconfirmed')
  assert.deepEqual(result.cleanupHttpStatuses, [revokeStatus, revokeStatus])
  assert.deepEqual(result.cleanupReasons, revokeStatus === 200 ? [] : ['http-' + revokeStatus])
  assert.equal(result.failure, null)
  assert.deepEqual(harness.errors, [])
  assert.equal(harness.counts.presentation(), 1)
  assert.ok(harness.counts.registrations() >= 2)
  assert.deepEqual(harness.storeCounts, { sets: 1, removes: 1 })
  assert.equal(harness.stores.size, 0)
  assert.deepEqual(harness.trace(), [
    { operation: 'token', status: 200 },
    { operation: 'query', status: 200 },
    { operation: 'revoke', status: revokeStatus },
    { operation: 'revoke', status: revokeStatus },
  ])
}

test('the copied Manager runtime completes one offline read-only sign-in and clears local tokens', { timeout: 45000 }, async t => {
  const harness = await makeCase(t, 'success')
  await harness.startAndSubmit()
  assertOneNormalAttempt(harness, await harness.waitForStatus())
})

test('HTTP 401 leaves remote cleanup unconfirmed after local token removal', { timeout: 45000 }, async t => {
  const harness = await makeCase(t, 'revoke-401')
  await harness.startAndSubmit()
  assertOneNormalAttempt(harness, await harness.waitForStatus(), 401)
})

test('Manager shutdown after token storage still revokes both fake tokens', { timeout: 45000 }, async t => {
  const harness = await makeCase(t, 'shutdown-after-token-set')
  await harness.startAndSubmit()
  await harness.waitForOperation('query')
  await harness.manager.close()
  const trace = harness.trace()
  assert.deepEqual(trace.filter(row => row.operation === 'revoke'), [
    { operation: 'revoke', status: 200 },
    { operation: 'revoke', status: 200 },
  ], 'SIGTERM cleanup must revoke the access and refresh tokens before retiring the child')
})

test('legacy teardown retains its private root when original-handle retirement is unproved', { timeout: 5000 }, async t => {
  verifyPinnedInputs()
  const sourceLines = readFileSync(oldRunnerPath, 'utf8').split('\n')
  const start = sourceLines.indexOf('  t.after(async () => {')
  const end = sourceLines.findIndex((line, index) => index > start && line === '  })')
  assert.ok(start >= 0 && end > start, 'The exact pinned legacy teardown callback must be locatable')
  const callbackText = sourceLines.slice(start, end + 1).join('\n')
  assert.ok(callbackText.startsWith('  t.after(') && callbackText.endsWith('  })'))
  const callbackExpression = callbackText.slice('  t.after('.length, -1)
  const sentinel = mkdtempSync(join(tmpdir(), 'tockteam-linear-retirement-sentinel-'))
  chmodSync(sentinel, 0o700)
  const sentinelIdentity = lstatSync(sentinel, { bigint: true })
  assert.ok(sentinelIdentity.isDirectory() && !sentinelIdentity.isSymbolicLink() && (sentinelIdentity.mode & 0o777n) === 0o700n)
  let afterHook
  let retired = false
  const context = {
    assert,
    root: sentinel,
    rootIdentity: sentinelIdentity,
    manager: { async close() {}, childPid: undefined },
    childObserver: { matching: () => [{ pid: 87, assertRetired() { throw Error('synthetic-retirement-proof-failure') } }] },
    receipt: { pid: 87 },
    retired,
    rmSync,
    page: { async close() {} },
    t: { after(callback) { afterHook = callback }, diagnostic() {} },
  }
  try {
    afterHook = runInNewContext('(' + callbackExpression + ')', context, { timeout: 1000 })
    assert.equal(typeof afterHook, 'function')
    await assert.rejects(afterHook(), /synthetic-retirement-proof-failure/u)
    assert.ok(existsSync(sentinel), 'The root must remain when the original child handle cannot prove group retirement')
    assert.ok(samePrivateRoot(sentinel, sentinelIdentity))
  } finally {
    if (samePrivateRoot(sentinel, sentinelIdentity)) rmSync(sentinel, { recursive: true, force: false })
  }
})

