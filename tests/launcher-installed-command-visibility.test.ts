import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { createLauncherCoreSearch } from '../src/launcher-core-search.ts'
import { LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING } from '../src/launcher-installed-command-visibility.ts'
// @ts-expect-error First-party production binding helper; Main and Electron are never imported.
import { rootSearchMainBindings } from '../scripts/user-raycast-root-search-proof.mjs'

test('Main skips installed text-action discovery while its global display choice is off', async () => {
  let visible = false, calls = 0
  const rows = [{ id: 'inert-saved-text-action' }]
  const options = runInNewContext(rootSearchMainBindings(), {
    createLauncherCoreSearch: (value: unknown) => value,
    LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING, USER_RAYCAST_SEARCH_SOURCE: 'User Extensions', platform: 'darwin',
    repository: {
      getSetting: (key: string, fallback: unknown) => key === LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING ? visible : fallback,
      readIndex: () => [], readRanking: () => ({}),
    },
    userRaycastSearch: { searchFallbacks: async (query: string) => { calls++; assert.equal(query, 'Saved text'); return rows } },
  }) as { searchFallbacks: (query: string) => Promise<readonly unknown[]> | readonly unknown[] }
  assert.equal((await options.searchFallbacks('Saved text')).length, 0)
  assert.equal(calls, 0, 'Hidden text actions must not authenticate bundles on the search path')
  visible = true
  assert.equal(await options.searchFallbacks('Saved text'), rows)
  assert.equal(calls, 1)
  visible = false
  assert.equal((await options.searchFallbacks('Saved text')).length, 0)
  assert.equal(calls, 1)
})

test('the global display choice hides installed commands while preserving their saved choices and provider inventory', async () => {
  const installationId = 'a'.repeat(64), id = `user-raycast:${installationId}:run`, other = 'destination:other'
  const aliases = [{ installationId, command: 'run', alias: 'My Installed Command' }]
  const favoriteItemIds = [id, other]
  let scans = 0
  const command = { id, name: 'Original Command', sourceExtension: 'User Extensions', description: 'Inert installed command', defaultAction: { argument: 'original-target', handlerKey: 'user-raycast-open', description: 'Open Command' } }
  const core = createLauncherCoreSearch({
    initialInstalledCommandsVisible: false,
    initialFavoriteItemIds: favoriteItemIds, initialCommandAliases: aliases,
    loadIndexedItems: async () => { scans++; return [command, { id: other, name: 'Other', sourceExtension: 'TockTeam', description: 'Inert destination', defaultAction: { argument: 'other', handlerKey: 'focus-workbench', description: 'Open' } }] },
  })
  try {
    for (const searchEngineId of ['fuzzysort', 'Fuse.js'] as const) {
      const options = { fuzziness: 0, maxSearchResultItems: 10, searchEngineId }
      const hidden = await core.search('', options)
      assert.deepEqual(hidden.before.map(item => item.id), [other])
      assert.equal(hidden.status.indexedItemCount, 2, 'The display choice must not unload the provider inventory')
      assert.equal((await core.search('My Installed Command', options)).sections.some(section => section.items.some(item => item.id === id)), false)
      core.replacePersistentSettings({ excludedItemIds: [id], favoriteItemIds, commandAliases: aliases, installedCommandsVisible: true })
      assert.deepEqual((await core.search('', options)).before.map(item => item.id), [other], 'Showing the category retains individual hidden choices')
      core.replacePersistentSettings({ excludedItemIds: [], favoriteItemIds, commandAliases: aliases, installedCommandsVisible: true })
      const shown = await core.search('My Installed Command', options)
      assert.equal(shown.before[0]?.id, id)
      assert.equal(shown.before[0]?.name, command.name)
      assert.deepEqual(shown.before[0]?.defaultAction, command.defaultAction)
      core.replacePersistentSettings({ excludedItemIds: [], favoriteItemIds, commandAliases: aliases, installedCommandsVisible: false })
    }
    assert.equal(scans, 1)
  } finally { await core.close() }
})

test('hidden installed commands also hide their saved text-action rows without losing those choices', async () => {
  const installationId = 'a'.repeat(64), id = `user-raycast:${installationId}:run`
  const fallback = { id: `user-raycast-fallback:${installationId}:run`, name: 'Saved Command', description: 'Use the current search text', sourceExtension: 'User Extensions',
    defaultAction: { argument: 'inert-saved-selector', handlerKey: 'user-raycast-fallback', description: 'Use Search Text' } }
  const other = { ...fallback, id: 'ordinary-fallback', sourceExtension: 'TockTeam' }
  const choices = [fallback]
  const core = createLauncherCoreSearch({ initialExcludedItemIds: [id], loadIndexedItems: async () => [], searchFallbacks: async () => [...choices, other] })
  try {
    for (const searchEngineId of ['fuzzysort', 'Fuse.js'] as const) {
      const options = { fuzziness: 0, maxSearchResultItems: 10, searchEngineId }
      assert.deepEqual((await core.search('Text to use', options)).after.map(item => item.id), [other.id])
      core.replacePersistentSettings({ excludedItemIds: [], favoriteItemIds: [], installedCommandsVisible: false })
      assert.deepEqual((await core.search('Text to use', options)).after.map(item => item.id), [other.id])
      core.replacePersistentSettings({ excludedItemIds: [], favoriteItemIds: [], installedCommandsVisible: true })
      const restored = (await core.search('Text to use', options)).after
      assert.deepEqual(restored.map(item => item.id), [fallback.id, other.id])
      assert.deepEqual(restored[0]?.defaultAction, fallback.defaultAction)
      assert.deepEqual(choices, [fallback])
      core.replacePersistentSettings({ excludedItemIds: [id], favoriteItemIds: [], installedCommandsVisible: true })
    }
  } finally { await core.close() }
})

test('changing global visibility retires an older in-flight query including its instant command rows', async () => {
  const command = { id: `user-raycast:${'a'.repeat(64)}:run`, name: 'Run', description: 'Inert', sourceExtension: 'User Extensions', defaultAction: { argument: 'inert', handlerKey: 'user-raycast-open', description: 'Run' } }
  const started = Promise.withResolvers<void>(), instant = Promise.withResolvers<{ before: typeof command[]; after: typeof command[] }>()
  const core = createLauncherCoreSearch({ loadIndexedItems: async () => [command], searchInstant: async term => {
    if (term === 'waiting') { started.resolve(); return await instant.promise }
    return { before: [command], after: [] }
  } })
  try {
    const options = { fuzziness: 0, maxSearchResultItems: 10, searchEngineId: 'fuzzysort' as const }
    await core.search('', options)
    const older = core.search('waiting', options)
    const rejected = assert.rejects(older, /superseded/u)
    await started.promise
    core.replacePersistentSettings({ excludedItemIds: [], favoriteItemIds: [], installedCommandsVisible: false })
    instant.resolve({ before: [command], after: [] })
    await rejected
    assert.equal((await core.search('fresh', options)).sections.some(section => section.items.some(item => item.id === command.id)), false)
  } finally { instant.resolve({ before: [], after: [] }); await core.close() }
})

test('a global visibility choice lets an already-started provider scan finish', async () => {
  const started = Promise.withResolvers<AbortSignal>(), loaded = Promise.withResolvers<readonly []>()
  const core = createLauncherCoreSearch({ loadIndexedItems: async signal => { started.resolve(signal); return await loaded.promise } })
  const scan = core.rescan()
  try {
    const signal = await started.promise
    core.replacePersistentSettings({ excludedItemIds: [], favoriteItemIds: [], installedCommandsVisible: false })
    assert.equal(signal.aborted, false)
    loaded.resolve([])
    assert.equal((await scan).rescanStatus, 'idle')
  } finally { loaded.resolve([]); await core.close() }
})
