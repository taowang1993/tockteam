import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { LAUNCHER_COMMAND_ALIAS_SETTING } from '../src/launcher-command-aliases.ts'
import { LAUNCHER_COMMAND_VISIBILITY_SETTING, createLauncherCommandVisibilityStore } from '../src/launcher-command-visibility-store.ts'
import { createLauncherCommandAliasStore } from '../src/launcher-command-alias-store.ts'
import { isUserRaycastStatus } from '../src/user-raycast-contract.ts'

async function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-command-visibility-'))
  const source = join(root, 'source'), marker = join(root, 'executed')
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'visibility-fixture', author: 'Fixture Author', title: 'Visibility Fixture', commands: [
    { name: 'alpha', title: 'First Command', mode: 'view' }, { name: 'beta', title: 'Second Command', mode: 'view' },
  ] }))
  for (const name of ['alpha', 'beta']) writeFileSync(join(source, `${name}.js`), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'unexpected import')`)
  const repository = await LauncherPersistenceRepository.open({ userDataPath: join(root, 'data'), secureStorageAvailable: false })
  t.after(async () => { await repository.close(); rmSync(root, { recursive: true, force: true }) })
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const prepared = await catalog.prepare(source, 'alpha'), installed = await catalog.approve(prepared.digest)
  await catalog.select(installed.id, prepared.digest)
  let closes = 0, serializations = 0
  const storeOptions = { run: async (operation: () => Promise<void>) => { serializations++; await operation() }, signal: () => new AbortController().signal, changed: () => {} }
  const commandAliases = createLauncherCommandAliasStore(repository, storeOptions)
  const commandVisibility = createLauncherCommandVisibilityStore(repository, storeOptions)
  const selection = new UserRaycastInstallSelection({ catalog, close: async () => { closes++ }, blocked: () => false, commandAliases, commandVisibility })
  return { root, source, marker, repository, catalog, installed, selection, commandAliases, commandVisibility, closes: () => closes, serializations: () => serializations }
}

test('management lists current launchable command visibility while its installation is disabled', async t => {
  const f = await fixture(t)
  const state = await f.selection.state()
  assert.deepEqual(state.commandVisibility, [
    { command: 'alpha', title: 'First Command', visible: true },
    { command: 'beta', title: 'Second Command', visible: true },
  ])
  assert.equal(state.enabled, false)
  assert.ok(isUserRaycastStatus(state))
  assert.equal(f.closes(), 0)
  assert.equal(existsSync(f.marker), false)
})

test('hiding and showing changes only excluded items and retains other saved choices', async t => {
  const f = await fixture(t)
  const commandId = `user-raycast:${f.installed.id}:alpha`
  const otherId = 'destination:keep'
  const otherExcluded = 'other-provider:hidden'
  const nickname = { installationId: f.installed.id, command: 'alpha', alias: 'My First Command' }
  await f.repository.updateSetting('favorites', [commandId, otherId])
  await f.repository.updateSetting(LAUNCHER_COMMAND_ALIAS_SETTING, [nickname])
  await f.repository.updateSetting(LAUNCHER_COMMAND_VISIBILITY_SETTING, [otherExcluded])
  await f.repository.recordUsage(commandId, 10_000)
  const ranking = f.repository.readRanking()

  const hidden = await f.selection.updateCommandVisibility({ id: f.installed.id, digest: f.installed.install.status().digest, command: 'alpha', visible: false, previousVisible: true }, () => true)
  assert.equal(hidden.commandVisibility?.find(item => item.command === 'alpha')?.visible, false)
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_VISIBILITY_SETTING, []), [otherExcluded, commandId])
  assert.deepEqual(f.repository.getSetting('favorites', []), [commandId, otherId])
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_ALIAS_SETTING, []), [nickname])
  assert.deepEqual(f.repository.readRanking(), ranking)

  const shown = await f.selection.updateCommandVisibility({ id: f.installed.id, digest: f.installed.install.status().digest, command: 'alpha', visible: true, previousVisible: false }, () => true)
  assert.equal(shown.commandVisibility?.find(item => item.command === 'alpha')?.visible, true)
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_VISIBILITY_SETTING, []), [otherExcluded])
  assert.deepEqual(f.repository.getSetting('favorites', []), [commandId, otherId])
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_ALIAS_SETTING, []), [nickname])
  assert.deepEqual(f.repository.readRanking(), ranking)
  assert.equal(f.catalog.selected().id, f.installed.id)
  assert.equal(f.installed.install.status().enabled, false)
  assert.equal(f.closes(), 0)
  assert.equal(existsSync(f.marker), false)
})

test('visibility edits reject stale owners, installations, commands and prior values', async t => {
  const f = await fixture(t)
  const request = { id: f.installed.id, digest: f.installed.install.status().digest, command: 'alpha', visible: false, previousVisible: true }
  await assert.rejects(f.selection.updateCommandVisibility(request, () => false), /current/i)
  await assert.rejects(f.selection.updateCommandVisibility({ ...request, digest: 'b'.repeat(64) }, () => true), /changed|digest|unavailable/i)
  await assert.rejects(f.selection.updateCommandVisibility({ ...request, command: 'not-built' }, () => true), /command changed/i)
  await assert.rejects(f.selection.updateCommandVisibility({ ...request, previousVisible: false }, () => true), /changed|reload/i)
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_VISIBILITY_SETTING, []), [])
  assert.equal(f.installed.install.status().enabled, false)
  assert.equal(f.closes(), 0)
  assert.equal(existsSync(f.marker), false)
})

test('visibility edits cannot target an installation after a different selection takes ownership', async t => {
  const f = await fixture(t)
  writeFileSync(join(f.source, 'package.json'), JSON.stringify({ name: 'different-visibility-fixture', author: 'Fixture Author', title: 'Different Fixture', commands: [
    { name: 'alpha', title: 'First Command', mode: 'view' }, { name: 'beta', title: 'Second Command', mode: 'view' },
  ] }))
  const prepared = await f.catalog.prepare(f.source, 'beta')
  const other = await f.catalog.approve(prepared.digest)
  await f.catalog.select(other.id, prepared.digest)
  await assert.rejects(f.selection.updateCommandVisibility({ id: f.installed.id, digest: f.installed.install.status().digest, command: 'alpha', visible: false, previousVisible: true }, () => true), /changed|selection/i)
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_VISIBILITY_SETTING, []), [])
  assert.equal(f.catalog.selected().id, other.id)
  assert.equal(f.closes(), 0)
  assert.equal(existsSync(f.marker), false)
})

test('corrupt visibility exclusions do not hide ordinary management or nickname state', async t => {
  const f = await fixture(t)
  await f.repository.updateSetting(LAUNCHER_COMMAND_ALIAS_SETTING, [{ installationId: f.installed.id, command: 'alpha', alias: 'First Nickname' }])
  const getSetting = f.repository.getSetting.bind(f.repository)
  f.repository.getSetting = ((key: string, fallback: unknown) => key === LAUNCHER_COMMAND_VISIBILITY_SETTING ? 'corrupt exclusions' : getSetting(key, fallback)) as typeof f.repository.getSetting
  const state = await f.selection.state()
  assert.ok(isUserRaycastStatus(state))
  assert.equal(state.commandVisibility, undefined)
  assert.match(state.commandVisibilityError!, /could not be read/i)
  assert.equal(state.commandAliases?.find(command => command.command === 'alpha')?.alias, 'First Nickname')
  assert.equal(state.launch?.command, 'alpha')
  assert.equal(f.closes(), 0)
  assert.equal(existsSync(f.marker), false)
})
