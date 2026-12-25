import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { EventEmitter } from 'node:events'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { runInNewContext } from 'node:vm'
import { buildSync } from 'esbuild'
import { crc32, deflateSync } from 'node:zlib'
import ts from 'typescript'
// @ts-expect-error First-party production binding helper.
import { rootSearchMainBindings } from '../scripts/user-raycast-root-search-proof.mjs'
import { LauncherActionStore, launcherActionCompletion } from '../src/launcher-actions.ts'
import { createUserRaycastLauncherSearch, USER_RAYCAST_SEARCH_HANDLER, USER_RAYCAST_FALLBACK_HANDLER } from '../src/user-raycast-launcher-search.ts'
import { createLauncherCommandShortcutRegistrations } from '../src/launcher-command-shortcut-registrations.ts'
import { createLauncherCommandShortcutIntents, USER_RAYCAST_SHORTCUT_HANDLER } from '../src/launcher-command-shortcut-intents.ts'
import { LAUNCHER_COMMAND_SHORTCUT_SETTING } from '../src/launcher-command-shortcuts.ts'
import { LAUNCHER_COMMAND_SHORTCUT_IPC, type LauncherCommandShortcutViewEvent } from '../src/launcher-command-shortcut-contract.ts'
import { registerLauncherCommandShortcutIpc } from '../src/launcher-command-shortcut-ipc.ts'
import { registerLauncherIpcHandlers } from '../src/launcher-ipc.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { parseLauncherSurfaceSettings } from '../src/launcher-contract.ts'
import { LAUNCHER_WINDOW_IPC_CHANNELS } from '../src/launcher-window-contract.ts'
import { USER_RAYCAST_IPC } from '../src/user-raycast-contract.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastRootInput } from '../src/user-raycast-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const bundle = (name: string, globalName?: string) => buildSync({ entryPoints: [fileURLToPath(new URL(`../src/${name}.ts`, import.meta.url))], bundle: true, format: 'iife', ...(globalName ? { globalName } : {}), platform: 'browser', write: false }).outputFiles![0]!.text
const renderer = bundle('launcher'), preload = bundle('launcher-preload-bridge', 'ShortcutPreload')
const tick = async () => { for (let index = 0; index < 20; index++) await new Promise<void>(resolve => setImmediate(resolve)) }
const settings = parseLauncherSurfaceSettings({ fuzziness: 0.5, history: [], historyEnabled: true, historyLimit: 10, maxSearchResultItems: 50, searchEngineId: 'fuzzysort' })
const evaluate = (part: string, context: Record<string, unknown>): any => runInNewContext(ts.transpileModule(`(${rootSearchMainBindings(part)})`, { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText, context)

async function fixture(t: TestContext, options: { arguments?: boolean | 'passphrase'; mode?: 'view' | 'no-view' | 'menu-bar'; buffered?: boolean; ttl?: number; holdSearch?: boolean; failStart?: boolean } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-shortcut-roundtrip-')), source = mkdtempSync(join(root, 'source-')), marker = join(root, 'executed')
  const dom = new JSDOM(readFileSync(new URL('../src/launcher.html', import.meta.url), 'utf8'), { pretendToBeVisual: true, runScripts: 'outside-only' })
  let cleanup = async () => {}
  t.after(async () => { try { await cleanup() } finally { dom.window.close(); rmSync(root, { recursive: true, force: true }) } })
  const document = dom.window.document as Document
  Object.defineProperty(dom.window.navigator, 'platform', { value: 'MacIntel' })
  Object.defineProperty(dom.window, 'TextEncoder', { value: TextEncoder })
  // JSDOM has no top layer. This models dialog state only, never native focus or geometry.
  dom.window.HTMLDialogElement.prototype.showModal = function () { this.open = true }
  dom.window.HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new dom.window.Event('close')) }
  let visible = false, now = 0, searches = 0, historyWrites = 0, originReads = 0, commandInfos = 0
  const searchGate = Promise.withResolvers<void>()
  let startHook: () => Promise<void> = async () => { if (options.failStart) throw Error('private inert start failure') }
  const handlers = new Map<string, (...args: any[]) => any>(), listeners = new Map<string, (...args: any[]) => any>(), keys = new Map<string, () => void>()
  const messages: LauncherCommandShortcutViewEvent[] = [], starts: UserRaycastRootInput[] = []
  const invocations: unknown[] = []
  const failureNotices: unknown[] = []
  const session = {}, url = 'file:///owned/launcher.html', mainFrame = { url }, owner = { role: 'launcher' as const, webContentsId: 81 }
  const host = (value: unknown) => value === undefined ? undefined : JSON.parse(JSON.stringify(value))
  const browser = (value: unknown) => value === undefined ? undefined : dom.window.JSON.parse(JSON.stringify(value))
  const contents = { id: owner.webContentsId, session, mainFrame, isDestroyed: () => false, getURL: () => url,
    send: (channel: string, payload: LauncherCommandShortcutViewEvent) => { messages.push(payload); listeners.get(channel)?.({}, browser(payload)) } }
  const window = { webContents: contents, isDestroyed: () => false, isVisible: () => visible, isFocused: () => visible }
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'shortcut-roundtrip', title: 'Shortcut Roundtrip', commands: [
    { name: 'run', title: 'Shortcut Command', mode: options.mode ?? 'view', ...(options.arguments ? { arguments: options.arguments === 'passphrase' ? [
      { name: 'secret', type: 'password', placeholder: 'Test Passphrase', required: true },
    ] : [
      { name: 'query', type: 'text', placeholder: 'Query', required: true },
      { name: 'secret', type: 'password', placeholder: 'Secret', required: false },
      { name: 'style', type: 'dropdown', placeholder: 'Style', required: false, data: [{ title: 'Brief', value: 'brief' }, { title: 'Full', value: 'full' }] },
    ] } : {}) },
  ] }))
  writeFileSync(join(source, 'run.js'), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'must never be imported by this CPU proof')`)
  if (options.mode === 'menu-bar') {
    const header = Buffer.alloc(13); header.writeUInt32BE(1, 0); header.writeUInt32BE(1, 4); header[8] = 8; header[9] = 6
    const chunk = (type: string, data: Buffer) => { const body = Buffer.concat([Buffer.from(type), data]), result = Buffer.alloc(data.length + 12); result.writeUInt32BE(data.length, 0); body.copy(result, 4); result.writeUInt32BE(crc32(body), data.length + 8); return result }
    const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(Buffer.from([0, 100, 120, 140, 255]))), chunk('IEND', Buffer.alloc(0))])
    mkdirSync(join(source, 'assets')); writeFileSync(join(source, 'assets', 'icon.png'), png); writeFileSync(join(source, 'icon.png'), png)
  }
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const candidate = await catalog.prepare(source, 'run'), installed = await catalog.approve(candidate.digest)
  installed.install.enable()
  const chosen = [{ installationId: installed.id, command: 'run', accelerator: 'Command+Alt+T' }]
  const ipcMain = { handle: (key: string, handler: (...args: any[]) => any) => { handlers.set(key, handler) }, removeHandler: (key: string) => { handlers.delete(key) } }
  const context: Record<string, any> = { process: { platform: 'darwin' }, quitting: false, trustedRaycastDenyEffectsProofEnabled: false, launcherProofMode: { installedFirstUse: false },
    launcherHiddenVisualProofEnabled: false, assertDesktopPresentationAllowed: () => {},
    userRaycastCatalog: catalog, userRaycastIconAssets: undefined, userRaycastSelection: { busy: false, preferencesOpen: false }, userRaycastSourceBusy: false,
    commandFallbacks: { read: () => [], write: () => { throw Error('must not write settings') } }, commandShortcutItemIds: new Set<string>(),
    commandShortcutRecordingIndexRevision: {}, commandShortcutRecording: undefined,
    repository: { getSetting: (key: string, fallback: unknown) => key === LAUNCHER_COMMAND_SHORTCUT_SETTING ? chosen : fallback },
    LAUNCHER_COMMAND_SHORTCUT_SETTING, LAUNCHER_COMMAND_SHORTCUT_IPC, USER_RAYCAST_SEARCH_HANDLER, USER_RAYCAST_FALLBACK_HANDLER, USER_RAYCAST_SHORTCUT_HANDLER,
    createUserRaycastLauncherSearch, createLauncherCommandShortcutRegistrations, createLauncherCommandShortcutIntents, registerLauncherCommandShortcutIpc,
    LauncherActionStore: class extends LauncherActionStore { constructor(input: ConstructorParameters<typeof LauncherActionStore>[0]) { super({ ...input, now: () => now, ...(options.ttl ? { ttlMs: options.ttl } : {}) }) } },
    launcherActionCompletion, launcherWorkflowFixtureActionTtlMs: undefined, workflow: { cancelAction: async () => false }, coreSearch: { recordUsage: async () => {}, projectExtensionResultImages: (items: unknown) => items }, launcherResultImages: undefined,
    launcherOwnerGeneration: 3, launcherOwnerReady: Promise.resolve(), launcherSession: session, BrowserWindow: { getAllWindows: () => [window] },
    launcherWindowRegistry: { roleOf: () => 'launcher' }, urlPolicy: { isAllowed: () => true },
    nextController: { prepare: async () => window, show: async (current: () => boolean) => { if (current()) visible = true } }, captureCommandOrigin: async () => { originReads++ },
    join, trustedCandidateRoot: root, canRegisterMacCommandShortcut: () => true,
    globalShortcut: { isRegistered: (key: string) => keys.has(key), register: (key: string, callback: () => void) => { keys.set(key, callback); return true }, unregister: (key: string) => { keys.delete(key) } },
    launcherGuard: { assert: () => owner }, ipcMain, appendLog: () => {}, restoreUserRaycastMenus: () => {},
    notifyCommandShortcutFailure: async (record: unknown) => { failureNotices.push(record) },
    userRaycast: { startInstalledCommand: async (_owner: unknown, install: typeof installed.install, command: string, input: UserRaycastRootInput, digest: string) => {
      const launch = install.prepareCommandLaunch(command, input, digest); starts.push(host({ arguments: launch.launch.arguments }) as UserRaycastRootInput)
      await startHook()
    } },
  }
  context.commandShortcutsAvailable = evaluate('shortcut-available', context)
  context.syncCommandShortcuts = evaluate('shortcut-sync', context)
  context.userRaycastSearch = evaluate('provider', context)
  context.actions = evaluate('actions', context)
  context.searchIpc = registerLauncherIpcHandlers({ actions: context.actions, guard: context.launcherGuard, ipcMain,
    allowPublication: evaluate('shortcut-search-permission', context), commandInfo: input => { commandInfos++; return evaluate('shortcut-command-info', context)(input) },
    search: async () => { searches++; if (options.holdSearch && searches === 1) await searchGate.promise; return { before: [], after: [], sections: [], status: { indexedItemCount: 0, rescanStatus: 'idle' } } },
    surface: { getSettings: () => settings, recordSearch: () => { historyWrites++; return settings } } })
  context.prepareCommandShortcutOwner = evaluate('shortcut-owner', context)
  context.commandShortcutRegistrations = evaluate('shortcut-registrations', context)
  context.commandShortcutIntents = evaluate('shortcut-intents', context)
  const disposeShortcut = evaluate('shortcut-ipc', context)
  dom.window.eval(`${preload}\nwindow.ShortcutPreload = ShortcutPreload;`)
  dom.window.tockteamLauncher = dom.window.ShortcutPreload.createLauncherPreloadBridge({
    invoke: async (channel: string, ...input: unknown[]) => {
      if (channel === LAUNCHER_WINDOW_IPC_CHANNELS.getThemeSource) return browser({ mode: 'dark', skinId: null, revision: 0 })
      if (channel === USER_RAYCAST_IPC.state) return browser(installed.install.status())
      if (channel === USER_RAYCAST_IPC.event || channel === USER_RAYCAST_IPC.close) return browser({ ok: true })
      invocations.push({ channel, input: host(input) })
      const handler = handlers.get(channel)
      if (!handler) throw Error(`No CPU fixture handler for ${channel}`)
      return browser(await handler({ sender: contents }, ...input.map(host)))
    },
    on: (channel: string, listener: (...args: any[]) => any) => { listeners.set(channel, listener) },
  })
  cleanup = async () => { searchGate.resolve(); await tick(); dom.window.dispatchEvent(new dom.window.Event('pagehide')); disposeShortcut(); context.searchIpc(); await context.commandShortcutIntents.close(); await context.commandShortcutRegistrations.close() }
  await context.userRaycastSearch.loadIndexedItems()
  const trigger = async () => { keys.get(chosen[0]!.accelerator)!(); await tick() }
  if (options.buffered) await trigger()
  if (options.buffered) assert.equal(messages.at(-1)?.type, 'open', 'Main has published the buffered frame before loading Root')
  dom.window.eval(renderer)
  await tick()
  return { dom, document, trigger, starts, messages, context, chosen, marker, installed, invocations, failureNotices,
    emitSdk: (message: UserRaycastMessage) => listeners.get(USER_RAYCAST_IPC.view)?.({}, browser(message)),
    releaseSearch: () => searchGate.resolve(), setStartHook: (hook: () => Promise<void>) => { startHook = hook },
    expire: () => { now += 10_000 }, hide: () => { visible = false; context.commandShortcutIntents.ownerHidden(owner) },
    get visible() { return visible },
    get searches() { return searches }, get historyWrites() { return historyWrites }, get originReads() { return originReads }, get commandInfos() { return commandInfos } }
}

test('a buffered shortcut reaches the real Root input form through Main, IPC and restricted preload without searching', async t => {
  const f = await fixture(t, { arguments: true, buffered: true })
  const dialog = f.document.querySelector<HTMLDialogElement>('[data-launcher-command-shortcut]')
  assert.ok(dialog?.open, 'shortcut arguments require their own input dialog')
  assert.ok(dialog.classList.contains('bg-overlay'), 'shortcut arguments must obscure the results underneath')
  assert.ok(dialog.classList.contains('box-border'), 'include padding and border in the dialog size')
  assert.equal(f.searches, 0); assert.equal(f.commandInfos, 0); assert.equal(f.starts.length, 0)
  const query = dialog.querySelector<HTMLInputElement>('[name="query"]')!, secret = dialog.querySelector<HTMLInputElement>('[name="secret"]')!, style = dialog.querySelector<HTMLSelectElement>('[name="style"]')!
  dialog.querySelector<HTMLButtonElement>('[data-command-shortcut-run]')!.click(); await tick()
  assert.equal(f.starts.length, 0); assert.equal(f.document.activeElement, query)
  query.value = 'Owned Query'; secret.value = 'Private Password'; style.value = 'full'
  dialog.querySelector<HTMLButtonElement>('[data-command-shortcut-run]')!.click(); await tick()
  assert.equal(JSON.stringify(f.starts), JSON.stringify([{ arguments: { query: 'Owned Query', secret: 'Private Password', style: 'full' } }]))
  assert.equal(dialog.open, false); assert.equal(secret.value, '')
  assert.equal(f.historyWrites, 0); assert.equal(existsSync(f.marker), false)
})

for (const mode of ['view', 'no-view'] as const) test(`a buffered ${mode} shortcut with no arguments activates once using its existing visibility policy`, async t => {
  const f = await fixture(t, { mode, buffered: true })
  assert.equal(f.starts.length, 1)
  assert.equal(f.document.querySelector<HTMLDialogElement>('[data-launcher-command-shortcut]')!.open, false)
  assert.equal(f.visible, mode === 'view')
  assert.equal(f.originReads, mode === 'no-view' ? 1 : 0)
  assert.equal(f.historyWrites, 0); assert.equal(f.commandInfos, 0); assert.equal(existsSync(f.marker), false)
})

test('a failed Mac probe on resume leaves the shortcut unavailable until a successful retry and a fresh press', async t => {
  const f = await fixture(t, { mode: 'view' })
  const registrations = f.context.commandShortcutRegistrations
  const status = () => registrations.states()[0].status
  assert.equal(status(), 'registered')
  registrations.setPaused(true)
  f.context.canRegisterMacCommandShortcut = () => { throw Error('Mac shortcut availability is unknown') }
  registrations.setPaused(false)
  assert.equal(status(), 'unavailable')
  assert.equal(f.context.globalShortcut.isRegistered(f.chosen[0]!.accelerator), false)
  f.context.canRegisterMacCommandShortcut = () => true
  f.context.syncCommandShortcuts()
  assert.equal(status(), 'registered')
  await tick()
  assert.equal(f.starts.length, 0)
  await f.trigger()
  assert.equal(f.starts.length, 1)
  assert.equal(f.visible, true)
  assert.equal(existsSync(f.marker), false)
})

test('an expired shortcut refreshes a new review frame and clears its password without automatically running', async t => {
  const f = await fixture(t, { arguments: true, buffered: true, ttl: 10 })
  const dialog = f.document.querySelector<HTMLDialogElement>('[data-launcher-command-shortcut]')!
  dialog.querySelector<HTMLInputElement>('[name="query"]')!.value = 'Keep My Query'
  dialog.querySelector<HTMLInputElement>('[name="secret"]')!.value = 'Do Not Replay'
  const old = f.messages.at(-1)!
  f.expire(); dialog.querySelector<HTMLButtonElement>('[data-command-shortcut-run]')!.click(); await tick()
  assert.equal(f.starts.length, 0); assert.equal(dialog.open, true)
  assert.equal(dialog.querySelector<HTMLInputElement>('[name="query"]')!.value, 'Keep My Query')
  assert.equal(dialog.querySelector<HTMLInputElement>('[name="secret"]')!.value, '')
  assert.match(dialog.textContent!, /refreshed.*review/iu)
  const refreshes = f.invocations.filter((call: any) => call.channel === LAUNCHER_COMMAND_SHORTCUT_IPC.refresh)
  assert.equal(refreshes.length, 1)
  dialog.querySelector<HTMLButtonElement>('[data-command-shortcut-run]')!.click(); await tick()
  assert.equal(f.starts.length, 1); assert.equal(f.starts[0]!.arguments.secret, '')
  assert.equal(old.type, 'open'); assert.equal(f.historyWrites, 0)
})

test('cancel, hide, disable, and replacing a shortcut retire only its input frame', async t => {
  for (const reason of ['cancel', 'escape', 'hide', 'disable', 'replace'] as const) {
    await t.test(reason, async t => {
      const f = await fixture(t, { arguments: true, buffered: true })
      const dialog = f.document.querySelector<HTMLDialogElement>('[data-launcher-command-shortcut]')!
      const secret = dialog.querySelector<HTMLInputElement>('[name="secret"]')!; secret.value = 'Pending Secret'
      if (reason === 'cancel') dialog.querySelector<HTMLButtonElement>('[data-command-shortcut-cancel]')!.click()
      if (reason === 'escape') secret.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      if (reason === 'hide') f.hide()
      if (reason === 'disable') { f.context.userRaycastSourceBusy = true; f.context.syncCommandShortcuts() }
      if (reason === 'replace') await f.trigger()
      await tick()
      assert.equal(f.starts.length, 0)
      assert.equal(secret.value, '', 'retired input DOM must not retain a password')
      assert.equal(dialog.open, reason === 'replace')
      assert.equal(f.historyWrites, 0)
    })
  }
})

test('a passphrase shortcut discards the canceled draft and submits only the replacement once', async t => {
  const f = await fixture(t, { arguments: 'passphrase', buffered: true })
  const dialog = f.document.querySelector<HTMLDialogElement>('[data-launcher-command-shortcut]')!
  const input = () => dialog.querySelector<HTMLInputElement>('input[type="password"]')!
  const first = input()
  assert.equal(first.value, '')
  assert.equal(f.document.activeElement, first)
  first.value = 'canceled example'
  first.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  await tick()
  assert.equal(dialog.open, false)
  assert.equal(first.value, '')
  assert.equal(f.starts.length, 0)

  await f.trigger()
  const second = input()
  assert.equal(second.value, '')
  assert.equal(f.document.activeElement, second)
  second.value = 'replacement example'
  for (const repeat of [false, true]) {
    second.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', repeat, bubbles: true, cancelable: true }))
  }
  await tick()
  assert.deepEqual(f.starts, [{ arguments: { secret: 'replacement example' } }])
  assert.equal(dialog.open, false)
  assert.equal(second.value, '')
  assert.equal(f.historyWrites, 0)
})

test('pagehide clears a pending password and retires its submit handler', async t => {
  const f = await fixture(t, { arguments: 'passphrase', buffered: true })
  const dialog = f.document.querySelector<HTMLDialogElement>('[data-launcher-command-shortcut]')!
  const input = dialog.querySelector<HTMLInputElement>('input[type="password"]')!
  input.value = 'discard on reload'
  f.dom.window.dispatchEvent(new f.dom.window.Event('pagehide'))
  assert.equal(dialog.open, false)
  assert.equal(input.value, '')
  assert.equal(input.isConnected, false)
  input.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  await tick()
  assert.equal(f.starts.length, 0)
  assert.equal(f.historyWrites, 0)
})

test('shortcut inputs leave an existing SDK screen and its draft mounted behind the dialog', async t => {
  const f = await fixture(t, { arguments: true })
  const launch = { digest: 'c'.repeat(64), command: 'existing', title: 'Existing Screen', arguments: [] }
  f.emitSdk({ type: 'launching', extensionId: 'fixture', sessionId: 'existing-screen', revision: 0, mode: 'view', launch })
  f.emitSdk({ type: 'ready', extensionId: 'fixture', sessionId: 'existing-screen', revision: 0, root: { type: 'root', props: {}, children: [] } })
  await tick()
  const view = f.document.querySelector<HTMLElement>('[data-user-raycast]')!
  assert.ok(view)
  const draft = f.document.createElement('input'); draft.value = 'Keep This Draft'; view.append(draft)
  await f.trigger()
  const dialog = f.document.querySelector<HTMLDialogElement>('[data-launcher-command-shortcut]')!
  assert.equal(dialog.open, true); assert.equal(view.isConnected, true); assert.equal(draft.value, 'Keep This Draft')
  f.document.dispatchEvent(new f.dom.window.Event('tockteam-launcher-focus-search')); await tick()
  assert.equal(view.isConnected, true, 'refocusing the pending shortcut must preserve its background command screen')
  assert.equal(dialog.open, true)
  dialog.querySelector<HTMLButtonElement>('[data-command-shortcut-cancel]')!.click(); await tick()
  assert.equal(view.isConnected, true); assert.equal(draft.value, 'Keep This Draft')
  assert.equal(f.document.querySelector('[data-user-raycast]'), view)
  assert.equal(f.starts.length, 0)
})

test('a startup search finishing after the shortcut cannot replace its owned inputs or action', async t => {
  const f = await fixture(t, { arguments: true, holdSearch: true })
  assert.equal(f.searches, 1)
  await f.trigger()
  const frame = f.messages.at(-1)!
  assert.ok(frame.type === 'open')
  f.releaseSearch(); await tick()
  const dialog = f.document.querySelector<HTMLDialogElement>('[data-launcher-command-shortcut]')!
  assert.equal(dialog.open, true)
  assert.equal(f.context.actions.currentResultSet({ role: 'launcher', webContentsId: 81 }), frame.resultSetId)
  dialog.querySelector<HTMLInputElement>('[name="query"]')!.value = 'Owned After Search'
  dialog.querySelector<HTMLButtonElement>('[data-command-shortcut-run]')!.click(); await tick()
  assert.equal(f.starts[0]!.arguments.query, 'Owned After Search')
})

test('menu shortcut inputs use the existing save warning and explicit Start Menu action', async t => {
  const f = await fixture(t, { arguments: true, mode: 'menu-bar', buffered: true })
  const dialog = f.document.querySelector<HTMLDialogElement>('[data-launcher-command-shortcut]')!
  assert.equal(dialog.open, true); assert.equal(f.starts.length, 0)
  assert.match(dialog.textContent!, /saves these inputs, including passwords/iu)
  const run = dialog.querySelector<HTMLButtonElement>('[data-command-shortcut-run]')!
  assert.equal(run.textContent, 'Start Menu and Save Inputs')
  dialog.querySelector<HTMLInputElement>('[name="query"]')!.value = 'Explicit Menu Inputs'
  run.click(); await tick()
  assert.equal(f.starts[0]!.arguments.query, 'Explicit Menu Inputs')
  assert.equal(existsSync(f.marker), false, 'this proves preparation only; no menu button or extension process is created')
})

test('an accepted command survives closing its inputs, while repeated keys and submits cannot start it twice', async t => {
  const gate = Promise.withResolvers<void>()
  t.after(() => gate.resolve())
  const f = await fixture(t, { arguments: true, buffered: true })
  f.setStartHook(() => gate.promise)
  const dialog = f.document.querySelector<HTMLDialogElement>('[data-launcher-command-shortcut]')!
  const query = dialog.querySelector<HTMLInputElement>('[name="query"]')!, run = dialog.querySelector<HTMLButtonElement>('[data-command-shortcut-run]')!
  query.value = 'Accepted Command'; run.click(); await tick()
  assert.equal(f.starts.length, 1); assert.equal(run.disabled, true)
  query.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  await f.trigger(); await tick()
  assert.equal(f.starts.length, 1)
  dialog.querySelector<HTMLButtonElement>('[data-command-shortcut-cancel]')!.click(); await tick()
  assert.equal(dialog.open, false); assert.equal(f.starts.length, 1)
  gate.resolve(); await tick()
  assert.equal(f.document.querySelector<HTMLInputElement>('#launcher-search')!.disabled, false)
  assert.equal(f.historyWrites, 0)
})

test('failed starts require pressing the shortcut again instead of replaying the consumed action', async t => {
  const f = await fixture(t, { arguments: true, buffered: true })
  f.setStartHook(async () => { throw Error('inert failed start') })
  const dialog = f.document.querySelector<HTMLDialogElement>('[data-launcher-command-shortcut]')!
  const query = dialog.querySelector<HTMLInputElement>('[name="query"]')!
  query.value = 'Preserved Input'
  dialog.querySelector<HTMLButtonElement>('[data-command-shortcut-run]')!.click(); await tick()
  assert.equal(f.starts.length, 1); assert.match(dialog.textContent!, /use the shortcut again/iu)
  assert.equal(dialog.querySelector<HTMLButtonElement>('[data-command-shortcut-run]')!.disabled, true)
  query.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await tick()
  assert.equal(f.starts.length, 1)
  f.setStartHook(async () => {}); await f.trigger()
  assert.equal(dialog.querySelector<HTMLInputElement>('[name="query"]')!.value, 'Preserved Input')
  dialog.querySelector<HTMLButtonElement>('[data-command-shortcut-run]')!.click(); await tick()
  assert.equal(f.starts.length, 2)
})

for (const outcome of ['success', 'failure', 'superseded failure'] as const) {
  test(`closing a no-view shortcut discards only its own failure feedback (${outcome})`, async t => {
    const f = await fixture(t, { mode: 'no-view' })
    const dialog = f.document.querySelector<HTMLDialogElement>('[data-launcher-command-shortcut]')!
    const feedback = () => f.document.querySelector('[data-user-raycast-feedback]')
    const session = { extensionId: 'fixture', sessionId: 'shortcut', revision: 0 }
    f.setStartHook(async () => {
      const frame = f.messages.at(-1)
      assert.equal(frame?.type, 'open')
      f.emitSdk({ type: 'launching', ...session, mode: 'no-view', launch: frame.info.launch })
      if (outcome === 'success') return
      f.emitSdk({ type: 'error', ...session, message: 'Extension exited' })
      throw new Error('Extension exited')
    })
    await f.trigger()
    assert.equal(f.starts.length, 1)
    assert.equal(dialog.open, outcome !== 'success')
    if (outcome === 'success') {
      assert.ok(feedback(), 'the running command can still display feedback')
      return
    }
    assert.match(feedback()?.textContent ?? '', /Extension exited/u)
    if (outcome === 'superseded failure') {
      f.emitSdk({ type: 'launching', extensionId: 'other', sessionId: 'newer', revision: 0, mode: 'no-view', launch: { digest: 'e'.repeat(64), command: 'other', title: 'Other Command', arguments: [] } })
    }
    const beforeCancel = feedback()
    assert.ok(beforeCancel)
    dialog.querySelector<HTMLButtonElement>('[data-command-shortcut-cancel]')!.click()
    await tick()
    assert.equal(dialog.open, false)
    assert.equal(feedback(), outcome === 'failure' ? null : beforeCancel)
  })
}

test('a hidden no-view failure requests owned visible feedback and never retries automatically', async t => {
  const f = await fixture(t, { mode: 'no-view', buffered: true, failStart: true })
  assert.equal(f.visible, false, 'the successful no-view presentation policy still avoids showing a window')
  assert.equal(f.starts.length, 1)
  assert.equal(f.failureNotices.length, 1, 'Main must surface the failure outside the hidden renderer')
  const dialog = f.document.querySelector<HTMLDialogElement>('[data-launcher-command-shortcut]')!
  assert.equal(dialog.open, true, 'opening the launcher later reveals the failed command')
  assert.match(dialog.textContent!, /could not run.*shortcut again/iu)
  assert.equal(dialog.querySelector<HTMLButtonElement>('[data-command-shortcut-run]')!.disabled, true)
  await tick(); assert.equal(f.starts.length, 1); assert.equal(f.historyWrites, 0)
})

test('a shortcut banner that fails after show() returns raises one warning and leaves Cancel focused', async t => {
  const f = await fixture(t, { mode: 'no-view', failStart: true })
  const notices: EventEmitter[] = [], warnings: string[] = []
  f.context.Notification = class extends EventEmitter {
    static isSupported() { return true }
    show() { notices.push(this) }
  }
  f.context.nextController.retainForDialog = () => () => {}
  f.context.showDesktopMessageBox = async (_window: unknown, options: { message: string }) => { warnings.push(options.message) }
  f.context.notifyCommandShortcutFailure = evaluate('shortcut-failure', f.context)

  await f.trigger()
  assert.equal(notices.length, 1)
  assert.equal(f.visible, false)
  assert.deepEqual(warnings, [])
  notices[0]!.emit('failed', {}, 'Private system error')
  await tick()

  assert.deepEqual(warnings, ['Command Could Not Run'])
  assert.equal(f.visible, true)
  const dialog = f.document.querySelector<HTMLDialogElement>('[data-launcher-command-shortcut]')!
  assert.ok(dialog.open)
  const cancel = dialog.querySelector<HTMLButtonElement>('[data-command-shortcut-cancel]')!
  assert.ok(f.document.activeElement === cancel)
  cancel.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  await tick()
  assert.equal(dialog.open, false)
  assert.equal(f.document.activeElement?.id, 'launcher-search')
  assert.equal(f.starts.length, 1)
  assert.equal(f.historyWrites, 0)
})

test('a failed hidden shortcut returns focus to Cancel after its warning and a later launcher refocus', async t => {
  const f = await fixture(t, { mode: 'no-view', failStart: true })
  const warning = Promise.withResolvers<void>()
  t.after(() => warning.resolve())
  const headings: string[] = []
  let retained = false
  f.context.Notification = { isSupported: () => false }
  f.context.nextController.retainForDialog = () => {
    retained = true
    return () => { retained = false }
  }
  f.context.showDesktopMessageBox = async (_window: unknown, options: { message: string }) => {
    headings.push(options.message)
    await warning.promise
  }
  f.context.notifyCommandShortcutFailure = evaluate('shortcut-failure', f.context)
  const dialog = f.document.querySelector<HTMLDialogElement>('[data-launcher-command-shortcut]')!
  const cancel = dialog.querySelector<HTMLButtonElement>('[data-command-shortcut-cancel]')!

  assert.equal(f.visible, false)
  await f.trigger()
  assert.deepEqual(headings, ['Command Could Not Run'])
  assert.equal(f.visible, true)
  assert.equal(retained, true)
  assert.equal(dialog.open, false, 'the retry panel waits for the warning to close')

  warning.resolve()
  await tick()
  assert.equal(retained, false)
  assert.equal(dialog.open, true)
  assert.equal(dialog.querySelector<HTMLButtonElement>('[data-command-shortcut-run]')!.disabled, true)
  assert.ok(f.document.activeElement === cancel)

  // Model the focus request from Desktop after the launcher loses and regains focus.
  cancel.blur()
  assert.ok(f.document.activeElement !== cancel)
  f.document.dispatchEvent(new f.dom.window.Event('tockteam-launcher-focus-search'))
  await tick()
  assert.ok(f.document.activeElement === cancel, 'the failed command must refocus Cancel')
  cancel.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  await tick()
  assert.equal(dialog.open, false)
  assert.equal(f.document.activeElement?.id, 'launcher-search')
  assert.equal(f.starts.length, 1)
  assert.equal(headings.length, 1)
})

for (const failure of ['probe', 'delivery'] as const) test(`an unavailable warning after notification ${failure} failure leaves a shortcut cancelable`, async t => {
  const f = await fixture(t, { mode: 'no-view', failStart: true })
  const calls: string[] = [], logs: string[] = []
  f.context.appendLog = (_stream: string, message: string) => { logs.push(message) }
  f.context.Notification = class extends EventEmitter {
    static isSupported() {
      calls.push('probe')
      if (failure === 'probe') throw Error('notification unavailable')
      return true
    }
    show() { setImmediate(() => this.emit('failed', {}, 'private delivery failure')) }
  }
  f.context.nextController.retainForDialog = () => {
    calls.push('retain')
    return () => { calls.push('release') }
  }
  f.context.showDesktopMessageBox = async () => {
    calls.push('warning')
    throw Error('private warning failure')
  }
  f.context.notifyCommandShortcutFailure = evaluate('shortcut-failure', f.context)
  await f.trigger()

  const dialog = f.document.querySelector<HTMLDialogElement>('[data-launcher-command-shortcut]')!
  const cancel = dialog.querySelector<HTMLButtonElement>('[data-command-shortcut-cancel]')!
  assert.deepEqual(calls, ['probe', 'retain', 'warning', 'release'])
  assert.deepEqual(logs, ['Command shortcut failure could not be shown.'])
  assert.equal(f.visible, true)
  assert.equal(dialog.open, true)
  assert.equal(f.document.activeElement, cancel)
  assert.match(dialog.textContent!, /could not run.*shortcut again/iu)
  assert.doesNotMatch(dialog.textContent!, /private/iu)
  assert.equal(dialog.querySelector<HTMLButtonElement>('[data-command-shortcut-run]')!.disabled, true)
  cancel.click()
  await tick()
  assert.equal(dialog.open, false)
  assert.equal(f.document.activeElement?.id, 'launcher-search')
  assert.equal(f.starts.length, 1)
  assert.equal(f.historyWrites, 0)
})
