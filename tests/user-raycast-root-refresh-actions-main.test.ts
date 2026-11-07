import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
// @ts-expect-error First-party production binding extractor.
import { rootSearchMainBindings } from '../scripts/user-raycast-root-search-proof.mjs'
import { LauncherActionStore, launcherActionCompletion, normalizeLauncherActionResult } from '../src/launcher-actions.ts'
import { createUserRaycastLauncherSearch, USER_RAYCAST_SEARCH_HANDLER, USER_RAYCAST_FALLBACK_HANDLER } from '../src/user-raycast-launcher-search.ts'
import { USER_RAYCAST_SHORTCUT_HANDLER } from '../src/launcher-command-shortcut-intents.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import { userRaycastRefreshClock, untilUserRaycastRefresh } from './fixtures/user-raycast-refresh-clock.ts'

const owner = { role: 'launcher' as const, webContentsId: 61 }
function mainActions(f: Awaited<ReturnType<typeof commandOwnerFixture>>) {
  const catalog = new UserRaycastInstallCatalog({ root: join(f.root, 'catalog'), legacyRoot: join(f.root, 'installed') })
  const provider = createUserRaycastLauncherSearch(() => catalog)
  let live = true, rescans = 0, store!: LauncherActionStore
  const selection = {
    get busy() { return f.selection.busy },
    // The isolated binding VM has a different Object prototype; Main and its Host
    // selection normally share a realm. Transfer this data-only target back here.
    setCommandBackgroundRefresh: (value: { id: string; digest: string }, command: string, enabled: boolean, current: () => boolean) =>
      f.selection.setCommandBackgroundRefresh({ id: value.id, digest: value.digest }, command, enabled, current),
  }
  const context = { LauncherActionStore, launcherActionCompletion, normalizeLauncherActionResult, USER_RAYCAST_SEARCH_HANDLER, USER_RAYCAST_FALLBACK_HANDLER, USER_RAYCAST_SHORTCUT_HANDLER,
    userRaycastSearch: provider, userRaycastSelection: selection, userRaycast: f.owner, userRaycastSourceBusy: false, quitting: false, launcherOwnerGeneration: 0,
    launcherWorkflowFixtureActionTtlMs: undefined, workflow: { cancelAction: async () => false }, coreSearch: { recordUsage: async () => {}, executeAction: async () => { throw Error('Refresh setting was not routed by Main') } },
    trustedRaycastCommands: [], trustedRaycastFirstUse: undefined, TRUSTED_RAYCAST_TRUST_HANDLER: 'trust',
    BrowserWindow: { getAllWindows: () => live ? [{ isDestroyed: () => false, webContents: { id: 61, isDestroyed: () => false } }] : [] },
    restoreUserRaycastMenus: () => f.restoreMenus(), assertDesktopPresentationAllowed() {},
    rescan: async () => { rescans++; store.publish({ items: await provider.loadIndexedItems(), owner }) },
  }
  store = runInNewContext(ts.transpileModule(`(${rootSearchMainBindings('actions')})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, context)
  const publish = async () => store.publish({ items: await provider.loadIndexedItems(), owner })
  const choose = async (description: string) => {
    const result = await publish(), row = result.items.find(item => item.id === 'user-raycast:legacy:source')!
    const action = row.additionalActions?.find(action => action.description === description)
    assert.ok(action, description + ' is offered by the current command result')
    return store.invoke({ actionId: action.actionId, owner })
  }
  return { catalog, provider, publish, choose, rescans: () => rescans,
    loseOwner: () => { live = false; context.launcherOwnerGeneration++; store.clearOwner(owner); f.loseWindow() },
  }
}

test('actual Main applies result refresh choices to an unselected command and republishes without running it', { timeout: 20000 }, async t => {
  const clock = userRaycastRefreshClock(), f = await commandOwnerFixture(t, `throw Error('A refresh choice must stay inert')`, 'no-view', {}, 'root-refresh-actions-main', { interval: '1m', clock })
  const main = mainActions(f), source = join(f.root, 'peer-source'); mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'other-root-refresh', title: 'Other Selection', commands: [{ name: 'primary', mode: 'view' }] }))
  writeFileSync(join(source, 'primary.js'), 'throw Error("Selection must stay inert")')
  const candidate = await main.catalog.prepare(source, 'primary'), peer = await main.catalog.approve(candidate.digest)
  peer.install.enable(); await main.catalog.select(peer.id, candidate.digest)
  try {
    await main.choose('Enable Background Refresh')
    await untilUserRaycastRefresh(() => clock.timers.size === 1, 'result refresh discovery')
    assert.equal(f.install.noViewRefresh('source', f.selected.digest).record!.enabled, true)
    assert.equal(main.catalog.selected().id, peer.id); assert.equal(clock.timers.size, 1)
    await main.choose('Disable Background Refresh')
    assert.equal(f.install.noViewRefresh('source', f.selected.digest).record!.enabled, false)
    assert.equal(main.catalog.selected().id, peer.id); assert.equal(main.catalog.selected().install.launchInfo()!.command, 'primary')
    assert.equal(clock.timers.size, 0); assert.equal(main.rescans(), 2)
    assert.deepEqual(f.runtimeMessages, []); assert.equal(f.managers.length, 0); assert.equal(f.nativeCalls(), 0)
    assert.equal((await main.publish()).items.find(row => row.id === 'user-raycast:legacy:source')!.backgroundRefresh!.state, 'off')
  } finally { await f.refreshScheduler.stop(); await f.owner.close() }
})

for (const loseOwner of [false, true]) test(`actual Main result Disable waits for full child retirement${loseOwner ? ' and refuses after owner loss' : ''}`, { timeout: 20000 }, async t => {
  const clock = userRaycastRefreshClock(), f = await commandOwnerFixture(t, `exports.default=async()=>{await api.updateCommandMetadata({subtitle:'Held Root Refresh'});await api.getApplications()}`, 'no-view', {}, 'root-refresh-action-retire-' + loseOwner, { interval: '1m', clock })
  const main = mainActions(f), read = Promise.withResolvers<unknown>(), close = Promise.withResolvers<void>(), entered = Promise.withResolvers<void>()
  f.holdApplications(() => read.promise)
  try {
    f.install.setNoViewRefresh('source', f.selected.digest, true); await f.restoreMenus()
    const due = Math.min(...[...clock.timers.values()].map(timer => timer.at)); await clock.advance(due - clock.now())
    await f.waitRuntime(message => message.subtitle === 'Held Root Refresh')
    const before = f.install.noViewRefresh('source', f.selected.digest).record!, pid = f.managers[0]!.childPid!
    f.delayNextClose(() => { entered.resolve(); return close.promise })
    const pending = main.choose('Disable Background Refresh'); void pending.catch(() => {})
    try {
      await Promise.race([entered.promise, pending.then(() => { throw Error('Disable did not wait for the child') })])
      assert.equal(f.owner.liveCommandCount, 1); assert.doesNotThrow(() => process.kill(-pid, 0))
      assert.deepEqual(f.install.noViewRefresh('source', f.selected.digest).record, before)
      if (loseOwner) main.loseOwner()
      close.resolve()
      if (loseOwner) {
        await assert.rejects(pending, /current|owner|changed/i)
        assert.deepEqual(f.install.noViewRefresh('source', f.selected.digest).record, before)
        await untilUserRaycastRefresh(() => clock.timers.size === 1, 'restored result choice after owner loss')
        assert.equal(clock.timers.size, 1, 'an unchanged choice is restored after failed caller admission')
        assert.equal(main.rescans(), 0)
      } else {
        await pending
        assert.equal(f.install.noViewRefresh('source', f.selected.digest).record!.enabled, false)
        assert.equal(clock.timers.size, 0); assert.equal(main.rescans(), 1)
      }
      assert.equal(f.owner.liveCommandCount, 0); assert.throws(() => process.kill(-pid, 0), /ESRCH/)
      assert.equal(f.nativeCalls(), 0)
    } finally { close.resolve(); await pending.catch(() => {}) }
  } finally { read.resolve([]); close.resolve(); await f.refreshScheduler.stop(); await f.owner.close() }
})
