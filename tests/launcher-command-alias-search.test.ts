import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLauncherCoreSearch } from '../src/launcher-core-search.ts'
import type { LauncherInternalResultItem } from '../src/launcher-actions.ts'

const command: LauncherInternalResultItem = {
  id: 'user-raycast:legacy:translate', name: 'Translate Text', description: 'Translation',
  sourceExtension: 'User Extensions', searchAliases: ['Provider Search Term'],
  defaultAction: { argument: 'exact-current-command', handlerKey: 'user-raycast-command', description: 'Open Command' },
}

test('both search engines find a command nickname while retaining title, provider aliases and exact action', async () => {
  for (const searchEngineId of ['fuzzysort', 'Fuse.js'] as const) {
    const persisted: Array<readonly LauncherInternalResultItem[]> = []
    const core = createLauncherCoreSearch({
      loadIndexedItems: async () => [command],
      initialCommandAliases: [{ installationId: 'legacy', command: 'translate', alias: '翻译' }],
      persistIndex: async rows => { persisted.push(rows) },
    })
    try {
      const options = { fuzziness: 0, maxSearchResultItems: 10, searchEngineId }
      const result = await core.search('翻译', options)
      assert.deepEqual(result.after.map(row => row.id), [command.id])
      assert.equal(result.after[0]?.name, command.name)
      assert.deepEqual(result.after[0]?.defaultAction, command.defaultAction)
      assert.equal((await core.search('Provider Search Term', options)).after[0]?.id, command.id)
      assert.deepEqual(command.searchAliases, ['Provider Search Term'])
      assert.deepEqual(persisted[0]?.[0], command, 'Nicknames must not enter the provider index')
    } finally { await core.close() }
  }
})

test('an exact nickname still wins a limited search for a shared provider alias', async () => {
  const other = { ...command, id: 'user-raycast:legacy:other', name: 'Different Command' }
  const core = createLauncherCoreSearch({
    initialCommandAliases: [{ installationId: 'legacy', command: 'other', alias: 'Provider Search Term' }],
    loadIndexedItems: async () => [command, other],
  })
  try {
    for (const searchEngineId of ['fuzzysort', 'Fuse.js'] as const) {
      const options = { fuzziness: 0, maxSearchResultItems: 1, searchEngineId }
      assert.deepEqual((await core.search('provider search term', options)).after.map(row => row.id), [other.id])
    }
  } finally { await core.close() }
})

test('nickname changes clear old matches, preserve exclusions and cannot customize another provider', async () => {
  const other = { ...command, id: 'user-raycast:legacy:other', name: 'Different Command' }
  const impostor = { ...command, sourceExtension: 'TockTeam', name: 'Workbench' }
  const core = createLauncherCoreSearch({
    initialCommandAliases: [{ installationId: 'legacy', command: 'translate', alias: 'Old Nickname' }],
    loadIndexedItems: async () => [command, other, impostor],
  })
  try {
    const options = { fuzziness: 0, maxSearchResultItems: 10, searchEngineId: 'fuzzysort' as const }
    assert.deepEqual((await core.search('Old Nickname', options)).after.map(row => row.name), [command.name])
    core.replacePersistentSettings({ excludedItemIds: [], favoriteItemIds: [], commandAliases: [{ installationId: 'legacy', command: 'translate', alias: 'New Nickname' }] })
    assert.deepEqual((await core.search('Old Nickname', options)).after, [])
    assert.deepEqual((await core.search('New Nickname', options)).after.map(row => row.name), [command.name])
    core.replacePersistentSettings({ excludedItemIds: [command.id], favoriteItemIds: [], commandAliases: [{ installationId: 'legacy', command: 'translate', alias: 'New Nickname' }] })
    assert.deepEqual((await core.search('New Nickname', options)).after, [])
  } finally { await core.close() }
})

test('a nickname edit retires a search still waiting for an instant provider', async () => {
  let release!: () => void
  const waiting = new Promise<void>(resolve => { release = resolve })
  let queried!: () => void
  const started = new Promise<void>(resolve => { queried = resolve })
  const core = createLauncherCoreSearch({
    initialCommandAliases: [{ installationId: 'legacy', command: 'translate', alias: 'Old Nickname' }],
    loadIndexedItems: async () => [command],
    searchInstant: async () => { queried(); await waiting; return { before: [], after: [] } },
  })
  const pending = core.search('Old Nickname', { fuzziness: 0, maxSearchResultItems: 10, searchEngineId: 'fuzzysort' })
  try {
    await started
    core.replacePersistentSettings({ excludedItemIds: [], favoriteItemIds: [], commandAliases: [] })
    const rejected = assert.rejects(pending, /superseded/)
    release()
    await rejected
  } finally { release(); await core.close() }
})

test('a nickname edit lets an existing provider scan finish', async () => {
  let signal!: AbortSignal, release!: () => void
  const waiting = new Promise<void>(resolve => { release = resolve })
  const core = createLauncherCoreSearch({ loadIndexedItems: async current => { signal = current; await waiting; return [command] } })
  const scanning = core.rescan()
  try {
    core.replacePersistentSettings({ excludedItemIds: [], favoriteItemIds: [], commandAliases: [{ installationId: 'legacy', command: 'translate', alias: '翻译' }] })
    assert.equal(signal.aborted, false, 'A nickname edit must not cancel provider discovery')
    release()
    assert.equal((await scanning).rescanStatus, 'idle')
    assert.equal((await core.search('翻译', { fuzziness: 0, maxSearchResultItems: 10, searchEngineId: 'fuzzysort' })).after[0]?.id, command.id)
  } finally { release(); await core.close() }
})
