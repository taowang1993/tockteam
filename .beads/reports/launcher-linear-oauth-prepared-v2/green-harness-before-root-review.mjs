import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { appendFileSync, copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { request as httpRequest } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

const repo = '/Users/taowang/projects/tockteam'
const stage = fileURLToPath(new URL('.', import.meta.url))
const candidatePath = join(stage, 'candidate/search-issues.js')
const packagePath = join(stage, 'candidate/package.json')
const runnerPath = join(stage, 'manager-one-attempt.test.mjs')
const sourcePinsPath = join(stage, 'source-pins.json')
const runtimeSource = join(repo, '.cache/raycast-private-mac-package.noindex-dDaNco/output/mac-arm64/TockTeam Desktop.app/Contents/Resources/app.asar.unpacked/dist/user-raycast')
const artifactPath = join(repo, 'plugins/trusted-raycast/vendor/google-translate.tar')
const endpoint = 'https://linear.app/oauth/authorize'
const tokenEndpoint = 'https://api.linear.app/oauth/token'
const graphQLEndpoint = 'https://api.linear.app/graphql'
const revokeEndpoint = 'https://api.linear.app/oauth/revoke'
const redirectURI = 'http://127.0.0.1:38437/linear/callback'
const clientId = 'a'.repeat(32)
const owner = Object.freeze({ webContentsId: 71 })
const runtimeFiles = Object.freeze([
  { name: 'api.mjs', bytes: 200051, sha256: '5f8d8a64352bd30f1be58e2e0d7b392b38107271c17a8f2c924e7052aa4c7b2e' },
  { name: 'child.mjs', bytes: 780198, sha256: 'c2e882057f9434ef395d6a8513b8d0907f61870e5101dd3fbc8059372651a360' },
])
const childArgsMatch = args => args.some(arg => typeof arg === 'string' && /\/tockteam-user-raycast-[A-Za-z0-9]+\/child\.mjs$/u.test(arg))

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

function verifyPinnedInputs() {
  const pins = JSON.parse(readFileSync(sourcePinsPath, 'utf8'))
  assert.equal(pins.schema, 'tockteam.linear-oauth-manager-sample-source-pins.v2')
  assert.equal(pins.runAllowed, false, 'The live runner must stay disabled until fresh owner authorization')
  assert.equal(pins.repository, repo)
  assert.equal(pins.registration.extensionId, 'linear')
  assert.equal(pins.registration.providerId, 'linear')
  assert.equal(pins.registration.remoteRegistrationChanged, false)
  assert.equal(sha256(readFileSync(runnerPath)), pins.runnerFile.sha256, 'The reviewed live runner changed')
  assert.equal(sha256(readFileSync(fileURLToPath(import.meta.url))), pins.harnessFile.sha256, 'The offline regression harness changed')
  assert.deepEqual(pins.runtimeFiles, runtimeFiles, 'The prepared runtime pins changed')
  assert.equal(pins.artifact.path, 'plugins/trusted-raycast/vendor/google-translate.tar')
  for (const row of pins.candidateFiles) {
    assert.equal(sha256(readFileSync(join(stage, row.path))), row.sha256, 'Candidate source changed: ' + row.path)
  }
  for (const row of pins.hostSources) {
    assert.equal(sha256(readFileSync(join(repo, row.path))), row.sha256, 'Pinned first-party source changed: ' + row.path)
  }
  for (const file of runtimeFiles) {
    const path = join(runtimeSource, file.name)
    const stat = lstatSync(path)
    assert.ok(stat.isFile() && !stat.isSymbolicLink(), 'Pinned child runtime must be a regular file: ' + file.name)
    assert.equal(stat.size, file.bytes, 'Pinned child runtime size changed: ' + file.name)
    assert.equal(sha256(readFileSync(path)), file.sha256, 'Pinned child runtime changed: ' + file.name)
  }
  assert.equal(sha256(readFileSync(artifactPath)), pins.artifact.sha256, 'Approved local dependency archive changed')
  return pins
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
    '  const headers = new Headers(init.headers)',
    '  if (target === offlineTokenEndpoint) {',
    "    if (method !== 'POST' || headers.get('content-type') !== 'application/x-www-form-urlencoded') throw Error('offline-token-request-invalid')",
    '    const form = new URLSearchParams(init.body)',
    "    if (form.get('grant_type') !== 'authorization_code' || form.get('code') !== 'synthetic-code' || form.get('client_id') !== " + JSON.stringify(clientId) + " || form.get('redirect_uri') !== " + JSON.stringify(redirectURI) + " || !/^[A-Za-z0-9_-]{43}$/u.test(form.get('code_verifier') ?? '')) throw Error('offline-token-request-invalid')",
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
      && current.dev === expected.dev && current.ino === expected.ino && current.uid === expected.uid && current.gid === expected.gid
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
  const node = findNodes(message.root, 'raycast-form-description').find(item => typeof item.props?.text === 'string')
  if (typeof node?.props?.text !== 'string') return undefined
  try {
    const value = JSON.parse(node.props.text)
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

function simulateLinearRedirect(rawAuthorizationUrl, isUserRaycastAuthUrl) {
  assert.equal(isUserRaycastAuthUrl(rawAuthorizationUrl), true)
  const authorizationUrl = new URL(rawAuthorizationUrl)
  assert.equal(authorizationUrl.origin + authorizationUrl.pathname, endpoint)
  assert.ok(authorizationUrl.searchParams.get('client_id') === clientId, 'Synthetic authorization must use the isolated fake client ID')
  assert.equal(authorizationUrl.searchParams.get('scope'), 'read')
  assert.equal(authorizationUrl.searchParams.get('actor'), 'user')
  assert.equal(authorizationUrl.searchParams.get('response_type'), 'code')
  assert.equal(authorizationUrl.searchParams.get('code_challenge_method'), 'S256')
  assert.ok(/^[A-Za-z0-9_-]{43}$/u.test(authorizationUrl.searchParams.get('code_challenge') ?? ''), 'PKCE challenge must use the expected bounded encoding')
  const callback = new URL(authorizationUrl.searchParams.get('redirect_uri'))
  assert.equal(callback.origin + callback.pathname, redirectURI)
  const state = authorizationUrl.searchParams.get('state')
  assert.ok(/^[A-Za-z0-9_-]{43}$/u.test(state ?? ''), 'PKCE state must use the expected bounded encoding')
  callback.searchParams.set('code', 'synthetic-code')
  callback.searchParams.set('state', state)
  return new Promise((resolve, reject) => {
    let settled = false
    const finish = (error, status) => {
      if (settled) return
      settled = true
      clearTimeout(timeout)
      if (error) reject(error)
      else resolve(status)
    }
    const request = httpRequest(callback, { method: 'GET' }, response => {
      response.resume()
      response.once('end', () => finish(null, response.statusCode))
    })
    const timeout = setTimeout(() => request.destroy(Error('Loopback callback timed out')), 3000)
    request.once('error', error => finish(Error(error?.message === 'Loopback callback timed out' ? 'Loopback callback timed out' : 'Loopback callback failed')))
    request.end()
  })
}

async function makeCase(t, scenario) {
  const pins = verifyPinnedInputs()
  const [{ UserRaycastInstall }, { UserRaycastManager }, { isUserRaycastAuthUrl }, { observeSpawnedChildren }] = await Promise.all([
    import(pathToFileURL(join(repo, 'src/user-raycast-install.ts')).href),
    import(pathToFileURL(join(repo, 'src/user-raycast-manager.ts')).href),
    import(pathToFileURL(join(repo, 'src/user-raycast-contract.ts')).href),
    import(pathToFileURL(join(repo, 'tests/fixtures/user-raycast-child-retirement.ts')).href),
  ])
  const root = mkdtempSync(join(tmpdir(), 'tockteam-linear-oauth-v2-offline-'))
  const rootIdentity = lstatSync(root, { bigint: true })
  assert.ok(rootIdentity.isDirectory() && !rootIdentity.isSymbolicLink() && (rootIdentity.mode & 0o777n) === 0o700n)
  let manager
  let childObserver
  let receipt
  let noChildSpawned = false
  let retirementProved = false
  let sessionId
  let presentationCount = 0
  let callbackPromise
  let callbackFailed = false
  let errorCount = 0
  const messages = []

  t.after(async () => {
    try {
      if (manager) await manager.close()
      const spawned = childObserver?.matching(childArgsMatch) ?? []
      if (spawned.length) {
        assert.equal(spawned.length, 1, 'Exactly one original Manager child is expected')
        assert.ok(receipt && spawned[0].pid === receipt.pid, 'The child must match its original handle receipt')
        for (const child of spawned) await child.assertRetired({ group: true })
        retirementProved = true
      } else {
        assert.equal(manager?.childPid, undefined, 'No unobserved Manager child may remain owned')
        noChildSpawned = true
      }
    } finally {
      if (noChildSpawned || retirementProved) {
        if (samePrivateRoot(root, rootIdentity)) {
          rmSync(root, { recursive: true, force: false })
          t.diagnostic('Removed the exact private fixture root after original-child retirement or proven no-spawn.')
        } else {
          t.diagnostic('Retained the fixture because its captured directory identity or private mode changed.')
        }
      } else {
        t.diagnostic('Retained the fixture because original-child group retirement was not proved.')
      }
    }
  })

  const runtime = join(root, 'runtime')
  mkdirSync(runtime, { mode: 0o700 })
  for (const file of runtimeFiles) copyFileSync(join(runtimeSource, file.name), join(runtime, file.name))
  const source = join(root, 'source')
  mkdirSync(source, { mode: 0o700 })
  writeFileSync(join(source, 'package.json'), readFileSync(packagePath), { mode: 0o600 })
  const candidateBytes = readFileSync(candidatePath)
  const candidatePin = pins.candidateFiles.find(row => row.path === 'candidate/search-issues.js')
  assert.ok(candidatePin)
  assert.equal(sha256(candidateBytes), candidatePin.sha256, 'The exact reviewed candidate must remain unchanged')
  const tracePath = join(root, 'fake-provider-trace.jsonl')
  writeFileSync(tracePath, '', { mode: 0o600 })
  const fakePrefix = Buffer.from(writeFakeFetchPrefix(scenario, tracePath))
  const candidateSource = Buffer.concat([fakePrefix, candidateBytes])
  assert.ok(candidateSource.subarray(candidateSource.length - candidateBytes.length).equals(candidateBytes))
  writeFileSync(join(source, 'search-issues.js'), candidateSource, { mode: 0o600 })

  const installed = new UserRaycastInstall(join(root, 'installed'))
  const selected = installed.prepare(source, 'search-issues')
  installed.approve(selected.digest)
  installed.enable()
  const observer = observeSpawnedChildren(t)
  childObserver = observer
  const originMatches = origin => origin?.extensionId === 'linear' && origin.command === 'search-issues'
    && origin.digest === selected.digest && origin.sessionId === sessionId && origin.mode === 'view' && origin.launchType === 'userInitiated'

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
      receipt = observer.capture(manager.childPid)
      receipt.assertRunning()
    },
    onMessage(actualOwner, message) {
      assert.equal(actualOwner.webContentsId, owner.webContentsId)
      if (message.root) {
        messages.push(message)
        if (messages.length > 64) messages.shift()
      }
      if (message.type === 'auth-url') {
        presentationCount++
        assert.equal(presentationCount, 1, 'Only one Manager authorization URL may be admitted')
        assert.equal(message.extensionId, 'linear')
        assert.equal(originMatches({ extensionId: message.extensionId, command: 'search-issues', digest: selected.digest, sessionId, mode: 'view', launchType: 'userInitiated' }), true)
        assert.equal(isUserRaycastAuthUrl(message.url), true)
        assert.ok(new URL(message.url).searchParams.get('client_id') === clientId, 'The isolated fake ID must be used for Manager authorization')
        callbackPromise = simulateLinearRedirect(message.url, isUserRaycastAuthUrl)
        void callbackPromise.catch(() => { callbackFailed = true })
      }
    },
    onError() {
      errorCount++
    },
  })

  async function startAndSubmit() {
    await manager.start(owner, undefined, selected.digest, 'search-issues')
    const initial = await waitUntil(() => messages.find(message => message.root), Boolean, 'the admitted command Form')
    assert.ok(findNodes(initial.root, 'raycast-form').length > 0)
    assert.ok(findNodes(initial.root, 'raycast-form-description').length > 0)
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
    manager,
    messages,
    errorCount: () => errorCount,
    startAndSubmit,
    trace: () => traceRows(tracePath),
    waitForStatus: () => waitUntil(() => messages.map(attemptStatus).find(Boolean), Boolean, 'the bounded attempt status'),
    waitForOperation: operation => waitUntil(() => traceRows(tracePath).find(row => row.operation === operation), Boolean, 'the fake ' + operation + ' call'),
    async waitForCallback() {
      assert.ok(callbackPromise, 'The Manager must admit exactly one authorization URL')
      await callbackPromise.catch(() => {})
      assert.equal(callbackFailed, false, 'The synthetic loopback callback must complete')
    },
    presentationCount: () => presentationCount,
  }
}

function assertNormalAttempt(harness, result, revokeStatus = 200) {
  assert.equal(result.authorizationCompleted, true)
  assert.equal(result.tokenExchangeStatus, 200)
  assert.equal(result.queryStatus, 200)
  assert.equal(result.querySucceeded, true)
  assert.equal(result.localTokensCleared, true)
  assert.equal(result.cleanupStatus, revokeStatus === 200 ? 'confirmed' : 'unconfirmed')
  assert.deepEqual(result.cleanupReasons, revokeStatus === 200 ? [] : ['http-401'])
  assert.deepEqual(result.cleanupCounts, revokeStatus === 200 ? undefined : { attempted: 2, confirmed: 0, failed: 2 })
  assert.equal(Object.hasOwn(result, 'cleanupHttpStatuses'), false)
  assert.equal(result.failure, revokeStatus === 200 ? null : 'cleanup-failed')
  assert.equal(harness.errorCount(), 0)
  assert.equal(harness.presentationCount(), 1)
  assert.deepEqual(harness.trace(), [
    { operation: 'token', status: 200 },
    { operation: 'query', status: 200 },
    { operation: 'revoke', status: revokeStatus },
    { operation: 'revoke', status: revokeStatus },
  ])
}

test('the pinned Manager runtime completes one offline Linear read and clears local tokens', { timeout: 45000 }, async t => {
  const harness = await makeCase(t, 'success')
  await harness.startAndSubmit()
  const result = await harness.waitForStatus()
  await harness.waitForCallback()
  assertNormalAttempt(harness, result)
})

test('HTTP 401 remains unconfirmed after the SDK clears local tokens', { timeout: 45000 }, async t => {
  const harness = await makeCase(t, 'revoke-401')
  await harness.startAndSubmit()
  const result = await harness.waitForStatus()
  await harness.waitForCallback()
  assertNormalAttempt(harness, result, 401)
})

test('Manager shutdown after token storage revokes both fake tokens while query is held', { timeout: 45000 }, async t => {
  const harness = await makeCase(t, 'shutdown-after-token-set')
  await harness.startAndSubmit()
  await harness.waitForOperation('query')
  await harness.manager.close()
  const trace = harness.trace()
  assert.deepEqual(trace, [
    { operation: 'token', status: 200 },
    { operation: 'query', status: 'held' },
    { operation: 'revoke', status: 200 },
    { operation: 'revoke', status: 200 },
  ], 'SDK SIGTERM cleanup must revoke the access and refresh tokens before child retirement')
})

test('the live runner retains its private root when original-handle retirement proof fails', { timeout: 5000 }, async t => {
  const pins = verifyPinnedInputs()
  const sourceLines = readFileSync(runnerPath, 'utf8').split('\n')
  const start = sourceLines.indexOf('  t.after(async () => {')
  const end = sourceLines.findIndex((line, index) => index > start && line === '  })')
  assert.ok(start >= 0 && end > start, 'The exact pinned live-runner teardown callback must be locatable')
  const callbackText = sourceLines.slice(start, end + 1).join('\n')
  assert.ok(callbackText.startsWith('  t.after(') && callbackText.endsWith('  })'))
  const callbackExpression = callbackText.slice('  t.after('.length, -1)
  const sentinel = mkdtempSync(join(tmpdir(), 'tockteam-linear-retirement-sentinel-'))
  const sentinelIdentity = lstatSync(sentinel, { bigint: true })
  assert.ok(sentinelIdentity.isDirectory() && !sentinelIdentity.isSymbolicLink() && (sentinelIdentity.mode & 0o777n) === 0o700n)
  const observer = {
    matching: () => [{
      pid: 87,
      async assertRetired() {
        throw Error('synthetic-retirement-proof-failure')
      },
    }],
  }
  const context = {
    assert,
    childArgsMatch,
    root: sentinel,
    rootIdentity: sentinelIdentity,
    manager: { async close() {}, childPid: undefined },
    observer,
    receipt: { pid: 87 },
    page: { invalidate() {}, async close() {} },
    noChildSpawned: false,
    retirementProved: false,
    samePrivateRoot,
    rmSync,
    t: { after() {}, diagnostic() {} },
  }
  try {
    const afterHook = runInNewContext('(' + callbackExpression + ')', context, { timeout: 1000 })
    assert.equal(typeof afterHook, 'function')
    await assert.rejects(afterHook(), /synthetic-retirement-proof-failure/u)
    assert.ok(existsSync(sentinel), 'The private root must remain when original-child group retirement is unproved')
    assert.ok(samePrivateRoot(sentinel, sentinelIdentity))
  } finally {
    if (samePrivateRoot(sentinel, sentinelIdentity)) rmSync(sentinel, { recursive: true, force: false })
  }
})
