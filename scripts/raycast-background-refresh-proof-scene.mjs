// Owned offline commands and assertions through the signed Launcher renderer.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const ready = { name: 'ready', title: 'Packaged Refresh Ready', mode: 'no-view', interval: '1h' }
const failure = { ...ready, name: 'failure', title: 'Packaged Refresh Failure' }
const required = { ...ready, name: 'required', title: 'Packaged Refresh Requires Input',
  arguments: [{ name: 'query', type: 'text', required: true }] }
const peerCommand = { name: 'peer', title: 'Packaged Refresh Peer Command', mode: 'no-view' }
const finished = 'Packaged Refresh Finished'
const failedAfterStart = 'Packaged Refresh Failure Reached'
const privateError = 'PRIVATE_REFRESH_FAILURE_DO_NOT_DISPLAY'
const safeError = 'The background refresh failed. Try again later.'
const enable = 'Enable Background Refresh'
const disable = 'Disable Background Refresh'
const now = 'Refresh Now'

function commandSource(command, body) {
  return `const api = require('@raycast/api')
exports.default = async props => {
  if (props.launchType !== 'background' || api.environment.commandName !== ${JSON.stringify(command.name)}) throw Error('Unexpected refresh launch')
  await new Promise(resolve => setTimeout(resolve, 2000))
  ${body}
}
`
}

export async function prepareBackgroundRefreshProof(fixture, userData) {
  const launcher = join(userData, 'launcher')
  const peerFolder = join(dirname(fixture), 'first-party-peer')
  for (const path of [launcher, peerFolder]) mkdirSync(path, { mode: 0o700 })
  const catalog = new UserRaycastInstallCatalog({ root: join(launcher, 'user-raycast-catalog'), legacyRoot: join(launcher, 'user-raycast-install') })
  const write = (folder, name, bytes) => writeFileSync(join(folder, name), bytes, { mode: 0o600, flag: 'wx' })
  const admit = async (folder, name, title, commands, expectedDigest) => {
    write(folder, 'package.json', JSON.stringify({ name, title, author: 'Fixture Author', commands }))
    const candidate = await catalog.prepare(folder, commands[0].name)
    assert.equal(candidate.digest, expectedDigest, 'First-party fixture digest changed')
    const { id, install } = await catalog.approve(candidate.digest)
    install.enable()
    assert.equal(install.launchInfo().command, commands[0].name)
    return { id, digest: candidate.digest, command: commands[0].name, install }
  }
  write(fixture, 'ready.js', commandSource(ready, `await api.updateCommandMetadata({ subtitle: ${JSON.stringify(finished)} })`))
  write(fixture, 'failure.js', commandSource(failure, `await api.updateCommandMetadata({ subtitle: ${JSON.stringify(failedAfterStart)} })
  throw Error(${JSON.stringify(privateError)})`))
  write(fixture, 'required.js', "exports.default = () => { throw Error('Required fixture must stay idle') }\n")
  write(peerFolder, 'peer.js', "exports.default = () => { throw Error('Peer fixture must stay idle') }\n")
  const target = await admit(fixture, 'background-refresh-proof', 'Packaged Refresh Proof', [ready, failure, required],
    'c726c28580940d82b7488f086abeed43b9532e6db2e93153917d39d5e39d3a64')
  const peer = await admit(peerFolder, 'background-refresh-peer', 'Packaged Refresh Peer', [peerCommand],
    '88e7256a6d399263332286d8777685fff52797ae8d5db2e7b579dcebae8de381')
  assert.notEqual(target.id, peer.id)
  await catalog.select(target.id, target.digest)
  const describe = ({ id, digest, command }, source) => ({ id, digest, command, sourceSeal: fingerprintMacBundle(source) })
  return { catalog, target, peer, identity: { target: describe(target, fixture), peer: describe(peer, peerFolder) } }
}

export async function runBackgroundRefreshProof(page, { fixtures, phase, shot, activeChildren }) {
  const { catalog, target, peer } = fixtures
  const read = command => {
    const status = target.install.noViewRefresh(command.name, target.digest)
    assert.equal(status.interval, 3_600_000)
    return status.record
  }
  const assertIdle = () => assert.deepEqual(activeChildren(), [])
  const search = page.locator('#launcher-search')
  const section = page.getByRole('region', { name: 'Background Refresh', exact: true })
  const control = command => section.getByRole('combobox', { name: 'Background Refresh for ' + command.title, exact: true })
  const settingsRow = command => control(command).locator('xpath=../..')
  const picker = page.getByRole('combobox', { name: 'Installed Extension', exact: true })
  const menu = page.locator('#launcher-actions-menu')
  const action = name => menu.getByRole('menuitem', { name, exact: true })
  const row = command => page.getByRole('option').filter({ has: page.getByText(command.title, { exact: true }) })
  const indicator = (command, name) => row(command).getByRole('img', { name, exact: true })
  const selected = () => page.evaluate(() => window.tockteamLauncher.userRaycastState())
  const assertSelection = async entry => {
    const state = await selected()
    assert.equal(state.selectedId, entry.id)
    assert.equal(state.digest, entry.digest)
    assert.equal(state.launch.command, entry.command)
    assert.equal(catalog.selected().id, entry.id)
    assert.equal(JSON.stringify(state).includes(privateError), false)
  }
  const openSettings = async () => { await page.locator('#launcher-local-extensions').click(); await picker.waitFor() }
  const leaveSettings = async () => { await page.getByRole('button', { name: 'Back to Search', exact: true }).click(); await search.waitFor() }
  const select = async entry => {
    await picker.selectOption(entry.id)
    const button = page.getByRole('button', { name: 'Select Extension', exact: true })
    await button.click()
    await waitFor(() => catalog.selected().id, id => id === entry.id, 10000)
    await page.waitForFunction(() => document.querySelector('[data-user-raycast-installations]')?.getAttribute('aria-busy') === 'false')
    await assertSelection(entry)
  }
  const query = async command => {
    await search.fill(command.title)
    await row(command).and(page.locator('[aria-selected="true"]')).waitFor()
  }
  const assertQuery = async command => {
    await page.waitForFunction(() => document.activeElement?.id === 'launcher-search')
    assert.equal(await search.inputValue(), command.title)
    assert.equal(await row(command).isVisible(), true)
  }
  const openActions = async command => {
    await page.getByRole('button', { name: 'Actions for ' + command.title, exact: true }).click()
    await menu.waitFor()
  }
  const assertSafeText = async () => {
    assert.equal(await page.locator('body').evaluate((element, marker) => element.innerHTML.includes(marker), privateError), false)
  }

  phase('background-refresh-settings')
  assertIdle()
  await openSettings()
  await section.waitFor()
  await assertSelection(target)
  for (const command of [ready, failure, required]) {
    assert.equal(await control(command).inputValue(), 'default')
    const defaultOption = control(command).locator('option[value="default"]')
    assert.equal(await defaultOption.textContent(), 'Off Until the First Run')
    assert.equal(await defaultOption.isDisabled(), true)
    assert.equal(read(command), undefined)
    await settingsRow(command).getByText('Interval: 1 Hour · Last Refresh: Never', { exact: true }).waitFor()
  }
  assert.equal(await control(required).locator('option[value="on"]').isDisabled(), true)
  await settingsRow(required).getByText('Run this command once to save its inputs before turning refresh on.', { exact: true }).waitFor()
  await control(ready).focus()
  for (const choice of ['on', 'off']) {
    await control(ready).selectOption(choice)
    const record = await waitFor(() => read(ready), value => value?.enabled === (choice === 'on'), 10000)
    await section.and(page.locator('[aria-busy="false"]')).waitFor()
    assert.equal(await control(ready).inputValue(), choice)
    assert.equal(await control(ready).evaluate(element => element === document.activeElement), true)
    assert.equal(record.defaultChoice, undefined)
    assert.equal(record.lastRun, undefined)
    assertIdle()
  }
  await select(peer)
  await leaveSettings()

  phase('background-refresh-launcher-actions')
  await query(required)
  await indicator(required, 'Background Refresh Off').waitFor()
  await openActions(required)
  for (const name of [enable, disable, now]) assert.equal(await action(name).count(), 0)
  await action('Open Command').press('Escape')
  await query(ready)
  for (const [name, previous, next] of [[enable, 'Off', 'On'], [disable, 'On', 'Off']]) {
    await indicator(ready, 'Background Refresh ' + previous).waitFor()
    await openActions(ready)
    await action(name).click()
    await indicator(ready, 'Background Refresh ' + next).waitFor()
    await assertQuery(ready)
    assert.equal(read(ready).enabled, next === 'On')
    assert.equal(read(ready).lastRun, undefined)
    await assertSelection(peer)
    assertIdle()
  }
  await openActions(ready)
  await action(now).waitFor()
  await shot('packaged-background-refresh-actions.png')

  const runOnce = async command => {
    assertIdle()
    await action(now).click()
    const [child] = await waitFor(activeChildren, children => children.length === 1, 10000)
    const admitted = await waitFor(() => read(command), record => Number.isSafeInteger(record?.lastRun), 10000)
    await waitFor(activeChildren, children => children.length === 0, 15000)
    await waitFor(() => read(command), record => record?.lastRun === admitted.lastRun && record.revision !== admitted.revision, 10000)
    await assertQuery(command)
    await assertSelection(peer)
    return child
  }
  const outcomeObservationMs = 4000
  const searchForOutcome = async (command, subtitle, label) => {
    const result = row(command).getByText(subtitle, { exact: true })
    const status = indicator(command, label)
    // Observe the unchanged search after the real child has finished. A fresh
    // search is a separate check of whether Main already published the outcome.
    const deadline = performance.now() + outcomeObservationMs
    let visible = false
    while (performance.now() < deadline) {
      assert.equal(await search.inputValue(), command.title)
      visible = await result.isVisible() && await status.isVisible()
      if (visible) break
      await new Promise(resolve => setTimeout(resolve, 250))
    }
    await waitFor(async () => {
      const nextQuery = await search.inputValue() === command.title ? command.title + ' ' : command.title
      await search.fill(nextQuery)
      await result.waitFor({ timeout: 700 })
      await status.waitFor({ timeout: 700 })
      return true
    }, Boolean, 10000)
    return visible
  }
  phase('background-refresh-once-success')
  const successfulChild = await runOnce(ready)
  const visibleSuccess = await searchForOutcome(ready, finished, 'Background Refresh Off')
  assert.equal(target.install.launchInfo(ready.name).subtitle, finished)

  phase('background-refresh-once-failure')
  await query(failure)
  await openActions(failure)
  const failedChild = await runOnce(failure)
  assert.notEqual(failedChild, successfulChild)
  const warning = 'Background Refresh Off: ' + safeError
  const visibleFailure = await searchForOutcome(failure, failedAfterStart, warning)
  const warningIndicator = indicator(failure, warning)
  assert.equal(await warningIndicator.getAttribute('title'), warning)
  assert.equal(await warningIndicator.getAttribute('data-tockteam-error-tooltip'), '')
  await assertSafeText()
  await shot('packaged-background-refresh-warning.png')

  phase('background-refresh-settings-history')
  const successful = read(ready), failed = read(failure)
  assert.deepEqual([successful.enabled, successful.defaultChoice, successful.failures, successful.lastError], [false, undefined, 0, undefined])
  assert.deepEqual([failed.enabled, failed.defaultChoice, failed.failures, failed.lastError], [false, true, 1, safeError])
  assert.equal(read(required), undefined)
  await openSettings()
  await select(target)
  await section.waitFor()
  const reload = section.getByRole('button', { name: 'Reload Details', exact: true })
  await reload.click()
  await section.and(page.locator('[aria-busy="false"]')).waitFor()
  assert.equal(await reload.evaluate(element => element === document.activeElement), true)
  for (const [command, record, choice] of [[ready, successful, 'off'], [failure, failed, 'default']]) {
    assert.equal(await control(command).inputValue(), choice)
    const time = settingsRow(command).locator('time')
    await time.waitFor()
    assert.equal(await time.getAttribute('datetime'), new Date(record.lastRun).toISOString())
  }
  await settingsRow(failure).getByRole('status').filter({ hasText: safeError }).waitFor()
  await assertSafeText()
  await section.scrollIntoViewIfNeeded()
  await shot('packaged-background-refresh-settings.png')
  assertIdle()
  return { children: [successfulChild, failedChild], peerSelectionPreserved: true, queryAndPalettePreserved: true,
    settingsChoices: ['default', 'on', 'off'], requiredInputStayedIdle: true, outcomeVerifiedOnFreshSearch: true,
    visibleOutcomeUpdates: { success: visibleSuccess, failure: visibleFailure, observationMs: outcomeObservationMs },
    success: { choice: 'off', lastRun: successful.lastRun, subtitle: finished },
    failure: { choice: 'default', lastRun: failed.lastRun, failures: failed.failures, subtitle: failedAfterStart, error: safeError } }
}
