import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { schedulerCommands as commands, schedulerMarkers as markers } from './raycast-no-view-scheduler-proof-fixture.mjs'

export { prepareNoViewSchedulerProof } from './raycast-no-view-scheduler-proof-fixture.mjs'

const genericError = 'The background refresh failed. Try again later.'
const settingsTimeout = 10_000
const commandTimeout = 95_000

export async function runNoViewSchedulerProof(page, { fixtures, phase, shot, activeChildren, signal }) {
  const { install, identity } = fixtures
  const { digest, interval } = identity
  const wallOrigin = Date.now(), monotonicOrigin = performance.now()
  const clock = () => {
    const wall = Date.now()
    assert.ok(Math.abs(wall - wallOrigin - (performance.now() - monotonicOrigin)) < 1000, 'The proof clock changed during a real timer observation')
    signal.throwIfAborted()
    return wall
  }
  const observe = async (label, sample, timeout = settingsTimeout) => {
    const deadline = performance.now() + timeout
    while (performance.now() < deadline) {
      clock()
      const value = sample()
      if (value !== undefined) return value
      await delay(200, undefined, { signal })
    }
    throw Error('Timed out observing ' + label)
  }
  const through = async (deadline, check) => {
    while (clock() < deadline) {
      check()
      await delay(Math.max(1, Math.min(200, deadline - clock())), undefined, { signal })
    }
  }
  const children = () => {
    const active = activeChildren()
    assert.ok(active.length <= 1, 'The owned refresh and foreground children overlapped')
    return active
  }
  const idle = () => assert.deepEqual(children(), [], 'An unexpected owned command child ran')
  const record = command => {
    const refresh = install.noViewRefresh(command.name, digest)
    assert.equal(refresh.interval, interval)
    return refresh.record
  }
  const subtitle = command => install.launchInfo(command.name)?.subtitle
  const search = page.locator('#launcher-search')
  const section = page.getByRole('region', { name: 'Background Refresh', exact: true })
  const settled = section.and(page.locator('[aria-busy="false"]'))
  const choice = command => section.getByRole('combobox', { name: 'Background Refresh for ' + command.title, exact: true })
  const row = command => choice(command).locator('xpath=../..')
  const warning = command => row(command).getByRole('status').filter({ hasText: genericError })
  const visibleSearchFocus = () => page.waitForFunction(() => document.activeElement?.id === 'launcher-search')
  const openSettings = async () => {
    await page.locator('#launcher-local-extensions').click()
    await settled.waitFor({ timeout: settingsTimeout })
    const selected = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
    assert.deepEqual([selected.selectedId, selected.digest, selected.launch.command], [identity.installationId, digest, identity.primary])
  }
  const setChoice = async (command, enabled) => {
    const control = choice(command), value = enabled ? 'on' : 'off', requestedAt = clock()
    await control.selectOption(value, { timeout: settingsTimeout })
    const saved = await observe(command.title + ' setting', () => {
      const current = record(command)
      if (current?.enabled === enabled) return current
    })
    await settled.waitFor({ timeout: settingsTimeout })
    assert.equal(await control.inputValue(), value)
    return { requestedAt, saved }
  }
  const enable = async command => {
    assert.equal(record(command), undefined)
    assert.equal(await choice(command).inputValue(), 'default')
    const result = await setChoice(command, true)
    assert.deepEqual([result.saved.enabled, result.saved.lastRun, result.saved.failures], [true, undefined, 0])
    return result
  }
  const reloadDetails = async () => {
    await section.getByRole('button', { name: 'Reload Details', exact: true }).click()
    await settled.waitFor({ timeout: settingsTimeout })
  }
  const verifyDate = async (command, saved) => {
    const time = row(command).locator('time')
    await time.waitFor({ timeout: settingsTimeout })
    assert.equal(await time.getAttribute('datetime'), new Date(saved.lastRun).toISOString())
  }
  const verifyPrivateError = async () => {
    assert.equal(await page.locator('body').evaluate((body, marker) => body.innerHTML.includes(marker), markers.privateError), false)
  }

  const observeStart = async (command, previous, earliest, runningMarker) => observe(command.title + ' child admission', () => {
    const [child] = children(), current = record(command)
    if (!child || !current || current.revision === previous.revision) return
    assert.ok(Number.isSafeInteger(current.lastRun) && current.lastRun >= earliest, 'Automatic refresh ran before its due window')
    assert.deepEqual([current.enabled, current.failures, current.lastError, current.launch],
      [true, previous.failures, previous.lastError, previous.launch])
    if (runningMarker && subtitle(command) !== runningMarker) return
    return { child, started: current, observedAt: clock() }
  }, commandTimeout)
  const observeFinish = async (command, start, failures, marker) => observe(command.title + ' completed record', () => {
    const [child] = children(), current = record(command)
    assert.ok(!child || child === start.child)
    if (child || !current || current.revision === start.started.revision) return
    assert.deepEqual([current.enabled, current.lastRun, current.failures, current.lastError, current.launch],
      [true, start.started.lastRun, failures, failures ? genericError : undefined, start.started.launch])
    assert.equal(subtitle(command), marker)
    return current
  })

  phase('no-view-scheduler-automatic-failure')
  idle()
  await openSettings()
  assert.equal(install.preferences(commands.retry.name, digest).values.allowRecovery, false)
  const initial = await enable(commands.retry)
  const first = await observeStart(commands.retry, initial.saved, initial.requestedAt + interval)
  const failed = await observeFinish(commands.retry, first, 1, markers.failed)
  await reloadDetails()
  await verifyDate(commands.retry, failed)
  await warning(commands.retry).waitFor({ timeout: settingsTimeout })
  await verifyPrivateError()
  await shot('packaged-no-view-scheduler-failed.png')

  phase('no-view-scheduler-configure-recovery')
  await page.getByRole('button', { name: 'Edit Preferences', exact: true }).click()
  const editor = page.getByRole('region', { name: 'Extension Preferences', exact: true })
  const recovery = editor.getByRole('checkbox', { name: 'Allow Fixture Recovery', exact: true })
  await recovery.waitFor({ timeout: settingsTimeout })
  assert.equal(await recovery.isChecked(), false)
  await recovery.check()
  await editor.getByRole('button', { name: 'Save Preferences', exact: true }).click()
  await editor.getByText('Saved. Open the command again to use these settings.', { exact: true }).waitFor({ timeout: settingsTimeout })
  assert.equal(install.preferences(commands.retry.name, digest).values.allowRecovery, true)
  assert.deepEqual(record(commands.retry), failed, 'Saving preferences changed the backoff history')
  await editor.getByRole('button', { name: 'Close Preferences', exact: true }).click()

  // A settings mutation restarts discovery. Only previously run commands have a
  // saved time to retain their due window, so enable one fresh schedule at a time.
  const failedAndIdle = () => {
    assert.deepEqual(record(commands.retry), failed, 'A retry was observed before the backoff expired')
    idle()
  }
  await through(failed.lastRun + 5000, failedAndIdle)
  const preemptionChoice = await enable(commands.preempt)
  assert.deepEqual(record(commands.retry), failed)
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await search.waitFor({ timeout: settingsTimeout })
  await visibleSearchFocus()
  assert.equal(await search.inputValue(), '')
  const ordinaryRetryWindow = failed.lastRun + interval + 2000
  await through(ordinaryRetryWindow, failedAndIdle)
  failedAndIdle()
  const ordinaryDueObservedThrough = clock()

  phase('no-view-scheduler-foreground-preemption')
  const preempted = await observeStart(commands.preempt, preemptionChoice.saved,
    preemptionChoice.requestedAt + interval, markers.preemptRunning)
  assert.deepEqual(record(commands.retry), failed)
  // The running marker invalidates the earlier result set. Acquire the exact
  // foreground action from a new search before asking the real Owner to open it.
  await search.fill(commands.foreground.title)
  const foregroundRow = page.locator('[data-result-id="user-raycast:' + identity.installationId + ':' + commands.foreground.name + '"]')
  await foregroundRow.and(page.locator('[aria-selected="true"]')).waitFor({ timeout: 5000 })
  await page.locator('[data-launcher-command-inputs]').waitFor({ state: 'hidden', timeout: 3000 })
  assert.deepEqual(children(), [preempted.child])
  await search.press('Enter')
  const foreground = await observe('the foreground command replacing the scheduled child', () => {
    const [child] = children()
    if (!child || child === preempted.child) return
    return { child, observedAt: clock() }
  }, 8000)
  assert.ok(foreground.observedAt - preempted.observedAt < 14_000)
  await observe('the foreground command finishing', () => {
    const [child] = children()
    assert.ok(!child || child === foreground.child)
    if (!child && subtitle(commands.foreground) === markers.foregroundFinished) return true
  })
  assert.deepEqual(record(commands.preempt), preempted.started, 'Preemption wrote a scheduled completion')
  assert.equal(subtitle(commands.preempt), markers.preemptRunning)
  assert.deepEqual(record(commands.retry), failed)
  await visibleSearchFocus()
  assert.equal(await search.inputValue(), commands.foreground.title)
  await openSettings()
  const preemptOff = await setChoice(commands.preempt, false)
  assert.deepEqual({ ...preemptOff.saved, enabled: true, revision: preempted.started.revision }, preempted.started)
  idle()

  // Keep the second fresh schedule away from the recovering retry, whose
  // deadline is still anchored to the persisted time of the failed run.
  await through(failed.lastRun + interval + 15_000, failedAndIdle)
  failedAndIdle()
  const cancellationChoice = await enable(commands.cancel)
  assert.deepEqual(record(commands.retry), failed)
  const earliestRetry = failed.lastRun + 2 * interval
  await through(earliestRetry - 500, failedAndIdle)
  phase('no-view-scheduler-retry-after-backoff')
  const retried = await observeStart(commands.retry, failed, earliestRetry)
  const recovered = await observeFinish(commands.retry, retried, 0, markers.recovered)
  await reloadDetails()
  await verifyDate(commands.retry, recovered)
  assert.equal(await choice(commands.retry).inputValue(), 'on')
  assert.equal(await warning(commands.retry).isVisible(), false)
  await verifyPrivateError()
  await shot('packaged-no-view-scheduler-recovered.png')

  phase('no-view-scheduler-disable-during-flight')
  const cancelled = await observeStart(commands.cancel, cancellationChoice.saved,
    cancellationChoice.requestedAt + interval, markers.cancelRunning)
  assert.deepEqual(children(), [cancelled.child])
  const disabled = await setChoice(commands.cancel, false)
  assert.notEqual(disabled.saved.revision, cancelled.started.revision)
  assert.deepEqual({ ...disabled.saved, enabled: true, revision: cancelled.started.revision }, cancelled.started)
  idle()
  const retryOff = await setChoice(commands.retry, false)
  assert.deepEqual({ ...retryOff.saved, enabled: true, revision: recovered.revision }, recovered)
  idle()
  const nextCancelledDue = cancelled.started.lastRun + interval + 2000
  const stillOff = () => {
    idle()
    assert.deepEqual(record(commands.cancel), disabled.saved)
    assert.deepEqual(record(commands.retry), retryOff.saved)
    assert.deepEqual(record(commands.preempt), preemptOff.saved)
    assert.equal(subtitle(commands.cancel), markers.cancelRunning)
    assert.equal(subtitle(commands.preempt), markers.preemptRunning)
  }
  await through(nextCancelledDue, stillOff)
  stillOff()
  const offObservedThrough = clock()
  await reloadDetails()
  await verifyDate(commands.cancel, disabled.saved)
  assert.equal(await choice(commands.cancel).inputValue(), 'off')
  assert.equal(await warning(commands.cancel).isVisible(), false)
  await shot('packaged-no-view-scheduler-cancelled.png')

  const observed = [first.child, preempted.child, foreground.child, retried.child, cancelled.child]
  assert.equal(new Set(observed).size, 5)
  const outcome = (run, settledRecord) => ({
    child: run.child, lastRun: run.started.lastRun, startedRevision: run.started.revision,
    finishedRevision: settledRecord.revision, failures: settledRecord.failures,
  })
  return {
    children: observed,
    failure: { ...outcome(first, failed), lastError: failed.lastError },
    preemption: { child: preempted.child, lastRun: preempted.started.lastRun, foregroundChild: foreground.child,
      foregroundObservedAt: foreground.observedAt, originalRetiredBeforeForeground: true, completionMarkerAbsent: true },
    retry: { ...outcome(retried, recovered), elapsedMs: recovered.lastRun - failed.lastRun,
      ordinaryDueStayedIdle: true, ordinaryDueObservedThrough },
    cancellation: { child: cancelled.child, lastRun: cancelled.started.lastRun, revision: disabled.saved.revision,
      enabled: false, observedThrough: offObservedThrough, completionMarkerAbsent: true, unchangedThroughDue: true },
  }
}
