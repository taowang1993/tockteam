import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LAUNCHER_COMMAND_ALIAS_SETTING } from '../src/launcher-command-aliases.ts'
import { LAUNCHER_COMMAND_VISIBILITY_SETTING } from '../src/launcher-command-visibility-store.ts'
import { LAUNCHER_COMMAND_SHORTCUT_SETTING } from '../src/launcher-command-shortcuts.ts'
import { createLauncherCommandSettingsRetirement, LAUNCHER_COMMAND_SETTINGS_RECOVERY_MESSAGE } from '../src/launcher-command-settings-retirement.ts'

const FAVORITES = 'favorites'
const id = 'a'.repeat(64)
const commandId = (installationId: string, command: string) => `user-raycast:${installationId}:${command}`

function fixture(overrides: Record<string, unknown> = {}) {
  const values: Record<string, unknown> = {
    [LAUNCHER_COMMAND_ALIAS_SETTING]: [
      { installationId: id, command: 'run', alias: 'Keep This Nickname' },
      { installationId: 'b'.repeat(64), command: 'run', alias: 'Other Nickname' },
    ],
    [FAVORITES]: [commandId(id, 'run'), 'destination:keep'],
    [LAUNCHER_COMMAND_VISIBILITY_SETTING]: [commandId(id, 'hidden'), 'other-provider:hidden'],
    [LAUNCHER_COMMAND_SHORTCUT_SETTING]: [
      { installationId: id, command: 'run', accelerator: 'Command+Alt+R' },
      { installationId: 'b'.repeat(64), command: 'run', accelerator: 'Command+Alt+K' },
    ],
    ...overrides,
  }
  let updates = 0, changes = 0
  const repository = {
    getSetting<T>(key: string, fallback: T): T { return Object.hasOwn(values, key) ? structuredClone(values[key]) as T : fallback },
    async updateSettings(next: Readonly<Record<string, unknown>>) { updates++; Object.assign(values, structuredClone(next)) },
  }
  const retirement = createLauncherCommandSettingsRetirement(repository, {
    run: async operation => await operation(), signal: () => new AbortController().signal, changed: () => { changes++ },
  })
  return { values, repository, retirement, updates: () => updates, changes: () => changes }
}

test('retirement removes only matching command display choices in one settings update', async () => {
  const f = fixture()
  let removed = false
  await f.retirement.retireInstallation(id, () => true, async () => {
    removed = true
    assert.deepEqual(f.values[LAUNCHER_COMMAND_ALIAS_SETTING], [{ installationId: 'b'.repeat(64), command: 'run', alias: 'Other Nickname' }])
    assert.deepEqual(f.values[FAVORITES], ['destination:keep'])
    assert.deepEqual(f.values[LAUNCHER_COMMAND_VISIBILITY_SETTING], ['other-provider:hidden'])
    assert.deepEqual(f.values[LAUNCHER_COMMAND_SHORTCUT_SETTING], [{ installationId: 'b'.repeat(64), command: 'run', accelerator: 'Command+Alt+K' }])
  })
  assert.equal(removed, true)
  assert.equal(f.updates(), 1)
  assert.equal(f.changes(), 1)
})

test('failed removal restores each unchanged field without overwriting a newer field', async () => {
  const f = fixture()
  const newerFavorites = ['destination:newer-choice']
  await assert.rejects(f.retirement.retireInstallation(id, () => true, async () => {
    f.values[FAVORITES] = newerFavorites
    throw Error('Removal failed')
  }), /removal failed/i)
  assert.deepEqual(f.values[LAUNCHER_COMMAND_ALIAS_SETTING], [
    { installationId: id, command: 'run', alias: 'Keep This Nickname' },
    { installationId: 'b'.repeat(64), command: 'run', alias: 'Other Nickname' },
  ])
  assert.deepEqual(f.values[FAVORITES], newerFavorites)
  assert.deepEqual(f.values[LAUNCHER_COMMAND_VISIBILITY_SETTING], [commandId(id, 'hidden'), 'other-provider:hidden'])
  assert.deepEqual(f.values[LAUNCHER_COMMAND_SHORTCUT_SETTING], [
    { installationId: id, command: 'run', accelerator: 'Command+Alt+R' },
    { installationId: 'b'.repeat(64), command: 'run', accelerator: 'Command+Alt+K' },
  ])
  assert.equal(f.updates(), 2)
})

test('settings persistence failure prevents installation removal', async () => {
  const f = fixture()
  let removed = false
  f.repository.updateSettings = async () => { throw Error('Settings write refused') }
  await assert.rejects(f.retirement.retireInstallation(id, () => true, async () => { removed = true }), /settings write refused/i)
  assert.equal(removed, false)
  assert.equal(f.updates(), 0)
})

test('retirement rejects an already stale owner and restores settings if ownership changes after preparation', async () => {
  const before = fixture()
  let removed = false
  await assert.rejects(before.retirement.retireInstallation(id, () => false, async () => { removed = true }), /current|owner/i)
  assert.equal(before.updates(), 0)
  assert.equal(removed, false)

  let current = true
  const after = fixture()
  const ownerAware = createLauncherCommandSettingsRetirement(after.repository, {
    run: async operation => await operation(), signal: () => new AbortController().signal,
    changed: () => { current = false },
  })
  await assert.rejects(ownerAware.retireInstallation(id, () => current, async () => { removed = true }), /owner|current/i)
  assert.equal(removed, false)
  assert.deepEqual(after.values[LAUNCHER_COMMAND_ALIAS_SETTING], [
    { installationId: id, command: 'run', alias: 'Keep This Nickname' },
    { installationId: 'b'.repeat(64), command: 'run', alias: 'Other Nickname' },
  ])
  assert.deepEqual(after.values[FAVORITES], [commandId(id, 'run'), 'destination:keep'])
})

test('recovery read and write failures retain both the removal cause and recovery diagnostic', async t => {
  for (const mode of ['read', 'write'] as const) await t.test(`${mode} failure`, async () => {
    const f = fixture()
    let recovery = false, writes = 0
    if (mode === 'read') {
      const getSetting = f.repository.getSetting.bind(f.repository)
      f.repository.getSetting = ((key: string, fallback: unknown) => {
        if (recovery) throw Error('Recovery read diagnostic')
        return getSetting(key, fallback)
      }) as typeof f.repository.getSetting
    }
    const updateSettings = f.repository.updateSettings.bind(f.repository)
    f.repository.updateSettings = async values => {
      writes++
      if (mode === 'write' && writes === 2) throw Error('Recovery write diagnostic')
      await updateSettings(values)
    }
    await assert.rejects(f.retirement.retireInstallation(id, () => true, async () => {
      recovery = true
      throw Error('Removal diagnostic')
    }), error => {
      assert.ok(error instanceof AggregateError)
      assert.equal(error.errors.length, 2)
      assert.match(String(error.errors[0]), /removal diagnostic/i)
      assert.match(String(error.errors[1]), new RegExp(`recovery ${mode} diagnostic`, 'i'))
      return true
    })
  })
})

test('recovery error message is a stable user-facing diagnostic', () => {
  assert.match(LAUNCHER_COMMAND_SETTINGS_RECOVERY_MESSAGE, /command display choices could not be restored/i)
})

test('removing an installation without display references does not write unrelated settings', async () => {
  const f = fixture({ [FAVORITES]: ['destination:keep'], [LAUNCHER_COMMAND_ALIAS_SETTING]: [], [LAUNCHER_COMMAND_VISIBILITY_SETTING]: ['other-provider:hidden'], [LAUNCHER_COMMAND_SHORTCUT_SETTING]: [] })
  let removed = false
  await f.retirement.retireInstallation(id, () => true, async () => { removed = true })
  assert.equal(removed, true)
  assert.equal(f.updates(), 0)
  assert.equal(f.changes(), 0)
  await assert.rejects(f.retirement.retireInstallation(`${id}-other`, () => true, async () => {}), /Invalid/u)
  assert.equal(f.updates(), 0)
})

test('unreadable display choices and an aborted settings owner prevent deletion', async () => {
  const f = fixture({ [FAVORITES]: ['invalid\nkey'] })
  let removed = false
  await assert.rejects(f.retirement.retireInstallation(id, () => true, async () => { removed = true }), /could not be read/u)
  assert.equal(removed, false)
  assert.equal(f.updates(), 0)
  const signal = new AbortController(); signal.abort()
  const store = createLauncherCommandSettingsRetirement(f.repository, { run: async operation => await operation(), signal: () => signal.signal, changed: () => {} })
  await assert.rejects(store.retireInstallation(id, () => true, async () => { removed = true }), /owner changed/u)
  assert.equal(removed, false)
})

test('failed removal preserves newer shortcut choices while recovering other unchanged fields', async () => {
  const f = fixture(), previousFavorites = structuredClone(f.values[FAVORITES])
  const newer = [{ installationId: 'legacy', command: 'other', accelerator: 'Control+Alt+O' }]
  await assert.rejects(f.retirement.retireInstallation(id, () => true, async () => {
    f.values[LAUNCHER_COMMAND_SHORTCUT_SETTING] = newer
    throw Error('Removal failed')
  }), /removal failed/i)
  assert.deepEqual(f.values[LAUNCHER_COMMAND_SHORTCUT_SETTING], newer)
  assert.deepEqual(f.values[FAVORITES], previousFavorites)
  assert.equal(f.updates(), 2)
})

test('invalid saved shortcut choices prevent removal before settings or installation changes', async () => {
  const f = fixture({ [LAUNCHER_COMMAND_SHORTCUT_SETTING]: [{ installationId: id, command: 'run', accelerator: 'Alt+Space' }] })
  let removed = false
  await assert.rejects(f.retirement.retireInstallation(id, () => true, async () => { removed = true }), /could not be read/u)
  assert.equal(removed, false)
  assert.equal(f.updates(), 0)
  assert.equal(f.changes(), 0)
})

test('a failed settings notification retains write and recovery diagnostics without deleting the installation', async () => {
  const f = fixture(), previous = structuredClone(f.values)
  let notifications = 0, removed = false
  const store = createLauncherCommandSettingsRetirement(f.repository, {
    run: async operation => await operation(), signal: () => new AbortController().signal,
    changed: () => { notifications++; throw Error(`Settings notification ${notifications} failed`) },
  })
  await assert.rejects(store.retireInstallation(id, () => true, async () => { removed = true }), error => {
    assert.ok(error instanceof AggregateError)
    assert.match(String(error.errors[0]), /notification 1 failed/u)
    assert.match(String(error.errors[1]), /notification 2 failed/u)
    return true
  })
  assert.equal(removed, false)
  assert.deepEqual(f.values, previous)

  f.repository.updateSettings = async () => { throw Error('Primary settings write failed') }
  await assert.rejects(store.retireInstallation(id, () => true, async () => { removed = true }), error => {
    assert.ok(error instanceof AggregateError)
    assert.match(String(error.errors[0]), /Primary settings write failed/u)
    assert.match(String(error.errors[1]), /notification 3 failed/u)
    return true
  })
  assert.equal(removed, false)
})
