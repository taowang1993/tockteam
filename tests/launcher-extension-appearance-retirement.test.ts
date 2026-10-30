import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LAUNCHER_COMMAND_ALIAS_SETTING } from '../src/launcher-command-aliases.ts'
import { LAUNCHER_COMMAND_VISIBILITY_SETTING } from '../src/launcher-command-visibility-store.ts'
import { LAUNCHER_EXTENSION_APPEARANCES_SETTING } from '../src/launcher-extension-appearances.ts'
import { createLauncherCommandSettingsRetirement } from '../src/launcher-command-settings-retirement.ts'

const installationId = 'a'.repeat(64), otherId = 'b'.repeat(64)
const commandId = (id: string) => `user-raycast:${id}:run`
const keys = ['favorites', LAUNCHER_COMMAND_ALIAS_SETTING, LAUNCHER_COMMAND_VISIBILITY_SETTING, LAUNCHER_EXTENSION_APPEARANCES_SETTING] as const

function fixture(seed: Record<string, unknown> = {}) {
  const values: Record<string, unknown> = {
    favorites: [commandId(installationId), 'destination:keep'],
    [LAUNCHER_COMMAND_ALIAS_SETTING]: [
      { installationId, command: 'run', alias: 'Remove Nickname' },
      { installationId: otherId, command: 'run', alias: 'Keep Nickname' },
    ],
    [LAUNCHER_COMMAND_VISIBILITY_SETTING]: [commandId(installationId), commandId(otherId)],
    [LAUNCHER_EXTENSION_APPEARANCES_SETTING]: [
      { installationId, symbol: 'sparkles', tint: 'blue' },
      { installationId: otherId, symbol: 'gear', tint: 'red' },
    ],
    ...seed,
  }
  let writes = 0, changes = 0
  const repository = {
    getSetting<T>(key: string, fallback: T): T { return Object.hasOwn(values, key) ? structuredClone(values[key]) as T : fallback },
    async updateSettings(patch: Readonly<Record<string, unknown>>) { writes++; Object.assign(values, structuredClone(patch)) },
  }
  const retirement = createLauncherCommandSettingsRetirement(repository, { run: async operation => await operation(), signal: () => new AbortController().signal, changed: () => { changes++ } })
  return { values, repository, retirement, writes: () => writes, changes: () => changes }
}

test('explicit removal prunes only the exact installation appearance and preserves the other display choices', async () => {
  const f = fixture()
  let removed = false
  await f.retirement.retireInstallation(installationId, () => true, async () => {
    removed = true
    assert.deepEqual(f.values[LAUNCHER_EXTENSION_APPEARANCES_SETTING], [{ installationId: otherId, symbol: 'gear', tint: 'red' }])
    assert.deepEqual(f.values.favorites, ['destination:keep'])
    assert.deepEqual(f.values[LAUNCHER_COMMAND_ALIAS_SETTING], [{ installationId: otherId, command: 'run', alias: 'Keep Nickname' }])
    assert.deepEqual(f.values[LAUNCHER_COMMAND_VISIBILITY_SETTING], [commandId(otherId)])
  })
  assert.equal(removed, true)
  assert.equal(f.writes(), 1)
  assert.equal(f.changes(), 1)
})

test('failed removal restores unchanged settings but preserves a newer appearance choice', async () => {
  const f = fixture()
  const newerAppearance = [{ installationId, symbol: 'heart.fill', tint: 'pink' }]
  await assert.rejects(f.retirement.retireInstallation(installationId, () => true, async () => {
    f.values[LAUNCHER_EXTENSION_APPEARANCES_SETTING] = newerAppearance
    throw Error('Removal failed')
  }), /removal failed/i)
  assert.deepEqual(f.values[LAUNCHER_EXTENSION_APPEARANCES_SETTING], newerAppearance)
  assert.deepEqual(f.values.favorites, [commandId(installationId), 'destination:keep'])
  assert.deepEqual(f.values[LAUNCHER_COMMAND_ALIAS_SETTING], [
    { installationId, command: 'run', alias: 'Remove Nickname' },
    { installationId: otherId, command: 'run', alias: 'Keep Nickname' },
  ])
  assert.deepEqual(f.values[LAUNCHER_COMMAND_VISIBILITY_SETTING], [commandId(installationId), commandId(otherId)])
  assert.equal(f.writes(), 2)
})

test('malformed saved appearance blocks deletion before persistence', async () => {
  const f = fixture({ [LAUNCHER_EXTENSION_APPEARANCES_SETTING]: [{ installationId, symbol: '../unsafe', tint: 'blue' }] })
  let removed = false
  await assert.rejects(f.retirement.retireInstallation(installationId, () => true, async () => { removed = true }), /could not be read|invalid/i)
  assert.equal(removed, false)
  assert.equal(f.writes(), 0)
  assert.equal(f.changes(), 0)
})

test('removal with no owned appearance or display references performs no settings write', async () => {
  const f = fixture(Object.fromEntries(keys.map(key => [key, key === 'favorites' || key === LAUNCHER_COMMAND_VISIBILITY_SETTING ? ['unrelated:value'] : []])))
  let removed = false
  await f.retirement.retireInstallation(installationId, () => true, async () => { removed = true })
  assert.equal(removed, true)
  assert.equal(f.writes(), 0)
  assert.equal(f.changes(), 0)
})
