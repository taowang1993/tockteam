import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { LAUNCHER_COMMAND_ALIAS_SETTING } from '../src/launcher-command-aliases.ts'
import { isUserRaycastStatus } from '../src/user-raycast-contract.ts'
import { createLauncherCommandAliasStore } from '../src/launcher-command-alias-store.ts'
import { createLauncherCommandSettingsRetirement } from '../src/launcher-command-settings-retirement.ts'

async function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-command-nicknames-'))
  const source = join(root, 'source'), marker = join(root, 'executed')
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'nickname-fixture', author: 'Fixture Author', title: 'Nickname Fixture', commands: [
    { name: 'alpha', title: 'First Command', mode: 'view' }, { name: 'beta', title: 'Second Command', mode: 'no-view' },
  ] }))
  for (const name of ['alpha', 'beta']) writeFileSync(join(source, `${name}.js`), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'unexpected import')`)
  const repository = await LauncherPersistenceRepository.open({ userDataPath: join(root, 'data'), secureStorageAvailable: false })
  t.after(async () => { await repository.close(); rmSync(root, { recursive: true, force: true }) })
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const prepared = await catalog.prepare(source, 'alpha'), installed = await catalog.approve(prepared.digest)
  await catalog.select(installed.id, prepared.digest)
  let closes = 0
  const commandAliases = { ...createLauncherCommandAliasStore(repository, {
    run: async operation => await operation(), signal: () => new AbortController().signal, changed: () => {},
  }) }
  const selection = new UserRaycastInstallSelection({ catalog, close: async () => { closes++ }, blocked: () => false, commandAliases,
    retireCommandSettings: createLauncherCommandSettingsRetirement(repository, { run: async operation => await operation(), signal: () => new AbortController().signal, changed: () => {} }) })
  return { root, source, marker, repository, catalog, installed, selection, commandAliases, closes: () => closes }
}

test('extension management lists current command nicknames even while the installation is disabled', async t => {
  const f = await fixture(t)
  await f.repository.updateSetting(LAUNCHER_COMMAND_ALIAS_SETTING, [{ installationId: f.installed.id, command: 'beta', alias: 'Second Nickname' }])
  const state = await f.selection.state()
  assert.deepEqual(state.commandAliases, [
    { command: 'alpha', title: 'First Command', alias: '' },
    { command: 'beta', title: 'Second Command', alias: 'Second Nickname' },
  ])
  assert.equal(state.enabled, false)
  assert.ok(isUserRaycastStatus(state))
  assert.equal(f.closes(), 0)
  assert.equal(existsSync(f.marker), false)
})

test('nickname edits refuse stale targets, stale owners and storage failures', async t => {
  const f = await fixture(t)
  const request = { id: f.installed.id, digest: f.installed.install.status().digest, command: 'alpha', alias: 'First Nickname', previousAlias: '' }
  await assert.rejects(f.selection.updateCommandAlias({ ...request, command: 'not-built' }, () => true), /command changed/i)
  await assert.rejects(f.selection.updateCommandAlias({ ...request, digest: 'b'.repeat(64) }, () => true), /changed|digest|unavailable/i)
  await assert.rejects(f.selection.updateCommandAlias(request, () => false), /current/i)
  f.commandAliases.write = async (_aliases, current) => { assert.equal(current(), true); throw Error('Storage unavailable') }
  await assert.rejects(f.selection.updateCommandAlias(request, () => true), /storage unavailable/i)
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_ALIAS_SETTING, []), [])
  assert.equal(f.installed.install.status().enabled, false)
  assert.equal(existsSync(f.marker), false)
})

test('unreadable nickname metadata leaves ordinary extension management available', async t => {
  const f = await fixture(t)
  f.commandAliases.read = () => 'corrupt metadata'
  const state = await f.selection.state()
  assert.ok(isUserRaycastStatus(state))
  assert.equal(state.commandAliases, undefined)
  assert.match(state.commandAliasError!, /could not be read/i)
  assert.equal(state.launch?.command, 'alpha')
  assert.equal(existsSync(f.marker), false)
})

test('saving and clearing a nickname preserves other commands and refuses an overwritten draft', async t => {
  const f = await fixture(t)
  const unrelated = { installationId: 'b'.repeat(64), command: 'keep', alias: 'Keep This Nickname' }
  await f.repository.updateSetting(LAUNCHER_COMMAND_ALIAS_SETTING, [unrelated])
  const request = { id: f.installed.id, digest: f.installed.install.status().digest, command: 'beta', alias: 'My Second Command', previousAlias: '' }
  const updated = await f.selection.updateCommandAlias(request, () => true)
  assert.equal(updated.commandAliases?.find(command => command.command === 'beta')?.alias, request.alias)
  await assert.rejects(f.selection.updateCommandAlias({ ...request, alias: 'Overwrite' }, () => true), /changed|reload/i)
  const cleared = await f.selection.updateCommandAlias({ ...request, alias: '', previousAlias: request.alias }, () => true)
  assert.equal(cleared.commandAliases?.find(command => command.command === 'beta')?.alias, '')
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_ALIAS_SETTING, []), [unrelated])
  assert.equal(f.catalog.selected().id, f.installed.id)
  assert.equal(f.installed.install.status().enabled, false)
  assert.equal(f.closes(), 0)
  assert.equal(existsSync(f.marker), false)
})

test('explicit removal retires only that installation nicknames after stopping its commands', async t => {
  const f = await fixture(t)
  const other = { installationId: 'b'.repeat(64), command: 'run', alias: 'Other Installation' }
  await f.repository.updateSetting(LAUNCHER_COMMAND_ALIAS_SETTING, [
    { installationId: f.installed.id, command: 'alpha', alias: 'First' },
    { installationId: f.installed.id, command: 'beta', alias: 'Second' }, other,
  ])
  await f.selection.mutate('remove', { id: f.installed.id, digest: f.installed.install.status().digest }, () => true)
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_ALIAS_SETTING, []), [other])
  assert.equal(f.closes(), 1)
  assert.equal(existsSync(f.marker), false)
})

test('failed installation removal restores its nickname and leaves the command available', async t => {
  const f = await fixture(t)
  const previous = [{ installationId: f.installed.id, command: 'alpha', alias: 'My Command' }]
  await f.repository.updateSetting(LAUNCHER_COMMAND_ALIAS_SETTING, previous)
  f.catalog.remove = async () => { throw Error('Installation removal refused') }
  await assert.rejects(f.selection.mutate('remove', { id: f.installed.id, digest: f.installed.install.status().digest }, () => true), /removal refused/i)
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_ALIAS_SETTING, []), previous)
  assert.equal((await f.selection.state()).commandAliases?.[0]?.alias, 'My Command')
  assert.equal(f.installed.install.status().installed, true)
  assert.equal(existsSync(f.marker), false)
})
