import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { createLauncherCommandFallbackStore } from '../src/launcher-command-fallback-store.ts'
import { LAUNCHER_COMMAND_FALLBACK_SETTING } from '../src/launcher-command-fallbacks.ts'
import { LAUNCHER_COMMAND_ALIAS_SETTING } from '../src/launcher-command-aliases.ts'
import { LAUNCHER_COMMAND_VISIBILITY_SETTING } from '../src/launcher-command-visibility-store.ts'
import { LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING } from '../src/launcher-installed-command-visibility.ts'
import { isUserRaycastStatus } from '../src/user-raycast-contract.ts'

async function fixture(t: TestContext, installed = false) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-saved-text-actions-selection-'))
  const source = join(root, 'source'), marker = join(root, 'imported')
  mkdirSync(source)
  if (installed) {
    writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'saved-actions-fixture', author: 'Fixture', title: 'Saved Actions Fixture', commands: [
      { name: 'alpha', title: 'First Command', mode: 'view' }, { name: 'beta', title: 'Second Command', mode: 'menu-bar' },
    ] }))
    for (const command of ['alpha', 'beta']) writeFileSync(join(source, `${command}.js`), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'unexpected import')`)
  }
  const repository = await LauncherPersistenceRepository.open({ userDataPath: join(root, 'data'), secureStorageAvailable: false })
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const install = installed ? await catalog.prepare(source, 'alpha').then(candidate => catalog.approve(candidate.digest)) : undefined
  const store = createLauncherCommandFallbackStore(repository, { run: async operation => await operation(), signal: () => new AbortController().signal, changed: () => {} })
  let closes = 0
  const selection = new UserRaycastInstallSelection({ catalog, savedTextActions: store, close: async () => { closes++ }, blocked: () => false })
  t.after(async () => { await repository.close(); rmSync(root, { recursive: true, force: true }) })
  return { root, marker, repository, catalog, install, store, selection, closes: () => closes }
}

test('no-install status names and safely removes a hash installation choice beside a legacy choice', async t => {
  const f = await fixture(t)
  const saved = [{ installationId: 'legacy', command: 'old-command' }, { installationId: 'a'.repeat(64), command: 'shared-command' }]
  await f.repository.updateSetting(LAUNCHER_COMMAND_FALLBACK_SETTING, saved)
  const before = await f.selection.state()
  assert.deepEqual(before.savedTextActions, [
    { installationId: 'legacy', command: 'old-command', title: 'old-command', extensionTitle: 'Unavailable Extension', available: false },
    { installationId: 'a'.repeat(64), command: 'shared-command', title: 'shared-command', extensionTitle: 'Unavailable Extension', available: false },
  ])
  const next = await f.selection.removeSavedTextAction({ ...saved[1]!, previousChoices: saved }, () => true)
  assert.deepEqual(next.savedTextActions?.map(({ installationId, command }) => ({ installationId, command })), [saved[0]])
  assert.equal(next.selectedId, 'legacy'); assert.equal(next.digest, ''); assert.equal(next.installed, false); assert.equal(next.enabled, false)
  assert.deepEqual(f.store.read(), [saved[0]])
  assert.equal(f.closes(), 0); assert.equal(f.install, undefined); assert.equal(existsSync(f.marker), false)
})

test('disabled installation action projection and removal preserve unrelated choices and extension state', async t => {
  const f = await fixture(t, true), id = f.install!.id, digest = f.install!.install.status().digest
  const saved = [{ installationId: id, command: 'alpha' }, { installationId: id, command: 'missing' }]
  const favorite = `user-raycast:${id}:alpha`, alias = [{ installationId: id, command: 'alpha', alias: 'First Nickname' }]
  await f.repository.updateSettings({
    [LAUNCHER_COMMAND_FALLBACK_SETTING]: saved,
    [LAUNCHER_COMMAND_ALIAS_SETTING]: alias,
    [LAUNCHER_COMMAND_VISIBILITY_SETTING]: [favorite],
    [LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING]: false,
    favorites: [favorite],
  })
  const before = await f.selection.state()
  assert.deepEqual(before.savedTextActions, [
    { ...saved[0]!, title: 'First Command', extensionTitle: 'Saved Actions Fixture', available: false },
    { ...saved[1]!, title: 'missing', extensionTitle: 'Saved Actions Fixture', available: false },
  ])
  assert.equal(before.enabled, false)
  const after = await f.selection.removeSavedTextAction({ ...saved[1]!, previousChoices: saved }, () => true)
  assert.equal(after.installed, true); assert.equal(after.enabled, false); assert.equal(after.digest, digest)
  assert.deepEqual(f.store.read(), [saved[0]])
  assert.deepEqual(f.repository.getSetting('favorites', []), [favorite])
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_ALIAS_SETTING, []), alias)
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_VISIBILITY_SETTING, []), [favorite])
  assert.equal(f.repository.getSetting(LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING, true), false)
  assert.equal(f.closes(), 0); assert.equal(existsSync(f.marker), false)
})

test('malformed saved choices expose a fixed metadata error without hiding installation state', async t => {
  const f = await fixture(t, true)
  const getSetting = f.repository.getSetting.bind(f.repository)
  f.repository.getSetting = ((key: string, fallback: unknown) => key === LAUNCHER_COMMAND_FALLBACK_SETTING ? [{ installationId: '../private/path', command: 'bad' }] : getSetting(key, fallback)) as typeof f.repository.getSetting
  const state = await f.selection.state()
  assert.ok(isUserRaycastStatus(state))
  assert.equal(state.savedTextActions, undefined)
  assert.match(state.savedTextActionError!, /could not be read/i)
  assert.doesNotMatch(state.savedTextActionError!, /private|path/u)
  assert.equal(state.installed, true)
  assert.equal(state.enabled, false)
  assert.equal(f.closes(), 0); assert.equal(existsSync(f.marker), false)
})

test('stale roster and retired owner reject removal without changing saved choices', async t => {
  const f = await fixture(t)
  const saved = [{ installationId: 'legacy', command: 'old-command' }, { installationId: 'b'.repeat(64), command: 'other' }]
  await f.repository.updateSetting(LAUNCHER_COMMAND_FALLBACK_SETTING, saved)
  const stale = { ...saved[1]!, previousChoices: [saved[1]!] }
  await assert.rejects(f.selection.removeSavedTextAction(stale, () => true), /changed|reload/i)
  await assert.rejects(f.selection.removeSavedTextAction({ ...saved[1]!, previousChoices: saved }, () => false), /current|changed/i)
  assert.deepEqual(f.store.read(), saved)
  assert.equal(f.closes(), 0); assert.equal(f.install, undefined)
})
