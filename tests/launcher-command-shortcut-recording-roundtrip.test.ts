import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLauncherCommandShortcutRegistrations } from '../src/launcher-command-shortcut-registrations.ts'
import { createLauncherCommandShortcutRecording } from '../src/launcher-command-shortcut-recording.ts'
import { LauncherOverlayController } from '../src/launcher-window-controller.ts'

const request = Object.freeze({ requestId: 'a'.repeat(32), id: 'legacy', digest: 'b'.repeat(64), command: 'run', previousAccelerator: 'Command+J' })
const binding = Object.freeze({ installationId: 'legacy', command: 'run', accelerator: 'Command+J' })
const launcherOwner = Object.freeze({ role: 'launcher' as const, webContentsId: 77 })
const nextTurn = () => new Promise<void>(resolve => setImmediate(resolve))

function makeWindow(nativeEvents: string[]) {
  const state = { destroyed: false, visible: false, focused: false }
  const listeners = new Map<string, ((...args: unknown[]) => void)[]>()
  const contentsListeners = new Map<string, ((...args: unknown[]) => void)[]>()
  const window = {
    webContents: {
      id: 77,
      on(event: string, listener: (...args: unknown[]) => void) { contentsListeners.set(event, [...(contentsListeners.get(event) ?? []), listener]) },
      send() {},
    },
    on(event: string, listener: (...args: unknown[]) => void) { listeners.set(event, [...(listeners.get(event) ?? []), listener]) },
    once(event: string, listener: (...args: unknown[]) => void) {
      const wrapped = (...args: unknown[]) => { listener(...args); listeners.set(event, (listeners.get(event) ?? []).filter(item => item !== wrapped)) }
      this.on(event, wrapped)
    },
    remove(event: string, listener: (...args: unknown[]) => void) { listeners.set(event, (listeners.get(event) ?? []).filter(item => item !== listener)) },
    destroy() { state.destroyed = true; state.visible = false; for (const fn of contentsListeners.get('destroyed') ?? []) fn(); for (const fn of listeners.get('closed') ?? []) fn() },
    focus() { state.focused = true }, hide() { nativeEvents.push('hide'); state.visible = false; state.focused = false },
    isDestroyed: () => state.destroyed, isFocused: () => state.focused, isVisible: () => state.visible,
    loadURL: async () => {}, setAlwaysOnTop() {}, setBounds() {}, setVisibleOnAllWorkspaces() {},
    show() { state.visible = true; state.focused = true }, showInactive() { state.visible = true },
  }
  return { state, window }
}

function fixture(options: { rootRegistered?: boolean; commandRegistered?: boolean; failRootUnregister?: () => boolean } = {}) {
  const rootCallbacks: (() => void)[] = [], commandCallbacks: (() => void)[] = []
  const rootUnregisters: string[] = [], commandUnregisters: string[] = [], execution: string[] = []
  const nativeEvents: string[] = []
  const windows: ReturnType<typeof makeWindow>[] = []
  const root = new LauncherOverlayController({
    createWindow: () => { const entry = makeWindow(nativeEvents); windows.push(entry); return entry.window as never },
    getDisplayWorkArea: () => ({ x: 0, y: 0, width: 1200, height: 800 }),
    globalShortcut: {
      register: (_accelerator, callback) => { nativeEvents.push('root:register'); rootCallbacks.push(callback); return options.rootRegistered !== false },
      unregister: accelerator => { rootUnregisters.push(accelerator); if (options.failRootUnregister?.()) throw Error('root unregister failed') },
    },
    loadWindow: async () => {}, platform: 'darwin', registerWindow: () => {},
  })
  const commands = createLauncherCommandShortcutRegistrations({
    globalShortcut: {
      isRegistered: () => false,
      register: (_accelerator, callback) => { nativeEvents.push('commands:register'); commandCallbacks.push(callback); return options.commandRegistered !== false },
      unregister: accelerator => { commandUnregisters.push(accelerator) },
    },
    execute: async current => { execution.push(`${current.installationId}:${current.command}`) },
  })
  const timers = new Map<number, () => void>()
  let timerID = 0
  const recording = createLauncherCommandShortcutRecording({
    prepare: async () => () => true,
    isAvailable: () => true,
    pauseRoot: paused => root.setShortcutPaused(paused),
    pauseCommands: paused => commands.setPaused(paused),
    nonce: () => 'c'.repeat(32), now: () => 10_000,
    schedule: callback => { const id = ++timerID; timers.set(id, callback); return () => { timers.delete(id) } },
  })
  commands.synchronize([binding], () => true)
  const rootState = root.registerShortcut()
  const owner = {
    owner: launcherOwner,
    isCurrent: () => true,
    isVisible: () => windows[0]?.state.visible === true,
    isFocused: () => windows[0]?.state.focused === true,
    hide: () => root.hideForOwner(77),
    send: () => {},
  }
  return { root, commands, recording, owner, rootState, rootCallbacks, commandCallbacks, rootUnregisters, commandUnregisters, execution, windows, timers, nativeEvents,
    runTimer: () => { const [id, callback] = timers.entries().next().value!; timers.delete(id); callback() } }
}

test('recording pauses both real shortcut owners and completion restores fresh callbacks without changing the Root preference', async () => {
  const f = fixture()
  try {
    await f.root.show()
    const oldRoot = f.rootCallbacks[0]!, oldCommand = f.commandCallbacks[0]!
    const lease = await f.recording.begin(f.owner, request)
    assert.deepEqual(f.rootUnregisters, ['Option+Space'])
    assert.deepEqual(f.commandUnregisters, ['Command+J'])
    oldRoot(); oldCommand()
    await nextTurn()
    assert.equal(f.windows.length, 1)
    assert.equal(f.windows[0]!.state.visible, true)
    assert.deepEqual(f.execution, [])

    f.recording.end(launcherOwner, { type: 'complete', requestId: lease.requestId, nonce: lease.nonce, accelerator: 'Command+K' })
    assert.equal(f.rootCallbacks.length, 2)
    assert.equal(f.commandCallbacks.length, 2)
    oldRoot(); oldCommand()
    await nextTurn()
    assert.equal(f.windows[0]!.state.visible, true)
    assert.deepEqual(f.execution, [])

    f.commandCallbacks[1]!()
    await nextTurn()
    assert.deepEqual(f.execution, ['legacy:run'])
    f.rootCallbacks[1]!()
    await nextTurn()
    assert.equal(f.windows[0]!.state.visible, false)
  } finally {
    await f.recording.close().catch(() => {})
    await f.commands.close().catch(() => {})
    f.root.dispose()
  }
})

test('disabled Root preference stays disabled through recording; enabling during pause waits for restoration', async () => {
  const f = fixture()
  try {
    f.root.setShortcutEnabled(false)
    const callbacksAfterDisable = f.rootCallbacks.length
    await f.root.show()
    const lease = await f.recording.begin(f.owner, request)
    f.recording.end(launcherOwner, { type: 'cancel', requestId: lease.requestId, nonce: lease.nonce })
    assert.equal(f.rootCallbacks.length, callbacksAfterDisable, 'Restoration must preserve the disabled preference')
    const nextLease = await f.recording.begin(f.owner, { ...request, requestId: 'd'.repeat(32) })
    f.root.setShortcutEnabled(true)
    assert.equal(f.rootCallbacks.length, callbacksAfterDisable, 'enabling while paused does not register a shortcut')
    f.recording.end(launcherOwner, { type: 'complete', requestId: nextLease.requestId, nonce: nextLease.nonce, accelerator: 'Command+K' })
    assert.equal(f.rootCallbacks.length, callbacksAfterDisable + 1)
    f.root.setShortcutEnabled(false)
    assert.equal(f.root.getState().shortcut.status, 'unavailable')
    assert.deepEqual(f.rootUnregisters, ['Option+Space', 'Option+Space'])
  } finally {
    await f.recording.close().catch(() => {})
    await f.commands.close().catch(() => {})
    f.root.dispose()
  }
})

test('failed and borrowed registrations are not unregistered, while withheld stop acknowledgement hides Root before restoring keys', async () => {
  const f = fixture({ rootRegistered: false, commandRegistered: false })
  try {
    await f.root.show()
    const lease = await f.recording.begin(f.owner, request)
    assert.deepEqual(f.rootUnregisters, [])
    assert.deepEqual(f.commandUnregisters, [])
    f.nativeEvents.length = 0
    f.recording.stopOwner(launcherOwner, 'closed')
    assert.equal(f.timers.size, 1)
    f.runTimer()
    assert.equal(f.windows[0]!.state.visible, false)
    assert.equal(f.rootUnregisters.length, 0)
    assert.equal(f.commandUnregisters.length, 0)
    assert.deepEqual(f.nativeEvents, ['hide', 'root:register', 'commands:register'])
    assert.equal(f.timers.size, 0)
    assert.throws(() => f.recording.end(launcherOwner, { type: 'complete', requestId: lease.requestId, nonce: lease.nonce, accelerator: 'Command+K' }))
  } finally {
    await f.recording.close().catch(() => {})
    await f.commands.close().catch(() => {})
    f.root.dispose()
  }
})
