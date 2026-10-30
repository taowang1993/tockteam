import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { isLauncherRendererSettingValue, parseLauncherSettingUpdateArgs, parseLauncherSettingsRecord, parseLauncherSettingsSnapshot } from '../src/launcher-settings-contract.ts'
import { LAUNCHER_INTERNAL_SETTING_KEYS, LAUNCHER_RUNTIME_SETTING_KEYS, launcherSettingRequiresProviderRescan } from '../src/launcher-setting-keys.ts'
import { launcherSettingDisposition } from '../src/launcher-settings-model.ts'

const key = 'searchEngine.commandShortcuts'

test('command shortcuts are typed backup metadata with a dedicated write owner', () => {
  const choices = [{ installationId: 'legacy', command: 'translate', accelerator: 'Command+Alt+T' }]
  assert.equal(isLauncherRendererSettingValue(key, choices), true)
  assert.equal(isLauncherRendererSettingValue(key, []), true)
  assert.deepEqual(parseLauncherSettingsRecord({ [key]: choices }), { [key]: choices })
  const snapshot = parseLauncherSettingsSnapshot({
    externalGrantStatus: 'none', logs: [], missingSensitiveKeys: [], recoveredSettings: false,
    settingsSource: 'managed', values: { [key]: choices },
  })
  assert.deepEqual(snapshot.values[key], choices)
  assert.ok(Object.isFrozen(snapshot.values[key]))
  assert.throws(() => parseLauncherSettingUpdateArgs({ key, value: choices }), /Invalid launcher setting update/u)
  assert.ok((LAUNCHER_INTERNAL_SETTING_KEYS as readonly string[]).includes(key))
  assert.ok((LAUNCHER_RUNTIME_SETTING_KEYS as readonly string[]).includes(key))
  assert.equal(launcherSettingDisposition(key, 'macOS'), 'internal')
  assert.equal(launcherSettingRequiresProviderRescan(key), false)
  for (const invalid of [null, choices[0], [...choices, ...choices], [{ ...choices[0], accelerator: 'Option+Space' }], [{ ...choices[0], accelerator: 'Alt+Space' }], [{ ...choices[0], digest: 'a'.repeat(64) }]]) {
    assert.equal(isLauncherRendererSettingValue(key, invalid), false)
  }
})

test('saved command shortcuts survive backup, restore and cold reopen without changing the launcher shortcut', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-command-shortcuts-'))
  let repository = await LauncherPersistenceRepository.open({ userDataPath: join(root, 'profile'), secureStorageAvailable: false })
  t.after(async () => { await repository.close(); rmSync(root, { recursive: true, force: true }) })
  const shortcuts = [{ installationId: 'legacy', command: 'translate', accelerator: 'Command+Alt+T' }]
  await repository.updateSettings({ [key]: shortcuts, favorites: ['keep-favorite'], 'general.hotkey.enabled': false })
  const backup = join(root, 'settings.json')
  await repository.exportSettingsToPath(backup)
  assert.deepEqual(JSON.parse(readFileSync(backup, 'utf8'))[key], shortcuts)
  await repository.resetSettings()
  assert.deepEqual(repository.getSetting(key, []), [])
  await repository.importSettingsFromPath(backup)
  await repository.close()
  repository = await LauncherPersistenceRepository.open({ userDataPath: join(root, 'profile'), secureStorageAvailable: false })
  assert.deepEqual(repository.getSetting(key, []), shortcuts)
  assert.deepEqual(repository.getSetting('favorites', []), ['keep-favorite'])
  assert.equal(repository.getSetting('general.hotkey.enabled', true), false)
})

test('invalid imported command shortcuts cannot partially replace settings or saved choices', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-command-shortcuts-invalid-'))
  const repository = await LauncherPersistenceRepository.open({ userDataPath: join(root, 'profile'), secureStorageAvailable: false })
  t.after(async () => { await repository.close(); rmSync(root, { recursive: true, force: true }) })
  const choices = [{ installationId: 'a'.repeat(64), command: 'run', accelerator: 'Control+Alt+R' }]
  await repository.updateSettings({ [key]: choices, favorites: ['keep-favorite'], 'general.hotkey.enabled': false })
  const backup = join(root, 'invalid.json')
  for (const invalid of [
    [{ ...choices[0], accelerator: 'Alt+Space' }],
    [...choices, { ...choices[0], installationId: 'legacy' }],
    [{ ...choices[0], accelerator: 'Control+MediaPlayPause' }],
    [{ ...choices[0], launchType: 'userInitiated' }],
  ]) {
    writeFileSync(backup, JSON.stringify({ favorites: [], 'general.hotkey.enabled': true, [key]: invalid }))
    await assert.rejects(repository.importSettingsFromPath(backup), /invalid/i)
    assert.deepEqual(repository.getSetting(key, []), choices)
    assert.deepEqual(repository.getSetting('favorites', []), ['keep-favorite'])
    assert.equal(repository.getSetting('general.hotkey.enabled', true), false)
  }
  writeFileSync(backup, JSON.stringify({ favorites: ['older-backup'] }))
  await repository.importSettingsFromPath(backup)
  assert.deepEqual(repository.getSetting(key, []), [])
  assert.deepEqual(repository.getSetting('favorites', []), ['older-backup'])
})
