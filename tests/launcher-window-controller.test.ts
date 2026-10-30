import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TrustedRaycastOrigin } from '../src/trusted-raycast-native.ts'
import type { Rectangle } from 'electron'
import { LAUNCHER_WINDOW_IPC_CHANNELS } from '../src/launcher-window-contract.ts'
import { createLauncherOsExtensions, type LauncherOsEffects } from '../src/launcher-os-extensions.ts'
import type { LauncherActionRecord, LauncherInternalResultItem } from '../src/launcher-actions.ts'
import {
  LauncherOverlayController,
  resolveLauncherBounds,
  resolveLauncherDisplayWorkArea,
  resolveLauncherShortcut,
} from '../src/launcher-window-controller.ts'

type Listener = (...args: any[]) => void

class FakeWebContents {
  readonly id = 77
  readonly sent: string[] = []
  private readonly listeners = new Map<string, Listener[]>()
  on(event: string, listener: Listener): void {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), listener])
  }
  emit(event: string, ...args: any[]): void {
    for (const listener of this.listeners.get(event) ?? []) listener(...args)
  }
  send(channel: string): void { this.sent.push(channel) }
}

class FakeWindow {
  readonly webContents = new FakeWebContents()
  bounds: Rectangle | undefined
  destroyed = false
  focused = false
  visible = false
  destroyedCount = 0
  focusCount = 0
  hideCount = 0
  loadCount = 0
  showCount = 0
  showInactiveCount = 0
  alwaysOnTop = false
  allWorkspaces = false
  private readonly listeners = new Map<string, Listener[]>()
  load: () => Promise<void> = async () => {}
  on(event: string, listener: Listener): void {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), listener])
  }
  once(event: string, listener: Listener): void {
    const wrapped = (...args: any[]): void => {
      this.remove(event, wrapped)
      listener(...args)
    }
    this.on(event, wrapped)
  }
  remove(event: string, listener: Listener): void {
    this.listeners.set(event, (this.listeners.get(event) ?? []).filter(current => current !== listener))
  }
  emit(event: string, ...args: any[]): void {
    for (const listener of [...(this.listeners.get(event) ?? [])]) listener(...args)
  }
  destroy(): void {
    this.destroyedCount += 1
    this.destroyed = true
    this.visible = false
    this.webContents.emit('destroyed')
    this.emit('closed')
  }
  focus(): void { this.focusCount += 1; this.focused = true }
  hide(): void { this.hideCount += 1; this.visible = false; this.focused = false }
  isDestroyed(): boolean { return this.destroyed }
  isFocused(): boolean { return this.focused }
  isVisible(): boolean { return this.visible }
  loadURL(_url: string): Promise<void> { this.loadCount += 1; return this.load() }
  setAlwaysOnTop(value: boolean): void { this.alwaysOnTop = value }
  setBounds(value: Rectangle): void { this.bounds = value }
  setVisibleOnAllWorkspaces(value: boolean): void { this.allWorkspaces = value }
  show(): void { this.showCount += 1; this.visible = true }
  showInactive(): void { this.showInactiveCount += 1; this.visible = true }
}

function actionRecord(item: LauncherInternalResultItem): LauncherActionRecord {
  return Object.freeze({
    actionId: 'launcher-action:test',
    argument: item.defaultAction.argument,
    expiresAt: Date.now() + 30_000,
    handlerKey: item.defaultAction.handlerKey,
    hideWindowAfterInvocation: item.defaultAction.hideWindowAfterInvocation === true,
    owner: { role: 'launcher' as const, webContentsId: 77 },
    requiresConfirmation: item.defaultAction.requiresConfirmation === true,
    resultSetId: 'launcher-results:1',
    sourceExtension: item.sourceExtension,
  })
}

function setup(
  platform: NodeJS.Platform = 'linux',
  configure?: (window: FakeWindow) => void,
  onWindowCleared?: (window: { webContents: { id: number } }, webContentsId: number) => void,
  showInactive = false,
  beforeShow?: () => Promise<void>,
  onWindowHidden?: (window: { webContents: { id: number } }, webContentsId: number) => void,
) {
  const windows: FakeWindow[] = []
  const registered: FakeWindow[] = []
  const callbacks: (() => void)[] = []
  const unregistered: string[] = []
  let registerResult = true
  let focusAppCount = 0
  const workArea = { x: 100, y: 50, width: 1440, height: 900 }
  const controller = new LauncherOverlayController({
    createWindow: () => {
      const window = new FakeWindow()
      configure?.(window)
      windows.push(window)
      return window
    },
    getDisplayWorkArea: () => workArea,
    focusApp: () => { focusAppCount += 1 },
    globalShortcut: {
      register: (_accelerator, callback) => {
        if (!registerResult) return false
        callbacks.push(callback)
        return true
      },
      unregister: accelerator => { unregistered.push(accelerator) },
    },
    loadWindow: window => window.loadURL('file:///launcher.html'),
    ...(onWindowCleared === undefined ? {} : { onWindowCleared }),
    ...(onWindowHidden === undefined ? {} : { onWindowHidden }),
    ...(beforeShow === undefined ? {} : { beforeShow }),
    platform,
    showInactive,
    registerWindow: (_role, window) => { registered.push(window as FakeWindow); return () => {} },
  })
  return {
    callbacks,
    controller,
    focusAppCount: () => focusAppCount,
    registered,
    setRegisterResult: (value: boolean) => { registerResult = value },
    unregistered,
    windows,
  }
}

test('only the live launcher reports hiding, using its captured web contents owner', async () => {
  const hidden: number[] = []
  const result = setup('darwin', undefined, undefined, false, undefined, (_window, id) => { hidden.push(id) })
  try {
    const old = await result.controller.prepare() as FakeWindow
    old.emit('hide'); assert.deepEqual(hidden, [77])
    old.destroy()
    const current = await result.controller.prepare() as FakeWindow
    Object.defineProperty(old, 'webContents', { get: () => { throw Error('retired native getter') } })
    assert.doesNotThrow(() => old.emit('hide'))
    current.emit('hide')
    assert.deepEqual(hidden, [77, 77])
  } finally { result.controller.dispose() }
})

test('destroyed launcher cleanup retains its captured owner without native getters', async () => {
  const cleared:number[]=[]
  const result=setup('darwin',undefined,(_window,webContentsId)=>{cleared.push(webContentsId)})
  try {
    const window=await result.controller.prepare() as FakeWindow,contents=window.webContents
    Object.defineProperty(window,'webContents',{get:()=>{if(window.destroyed)throw Error('Object has been destroyed');return contents}})
    window.destroyed=true
    assert.doesNotThrow(()=>window.emit('closed'))
    assert.doesNotThrow(()=>contents.emit('destroyed'))
    assert.deepEqual(cleared,[77])
    const replacement=await result.controller.prepare() as FakeWindow
    assert.notEqual(replacement,window)
  } finally {result.controller.dispose()}
})

test('showing a command host can preserve its active view instead of resetting search', async () => {
  const result=setup('darwin')
  try {
    await result.controller.show()
    const window=result.windows[0]!
    window.webContents.sent.length=0
    await result.controller.show(()=>true,{focusSearch:false})
    assert.equal(window.visible,true)
    assert.equal(window.focused,true)
    assert.equal(window.webContents.sent.includes(LAUNCHER_WINDOW_IPC_CHANNELS.focusSearch),false)
    await result.controller.show()
    assert.equal(window.webContents.sent.includes(LAUNCHER_WINDOW_IPC_CHANNELS.focusSearch),true)
  } finally {result.controller.dispose()}
})

test('prepare creates, loads, registers, and reuses one hidden launcher window without opening it', async () => {
  let beforeShowCount = 0
  const result = setup('darwin', undefined, undefined, false, async () => { beforeShowCount++ })
  try {
    const prepared = await result.controller.prepare()
    assert.ok(prepared)
    const window = prepared as FakeWindow
    assert.equal(result.windows.length, 1)
    assert.equal(window, result.windows[0])
    assert.equal(result.registered.length, 1)
    assert.equal(result.registered[0], window)
    assert.equal(window.loadCount, 1)
    assert.equal(window.visible, false)
    assert.equal(window.focused, false)
    assert.equal(window.showCount, 0)
    assert.equal(window.focusCount, 0)
    assert.equal(window.webContents.sent.includes(LAUNCHER_WINDOW_IPC_CHANNELS.focusSearch), false)
    assert.equal(beforeShowCount, 0)
    assert.equal(result.focusAppCount(), 0)

    assert.equal(await result.controller.prepare(), window)
    assert.equal(result.windows.length, 1)
    assert.equal(result.registered.length, 1)
    assert.equal(window.loadCount, 1)
  } finally { result.controller.dispose() }
})

test('prepare on an already visible launcher preserves its focus and sends no open signals', async () => {
  let beforeShowCount = 0
  const result = setup('darwin', undefined, undefined, false, async () => { beforeShowCount++ })
  try {
    await result.controller.show()
    const window = result.windows[0]!, sent = [...window.webContents.sent]
    const focused = window.focused, visible = window.visible, focusCount = window.focusCount
    const beforeShowBeforePrepare = beforeShowCount, focusAppBeforePrepare = result.focusAppCount()

    assert.equal(await result.controller.prepare(), window)
    assert.equal(window.visible, visible)
    assert.equal(window.focused, focused)
    assert.equal(window.focusCount, focusCount)
    assert.deepEqual(window.webContents.sent, sent)
    assert.equal(beforeShowCount, beforeShowBeforePrepare)
    assert.equal(result.focusAppCount(), focusAppBeforePrepare)
    assert.equal(result.windows.length, 1)
  } finally { result.controller.dispose() }
})

test('prepare does not create a window when its caller is already obsolete', async () => {
  const result = setup()
  try {
    assert.equal(await result.controller.prepare(() => false), undefined)
    assert.equal(result.windows.length, 0)
    assert.equal(result.registered.length, 0)
  } finally { result.controller.dispose() }
})

test('prepare returns undefined when its caller becomes obsolete during document load', async () => {
  const load = Promise.withResolvers<void>()
  const result = setup('darwin', window => { window.load = () => load.promise })
  let current = true
  const preparing = result.controller.prepare(() => current)
  try {
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(result.windows.length, 1)
    assert.equal(result.windows[0]?.loadCount, 1)
    current = false
    load.resolve()
    assert.equal(await preparing, undefined)
    assert.equal(result.windows[0]?.showCount, 0)
    assert.equal(result.windows[0]?.focusCount, 0)
    assert.equal(result.focusAppCount(), 0)
  } finally { load.resolve(); await preparing.catch(() => {}); result.controller.dispose() }
})

test('hide while prepare is loading invalidates the prepared result without showing it', async () => {
  const load = Promise.withResolvers<void>()
  const result = setup('darwin', window => { window.load = () => load.promise })
  const preparing = result.controller.prepare()
  try {
    await new Promise<void>(resolve => setImmediate(resolve))
    const window = result.windows[0]!
    result.controller.hide()
    load.resolve()
    assert.equal(await preparing, undefined)
    assert.equal(window.visible, false)
    assert.equal(window.showCount, 0)
    assert.equal(window.focusCount, 0)
  } finally { load.resolve(); await preparing.catch(() => {}); result.controller.dispose() }
})

test('concurrent prepares share one loaded and registered hidden window', async () => {
  const load = Promise.withResolvers<void>()
  const result = setup('linux', window => { window.load = () => load.promise })
  const first = result.controller.prepare(), second = result.controller.prepare()
  try {
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(result.windows.length, 1)
    assert.equal(result.registered.length, 1)
    load.resolve()
    const [left, right] = await Promise.all([first, second])
    assert.equal(left, result.windows[0])
    assert.equal(right, left)
    assert.equal(result.windows[0]?.showCount, 0)
    assert.equal(result.windows[0]?.focusCount, 0)
  } finally { load.resolve(); await Promise.all([first.catch(() => {}), second.catch(() => {})]); result.controller.dispose() }
})

test('destroying or disposing a launcher during prepare rejects without creating a replacement', async t => {
  for (const action of ['close', 'dispose'] as const) await t.test(action, async () => {
    const load = Promise.withResolvers<void>()
    const result = setup('linux', window => { window.load = () => load.promise })
    const preparing = result.controller.prepare()
    try {
      await new Promise<void>(resolve => setImmediate(resolve))
      const window = result.windows[0]!
      if (action === 'close') window.destroy()
      else result.controller.dispose()
      await assert.rejects(preparing, /destroyed|disposed|unavailable/i)
      assert.equal(result.windows.length, 1)
      assert.equal(result.registered.length, 1)
      assert.equal(window.showCount, 0)
    } finally { load.resolve(); await preparing.catch(() => {}); result.controller.dispose() }
  })
})

test('prepare rejects a failed load and a later retry creates one replacement window', async () => {
  let attempts = 0
  const result = setup('linux', window => {
    window.load = async () => { attempts++; if (attempts === 1) throw new Error('Fixture load failure') }
  })
  try {
    await assert.rejects(result.controller.prepare(), /Fixture load failure/)
    assert.equal(result.windows.length, 1)
    assert.equal(result.windows[0]?.destroyed, true)
    const retry = await result.controller.prepare()
    assert.ok(retry)
    assert.equal(result.windows.length, 2)
    assert.equal(result.registered.length, 2)
    assert.equal(retry, result.windows[1])
    assert.equal(retry.isVisible(), false)
    assert.equal(retry.isFocused(), false)
    assert.equal(attempts, 2)
  } finally { result.controller.dispose() }
})

test('main-frame navigation revokes document ownership without discarding the reusable window', async () => {
  const revoked: number[] = []
  const result = setup('linux', undefined, window => { revoked.push(window.webContents.id) })
  try {
    await result.controller.show()
    const window = result.windows[0]!
    window.webContents.emit('did-start-navigation', {}, 'file:///launcher.html', false, false)
    window.webContents.emit('did-start-navigation', {}, 'file:///launcher.html#same', true, true)
    assert.deepEqual(revoked, [])
    window.webContents.emit('did-start-navigation', {}, 'file:///launcher.html', false, true)
    assert.deepEqual(revoked, [window.webContents.id])
    await result.controller.show()
    assert.equal(result.windows.length, 1)
    assert.equal(window.destroyed, false)
  } finally { result.controller.dispose() }
})

test('every opening captures its current originating app before focus changes', async () => {
  const origin = new TrustedRaycastOrigin()
  let frontmost = 'B'
  let captures = 0
  const result = setup('darwin', window => {
    window.focus = () => { FakeWindow.prototype.focus.call(window); frontmost = 'TockTeam' }
  }, undefined, false, async () => {
    captures++
    await origin.capture(async () => ({ name: frontmost, capturedAt: Date.now() }))
  })
  try {
    await result.controller.show()
    assert.equal(origin.current?.name, 'B')
    await result.controller.show()
    assert.equal(captures, 1, 'showing an already-focused window preserves the current opening')
    result.controller.hide(); origin.clear()
    frontmost = 'C'
    await result.controller.toggle()
    assert.equal(origin.current?.name, 'C', 'switching applications while hidden changes the next native target')
    assert.equal(frontmost, 'TockTeam')
  } finally { result.controller.dispose() }
})

test('hiding during a pending before-show capture cannot reopen the launcher', async () => {
  const gate = Promise.withResolvers<void>()
  let entered = false
  const result = setup('darwin', undefined, undefined, false, async () => { entered = true; await gate.promise })
  const showing = result.controller.show()
  try {
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(entered, true)
    result.controller.hide()
    gate.resolve(); await showing
    assert.equal(result.controller.getState().visible, false)
    assert.equal(result.focusAppCount(), 0)
  } finally { gate.resolve(); await showing; result.controller.dispose() }
})

test('launcher shortcut and geometry use the platform contract', () => {
  assert.equal(resolveLauncherShortcut('darwin'), 'Option+Space')
  assert.equal(resolveLauncherShortcut('linux'), 'Alt+Space')
  assert.equal(resolveLauncherShortcut('win32'), 'Alt+Space')
  assert.deepEqual(resolveLauncherBounds({ x: 100, y: 50, width: 1440, height: 900 }), {
    height: 475,
    width: 750,
    x: 445,
    y: 158,
  })
  assert.deepEqual(resolveLauncherBounds({ x: -20, y: -10, width: 40, height: 20 }), {
    height: 1,
    width: 8,
    x: -4,
    y: 6,
  })
})

test('smoke placement prefers a connected non-primary display with a safe cursor-display fallback', () => {
  const primary = { x: 0, y: 0, width: 1440, height: 900 }
  const extended = { x: 1440, y: 0, width: 1920, height: 1080 }
  const displays = [{ id: 1, workArea: primary }, { id: 2, workArea: extended }]
  assert.deepEqual(resolveLauncherDisplayWorkArea(displays, 1, primary, true), extended)
  assert.deepEqual(resolveLauncherDisplayWorkArea(displays.slice(0, 1), 1, primary, true), primary)
  assert.throws(() => resolveLauncherDisplayWorkArea(displays.slice(0, 1), 1, primary, true, true), /requires a connected extended display/)
  assert.deepEqual(resolveLauncherDisplayWorkArea(displays, 1, primary, false), primary)
})

test('macOS activates the app before showing the launcher', async () => {
  const mac = setup('darwin')
  await mac.controller.show()
  assert.equal(mac.focusAppCount(), 1)
  const linux = setup('linux')
  await linux.controller.show()
  assert.equal(linux.focusAppCount(), 0)
})

test('bounded visual proof can show without activating or focusing the app', async () => {
  const result = setup('darwin', undefined, undefined, true)
  await result.controller.show()
  assert.equal(result.focusAppCount(), 0)
  assert.equal(result.windows[0]?.showCount, 0)
  assert.equal(result.windows[0]?.focusCount, 0)
  assert.equal(result.windows[0]?.showInactiveCount, 1)
})

test('bounded visual proof fails closed without inactive window support', async () => {
  const result = setup('darwin', window => { window.showInactive = undefined as never }, undefined, true)
  await assert.rejects(() => result.controller.show(), /requires showInactive support/u)
  assert.equal(result.focusAppCount(), 0)
  assert.equal(result.windows[0]?.showCount, 0)
  assert.equal(result.windows[0]?.focusCount, 0)
})

test('launcher lazily creates and reuses one focused, rebound window', async () => {
  const setupResult = setup()
  assert.equal(setupResult.controller.registerShortcut().status, 'registered')
  await Promise.all([setupResult.controller.show(), setupResult.controller.show()])
  assert.equal(setupResult.windows.length, 1)
  assert.equal(setupResult.windows[0]?.loadCount, 1)
  assert.deepEqual(setupResult.windows[0]?.bounds, { height: 475, width: 750, x: 445, y: 158 })
  assert.equal(setupResult.windows[0]?.showCount, 2)
  assert.equal(setupResult.windows[0]?.focusCount, 2)
  assert.deepEqual(setupResult.windows[0]?.webContents.sent, [
    LAUNCHER_WINDOW_IPC_CHANNELS.focusSearch,
    LAUNCHER_WINDOW_IPC_CHANNELS.focusSearch,
  ])
  await setupResult.controller.show()
  assert.equal(setupResult.windows[0]?.loadCount, 1)

  setupResult.controller.hide()
  assert.equal(setupResult.windows[0]?.visible, false)
  setupResult.callbacks[0]?.()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(setupResult.windows[0]?.visible, true)
  setupResult.callbacks[0]?.()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(setupResult.windows[0]?.visible, false)
})

test('concurrent shows wait for the shared load and reject together when it fails', async () => {
  let failLoad: ((error: Error) => void) | undefined
  const result = setup('linux', window => {
    window.load = () => new Promise<void>((_resolve, reject) => { failLoad = reject })
  })
  const first = result.controller.show()
  const second = result.controller.show()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(result.windows[0]?.showCount, 0)
  failLoad?.(new Error('deferred load failed'))
  const settled = await Promise.allSettled([first, second])
  assert.deepEqual(settled.map(entry => entry.status), ['rejected', 'rejected'])
  assert.equal(result.windows[0]?.destroyed, true)
})

test('concurrent toggles preserve both intents while the launcher loads', async () => {
  let release: (() => void) | undefined
  const result = setup('linux', window => {
    window.load = () => new Promise<void>(resolve => { release = resolve })
  })
  const first = result.controller.toggle()
  const second = result.controller.toggle()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(result.windows[0]?.showCount, 0)
  release?.()
  await Promise.all([first, second])
  assert.equal(result.windows[0]?.showCount, 1)
  assert.equal(result.windows[0]?.hideCount, 1)
  assert.equal(result.windows[0]?.visible, false)
})

test('renderer owns Escape while the controller still hides on blur', async () => {
  const { controller, windows } = setup()
  await controller.show()
  const window = windows[0]!
  window.webContents.emit('before-input-event', { preventDefault: () => {} }, { type: 'keyUp', key: 'Escape' })
  assert.equal(window.visible, true)
  window.webContents.emit('before-input-event', { preventDefault: () => {}, }, { type: 'keyDown', key: 'Enter' })
  assert.equal(window.visible, true)
  let prevented = 0
  window.webContents.emit('before-input-event', { preventDefault: () => { prevented += 1 } }, { type: 'rawKeyDown', key: 'Escape' })
  assert.equal(prevented, 0)
  assert.equal(window.visible, true)
  await controller.show()
  window.emit('blur')
  assert.equal(window.visible, false)
})

test('window clear aborts an OS confirmation before renderer ownership is revoked', async () => {
  let release!: (value: boolean) => void
  let confirmationSignal: AbortSignal | undefined
  const effects: LauncherOsEffects = {
    confirmPrivilegedAction: async (_prompt, signal) => {
      confirmationSignal = signal
      return await new Promise<boolean>(resolve => { release = resolve })
    },
    invokeSystemCommand: async () => { throw new Error('must not run') },
    invokeUeliCommand: async () => undefined,
    openControlPanelItem: async () => undefined,
    openSystemSetting: async () => undefined,
    toggleAppearance: async () => undefined,
  }
  const provider = createLauncherOsExtensions({
    effects,
    enabledExtensionIds: () => ['SystemCommands'],
    getSetting: <T>(_key: string, fallback: T) => fallback,
    linuxTrashCapability: { atomic: true, empty: async () => undefined },
    platform: 'Linux',
    scanControlPanelItems: async () => [],
  })
  const result = setup('linux', undefined, () => { provider.invalidate() })
  await result.controller.show()
  const item = (await provider.loadIndexedItems()).find(candidate => candidate.name === 'Empty Trash')!
  const pending = provider.executeAction(actionRecord(item))
  await new Promise(resolve => setImmediate(resolve))
  result.windows[0]!.webContents.emit('render-process-gone')
  assert.equal(confirmationSignal?.aborted, true)
  release(true)
  await assert.rejects(pending, /stale|canceled/i)
  await provider.waitForIdle()
  await provider.close()
})

test('renderer cleanup notifies the action owner exactly once', async () => {
  const cleared: number[] = []
  const result = setup('linux', undefined, window => { cleared.push(window.webContents.id) })
  await result.controller.show()
  result.windows[0]!.webContents.emit('render-process-gone')
  assert.deepEqual(cleared, [result.windows[0]!.webContents.id])
  result.windows[0]!.emit('closed')
  assert.deepEqual(cleared, [result.windows[0]!.webContents.id])
})

test('failed load or renderer death destroys ownership and allows retry', async () => {
  const failure = setup('linux', window => {
    window.load = async () => { throw new Error('load failed') }
  })
  await assert.rejects(() => failure.controller.show(), /load failed/u)
  assert.equal(failure.windows[0]?.destroyed, true)

  const retry = setup()
  await retry.controller.show()
  const first = retry.windows[0]!
  first.webContents.emit('render-process-gone')
  assert.equal(first.destroyed, true)
  await retry.controller.show()
  assert.equal(retry.windows.length, 2)
})

test('renderer failure and disposal reject an in-flight load and destroy only launcher ownership', async () => {
  let release: (() => void) | undefined
  const result = setup('linux', window => {
    window.load = () => new Promise<void>(resolve => { release = resolve })
  })
  const pending = result.controller.show()
  const window = result.windows[0]!
  window.webContents.emit('render-process-gone')
  await assert.rejects(pending, /destroyed while loading/u)
  assert.equal(window.destroyed, true)
  release?.()

  let releaseOnDispose: (() => void) | undefined
  const disposed = setup('linux', window => {
    window.load = () => new Promise<void>(resolve => { releaseOnDispose = resolve })
  })
  const pendingDispose = disposed.controller.show()
  const disposedWindow = disposed.windows[0]!
  disposed.controller.dispose()
  await assert.rejects(pendingDispose, /disposed|destroyed while loading/u)
  assert.equal(disposedWindow.destroyed, true)
  releaseOnDispose?.()
})

test('blur observers run with a captured owner when hiding on blur is disabled', async () => {
  const window = new FakeWindow(), blurred: number[] = []
  const controller = new LauncherOverlayController({
    createWindow: () => window, getDisplayWorkArea: () => ({ x: 0, y: 0, width: 1200, height: 800 }),
    globalShortcut: { register: () => false, unregister: () => {} },
    loadWindow: async () => {}, platform: 'darwin', registerWindow: () => {}, getHideWindowOn: () => [],
    onWindowBlurred: (actual, id) => { assert.equal(actual, window); blurred.push(id) },
  })
  try {
    await controller.show()
    Object.defineProperty(window.webContents, 'id', { get: () => { throw Error('destroyed contents ID') } })
    window.emit('blur')
    assert.deepEqual(blurred, [77]); assert.equal(window.visible, true)
  } finally { controller.dispose() }
})

test('a retired window blur cannot hide the replacement launcher', async () => {
  const f = setup('darwin')
  try {
    const retired = await f.controller.prepare() as FakeWindow
    f.controller.destroyWindow(); await f.controller.show()
    const current = f.windows[1]!
    assert.equal(current.visible, true)
    retired.emit('blur')
    assert.equal(current.visible, true)
  } finally { f.controller.dispose() }
})

test('window preferences apply live and shortcut enablement stays owner-scoped', async () => {
  const result = setup()
  result.controller.registerShortcut()
  result.controller.applyWindowPreferences({ alwaysOnTop: false, visibleOnAllWorkspaces: false })
  await result.controller.show()
  const window = result.windows[0]!
  assert.equal(window.alwaysOnTop, false)
  assert.equal(window.allWorkspaces, false)
  result.controller.setShortcutEnabled(false)
  assert.equal(result.controller.getState().shortcut.status, 'unavailable')
  assert.deepEqual(result.unregistered, ['Alt+Space'])
  result.controller.setShortcutEnabled(true)
  assert.equal(result.controller.getState().shortcut.status, 'registered')
  assert.equal(result.callbacks.length, 2)
  result.controller.hideAfterInvocation(999)
  assert.equal(window.visible, true)
  result.controller.hideAfterInvocation(window.webContents.id)
  assert.equal(window.visible, false)
})

test('shortcut conflicts preserve fallback and disposal unregisters only owned shortcut', () => {
  const conflict = setup()
  conflict.setRegisterResult(false)
  const state = conflict.controller.registerShortcut()
  assert.equal(state.status, 'unavailable')
  assert.match(state.message ?? '', /TockLauncher button in the TockTeam navigation bar/u)
  assert.deepEqual(conflict.unregistered, [])

  const owned = setup('darwin')
  assert.equal(owned.controller.registerShortcut().accelerator, 'Option+Space')
  owned.controller.dispose()
  owned.controller.dispose()
  assert.deepEqual(owned.unregistered, ['Option+Space'])
  owned.callbacks[0]?.()
  assert.equal(owned.windows.length, 0)
})

test('an owned confirmation keeps the launcher visible through blur, toggle and invocation until every dialog releases it', async () => {
  const result = setup()
  const controller = result.controller as LauncherOverlayController & { retainForDialog: (ownerWebContentsId: number) => () => void }
  try {
    await controller.show()
    const window = result.windows[0]!
    assert.equal(typeof controller.retainForDialog, 'function')
    assert.throws(() => controller.retainForDialog(78), /owner|unavailable/i)
    const first = controller.retainForDialog(77), second = controller.retainForDialog(77)
    window.emit('blur'); await controller.toggle(); controller.hideAfterInvocation(77); controller.hide()
    assert.equal(window.visible, true); assert.equal(window.hideCount, 0)
    first(); first(); window.emit('blur'); assert.equal(window.visible, true)
    second(); assert.equal(window.visible, true, 'answering a question does not hide the command behind it')
    window.emit('blur'); assert.equal(window.visible, false); assert.equal(window.hideCount, 1)
  } finally { controller.dispose() }
})

test('dialog visibility ownership does not survive window replacement or prevent explicit destruction', async () => {
  const result = setup()
  const controller = result.controller as LauncherOverlayController & { retainForDialog: (ownerWebContentsId: number) => () => void }
  try {
    assert.equal(typeof controller.retainForDialog, 'function')
    assert.throws(() => controller.retainForDialog(77), /owner|unavailable/i)
    await controller.show(); const old = result.windows[0]!, staleRelease = controller.retainForDialog(77)
    controller.destroyWindow(); assert.equal(old.destroyed, true)
    await controller.show(); const next = result.windows[1]!, release = controller.retainForDialog(77)
    staleRelease(); next.emit('blur'); assert.equal(next.visible, true, 'an old release cannot revoke a replacement dialog')
    release(); next.emit('blur'); assert.equal(next.visible, false)
    controller.dispose(); assert.throws(() => controller.retainForDialog(77), /disposed|unavailable|owner/i)
  } finally { controller.dispose() }
})

test('an invalid launcher opener is rejected before window admission', async () => {
  const result = setup('darwin')
  try {
    const show = (result.controller.show as (this: LauncherOverlayController, isCurrent?: () => boolean) => Promise<void>).bind(result.controller)
    await show(() => false)
    assert.equal(result.windows.length, 0)
    assert.equal(result.focusAppCount(), 0)
  } finally { result.controller.dispose() }
})

test('an opener invalidated while the initial document loads cannot focus or show', async () => {
  const load = Promise.withResolvers<void>()
  const result = setup('darwin', window => { window.load = () => load.promise })
  let current = true
  const show = (result.controller.show as (isCurrent?: () => boolean) => Promise<void>)(() => current)
  void show.catch(() => {})
  try {
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(result.windows[0]?.loadCount, 1)
    current = false; load.resolve(); await show
    assert.equal(result.windows[0]?.showCount, 0)
    assert.equal(result.windows[0]?.focusCount, 0)
    assert.equal(result.windows[0]?.webContents.sent.includes(LAUNCHER_WINDOW_IPC_CHANNELS.focusSearch), false)
    assert.equal(result.focusAppCount(), 0)
  } finally { load.resolve(); await show.catch(() => {}); result.controller.dispose() }
})

test('an opener invalidated during before-show capture cannot focus the app or launcher', async () => {
  const capture = Promise.withResolvers<void>(), entered = Promise.withResolvers<void>()
  const result = setup('darwin', undefined, undefined, false, async () => { entered.resolve(); await capture.promise })
  let current = true
  const show = (result.controller.show as (isCurrent?: () => boolean) => Promise<void>)(() => current)
  void show.catch(() => {})
  try {
    await entered.promise
    current = false; capture.resolve(); await show
    assert.equal(result.focusAppCount(), 0)
    assert.equal(result.windows[0]?.showCount, 0)
    assert.equal(result.windows[0]?.focusCount, 0)
    assert.equal(result.windows[0]?.webContents.sent.includes(LAUNCHER_WINDOW_IPC_CHANNELS.focusSearch), false)
  } finally { capture.resolve(); await show.catch(() => {}); result.controller.dispose() }
})

type OwnerHideController = LauncherOverlayController & {
  canHideForOwner: (webContentsId: number) => boolean
  hideForOwner: (webContentsId: number) => void
  retainForDialog: (webContentsId: number) => () => void
}

test('owner hide admission requires the exact live window and no dialog hold', async () => {
  const result = setup(), controller = result.controller as OwnerHideController
  try {
    assert.equal(typeof controller.canHideForOwner, 'function')
    assert.equal(typeof controller.hideForOwner, 'function')
    assert.equal(controller.canHideForOwner(77), false)
    await controller.show()
    const window = result.windows[0]!
    assert.equal(controller.canHideForOwner(77), true)
    for (const invalid of [0, -1, 78, 1.5, Number.MAX_SAFE_INTEGER + 1]) assert.equal(controller.canHideForOwner(invalid), false)
    const release = controller.retainForDialog(77)
    assert.equal(controller.canHideForOwner(77), false)
    release()
    assert.equal(controller.canHideForOwner(77), true)
    controller.destroyWindow()
    assert.equal(controller.canHideForOwner(77), false)
    assert.equal(window.destroyed, true)
  } finally { controller.dispose() }
})

test('owner hide rejects foreign, held, and destroyed targets without changing visibility', async () => {
  const result = setup(), controller = result.controller as OwnerHideController
  try {
    assert.equal(typeof controller.hideForOwner, 'function')
    await controller.show()
    const window = result.windows[0]!, release = controller.retainForDialog(77)
    for (const invalid of [0, 78, 1.5]) assert.throws(() => controller.hideForOwner(invalid), /owner|unavailable|held/i)
    assert.throws(() => controller.hideForOwner(77), /owner|unavailable|held/i)
    assert.equal(window.visible, true); assert.equal(window.hideCount, 0)
    release()
    controller.destroyWindow()
    assert.throws(() => controller.hideForOwner(77), /owner|unavailable/i)
    assert.equal(window.hideCount, 0)
  } finally { controller.dispose() }
})

test('owner hide hides only the captured window and rejects if hide refuses or replaces it', async () => {
  const result = setup(), controller = result.controller as OwnerHideController
  try {
    assert.equal(typeof controller.hideForOwner, 'function')
    await controller.show()
    const window = result.windows[0]!
    controller.hideForOwner(77)
    assert.equal(window.visible, false); assert.equal(window.hideCount, 1)

    await controller.show()
    const refusing = result.windows[0]!
    refusing.hide = () => { refusing.hideCount++ }
    assert.throws(() => controller.hideForOwner(77), /hide|visible|changed|owner/i)
    assert.equal(refusing.visible, true)

    refusing.hide = () => { refusing.hideCount++; controller.destroyWindow() }
    assert.throws(() => controller.hideForOwner(77), /changed|replaced|owner|window/i)
    assert.equal(refusing.destroyed, true)
  } finally { controller.dispose() }
})

test('owner hide advances visibility ownership so an in-flight show cannot reappear', async () => {
  const load = Promise.withResolvers<void>()
  const result = setup('linux', window => { window.load = () => load.promise })
  const controller = result.controller as OwnerHideController, showing = result.controller.show()
  void showing.catch(() => {})
  try {
    assert.equal(typeof controller.hideForOwner, 'function')
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(result.windows[0]?.loadCount, 1)
    controller.hideForOwner(77)
    load.resolve(); await showing
    assert.equal(result.windows[0]?.visible, false)
    assert.equal(result.windows[0]?.showCount, 0)
    assert.equal(result.windows[0]?.focusCount, 0)
  } finally { load.resolve(); await showing.catch(() => {}); controller.dispose() }
})
