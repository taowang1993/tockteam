import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LAUNCHER_CORE_ACTION_HANDLERS, createLauncherCoreSearch } from '../src/launcher-core-search.ts'
import type { LauncherActionRecord } from '../src/launcher-actions.ts'

test('hiding and showing a command preserves its favorite slot, nickname and usage', async () => {
  const id = `user-raycast:${'a'.repeat(64)}:run`, other = 'destination:other'
  const persisted: Array<Readonly<Record<string, unknown>>> = []
  const aliases = [{ installationId: 'a'.repeat(64), command: 'run', alias: 'My Quick Command' }]
  const core = createLauncherCoreSearch({
    initialFavoriteItemIds: [id, other], initialCommandAliases: aliases,
    initialRanking: [{ id, lastUsedAt: 10_000, score: 5, useCount: 3 }], now: () => 10_000,
    loadIndexedItems: async () => [
      { id, name: 'Original Command', sourceExtension: 'User Extensions', description: 'Inert command', defaultAction: { argument: 'inert-command', handlerKey: 'user-raycast-open', description: 'Run Command' } },
      { id: other, name: 'Other', sourceExtension: 'TockTeam', description: 'Inert destination', defaultAction: { argument: 'other', handlerKey: 'focus-workbench', description: 'Open' } },
    ], persistSettings: async values => { persisted.push(values) },
  })
  try {
    const opening = await core.search('', { fuzziness: 0.5, maxSearchResultItems: 20, searchEngineId: 'fuzzysort' })
    const hide = opening.before[0]!.additionalActions!.find(action => action.handlerKey === LAUNCHER_CORE_ACTION_HANDLERS.exclude)!
    await core.executeAction({ ...hide, actionId: 'launcher-action:hide', owner: { role: 'launcher', webContentsId: 1 }, resultSetId: 'launcher-results:1', expiresAt: 2_000, sourceExtension: 'User Extensions', requiresConfirmation: false, hideWindowAfterInvocation: false } satisfies LauncherActionRecord)
    assert.deepEqual(persisted, [{ 'searchEngine.excludedItems': [id] }], 'hiding writes visibility without removing saved favorites')
    for (const searchEngineId of ['fuzzysort', 'Fuse.js'] as const) {
      assert.equal((await core.search('My Quick Command', { fuzziness: 0.5, maxSearchResultItems: 20, searchEngineId })).sections.some(section => section.items.some(item => item.id === id)), false)
    }
    core.replacePersistentSettings({ excludedItemIds: [], favoriteItemIds: [id, other], commandAliases: aliases })
    assert.deepEqual((await core.search('', { fuzziness: 0.5, maxSearchResultItems: 20, searchEngineId: 'fuzzysort' })).before.map(item => item.id), [id, other])
    assert.equal((await core.search('My Quick Command', { fuzziness: 0, maxSearchResultItems: 20, searchEngineId: 'fuzzysort' })).before[0]?.id, id)
    core.replacePersistentSettings({ excludedItemIds: [], favoriteItemIds: [other], commandAliases: aliases })
    assert.equal((await core.search('', { fuzziness: 0.5, maxSearchResultItems: 20, searchEngineId: 'fuzzysort' })).sections.find(section => section.id === 'recent')?.items[0]?.id, id)
  } finally { await core.close() }
})
