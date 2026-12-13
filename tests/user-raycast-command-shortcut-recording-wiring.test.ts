import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { runInNewContext } from 'node:vm'
import { test, type TestContext } from 'node:test'
import ts from 'typescript'
// @ts-expect-error First-party AST helper extracts actual Main callbacks without importing Electron Main.
import { rootSearchMainBindings } from '../scripts/user-raycast-root-search-proof.mjs'
import { createLauncherCommandShortcutRegistrations } from '../src/launcher-command-shortcut-registrations.ts'
import { createLauncherCommandShortcutRecording } from '../src/launcher-command-shortcut-recording.ts'
import { createLauncherCommandShortcutStore } from '../src/launcher-command-shortcut-store.ts'
import { LAUNCHER_COMMAND_SHORTCUT_SETTING, snapshotLauncherCommandShortcuts } from '../src/launcher-command-shortcuts.ts'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { LauncherOverlayController } from '../src/launcher-window-controller.ts'
import { createUserRaycastCommandShortcuts } from '../src/launcher-user-raycast-command-shortcuts.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC as RECORDING_IPC } from '../src/user-raycast-command-shortcut-recording-contract.ts'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'

const turn = () => new Promise<void>(resolve => setImmediate(resolve))
const requestFor = (id: string, digest: string, requestId = 'a'.repeat(32), previousAccelerator = 'Command+J') => Object.freeze({
  requestId, id, digest, command: 'run', previousAccelerator,
})

function expression(part: string, context: Record<string, unknown>): any {
  const code = ts.transpileModule(`(${rootSearchMainBindings(part)})`, {
    compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS },
  }).outputText
  return runInNewContext(code, context)
}

function fakeWindow(session: object, listeners: Map<string, Set<(...args: any[]) => void>>) {
  const state = { destroyed: false, visible: false, focused: false, url: 'file:///test/launcher.html' }
  const frame = { get url() { return state.url } }
  const contents = {
    id: 77, session, mainFrame: frame,
    isDestroyed: () => state.destroyed,
    getURL: () => state.url,
    on() {},
    send: (channel: string, payload: unknown) => { for (const listener of listeners.get(channel) ?? []) listener({}, payload) },
  }
  const window = {
    webContents: contents,
    on(event: string, listener: (...args: any[]) => void) { const set = listeners.get(`window:${event}`) ?? new Set(); set.add(listener); listeners.set(`window:${event}`, set) },
    once(event: string, listener: (...args: any[]) => void) {
      const wrapped = (...args: any[]) => { listeners.get(`window:${event}`)?.delete(wrapped); listener(...args) }
      window.on(event, wrapped)
    },
    remove(event: string, listener: (...args: any[]) => void) { listeners.get(`window:${event}`)?.delete(listener) },
    destroy() { state.destroyed = true; state.visible = false; for (const listener of listeners.get('window:closed') ?? []) listener(); },
    focus() { state.focused = true }, hide() { state.visible = false; state.focused = false },
    isDestroyed: () => state.destroyed, isFocused: () => state.focused, isVisible: () => state.visible,
    loadURL: async () => {}, setAlwaysOnTop() {}, setBounds() {}, setVisibleOnAllWorkspaces() {},
    show() { state.visible = true; state.focused = true }, showInactive() { state.visible = true },
  }
  return { window, contents, frame, state }
}

async function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-recording-wiring-'))
  const cleanup: Array<() => void | Promise<void>> = [() => rmSync(root, { recursive: true, force: true })]
  let closed = false
  const close = async () => {
    if (closed) return
    closed = true
    const errors: unknown[] = []
    for (const release of cleanup.reverse()) { try { await release() } catch (error) { errors.push(error) } }
    if (errors.length) throw new AggregateError(errors, 'Recording fixture cleanup failed')
  }
  t.after(close)
  const source = join(root, 'source'), marker = join(root, 'command-imported')
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'recording-wiring-fixture', title: 'Recording Wiring Fixture', commands: [
    { name: 'run', mode: 'view', title: 'Run' }, { name: 'other', mode: 'no-view', title: 'Other' },
  ] }))
  for (const command of ['run', 'other']) writeFileSync(join(source, `${command}.js`), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'must not execute')`)
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const candidate = await catalog.prepare(source, 'run'), install = await catalog.approve(candidate.digest)
  await catalog.select(install.id, candidate.digest)
  install.install.enable()
  const repository = await LauncherPersistenceRepository.open({ userDataPath: join(root, 'data'), secureStorageAvailable: false })
  cleanup.push(() => repository.close())
  await repository.updateSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, [{ installationId: install.id, command: 'run', accelerator: 'Command+J' }])
  let settingWrites = 0
  const updateSetting = repository.updateSetting.bind(repository)
  repository.updateSetting = async (...args: Parameters<typeof repository.updateSetting>) => { settingWrites++; return updateSetting(...args) }

  const commandCallbacks: (() => void)[] = [], commandUnregistered: string[] = [], effects: string[] = [], ipcHandlers = new Map<string, (...args: any[]) => any>()
  const eventListeners = new Map<string, Set<(...args: any[]) => void>>()
  const windows: ReturnType<typeof fakeWindow>[] = []
  const session = {}
  let registeredRole = 'launcher', ownerGeneration = 1, quitting = false, sourceBusy = false, guardCurrent = true
  let nonceByte = 0xcd
  let syncCommandShortcuts = () => {}
  const commandItems = new Set([`user-raycast:${install.id}:run`])
  let commandPaused = false
  const context: Record<string, unknown> = {
    BrowserWindow: { getAllWindows: () => windows.map(item => item.window) },
    launcherWindowRegistry: { roleOf: () => registeredRole },
    launcherSession: session,
    urlPolicy: { isAllowed: (role: string, url: string) => role === 'launcher' && url.startsWith('file:///test/') },
    get launcherOwnerGeneration() { return ownerGeneration },
    get quitting() { return quitting },
    process: { platform: 'darwin' },
    trustedRaycastDenyEffectsProofEnabled: false,
    launcherProofMode: { installedFirstUse: false },
    userRaycast: {},
    userRaycastSelection: undefined,
    commandShortcutRecordingIndexRevision: {},
    get userRaycastSourceBusy() { return sourceBusy },
    commandShortcutItemIds: commandItems,
    repository,
    snapshotLauncherCommandShortcuts,
    LAUNCHER_COMMAND_SHORTCUT_SETTING,
    createLauncherCommandShortcutRecording,
    randomBytes: () => Buffer.alloc(16, nonceByte++),
    Date,
    setTimeout,
    clearTimeout,
    appendLog: () => {},
    USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC: RECORDING_IPC,
    nextController: undefined,
  }

  const settingsOps = { run: async (operation: () => Promise<void>) => await operation(), signal: () => new AbortController().signal, changed: () => syncCommandShortcuts() }
  const shortcuts = createLauncherCommandShortcutStore(repository, settingsOps)
  let selection!: UserRaycastInstallSelection
  const available = expression('shortcut-available', context) as () => boolean
  context.commandShortcutsAvailable = available
  let rootCallbacks: (() => void)[] = [], rootUnregistered: string[] = []
  const controller = new LauncherOverlayController({
    createWindow: () => { const entry = fakeWindow(session, eventListeners); windows.push(entry); return entry.window as never },
    getDisplayWorkArea: () => ({ x: 0, y: 0, width: 1100, height: 800 }),
    globalShortcut: {
      register: (_key, callback) => { rootCallbacks.push(callback); return true },
      unregister: key => { rootUnregistered.push(key) },
    },
    loadWindow: async () => {}, platform: 'darwin', registerWindow: () => {},
  })
  cleanup.push(() => controller.dispose())
  context.nextController = {
    setShortcutPaused: (paused: boolean) => { effects.push(`root:${paused}`); controller.setShortcutPaused(paused) },
    hideForOwner: (webContentsId: number) => controller.hideForOwner(webContentsId),
  }
  controller.registerShortcut()
  await controller.show()

  const selectionOpts = {
    catalog, blocked: () => false, close: async () => { effects.push('selection-close') }, commandShortcuts: shortcuts,
    onBusy: () => syncCommandShortcuts(), onIdle: () => syncCommandShortcuts(),
  }
  selection = new UserRaycastInstallSelection(selectionOpts)
  context.userRaycastSelection = selection
  const registrationsContext = {
    globalShortcut: {
      isRegistered: () => false,
      register: (_key: string, callback: () => void) => { commandCallbacks.push(callback); return true },
      unregister: (key: string) => { commandUnregistered.push(key) },
    },
    execute: async () => { effects.push('registered-command-run') },
  }
  // The registry above must use Main's real availability predicate, which is independent of pause state.
  const actualRegistry = createLauncherCommandShortcutRegistrations({
    globalShortcut: registrationsContext.globalShortcut,
    execute: registrationsContext.execute,
  })
  cleanup.push(() => actualRegistry.close())
  context.commandShortcutRegistrations = {
    synchronize: (...args: Parameters<typeof actualRegistry.synchronize>) => actualRegistry.synchronize(...args),
    states: () => actualRegistry.states(),
    setPaused: (paused: boolean) => { commandPaused = paused; effects.push(`commands:${paused}`); actualRegistry.setPaused(paused) },
  }
  context.commandShortcutRecording = undefined
  context.commandShortcutIntents = undefined
  const recording = expression('recording-factory', context)
  cleanup.push(() => recording.close())
  context.commandShortcutRecording = recording
  syncCommandShortcuts = expression('shortcut-sync', context) as () => void
  syncCommandShortcuts()

  const captureOwner = expression('recording-owner', context)
  context.captureCommandShortcutRecordingOwner = captureOwner
  const begin = expression('recording-begin', context)
  const end = expression('recording-end', context)
  const ack = expression('recording-ack', context)
  const disposed = expression('recording-disposed', context)
  const ipcDispose = registerUserRaycastIpcHandlers({
    guard: { assert: () => { if (!guardCurrent) throw Error('owner lost'); return { role: 'launcher', webContentsId: 77 } } },
    ipcMain: { handle: (channel: string, handler: (...args: any[]) => any) => { ipcHandlers.set(channel, handler) }, removeHandler: (channel: string) => { ipcHandlers.delete(channel) } },
    getState: async () => await selection.state(),
    choose: async () => undefined, sourcePrepare: async () => { throw Error('unused') }, sourceBuild: async () => await selection.state(),
    approve: async () => await selection.state(), mutate: async () => await selection.state(), open: async () => {}, send: () => {}, close: async () => {},
    commandShortcutRecordingBegin: begin,
    commandShortcutRecordingEnd: end,
    commandShortcutRecordingAck: ack,
    commandShortcutRecordingDisposed: disposed,
  } as any)
  cleanup.push(ipcDispose)
  const bridge = createLauncherPreloadBridge({
    invoke: async (channel, argument) => {
      const handler = ipcHandlers.get(channel)
      if (!handler) throw Error('No fake IPC handler')
      return await handler({ sender: windows[0]!.contents }, ...(argument === undefined ? [] : [argument]))
    },
    on: (channel, listener) => { const set = eventListeners.get(channel) ?? new Set(); set.add(listener); eventListeners.set(channel, set) },
    removeListener: (channel, listener) => { eventListeners.get(channel)?.delete(listener) },
  })
  const rootBaseline = rootCallbacks.length, commandBaseline = commandCallbacks.length
  const commandStoreBefore = repository.getSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, [])

  return {
    root, install, candidate, marker, repository, selection, bridge, recording, controller, effects,
    rootCallbacks, commandCallbacks, rootUnregistered, commandUnregistered, commandPaused: () => commandPaused,
    available,
    settingWrites: () => settingWrites, commandStoreBefore, rootBaseline, commandBaseline, windows,
    disposed,
    syncCommandShortcuts, close,
  }
}

test('preload begin and complete pause real selected backend owners without saving until explicit selection update', async t => {
  const f = await fixture(t)
  const stopMessages: unknown[] = [], detach = f.bridge.onUserRaycastCommandShortcutRecordingView(message => stopMessages.push(message))
  try {
    const status = await f.selection.state()
    assert.equal(status.enabled, true, 'the enabled fixture is eligible for its seeded command availability')
    assert.equal(status.selectedId, f.install.id)
    const oldRoot = f.rootCallbacks[0]!, oldCommand = f.commandCallbacks[0]!
    const lease = await f.bridge.userRaycastCommandShortcutRecordingBegin(requestFor(f.install.id, f.candidate.digest))
    assert.equal(f.controller.getState().shortcut.status, 'unavailable')
    assert.equal(f.commandPaused(), true)
    oldRoot(); oldCommand(); await turn()
    assert.equal(f.windows[0]!.state.visible, true)
    assert.equal(f.effects.includes('registered-command-run'), false)
    assert.equal(f.settingWrites(), 0)
    assert.equal(existsSync(f.marker), false)

    await f.bridge.userRaycastCommandShortcutRecordingEnd({ type: 'complete', requestId: lease.requestId, nonce: lease.nonce, accelerator: 'Command+K' })
    assert.equal(f.commandPaused(), false)
    assert.equal(f.rootCallbacks.length, f.rootBaseline + 1)
    assert.equal(f.commandCallbacks.length, f.commandBaseline + 1)
    assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, []), f.commandStoreBefore)
    assert.equal(f.settingWrites(), 0, 'recording completion does not persist a choice')
    oldRoot(); oldCommand(); await turn()
    assert.equal(f.effects.includes('registered-command-run'), false)

    await f.selection.updateCommandShortcut({ id: f.install.id, digest: f.candidate.digest, command: 'run', accelerator: 'Command+K', previousAccelerator: 'Command+J' }, () => true)
    assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, []), [{ installationId: f.install.id, command: 'run', accelerator: 'Command+K' }])
    assert.equal(f.settingWrites(), 1, 'only the explicit save writes the shortcut setting')
    assert.equal(f.effects.includes('selection-close'), false)
    assert.equal(existsSync(f.marker), false)
    assert.deepEqual(stopMessages, [])
  } finally { detach(); await f.close() }
})

test('selection busy epoch stops an active recording, forwards stop, rejects stale completion, and restores only after matching ACK', async t => {
  const f = await fixture(t), messages: any[] = [], detach = f.bridge.onUserRaycastCommandShortcutRecordingView(message => messages.push(message))
  try {
    const lease = await f.bridge.userRaycastCommandShortcutRecordingBegin(requestFor(f.install.id, f.candidate.digest))
    const mutation = f.selection.updateCommandShortcut({ id: f.install.id, digest: f.candidate.digest, command: 'run', accelerator: 'Command+K', previousAccelerator: 'Command+J' }, () => true)
    await mutation
    assert.equal(messages.length, 1)
    assert.deepEqual(messages[0], { type: 'stop', requestId: lease.requestId, nonce: lease.nonce, reason: 'changed' })
    assert.equal(f.commandPaused(), true)
    f.rootCallbacks[0]!()
    await turn()
    assert.equal(f.windows[0]!.state.visible, true, 'a captured Root callback is inert during a busy-epoch stop')
    await assert.rejects(f.bridge.userRaycastCommandShortcutRecordingEnd({ type: 'complete', requestId: lease.requestId, nonce: lease.nonce, accelerator: 'Command+L' }), /could not be ended/u)
    assert.equal(f.commandPaused(), true, 'stale completion cannot restore either owner')
    await f.bridge.userRaycastCommandShortcutRecordingAck({ requestId: lease.requestId, nonce: lease.nonce })
    assert.equal(f.commandPaused(), false)
    assert.equal(f.controller.getState().shortcut.status, 'registered')
    assert.ok(f.commandCallbacks.length >= f.commandBaseline + 1)
  } finally { detach(); await f.close() }
})

test('document replacement restores an abandoned lease and an old nonce cannot affect its replacement', async t => {
  const f = await fixture(t)
  try {
    const old = await f.bridge.userRaycastCommandShortcutRecordingBegin(requestFor(f.install.id, f.candidate.digest))
    f.windows[0]!.state.url = 'file:///test/replaced.html'
    f.disposed()
    assert.equal(f.commandPaused(), false)
    assert.equal(f.available(), true)
    assert.equal(f.windows[0]!.state.visible, false, 'stale captured window is hidden before restoring shortcuts')
    await f.controller.show()
    f.windows[0]!.state.url = 'file:///test/new-document.html'
    const current = await f.bridge.userRaycastCommandShortcutRecordingBegin(requestFor(f.install.id, f.candidate.digest, 'd'.repeat(32)))
    assert.notEqual(current.nonce, old.nonce)
    assert.equal(f.commandPaused(), true)
    await assert.rejects(f.bridge.userRaycastCommandShortcutRecordingAck({ requestId: old.requestId, nonce: old.nonce }), /acknowledgement could not be confirmed/u)
    assert.equal(f.commandPaused(), true)
    await f.bridge.userRaycastCommandShortcutRecordingEnd({ type: 'cancel', requestId: current.requestId, nonce: current.nonce })
    assert.equal(f.commandPaused(), false)
  } finally { await f.close() }
})

test('DOM recording crosses the actual Main and restricted bridge, then saves only after explicit confirmation', { timeout: 20_000 }, async t => {
  const f = await fixture(t)
  const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
  const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true }), { document } = dom.window
  const saved = Promise.withResolvers<void>()
  const editor = createUserRaycastCommandShortcuts(document, async request => {
    await f.selection.updateCommandShortcut(request, () => true)
    editor.update(await f.selection.state(), false)
    saved.resolve()
  }, () => {}, { recording: f.bridge })
  t.after(() => { editor.dispose(); dom.window.close() })
  document.body.append(editor.element); editor.update(await f.selection.state(), false)
  const button = (text: string) => [...document.querySelectorAll('button')].find(node => node.textContent === text) as HTMLButtonElement
  const input = document.querySelector('input') as HTMLInputElement
  button('Record Shortcut').click(); await turn(); await turn()
  assert.equal(f.commandPaused(), true)
  assert.equal(f.controller.getState().shortcut.status, 'unavailable')
  const key = (type: string, key: string, code: string, metaKey = false) => document.activeElement!.dispatchEvent(new dom.window.KeyboardEvent(type, { key, code, metaKey, bubbles: true, cancelable: true }))
  key('keydown', 'k', 'KeyK', true); key('keyup', 'k', 'KeyK', true)
  assert.equal(f.commandPaused(), true, 'recording retains both pauses while a modifier is held')
  key('keyup', 'Meta', 'MetaLeft'); await turn(); await turn()
  assert.equal(f.commandPaused(), false)
  assert.equal(f.controller.getState().shortcut.status, 'registered')
  assert.equal(input.value, 'Command+K')
  assert.equal(f.settingWrites(), 0)
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, []), f.commandStoreBefore)
  button('Save Shortcut').click(); await saved.promise
  assert.equal(f.settingWrites(), 1)
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, []), [{ installationId: f.install.id, command: 'run', accelerator: 'Command+K' }])
  assert.equal(existsSync(f.marker), false)
})
