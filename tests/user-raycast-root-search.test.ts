import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import type { LauncherActionRecord, LauncherInternalResultItem } from '../src/launcher-actions.ts'
import { createLauncherCoreSearch } from '../src/launcher-core-search.ts'
import { LINEAR_BUILD, LINEAR_SEARCH, LINEAR_VIEWS } from '../src/user-raycast-linear-package.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { createUserRaycastLauncherSearch, USER_RAYCAST_SEARCH_HANDLER, USER_RAYCAST_SEARCH_SOURCE } from '../src/user-raycast-launcher-search.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-root-search-test-'))
  const catalogRoot = join(root, 'catalog'), legacyRoot = join(root, 'legacy'), marker = join(root, 'executed')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = (name: string, author: string, commands: Array<Record<string, unknown>>, version = '1') => {
    const folder = mkdtempSync(join(root, 'source-'))
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name, author, title: `${name} title`, version, commands }))
    for (const command of commands) if (typeof command.name === 'string') {
      writeFileSync(join(folder, `${command.name}.js`), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'command imported')`)
    }
    return folder
  }
  const catalog = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot })
  const admit = async (folder: string, command: string) => {
    const staged = await catalog.prepare(folder, command)
    const approved = await catalog.approve(staged.digest)
    approved.install.enable()
    return approved
  }
  return { root, catalogRoot, legacyRoot, marker, source, catalog, admit }
}

function action(item: LauncherInternalResultItem): LauncherActionRecord {
  return {
    actionId: 'launcher-action:test', argument: item.defaultAction.argument, expiresAt: Date.now() + 60_000,
    isDefaultAction: true, handlerKey: item.defaultAction.handlerKey, hideWindowAfterInvocation: false,
    owner: { role: 'launcher', webContentsId: 1 }, requiresConfirmation: false,
    resultItemId: item.id, resultSetId: 'launcher-results:1', sourceExtension: item.sourceExtension,
    acceptsCommandInput: true,
  }
}

const command = (name: string, mode: unknown = 'view', subtitle?: string) => ({ name, mode, ...(subtitle === undefined ? {} : { subtitle }) })

test('Linear finds all nine enabled read-only views in both engines without losing command nicknames or visibility', async t => {
  const entry = (id: string, digest: string, commands: readonly string[], enabled = true) => ({
    id, inventory: { enabled, candidate: { title: 'Linear', extensionId: 'linear', digest },
      commands: commands.map(command => ({ command, mode: 'view', launch: { digest, command, title: command.replaceAll('-', ' '), arguments: [] } })) },
  })
  const provider = (...entries: ReturnType<typeof entry>[]) => createUserRaycastLauncherSearch(() =>
    ({ iterateEntries: () => entries } as unknown as UserRaycastInstallCatalog))
  const { loadIndexedItems } = provider(
    entry('legacy', LINEAR_VIEWS.digest, LINEAR_VIEWS.commands),
    entry('c'.repeat(64), LINEAR_VIEWS.digest, LINEAR_VIEWS.commands, false),
  )
  const projects = 'user-raycast:legacy:search-projects'
  const core = createLauncherCoreSearch({ loadIndexedItems,
    initialCommandAliases: [{ installationId: 'legacy', command: 'search-projects', alias: 'Roadmap' }] })
  const hidden = createLauncherCoreSearch({ loadIndexedItems, initialExcludedItemIds: [projects] })
  t.after(async () => { await core.close(); await hidden.close() })
  for (const searchEngineId of ['fuzzysort', 'Fuse.js'] as const) {
    const options = { fuzziness: 0.5, maxSearchResultItems: 20, searchEngineId }
    for (const fuzziness of [0.5, 0]) {
      const results = (await core.search('linear', { ...options, fuzziness })).after
      assert.deepEqual(results.map(item => item.id).sort(), LINEAR_VIEWS.commands.map(command => 'user-raycast:legacy:' + command).sort(),
        `${searchEngineId} with fuzziness ${fuzziness}`)
    }
    assert.equal((await core.search('Roadmap', options)).after[0]?.id, projects)
    assert.equal((await core.search('Search Projects', options)).after[0]?.id, projects)
    assert.equal((await hidden.search('Linear', options)).after.length, 8)
  }
  const other = provider(entry('legacy', LINEAR_SEARCH.digest, ['search-issues', 'create-issue']),
    entry('a'.repeat(64), LINEAR_BUILD.digest, ['search-issues']), entry('b'.repeat(64), LINEAR_VIEWS.digest, ['create-issue']))
  const rows = await other.loadIndexedItems()
  assert.deepEqual(rows.filter(row => row.searchAliases?.includes('Linear')).map(row => row.id), ['user-raycast:legacy:search-issues'])
})

test('indexes enabled commands by exact installation namespace without importing command files', async t => {
  const f = fixture(t)
  const legacy = new UserRaycastInstall(f.legacyRoot)
  const legacySource = f.source('same-extension', 'First Author', [command('primary'), command('secondary')])
  const legacyCandidate = legacy.prepare(legacySource, 'primary'); legacy.approve(legacyCandidate.digest); legacy.enable()
  const catalog = new UserRaycastInstallCatalog({ root: f.catalogRoot, legacyRoot: f.legacyRoot })
  const otherSource = f.source('same-extension', 'Second Author', [command('primary'), command('secondary')])
  const staged = await catalog.prepare(otherSource, 'primary'), other = await catalog.approve(staged.digest)
  other.install.enable(); await catalog.select('legacy', legacyCandidate.digest)
  const search = createUserRaycastLauncherSearch(() => catalog), rows = await search.loadIndexedItems()
  assert.equal(catalog.selected().id, 'legacy')
  const primary = rows.find(row => row.id === 'user-raycast:legacy:primary')!
  const secondary = rows.find(row => row.id === `user-raycast:${other.id}:secondary`)!
  assert.ok(primary); assert.ok(secondary)
  assert.notEqual(primary.id, rows.find(row => row.id === `user-raycast:${other.id}:primary`)!.id)
  assert.equal(rows.length, 4)
  for (const row of rows) {
    assert.equal(row.sourceExtension, USER_RAYCAST_SEARCH_SOURCE)
    assert.equal(row.defaultAction.handlerKey, USER_RAYCAST_SEARCH_HANDLER)
    assert.equal(row.defaultAction.acceptsCommandInput, true)
    assert.equal('fallback' in row.defaultAction, false)
  }
  const selectedBefore = catalog.selected().install.installedIdentity()!.candidate.command
  assert.equal(search.resolve(action(secondary)).command, 'secondary')
  assert.equal(search.inspect(action(secondary)).fallback, false)
  assert.equal(catalog.selected().id, 'legacy')
  assert.equal(catalog.selected().install.installedIdentity()!.candidate.command, selectedBefore)
  assert.equal(existsSync(f.marker), false, 'Discovery and action admission must not import command code')
})

test('re-admits an action against disable, update, removal, and trust digest tampering', async t => {
  const f = fixture(t), search = createUserRaycastLauncherSearch(() => f.catalog)
  const source = f.source('owned-extension', 'Owner', [command('run')]), installed = await f.admit(source, 'run')
  const row = (await search.loadIndexedItems()).find(item => item.id === `user-raycast:${installed.id}:run`)!, record = action(row)
  installed.install.disable()
  assert.throws(() => search.resolve(record), /changed|unavailable|disabled/i)
  installed.install.enable()
  writeFileSync(join(source, 'run.js'), 'exports.default = function Updated() {}')
  const update = await f.catalog.prepare(source, 'run'); await f.catalog.approve(update.digest)
  assert.throws(() => search.resolve(record), /changed|unavailable/i)
  const current = f.catalog.installation(installed.id); current.enable()
  const refreshed = (await search.loadIndexedItems()).find(item => item.id === `user-raycast:${installed.id}:run`)!
  const tampered = action(refreshed)
  writeFileSync(join(f.catalogRoot, installed.id, 'trust.json'), JSON.stringify({ version: 1, digest: '0'.repeat(64), enabled: true }))
  assert.throws(() => search.resolve(tampered), /changed|unavailable|approval|trust/i)
  await f.catalog.remove(installed.id)
  assert.throws(() => search.resolve(record), /unknown|changed|unavailable|ENOENT|no such file/i)
  assert.equal(existsSync(f.marker), false)
})

test('keeps healthy commands visible when manifest metadata is unavailable and refreshes subtitles', async t => {
  const f = fixture(t), search = createUserRaycastLauncherSearch(() => f.catalog)
  const source = f.source('metadata-extension', 'Owner', [command('healthy', 'view', 'Original caption'), command('bad', 'unsupported')])
  const installed = await f.admit(source, 'healthy')
  const first = await search.loadIndexedItems()
  assert.deepEqual(first.map(row => row.id), [`user-raycast:${installed.id}:healthy`])
  assert.equal(search.lastError, 'Some extension commands are unavailable. Review Extensions.')
  const store = f.catalog.installation(installed.id)
  store.updateCommandMetadata('metadata-extension', 'healthy', installed.install.status().digest, { subtitle: 'Fresh caption' })
  const next = await search.loadIndexedItems()
  assert.equal(next[0]?.description, 'Fresh caption')
  assert.notEqual(next, first)
  assert.equal(existsSync(f.marker), false)
})

test('indexes only declared commands when installed manifests also contain tools and an AI provider', async t => {
  const f = fixture(t), search = createUserRaycastLauncherSearch(() => f.catalog)
  const source = f.source('entrypoint-boundary', 'Owner', [command('show'), command('secondary')])
  const manifestPath = join(source, 'package.json')
  const manifest = { ...JSON.parse(readFileSync(manifestPath, 'utf8')), tools: [
    { name: 'show', title: 'Tool Name Collision' }, { name: 'tool-only', title: 'Tool Only' },
  ], ai: { modelProvider: './provider.js', instructions: 'Preserve approved metadata' } }
  writeFileSync(manifestPath, JSON.stringify(manifest))
  writeFileSync(join(source, 'tool-only.js'), `require('node:fs').writeFileSync(${JSON.stringify(f.marker)}, 'tool evaluated')`)
  writeFileSync(join(source, 'provider.js'), `require('node:fs').writeFileSync(${JSON.stringify(f.marker)}, 'provider evaluated')`)
  const manifestBytes = readFileSync(manifestPath)
  const installed = await f.admit(source, 'show')
  const catalog = new UserRaycastInstallCatalog({ root: f.catalogRoot, legacyRoot: f.legacyRoot })
  const reopened = createUserRaycastLauncherSearch(() => catalog)
  const rows = await reopened.loadIndexedItems()

  assert.deepEqual(readFileSync(join(f.catalogRoot, installed.id, 'current', 'package.json')), manifestBytes)
  assert.deepEqual(rows.map(row => row.id), [
    `user-raycast:${installed.id}:show`, `user-raycast:${installed.id}:secondary`,
  ])
  assert.equal(catalog.installation(installed.id).inventory()?.commands.map(value => value.command).join(','), 'show,secondary')
  assert.equal(reopened.resolve(action(rows[0]!)).command, 'show')
  assert.equal(existsSync(f.marker), false, 'Inventory, catalog reopen, root search and action admission remain inert')
  assert.deepEqual(await search.loadIndexedItems(), rows)
})

test('a tools-only manifest cannot replace or publish over the current approved command installation', async t => {
  const f = fixture(t), search = createUserRaycastLauncherSearch(() => f.catalog)
  const installed = await f.admit(f.source('tools-only-boundary', 'Owner', [command('retained')]), 'retained')
  const prior = installed.install.installedIdentity()!
  const source = f.source('tools-only-boundary', 'Owner', [])
  const manifestPath = join(source, 'package.json')
  const manifest = { ...JSON.parse(readFileSync(manifestPath, 'utf8')), tools: [
    { name: 'tool-only', title: 'Tool Only' },
  ], ai: { modelProvider: './provider.js' } }
  writeFileSync(manifestPath, JSON.stringify(manifest))
  writeFileSync(join(source, 'tool-only.js'), `require('node:fs').writeFileSync(${JSON.stringify(f.marker)}, 'tool evaluated')`)
  writeFileSync(join(source, 'provider.js'), `require('node:fs').writeFileSync(${JSON.stringify(f.marker)}, 'provider evaluated')`)

  await assert.rejects(f.catalog.prepare(source), /Selected command is unavailable/)
  assert.equal(f.catalog.pending(), undefined)
  assert.deepEqual(f.catalog.installation(installed.id).installedIdentity(), prior)
  assert.equal(f.catalog.installation(installed.id).status().enabled, true)
  assert.deepEqual((await search.loadIndexedItems()).map(row => row.id), [`user-raycast:${installed.id}:retained`])
  assert.equal(existsSync(f.marker), false, 'Failed tools-only review and retained command discovery remain inert')
})

test('turns a corrupt cold catalog into an empty generic result without leaking paths', async t => {
  const f = fixture(t)
  mkdirSync(f.catalogRoot, { recursive: true })
  writeFileSync(join(f.catalogRoot, 'catalog.v1.json'), 'not json')
  const search = createUserRaycastLauncherSearch(() => f.catalog)
  assert.deepEqual(await search.loadIndexedItems(), [])
  assert.equal(search.lastError, 'Installed commands could not be read. Review Extensions.')
  assert.equal(search.lastError?.includes(f.root), false)
})

test('roster discovery yields to launcher cancellation before publishing stale installed commands', async t => {
  const f = fixture(t)
  await f.admit(f.source('first-roster', 'First Owner', [command('run')]), 'run')
  await f.admit(f.source('second-roster', 'Second Owner', [command('run')]), 'run')
  const search = createUserRaycastLauncherSearch(() => f.catalog), controller = new AbortController()
  const cancellation = setImmediate(() => controller.abort())
  try {
    await assert.rejects(Promise.resolve(search.loadIndexedItems(controller.signal)), /cancel|abort/i)
  } finally { clearImmediate(cancellation) }
  assert.equal(existsSync(f.marker), false)
})
