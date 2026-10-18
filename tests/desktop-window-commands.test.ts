import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DESKTOP_WINDOW_COMMANDS, getDesktopWindowCommands, runDesktopWindowCommand, parseDesktopWindowCommand, parseDesktopWindowCommands } from '../src/desktop-window-commands.ts'

function nativeOwner() {
  const state = { calls: [] as string[], destroyed: false, visible: true, contentsDestroyed: false, minimizable: true, maximizable: true, fullScreenable: true, closable: true, maximized: false, fullScreen: false, zoomLevel: 0 }
  const window = {
    isDestroyed: () => state.destroyed,
    isVisible: () => state.visible,
    isMinimizable: () => state.minimizable,
    isMaximizable: () => state.maximizable,
    isFullScreenable: () => state.fullScreenable,
    isClosable: () => state.closable,
    isMaximized: () => state.maximized,
    isFullScreen: () => state.fullScreen,
    minimize: () => { state.calls.push('minimize') },
    maximize: () => { state.calls.push('maximize'); state.maximized = true },
    unmaximize: () => { state.calls.push('unmaximize'); state.maximized = false },
    setFullScreen: (value: boolean) => { state.calls.push('full-screen'); state.fullScreen = value },
    close: () => { state.calls.push('close') },
    webContents: {
      isDestroyed: () => state.contentsDestroyed,
      getZoomLevel: () => state.zoomLevel,
      setZoomLevel: (level: number) => { state.calls.push('zoom'); state.zoomLevel = level },
    },
  }
  return { state, window }
}

test('window command requests accept only the seven native operations', () => {
  assert.equal(DESKTOP_WINDOW_COMMANDS.length, 7)
  for (const command of DESKTOP_WINDOW_COMMANDS) assert.equal(parseDesktopWindowCommand(command), command)
  for (const value of ['', 'reload', 'quit', 'execute', 'constructor', '__proto__', {}, [], null, undefined, 'zoom-in\0']) assert.throws(() => parseDesktopWindowCommand(value))
})

test('native window owner availability is a bounded duplicate-free list, not a generic capability', () => {
  assert.deepEqual(parseDesktopWindowCommands(['zoom-in', 'close']), ['zoom-in', 'close'])
  assert.deepEqual(parseDesktopWindowCommands([]), [])
  for (const value of [null, {}, Array(1), ['reload'], ['close', 'close'], [...DESKTOP_WINDOW_COMMANDS, 'close']]) assert.throws(() => parseDesktopWindowCommands(value))
})

test('seven commands use only the supplied native window and preserve native close, restore, and toggle semantics', () => {
  const { state, window } = nativeOwner()
  assert.deepEqual(getDesktopWindowCommands(window), DESKTOP_WINDOW_COMMANDS)
  for (const command of ['zoom-in', 'zoom-out', 'reset-zoom'] as const) {
    state.zoomLevel = 1
    assert.equal(runDesktopWindowCommand(window, command), true)
    assert.equal(state.zoomLevel, command === 'zoom-in' ? 1.5 : command === 'zoom-out' ? 0.5 : 0)
  }
  assert.equal(runDesktopWindowCommand(window, 'minimize'), true)
  assert.equal(runDesktopWindowCommand(window, 'toggle-maximize'), true)
  assert.equal(state.maximized, true)
  assert.equal(runDesktopWindowCommand(window, 'toggle-maximize'), true)
  assert.equal(state.maximized, false)
  assert.equal(runDesktopWindowCommand(window, 'toggle-full-screen'), true)
  assert.equal(state.fullScreen, true)
  assert.equal(runDesktopWindowCommand(window, 'toggle-full-screen'), true)
  assert.equal(state.fullScreen, false)
  assert.equal(runDesktopWindowCommand(window, 'close'), true)
  assert.deepEqual(state.calls, ['zoom', 'zoom', 'zoom', 'minimize', 'maximize', 'unmaximize', 'full-screen', 'full-screen', 'close'])
})

test('missing, destroyed, hidden, or incapable owners refuse native effects', () => {
  for (const owner of [null, undefined]) {
    assert.deepEqual(getDesktopWindowCommands(owner), [])
    for (const command of DESKTOP_WINDOW_COMMANDS) assert.equal(runDesktopWindowCommand(owner, command), false)
  }
  for (const key of ['destroyed', 'contentsDestroyed', 'visible'] as const) {
    const { state, window } = nativeOwner()
    state[key] = key !== 'visible'
    assert.deepEqual(getDesktopWindowCommands(window), [])
    for (const command of DESKTOP_WINDOW_COMMANDS) assert.equal(runDesktopWindowCommand(window, command), false)
    assert.deepEqual(state.calls, [])
  }
  const { state, window } = nativeOwner()
  state.minimizable = state.maximizable = state.fullScreenable = state.closable = false
  assert.deepEqual(getDesktopWindowCommands(window), ['zoom-in', 'zoom-out', 'reset-zoom'])
  for (const command of ['minimize', 'toggle-maximize', 'toggle-full-screen', 'close'] as const) assert.equal(runDesktopWindowCommand(window, command), false)
  assert.deepEqual(state.calls, [])
})

test('zoom uses finite bounded levels, never factors or renderer-supplied numbers', () => {
  const { state, window } = nativeOwner()
  for (const [before, command, after] of [[8.75, 'zoom-in', 9], [-7.75, 'zoom-out', -8], [100, 'zoom-in', 9], [-100, 'zoom-out', -8]] as const) {
    state.zoomLevel = before
    assert.equal(runDesktopWindowCommand(window, command), true)
    assert.equal(state.zoomLevel, after)
  }
  for (const value of [NaN, Infinity, -Infinity]) {
    state.zoomLevel = value
    const calls = state.calls.length
    assert.equal(runDesktopWindowCommand(window, 'zoom-in'), false)
    assert.equal(runDesktopWindowCommand(window, 'zoom-out'), false)
    assert.equal(state.calls.length, calls)
    assert.equal(runDesktopWindowCommand(window, 'reset-zoom'), true)
    assert.equal(state.zoomLevel, 0)
  }
})
