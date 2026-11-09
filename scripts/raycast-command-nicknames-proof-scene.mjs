import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { LAUNCHER_COMMAND_ALIAS_SETTING } from '../src/launcher-command-aliases.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const target = { name: 'show', title: 'Read the Archive', mode: 'view' }
const peer = { name: 'peer', title: 'Open the Checklist', mode: 'view' }
const alias = 'Archivist Élan 李'
const commandMarker = 'Archive Fixture Opened'
const commandSource = `
  const React = require('react'), { environment, List } = require('@raycast/api')
  exports.default = function ReadArchive() {
    if (environment.commandName !== 'show' || environment.launchType !== 'userInitiated') throw Error('Wrong nickname target')
    return React.createElement(List, { filtering: false },
      React.createElement(List.Item, { id: 'archive-opened', title: ${JSON.stringify(commandMarker)} }))
  }
`

async function updateSearchSettings(userData, patch) {
  const repository = await LauncherPersistenceRepository.open({ userDataPath: userData, secureStorageAvailable: false })
  try { await repository.updateSettings(patch) }
  finally { await repository.close() }
}

function readSettings(userData) {
  return JSON.parse(readFileSync(join(userData, 'launcher', 'settings.json'), 'utf8'))
}

export async function prepareCommandNicknamesProof(fixture, userData) {
  const write = (file, value) => writeFileSync(join(fixture, file), value, { flag: 'wx', mode: 0o600 })
  write('package.json', JSON.stringify({ name: 'command-nicknames-proof', title: 'Archive Fixture', author: 'Fixture Author', commands: [target, peer] }))
  write('show.js', commandSource)
  write('peer.js', "throw Error('The peer command must stay idle')\n")
  await updateSearchSettings(userData, {
    'searchEngine.id': 'fuzzysort', 'searchEngine.fuzziness': 0,
    'general.searchHistory.enabled': false,
  })
  const launcher = join(userData, 'launcher')
  const catalog = new UserRaycastInstallCatalog({ root: join(launcher, 'user-raycast-catalog'), legacyRoot: join(launcher, 'user-raycast-install') })
  const candidate = await catalog.prepare(fixture, target.name)
  const { id, install } = await catalog.approve(candidate.digest)
  install.enable()
  const stored = { installationId: id, command: target.name, alias }
  return {
    userData, stored,
    identity: { id, digest: candidate.digest, sourceSeal: fingerprintMacBundle(fixture), target: target.name, peer: peer.name },
  }
}

export async function prepareCommandNicknamesReopen(fixtures) {
  // The first app has quit. Change only the search engine in the same owned profile.
  assert.deepEqual(readSettings(fixtures.userData)[LAUNCHER_COMMAND_ALIAS_SETTING], [fixtures.stored])
  await updateSearchSettings(fixtures.userData, { 'searchEngine.id': 'Fuse.js' })
  assert.deepEqual(readSettings(fixtures.userData)[LAUNCHER_COMMAND_ALIAS_SETTING], [fixtures.stored])
}

export async function runCommandNicknamesProof(page, { fixtures, phase, shot, activeChildren, reopened = false }) {
  const { userData, stored, identity: { id, digest } } = fixtures
  const search = page.locator('#launcher-search')
  const result = command => page.locator(`[data-result-id="user-raycast:${id}:${command.name}"]`)
  const back = page.getByRole('button', { name: 'Back to Search', exact: true })
  const nicknames = page.getByRole('region', { name: 'Command Nicknames', exact: true })
  const nickname = command => nicknames.getByRole('textbox', { name: 'Nickname for ' + command.title, exact: true })
  const editor = nicknames.locator('form').filter({ has: page.getByRole('textbox', { name: 'Nickname for ' + target.title, exact: true }) })
  const save = editor.getByRole('button', { name: 'Save Nickname', exact: true })
  const aliases = () => readSettings(userData)[LAUNCHER_COMMAND_ALIAS_SETTING] ?? []
  const expectAliases = expected => waitFor(aliases, actual => JSON.stringify(actual) === JSON.stringify(expected), 10000)
  const showSettings = async () => {
    await page.locator('#launcher-local-extensions').click()
    await nickname(target).waitFor()
    const state = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
    assert.equal(state.selectedId, id)
    assert.equal(state.digest, digest)
    assert.equal(state.enabled, true)
    assert.equal(await nickname(peer).inputValue(), '')
  }
  const enterSearch = async query => {
    if (await search.inputValue() === query) await search.fill('')
    const previous = await page.locator('html').getAttribute('data-launcher-result-revision')
    await search.fill(query)
    await page.waitForFunction(({ previous, query }) => document.querySelector('#launcher-search')?.value === query
      && Number(document.documentElement.dataset.launcherResultRevision) > Number(previous ?? 0)
      && document.querySelector('#launcher-status')?.dataset.tone === 'ready', { previous, query })
  }
  const findAlias = async () => {
    await enterSearch(alias)
    await result(target).waitFor()
    assert.equal(await result(target).locator('strong').innerText(), target.title)
    assert.equal(await result(peer).count(), 0)
  }
  const engine = (await page.evaluate(() => window.tockteamLauncher.getSurfaceSettings())).searchEngineId
  assert.equal(engine, reopened ? 'Fuse.js' : 'fuzzysort')
  assert.deepEqual(activeChildren(), [])

  if (reopened) {
    phase('nicknames-check-after-restart')
    await findAlias()
    await shot('packaged-nickname-after-restart.png')
    await showSettings()
    assert.equal(await nickname(target).inputValue(), alias)
    await editor.getByRole('button', { name: 'Clear Nickname', exact: true }).click()
    await expectAliases([])
    await waitFor(() => nickname(target).inputValue(), value => value === '', 10000)
    await back.click()
    await enterSearch(alias)
    assert.equal(await result(target).count(), 0)
    await enterSearch(target.title)
    await result(target).waitFor()
    assert.deepEqual(activeChildren(), [])
    return { engine, aliasRestored: true, aliasCleared: true, originalTitleFound: true, children: [] }
  }

  phase('nicknames-save-through-editor')
  await expectAliases([])
  await enterSearch(alias)
  assert.equal(await result(target).count(), 0)
  await showSettings()
  assert.equal(await nickname(target).inputValue(), '')
  await nickname(target).fill('  ' + alias + '  ')
  await save.click()
  await expectAliases([stored])
  await waitFor(() => nickname(target).inputValue(), value => value === alias, 10000)
  await waitFor(() => save.isEnabled(), Boolean, 10000)
  await nickname(target).scrollIntoViewIfNeeded()
  await shot('packaged-nickname-editor.png')
  await back.click()
  await findAlias()
  await result(target).and(page.locator('[aria-selected="true"]')).waitFor()
  phase('nicknames-launch-matched-command')
  await search.press('Enter')
  await page.getByText(commandMarker, { exact: true }).waitFor()
  const children = activeChildren()
  assert.equal(children.length, 1)
  await back.click()
  await waitFor(activeChildren, active => active.length === 0, 10000)
  return { engine, originalTitle: target.title, aliasSaved: true, matchingCommandOpened: true, children }
}
