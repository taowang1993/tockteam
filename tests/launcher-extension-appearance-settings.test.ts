import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isLauncherRendererSettingValue, parseLauncherSettingUpdateArgs, parseLauncherSettingsRecord } from '../src/launcher-settings-contract.ts'
import { LAUNCHER_INTERNAL_SETTING_KEYS, LAUNCHER_RUNTIME_SETTING_KEYS, launcherSettingRequiresProviderRescan } from '../src/launcher-setting-keys.ts'
import { launcherSettingDisposition } from '../src/launcher-settings-model.ts'

test('extension appearance choices are backed-up internal metadata with an owned update route', () => {
  const key = 'searchEngine.extensionAppearances', choice = { installationId: 'legacy', symbol: 'shippingbox', tint: 'blue' }
  assert.equal(isLauncherRendererSettingValue(key, [choice]), true)
  assert.equal(isLauncherRendererSettingValue(key, []), true)
  for (const invalid of [null, { ...choice }, [{ ...choice, tint: '#fff' }], [choice, choice], [{ ...choice, path: '/private/icon.png' }]]) {
    assert.equal(isLauncherRendererSettingValue(key, invalid), false)
  }
  assert.throws(() => parseLauncherSettingUpdateArgs({ key, value: [choice] }), /Invalid launcher setting update/u)
  assert.deepEqual(parseLauncherSettingsRecord({ [key]: [choice] }), { [key]: [choice] })
  assert.ok((LAUNCHER_INTERNAL_SETTING_KEYS as readonly string[]).includes(key))
  assert.ok((LAUNCHER_RUNTIME_SETTING_KEYS as readonly string[]).includes(key))
  assert.equal(launcherSettingDisposition(key, 'macOS'), 'internal')
  assert.equal(launcherSettingRequiresProviderRescan(key), false)
})
