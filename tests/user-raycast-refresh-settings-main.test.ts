import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import { userRaycastRefreshClock, untilUserRaycastRefresh } from './fixtures/user-raycast-refresh-clock.ts'

test('actual Main enables and disables an inert command refresh choice without importing it', { timeout: 20000 }, async t => {
  const clock = userRaycastRefreshClock(), f = await commandOwnerFixture(t, `throw Error('A settings choice must not import this command')`, 'no-view', {}, 'refresh-settings-main', { interval: '1m', clock })
  try {
    const enabled = await f.mutate('enable-background-refresh', 'source') as UserRaycastStatus
    await untilUserRaycastRefresh(() => clock.timers.size === 1, 'enabled refresh discovery')
    assert.equal(enabled.backgroundRefresh!.find(row => row.command === 'source')!.enabled, true)
    assert.equal(clock.timers.size, 1); assert.equal(f.managers.length, 0); assert.deepEqual(f.runtimeMessages, [])
    const disabled = await f.mutate('disable-background-refresh', 'source') as UserRaycastStatus
    assert.equal(disabled.backgroundRefresh!.find(row => row.command === 'source')!.enabled, false)
    assert.equal(clock.timers.size, 0); assert.equal(f.managers.length, 0); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
  } finally { await f.refreshScheduler.stop(); await f.owner.close() }
})

test('actual Main stops the scheduled child fully before publishing a per-command off choice', { timeout: 20000 }, async t => {
  const clock = userRaycastRefreshClock(), f = await commandOwnerFixture(t, `exports.default=async()=>{await api.updateCommandMetadata({subtitle:'Refresh Held'});await api.getApplications()}`, 'no-view', {}, 'refresh-settings-main-off', { interval: '1m', clock })
  const read = Promise.withResolvers<unknown>(), close = Promise.withResolvers<void>(), entered = Promise.withResolvers<void>()
  f.holdApplications(() => read.promise)
  try {
    await f.mutate('enable-background-refresh', 'source')
    await untilUserRaycastRefresh(() => clock.timers.size === 1, 'enabled refresh discovery before retirement')
    const due = Math.min(...[...clock.timers.values()].map(timer => timer.at))
    await clock.advance(due - clock.now())
    await f.waitRuntime(message => message.subtitle === 'Refresh Held')
    const running = f.install.noViewRefresh('source', f.selected.digest).record!, pid = f.managers[0]!.childPid!
    assert.equal(f.owner.liveCommandCount, 1)
    f.delayNextClose(() => { entered.resolve(); return close.promise })
    const pending = f.mutate('disable-background-refresh', 'source')
    void pending.catch(() => {})
    try {
      await Promise.race([entered.promise, pending.then(() => { throw Error('The choice did not wait for child retirement') })])
      assert.equal(clock.timers.size, 0); assert.equal(f.owner.liveCommandCount, 1); assert.doesNotThrow(() => process.kill(-pid, 0))
      assert.deepEqual(f.install.noViewRefresh('source', f.selected.digest).record, running)
      close.resolve()
      const state = await pending as UserRaycastStatus
      assert.equal(state.backgroundRefresh!.find(row => row.command === 'source')!.enabled, false)
      assert.equal(f.install.status().enabled, true, 'The installation itself stays enabled')
      assert.equal(f.owner.liveCommandCount, 0); assert.equal(clock.timers.size, 0); assert.throws(() => process.kill(-pid, 0), /ESRCH/)
      await clock.advance(600_000); assert.equal(f.managers.length, 1); assert.equal(f.nativeCalls(), 0)
      await untilUserRaycastRefresh(() => f.owner.liveCommandCount === 0, 'per-command off retirement')
    } finally { close.resolve(); await pending.catch(() => {}) }
  } finally { read.resolve([]); close.resolve(); await f.refreshScheduler.stop(); await f.owner.close() }
})

test('a disappearing Settings caller cannot change the choice or leave the headless scheduler stopped', { timeout: 20000 }, async t => {
  const clock = userRaycastRefreshClock(), f = await commandOwnerFixture(t, `exports.default=async()=>{await api.updateCommandMetadata({subtitle:'Held Before Owner Loss'});await api.getApplications()}`, 'no-view', {}, 'refresh-settings-owner-loss', { interval: '1m', clock })
  const read = Promise.withResolvers<unknown>(), close = Promise.withResolvers<void>(), entered = Promise.withResolvers<void>()
  f.holdApplications(() => read.promise)
  try {
    await f.mutate('enable-background-refresh', 'source')
    await untilUserRaycastRefresh(() => clock.timers.size === 1, 'enabled refresh discovery before owner loss')
    const due = Math.min(...[...clock.timers.values()].map(timer => timer.at))
    await clock.advance(due - clock.now())
    await f.waitRuntime(message => message.subtitle === 'Held Before Owner Loss')
    const running = f.install.noViewRefresh('source', f.selected.digest).record!
    f.delayNextClose(() => { entered.resolve(); return close.promise })
    const pending = f.mutate('disable-background-refresh', 'source'); void pending.catch(() => {})
    try {
      await Promise.race([entered.promise, pending.then(() => { throw Error('The choice did not wait for retirement') })])
      f.loseWindow(); close.resolve()
      await assert.rejects(pending, /current|owner|changed/i)
      assert.deepEqual(f.install.noViewRefresh('source', f.selected.digest).record, running)
      assert.equal(f.owner.liveCommandCount, 0)
      await untilUserRaycastRefresh(() => clock.timers.size === 1, 'restored choice after owner loss')
      assert.equal(clock.timers.size, 1, 'The unchanged saved refresh choice is restored without a Settings window')
    } finally { close.resolve(); await pending.catch(() => {}) }
  } finally { read.resolve([]); close.resolve(); await f.refreshScheduler.stop(); await f.owner.close() }
})

test('a post-retirement settings write failure preserves bad bytes and restores a healthy peer schedule', { timeout: 20000 }, async t => {
  const clock = userRaycastRefreshClock(), f = await commandOwnerFixture(t, `exports.default=async()=>{await api.updateCommandMetadata({subtitle:'Held Before Write'});await api.getApplications()}`, 'no-view', {}, 'refresh-settings-write-failure', { interval: '1m', clock })
  const read = Promise.withResolvers<unknown>(), close = Promise.withResolvers<void>(), entered = Promise.withResolvers<void>()
  f.holdApplications(() => read.promise)
  try {
    await f.mutate('enable-background-refresh', 'source')
    await untilUserRaycastRefresh(() => clock.timers.size === 1, 'enabled refresh discovery before write failure')
    const due = Math.min(...[...clock.timers.values()].map(timer => timer.at))
    await clock.advance(due - clock.now())
    await f.waitRuntime(message => message.subtitle === 'Held Before Write')
    const pid = f.managers[0]!.childPid!, catalog = new UserRaycastInstallCatalog({ root: join(f.root, 'catalog'), legacyRoot: join(f.root, 'installed') }), source = join(f.root, 'peer-source')
    mkdirSync(source)
    writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'refresh-settings-peer', title: 'Healthy Peer', commands: [{ name: 'peer', mode: 'no-view', interval: '1m' }] }))
    writeFileSync(join(source, 'peer.js'), 'throw Error("The peer stays inert during this settings check")')
    const candidate = await catalog.prepare(source, 'peer'), peer = await catalog.approve(candidate.digest)
    peer.install.enable(); const savedPeer = peer.install.setNoViewRefresh('peer', candidate.digest, true)
    await catalog.select('legacy', f.selected.digest); await f.restoreMenus()
    f.delayNextClose(() => { entered.resolve(); return close.promise })
    const pending = f.mutate('disable-background-refresh', 'source'); void pending.catch(() => {})
    try {
      await Promise.race([entered.promise, pending.then(() => { throw Error('The choice did not wait for retirement') })])
      const path = f.install.statePath(f.selected.extensionId) + '.command-refresh.v1.json', corrupt = '{preserve publication failure'
      writeFileSync(path, corrupt); close.resolve()
      await assert.rejects(pending, /refresh|state|updated|read/i)
      assert.equal(readFileSync(path, 'utf8'), corrupt); assert.deepEqual(peer.install.noViewRefresh('peer', candidate.digest).record, savedPeer)
      assert.equal(f.owner.liveCommandCount, 0); assert.throws(() => process.kill(-pid, 0), /ESRCH/)
      await untilUserRaycastRefresh(() => clock.timers.size === 1, 'healthy peer discovery after write failure')
      assert.equal(clock.timers.size, 1, 'Healthy saved work remains scheduled after the failed mutation')
      assert.equal(f.managers.length, 1); assert.equal(f.nativeCalls(), 0)
    } finally { close.resolve(); await pending.catch(() => {}) }
  } finally { read.resolve([]); close.resolve(); await f.refreshScheduler.stop(); await f.owner.close() }
})
