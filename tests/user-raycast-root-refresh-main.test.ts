import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import type { LauncherInternalResultItem } from '../src/launcher-actions.ts'
import { test } from 'node:test'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { createUserRaycastLauncherSearch } from '../src/user-raycast-launcher-search.ts'
import { join } from 'node:path'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import { untilUserRaycastRefresh, userRaycastRefreshClock } from './fixtures/user-raycast-refresh-clock.ts'

for (const mode of ['scheduled', 'manual'] as const) test(`actual Main republishes ${mode} failure and later success even without command metadata`, { timeout: 20000 }, async t => {
  const clock = userRaycastRefreshClock(), snapshots: (readonly LauncherInternalResultItem[])[] = []
  let readStatus = async () => {}
  const f = await commandOwnerFixture(t, `exports.default=async()=>{const count=(await api.LocalStorage.getItem('attempt'))??0;await api.LocalStorage.setItem('attempt',count+1);if(count===0)throw Error('Private Default Failure /never/for/rows')}`, 'no-view', {}, 'root-refresh-' + mode, { interval: '1m', clock, rescan: () => readStatus() })
  const catalog = new UserRaycastInstallCatalog({ root: join(f.root, 'catalog'), legacyRoot: join(f.root, 'installed') }), search = createUserRaycastLauncherSearch(() => catalog)
  readStatus = async () => { snapshots.push(await search.loadIndexedItems()) }
  try {
    if (mode === 'scheduled') {
      f.install.setNoViewRefresh('source', f.selected.digest, true); await f.restoreMenus()
      const due = Math.min(...[...clock.timers.values()].map(timer => timer.at)); await clock.advance(due - clock.now())
    } else await f.open()
    await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run' && message.succeeded === false)
    await untilUserRaycastRefresh(() => snapshots.some(rows => rows.some(row => row.backgroundRefresh?.error === 'The background refresh failed. Try again later.')), 'failure status publication without metadata')
    assert.equal(f.runtimeMessages.some(message => message.type === 'metadata'), false)
    assert.equal(f.install.noViewRefresh('source', f.selected.digest).record!.failures, 1)
    await untilUserRaycastRefresh(() => f.owner.liveCommandCount === 0 && (mode !== 'scheduled' || clock.timers.size === 1), 'first failed child retirement and refresh discovery')
    const beforeSuccess = snapshots.length
    if (mode === 'scheduled') {
      const due = Math.min(...[...clock.timers.values()].map(timer => timer.at)); await clock.advance(due - clock.now())
    } else await f.open()
    await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run' && message.succeeded === true)
    await untilUserRaycastRefresh(() => snapshots.slice(beforeSuccess).some(rows => rows.some(row => row.backgroundRefresh?.state === 'on' && row.backgroundRefresh.error === undefined)), 'successful status publication without metadata')
    assert.equal(f.install.noViewRefresh('source', f.selected.digest).record!.failures, 0)
    assert.equal(f.nativeCalls(), 0)
    assert.equal(JSON.stringify(snapshots).includes(f.root), false)
    assert.equal(JSON.stringify(snapshots).includes('Private Default Failure'), false)
  } finally { await f.refreshScheduler.stop(); await f.owner.close() }
})

test('actual Main publishes unavailable refresh state after a failed history write without replacing its bytes', { timeout: 20000 }, async t => {
  const clock = userRaycastRefreshClock(), entered = Promise.withResolvers<void>(), response = Promise.withResolvers<unknown>(), snapshots: (readonly LauncherInternalResultItem[])[] = []
  let readStatus = async () => {}
  const f = await commandOwnerFixture(t, `exports.default=async()=>{await api.getApplications()}`, 'no-view', {}, 'root-refresh-history-failure', { interval: '1m', clock, rescan: () => readStatus() })
  const catalog = new UserRaycastInstallCatalog({ root: join(f.root, 'catalog'), legacyRoot: join(f.root, 'installed') }), search = createUserRaycastLauncherSearch(() => catalog)
  readStatus = async () => { snapshots.push(await search.loadIndexedItems()) }
  f.holdApplications(() => { entered.resolve(); return response.promise })
  try {
    f.install.setNoViewRefresh('source', f.selected.digest, true); await f.restoreMenus()
    const due = Math.min(...[...clock.timers.values()].map(timer => timer.at)); await clock.advance(due - clock.now()); await entered.promise
    const path = f.install.statePath(f.selected.extensionId) + '.command-refresh.v1.json', corrupt = '{preserve invalid optional history'
    writeFileSync(path, corrupt); response.resolve([])
    await untilUserRaycastRefresh(() => snapshots.some(rows => rows.some(row => row.backgroundRefresh?.state === 'unavailable')), 'unavailable status after history write failure')
    assert.equal(readFileSync(path, 'utf8'), corrupt); assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.nativeCalls(), 0)
  } finally { response.resolve([]); await f.refreshScheduler.stop(); await f.owner.close() }
})
