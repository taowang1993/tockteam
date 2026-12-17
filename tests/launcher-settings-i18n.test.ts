import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { launcherCountText, launcherFixedText } from '../src/launcher-i18n.ts'

const settingsPage = readFileSync(new URL('../src/launcher-settings.tsx', import.meta.url), 'utf8')

const SETTINGS_STRINGS = [
  'Saved Searches',
  'TockLauncher uses the language set in TockTeam.',
  'Read-only access lets you load external settings and revoke access at any time.',
  'Saved keys are encrypted and stay hidden here.',
  'Restore the default settings and restart TockTeam. You can review what will be cleared first.',
  'Your device encrypts the key when you save it.',
  'These settings correspond to options in Ueli.',
  'Change browser access in Storage and Privacy.',
  'Diagnostic logs omit keys and file paths.',
  'Reset',
  'Custom Browser Grant',
  'Choose Custom Browser',
  'Revoke Custom Browser',
  'Choose or remove a custom browser in Storage and Privacy.',
  'Global Shortcut',
  'TockTeam checks for shortcut conflicts.',
  'Drag and Drop',
  'Disabled: launcher payloads never contain paths, URLs, commands, or executable records.',
  'Search Bar Placeholder Text',
  'Use Default Web Browser',
  'Preserve User Input',
  'Enabled',
  'Enable Global Shortcut',
  'JSON records are validated as a whole; only one query placeholder and HTTPS public-host templates are accepted.',
  'The write-only key field remains in the Security section and is encrypted in Electron main.',
  'Your saved preference is',
  'TockTeam controls the active theme.',
  'Follows TockTeam Appearance',
  'Save Key',
  'Current Version',
  'Protected Secret',
  'Value is invalid.',
  'Active',
  'Revoked',
] as const

test('settings strings have Chinese translations instead of English fallback text', () => {
  for (const string of SETTINGS_STRINGS) assert.notEqual(launcherFixedText(string, 'zh-CN'), string, string)
  assert.equal(launcherCountText('zh-CN', 'savedSearches', 3, '3 saved searches currently visible to TockLauncher.'), 'TockLauncher 当前可见 3 条已保存搜索。')
  assert.equal(launcherCountText('zh-CN', 'catalogRows', 100, '100 Rows · 107 Runtime Keys'), '100 行 · 107 个运行时键')
  assert.match(settingsPage, /launcherCountText\(localeTag\(locale\), 'savedSearches'/u)
  assert.match(settingsPage, /launcherFixedText\('Current Version'\)/u)
  assert.equal(settingsPage.includes('>Save Key<'), false)
  assert.equal(settingsPage.includes('>Follows TockTeam Appearance<'), false)
  assert.equal(launcherFixedText('Active', 'zh-CN'), '已启用')
  assert.equal(launcherFixedText('Revoked', 'zh-CN'), '已撤销')
})
