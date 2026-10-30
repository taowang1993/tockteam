import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { createLauncherInstalledCommandVisibilityStore } from '../src/launcher-installed-command-visibility-store.ts'
import { LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING } from '../src/launcher-installed-command-visibility.ts'
import { createLauncherCommandVisibilityStore } from '../src/launcher-command-visibility-store.ts'
import { createLauncherCommandAliasStore } from '../src/launcher-command-alias-store.ts'
import { isUserRaycastStatus } from '../src/user-raycast-contract.ts'

async function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-launcher-visibility-selection-'))
  const repository = await LauncherPersistenceRepository.open({ userDataPath: join(root, 'data'), secureStorageAvailable: false })
  t.after(async () => { try { await repository.close() } finally { rmSync(root, { recursive: true, force: true }) } })
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  let closes = 0, writes = 0, changes = 0
  const updateSetting = repository.updateSetting.bind(repository)
  repository.updateSetting = async (key, value, signal) => { writes++; await updateSetting(key, value, signal) }
  const options = { run: async (operation: () => Promise<void>) => await operation(), signal: () => new AbortController().signal, changed: () => { changes++ } }
  const launcherVisibility = createLauncherInstalledCommandVisibilityStore(repository, options)
  const selection = new UserRaycastInstallSelection({
    catalog,
    launcherVisibility,
    commandVisibility: createLauncherCommandVisibilityStore(repository, options),
    commandAliases: createLauncherCommandAliasStore(repository, options),
    blocked: () => false,
    close: async () => { closes++ },
  })
  return { root, repository, catalog, selection, launcherVisibility, closes: () => closes, writes: () => writes, changes: () => changes }
}

test('global visibility is available with no installations and persists hide/show without lifecycle effects', async t => {
  const f = await fixture(t)
  const initialSelection = f.catalog.selected().id
  const initial = await f.selection.state()
  assert.equal(initial.installed, false)
  assert.deepEqual(initial.installations, [])
  assert.equal(initial.launcherCommandsVisible, true)
  assert.ok(isUserRaycastStatus(initial))

  const hidden = await f.selection.updateLauncherVisibility({ visible: false, previousVisible: true }, () => true)
  assert.equal(hidden.launcherCommandsVisible, false)
  assert.equal(f.repository.getSetting(LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING, true), false)
  const shown = await f.selection.updateLauncherVisibility({ visible: true, previousVisible: false }, () => true)
  assert.equal(shown.launcherCommandsVisible, true)
  assert.equal(f.repository.getSetting(LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING, false), true)
  assert.equal(f.catalog.selected().id, initialSelection)
  assert.equal(f.closes(), 0)
  assert.equal(f.writes(), 2)
  assert.equal(f.changes(), 2)
})

test('invalid global metadata leaves ordinary extension management state available', async t => {
  const f = await fixture(t)
  const getSetting = f.repository.getSetting.bind(f.repository)
  f.repository.getSetting = ((key: string, fallback: unknown) => key === LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING ? 'not-a-boolean' : getSetting(key, fallback)) as typeof f.repository.getSetting
  const state = await f.selection.state()
  assert.ok(isUserRaycastStatus(state))
  assert.equal(state.installed, false)
  assert.equal(state.launcherCommandsVisible, undefined)
  assert.match(state.launcherVisibilityError!, /could not be read|invalid|boolean/i)
  assert.equal(state.commandVisibility, undefined)
  assert.equal(state.commandAliases, undefined)
  assert.equal(f.catalog.selected().id, 'legacy')
  assert.equal(f.closes(), 0)
})

test('invalid, stale and ownerless global visibility edits do not gain extension authority', async t => {
  const f = await fixture(t)
  const initialSelection = f.catalog.selected().id
  await assert.rejects(f.selection.updateLauncherVisibility({ visible: 'hidden', previousVisible: true } as never, () => true), /invalid|visibility/i)
  await assert.rejects(f.selection.updateLauncherVisibility({ visible: false, previousVisible: false }, () => true), /changed|reload/i)
  await assert.rejects(f.selection.updateLauncherVisibility({ visible: false, previousVisible: true }, () => false), /current|owner/i)
  assert.equal(f.repository.getSetting(LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING, true), true)
  assert.equal(f.catalog.selected().id, initialSelection)
  assert.equal(f.closes(), 0)
  assert.equal(f.writes(), 0)
  assert.equal(f.changes(), 0)
})
