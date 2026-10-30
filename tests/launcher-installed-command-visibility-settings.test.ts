import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isLauncherRendererSettingValue, parseLauncherSettingUpdateArgs, parseLauncherSettingsRecord } from '../src/launcher-settings-contract.ts'
import { LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING } from '../src/launcher-installed-command-visibility.ts'
import { LAUNCHER_INTERNAL_SETTING_KEYS, LAUNCHER_RUNTIME_SETTING_KEYS, launcherSettingRequiresProviderRescan } from '../src/launcher-setting-keys.ts'
import { launcherSettingDisposition } from '../src/launcher-settings-model.ts'

test('global installed-command visibility is a backed-up internal boolean without provider rescans', () => {
  assert.equal(isLauncherRendererSettingValue(LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING, false), true)
  assert.equal(isLauncherRendererSettingValue(LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING, true), true)
  for (const invalid of ['false', 0, null, [], {}]) assert.equal(isLauncherRendererSettingValue(LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING, invalid), false)
  assert.throws(() => parseLauncherSettingUpdateArgs({ key: LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING, value: false }), /Invalid launcher setting update/u, 'The generic renderer setter must not bypass the owned global visibility endpoint')
  assert.deepEqual(parseLauncherSettingsRecord({ [LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING]: false }), { [LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING]: false })
  assert.ok((LAUNCHER_INTERNAL_SETTING_KEYS as readonly string[]).includes(LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING))
  assert.ok((LAUNCHER_RUNTIME_SETTING_KEYS as readonly string[]).includes(LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING))
  assert.equal(launcherSettingDisposition(LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING, 'macOS'), 'internal')
  assert.equal(launcherSettingRequiresProviderRescan(LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING), false)
})
