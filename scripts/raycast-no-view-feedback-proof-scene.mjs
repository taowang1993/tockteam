import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { schedulerCommands as commands, schedulerMarkers as markers } from './raycast-no-view-scheduler-proof-fixture.mjs'

export { prepareNoViewSchedulerProof as prepareNoViewFeedbackProof } from './raycast-no-view-scheduler-proof-fixture.mjs'

const observationTimeout = 10_000
const selectedTimeout = 5_000

export async function runNoViewFeedbackProof(page, { fixtures, phase, shot, activeChildren, signal }) {
  const { install, identity } = fixtures
  const search = page.locator('#launcher-search')
  const feedback = page.locator('[data-user-raycast-feedback]')
  const section = page.getByRole('region', { name: 'Background Refresh', exact: true })
  const backToSearch = page.getByRole('button', { name: 'Back to Search', exact: true })
  const searchFocus = () => page.waitForFunction(() => document.activeElement?.id === 'launcher-search', null, { timeout: observationTimeout })
  const clock = () => { signal.throwIfAborted(); return performance.now() }
  const observe = async (label, sample, timeout = observationTimeout) => {
    const deadline = clock() + timeout
    while (clock() < deadline) {
      const value = await sample()
      if (value !== undefined) return value
      await delay(100, undefined, { signal })
    }
    throw Error('Timed out observing ' + label)
  }
  const children = () => {
    const active = activeChildren()
    assert.ok(active.length <= 1, 'Unexpected overlap between owned foreground command children')
    return active
  }
  const assertIdle = () => assert.deepEqual(children(), [], 'An unexpected owned command child ran')
  const assertSettingsSelected = async () => {
    const state = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
    assert.deepEqual([state.selectedId, state.digest, state.launch.command],
      [identity.installationId, identity.digest, identity.primary])
  }
  const openSettings = async () => {
    await page.locator('#launcher-local-extensions').click()
    await section.waitFor({ timeout: observationTimeout })
  }
  const assertSettingsFocus = async () => {
    assert.equal(await backToSearch.evaluate(button => button === document.activeElement, undefined, { timeout: observationTimeout }), true,
      'The Back to Search button lost focus in installed-extension Settings')
  }
  const selectedForeground = async () => {
    await search.fill(commands.foreground.title)
    const row = page.locator('[data-result-id="user-raycast:' + identity.installationId + ':' + commands.foreground.name + '"]')
      .and(page.locator('[aria-selected="true"]'))
    await row.waitFor({ timeout: selectedTimeout })
    assert.equal(await row.locator('strong').first().textContent(), commands.foreground.title)
    await page.locator('[data-launcher-command-inputs]').waitFor({ state: 'hidden', timeout: selectedTimeout })
    return row
  }
  const runForeground = async () => {
    await selectedForeground()
    assertIdle()
    assert.equal(await feedback.count(), 0, 'A stale no-view feedback surface remained before a new invocation')
    await search.press('Enter')
    return observe('the foreground command child', () => children()[0])
  }
  const finishForeground = child => observe('foreground child retirement with saved completion metadata', () => {
    const [active] = children()
    assert.ok(active === undefined || active === child, 'A different owned command child replaced the foreground command')
    if (active === undefined && install.launchInfo(commands.foreground.name)?.subtitle === markers.foregroundFinished) return true
  })
  const returnToSearch = async query => {
    await backToSearch.click()
    await search.waitFor({ timeout: observationTimeout })
    await searchFocus()
    assert.equal(await search.inputValue(), query)
    assert.equal(await feedback.count(), 0, 'A retired no-view feedback surface reappeared after returning to Search')
  }

  assertIdle()
  assert.equal(install.launchInfo(commands.foreground.name)?.subtitle, undefined)

  phase('no-view-feedback-search-completed')
  const first = await runForeground()
  await observe('first Command Complete feedback', async () => {
    if (await feedback.count() !== 1) return
    if (await feedback.getByText('Command Complete', { exact: true }).count() === 1) return true
  })
  await finishForeground(first)
  assert.equal(await feedback.isVisible(), true)
  assert.equal(await feedback.getByText('Command Complete', { exact: true }).isVisible(), true)
  await shot('packaged-no-view-feedback-search.png')

  phase('no-view-feedback-first-settings-dismissal')
  await openSettings()
  await assertSettingsFocus()
  await feedback.waitFor({ state: 'detached', timeout: observationTimeout })
  await assertSettingsSelected()
  assert.equal(install.launchInfo(commands.foreground.name)?.subtitle, markers.foregroundFinished)
  await shot('packaged-no-view-feedback-settings.png')
  await returnToSearch(commands.foreground.title)

  phase('no-view-feedback-late-settings-dismissal')
  const second = await runForeground()
  assert.notEqual(second, first, 'A fresh foreground invocation must own a distinct child')
  // The child appears before the Launcher acknowledges startup and enables navigation.
  await search.and(page.locator(':enabled')).waitFor({ timeout: observationTimeout })
  assert.deepEqual(children(), [second], 'The command must still be active after startup acknowledgement')
  await openSettings()
  await assertSettingsFocus()
  assert.deepEqual(children(), [second], 'Opening Settings must leave the still-running foreground child alive')
  assert.equal(await feedback.count(), 1, 'The in-flight command feedback surface should remain attached until retirement')
  assert.equal(await feedback.getByText('Command Complete', { exact: true }).count(), 0,
    'The in-flight command must not show completion feedback')
  await finishForeground(second)
  await feedback.waitFor({ state: 'detached', timeout: observationTimeout })
  await assertSettingsFocus()
  await assertSettingsSelected()
  await shot('packaged-no-view-feedback-late-settings.png')
  await returnToSearch(commands.foreground.title)

  return {
    children: [first, second],
    terminalVisibleInSearch: true,
    completedDismissedOnSettings: true,
    lateSettledInSettings: true,
    searchFocusPreserved: true,
  }
}
