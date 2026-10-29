import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import { userRaycastRefreshClock, untilUserRaycastRefresh } from './fixtures/user-raycast-refresh-clock.ts'

const nextTimerAt = (clock: ReturnType<typeof userRaycastRefreshClock>): number => {
  const next = Math.min(...[...clock.timers.values()].map(timer => timer.at))
  assert.ok(Number.isFinite(next), 'The scheduler has an owned timer')
  return next
}
const advanceToNextTimer = async (clock: ReturnType<typeof userRaycastRefreshClock>): Promise<number> => {
  const at = nextTimerAt(clock)
  await clock.advance(at - clock.now())
  return at
}

test('an explicit off choice remains off after a manual no-view run and leaves no scheduled timer', { timeout: 20000 }, async t => {
  const clock = userRaycastRefreshClock(), f = await commandOwnerFixture(t,
    `exports.default=async()=>{await api.updateCommandMetadata({subtitle:'Manual Finished'})}`,
    'no-view', {}, 'no-view-off-main', { interval: '1m', clock })
  const off = f.install.setNoViewRefresh('source', f.selected.digest, false)
  try {
    assert.equal(clock.timers.size, 0)
    await f.open()
    await untilUserRaycastRefresh(() => f.owner.liveCommandCount === 0, 'manual no-view completion')
    const stored = f.install.noViewRefresh('source', f.selected.digest).record
    assert.ok(stored)
    assert.equal(stored.enabled, false)
    assert.deepEqual(stored.launch, { launchType: 'userInitiated', arguments: {} })
    assert.notEqual(stored.revision, off.revision, 'Manual history receives its own revision without re-enabling')
    assert.equal(clock.timers.size, 0)
    assert.equal(f.install.launchInfo()!.subtitle, 'Manual Finished')
    assert.equal(f.nativeCalls(), 0)
    assert.deepEqual(f.errors, [])
  } finally { await f.refreshScheduler.stop(); await f.owner.close() }
})

test('restoring a saved no-view opt-in does not execute it before its scheduled due time', { timeout: 20000 }, async t => {
  const clock = userRaycastRefreshClock(), f = await commandOwnerFixture(t,
    `exports.default=async props=>{await api.updateCommandMetadata({subtitle:'Executed '+props.launchType})}`,
    'no-view', {}, 'no-view-cold-restore', { interval: '1m', clock })
  try {
    const saved = f.install.setNoViewRefresh('source', f.selected.digest, true)
    await f.restoreMenus()
    assert.deepEqual(f.install.noViewRefreshRecords(), [{ record: saved, interval: 60_000 }])
    assert.equal(clock.timers.size, 1)
    assert.equal(f.managers.length, 0, 'Restoration only schedules work')
    assert.deepEqual(f.runtimeMessages, [])
    await clock.advance(55_000)
    assert.equal(f.managers.length, 0, 'The command remains inert before its due time')
    assert.deepEqual(f.runtimeMessages, [])

    await advanceToNextTimer(clock)
    const metadata = await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Executed background')
    assert.equal(metadata.subtitle, 'Executed background')
    await untilUserRaycastRefresh(() => f.owner.liveCommandCount === 0 && clock.timers.size === 1, 'restored scheduled completion')
    assert.equal(f.managers.length, 1)
    assert.deepEqual(f.messages, [], 'The scheduled command creates no command window')
    assert.equal(f.nativeCalls(), 0)
    assert.deepEqual(f.errors, [])
  } finally { await f.refreshScheduler.stop(); await f.owner.close() }
})

test('a failed scheduled default keeps its saved input and backs off before retry', { timeout: 20000 }, async t => {
  const clock = userRaycastRefreshClock(), f = await commandOwnerFixture(t,
    `exports.default=async props=>{if(props.launchType==='background')throw Error('Controlled No-View Failure');await api.updateCommandMetadata({subtitle:'Manual Finished'})}`,
    'no-view', {}, 'no-view-failure-backoff', { interval: '1m', clock })
  const saved = f.install.setNoViewRefresh('source', f.selected.digest, true, { fallbackText: 'Private Fallback 文', launchContext: { source: 'Saved', value: 17 } })
  try {
    await f.restoreMenus()
    await advanceToNextTimer(clock)
    await f.waitRuntime(message => message.type === 'outcome' && message.succeeded === false)
    await untilUserRaycastRefresh(() => f.owner.liveCommandCount === 0 && clock.timers.size === 1, 'failed default cleanup and retry scheduling')
    const failed = f.install.noViewRefresh('source', f.selected.digest).record!
    assert.equal(failed.enabled, true)
    assert.equal(failed.failures, 1)
    assert.equal(failed.lastError, 'The background refresh failed. Try again later.')
    assert.deepEqual(failed.launch, saved.launch)
    const retryAt = nextTimerAt(clock)
    assert.ok(retryAt - clock.now() > 60_000, 'Failure backoff exceeds the ordinary one-minute interval')
    await clock.advance(retryAt - clock.now() - 1)
    assert.equal(f.managers.length, 1, 'No immediate retry is admitted before backoff expires')
    assert.equal(f.install.noViewRefresh('source', f.selected.digest).record!.failures, 1)
    assert.equal(f.nativeCalls(), 0)
  } finally { await f.refreshScheduler.stop(); await f.owner.close() }
})

test('disabling a running scheduled default waits for its child group before changing installation state', { timeout: 20000 }, async t => {
  const clock = userRaycastRefreshClock(), f = await commandOwnerFixture(t,
    `exports.default=async()=>{await api.updateCommandMetadata({subtitle:'Held Scheduled Run'});await api.getApplications()}`,
    'no-view', {}, 'no-view-disable-running', { interval: '1m', clock })
  const saved = f.install.setNoViewRefresh('source', f.selected.digest, true), readGate = Promise.withResolvers<unknown>()
  f.holdApplications(() => readGate.promise)
  try {
    await f.restoreMenus()
    await advanceToNextTimer(clock)
    await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Held Scheduled Run')
    const pid = f.managers[0]!.childPid!
    assert.equal(f.owner.liveCommandCount, 1)
    assert.equal(f.install.noViewRefresh('source', f.selected.digest).record!.enabled, true)
    const closeGate = Promise.withResolvers<void>(), closeStarted = Promise.withResolvers<void>()
    f.delayNextClose(() => { closeStarted.resolve(); return closeGate.promise })
    const disabling = f.mutate('disable')
    void disabling.catch(() => {})
    try {
      await closeStarted.promise
      assert.equal(f.install.status().enabled, true, 'Disablement waits for full command retirement')
      assert.equal(f.owner.liveCommandCount, 1)
      assert.doesNotThrow(() => process.kill(-pid, 0), 'The owned group remains alive until the held close completes')
      closeGate.resolve()
      await disabling
      assert.equal(f.install.status().enabled, false)
      assert.equal(f.owner.liveCommandCount, 0)
      assert.equal(clock.timers.size, 0)
      assert.throws(() => process.kill(-pid, 0), /ESRCH/)
      assert.notEqual(f.install.noViewRefresh('source', f.selected.digest).record!.revision, saved.revision, 'The started run has its own recorded run revision')
      await clock.advance(600_000)
      assert.equal(f.managers.length, 1, 'A disabled installation does not run again')
      assert.equal(f.nativeCalls(), 0)
    } finally { closeGate.resolve(); await disabling.catch(() => {}) }
  } finally { readGate.resolve([]); await f.refreshScheduler.stop(); await f.owner.close() }
})

test('an unreadable peer refresh sidecar does not stop a healthy no-view installation from scheduling', { timeout: 20000 }, async t => {
  const clock = userRaycastRefreshClock(), f = await commandOwnerFixture(t,
    `exports.default=async props=>{await api.updateCommandMetadata({subtitle:'Healthy '+props.launchType})}`,
    'no-view', {}, 'healthy-no-view-peer', { interval: '1m', clock })
  f.install.setNoViewRefresh('source', f.selected.digest, true)
  const catalog = new UserRaycastInstallCatalog({ root: join(f.root, 'catalog'), legacyRoot: join(f.root, 'installed') }), peerSource = join(f.root, 'unreadable-peer-source')
  mkdirSync(peerSource)
  writeFileSync(join(peerSource, 'package.json'), JSON.stringify({ name: 'unreadable-no-view-peer', title: 'Unreadable Peer', commands: [{ name: 'source', mode: 'no-view', interval: '1m' }] }))
  writeFileSync(join(peerSource, 'source.js'), 'throw new Error("Unreadable peer must never execute")')
  try {
    const candidate = await catalog.prepare(peerSource, 'source')
    await catalog.approve(candidate.digest)
    const peer = catalog.selected().install
    peer.enable()
    peer.setNoViewRefresh('source', candidate.digest, true)
    const statePath = peer.statePath(candidate.extensionId) + '.command-refresh.v1.json'
    writeFileSync(statePath, '{corrupt peer state')
    await f.restoreMenus()
    assert.ok(f.errors.length > 0, 'The invalid peer is reported without blocking healthy entries')
    assert.equal(clock.timers.size, 1)
    assert.equal(readFileSync(statePath, 'utf8'), '{corrupt peer state')

    await advanceToNextTimer(clock)
    await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Healthy background')
    await untilUserRaycastRefresh(() => f.owner.liveCommandCount === 0 && clock.timers.size === 1, 'healthy peer-isolated completion')
    assert.equal(f.managers.length, 1, 'Only the healthy installation started')
    assert.deepEqual(f.messages, [], 'The healthy job remains headless')
    assert.equal(f.nativeCalls(), 0)
  } finally { await f.refreshScheduler.stop(); await f.owner.close() }
})

test('a timed-out scheduled default records failure only after its child group stops and never overlaps a retry', { timeout: 20000 }, async t => {
  const clock = userRaycastRefreshClock(), f = await commandOwnerFixture(t,
    `exports.default=async()=>{await api.updateCommandMetadata({subtitle:'Hung Scheduled Run'});await api.getApplications()}`,
    'no-view', {}, 'no-view-timeout', { interval: '1m', clock })
  const saved = f.install.setNoViewRefresh('source', f.selected.digest, true), readGate = Promise.withResolvers<unknown>(), closeGate = Promise.withResolvers<void>()
  f.holdApplications(() => readGate.promise)
  try {
    await f.restoreMenus()
    await advanceToNextTimer(clock)
    await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Hung Scheduled Run')
    const pid = f.managers[0]!.childPid!
    assert.equal(f.owner.liveCommandCount, 1)
    f.delayNextClose(() => closeGate.promise)
    await clock.advance(55_000)
    assert.equal(f.owner.liveCommandCount, 1, 'The timed-out flight retains cleanup custody while close is held')
    assert.doesNotThrow(() => process.kill(-pid, 0))
    const timedOut = f.install.noViewRefresh('source', f.selected.digest).record!
    assert.equal(timedOut.failures, 0, 'Failure history waits for full retirement')
    assert.equal(timedOut.lastError, undefined)
    assert.equal(f.managers.length, 1, 'No overlap or catch-up run starts during held retirement')
    closeGate.resolve()
    await untilUserRaycastRefresh(() => f.owner.liveCommandCount === 0 && clock.timers.size === 1, 'timed-out group retirement')
    assert.throws(() => process.kill(-pid, 0), /ESRCH/)
    const failed = f.install.noViewRefresh('source', f.selected.digest).record!
    assert.equal(failed.enabled, true)
    assert.equal(failed.failures, 1)
    assert.equal(failed.lastError, 'The background refresh failed. Try again later.')
    assert.deepEqual(failed.launch, saved.launch)
    assert.equal(f.managers.length, 1)
    assert.equal(f.nativeCalls(), 0)
  } finally { readGate.resolve([]); closeGate.resolve(); await f.refreshScheduler.stop(); await f.owner.close() }
})
