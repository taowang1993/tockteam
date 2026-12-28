// Use the reviewed SDK output as data only. These checks never start the extension.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { prepareLinearViews } from '../../../scripts/prepare-linear-search.mjs'
import { UserRaycastInstallCatalog } from '../../../src/user-raycast-catalog.ts'
import { LINEAR_SEARCH, LINEAR_VIEWS } from '../../../src/user-raycast-linear-package.ts'
import { bindLinearSearch, createUserRaycastOAuthRegistrations } from '../../../src/user-raycast-oauth-host.ts'
import { createUserRaycastPkceRequest } from '../../../src/user-raycast-oauth.ts'

// Only run the reviewed public registration lookup from the packaged Desktop code.
// The fixture supplies disposable catalog objects. It never launches Electron.
function reviewedLookup(mainFile) {
  const source = readFileSync(mainFile, 'utf8')
  const start = source.indexOf('const credentialCatalog = userRaycastCatalog;')
  const end = source.indexOf('return new UserRaycastManager({', start)
  assert.ok(start > 0 && end > start)
  const snippet = source.slice(start, end).trim()
  assert.equal(createHash('sha256').update(snippet).digest('hex'),
    '9151db6a42b07b6a22e5a4ffdd909b53c7200abe62663ae7e99f022c73cf2201')
  return '(() => { ' + snippet + '\nreturn oauthRegistration })()'
}

function readRegistration(source, install, catalog, registry) {
  const host = { install, userRaycastCatalog: catalog, userRaycastOAuthRegistrations: registry,
    quitting: false, userRaycastSourceBusy: false, trustedRaycastDenyEffectsProofEnabled: false }
  const lookup = runInNewContext(source, host, {
    timeout: 1000, contextCodeGeneration: { strings: false, wasm: false },
  })
  return { host, lookup }
}

test('a read-only view uses its own registration when the catalog reopens', async t => {
  const input = process.env.TOCKTEAM_LINEAR_OUTPUT
  const main = process.env.TOCKTEAM_LINEAR_INSTALLED_MAIN
  assert.ok(input && main, 'Set TOCKTEAM_LINEAR_OUTPUT and TOCKTEAM_LINEAR_INSTALLED_MAIN')
  const source = reviewedLookup(main)
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'linear-registration.noindex-')))
  const { dev, ino } = lstatSync(root)
  t.after(() => {
    const stat = lstatSync(root)
    assert.ok(stat.isDirectory() && stat.dev === dev && stat.ino === ino)
    rmSync(root, { recursive: true })
    assert.equal(existsSync(root), false)
  })
  const folder = join(root, 'views')
  const digest = prepareLinearViews(input, folder)
  assert.equal(digest, LINEAR_VIEWS.digest)
  const paths = { root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') }
  const catalog = new UserRaycastInstallCatalog(paths)
  const candidate = await catalog.prepare(folder, 'search-projects')
  assert.equal(candidate.digest, digest)
  const approved = await catalog.approve(digest)
  assert.equal(approved.install.status().enabled, false)
  approved.install.enable()
  const cold = new UserRaycastInstallCatalog(paths)
  const { id: installationId, install } = cold.selected()
  assert.equal(installationId, approved.id)
  assert.match(installationId, /^[a-f0-9]{64}$/u)
  assert.equal(install.status().enabled, true)
  const identity = { installationId, extensionId: 'linear', digest, providerId: 'linear',
    endpoint: 'https://linear.app/oauth/authorize', redirectURI: 'http://127.0.0.1:38437/linear/callback',
    clientId: 'f'.repeat(32) }
  const registry = entry => createUserRaycastOAuthRegistrations(JSON.stringify([entry]))
  const valid = registry(identity)
  const active = () => true
  for (const command of LINEAR_VIEWS.commands) {
    await t.test(command, () => {
      const origin = { digest, extensionId: 'linear', mode: 'view', launchType: 'userInitiated', command }
      const { host, lookup } = readRegistration(source, install, cold, valid)
      const { endpoint, redirectURI, clientId } = identity
      const request = createUserRaycastPkceRequest({ endpoint, redirectURI, clientId, scope: 'read', extraParameters: { actor: 'user' } })
      const url = request.toURL()
      const binding = bindLinearSearch(origin, lookup, active)
      assert.equal(binding.clientId, identity.clientId)
      assert.ok(binding.accepts(url, active))
      for (const change of [{ installationId: 'legacy' }, { digest: LINEAR_SEARCH.digest }]) {
        const stale = readRegistration(source, install, cold, registry({ ...identity, ...change }))
        assert.throws(() => bindLinearSearch(origin, stale.lookup, active), /matching read-only registration/)
      }
      for (const flag of ['trustedRaycastDenyEffectsProofEnabled', 'quitting', 'userRaycastSourceBusy']) {
        host[flag] = true
        assert.equal(binding.accepts(url, active), false)
        assert.throws(() => bindLinearSearch(origin, lookup, active), /matching read-only registration/)
        host[flag] = false
      }
      host.userRaycastOAuthRegistrations = registry({ ...identity, clientId: 'e'.repeat(32) })
      assert.equal(binding.accepts(url, active), false)
      host.userRaycastOAuthRegistrations = createUserRaycastOAuthRegistrations('[]')
      assert.equal(binding.accepts(url, active), false)
      host.userRaycastOAuthRegistrations = valid
      host.userRaycastCatalog = catalog
      assert.equal(binding.accepts(url, active), false)
      host.userRaycastCatalog = cold
      assert.equal(binding.accepts(url, () => false), false)
      assert.ok(binding.accepts(url, active))
    })
  }
})
