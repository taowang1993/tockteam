import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import { userRaycastRefreshClock, untilUserRaycastRefresh } from './fixtures/user-raycast-refresh-clock.ts'

test('actual Main records the first manual no-view run and refreshes headlessly through its only scheduler', { timeout: 20000 }, async t => {
  const time = userRaycastRefreshClock(), f = await commandOwnerFixture(t, `exports.default=async props=>{await api.updateCommandMetadata({subtitle:props.launchType+':'+api.environment.launchType});await api.getApplications()}`, 'no-view', {}, 'no-view-refresh-main', { interval: '1m', clock: time })
  const readGate = Promise.withResolvers<unknown>()
  try {
    assert.equal(time.timers.size, 0); assert.equal(f.managers.length, 0)
    assert.equal(f.install.noViewRefresh('source', f.selected.digest).record, undefined)
    await f.open(); await untilUserRaycastRefresh(() => f.owner.liveCommandCount === 0 && time.timers.size === 1, 'manual completion and refresh publication')
    const manual = f.install.noViewRefresh('source', f.selected.digest).record
    assert.ok(manual, 'Actual manual admission records the refresh opt-in')
    assert.equal(manual.enabled, true); assert.equal(manual.lastRun, 100_000); assert.equal(manual.failures, 0)
    assert.equal(time.timers.size, 1); assert.equal(f.install.launchInfo()!.subtitle, 'userInitiated:userInitiated')
    f.holdApplications(() => readGate.promise); f.loseWindow()
    const windowFrames = f.messages.length
    await time.advance(61_000)
    await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'background:background')
    const pid = f.managers[1]!.childPid!
    assert.equal(f.managers.length, 2); assert.equal(f.owner.liveCommandCount, 1)
    assert.equal(f.install.noViewRefresh('source', f.selected.digest).record!.lastRun, 161_000)
    assert.equal(f.install.noViewRefresh('source', f.selected.digest).record!.launch!.launchType, 'userInitiated')
    await time.advance(50_000); assert.equal(f.managers.length, 2); assert.equal(time.timers.size, 1)
    readGate.resolve([])
    await untilUserRaycastRefresh(() => f.owner.liveCommandCount === 0 && time.timers.size === 1, 'scheduled retirement')
    assert.throws(() => process.kill(-pid, 0), /ESRCH/)
    assert.equal(f.messages.length, windowFrames); assert.equal(time.peak(), 1)
    assert.equal(f.install.noViewRefresh('source', f.selected.digest).record!.failures, 0)
    assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
  } finally { readGate.resolve([]); await f.refreshScheduler.stop(); await f.owner.close() }
})

test('canceling an unfinished manual interval command cannot clear a prior refresh error', { timeout: 20000 }, async t => {
  const time = userRaycastRefreshClock(), f = await commandOwnerFixture(t, `exports.default=async()=>{await api.updateCommandMetadata({subtitle:'Manual Held'});await api.getApplications()}`, 'no-view', {}, 'manual-refresh-cancel', { interval: '1m', clock: time })
  const failed = f.install.recordNoViewManualRun('source', f.selected.digest, {}, 90_000)
  f.install.finishNoViewRefresh('source', f.selected.digest, failed.revision, true)
  const gate = Promise.withResolvers<unknown>(); f.holdApplications(() => gate.promise)
  let foreground: Promise<void> | undefined
  try {
    await f.open(); await f.waitRuntime(message => message.subtitle === 'Manual Held')
    const held = f.install.noViewRefresh('source', f.selected.digest).record!, pid = f.managers[0]!.childPid!
    assert.equal(held.failures, 1); assert.ok(held.lastError)
    foreground = f.owner.startInstalledCommand({ webContentsId: 61 }, f.install, 'view', {
      arguments: { query: '  Target 李  ' }, launchContext: { source: 'Owned', nested: [false, 0, null] }, fallbackText: 'Fallback 文',
    }, f.selected.digest)
    await foreground
    assert.throws(() => process.kill(-pid, 0), /ESRCH/)
    assert.deepEqual(f.install.noViewRefresh('source', f.selected.digest).record, held, 'Canceled manual work has no successful outcome to publish')
    assert.equal(f.managers.length, 2); assert.equal(f.owner.liveCommandCount, 1)
  } finally { gate.resolve([]); await f.refreshScheduler.stop(); await f.owner.close(); await foreground?.catch(() => {}) }
})

for (const method of ['closeOwner', 'close'] as const) test(`unfinished manual refresh history survives ${method}`, { timeout: 20000 }, async t => {
  const time = userRaycastRefreshClock(), f = await commandOwnerFixture(t, `exports.default=async()=>{await api.updateCommandMetadata({subtitle:'Held Before Close'});await api.getApplications()}`, 'no-view', {}, 'manual-refresh-' + method.toLowerCase(), { interval: '1m', clock: time })
  const prior = f.install.recordNoViewManualRun('source', f.selected.digest, {}, 90_000)
  f.install.finishNoViewRefresh('source', f.selected.digest, prior.revision, true)
  const gate = Promise.withResolvers<unknown>(); f.holdApplications(() => gate.promise)
  try {
    await f.open(); await f.waitRuntime(message => message.subtitle === 'Held Before Close')
    const held = f.install.noViewRefresh('source', f.selected.digest).record!, pid = f.managers[0]!.childPid!
    await (method === 'closeOwner' ? f.owner.closeOwner({ webContentsId: 61 }) : f.owner.close())
    assert.equal(f.owner.liveCommandCount, 0); assert.throws(() => process.kill(-pid, 0), /ESRCH/)
    assert.deepEqual(f.install.noViewRefresh('source', f.selected.digest).record, held)
    assert.equal(held.failures, 1); assert.ok(held.lastError)
  } finally { gate.resolve([]); await f.refreshScheduler.stop(); await f.owner.close() }
})

test('a successful manual default retains its success when later closing its pending Toast', { timeout: 20000 }, async t => {
  const time = userRaycastRefreshClock(), f = await commandOwnerFixture(t, `exports.default=async()=>{await api.showToast({title:'Finished'})}`, 'no-view', {}, 'manual-refresh-success-toast', { interval: '1m', clock: time })
  const prior = f.install.recordNoViewManualRun('source', f.selected.digest, {}, 90_000)
  f.install.finishNoViewRefresh('source', f.selected.digest, prior.revision, true)
  try {
    await f.open()
    const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
    assert.equal(outcome.succeeded, true); assert.equal(outcome.feedbackPending, true)
    assert.equal(f.owner.liveCommandCount, 1, 'Feedback remains owned after the actual run succeeds')
    assert.equal(f.install.noViewRefresh('source', f.selected.digest).record!.failures, 1, 'History waits for full retirement')
    await f.owner.close()
    const finished = f.install.noViewRefresh('source', f.selected.digest).record!
    assert.equal(finished.failures, 0); assert.equal(finished.lastError, undefined); assert.equal(finished.lastRun, time.now())
    assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.nativeCalls(), 0)
  } finally { await f.refreshScheduler.stop(); await f.owner.close() }
})

test('corrupt optional refresh history cannot veto an approved explicit command or schedule it', { timeout: 20000 }, async t => {
  const time = userRaycastRefreshClock(), f = await commandOwnerFixture(t, `exports.default=async()=>{await api.updateCommandMetadata({subtitle:'Manual Still Works'})}`, 'no-view', {}, 'manual-refresh-corrupt-history', { interval: '1m', clock: time })
  f.install.setNoViewRefresh('source', f.selected.digest, false)
  const path = f.install.statePath(f.selected.extensionId) + '.command-refresh.v1.json', corrupt = '{preserve corrupt history'
  writeFileSync(path, corrupt)
  try {
    await f.restoreMenus()
    await f.open()
    await f.waitRuntime(message => message.subtitle === 'Manual Still Works')
    await untilUserRaycastRefresh(() => f.owner.liveCommandCount === 0, 'manual run with corrupt optional history')
    assert.equal(f.install.launchInfo()!.subtitle, 'Manual Still Works')
    assert.equal(f.managers.length, 1); assert.equal(time.timers.size, 0); assert.equal(f.nativeCalls(), 0)
    assert.equal(readFileSync(path, 'utf8'), corrupt, 'Invalid records remain available for recovery')
    assert.ok(f.errors.some(error => /refresh history could not be saved/i.test(error)))
  } finally { await f.refreshScheduler.stop(); await f.owner.close() }
})

test('a due no-view tick leaves an already open foreground command alone until the next interval', { timeout: 20000 }, async t => {
  const time = userRaycastRefreshClock(), f = await commandOwnerFixture(t, `exports.default=async()=>{await api.updateCommandMetadata({subtitle:'Next Due Ran'})}`, 'no-view', {}, 'refresh-foreground-first', { interval: '1m', clock: time })
  const saved = f.install.setNoViewRefresh('source', f.selected.digest, true)
  try {
    await f.owner.startInstalledCommand({ webContentsId: 61 }, f.install, 'view', {
      arguments: { query: '  Target 李  ' }, launchContext: { source: 'Owned', nested: [false, 0, null] }, fallbackText: 'Fallback 文',
    }, f.selected.digest)
    await f.ready(); await f.restoreMenus()
    const pid = f.managers[0]!.childPid!
    await time.advance(61_000)
    assert.equal(f.managers.length, 1); assert.equal(f.owner.liveCommandCount, 1); assert.doesNotThrow(() => process.kill(-pid, 0))
    assert.deepEqual(f.install.noViewRefresh('source', f.selected.digest).record, saved, 'A skipped tick is not a run')
    await f.owner.closeOwner({ webContentsId: 61 })
    await time.advance(60_000)
    assert.equal(f.managers.length, 1, 'Busy work waits for the next phased due time')
    await time.advance(1000)
    await f.waitRuntime(message => message.subtitle === 'Next Due Ran')
    await untilUserRaycastRefresh(() => f.owner.liveCommandCount === 0, 'next-due no-view completion')
    assert.equal(f.managers.length, 2); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
  } finally { await f.refreshScheduler.stop(); await f.owner.close() }
})
