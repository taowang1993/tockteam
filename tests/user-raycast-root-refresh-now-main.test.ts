import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import { LauncherActionStore, launcherActionCompletion, normalizeLauncherActionResult } from '../src/launcher-actions.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { createUserRaycastLauncherSearch, USER_RAYCAST_SEARCH_HANDLER, USER_RAYCAST_FALLBACK_HANDLER } from '../src/user-raycast-launcher-search.ts'
import { USER_RAYCAST_SHORTCUT_HANDLER } from '../src/launcher-command-shortcut-intents.ts'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import { untilUserRaycastRefresh, userRaycastRefreshClock } from './fixtures/user-raycast-refresh-clock.ts'
// @ts-expect-error First-party production binding extractor.
import { rootSearchMainBindings } from '../scripts/user-raycast-root-search-proof.mjs'

const owner = { role: 'launcher' as const, webContentsId: 61 }

test('only the current Launcher receives the completed refresh after the latest index is published', async () => {
  const messages: Array<{ id: number; args: unknown[] }> = []
  const partition = {}, entry = 'file:///private/launcher.html'
  const channel = 'launcher-window:refresh-search'
  const window = (id: number, session = partition, frameUrl = entry) => ({ isDestroyed: () => false, isVisible: () => id !== 5,
    webContents: { isDestroyed: () => false, session, getURL: () => entry, mainFrame: { url: frameUrl,
      send: (...args: unknown[]) => { messages.push({ id, args }) } } } })
  const windows = [window(1), window(2, {}), window(3, partition, 'file:///other.html'), window(4), window(5)]
  const scans: Array<ReturnType<typeof Promise.withResolvers<{ rescanStatus: 'idle' }>>> = []
  let invalidation = new AbortController()
  const context = {
    launcherOwnerGeneration: 0, pendingRefreshSearchGeneration: undefined as number | undefined, quitting: false,
    launcherSession: partition, LAUNCHER_WINDOW_IPC_CHANNELS: { refreshSearch: channel },
    BrowserWindow: { getAllWindows: () => windows },
    launcherWindowRegistry: { roleOf: (candidate: unknown) => candidate === windows[3] ? 'workbench' : 'launcher' },
    urlPolicy: { isAllowed: (role: string, url: string) => role === 'launcher' && url === entry },
    invalidateAllLauncherProviders: () => { invalidation.abort(); invalidation = new AbortController(); return invalidation.signal },
    coreSearch: { rescan: () => { const scan = Promise.withResolvers<{ rescanStatus: 'idle' }>(); scans.push(scan); return scan.promise } },
  }
  const rescan: (owner?: unknown, signal?: AbortSignal, reason?: string) => Promise<unknown> = runInNewContext(
    ts.transpileModule(`(${rootSearchMainBindings('rescan')})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, context)
  const complete = () => rescan(undefined, undefined, 'installed-command-refresh-completed')
  const publish = (index: number) => scans[index]!.resolve({ rescanStatus: 'idle' })

  const old = complete(), latest = rescan()
  publish(0); await old
  assert.deepEqual(messages, [], 'the superseded index cannot notify the current search')
  publish(1); await latest
  assert.deepEqual(messages, [{ id: 1, args: [channel] }])

  const staleDocument = complete()
  context.launcherOwnerGeneration++
  publish(2); await staleDocument
  assert.equal(messages.length, 1, 'a replaced document cannot receive the old refresh')

  const startup = runInNewContext(rootSearchMainBindings('runtime-start-rescan'), { launcherRescan: rescan })
  assert.equal(messages.length, 1, 'the current query must wait for the runtime index')
  publish(3); await startup
  assert.deepEqual(messages.slice(1), [{ id: 1, args: [channel] }], 'startup must refresh the visible launcher after publishing its index')
})

function mainActions(f: Awaited<ReturnType<typeof commandOwnerFixture>>) {
  const catalog = new UserRaycastInstallCatalog({ root: join(f.root, 'catalog'), legacyRoot: join(f.root, 'installed') })
  const provider = createUserRaycastLauncherSearch(() => catalog)
  let live = true, store!: LauncherActionStore
  const context = { LauncherActionStore, launcherActionCompletion, normalizeLauncherActionResult, USER_RAYCAST_SEARCH_HANDLER, USER_RAYCAST_FALLBACK_HANDLER, USER_RAYCAST_SHORTCUT_HANDLER,
    userRaycastSearch: provider, userRaycastSelection: f.selection, userRaycast: f.owner, userRaycastRefresh: f.refreshScheduler,
    userRaycastSourceBusy: false, quitting: false, launcherOwnerGeneration: 0,
    launcherWorkflowFixtureActionTtlMs: undefined, workflow: { cancelAction: async () => false },
    coreSearch: { recordUsage: async () => { throw Error('Refresh Now is not a default command launch') }, executeAction: async () => { throw Error('Refresh Now was not routed by Main') } },
    trustedRaycastCommands: [], trustedRaycastFirstUse: undefined, TRUSTED_RAYCAST_TRUST_HANDLER: 'trust',
    BrowserWindow: { getAllWindows: () => live ? [{ isDestroyed: () => false, webContents: { id: 61, isDestroyed: () => false } }] : [] },
    restoreUserRaycastMenus: () => f.restoreMenus(), rescan: async () => undefined, assertDesktopPresentationAllowed() {},
  }
  store = runInNewContext(ts.transpileModule(`(${rootSearchMainBindings('actions')})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, context)
  const publish = async () => store.publish({ items: await provider.loadIndexedItems(), owner })
  const action = async () => {
    const published = await publish(), row = published.items.find(item => item.id === 'user-raycast:legacy:source')!
    const action = row.additionalActions?.find(action => action.description === 'Refresh Now')
    assert.ok(action, 'the real installed command result offers Refresh Now')
    return action
  }
  return { catalog, store, action, publish, loseOwner: () => { live = false; context.launcherOwnerGeneration++; store.clearOwner(owner); f.loseWindow() } }
}

for (const choice of ['default', 'off', 'on'] as const) test(`actual root Refresh Now acknowledges background admission and preserves ${choice}`, { timeout: 20000 }, async t => {
  const clock = userRaycastRefreshClock(), gate = Promise.withResolvers<unknown>()
  const f = await commandOwnerFixture(t, `exports.default=async props=>{if(props.launchType!=='background')throw Error('Wrong launch type');await api.updateCommandMetadata({subtitle:'Root Refresh Admitted'});await api.getApplications()}`, 'no-view', {}, 'root-refresh-now-' + choice, { interval: '1m', clock })
  const main = mainActions(f)
  f.holdApplications(() => gate.promise)
  try {
    if (choice !== 'default') f.install.setNoViewRefresh('source', f.selected.digest, choice === 'on')
    const source = join(f.root, 'peer-source'); mkdirSync(source)
    writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'other-refresh-now', title: 'Other Refresh Selection', commands: [{ name: 'other', mode: 'view' }] }))
    writeFileSync(join(source, 'other.js'), 'throw Error("Selection stays inert")')
    const candidate = await main.catalog.prepare(source, 'other'), peer = await main.catalog.approve(candidate.digest)
    peer.install.enable(); await main.catalog.select(peer.id, candidate.digest)
    f.restoreMenus()
    const action = await main.action()
    await assert.rejects(main.store.invoke({ actionId: action.actionId, owner, commandInput: { arguments: {}, fallbackText: 'Renderer Query' } }), /inputs/i)
    await main.store.invoke({ actionId: action.actionId, owner })
    await f.waitRuntime(message => message.subtitle === 'Root Refresh Admitted')
    assert.equal(main.catalog.selected().id, peer.id)
    assert.equal(f.owner.liveCommandCount, 1); assert.equal(clock.timers.size, 1)
    assert.equal(f.windowVisible(), true); assert.deepEqual(f.messages, []); assert.equal(f.nativeCalls(), 0)
    const admitted = f.install.noViewRefresh('source', f.selected.digest).record!, child = f.captureChild(f.managers[0]!)
    assert.equal(admitted.enabled, choice === 'on'); assert.equal(admitted.defaultChoice, choice === 'default' ? true : undefined)
    await assert.rejects(main.store.invoke({ actionId: action.actionId, owner }), /unknown|consumed/i)
    const busy = await main.action()
    await assert.rejects(main.store.invoke({ actionId: busy.actionId, owner }), /busy|cancelled/i)
    assert.equal(f.managers.length, 1); assert.equal(f.install.noViewRefresh('source', f.selected.digest).record!.revision, admitted.revision)
    main.loseOwner(); gate.resolve([])
    await untilUserRaycastRefresh(() => f.owner.liveCommandCount === 0 && clock.timers.size === (choice === 'on' ? 1 : 0), 'accepted root one-shot retirement')
    child.assertRetired()
    assert.equal(f.install.noViewRefresh('source', f.selected.digest).record!.enabled, choice === 'on')
    assert.equal(f.install.noViewRefresh('source', f.selected.digest).record!.failures, 0)
  } finally { gate.resolve([]); await f.refreshScheduler.stop(); await f.owner.close() }
})

test('a root Refresh Now action loses its authority with its launcher owner before admission', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `throw Error('Stale root action must never import')`, 'no-view', {}, 'root-refresh-now-stale', { interval: '1m', clock: userRaycastRefreshClock() })
  const main = mainActions(f)
  try {
    const action = await main.action(); main.loseOwner()
    await assert.rejects(main.store.invoke({ actionId: action.actionId, owner }), /unknown|current|owner/i)
    assert.equal(f.install.noViewRefresh('source', f.selected.digest).record, undefined)
    assert.equal(f.managers.length, 0); assert.equal(f.nativeCalls(), 0)
  } finally { await f.refreshScheduler.stop(); await f.owner.close() }
})

test('Refresh Now admission remains measurable with an 8 MiB inert asset bundle', { timeout: 30000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=async()=>{}`, 'no-view', {}, 'root-refresh-now-large', { interval: '1m', clock: userRaycastRefreshClock(), assets: { 'large.txt': 'x'.repeat(8 * 1024 * 1024) } })
  const main = mainActions(f), samplesMs: number[] = []
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const action = await main.action(), start = performance.now()
      await main.store.invoke({ actionId: action.actionId, owner })
      samplesMs.push(performance.now() - start)
      await untilUserRaycastRefresh(() => f.owner.liveCommandCount === 0, 'large-bundle one-shot retirement')
    }
    assert.equal(f.managers.length, 3); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.messages, [])
    assert.equal(f.install.noViewRefresh('source', f.selected.digest).record!.defaultChoice, true)
    t.diagnostic('Root Refresh Now admission timing: ' + JSON.stringify({ inertAssetBytes: 8 * 1024 * 1024, samplesMs }))
  } finally { await f.refreshScheduler.stop(); await f.owner.close() }
})
