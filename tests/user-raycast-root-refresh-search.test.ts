import assert from 'node:assert/strict'
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { createUserRaycastLauncherSearch } from '../src/user-raycast-launcher-search.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-root-refresh-')), identity = lstatSync(root), source = join(root, 'source'), installRoot = join(root, 'installed'), marker = join(root, 'executed')
  mkdirSync(source); copyFileSync(resolve('assets/icon.png'), join(source, 'icon.png'))
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'root-refresh', title: 'Root Refresh', author: 'Fixture Author', commands: [
    { name: 'daily', mode: 'no-view', title: 'Daily Summary', interval: '90s' },
    { name: 'required', mode: 'no-view', title: 'Saved Inputs', interval: '1m', arguments: [{ name: 'secret', type: 'password', required: true }] },
    { name: 'plain', mode: 'no-view', title: 'No Interval' }, { name: 'view', mode: 'view', interval: '1m' },
    { name: 'menu', mode: 'menu-bar', interval: '1m' }, { name: 'bad', mode: 'no-view', interval: 'soon' },
  ] }))
  for (const name of ['daily', 'required', 'plain', 'view', 'menu', 'bad']) writeFileSync(join(source, name + '.js'), `require('node:fs').writeFileSync(${JSON.stringify(marker)},'A status read must never import this')`)
  const install = new UserRaycastInstall(installRoot), candidate = install.prepare(source, 'view'); install.approve(candidate.digest); install.enable()
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: installRoot }), search = createUserRaycastLauncherSearch(() => catalog)
  t.diagnostic('Owned root refresh fixture: ' + JSON.stringify({ path: root, dev: identity.dev, ino: identity.ino }))
  t.after(() => { rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false); t.diagnostic('Removed root refresh fixture: ' + root) })
  return { root, source, marker, installRoot, install, candidate, catalog, search }
}

test('root discovery shows cold interval no-view choices without creating state or importing code', async t => {
  const f = fixture(t), rows = await f.search.loadIndexedItems()
  for (const command of ['daily', 'required']) assert.deepEqual(rows.find(row => row.id.endsWith(':' + command))!.backgroundRefresh, { state: 'off' })
  for (const command of ['plain', 'view', 'menu', 'bad']) assert.equal(Object.hasOwn(rows.find(row => row.id.endsWith(':' + command))!, 'backgroundRefresh'), false)
  assert.equal(f.catalog.selected().id, 'legacy'); assert.equal(f.install.launchInfo()!.command, 'view')
  assert.equal(existsSync(join(f.installRoot, 'state')), false); assert.equal(existsSync(f.marker), false)
})

test('the authenticated inventory carries refresh status without a second settings admission', async t => {
  const f = fixture(t)
  f.install.setNoViewRefresh('daily', f.candidate.digest, true)
  const inventory = f.install.inventory()!
  assert.deepEqual(inventory.commands.find(command => command.command === 'daily')!.backgroundRefresh, { state: 'on' })
  t.mock.method(UserRaycastInstall.prototype, 'noViewRefreshSettings', () => { throw Error('Root discovery must reuse its authenticated inventory') })
  assert.deepEqual((await f.search.loadIndexedItems()).find(row => row.id.endsWith(':daily'))!.backgroundRefresh, { state: 'on' })
  assert.equal(existsSync(f.marker), false)
})

test('root rows use fresh refresh state and generic errors while keeping saved inputs private', async t => {
  const f = fixture(t), run = f.install.recordNoViewManualRun('required', f.candidate.digest, { arguments: { secret: 'Not a Real Password 李' }, launchContext: { private: 'Never Expose This Context' }, fallbackText: 'Never Expose This Fallback' }, 100_000)
  f.install.finishNoViewRefresh('required', f.candidate.digest, run.revision, true)
  f.install.setNoViewRefresh('daily', f.candidate.digest, true)
  const rows = await f.search.loadIndexedItems()
  assert.deepEqual(rows.find(row => row.id.endsWith(':required'))!.backgroundRefresh, { state: 'on', error: 'The background refresh failed. Try again later.' })
  assert.deepEqual(rows.find(row => row.id.endsWith(':daily'))!.backgroundRefresh, { state: 'on' })
  for (const value of [run.revision, 'Not a Real Password', 'Never Expose This Context', 'Never Expose This Fallback', f.root]) assert.equal(JSON.stringify(rows).includes(value), false)
  f.install.setNoViewRefresh('required', f.candidate.digest, false)
  assert.deepEqual((await f.search.loadIndexedItems()).find(row => row.id.endsWith(':required'))!.backgroundRefresh, { state: 'off', error: 'The background refresh failed. Try again later.' })
  const next = f.install.recordNoViewManualRun('required', f.candidate.digest, run.launch!, 200_000); f.install.finishNoViewRefresh('required', f.candidate.digest, next.revision, false)
  assert.deepEqual((await f.search.loadIndexedItems()).find(row => row.id.endsWith(':required'))!.backgroundRefresh, { state: 'off' })
  assert.equal(existsSync(f.marker), false)
})

test('valid private error text stays in the sidecar while inventory, Settings and results expose a generic failure', async t => {
  const f = fixture(t), run = f.install.recordNoViewManualRun('daily', f.candidate.digest, {}, 100_000)
  f.install.finishNoViewRefresh('daily', f.candidate.digest, run.revision, true)
  const path = f.install.statePath(f.candidate.extensionId) + '.command-refresh.v1.json'
  const state = JSON.parse(readFileSync(path, 'utf8')), privateError = 'Private token at ' + f.root
  state.records[0].lastError = privateError
  const bytes = JSON.stringify(state)
  writeFileSync(path, bytes)
  const search = createUserRaycastLauncherSearch(() => f.catalog, { readFallbacks: () => [{ installationId: 'legacy', command: 'daily' }], writeFallbacks: () => {} })
  const inventory = f.install.inventory()!, settings = f.install.noViewRefreshSettings(f.candidate.digest)
  const rootRows = await search.loadIndexedItems(), fallbackRows = await search.searchFallbacks('Safe Error')
  assert.equal(f.install.noViewRefresh('daily', f.candidate.digest).record!.lastError, privateError)
  assert.equal(settings.find(row => row.command === 'daily')!.lastError, 'The background refresh failed. Try again later.')
  for (const row of [inventory.commands.find(row => row.command === 'daily')!, rootRows.find(row => row.id.endsWith(':daily'))!, fallbackRows[0]!]) {
    assert.deepEqual(row.backgroundRefresh, { state: 'on', error: 'The background refresh failed. Try again later.' })
    assert.equal(JSON.stringify(row).includes(privateError), false)
  }
  assert.equal(readFileSync(path, 'utf8'), bytes)
})

test('unreadable refresh details warn only eligible rows and preserve the command list and bad bytes', async t => {
  const f = fixture(t); f.install.setNoViewRefresh('daily', f.candidate.digest, true)
  const path = f.install.statePath(f.candidate.extensionId) + '.command-refresh.v1.json', corrupt = '{private fixture corruption ' + f.root
  writeFileSync(path, corrupt)
  const rows = await f.search.loadIndexedItems()
  assert.equal(rows.length, 6)
  for (const command of ['daily', 'required']) assert.deepEqual(rows.find(row => row.id.endsWith(':' + command))!.backgroundRefresh, { state: 'unavailable', error: 'Background refresh details could not be read. Review this installation.' })
  for (const command of ['plain', 'view', 'menu', 'bad']) assert.equal(Object.hasOwn(rows.find(row => row.id.endsWith(':' + command))!, 'backgroundRefresh'), false)
  assert.equal(readFileSync(path, 'utf8'), corrupt); assert.equal(JSON.stringify(rows).includes(f.root), false); assert.equal(existsSync(f.marker), false)
})

test('fallback rows and another enabled namespace show their own current refresh status', async t => {
  const f = fixture(t), source = join(f.root, 'other-source'); mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'root-refresh', title: 'Independent Refresh', author: 'Other Fixture Author', commands: [{ name: 'daily', mode: 'no-view', interval: '1m' }] }))
  writeFileSync(join(source, 'daily.js'), 'throw Error("The independent command stays inert")')
  const pending = await f.catalog.prepare(source, 'daily'), other = await f.catalog.approve(pending.digest); other.install.enable(); other.install.setNoViewRefresh('daily', pending.digest, true)
  await f.catalog.select('legacy', f.candidate.digest)
  const search = createUserRaycastLauncherSearch(() => f.catalog, { readFallbacks: () => [{ installationId: 'legacy', command: 'daily' }, { installationId: other.id, command: 'daily' }], writeFallbacks: () => {} })
  for (const rows of [await search.loadIndexedItems(), await search.searchFallbacks('Status Query')]) {
    assert.deepEqual(rows.find(row => row.id.includes(':legacy:daily'))!.backgroundRefresh, { state: 'off' })
    assert.deepEqual(rows.find(row => row.id.includes(':' + other.id + ':daily'))!.backgroundRefresh, { state: 'on' })
  }
  assert.equal(f.catalog.selected().id, 'legacy'); assert.equal(existsSync(f.marker), false)
})
