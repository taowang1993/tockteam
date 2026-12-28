// Run from the repository root with TOCKTEAM_LINEAR_OUTPUT set to the reviewed SDK output.
// The extension is read as data. Only the test worker below runs in the command process.
import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { prepareLinearSearch, prepareLinearViews } from '../../../scripts/prepare-linear-search.mjs'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import { argumentMainBindings } from '../../../scripts/user-raycast-argument-proof.mjs'
import { UserRaycastInstallCatalog } from '../../../src/user-raycast-catalog.ts'
import { LINEAR_SEARCH, LINEAR_VIEWS } from '../../../src/user-raycast-linear-package.ts'
import { UserRaycastManager } from '../../../src/user-raycast-manager.ts'
import { createUserRaycastOAuthRegistrations } from '../../../src/user-raycast-oauth-host.ts'
import { createUserRaycastPkceRequest } from '../../../src/user-raycast-oauth.ts'
import { observeSpawnedChildren } from '../../../tests/fixtures/user-raycast-child-retirement.ts'

const clientId = 'b'.repeat(32)
const endpoint = 'https://linear.app/oauth/authorize'
const redirectURI = 'http://127.0.0.1:38437/linear/callback'

// Exercise Desktop's actual registration lookup, with an isolated installation and fake provider.
function mainRegistration(install, catalog, registry) {
  const source = argumentMainBindings({ commandOwner: true, nativeMenu: true, menuRefresh: true }).owner
  const start = source.indexOf('const credentialCatalog = userRaycastCatalog')
  const end = source.indexOf('return new UserRaycastManager({', start)
  assert.ok(start > 0 && end > start)
  const binding = `(() => { ${source.slice(start, end)}\nreturn oauthRegistration })()`
  const code = ts.transpileModule(binding, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText
  const host = { install, userRaycastCatalog: catalog, userRaycastOAuthRegistrations: registry,
    quitting: false, userRaycastSourceBusy: false, trustedRaycastDenyEffectsProofEnabled: false }
  return { host, lookup: runInNewContext(code, host, { timeout: 3000 }) }
}

function worker(url, command) {
  return `
    import assert from 'node:assert/strict'
    const env = process.env
    assert.equal(env.TOCKTEAM_LINEAR_SEARCH_CLIENT_ID, 'b'.repeat(32))
    assert.equal(env.TOCKTEAM_LINEAR_TEST_CLIENT_ID, undefined)
    assert.equal(env.TOCKTEAM_RAYCAST_OAUTH_REGISTRATIONS, undefined)
    assert.equal(env.TOCKTEAM_USER_RAYCAST_COMMAND, ${JSON.stringify(command)})
    process.on('SIGTERM', () => process.exit(0))
    process.stdin.resume()
    process.stdin.on('end', () => process.exit(0))
    setTimeout(() => process.exit(2), 8000).unref()
    console.log(JSON.stringify({
      type: 'auth-url', extensionId: env.TOCKTEAM_USER_RAYCAST_ID,
      sessionId: env.TOCKTEAM_USER_RAYCAST_SESSION, revision: 0, url: ${JSON.stringify(url)}
    }))
  `
}

test('only the currently registered read-only search can present its URL', t =>
  checkView(t, prepareLinearSearch, LINEAR_SEARCH, 'search-issues'))

test('a separately installed read-only project list rechecks its own registration before presenting a URL', t =>
  checkView(t, prepareLinearViews, LINEAR_VIEWS, 'search-projects'))

async function checkView(t, prepare, reviewed, command) {
  const input = process.env.TOCKTEAM_LINEAR_OUTPUT
  assert.ok(input, 'Set TOCKTEAM_LINEAR_OUTPUT to the reviewed SDK output')
  const children = observeSpawnedChildren(t)
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'linear-presentation.noindex-')))
  const { dev, ino } = lstatSync(root)
  const receipts = []
  t.after(() => {
    for (const child of receipts) child.assertRetired()
    const stat = lstatSync(root)
    assert.ok(stat.isDirectory() && stat.dev === dev && stat.ino === ino)
    rmSync(root, { recursive: true })
    assert.equal(existsSync(root), false)
  })

  const prepared = join(root, 'prepared')
  const digest = prepare(input, prepared)
  assert.equal(digest, reviewed.digest)
  const paths = { root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') }
  const catalog = new UserRaycastInstallCatalog(paths)
  const choice = await catalog.prepare(prepared, command)
  assert.equal(choice.digest, digest)
  const approved = await catalog.approve(digest)
  assert.equal(approved.install.status().enabled, false)
  approved.install.enable()
  const cold = new UserRaycastInstallCatalog(paths)
  const { id: installationId, install } = cold.selected()
  assert.match(installationId, /^[a-f0-9]{64}$/u)
  assert.equal(installationId, approved.id)
  assert.equal(install.status().enabled, true)
  const identity = { installationId, extensionId: 'linear', digest, providerId: 'linear' }
  const registry = createUserRaycastOAuthRegistrations(JSON.stringify([{ ...identity, endpoint, redirectURI, clientId }]))
  const { host, lookup } = mainRegistration(install, cold, registry)
  const query = { providerId: 'linear', redirectMethod: 'web' }
  const current = () => true
  assert.equal(lookup(identity, query, current)?.clientId, clientId)
  assert.equal(lookup(identity, query, () => false), undefined)
  for (const flag of ['quitting', 'userRaycastSourceBusy', 'trustedRaycastDenyEffectsProofEnabled']) {
    host[flag] = true
    assert.equal(lookup(identity, query, current), undefined)
    host[flag] = false
  }
  host.userRaycastCatalog = catalog
  assert.equal(lookup(identity, query, current), undefined)
  host.userRaycastCatalog = cold
  const runtime = join(root, 'first-party-worker')
  mkdirSync(runtime)
  writeFileSync(join(runtime, 'api.mjs'), 'throw Error("Unexpected API import")', { flag: 'wx' })
  for (const scenario of ['registered', 'wrong-client', 'removed', 'disabled', 'restored']) {
    const url = createUserRaycastPkceRequest({
      endpoint, redirectURI, clientId: scenario === 'wrong-client' ? 'e'.repeat(32) : clientId,
      scope: 'read', extraParameters: { actor: 'user' },
    }).toURL()
    writeFileSync(join(runtime, 'child.mjs'), worker(url, command))
    const forwarded = [], errors = []
    let reads = 0
    const manager = new UserRaycastManager({
      install, runtime, nodePath: process.execPath, linearClientId: 'a'.repeat(32),
      artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
      onError: (_, error) => errors.push(error.message),
      onMessage: (_, message) => { if (message.type === 'auth-url') forwarded.push(message.url) },
      oauthRegistration(origin, query, current) {
        reads++
        if (reads === 2 && scenario === 'removed') return
        if (reads === 2 && scenario === 'disabled') install.disable()
        return lookup(origin, query, current)
      },
    })
    try {
      const started = manager.start({ webContentsId: 15 }, {}, digest, command)
      if (manager.childPid) receipts.push(children.capture(manager.childPid))
      if (scenario === 'registered' || scenario === 'restored') {
        await started
        assert.equal(forwarded.length, 1)
        assert.ok(forwarded[0] === url)
      } else {
        await assert.rejects(started, /Unapproved OAuth request/)
        assert.equal(forwarded.length, 0)
      }
      assert.equal(reads, scenario === 'wrong-client' ? 1 : 2)
    } finally {
      await manager.close()
      assert.equal(manager.childPid, undefined)
      if (scenario === 'disabled') install.enable()
    }
    assert.deepEqual(errors, forwarded.length ? [] : ['Unapproved OAuth request'])
    t.diagnostic(`${scenario} forwarded ${forwarded.length} URL(s)`)
  }
  assert.equal(receipts.length, 5)
  assert.equal(existsSync(paths.legacyRoot), false)
}
