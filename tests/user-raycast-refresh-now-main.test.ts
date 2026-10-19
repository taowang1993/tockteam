import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import { untilUserRaycastRefresh, userRaycastRefreshClock } from './fixtures/user-raycast-refresh-clock.ts'
import { isUserRaycastStatus } from '../src/user-raycast-contract.ts'

for (const choice of ['default', 'off', 'on'] as const) test(`actual Main runs Refresh Now once in the background and preserves ${choice}`, { timeout: 20000 }, async t => {
  const clock = userRaycastRefreshClock(), gate = Promise.withResolvers<unknown>()
  const f = await commandOwnerFixture(t, `exports.default=async props=>{if(props.launchType!=='background'||api.environment.launchType!=='background')throw Error('A one-shot must run in the background');await api.updateCommandMetadata({subtitle:'One-Shot Admitted'});await api.getApplications()}`, 'no-view', {}, 'refresh-now-main-' + choice, { interval: '1m', clock })
  f.holdApplications(() => gate.promise)
  try {
    if (choice !== 'default') f.install.setNoViewRefresh('source', f.selected.digest, choice === 'on')
    f.restoreMenus()
    await f.refreshScheduler.refreshNow('legacy', f.install, 'source', f.selected.digest, () => f.windowVisible())
    const admitted = f.install.noViewRefresh('source', f.selected.digest).record!
    assert.equal(admitted.enabled, choice === 'on')
    assert.equal(admitted.defaultChoice, choice === 'default' ? true : undefined)
    assert.equal(admitted.lastRun, clock.now())
    await f.waitRuntime(message => message.subtitle === 'One-Shot Admitted')
    assert.equal(f.owner.liveCommandCount, 1, 'the request acknowledges admission while the scheduler retains the runtime')
    assert.equal(clock.timers.size, 1, 'the shared timer owns the one-shot deadline')
    assert.equal(f.windowVisible(), true); assert.deepEqual(f.messages, [])
    const pid = f.managers[0]!.childPid!
    f.loseWindow(); gate.resolve([])
    await untilUserRaycastRefresh(() => f.owner.liveCommandCount === 0 && clock.timers.size === (choice === 'on' ? 1 : 0), 'one-shot full retirement and schedule restoration')
    assert.throws(() => process.kill(-pid, 0), /ESRCH/)
    const finished = f.install.noViewRefresh('source', f.selected.digest).record!
    assert.equal(finished.enabled, choice === 'on'); assert.equal(finished.failures, 0)
    assert.equal(finished.defaultChoice, choice === 'default' ? true : undefined)
    const setting = f.install.noViewRefreshSettings(f.selected.digest).find(row => row.command === 'source')!
    assert.equal(setting.configured, choice !== 'default'); assert.equal(setting.lastRun, clock.now())
    const state = await f.selection.state()
    assert.equal(isUserRaycastStatus(state), true); assert.equal(JSON.stringify(state).includes('defaultChoice'), false)
    if (choice !== 'on') { await clock.advance(600_000); assert.equal(f.managers.length, 1) }
    assert.equal(f.nativeCalls(), 0)
  } finally { gate.resolve([]); await f.refreshScheduler.stop(); await f.owner.close() }
})

test('actual Main records one-shot failure and later success without metadata while staying at the default Off choice', { timeout: 20000 }, async t => {
  const clock = userRaycastRefreshClock(), f = await commandOwnerFixture(t, `exports.default=async()=>{const attempt=(await api.LocalStorage.getItem('attempt'))??0;await api.LocalStorage.setItem('attempt',attempt+1);if(attempt===0)throw Error('Private One-Shot Failure')}`, 'no-view', {}, 'refresh-now-main-outcomes', { interval: '1m', clock })
  try {
    await f.refreshScheduler.refreshNow('legacy', f.install, 'source', f.selected.digest, () => f.windowVisible())
    await untilUserRaycastRefresh(() => f.install.noViewRefresh('source', f.selected.digest).record?.failures === 1 && f.owner.liveCommandCount === 0 && clock.timers.size === 0, 'one-shot failure history')
    const failed = f.install.noViewRefresh('source', f.selected.digest).record!
    assert.equal(failed.lastError, 'The background refresh failed. Try again later.'); assert.equal(failed.defaultChoice, true); assert.equal(failed.enabled, false)
    await f.refreshScheduler.refreshNow('legacy', f.install, 'source', f.selected.digest, () => f.windowVisible())
    await untilUserRaycastRefresh(() => f.install.noViewRefresh('source', f.selected.digest).record?.failures === 0 && f.owner.liveCommandCount === 0 && clock.timers.size === 0, 'one-shot success history')
    const successful = f.install.noViewRefresh('source', f.selected.digest).record!
    assert.equal(successful.defaultChoice, true); assert.equal(successful.enabled, false); assert.equal(successful.lastError, undefined)
    assert.equal(f.runtimeMessages.some(message => message.type === 'metadata'), false)
    assert.deepEqual(f.messages, []); assert.equal(f.nativeCalls(), 0)
  } finally { await f.refreshScheduler.stop(); await f.owner.close() }
})
