import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

const repo = '/Users/taowang/projects/tockteam'
const stage = fileURLToPath(new URL('.', import.meta.url))
const fixture = new URL('./candidate/', import.meta.url)
const runtimeSource = join(repo, '.cache/raycast-private-mac-package.noindex-dDaNco/output/mac-arm64/TockTeam Desktop.app/Contents/Resources/app.asar.unpacked/dist/user-raycast')
const artifact = join(repo, 'plugins/trusted-raycast/vendor/google-translate.tar')
const sourcePinPath = join(stage, 'source-pins.json')
const owner = Object.freeze({ webContentsId: 71 })
const clientIdPattern = /^[a-f0-9]{32}$/iu
const childArgsMatch = args => args.some(arg => typeof arg === 'string' && /\/tockteam-user-raycast-[A-Za-z0-9]+\/child\.mjs$/u.test(arg))

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

function verifyPreparedBindings() {
  const pins = JSON.parse(readFileSync(sourcePinPath, 'utf8'))
  assert.equal(pins.schema, 'tockteam.linear-oauth-manager-sample-source-pins.v2')
  assert.equal(pins.runAllowed, true, 'Fresh owner approval and root review must explicitly enable this one-attempt runner')
  assert.equal(pins.repository, repo)
  assert.equal(pins.registration.extensionId, 'linear')
  assert.equal(pins.registration.providerId, 'linear')
  assert.equal(pins.registration.remoteRegistrationChanged, false)
  assert.equal(sha256(readFileSync(fileURLToPath(import.meta.url))), pins.runnerFile.sha256, 'The reviewed runner changed')
  assert.equal(sha256(readFileSync(join(stage, pins.harnessFile.path))), pins.harnessFile.sha256, 'The offline regression harness changed')
  for (const row of pins.candidateFiles) {
    assert.equal(sha256(readFileSync(join(stage, row.path))), row.sha256, 'Candidate source changed: ' + row.path)
  }
  for (const row of pins.hostSources) {
    assert.equal(sha256(readFileSync(join(repo, row.path))), row.sha256, 'First-party source changed: ' + row.path)
  }
  for (const row of pins.runtimeFiles) {
    const path = join(runtimeSource, row.name)
    const stat = lstatSync(path)
    assert.ok(stat.isFile() && !stat.isSymbolicLink(), 'Pinned compiled runtime must be a regular file: ' + row.name)
    assert.equal(stat.size, row.bytes, 'Pinned compiled runtime size changed: ' + row.name)
    assert.equal(sha256(readFileSync(path)), row.sha256, 'Pinned compiled runtime changed: ' + row.name)
  }
  assert.equal(sha256(readFileSync(artifact)), pins.artifact.sha256, 'Approved local dependency archive changed')
  return pins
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

function pageForAuthorization() {
  const nonce = randomBytes(18).toString('base64url')
  let authorizationUrl
  let pageWasShown = false
  let redirectWasUsed = false
  let current = () => false
  const isCurrent = () => { try { return current() === true } catch { return false } }
  const invalidate = () => { authorizationUrl = undefined; current = () => false }
  const server = createServer((request, response) => {
    const address = server.address()
    const expectedHost = address && typeof address === 'object' ? '127.0.0.1:' + address.port : ''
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
    if (!isCurrent()) {
      response.writeHead(410, headers).end()
      return
    }
    if (request.url === '/authorize/' + nonce && authorizationUrl && !pageWasShown) {
      pageWasShown = true
      const link = '/continue/' + nonce
      response.writeHead(200, { ...headers, 'content-type': 'text/html; charset=utf-8' })
        .end('<!doctype html><meta charset="utf-8"><title>Linear Sign-In</title><p>Continue only if this is your approved TockTeam Linear Test sign-in.</p><p><a rel="noreferrer noopener" href="' + link + '">Continue to Linear</a></p>')
      return
    }
    if (request.url === '/continue/' + nonce && authorizationUrl && !redirectWasUsed) {
      redirectWasUsed = true
      const destination = authorizationUrl
      authorizationUrl = undefined
      response.writeHead(303, { ...headers, location: destination }).end()
      return
    }
    response.writeHead(410, headers).end()
  })
  return {
    async listen() {
      await new Promise((resolve, reject) => {
        server.once('error', reject)
        server.listen(0, '127.0.0.1', resolve)
      })
      const address = server.address()
      assert.ok(address && typeof address === 'object')
      return 'http://127.0.0.1:' + address.port + '/authorize/' + nonce
    },
    present(url, ownerCurrent) {
      assert.equal(typeof ownerCurrent, 'function')
      current = ownerCurrent
      assert.equal(isCurrent(), true, 'The original command owner must still be current')
      assert.equal(authorizationUrl, undefined, 'Only one authorization URL can be presented')
      assert.equal(pageWasShown, false)
      authorizationUrl = url
      process.stderr.write('Open this one-use local page and click its Linear sign-in link: ' + this.address + '\n')
    },
    address: undefined,
    invalidate,
    async close() {
      invalidate()
      server.closeAllConnections()
      if (server.listening) await new Promise(resolve => server.close(() => resolve()))
    },
  }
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
  const description = findNodes(message.root, 'raycast-form-description').find(node => typeof node.props?.text === 'string')
  if (typeof description?.props?.text !== 'string') return undefined
  try {
    const value = JSON.parse(description.props.text)
    return value && typeof value === 'object' && value.cleanupStatus !== undefined ? value : undefined
  } catch {
    return undefined
  }
}

async function waitUntil(read, predicate, label, timeoutMs = 150000) {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    const value = read()
    if (predicate(value)) return value
    if (Date.now() >= deadline) throw Error('Timed out waiting for ' + label)
    await new Promise(resolve => setTimeout(resolve, 20))
  }
}

test('one owner-approved Linear PKCE sample through the current Manager and pinned child runtime (synthetic owner; no Main UI or Keychain)', { timeout: 210000 }, async t => {
  if (process.env.TOCKTEAM_LINEAR_OAUTH_ONE_ATTEMPT !== 'YES') {
    t.skip('requires fresh explicit owner approval for one live provider attempt')
    return
  }
  const clientId = process.env.TOCKTEAM_LINEAR_TEST_CLIENT_ID
  if (typeof clientId !== 'string' || !clientIdPattern.test(clientId)) {
    t.skip('requires the existing test registration public Client ID as a runtime environment input')
    return
  }

  const pins = verifyPreparedBindings()
  const [{ UserRaycastInstall }, { UserRaycastManager }, { isUserRaycastAuthUrl }, { observeSpawnedChildren }] = await Promise.all([
    import(pathToFileURL(join(repo, 'src/user-raycast-install.ts')).href),
    import(pathToFileURL(join(repo, 'src/user-raycast-manager.ts')).href),
    import(pathToFileURL(join(repo, 'src/user-raycast-contract.ts')).href),
    import(pathToFileURL(join(repo, 'tests/fixtures/user-raycast-child-retirement.ts')).href),
  ])
  const root = mkdtempSync(join(tmpdir(), 'tockteam-linear-oauth-live-one-attempt-'))
  const rootIdentity = lstatSync(root, { bigint: true })
  assert.ok(rootIdentity.isDirectory() && !rootIdentity.isSymbolicLink() && (rootIdentity.mode & 0o777n) === 0o700n)
  let manager
  let observer
  let page
  let receipt
  let noChildSpawned = false
  let retirementProved = false
  let presentationCount = 0
  let sessionId
  const messages = []
  let errorCount = 0
  t.after(async () => {
    try {
      page?.invalidate()
      if (manager) await manager.close()
      const spawned = observer?.matching(childArgsMatch) ?? []
      if (spawned.length) {
        assert.equal(spawned.length, 1, 'Exactly one original Manager child is permitted')
        assert.ok(receipt && spawned[0].pid === receipt.pid, 'The Manager child must match its original handle receipt')
        for (const child of spawned) child.assertRetired({ group: true })
        retirementProved = true
      } else {
        assert.equal(manager?.childPid, undefined, 'No unobserved Manager child may remain owned')
        noChildSpawned = true
      }
    } finally {
      await page?.close()
      if (noChildSpawned || retirementProved) {
        if (samePrivateRoot(root, rootIdentity)) {
          rmSync(root, { recursive: true, force: false })
          t.diagnostic('Removed the exact private root after no-spawn or original-child group retirement.')
        } else {
          t.diagnostic('Retained the private root because its captured identity or mode changed.')
        }
      } else {
        t.diagnostic('Retained the private root because original-child retirement was not proved.')
      }
    }
  })

  const runtime = join(root, 'runtime')
  mkdirSync(runtime, { mode: 0o700 })
  for (const row of pins.runtimeFiles) copyFileSync(join(runtimeSource, row.name), join(runtime, row.name))
  const installed = new UserRaycastInstall(join(root, 'installed'))
  const selected = installed.prepare(fileURLToPath(fixture), 'search-issues')
  installed.approve(selected.digest)
  installed.enable()
  observer = observeSpawnedChildren(t)
  page = pageForAuthorization()
  page.address = await page.listen()
  const pageUrl = new URL(page.address)
  assert.equal(pageUrl.hostname, '127.0.0.1')
  assert.equal(pageUrl.pathname.startsWith('/authorize/'), true)
  manager = new UserRaycastManager({
    install: installed,
    runtime,
    nodePath: process.execPath,
    artifact,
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
        assert.equal(presentationCount, 1, 'Only one authorization URL may be presented')
        assert.equal(message.extensionId, 'linear')
        assert.equal(message.sessionId, sessionId, 'Authorization must come from the captured Manager session')
        assert.equal(manager.childPid, receipt.pid)
        receipt.assertRunning()
        assert.equal(isUserRaycastAuthUrl(message.url), true)
        assert.ok(new URL(message.url).searchParams.get('client_id') === clientId, 'The Manager authorization URL must use the configured public client ID')
        page.present(message.url, () => {
          if (errorCount !== 0 || manager.childPid !== receipt.pid) return false
          try { receipt.assertRunning(); return true } catch { return false }
        })
      }
    },
    onError() {
      errorCount++
    },
  })
  await manager.start(owner, undefined, selected.digest, 'search-issues')
  const initial = await waitUntil(() => messages.filter(message => message.root).at(-1), Boolean, 'the admitted command Form')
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

  const result = await waitUntil(() => messages.map(attemptStatus).find(Boolean), Boolean, 'the one-attempt status')
  t.diagnostic(JSON.stringify({
    authorizationCompleted: result.authorizationCompleted,
    tokenExchangeStatus: result.tokenExchangeStatus,
    queryStatus: result.queryStatus,
    querySucceeded: result.querySucceeded,
    localTokensCleared: result.localTokensCleared,
    cleanupStatus: result.cleanupStatus,
    cleanupReasons: result.cleanupReasons,
    cleanupCounts: result.cleanupCounts,
    failure: result.failure,
  }))
  assert.equal(result.authorizationCompleted, true)
  assert.equal(result.tokenExchangeStatus, 200)
  assert.equal(result.queryStatus, 200)
  assert.equal(result.querySucceeded, true)
  assert.equal(result.localTokensCleared, true)
  assert.equal(result.cleanupStatus, 'confirmed')
  assert.deepEqual(result.cleanupReasons, [])
  assert.equal(Object.hasOwn(result, 'cleanupHttpStatuses'), false)
  assert.equal(result.failure, null)
  assert.equal(errorCount, 0)
  assert.equal(presentationCount, 1)
})
