import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { LAUNCHER_COMMAND_FALLBACK_SETTING } from '../src/launcher-command-fallbacks.ts'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const query = '  Offline Café 資料 +  '
const note = 'Fixture-Only Note'
const noteLabel = 'Proof Note'
const historyControl = 'Ordinary History Control'
const extensionId = 'no-view-lifecycle-proof'
const installationId = 'legacy'
const fallback = { name: 'fallback', title: 'Packaged Headless Fallback', mode: 'no-view', interval: '1m',
  arguments: [{ name: 'note', type: 'text', placeholder: noteLabel, required: true }] }
const scheduled = { name: 'scheduled', title: 'Packaged Automatic Refresh', mode: 'no-view', interval: '1m' }
const interval = 60_000
const fallbackSubtitle = 'No-View Fallback Accepted'
const refreshSubtitle = 'Automatic Refresh Finished'
const expectedDigest = 'a433b736d58f3fe4b768e2b2e1938cc598d6e671ec8f25c68da25b26339c018f'

const fallbackSource = `const api = require('@raycast/api')
exports.default = async props => {
  if (api.environment.commandName !== 'fallback' || props.launchType !== 'userInitiated'
    || props.fallbackText !== ${JSON.stringify(query)} || props.arguments.note !== ${JSON.stringify(note)}) throw Error('Wrong fallback launch inputs')
  await new Promise(resolve => setTimeout(resolve, 1800))
  await api.updateCommandMetadata({ subtitle: ${JSON.stringify(fallbackSubtitle)} })
}
`

const scheduledSource = `const api = require('@raycast/api')
exports.default = async props => {
  if (api.environment.commandName !== 'scheduled' || props.launchType !== 'background'
    || props.fallbackText !== undefined || Object.keys(props.arguments).length !== 0) throw Error('Wrong automatic launch inputs')
  await new Promise(resolve => setTimeout(resolve, 1800))
  await api.updateCommandMetadata({ subtitle: ${JSON.stringify(refreshSubtitle)} })
}
`

export async function prepareNoViewLifecycleProof(fixture, userData) {
  const repository = await LauncherPersistenceRepository.open({ userDataPath: userData, secureStorageAvailable: false })
  try {
    await repository.updateSettings({
      [LAUNCHER_COMMAND_FALLBACK_SETTING]: [{ installationId, command: fallback.name }],
      'general.searchHistory.enabled': true,
      'keyboardAndMouse.singleClickBehavior': 'selectSearchResultItem',
    })
    await repository.recordSearch(historyControl, { historyEnabled: true, historyLimit: 10 })
  } finally { await repository.close() }
  const launcher = join(userData, 'launcher')
  const write = (name, bytes) => writeFileSync(join(fixture, name), bytes, { mode: 0o600, flag: 'wx' })
  write('package.json', JSON.stringify({ name: extensionId, title: 'Packaged No-View Lifecycle',
    author: 'Fixture Author', commands: [fallback, scheduled] }))
  write(fallback.name + '.js', fallbackSource)
  write(scheduled.name + '.js', scheduledSource)
  const install = new UserRaycastInstall(join(launcher, 'user-raycast-install'))
  const candidate = install.prepare(fixture, scheduled.name)
  assert.equal(candidate.digest, expectedDigest, 'First-party fixture digest changed')
  install.approve(expectedDigest)
  install.enable()
  assert.equal(install.launchInfo().command, scheduled.name)
  assert.deepEqual(install.noViewRefresh(fallback.name, expectedDigest), { interval })
  assert.deepEqual(install.noViewRefresh(scheduled.name, expectedDigest), { interval })
  return { launcher, install, identity: { installationId, digest: expectedDigest,
    primary: scheduled.name, interval, sourceSeal: fingerprintMacBundle(fixture) } }
}

function readSchedule({ install, identity }) {
  const status = install.noViewRefresh(scheduled.name, identity.digest)
  assert.equal(status.interval, interval)
  return status.record
}

async function pollRefresh(sample, ready, timeout, signal) {
  const deadline = performance.now() + timeout
  while (performance.now() < deadline) {
    signal?.throwIfAborted()
    const value = sample()
    if (ready(value)) return value
    await delay(200, undefined, { signal })
  }
  throw Error('Timed out observing the owned refresh')
}

async function observeAutomaticRun(fixtures, { activeChildren, signal }, previous, since, timeout = 95000) {
  const children = () => {
    const active = activeChildren()
    assert.ok(active.length <= 1, 'Scheduled no-view children overlapped')
    return active
  }
  const read = () => {
    children()
    return readSchedule(fixtures)
  }
  const [child] = await pollRefresh(children, active => active.length === 1, timeout, signal)
  const started = await pollRefresh(read, record => Number.isSafeInteger(record?.lastRun) && record.lastRun !== previous.lastRun,
    10000, signal)
  assert.equal(started.enabled, true)
  assert.notEqual(started.revision, previous.revision)
  assert.ok(started.lastRun - since >= interval, 'Refresh ran before the configured interval')
  const finished = await pollRefresh(read, record => record?.lastRun === started.lastRun && record.revision !== started.revision,
    10000, signal)
  assert.deepEqual([finished.enabled, finished.failures, finished.lastError, finished.launch], [true, 0, undefined, previous.launch])
  assert.equal(fixtures.install.launchInfo(scheduled.name).subtitle, refreshSubtitle)
  await pollRefresh(children, active => active.length === 0, 10000, signal)
  return { child, started, finished, elapsedMs: started.lastRun - since }
}

const summarize = ({ child, started, finished, elapsedMs }) => ({
  child, lastRun: started.lastRun, elapsedMs, startedRevision: started.revision, finishedRevision: finished.revision,
})

export function prepareNoViewLifecycleReopen(fixtures, scope) {
  const previous = fixtures.restartRecord
  assert.ok(previous?.enabled && Number.isSafeInteger(previous.lastRun))
  assert.deepEqual(readSchedule(fixtures), previous, 'The active schedule changed during shutdown')
  assert.deepEqual(scope.activeChildren(), [])
  // The saved due time can arrive while the second Launcher is still opening.
  fixtures.resumedRun = observeAutomaticRun(fixtures, scope, previous, previous.lastRun, 150000)
  void fixtures.resumedRun.catch(() => {})
}

export async function runNoViewLifecycleProof(page, { fixtures, phase, shot, activeChildren, signal, recurrence = false, reopened = false }) {
  const { launcher, install, identity } = fixtures
  const search = page.locator('#launcher-search')
  const extensionSearch = page.getByRole('searchbox', { name: 'Search Extension', exact: true })
  const surface = () => page.evaluate(() => window.tockteamLauncher.getSurfaceSettings())
  const waitForSearchFocus = () => page.waitForFunction(() => document.activeElement?.id === 'launcher-search')
  const assertIdle = () => assert.deepEqual(activeChildren(), [])
  const subtitle = command => install.launchInfo(command.name)?.subtitle
  const readRefresh = () => readSchedule(fixtures)
  const assertSelection = async () => {
    const state = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
    assert.equal(state.selectedId, installationId)
    assert.equal(state.digest, identity.digest)
    assert.equal(state.launch.command, scheduled.name)
  }
  const assertSearchPrivacy = async () => {
    const current = await surface()
    assert.equal(current.historyEnabled, true)
    assert.ok(current.history.includes(historyControl))
    const settings = join(launcher, 'settings.json'), index = join(launcher, 'search-index.json')
    assert.ok(JSON.parse(readFileSync(settings, 'utf8'))['general.searchHistory.history'].includes(historyControl))
    for (const path of [settings, settings + '.bak', index, index + '.bak']) {
      if (!existsSync(path)) continue
      const bytes = readFileSync(path, 'utf8')
      assert.ok(!bytes.includes(query.trim()) && !bytes.includes(note), 'Fallback launch inputs entered Launcher persistence')
    }
  }
  const section = page.getByRole('region', { name: 'Background Refresh', exact: true })
  const control = section.getByRole('combobox', { name: 'Background Refresh for ' + scheduled.title, exact: true })
  const refreshRow = control.locator('xpath=../..')
  const openSettings = async () => { await page.locator('#launcher-local-extensions').click(); await control.waitFor() }
  const scheduledRow = page.locator(`[data-result-id="user-raycast:${installationId}:${scheduled.name}"]`)
  const showScheduledSearch = async () => {
    await waitForSearchFocus()
    await search.fill(scheduled.title)
    await scheduledRow.waitFor()
  }
  const assertScheduledSearch = async () => {
    await waitForSearchFocus()
    assert.equal(await search.inputValue(), scheduled.title)
    assert.equal(await scheduledRow.isVisible(), true)
    assert.equal(await extensionSearch.count(), 0)
    await assertSelection()
  }
  const captureEnabled = async (record, file) => {
    await openSettings()
    const time = refreshRow.locator('time')
    await time.waitFor()
    assert.equal(await control.inputValue(), 'on')
    assert.equal(await time.getAttribute('datetime'), new Date(record.lastRun).toISOString())
    await refreshRow.scrollIntoViewIfNeeded()
    await shot(file)
  }
  const turnOff = async previous => {
    await control.selectOption('off')
    const disabled = await waitFor(readRefresh, record => record?.enabled === false, 10000)
    assert.equal(disabled.lastRun, previous.lastRun)
    assert.notEqual(disabled.revision, previous.revision)
    await waitFor(() => section.getAttribute('aria-busy'), value => value === 'false', 10000)
    assert.equal(await control.inputValue(), 'off')
    assertIdle()
    return disabled
  }

  if (reopened) {
    phase('no-view-refresh-resume-after-restart')
    await assertSearchPrivacy()
    await showScheduledSearch()
    const run = await fixtures.resumedRun
    await assertScheduledSearch()
    await captureEnabled(run.finished, 'packaged-no-view-refresh-reopened.png')
    phase('no-view-refresh-off-through-next-interval')
    const disabled = await turnOff(run.finished)
    const offAt = Date.now()
    const through = disabled.lastRun + interval + 2000
    assert.ok(offAt < disabled.lastRun + interval, 'Disable was observed after the next due window')
    do {
      signal?.throwIfAborted()
      assert.deepEqual(readRefresh(), disabled)
      assertIdle()
      await delay(250, undefined, { signal })
    } while (Date.now() < through)
    assert.deepEqual(readRefresh(), disabled)
    assertIdle()
    assert.equal(await refreshRow.locator('time').getAttribute('datetime'), new Date(disabled.lastRun).toISOString())
    assert.equal(await control.inputValue(), 'off')
    await assertSearchPrivacy()
    assert.equal(install.noViewRefresh(fallback.name, identity.digest).record, undefined)
    await shot('packaged-no-view-refresh-off.png')
    return { children: [run.child], beforeRestart: fixtures.restartRecord.revision, run: summarize(run),
      offAt, offObservedThrough: Date.now(), offLastRun: disabled.lastRun, offRevision: disabled.revision,
      launcherFocusPreserved: true, fallbackRefreshRecordAbsent: true }
  }

  phase('no-view-fallback-invocation')
  assert.equal((await surface()).singleClickBehavior, 'selectSearchResultItem')
  await assertSelection()
  await assertSearchPrivacy()
  assertIdle()
  await search.fill(query)
  const fallbackGroup = page.getByRole('group', { name: 'Use Search Text With', exact: true })
  const fallbackRow = fallbackGroup.locator(`[data-result-id="user-raycast-fallback:${installationId}:${fallback.name}"]`)
  await fallbackRow.click()
  await fallbackRow.and(page.locator('[aria-selected="true"]')).waitFor()
  assert.equal(await search.inputValue(), query)
  await page.getByPlaceholder(noteLabel, { exact: true }).fill(note)
  await shot('packaged-no-view-fallback.png')
  await page.getByRole('button', { name: 'Use Search Text', exact: true }).click()
  const [fallbackChild] = await waitFor(activeChildren, children => children.length === 1, 10000)
  await waitFor(() => subtitle(fallback), value => value === fallbackSubtitle, 10000)
  await waitFor(activeChildren, children => children.length === 0, 10000)
  await waitForSearchFocus()
  assert.equal(await extensionSearch.count(), 0)
  await assertSelection()
  await assertSearchPrivacy()
  assert.equal(install.noViewRefresh(fallback.name, identity.digest).record, undefined)
  assert.equal(readRefresh(), undefined)
  assert.equal(existsSync(join(launcher, 'user-raycast-install', 'state', extensionId + '.json.command-refresh.v1.json')), false)

  phase('no-view-automatic-refresh-opt-in')
  await openSettings()
  assert.equal(await control.inputValue(), 'default')
  await refreshRow.getByText('Interval: 1 Minute · Last Refresh: Never', { exact: true }).waitFor()
  const enabledAt = Date.now()
  await control.selectOption('on')
  const configured = await waitFor(readRefresh, record => record?.enabled === true, 10000)
  assert.equal(configured.lastRun, undefined)
  await waitFor(() => section.getAttribute('aria-busy'), value => value === 'false', 10000)
  assertIdle()
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await showScheduledSearch()

  phase('no-view-automatic-refresh-wait')
  const first = await observeAutomaticRun(fixtures, { activeChildren, signal }, configured, enabledAt)
  assert.notEqual(first.child, fallbackChild)
  await assertScheduledSearch()
  const result = { children: [fallbackChild, first.child], fallbackInputsVerified: true, historyInputsAbsent: true,
    noCommandView: true, fallbackRefreshRecordAbsent: true, automaticElapsedMs: first.elapsedMs, lastRun: first.finished.lastRun,
    backgroundInputsVerified: true, launcherFocusPreserved: true }

  if (recurrence) {
    phase('no-view-automatic-refresh-recurrence')
    const second = await observeAutomaticRun(fixtures, { activeChildren, signal }, first.finished, first.finished.lastRun)
    assert.ok(!result.children.includes(second.child))
    await assertScheduledSearch()
    await captureEnabled(second.finished, 'packaged-no-view-refresh-recurring.png')
    await assertSearchPrivacy()
    assert.equal(install.noViewRefresh(fallback.name, identity.digest).record, undefined)
    fixtures.restartRecord = second.finished
    return { ...result, children: [...result.children, second.child], enabledAt, runs: [summarize(first), summarize(second)] }
  }

  phase('no-view-automatic-refresh-disable')
  await captureEnabled(first.finished, 'packaged-no-view-automatic-refresh.png')
  await turnOff(first.finished)
  await assertSearchPrivacy()
  assert.equal(install.noViewRefresh(fallback.name, identity.digest).record, undefined)
  return { ...result, explicitOffRetainedLastRun: true }
}
