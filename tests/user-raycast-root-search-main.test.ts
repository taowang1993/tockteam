import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
// @ts-expect-error First-party production binding helper.
import { rootSearchMainBindings } from '../scripts/user-raycast-root-search-proof.mjs'
import { createLauncherCoreSearch } from '../src/launcher-core-search.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { createUserRaycastLauncherSearch, USER_RAYCAST_SEARCH_SOURCE } from '../src/user-raycast-launcher-search.ts'
import { LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING } from '../src/launcher-installed-command-visibility.ts'

for (const mode of ['view', 'no-view'] as const) test(`ordinary production search offers enabled installed ${mode} commands without importing code or selecting them`, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-root-search-')), source = join(root, 'source'), marker = join(root, 'executed'), legacyRoot = join(root, 'installed')
  t.after(() => rmSync(root, { recursive: true, force: true })); mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'root-search-fixture', title: 'Offline Fixture', commands: [{ name: 'show', mode, title: 'Inspect Offline Fixture', subtitle: 'Approved Search', ...(mode === 'no-view' ? { interval: '1m' } : {}) }] }))
  writeFileSync(join(source, 'show.js'), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'Never import search rows')`)
  const install = new UserRaycastInstall(legacyRoot), candidate = install.prepare(source); install.approve(candidate.digest); install.enable()
  const userRaycastCatalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot })
  const persisted: unknown[] = [], empty = { before: [], after: [] }, provider = { loadIndexedItems: async () => [], searchInstant: async () => empty }
  const context = {
    createLauncherCoreSearch, userRaycastCatalog, userRaycastSearch: createUserRaycastLauncherSearch(() => userRaycastCatalog), USER_RAYCAST_SEARCH_SOURCE, trustedRaycastBootstrap: Promise.resolve(), createTockTeamDestinationResults: async () => empty,
    LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING,
    trustedRaycastCatalog: () => [], trustedRaycastChannel: { active: false }, trustedRaycastTrust: undefined, trustedRaycastKaomojiTrust: undefined, trustedRaycastCanIUseTrust: undefined, trustedRaycastCatalogAvailability: () => ({}),
    local: provider, discovery: provider, fileSearch: provider, network: provider, os: provider, terminal: provider, workflow: provider, launcherFileSearchQuery: (term: string) => term,
    repository: { getSetting: (_key: string, fallback: unknown) => Array.isArray(fallback) ? [] : fallback, readIndex: () => [], readRanking: () => [], appendLog: async () => {}, writeIndex: async (items: unknown) => { persisted.push(items) } }, platform: 'macOS',
  }
  const code = ts.transpileModule(`(${rootSearchMainBindings()})`, { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText
  const core = runInNewContext(code, context) as ReturnType<typeof createLauncherCoreSearch>; t.after(async () => await core.close())
  const result = await core.search('Inspect Offline', { fuzziness: 0.5, maxSearchResultItems: 50, searchEngineId: 'fuzzysort' })
  assert.deepEqual(result.after.map(item => item.name), ['Inspect Offline Fixture'])
  assert.equal(result.after[0]!.description, 'Approved Search')
  if (mode === 'no-view') assert.deepEqual(result.after[0]!.backgroundRefresh, { state: 'off' })
  else assert.equal(Object.hasOwn(result.after[0]!, 'backgroundRefresh'), false)
  assert.ok(!JSON.stringify(result).includes(root)); assert.ok(!JSON.stringify(persisted).includes('Inspect Offline Fixture'))
  assert.equal(userRaycastCatalog.selected().id, 'legacy'); assert.equal(existsSync(marker), false)
})
