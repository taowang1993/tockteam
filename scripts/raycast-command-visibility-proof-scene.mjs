import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { LAUNCHER_COMMAND_FALLBACK_SETTING } from '../src/launcher-command-fallbacks.ts'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const target = { name: 'bulletin', title: 'Read the Bulletin', mode: 'view' }
const peer = { name: 'roster', title: 'Review the Roster', mode: 'no-view' }
const commands = [target, peer]
const excludedKey = 'searchEngine.excludedItems'
const unrelated = 'other-provider:hidden-fixture'
const extensionLabel = 'Show Extension in Launcher'
const commandLabel = command => `Show ${command.title} in Launcher`
const resultId = (id, command) => `user-raycast:${id}:${command.name}`
const settings = file => JSON.parse(readFileSync(file, 'utf8'))

export async function prepareCommandVisibilityProof(fixture, userData) {
  const write = (name, value) => writeFileSync(join(fixture, name), value, { flag: 'wx', mode: 0o600 })
  write('package.json', JSON.stringify({ name: 'command-visibility-proof', title: 'Bulletin Fixture', author: 'Fixture Author', commands }))
  for (const command of commands) write(`${command.name}.js`, "throw Error('Visibility proof must never start a command')\n")
  const launcher = join(userData, 'launcher')
  const repository = await LauncherPersistenceRepository.open({ userDataPath: userData, secureStorageAvailable: false })
  try {
    const catalog = new UserRaycastInstallCatalog({ root: join(launcher, 'user-raycast-catalog'), legacyRoot: join(launcher, 'user-raycast-install') })
    const candidate = await catalog.prepare(fixture, target.name)
    const { id, install } = await catalog.approve(candidate.digest)
    install.enable()
    const initialOrder = commands.map(command => resultId(id, command))
    const movedOrder = [...initialOrder].reverse()
    const choices = commands.map(command => ({ installationId: id, command: command.name }))
    await repository.updateSettings({
      favorites: initialOrder, [excludedKey]: [unrelated], [LAUNCHER_COMMAND_FALLBACK_SETTING]: choices,
      'searchEngine.id': 'fuzzysort', 'searchEngine.fuzziness': 0, 'general.searchHistory.enabled': false,
      'keyboardAndMouse.singleClickBehavior': 'selectSearchResultItem',
    })
    return { file: join(launcher, 'settings.json'), initialOrder, movedOrder, choices,
      identity: { id, digest: candidate.digest, sourceSeal: fingerprintMacBundle(fixture), commands: commands.map(command => command.name) } }
  } finally { await repository.close() }
}

export function prepareCommandVisibilityReopen({ file, initialOrder, movedOrder, choices }) {
  // Check the first launch's durable state without changing the private profile.
  const stored = settings(file)
  assert.deepEqual(stored.favorites, movedOrder)
  assert.deepEqual(stored[excludedKey].toSorted(), [unrelated, ...initialOrder].toSorted())
  assert.deepEqual(stored[LAUNCHER_COMMAND_FALLBACK_SETTING], choices)
}

async function readUncheckedVisibilityControls(cdp) {
  const { nodes } = await cdp.send('Accessibility.getFullAXTree')
  return [extensionLabel, ...commands.map(commandLabel)].map(name => {
    const found = nodes.filter(node => !node.ignored && node.role?.value === 'checkbox' && node.name?.value === name)
    assert.equal(found.length, 1, name)
    const property = key => found[0].properties?.find(item => item.name === key)?.value?.value
    assert.equal(String(property('checked')), 'false', name)
    assert.ok(property('disabled') === undefined || property('disabled') === false, name)
    return { name, checked: false, enabled: true }
  })
}

export async function runCommandVisibilityProof(page, { fixtures, phase, shot, activeChildren, cdp, reopened = false }) {
  const { file, initialOrder, movedOrder, choices, identity: { id, digest } } = fixtures
  const search = page.locator('#launcher-search')
  const pinned = page.getByRole('group', { name: 'Pinned', exact: true }).getByRole('option')
  const ordinary = command => page.locator(`[data-result-id="${resultId(id, command)}"]`)
  const fallback = command => page.locator(`[data-result-id="user-raycast-fallback:${id}:${command.name}"]`)
  const checkbox = name => page.getByRole('checkbox', { name, exact: true })
  const extension = checkbox(extensionLabel)
  const enable = page.getByRole('button', { name: 'Enable', exact: true })
  const disable = page.getByRole('button', { name: 'Disable', exact: true })
  const state = () => page.evaluate(() => window.tockteamLauncher.userRaycastState())
  const revision = async () => Number(await page.locator('html').getAttribute('data-launcher-result-revision'))
  const settled = (previous, query) => page.waitForFunction(({ previous, query }) =>
    Number(document.documentElement.dataset.launcherResultRevision) > previous
      && document.querySelector('#launcher-status')?.dataset.tone === 'ready'
      && (query === undefined || document.querySelector('#launcher-search')?.value === query), { previous, query })
  const searchFor = async query => {
    const previous = await revision()
    if (await search.inputValue() === query) await settled(0, query)
    else {
      await search.fill(query)
      await settled(previous, query)
    }
  }
  const assertPinned = order => waitFor(() => pinned.evaluateAll(rows => rows.map(row => row.dataset.resultId)),
    ids => JSON.stringify(ids) === JSON.stringify(order), 10000)
  const assertSettings = async (enabled, visibility) => {
    await waitFor(state, current => current.selectedId === id && current.digest === digest && current.enabled === enabled
      && JSON.stringify(current.commandVisibility?.map(row => [row.command, row.visible]))
        === JSON.stringify(commands.map((command, index) => [command.name, visibility[index]])), 10000)
    assert.equal(await extension.isChecked(), visibility.some(Boolean))
    for (const [index, command] of commands.entries()) assert.equal(await checkbox(commandLabel(command)).isChecked(), visibility[index])
  }
  const openSettings = async (enabled, visibility) => {
    await page.locator('#launcher-local-extensions').click()
    await extension.waitFor()
    await assertSettings(enabled, visibility)
  }
  const leaveSettings = async () => {
    const previous = await revision()
    await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
    await settled(previous)
  }
  const setVisibility = async (control, enabled, visibility) => {
    await control.press('Space')
    const excluded = [unrelated, ...initialOrder.filter((_id, index) => !visibility[index])].toSorted()
    await waitFor(() => settings(file)[excludedKey].toSorted(), actual => JSON.stringify(actual) === JSON.stringify(excluded), 10000)
    await waitFor(() => control.isEnabled(), Boolean, 10000)
    await assertSettings(enabled, visibility)
  }
  const assertSavedActions = async unavailable => {
    const saved = page.getByRole('region', { name: 'Saved Text Actions', exact: true })
    for (const command of commands) {
      const remove = page.getByRole('button', { name: `Remove ${command.title}`, exact: true })
      const row = saved.getByRole('listitem').filter({ has: remove })
      await row.waitFor()
      await row.getByText('Unavailable', { exact: true }).waitFor({ state: unavailable ? 'visible' : 'hidden' })
    }
    assert.deepEqual(settings(file)[LAUNCHER_COMMAND_FALLBACK_SETTING], choices)
  }
  const assertNoCommandsOrFallbacks = async () => {
    await searchFor('TockTutor')
    await page.locator('[data-result-id="tockteam-route:tocktutor"]').waitFor()
    for (const command of commands) {
      assert.equal(await ordinary(command).count(), 0)
      assert.equal(await fallback(command).count(), 0)
    }
  }
  const assertIdle = () => assert.deepEqual(activeChildren(), [])
  assertIdle()

  if (reopened) {
    phase('command-visibility-reopen')
    await assertNoCommandsOrFallbacks()
    await openSettings(false, [false, false])
    await assertSavedActions(true)
    const accessibleControls = await readUncheckedVisibilityControls(cdp)
    await extension.scrollIntoViewIfNeeded()
    await shot('packaged-command-visibility-after-restart.png')
    await setVisibility(extension, false, [true, true])
    await leaveSettings()
    await searchFor(target.title)
    for (const command of commands) await fallback(command).getByText(`${command.name} (Unavailable)`, { exact: true }).waitFor()
    await openSettings(false, [true, true])
    await enable.click()
    await disable.waitFor()
    await assertSettings(true, [true, true])
    await assertSavedActions(false)
    await leaveSettings()
    await searchFor('')
    await assertPinned(movedOrder)
    await shot('packaged-favorite-order-after-restart.png')
    await searchFor(target.title)
    await ordinary(target).waitFor()
    for (const command of commands) await fallback(command).getByText(command.title, { exact: true }).waitFor()
    assert.deepEqual(settings(file).favorites, movedOrder)
    assert.deepEqual(settings(file)[excludedKey], [unrelated])
    assertIdle()
    return { restoredVisibilityWhileDisabled: true, orderAfterRestart: movedOrder, accessibleControls, children: [] }
  }

  phase('command-favorite-order')
  await searchFor('')
  await assertPinned(initialOrder)
  await ordinary(peer).click()
  await ordinary(peer).and(page.locator('[aria-selected="true"]')).waitFor()
  await page.getByRole('button', { name: `Actions for ${peer.title}`, exact: true }).click()
  await page.locator('#launcher-actions-menu').getByRole('option', { name: /^Move Favorite Up(?: \(|$)/u }).click()
  await assertPinned(movedOrder)
  assert.deepEqual(settings(file).favorites, movedOrder)

  phase('command-visibility-individual')
  await openSettings(true, [true, true])
  await setVisibility(checkbox(commandLabel(target)), true, [false, true])
  await assertSavedActions(false)
  await leaveSettings()
  await searchFor('')
  await assertPinned([movedOrder[0]])
  await searchFor(target.title)
  assert.equal(await ordinary(target).count(), 0)
  assert.equal(await fallback(target).count(), 0)
  await fallback(peer).getByText(peer.title, { exact: true }).waitFor()

  phase('command-visibility-extension-while-disabled')
  await openSettings(true, [false, true])
  await disable.click()
  await enable.waitFor()
  await assertSettings(false, [false, true])
  await leaveSettings()
  await searchFor(target.title)
  await fallback(peer).getByText(`${peer.name} (Unavailable)`, { exact: true }).waitFor()
  assert.equal(await fallback(target).count(), 0)
  await openSettings(false, [false, true])
  await setVisibility(extension, false, [false, false])
  await assertSavedActions(true)
  await leaveSettings()
  await assertNoCommandsOrFallbacks()
  assertIdle()
  return { orderBeforeRestart: movedOrder, individualCommandHidden: true, disabledExtensionHidden: true, children: [] }
}
