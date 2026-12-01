// Exact offline fixtures and product UI checks for the signed Launcher.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { LAUNCHER_COMMAND_FALLBACK_SETTING } from '/Users/taowang/projects/tockteam/src/launcher-command-fallbacks.ts'
import { LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING } from '/Users/taowang/projects/tockteam/src/launcher-installed-command-visibility.ts'
import { LauncherPersistenceRepository } from '/Users/taowang/projects/tockteam/src/launcher-persistence.ts'
import { UserRaycastInstallCatalog } from '/Users/taowang/projects/tockteam/src/user-raycast-catalog.ts'
import { waitFor } from '/Users/taowang/projects/tockteam/scripts/launcher-packaged-smoke.mjs'
import { fingerprintMacBundle } from '/Users/taowang/projects/tockteam/scripts/raycast-private-bundle.mjs'

const query = '  Fallback Café 資料  '
const note = 'Separate Fixture Note'
const historyControl = 'Ordinary History Control'
const seedMarker = 'Fallback Seed Received Once'
const noteLabel = 'Proof Note'
const view = { name: 'view', title: 'Packaged Fallback View', mode: 'view',
  arguments: [{ name: 'note', type: 'text', placeholder: noteLabel, required: true }] }
const peer = { name: 'peer', title: 'Packaged Fallback Peer', mode: 'no-view' }
const unrelated = { favorites: ['destination:keep'], 'searchEngine.excludedItems': ['other-provider:hidden'] }
const viewCode = `const api = require('@raycast/api')
const React = require('react')
exports.default = function FallbackProof(props) {
  if (api.environment.commandName !== 'view' || props.launchType !== 'userInitiated'
    || props.fallbackText !== ${JSON.stringify(query)} || props.arguments.note !== ${JSON.stringify(note)}) throw Error('Wrong fallback launch inputs')
  const [calls, setCalls] = React.useState(0)
  return React.createElement(api.List, {
    filtering: false, searchBarPlaceholder: 'Search the Fixture View',
    onSearchTextChange(value) {
      if (value !== ${JSON.stringify(query)}) throw Error('Wrong fallback search seed')
      setCalls(count => count + 1)
    },
  }, React.createElement(api.List.Item, { id: 'proof-seed', title: calls === 1 ? ${JSON.stringify(seedMarker)} : 'Seed Callback Count ' + calls }))
}
`

export async function prepareSearchFallbacksProof(fixture, userData) {
  const repository = await LauncherPersistenceRepository.open({ userDataPath: userData, secureStorageAvailable: false })
  try {
    await repository.updateSettings({ ...unrelated, 'general.searchHistory.enabled': true, 'keyboardAndMouse.singleClickBehavior': 'selectSearchResultItem' })
    await repository.recordSearch(historyControl, { historyEnabled: true, historyLimit: 10 })
  } finally { await repository.close() }
  const launcher = join(userData, 'launcher'), peerFolder = join(dirname(fixture), 'first-party-peer')
  mkdirSync(peerFolder, { mode: 0o700 })
  const catalog = new UserRaycastInstallCatalog({ root: join(launcher, 'user-raycast-catalog'), legacyRoot: join(launcher, 'user-raycast-install') })
  const write = (folder, name, bytes) => writeFileSync(join(folder, name), bytes, { mode: 0o600, flag: 'wx' })
  const admit = async (folder, command, source, expectedDigest) => {
    write(folder, 'package.json', JSON.stringify({ name: 'search-fallback-proof-' + command.name, title: command.title + ' Extension',
      author: 'Fixture Author', commands: [command] }))
    write(folder, command.name + '.js', source)
    const candidate = await catalog.prepare(folder, command.name)
    assert.equal(candidate.digest, expectedDigest, 'First-party fixture digest changed')
    const { id, install } = await catalog.approve(expectedDigest)
    install.enable()
    assert.equal(install.launchInfo().command, command.name)
    return { id, command: command.name, title: command.title, digest: candidate.digest, install }
  }
  const target = await admit(fixture, view, viewCode, '71bf841c36a4541acf0ae10ec3f58e2842496f12f0c35de18396488e8bc71264')
  const other = await admit(peerFolder, peer, "exports.default = () => { throw Error('Peer fixture must stay idle') }\n",
    'c9e44799931654b95a85b17e55c08f225b79190cf5a7b406dbf8365e7b1c6ece')
  assert.notEqual(target.id, other.id)
  assert.equal(catalog.selected().id, other.id)
  const describe = ({ id, command, digest }, path) => ({ id, command, digest, sourceSeal: fingerprintMacBundle(path) })
  return { launcher, catalog, target, other, identity: { target: describe(target, fixture), peer: describe(other, peerFolder) } }
}

const choice = ({ id, command }) => ({ installationId: id, command })
const readSettings = launcher => JSON.parse(readFileSync(join(launcher, 'settings.json'), 'utf8'))

export function verifySearchFallbacksBeforeReopen({ launcher, catalog, target, other }) {
  const settings = readSettings(launcher)
  assert.deepEqual(settings[LAUNCHER_COMMAND_FALLBACK_SETTING], [choice(other), choice(target)])
  assert.equal(settings[LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING], false)
  assert.equal(catalog.selected().id, other.id)
  assert.equal(other.install.status().enabled, false)
  assert.equal(target.install.status().enabled, true)
}

export async function runSearchFallbacksProof(page, { fixtures, phase, shot, activeChildren, signal, withRestart = false, reopened = false, operatorActivate, recordOperatorFallback }) {
  const { launcher, catalog, target, other } = fixtures
  const settingFile = join(launcher, 'settings.json')
  const settings = () => readSettings(launcher)
  const storedChoices = () => settings()[LAUNCHER_COMMAND_FALLBACK_SETTING] ?? []
  const waitForChoices = (...entries) => waitFor(storedChoices,
    actual => JSON.stringify(actual) === JSON.stringify(entries.map(choice)), 10000)
  const assertIdle = () => assert.deepEqual(activeChildren(), [])
  const search = page.locator('#launcher-search')
  const waitForSearchFocus = () => page.waitForFunction(() => document.activeElement?.id === 'launcher-search')
  const fallbackGroup = page.getByRole('group', { name: 'Use Search Text With', exact: true })
  const row = (kind, { id, command }) => page.locator(`[data-result-id="${kind}:${id}:${command}"]`)
  const fallback = entry => row('user-raycast-fallback', entry)
  const ordinary = entry => row('user-raycast', entry)
  const menu = page.locator('#launcher-actions-menu')
  const action = name => menu.getByRole('menuitem', { name, exact: true })
  const selected = () => page.evaluate(() => window.tockteamLauncher.userRaycastState())
  const surface = () => page.evaluate(() => window.tockteamLauncher.getSurfaceSettings())
  const assertPeer = async () => {
    const state = await selected()
    assert.equal(state.selectedId, other.id)
    assert.equal(state.digest, other.digest)
    assert.equal(state.launch.command, other.command)
    assert.equal(catalog.selected().id, other.id)
  }
  const typeSearch = async term => {
    if (await search.inputValue() === term) await search.fill('')
    await search.fill(term)
  }
  const selectRow = async locator => {
    await locator.click()
    await locator.and(page.locator('[aria-selected="true"]')).waitFor()
  }
  const openActions = async title => {
    await page.getByRole('button', { name: 'Actions for ' + title, exact: true }).click()
    await menu.waitFor()
  }
  const assertOrder = async (...entries) => {
    const expected = entries.map(({ id, command }) => `user-raycast-fallback:${id}:${command}`)
    await waitFor(() => fallbackGroup.getByRole('option').evaluateAll(rows => rows.map(row => row.dataset.resultId)),
      actual => JSON.stringify(actual) === JSON.stringify(expected), 10000)
  }
  const openSettings = async () => {
    await page.locator('#launcher-local-extensions').click()
    await page.getByRole('combobox', { name: 'Installed Extension', exact: true }).waitFor()
  }
  const leaveTool = async () => {
    await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
    await waitForSearchFocus()
  }
  const visibility = page.getByRole('checkbox', { name: 'Show Installed Extension Commands', exact: true })
  const setVisibility = async visible => {
    await visibility.setChecked(visible)
    await waitFor(() => settings()[LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING], actual => actual === visible, 10000)
    await waitFor(() => visibility.isEnabled(), Boolean, 10000)
    assert.equal((await selected()).launcherCommandsVisible, visible)
  }
  const assertSearchPrivacy = async () => {
    const current = await surface(), persisted = settings()
    assert.equal(current.historyEnabled, true)
    assert.ok(current.history.includes(historyControl))
    assert.ok(persisted['general.searchHistory.history'].includes(historyControl))
    for (const [key, value] of Object.entries(unrelated)) assert.deepEqual(persisted[key], value)
    for (const file of [settingFile, settingFile + '.bak', join(launcher, 'search-index.json'), join(launcher, 'search-index.json.bak')]) {
      if (!existsSync(file)) continue
      const bytes = readFileSync(file, 'utf8')
      assert.ok(!bytes.includes(query.trim()) && !bytes.includes(note), 'Fallback launch inputs entered Launcher persistence')
    }
  }
  const assertNoFallbacks = async destination => {
    await typeSearch(destination)
    const results = page.getByRole('group', { name: 'Results', exact: true })
    await results.locator(`[data-result-id="tockteam-route:${destination.toLowerCase()}"]`).waitFor()
    await fallbackGroup.waitFor({ state: 'hidden' })
  }

  const saved = page.getByRole('region', { name: 'Saved Text Actions', exact: true })
  const remove = entry => page.getByRole('button', { name: 'Remove ' + entry.title, exact: true })
  const inspectSavedChoices = async () => {
    await remove(other).waitFor()
    await saved.getByRole('listitem').filter({ has: remove(other) }).getByText('Unavailable', { exact: true }).waitFor()
    await remove(target).waitFor()
    assert.equal(await saved.getByRole('listitem').filter({ has: remove(target) })
      .getByText('Unavailable', { exact: true }).isVisible(), false)
    const names = await saved.getByRole('listitem').getByRole('button').evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label')))
    assert.deepEqual(names, [other, target].map(entry => 'Remove ' + entry.title))
    await saved.scrollIntoViewIfNeeded()
  }
  const removeSavedChoices = async () => {
    await remove(target).focus()
    await remove(target).click()
    await waitForChoices(other)
    await remove(target).waitFor({ state: 'hidden' })
    await remove(other).waitFor()
    await waitFor(() => remove(other).evaluate(element => element === document.activeElement), Boolean, 10000)
    assertIdle()
    await setVisibility(true)
    await leaveTool()
    await typeSearch(query)
    await assertOrder(other)
    await selectRow(fallback(other))
    await page.getByRole('button', { name: 'Remove From Fallbacks', exact: true }).click()
    const finalChoices = await waitForChoices()
    await waitForSearchFocus()
    await assertNoFallbacks('TockCoder')
    await assertPeer()
    await assertSearchPrivacy()
    assertIdle()
    return finalChoices
  }

  if (reopened) {
    phase('search-fallbacks-reopened-hidden')
    await waitForSearchFocus()
    await assertPeer()
    const state = await selected()
    assert.deepEqual([state.enabled, state.launcherCommandsVisible], [false, false])
    const restoredChoices = await waitForChoices(other, target)
    await assertSearchPrivacy()
    await assertNoFallbacks('TockTutor')
    await openSettings()
    assert.equal(await visibility.isChecked(), false)
    await inspectSavedChoices()
    await shot('packaged-search-fallback-reopened.png')
    assertIdle()

    phase('search-fallbacks-reopened-order-and-removal')
    await setVisibility(true)
    await leaveTool()
    await typeSearch(target.title)
    await ordinary(target).waitFor()
    await assertOrder(other, target)
    await fallback(other).getByText('peer (Unavailable)', { exact: true }).waitFor()
    assertIdle()
    await openSettings()
    await setVisibility(false)
    await inspectSavedChoices()
    const finalChoices = await removeSavedChoices()
    return { children: [], restoredChoices, finalChoices, hiddenAndUnavailableSurvivedRestart: true,
      searchOrderRestored: true, removedFromSettingsAndLauncher: true, peerSelectionPreserved: true, historyEnabledAndInputsAbsent: true }
  }

  phase('search-fallbacks-add-and-order')
  assert.equal((await surface()).singleClickBehavior, 'selectSearchResultItem')
  await assertPeer()
  assert.deepEqual(storedChoices(), [])
  await assertSearchPrivacy()
  const added = []
  for (const entry of [target, other]) {
    await typeSearch(entry.title)
    await selectRow(ordinary(entry))
    await openActions(entry.title)
    await action('Add to Fallbacks').click()
    added.push(entry)
    await waitForChoices(...added)
    await menu.waitFor({ state: 'hidden' })
    await waitForSearchFocus()
    assertIdle()
  }
  await typeSearch(target.title)
  await ordinary(target).waitFor()
  await assertOrder(target, other)
  assert.ok(await fallbackGroup.evaluate(group => {
    const results = document.getElementById('launcher-group-results')?.parentElement
    return Boolean(results && results.compareDocumentPosition(group) & Node.DOCUMENT_POSITION_FOLLOWING)
  }))
  await selectRow(fallback(other))
  await openActions(other.title)
  await action('Move Fallback Up').click()
  const reorderedChoices = await waitForChoices(other, target)
  await waitForSearchFocus()
  await typeSearch(target.title)
  await ordinary(target).waitFor()
  await assertOrder(other, target)
  await shot('packaged-search-fallback-order.png')
  assertIdle()

  phase('search-fallbacks-transient-inputs')
  if (withRestart) {
    await typeSearch('')
    await fallbackGroup.waitFor({ state: 'hidden' })
    assertIdle()
  }
  await typeSearch(query)
  await assertOrder(other, target)
  assert.equal(await search.inputValue(), query)
  if(!operatorActivate) await selectRow(fallback(target))
  const noteField = page.getByPlaceholder(noteLabel, { exact: true })
  const useSearchText = page.getByRole('button', { name: 'Use Search Text', exact: true })
  if (withRestart) {
    assert.equal(await noteField.inputValue(), '')
    await useSearchText.click()
    await page.getByText('Enter a value for this argument.', { exact: true }).waitFor()
    assert.equal(await noteField.getAttribute('aria-invalid'), 'true')
    assert.equal(await search.inputValue(), query)
    await waitForChoices(other, target)
    await assertPeer()
    assertIdle()
  }
  let openedWhileAwaitingOperator = false
  if(operatorActivate){
    assertIdle()
    await waitForSearchFocus()
    const activation = await operatorActivate({viewSearch:page.getByRole('searchbox',{name:'Search Extension',exact:true})})
    openedWhileAwaitingOperator = activation.viewOpenedWhileAwaitingOperator === true
  }else{
    await noteField.fill(note)
    await useSearchText.click()
  }
  const [child] = await waitFor(activeChildren, children => children.length === 1, 10000)
  const commandSearch = page.getByRole('searchbox', { name: 'Search Extension', exact: true })
  await commandSearch.waitFor()
  assert.equal(await commandSearch.inputValue(), query)
  const seed = page.getByText(seedMarker, { exact: true })
  await seed.waitFor()
  if (withRestart) {
    // Keep the exact view alive long enough for the separate supervisor census.
    await delay(750, undefined, { signal })
    assert.deepEqual(activeChildren(), [child])
    assert.equal(await seed.isVisible(), true)
  }
  await assertPeer()
  await shot('packaged-search-fallback-prefill.png')
  await leaveTool()
  await waitFor(activeChildren, children => children.length === 0, 10000)
  if (openedWhileAwaitingOperator) recordOperatorFallback?.({
    installation: target.id, command: target.command, digest: target.digest,
    query, expectedArgument: note, marker: seedMarker,
    viewOpenedWhileAwaitingOperator: true, queryMatched: true, exactLaunchInputProvedByFixture: true, childRetired: true,
  })
  await assertSearchPrivacy()
  await waitForChoices(other, target)

  phase('search-fallbacks-unavailable')
  await openSettings()
  await assertPeer()
  await page.getByRole('button', { name: 'Disable', exact: true }).click()
  await page.getByRole('button', { name: 'Enable', exact: true }).waitFor()
  assert.equal((await selected()).enabled, false)
  await leaveTool()
  await typeSearch(query)
  await assertOrder(other, target)
  await fallback(other).getByText('peer (Unavailable)', { exact: true }).waitFor()
  await selectRow(fallback(other))
  await page.getByRole('button', { name: 'Remove From Fallbacks', exact: true }).waitFor()
  await shot('packaged-search-fallback-unavailable.png')
  assertIdle()

  phase('search-fallbacks-hidden-management')
  await openSettings()
  await setVisibility(false)
  await leaveTool()
  await assertNoFallbacks('TockTutor')
  await waitForChoices(other, target)
  await openSettings()
  await inspectSavedChoices()
  await shot('packaged-search-fallback-saved-actions.png')
  const result = { children: [child], addedChoices: added.map(choice), reorderedChoices,
    ordinaryResultsFirst: true, queryAndSeparateArgumentVerified: true, seedCallbackVerified: true,
    historyEnabledAndInputsAbsent: true, peerSelectionPreserved: true, hiddenAvailableAndUnavailable: true }
  if (withRestart) {
    await assertSearchPrivacy()
    assertIdle()
    return { ...result, blankSearchHidden: true, requiredInputRefused: true }
  }
  const finalChoices = await removeSavedChoices()
  return { ...result, finalChoices, removedFromSettingsAndLauncher: true }
}
