import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseLauncherSettingUpdateArgs, parseLauncherSettingsRecord, parseLauncherSettingsSnapshot } from '../src/launcher-settings-contract.ts'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { createLauncherCoreSearch } from '../src/launcher-core-search.ts'
import { launcherSettingRequiresProviderRescan } from '../src/launcher-setting-keys.ts'

const key = 'searchEngine.commandAliases'

test('a nickname edit does not rediscover installed commands or native providers', () => {
  assert.equal(launcherSettingRequiresProviderRescan(key), false)
})

test('command nicknames round-trip through settings without becoming a generic renderer write', () => {
  const aliases = [{ installationId: 'legacy', command: 'translate', alias: '翻译' }]
  assert.deepEqual(parseLauncherSettingsRecord({ [key]: aliases }), { [key]: aliases })
  const snapshot = parseLauncherSettingsSnapshot({
    externalGrantStatus: 'none', logs: [], missingSensitiveKeys: [], recoveredSettings: false,
    settingsSource: 'managed', values: { [key]: aliases },
  })
  assert.deepEqual(snapshot.values[key], aliases)
  assert.ok(Object.isFrozen(snapshot.values[key]))
  assert.throws(() => parseLauncherSettingUpdateArgs({ key, value: aliases }), /invalid/i)
})

test('saved command nicknames survive cold settings reopen and reset without changing favorites', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-command-aliases-'))
  let repository = await LauncherPersistenceRepository.open({ userDataPath: root, secureStorageAvailable: false })
  t.after(async () => { await repository.close(); rmSync(root, { recursive: true, force: true }) })
  const aliases = [{ installationId: 'legacy', command: 'translate', alias: '翻译' }]
  await repository.updateSettings({ [key]: aliases, favorites: ['keep-favorite'] })
  await repository.close()
  repository = await LauncherPersistenceRepository.open({ userDataPath: root, secureStorageAvailable: false })
  assert.deepEqual(repository.getSetting(key, []), aliases)
  assert.deepEqual(repository.getSetting('favorites', []), ['keep-favorite'])
  const core = createLauncherCoreSearch({
    initialCommandAliases: repository.getSetting(key, []),
    loadIndexedItems: async () => [{
      id: 'user-raycast:legacy:translate', name: 'Translate Text', description: 'Translation', sourceExtension: 'User Extensions',
      defaultAction: { argument: 'current-target', description: 'Open Command', handlerKey: 'user-raycast-command' },
    }],
  })
  try {
    const options = { fuzziness: 0, maxSearchResultItems: 10, searchEngineId: 'fuzzysort' as const }
    assert.equal((await core.search('翻译', options)).after[0]?.id, 'user-raycast:legacy:translate')
    await repository.resetSettings()
    core.replacePersistentSettings({ excludedItemIds: [], favoriteItemIds: [], commandAliases: repository.getSetting(key, []) })
    assert.deepEqual((await core.search('翻译', options)).after, [])
    assert.deepEqual(repository.getSetting(key, []), [])
  } finally { await core.close() }
})
