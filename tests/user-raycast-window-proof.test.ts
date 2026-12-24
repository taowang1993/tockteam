import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { buildSync, stop } from 'esbuild'
import ts from 'typescript'
// @ts-expect-error First-party isolated runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
// @ts-expect-error Existing production Main expression extractor.
import { argumentMainBindings } from '../scripts/user-raycast-argument-proof.mjs'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
import { UserRaycastCommandOwner } from '../src/user-raycast-command-owner.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { createUserRaycastDesktopWindowCloser } from '../src/user-raycast-desktop-window.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { parseLauncherSurfaceSettings } from '../src/launcher-contract.ts'
import { USER_RAYCAST_IPC, type UserRaycastEvent, type UserRaycastRootInput } from '../src/user-raycast-contract.ts'
import { LauncherActionStore, launcherActionCompletion } from '../src/launcher-actions.ts'
import { registerLauncherIpcHandlers } from '../src/launcher-ipc.ts'
import { createUserRaycastLauncherSearch, USER_RAYCAST_SEARCH_HANDLER } from '../src/user-raycast-launcher-search.ts'
import { USER_RAYCAST_SHORTCUT_HANDLER } from '../src/launcher-command-shortcut-intents.ts'
// @ts-expect-error First-party Main command binding extractor.
import { rootSearchMainBindings } from '../scripts/user-raycast-root-search-proof.mjs'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const drain = async () => { for (let index = 0; index < 12; index++) await new Promise(resolve => setImmediate(resolve)) }
const refusingUserRaycastSelections = () => ({
  forSession: () => async () => { throw Error('Selected-text reads are prohibited in this first-party fixture') },
  targetForSession: () => ({ isCurrent: () => false, pasteClipboard: () => { throw Error('Clipboard paste is prohibited in this first-party fixture') } }),
})
async function until(predicate: () => boolean, label: string) {
  const deadline = Date.now() + 7000
  while (!predicate() && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 8))
  assert.ok(predicate(), label)
}
async function untilRetired(owner: UserRaycastCommandOwner, errors: string[], label: string) {
  await until(() => {
    // A failed cleanup retains the slot. Surface the error before the wait times out.
    assert.deepEqual(errors, [], 'Command retirement failed')
    return owner.liveCommandCount === 0
  }, label)
}
type Projected = { type: string; props: Record<string, unknown>; children: Array<Projected | string> }
const nodes = (node: Projected): Projected[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]

for (const [mode, pop] of [['no-view', 'immediate'], ['view', 'immediate'], ['view', 'suspended']] as const) {
  test(`${mode} ${pop} close crosses the real child, Main, IPC, preload and launcher before caller continuation`, { timeout: 30000 }, async t => {
    const root = mkdtempSync(join(tmpdir(), 'tockteam-window-proof-')), source = join(root, 'source'), marker = join(root, 'continued')
    const children = observeSpawnedChildren(t), retirements = new Set<CapturedChildRetirement>()
    const messages: UserRaycastMessage[] = [], errors: string[] = [], copies: string[] = [], receipts: UserRaycastEvent[] = []
    const searchGate = Promise.withResolvers<void>()
    const handlers = new Map<string, (...args: any[]) => unknown>(), listeners = new Map<string, Set<(...args: any[]) => void>>()
    let armed = false, searchEntered = false, disposedIpc: (() => void) | undefined, owner: UserRaycastCommandOwner | undefined
    const dom = new JSDOM(readFileSync(resolve('src/launcher.html'), 'utf8'), { pretendToBeVisual: true, runScripts: 'outside-only' })
    const document = dom.window.document as Document
    Object.defineProperty(dom.window.navigator, 'platform', { value: 'MacIntel' })
    const event = { sender: { id: 42 } }, contents = Object.assign(new EventEmitter(), {
      id: 42, mainFrame: {}, getURL: () => 'file:///launcher/index.html', isDestroyed: () => false,
      send: (channel: string, value: unknown) => { for (const listener of listeners.get(channel) ?? []) listener(event, value) },
    })
    let visible = true, hides = 0, foreignHides = 0, runtimeCloses = 0
    const window = Object.assign(new EventEmitter(), { webContents: contents, isDestroyed: () => false, isVisible: () => visible })
    const foreign = { webContents: { id: 43, isDestroyed: () => false }, isDestroyed: () => false, hide: () => { foreignHides++ } }
    t.after(async () => {
      searchGate.resolve()
      try {
        await owner?.close(); disposedIpc?.(); dom.window.close()
        for (const receipt of retirements) receipt.assertRetired()
        rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false)
        for (const receipt of retirements) t.diagnostic(`Retired owned effect fixture child: ${receipt.pid}`)
        t.diagnostic(`Removed owned effect fixture root: ${basename(root)}`)
      } finally { await stop() }
    })
    mkdirSync(source); mkdirSync(join(root, 'trusted-raycast'))
    copyFileSync(resolve('plugins/trusted-raycast/vendor/google-translate.tar'), join(root, 'trusted-raycast', 'artifact.tar'))
    await buildUserRaycast(join(root, 'user-raycast'))
    writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'window-proof', title: 'Window Proof', commands: [{ name: 'run', mode }] }))
    const continuation = `await api.closeMainWindow({clearRootSearch:true,popToRootType:${JSON.stringify(pop)}});await api.Clipboard.copy('After Window Close');fs.writeFileSync(${JSON.stringify(marker)},'continued');`
    writeFileSync(join(source, 'run.js'), `const React=require('react'),api=require('@raycast/api'),fs=require('node:fs');global.fetch=()=>{throw Error('Network prohibited')};` + (mode === 'no-view'
      ? `exports.default=async()=>{${continuation}}`
      : `exports.default=()=>React.createElement(api.Detail,{markdown:'Original Command',actions:React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Close Window',onAction:async()=>{${continuation}}}))});`))
    const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
    const install = catalog.installation('legacy'), candidate = install.prepare(source, 'run'); install.approve(candidate.digest); install.enable()
    const selection = new UserRaycastInstallSelection({ catalog, close: async () => owner?.close(), blocked: () => false })
    const evaluate = (expression: string) => runInNewContext(ts.transpileModule(`(${expression})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, context)
    class TrackedManager extends UserRaycastManager {
      constructor(options: ConstructorParameters<typeof UserRaycastManager>[0]) {
        super({ ...options, onSession: (actual, id) => { if (this.childPid) retirements.add(children.capture(this.childPid)); options.onSession?.(actual, id) },
          onMessage: (actual, message) => { messages.push(message); options.onMessage(actual, message) } })
      }
    }
    const deny = () => { throw Error('Unrequested native effect') }
    const context: Record<string, unknown> = {
      UserRaycastCommandOwner, UserRaycastManager: TrackedManager, createUserRaycastDesktopWindowCloser,
      userRaycastSelection: selection, userRaycastCatalog: catalog, userRaycastSelections: refusingUserRaycastSelections(),
      trustedRaycastOrigin: { current: undefined }, userRaycastSourceBusy: false, quitting: false, trustedRaycastDenyEffectsProofEnabled: false, launcherProofMode: {},
      BrowserWindow: { getAllWindows: () => [window, foreign] }, launcherWindowRegistry: { roleOf: (value: unknown) => value === window ? 'launcher' : 'utility' },
      launcherController: { canHideForOwner: (id: number) => id === 42, hideForOwner: (id: number) => {
        assert.equal(id, 42); assert.ok(receipts.some(receipt => receipt.kind === 'windowApplied' && receipt.disposition === 'applied'))
        assert.equal(search.value, ''); assert.equal(results.scrollTop, 0); assert.equal(existsSync(marker), false)
        hides++; visible = false
      } },
      trustedCandidateRoot: root, join, runtimePaths: () => ({ nodeBinary: process.execPath }), app: { isPackaged: true }, process: { env: {} },
      launcherThemeProjector: { get: () => ({ mode: 'dark' }) }, appendLog: (_channel: string, message: string) => errors.push(message),
      destroyUserRaycastMenu: () => {}, userRaycastApplications: { forSession: () => async () => [] },
      clipboard: { writeText: (text: string) => { copies.push(text) }, readText: () => copies.at(-1) },
      shell: { openExternal: deny, openPath: deny, trashItem: deny, showItemInFolder: deny }, USER_RAYCAST_IPC,
    }
    const bindings = argumentMainBindings({ commandOwner: true, windowCloser: true })
    context.userRaycastWindowCloser = evaluate(bindings.windowCloserSetup)
    owner = evaluate(bindings.owner) as UserRaycastCommandOwner
    disposedIpc = registerUserRaycastIpcHandlers({
      guard: { assert: (actual, role) => { assert.equal(actual, event); assert.equal(role, 'launcher'); return { role: 'launcher', webContentsId: 42 } } },
      ipcMain: { handle: (channel, handler) => { handlers.set(channel, handler) }, removeHandler: channel => { handlers.delete(channel) } },
      getState: () => selection.state(), choose: async () => undefined, sourcePrepare: async () => { throw Error('Unused') }, sourceBuild: async () => { throw Error('Unused') }, approve: async () => { throw Error('Unused') },
      mutate: () => selection.state(), open: async () => { throw Error('Unused') }, send: (actual, receipt) => { receipts.push(receipt); return owner!.send(actual, receipt) }, close: async () => { runtimeCloses++; await owner!.close() },
    })
    const bridge = createLauncherPreloadBridge({
      on: (channel, listener) => { const set = listeners.get(channel) ?? new Set(); set.add(listener); listeners.set(channel, set) },
      removeListener: (channel, listener) => { listeners.get(channel)?.delete(listener) },
      invoke: async (channel, ...args) => { const handler = handlers.get(channel); if (!handler) throw Error(`Unexpected IPC ${channel}`); return handler(event, ...args) },
    })
    const toDom = (value: unknown) => dom.window.JSON.parse(JSON.stringify(value))
    dom.window.tockteamLauncher = {
      ...bridge, onTheme() {}, onLocale() {}, onTrustedRaycastView() {}, onUserRaycastPreferencesView: () => () => {},
      getTheme: async () => ({ mode: 'dark', skinId: null, revision: 0 }),
      getSurfaceSettings: async () => parseLauncherSurfaceSettings({ historyEnabled: false }),
      search: async () => { if (armed) { searchEntered = true; await searchGate.promise }; return { sections: [], resultSetId: 'fixture', status: { indexedItemCount: 0, rescanStatus: 'idle' } } },
      userRaycastState: async () => toDom(await bridge.userRaycastState()),
      onUserRaycastView: (listener: (message: UserRaycastMessage) => void) => bridge.onUserRaycastView(message => listener(toDom(message))),
      userRaycastEvent: (receipt: UserRaycastEvent) => bridge.userRaycastEvent(JSON.parse(JSON.stringify(receipt))),
    }
    dom.window.eval(buildSync({ entryPoints: [resolve('src/launcher.ts')], bundle: true, write: false, format: 'iife', platform: 'browser' }).outputFiles[0]!.text)
    await drain(); document.querySelector<HTMLButtonElement>('#launcher-local-extensions')!.click(); await drain()
    const search = document.querySelector<HTMLInputElement>('#launcher-search')!, results = document.querySelector<HTMLElement>('#launcher-results')!
    search.value = 'Preserved Until Asked'; results.scrollTop = 91
    const view = document.querySelector<HTMLElement>('[data-user-raycast]')!, draft = document.createElement('input'); draft.value = 'Draft 李'; view.append(draft)
    armed = true
    await owner.start({ webContentsId: 42 })
    if (mode === 'view') {
      const ready = messages.find(message => message.type === 'ready')!, action = nodes(ready.root as Projected).find(node => node.props.title === 'Close Window')!
      await bridge.userRaycastEvent({ sessionId: ready.sessionId, revision: ready.revision, eventId: String(action.props.actionEventId), kind: 'action' })
    }
    await until(() => searchEntered || errors.length > 0, 'close request reached clear search')
    assert.deepEqual(errors, []); assert.equal(searchEntered, true)
    assert.equal(hides, 0); assert.equal(visible, true); assert.equal(existsSync(marker), false); assert.deepEqual(copies, [])
    searchGate.resolve()
    await until(() => existsSync(marker), `caller continued: ${errors.join(', ')}`)
    await until(() => messages.some(message => message.type === 'outcome'), 'accepted caller outcome')
    assert.equal(hides, 1); assert.equal(visible, false); assert.equal(foreignHides, 0); assert.equal(runtimeCloses, 0)
    assert.deepEqual(copies, ['After Window Close'], 'window closing does not consume the accepted action native-effect slot')
    assert.equal(readFileSync(marker, 'utf8'), 'continued'); assert.deepEqual(errors, [])
    if (pop === 'suspended') {
      assert.equal(view.isConnected, true); assert.equal(draft.value, 'Draft 李'); assert.equal(owner.liveCommandCount, 1)
      document.dispatchEvent(new dom.window.Event('tockteam-launcher-focus-search')); await drain()
      assert.equal(view.isConnected, true); assert.equal(draft.value, 'Draft 李'); assert.equal(runtimeCloses, 0)
    } else {
      assert.equal(view.isConnected, false)
      await untilRetired(owner!, errors, 'root-pop command retired after its accepted caller finished')
    }
    assert.equal(contents.listenerCount('did-start-navigation'), 0); assert.equal(contents.listenerCount('render-process-gone'), 0)
    assert.equal(contents.listenerCount('destroyed'), 0); assert.equal(window.listenerCount('closed'), 0)
  })
}

test('root search applies a real no-view close while startup confirmation is delayed', { timeout: 30000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-window-root-action-proof-')), source = join(root, 'source'), marker = join(root, 'continued')
  const children = observeSpawnedChildren(t), retirements = new Set<CapturedChildRetirement>()
  const messages: UserRaycastMessage[] = [], errors: string[] = [], receipts: UserRaycastEvent[] = []
  const searchGate = Promise.withResolvers<void>(), startupGate = Promise.withResolvers<void>(), handlers = new Map<string, (...args: any[]) => unknown>(), listeners = new Map<string, Set<(...args: any[]) => void>>()
  let armed = false, searchEntered = false, published = 0, commandInfoCalls = 0, invokeCalls = 0, invocationFailure = '', disposedUserIpc: (() => void) | undefined, disposedLauncherIpc: (() => void) | undefined, owner: UserRaycastCommandOwner | undefined
  const dom = new JSDOM(readFileSync(resolve('src/launcher.html'), 'utf8'), { pretendToBeVisual: true, runScripts: 'outside-only' })
  const document = dom.window.document as Document
  Object.defineProperty(dom.window.navigator, 'platform', { value: 'MacIntel' })
  Object.defineProperty(dom.window, 'TextEncoder', { value: TextEncoder })
  const event = { sender: { id: 42 } }, contents = Object.assign(new EventEmitter(), {
    id: 42, mainFrame: {}, getURL: () => 'file:///launcher/index.html', isDestroyed: () => false,
    send: (channel: string, value: unknown) => { for (const listener of listeners.get(channel) ?? []) listener(event, value) },
  })
  let visible = true, hides = 0
  const window = Object.assign(new EventEmitter(), { webContents: contents, isDestroyed: () => false, isVisible: () => visible })
  const foreign = { webContents: { id: 43, isDestroyed: () => false }, isDestroyed: () => false, hide: () => { throw Error('Foreign windows must never be hidden') } }
  t.after(async () => {
    searchGate.resolve(); startupGate.resolve()
    try {
      await owner?.close(); disposedUserIpc?.(); disposedLauncherIpc?.(); dom.window.close()
      for (const receipt of retirements) receipt.assertRetired()
      rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false)
      for (const receipt of retirements) t.diagnostic(`Retired owned effect fixture child: ${receipt.pid}`)
      t.diagnostic(`Removed owned effect fixture root: ${basename(root)}`)
    } finally { await stop() }
  })

  mkdirSync(source); mkdirSync(join(root, 'trusted-raycast'))
  copyFileSync(resolve('plugins/trusted-raycast/vendor/google-translate.tar'), join(root, 'trusted-raycast', 'artifact.tar'))
  await buildUserRaycast(join(root, 'user-raycast'))
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'root-window-proof', author: 'First Party Fixture', title: 'Root Window Proof', commands: [{ name: 'run', mode: 'no-view' }] }))
  writeFileSync(join(source, 'run.js'), `const api=require('@raycast/api'),fs=require('node:fs');global.fetch=()=>{throw Error('Network prohibited')};exports.default=async()=>{await api.closeMainWindow({clearRootSearch:true,popToRootType:'immediate'});fs.writeFileSync(${JSON.stringify(marker)},'continued')}`)
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const install = catalog.installation('legacy'), candidate = install.prepare(source, 'run'); install.approve(candidate.digest); install.enable()
  const selection = new UserRaycastInstallSelection({ catalog, close: async () => owner?.close(), blocked: () => false })
  const evaluate = (expression: string) => runInNewContext(ts.transpileModule(`(${expression})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, context)
  class TrackedManager extends UserRaycastManager {
    constructor(options: ConstructorParameters<typeof UserRaycastManager>[0]) {
      super({ ...options, onSession: (actual, id) => { if (this.childPid) retirements.add(children.capture(this.childPid)); options.onSession?.(actual, id) },
        onMessage: (actual, message) => { messages.push(message); options.onMessage(actual, message) } })
    }
    // Preserve the real child and transport; delay only the caller's startup confirmation.
    override async start(...args: Parameters<UserRaycastManager['start']>): Promise<void> {
      await super.start(...args)
      await startupGate.promise
    }
  }
  const context: Record<string, unknown> = {
    UserRaycastCommandOwner, UserRaycastManager: TrackedManager, createUserRaycastDesktopWindowCloser,
    userRaycastSelection: selection, userRaycastCatalog: catalog, userRaycastSelections: refusingUserRaycastSelections(),
    trustedRaycastOrigin: { current: undefined }, userRaycastSourceBusy: false, quitting: false, trustedRaycastDenyEffectsProofEnabled: false, launcherProofMode: {},
    BrowserWindow: { getAllWindows: () => [window, foreign] }, launcherWindowRegistry: { roleOf: (value: unknown) => value === window ? 'launcher' : 'utility' },
    launcherController: { canHideForOwner: (id: number) => id === 42, hideForOwner: (id: number) => {
      assert.equal(id, 42); assert.ok(receipts.some(receipt => receipt.kind === 'windowApplied' && receipt.disposition === 'applied'))
      assert.equal(search.value, ''); assert.equal(results.scrollTop, 0); assert.ok(published >= 2, 'cleared search must be republished before hiding')
      assert.equal(existsSync(marker), false, 'the child must still be waiting for the root window application')
      hides++; visible = false
    } },
    trustedCandidateRoot: root, join, runtimePaths: () => ({ nodeBinary: process.execPath }), app: { isPackaged: true }, process: { env: {} },
    launcherThemeProjector: { get: () => ({ mode: 'dark' }) }, appendLog: (_channel: string, message: string) => errors.push(message),
    destroyUserRaycastMenu: () => {}, userRaycastApplications: { forSession: () => async () => [], application: async () => undefined },
    userRaycastHud: { present: async () => undefined }, userRaycastAlerts: { present: async () => undefined },
    clipboard: { writeText: () => {}, readText: () => '' }, shell: { openExternal: async () => '', openPath: async () => '', trashItem: async () => {}, showItemInFolder: () => {} },
    USER_RAYCAST_IPC, USER_RAYCAST_SEARCH_HANDLER, USER_RAYCAST_SHORTCUT_HANDLER, launcherActionCompletion,
    assertDesktopPresentationAllowed: () => {},
    restoreUserRaycastMenus: () => {},
  }
  const bindings = argumentMainBindings({ commandOwner: true, windowCloser: true })
  context.userRaycastWindowCloser = evaluate(bindings.windowCloserSetup)
  owner = evaluate(bindings.owner) as UserRaycastCommandOwner
  context.userRaycast = owner
  const searchProvider = createUserRaycastLauncherSearch(() => catalog)
  context.userRaycastSearch = searchProvider
  let executing = 0
  context.LauncherActionStore = class extends LauncherActionStore {
    constructor(options: ConstructorParameters<typeof LauncherActionStore>[0]) {
      super({ ...options, execute: async (record, input) => {
        executing++
        try { return await options.execute(record, input) }
        catch (error) { errors.push(`Main execute: ${String(error)}`); throw error }
        finally { executing-- }
      } })
    }
  }
  context.launcherWorkflowFixtureActionTtlMs = undefined
  context.workflow = { cancelAction: async () => false }
  context.coreSearch = { recordUsage: async () => {} }
  const actions = evaluate(rootSearchMainBindings('actions')) as LauncherActionStore
  const publish = actions.publish.bind(actions)
  actions.publish = input => { const result = publish(input); published++; return result }
  disposedUserIpc = registerUserRaycastIpcHandlers({
    guard: { assert: (actual, role) => { assert.equal(actual, event); assert.equal(role, 'launcher'); return { role: 'launcher', webContentsId: 42 } } },
    ipcMain: { handle: (channel, handler) => { handlers.set(channel, handler) }, removeHandler: channel => { handlers.delete(channel) } },
    getState: () => selection.state(), choose: async () => undefined, sourcePrepare: async () => { throw Error('Unused') }, sourceBuild: async () => { throw Error('Unused') }, approve: async () => { throw Error('Unused') },
    mutate: () => selection.state(), open: async () => { throw Error('Unused') }, send: (actual, receipt) => { receipts.push(receipt); return owner!.send(actual, receipt) }, close: async () => { await owner!.close() },
  })
  const settings = parseLauncherSurfaceSettings({ fuzziness: 0.5, history: [], historyEnabled: false, historyLimit: 10, maxSearchResultItems: 50, searchEngineId: 'fuzzysort' })
  disposedLauncherIpc = registerLauncherIpcHandlers({
    actions, guard: { assert: (actual, role) => { assert.equal(actual, event); assert.equal(role, 'launcher'); return { role: 'launcher', webContentsId: 42 } } },
    ipcMain: { handle: (channel, handler) => { handlers.set(channel, handler) }, removeHandler: channel => { handlers.delete(channel) } },
    commandInfo: input => { commandInfoCalls++; return searchProvider.inspect(actions.inspect(input)) },
    search: async () => {
      if (armed) { searchEntered = true; await searchGate.promise }
      const rows = await searchProvider.loadIndexedItems()
      return { before: [], after: rows, sections: [{ id: 'results', items: rows }], status: { indexedItemCount: rows.length, rescanStatus: 'idle' as const } }
    },
  })
  const toDom = (value: unknown) => dom.window.JSON.parse(JSON.stringify(value))
  const bridge = createLauncherPreloadBridge({
    on: (channel, listener) => { const set = listeners.get(channel) ?? new Set(); set.add(listener); listeners.set(channel, set) },
    removeListener: (channel, listener) => { listeners.get(channel)?.delete(listener) },
    invoke: async (channel, ...args) => { const handler = handlers.get(channel); if (!handler) throw Error(`Unexpected IPC ${channel}`); return handler(event, ...args) },
  })
  dom.window.tockteamLauncher = {
    ...bridge, onTheme() {}, onLocale() {}, onTrustedRaycastView() {}, onUserRaycastPreferencesView: () => () => {},
    getTheme: async () => ({ mode: 'dark', skinId: null, revision: 0 }), getSurfaceSettings: async () => settings,
    search: async (...args: Parameters<typeof bridge.search>) => toDom(await bridge.search(...args)),
    commandInfo: async (...args: Parameters<typeof bridge.commandInfo>) => toDom(await bridge.commandInfo(...args)),
    invokeAction: async (actionId: string, input?: UserRaycastRootInput) => {
      invokeCalls++
      try { return toDom(await bridge.invokeAction(actionId, input === undefined ? undefined : JSON.parse(JSON.stringify(input)) as UserRaycastRootInput)) }
      catch (error) { invocationFailure = String(error); throw error }
    },
    onUserRaycastView: (listener: (message: UserRaycastMessage) => void) => bridge.onUserRaycastView(message => listener(toDom(message))),
    userRaycastEvent: (receipt: UserRaycastEvent) => bridge.userRaycastEvent(JSON.parse(JSON.stringify(receipt))),
  }
  dom.window.eval(buildSync({ entryPoints: [resolve('src/launcher.ts')], bundle: true, write: false, format: 'iife', platform: 'browser' }).outputFiles[0]!.text)
  await drain()
  const search = document.querySelector<HTMLInputElement>('#launcher-search')!, results = document.querySelector<HTMLElement>('#launcher-results')!
  await until(() => document.querySelector('[role="option"]') !== null, 'real User Extensions root row is visible')
  await until(() => published > 0, 'root result set was published through LauncherActionStore')
  await until(() => commandInfoCalls > 0, 'renderer read command metadata through the same action lease')
  search.value = 'Preserved Until Asked'; results.scrollTop = 91
  armed = true
  search.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  await until(() => invokeCalls > 0 || errors.length > 0, 'renderer submitted the root command through preload and launcher IPC')
  await until(() => owner!.liveCommandCount === 1 || invocationFailure.length > 0, 'actual Main execute binding activated the approved no-view command')
  assert.equal(invocationFailure, '', `launcher action execution should succeed: ${errors.join('; ')}`)
  await until(() => searchEntered || errors.length > 0, 'child reached the actual root-search IPC while waiting for close acknowledgement')
  assert.deepEqual(errors, []); assert.equal(searchEntered, true); assert.equal(hides, 0); assert.equal(visible, true); assert.equal(existsSync(marker), false)
  assert.equal(executing, 1, 'The exact Main action remains active while the child waits for root-search application')
  searchGate.resolve()
  await until(() => existsSync(marker), `child continuation after root hide: ${errors.join(', ')}`)
  await until(() => messages.some(message => message.type === 'outcome'), 'accepted child outcome returned to Main')
  assert.equal(hides, 1); assert.equal(visible, false); assert.deepEqual(errors, [])
  assert.equal(readFileSync(marker, 'utf8'), 'continued')
  startupGate.resolve()
  await untilRetired(owner!, errors, 'no-view command retired after caller continuation')
  assert.equal(contents.listenerCount('did-start-navigation'), 0); assert.equal(contents.listenerCount('render-process-gone'), 0)
  assert.equal(contents.listenerCount('destroyed'), 0); assert.equal(window.listenerCount('closed'), 0)
})
