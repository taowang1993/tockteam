import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { join } from 'node:path'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
// @ts-expect-error First-party production binding helper.
import { rootSearchMainBindings } from '../scripts/user-raycast-root-search-proof.mjs'
import { LauncherActionStore, launcherActionCompletion } from '../src/launcher-actions.ts'
import { USER_RAYCAST_SEARCH_HANDLER, USER_RAYCAST_FALLBACK_HANDLER } from '../src/user-raycast-launcher-search.ts'
import { USER_RAYCAST_SHORTCUT_HANDLER } from '../src/launcher-command-shortcut-intents.ts'
import { createLauncherCommandShortcutRegistrations } from '../src/launcher-command-shortcut-registrations.ts'
import { LAUNCHER_COMMAND_SHORTCUT_SETTING } from '../src/launcher-command-shortcuts.ts'
import { createLauncherCommandShortcutIntents } from '../src/launcher-command-shortcut-intents.ts'
import { createLauncherCoreSearch } from '../src/launcher-core-search.ts'
import { createLauncherResultImages } from '../src/launcher-result-images.ts'
import { crc32, deflateSync } from 'node:zlib'

function binding(part: string, context: Record<string, unknown>): any {
  return runInNewContext(ts.transpileModule(`(${rootSearchMainBindings(part)})`, { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText, context)
}

test('Main consumes a shortcut intent before transferring its inputs to the existing installed-command owner', async () => {
  const calls: string[] = [], owner = { role: 'launcher', webContentsId: 41 }, input = { arguments: { query: 'Owned Input' } }
  const record = { handlerKey: USER_RAYCAST_SHORTCUT_HANDLER, owner }, install = Object.freeze({ fixture: true })
  const target = { install, command: 'show', digest: 'a'.repeat(64) }
  const execute = binding('execute', {
    USER_RAYCAST_SEARCH_HANDLER, USER_RAYCAST_FALLBACK_HANDLER, USER_RAYCAST_SHORTCUT_HANDLER, launcherActionCompletion,
    assertDesktopPresentationAllowed: () => calls.push('authorize'),
    quitting: false, userRaycastSourceBusy: false, userRaycastSelection: { busy: false, preferencesOpen: false },
    commandShortcutsAvailable: () => true,
    userRaycastSearch: { isRefreshAction: () => false, isRefreshNowAction: () => false },
    commandShortcutIntents: { claim: (actual: unknown, inputs: unknown) => { assert.equal(actual, record); assert.equal(inputs, input); calls.push('claim'); return target } },
    userRaycast: { startInstalledCommand: async (...args: unknown[]) => { assert.deepEqual(args, [owner, install, 'show', input, target.digest]); calls.push('start') } },
    restoreUserRaycastMenus: () => calls.push('restore'),
  })
  assert.deepEqual(await execute(record, input), launcherActionCompletion(true))
  assert.deepEqual(calls, ['authorize', 'claim', 'start', 'restore'])
})

test('Main refuses unavailable shortcuts before consuming any pending input', async () => {
  let claims = 0, starts = 0
  const execute = binding('execute', { USER_RAYCAST_SEARCH_HANDLER, USER_RAYCAST_FALLBACK_HANDLER, USER_RAYCAST_SHORTCUT_HANDLER,
    assertDesktopPresentationAllowed: () => {},
    commandShortcutsAvailable: () => false, commandShortcutIntents: { claim: () => { claims++; throw Error('must not claim') } },
    userRaycast: { startInstalledCommand: async () => { starts++ } } })
  await assert.rejects(execute({ handlerKey: USER_RAYCAST_SHORTCUT_HANDLER }, { arguments: {} }), /unavailable/u)
  assert.equal(claims, 0); assert.equal(starts, 0)
})

function ownerContext() {
  const session = {}, url = 'file:///owned/launcher.html', frame = { url }, contents = { id: 81, mainFrame: frame, session,
    isDestroyed: () => false, getURL: () => url, send: (_channel: string, _event: unknown) => {} }
  let visible = false
  const window = { webContents: contents, isDestroyed: () => false, isVisible: () => visible, isFocused: () => visible }
  let prepare: (isCurrent: () => boolean) => Promise<unknown> = async () => window
  const calls: string[] = []
  const context = { quitting: false, launcherOwnerGeneration: 4, launcherOwnerReady: Promise.resolve(), launcherSession: session,
    BrowserWindow: { getAllWindows: () => [window] }, launcherWindowRegistry: { roleOf: () => 'launcher' },
    nextController: { prepare: (current: () => boolean) => prepare(current), show: async (current: () => boolean, options: { focusSearch: boolean }) => { assert.equal(options.focusSearch, false); if (current()) { visible = true; calls.push('show') } } },
    urlPolicy: { isAllowed: (role: string, actual: string) => role === 'launcher' && actual === url },
    captureCommandOrigin: async () => { calls.push('capture') }, LAUNCHER_COMMAND_SHORTCUT_IPC: { view: 'shortcut-view' } }
  return { context, window, contents, calls, setPrepare: (next: typeof prepare) => { prepare = next }, hide: () => { visible = false } }
}

test('the Main document lease outlives opening and fails on reload, role, frame, session or URL changes', async () => {
  for (const change of ['reload', 'role', 'frame', 'session', 'url', 'destroy', 'quit'] as const) {
    const f = ownerContext(), prepare = binding('shortcut-owner', f.context)
    let opening = true
    const lease = await prepare(() => opening)
    opening = false
    assert.equal(lease.isCurrent(), true, 'input remains admitted after the opening callback completes')
    await lease.captureOrigin(() => true); assert.deepEqual(f.calls, ['capture'])
    await lease.show(() => true); assert.equal(lease.isVisible(), true)
    await lease.captureOrigin(() => true); assert.deepEqual(f.calls, ['capture', 'show'], 'preserve origin while own launcher is focused')
    if (change === 'reload') f.context.launcherOwnerGeneration++
    if (change === 'role') f.context.launcherWindowRegistry.roleOf = () => 'workbench'
    if (change === 'frame') f.contents.mainFrame = { url: f.contents.mainFrame.url }
    if (change === 'session') f.contents.session = {}
    if (change === 'url') f.contents.getURL = () => 'https://untrusted.invalid/'
    if (change === 'destroy') f.window.isDestroyed = () => true
    if (change === 'quit') f.context.quitting = true
    assert.equal(lease.isCurrent(), false, change)
    assert.throws(() => lease.send({ type: 'close', intentId: 'inert' }), /changed/u)
  }
})

test('production shortcut registration follows complete cached command availability and settings without changing stored choices', async () => {
  const chosen = [{ installationId: 'legacy', command: 'run', accelerator: 'Command+Alt+T' }]
  const callbacks = new Map<string, () => void>(), unregistered: string[] = [], openings: unknown[] = []
  let validations = 0
  const context: Record<string, any> = {
    process: { platform: 'darwin' }, quitting: false, trustedRaycastDenyEffectsProofEnabled: false, launcherProofMode: { installedFirstUse: false },
    userRaycast: {}, userRaycastSelection: { busy: false, preferencesOpen: false }, userRaycastSourceBusy: false,
    commandShortcutItemIds: new Set<string>(), commandShortcutInventoryRevision: {}, commandShortcutRecordingIndexRevision: {}, commandShortcutRecording: undefined,
    LAUNCHER_COMMAND_SHORTCUT_SETTING, createLauncherCommandShortcutRegistrations,
    join, trustedCandidateRoot: '/fixture', canRegisterMacCommandShortcut: () => true,
    repository: { getSetting: (key: string) => { assert.equal(key, LAUNCHER_COMMAND_SHORTCUT_SETTING); return chosen } },
    commandShortcutIntents: { revalidate: () => { validations++ }, open: async (value: unknown, current: () => boolean) => { assert.equal(current(), true); openings.push(value) } },
    globalShortcut: { isRegistered: (key: string) => callbacks.has(key),
      register: (key: string, callback: () => void) => { callbacks.set(key, callback); return true },
      unregister: (key: string) => { unregistered.push(key); callbacks.delete(key) } }, appendLog: () => {},
  }
  context.commandShortcutsAvailable = binding('shortcut-available', context)
  context.commandShortcutRegistrations = binding('shortcut-registrations', context)
  context.syncCommandShortcuts = binding('shortcut-sync', context)
  const clear = binding('shortcut-clear', context)
  const registrations = context.commandShortcutRegistrations as ReturnType<typeof createLauncherCommandShortcutRegistrations>
  try {
    context.syncCommandShortcuts(); assert.equal(callbacks.size, 0)
    context.commandShortcutItemIds.add('user-raycast:legacy:run')
    context.syncCommandShortcuts()
    const captured = callbacks.get(chosen[0]!.accelerator)!
    assert.equal(typeof captured, 'function')
    captured(); await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(openings.length, 1)
    for (const [target, key] of [[context, 'quitting'], [context, 'trustedRaycastDenyEffectsProofEnabled'], [context.launcherProofMode, 'installedFirstUse'],
      [context, 'userRaycastSourceBusy'], [context.userRaycastSelection, 'busy'], [context.userRaycastSelection, 'preferencesOpen']] as const) {
      target[key] = true; context.syncCommandShortcuts()
      assert.equal(callbacks.size, 0); assert.equal(registrations.states()[0]?.status, 'inactive')
      captured(); await new Promise<void>(resolve => setImmediate(resolve)); assert.equal(openings.length, 1)
      target[key] = false; context.syncCommandShortcuts(); assert.equal(callbacks.size, 1)
    }
    clear(); assert.equal(callbacks.size, 0); assert.equal(context.commandShortcutItemIds.size, 0)
    assert.ok(unregistered.length >= 7); assert.ok(validations > 0)
    assert.deepEqual(chosen, [{ installationId: 'legacy', command: 'run', accelerator: 'Command+Alt+T' }])
  } finally { await registrations.close() }
})

test('Main allows only a new hidden window to advance once through its first document load', async () => {
  for (const existing of [true, false]) for (const advances of [0, 1, 2]) {
    const f = ownerContext()
    let created = existing
    f.context.BrowserWindow.getAllWindows = () => created ? [f.window] : []
    f.setPrepare(async current => { assert.equal(current(), true); created = true; f.context.launcherOwnerGeneration += advances; return f.window })
    const prepare = binding('shortcut-owner', f.context)
    if (existing && advances > 0 || !existing && advances > 1) await assert.rejects(prepare(() => true), /changed/u)
    else assert.equal((await prepare(() => true)).isCurrent(), true)
  }
})

test('saving preferences retires command bindings while preserving inventory, without scanning even after failure', async () => {
  for (const fails of [false, true]) {
    const ids = new Set(['user-raycast:legacy:run']), calls: string[] = []
    const context: Record<string, any> = { quitting: false, BrowserWindow: { getAllWindows: () => [] },
      clearCommandShortcutAvailability: () => { calls.push('clear'); ids.clear() },
      syncCommandShortcuts: () => { calls.push('sync') },
      userRaycastRefresh: { stop: async () => {} }, userRaycast: { close: async () => {} }, destroyUserRaycastMenu: () => {}, restoreUserRaycastMenus: () => {},
      rescan: async () => { throw Error('preferences must not rescan the catalog') } }
    const close = binding('shortcut-stop', context)
    context.userRaycastSelection = { updatePreferences: async () => { await close('preferences'); if (fails) throw Error('save failed'); return 'saved' } }
    const update = binding('shortcut-preferences-update', context)
    if (fails) await assert.rejects(update({ webContentsId: 81 }, {}), /save failed/u)
    else assert.equal(await update({ webContentsId: 81 }, {}), 'saved')
    assert.deepEqual([...ids], ['user-raycast:legacy:run'])
    assert.deepEqual(calls, ['sync', 'sync'])
  }
})

test('selection refreshes a cleared inventory, while a no-op or rejection before closing cannot trigger a full scan', async () => {
  for (const outcome of ['noop', 'rejected', 'changed', 'closed-failure'] as const) {
    let rescans = 0
    const context: Record<string, any> = { launcherOwnerGeneration: 1, quitting: false, commandShortcutInventoryRevision: {},
      BrowserWindow: { getAllWindows: () => [] }, restoreUserRaycastMenus: () => {}, userRaycastState: (value: unknown) => value,
      rescan: async () => { rescans++ }, userRaycastSelection: { select: async () => {
        if (outcome === 'changed' || outcome === 'closed-failure') context.commandShortcutInventoryRevision = {}
        if (outcome === 'rejected' || outcome === 'closed-failure') throw Error('selection failed')
        return 'selected'
      } } }
    const select = binding('shortcut-selection', context)
    if (outcome === 'rejected' || outcome === 'closed-failure') await assert.rejects(select({ webContentsId: 81 }, {}), /selection failed/u)
    else assert.equal(await select({ webContentsId: 81 }, {}), 'selected')
    assert.equal(rescans, outcome === 'changed' || outcome === 'closed-failure' ? 1 : 0, outcome)
  }
})

test('shortcut frames use the same chosen artwork and live image observer as ordinary search', async () => {
  const raw = { id: 'user-raycast:legacy:run', imageUrl: 'data:image/png;base64,AAAA' }, chosen = 'data:image/png;base64,AQID'
  const observed: unknown[] = [], owner = { role: 'launcher', webContentsId: 81 }
  const factory = binding('shortcut-intents', {
    createLauncherCommandShortcutIntents: (options: unknown) => options, actions: {}, commandShortcutRegistrations: {},
    userRaycastSearch: { prepareShortcut: async () => ({ item: raw, info: { fixture: true }, mode: 'view' }), resolve: () => {} },
    coreSearch: { projectExtensionResultImages: (items: unknown[]) => { assert.equal(items.length, 1); assert.equal(items[0], raw); return [{ ...raw, imageUrl: chosen }] } },
    prepareCommandShortcutOwner: () => {}, searchIpc: {}, commandShortcutsAvailable: () => true, appendLog: () => {},
    launcherResultImages: { observe: (...args: unknown[]) => observed.push(args) },
  })
  const target = await factory.prepareTarget({}, () => true)
  assert.equal(target.item.imageUrl, chosen)
  assert.equal(target.info.fixture, true)
  factory.onPublished(owner, 'launcher-results:42', [target.item])
  assert.deepEqual(observed, [[owner, 'launcher-results:42', [target.item]]])
})

test('resetting an extension icon restores original artwork on the current shortcut frame', async () => {
  const image = (color: number) => {
    const header = Buffer.alloc(13); header.writeUInt32BE(80, 0); header.writeUInt32BE(80, 4); header[8] = 8; header[9] = 6
    const pixels = Buffer.alloc(80 * 321, color); for (let row = 0; row < 80; row++) pixels[row * 321] = 0
    const chunk = (type: string, data: Buffer) => { const body = Buffer.concat([Buffer.from(type), data]), result = Buffer.alloc(data.length + 12); result.writeUInt32BE(data.length, 0); body.copy(result, 4); result.writeUInt32BE(crc32(body), data.length + 8); return result }
    return `data:image/png;base64,${Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))]).toString('base64')}`
  }
  const original = image(30), chosen = image(210), owner = { role: 'launcher' as const, webContentsId: 81 }, patches: any[] = []
  const core = createLauncherCoreSearch({ loadIndexedItems: async () => [], initialExtensionIcons: [{ installationId: 'legacy', imageUrl: chosen }] })
  const actions = new LauncherActionStore({ execute: async () => {} })
  const images = createLauncherResultImages({ currentResultSet: owner => actions.currentResultSet(owner), project: core.projectExtensionResultImages,
    send: (_owner, patch) => { patches.push(patch); return true } })
  const target = { mode: 'view', info: { installationId: 'legacy', fallback: false, launch: { digest: 'a'.repeat(64), command: 'run', title: 'Run', arguments: [] } },
    item: { id: 'user-raycast:legacy:run', name: 'Run', description: 'Fixture', sourceExtension: 'User Extensions', imageUrl: original, inheritsExtensionIcon: true, commandInput: 'command',
      defaultAction: { handlerKey: USER_RAYCAST_SEARCH_HANDLER, argument: 'private', description: 'Open Command', acceptsCommandInput: true } } }
  const intents = binding('shortcut-intents', { createLauncherCommandShortcutIntents, actions, coreSearch: core, launcherResultImages: images,
    commandShortcutRegistrations: { captureBinding: () => () => true }, commandShortcutsAvailable: () => true,
    userRaycastSearch: { prepareShortcut: async () => target, resolve: () => {} }, searchIpc: { supersedeSearch: () => {} }, appendLog: () => {},
    prepareCommandShortcutOwner: async () => ({ owner, isCurrent: () => true, isVisible: () => true, show: async () => {}, captureOrigin: async () => {}, send: () => {} }) })
  try {
    const frame = await intents.open({ installationId: 'legacy', command: 'run', accelerator: 'Command+Alt+T' }, () => true, new AbortController().signal)
    assert.equal(frame.item.imageUrl, chosen)
    core.replaceExtensionIcons([]); images.refresh()
    assert.equal(patches.length, 1)
    assert.equal(patches[0].resultSetId, frame.resultSetId)
    assert.equal(patches[0].assets[0], original)
  } finally { await intents.close(); images.close(); await core.close() }
})

test('a hidden shortcut failure uses generic owned feedback, with an owned dialog fallback', async () => {
  const title = 'Command Could Not Run', body = 'Review the extension in TockLauncher, then try the shortcut again.'
  for (const route of ['notification', 'unsupported', 'notification-failed'] as const) {
    const f = ownerContext(), notices: unknown[] = [], dialogs: unknown[] = [], owner = { role: 'launcher', webContentsId: 81 }
    const context = { ...f.context, trustedRaycastDenyEffectsProofEnabled: false, launcherProofMode: { installedFirstUse: false },
      actions: { currentResultSet: () => 'launcher-results:1' }, Notification: class extends EventEmitter {
        static isSupported() { return route !== 'unsupported' }
        readonly options: unknown
        constructor(options: unknown) { super(); this.options = options }
        show() {
          notices.push(structuredClone(this.options))
          if (route === 'notification-failed') throw Error('inert notification failure')
        }
      },
      showDesktopMessageBox: async (window: unknown, options: unknown) => { assert.equal(window, f.window); dialogs.push(structuredClone(options)) },
      nextController: { ...f.context.nextController, retainForDialog: () => { f.calls.push('retain'); return () => { f.calls.push('release') } } } }
    const notify = binding('shortcut-failure', context)
    await notify({ owner, resultSetId: 'launcher-results:1', argument: 'Private Synthetic Input Must Not Be Copied' })
    assert.deepEqual(notices, route === 'unsupported' ? [] : [{ title, body, silent: true }])
    assert.deepEqual(dialogs, route === 'notification' ? [] : [{ title, message: title, detail: body, type: 'warning', buttons: ['OK'] }])
    assert.equal(f.window.isVisible(), route !== 'notification')
    assert.deepEqual(f.calls, route === 'notification' ? [] : ['show', 'retain', 'release'])
  }
})

test('a late banner failure cannot interrupt a new command or a launcher that already received feedback', async () => {
  for (const change of ['show', 'close', 'visible', 'result', 'reload', 'quit'] as const) {
    const f = ownerContext(), owner = { role: 'launcher', webContentsId: 81 }
    let resultSetId = 'launcher-results:1'
    const banners: EventEmitter[] = []
    const context = { ...f.context, trustedRaycastDenyEffectsProofEnabled: false, launcherProofMode: { installedFirstUse: false },
      actions: { currentResultSet: () => resultSetId }, Notification: class extends EventEmitter {
        static isSupported() { return true }
        show() { banners.push(this) }
      },
      nextController: { ...f.context.nextController, retainForDialog: () => () => {} },
      showDesktopMessageBox: async () => { f.calls.push('warning') } }
    await binding('shortcut-failure', context)({ owner, resultSetId })
    assert.equal(banners.length, 1)
    if (change === 'show' || change === 'close') banners[0]!.emit(change)
    if (change === 'visible') await context.nextController.show(() => true, { focusSearch: false })
    if (change === 'result') resultSetId = 'launcher-results:2'
    if (change === 'reload') context.launcherOwnerGeneration++
    if (change === 'quit') context.quitting = true

    banners[0]!.emit('failed', {}, 'Private system error')
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.deepEqual(f.calls, change === 'visible' ? ['show'] : [], change)
  }
})

test('failure notices cannot target a replaced frame, unrelated window, visible launcher, or proof session', async () => {
  for (const stale of ['nonce', 'role', 'session', 'url', 'visible', 'quitting', 'proof'] as const) {
    const f = ownerContext()
    const context = { ...f.context, trustedRaycastDenyEffectsProofEnabled: stale === 'proof', launcherProofMode: { installedFirstUse: false },
      actions: { currentResultSet: () => stale === 'nonce' ? 'launcher-results:2' : 'launcher-results:1' },
      Notification: class { static isSupported() { throw Error('must not inspect OS notification support') } },
      showDesktopMessageBox: async () => { throw Error('must not show a dialog') } }
    if (stale === 'role') context.launcherWindowRegistry.roleOf = () => 'workbench'
    if (stale === 'session') f.contents.session = {}
    if (stale === 'url') f.contents.getURL = () => 'https://untrusted.invalid/'
    if (stale === 'visible') await f.context.nextController.show(() => true, { focusSearch: false })
    if (stale === 'quitting') context.quitting = true
    const notify = binding('shortcut-failure', context)
    await notify({ owner: { role: 'launcher', webContentsId: 81 }, resultSetId: 'launcher-results:1' })
    assert.deepEqual(f.calls, stale === 'visible' ? ['show'] : [])
  }
})
