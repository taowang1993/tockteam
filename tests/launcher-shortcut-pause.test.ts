import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LauncherOverlayController } from '../src/launcher-window-controller.ts'

function setup(registerResult = true, unregister?: (accelerator: string) => void, loadWindow: () => Promise<void> = async () => {},
  lifecycle: { dispose?: () => void; cleared?: () => void } = {}) {
  const callbacks: (() => void)[] = []
  const registrations: string[] = []
  const unregistrations: string[] = []
  let result = registerResult
  const windows: { visible: boolean; destroyed: boolean }[] = []
  const controller = new LauncherOverlayController({
    createWindow: () => {
      const state = { visible: false, destroyed: false }
      windows.push(state)
      return {
        webContents: { id: 44, on() {}, send() {} },
        on() {}, once() {}, remove() {},
        destroy() { state.destroyed = true; state.visible = false },
        focus() {}, hide() { state.visible = false }, isDestroyed: () => state.destroyed,
        isFocused: () => false, isVisible: () => state.visible,
        loadURL: async () => {}, setAlwaysOnTop() {}, setBounds() {},
        setVisibleOnAllWorkspaces() {}, show() { state.visible = true }, showInactive() { state.visible = true },
      } as never
    },
    getDisplayWorkArea: () => ({ x: 0, y: 0, width: 1200, height: 800 }),
    globalShortcut: {
      register: (accelerator, callback) => {
        registrations.push(accelerator)
        if (!result) return false
        callbacks.push(callback)
        return true
      },
      unregister: accelerator => {
        unregistrations.push(accelerator)
        unregister?.(accelerator)
      },
    },
    loadWindow,
    platform: 'darwin',
    registerWindow: () => lifecycle.dispose,
    ...lifecycle.cleared ? { onWindowCleared: lifecycle.cleared } : {},
  })
  return {
    callbacks, controller, registrations, unregistrations, windows,
    setRegisterResult(value: boolean) { result = value },
  }
}

test('pausing releases the owned shortcut and stale callbacks stay inert after resume', async () => {
  const state = setup()
  try {
    assert.equal(state.controller.registerShortcut().status, 'registered')
    const oldCallback = state.callbacks[0]!
    state.controller.setShortcutPaused(true)
    assert.deepEqual(state.unregistrations, ['Option+Space'])
    oldCallback()
    await Promise.resolve()
    assert.equal(state.windows.length, 0)

    state.controller.setShortcutPaused(false)
    assert.equal(state.registrations.length, 2)
    oldCallback()
    await Promise.resolve()
    assert.equal(state.windows.length, 0)
    state.callbacks[1]!()
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(state.windows.length, 1)
    assert.equal(state.windows[0]!.visible, true)
  } finally {
    state.controller.dispose()
  }
})

test('persisted disabled preference is independent of pause and enabling while paused waits for resume', () => {
  const state = setup()
  try {
    state.controller.setShortcutEnabled(false)
    state.controller.setShortcutPaused(true)
    state.controller.setShortcutPaused(false)
    assert.equal(state.registrations.length, 0, 'Resuming must retain the disabled preference')
    state.controller.setShortcutPaused(true)
    state.controller.setShortcutEnabled(true)
    assert.equal(state.registrations.length, 0)
    assert.equal(state.controller.getState().shortcut.status, 'unavailable')

    state.controller.setShortcutPaused(false)
    assert.equal(state.registrations.length, 1)
    state.controller.setShortcutEnabled(false)
    assert.equal(state.controller.getState().shortcut.status, 'unavailable')
  } finally {
    state.controller.dispose()
  }
})

test('failed or borrowed registration is never unregistered by pause or disposal', () => {
  const state = setup(false)
  try {
    assert.equal(state.controller.registerShortcut().status, 'unavailable')
    state.controller.setShortcutPaused(true)
    state.controller.setShortcutPaused(false)
    state.controller.dispose()
    assert.deepEqual(state.unregistrations, [])
  } finally {
    state.controller.dispose()
  }
})

test('throwing unregister retires the captured callback and preserves ownership for cleanup retry', async () => {
  let failures = 1
  const state = setup(true, () => {
    if (failures > 0) {
      failures -= 1
      throw new Error('simulated unregister failure')
    }
  })
  assert.equal(state.controller.registerShortcut().status, 'registered')
  const oldCallback = state.callbacks[0]!
  assert.throws(() => state.controller.setShortcutPaused(true), /unregister failure/u)
  oldCallback()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(state.windows.length, 0)
  state.controller.setShortcutPaused(false)
  assert.deepEqual(state.unregistrations, ['Option+Space', 'Option+Space'], 'Resume must retry the owned cleanup before acquiring a fresh key')
  assert.equal(state.registrations.length, 2)
  oldCallback()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(state.windows.length, 0)
  state.controller.dispose()
  assert.deepEqual(state.unregistrations, ['Option+Space', 'Option+Space', 'Option+Space'])
})

test('pausing revokes a queued shortcut before it creates a window', async () => {
  const state = setup()
  try {
    state.controller.registerShortcut(); state.callbacks[0]!()
    state.controller.setShortcutPaused(true)
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(state.windows.length, 0)
  } finally { state.controller.dispose() }
})

test('an opening shortcut cannot show its window after pause and resume', async () => {
  const load = Promise.withResolvers<void>(), state = setup(true, undefined, () => load.promise)
  try {
    state.controller.registerShortcut(); state.callbacks[0]!()
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(state.windows.length, 1)
    assert.equal(state.windows[0]!.visible, false)
    state.controller.setShortcutPaused(true); state.controller.setShortcutPaused(false)
    load.resolve(); await new Promise(resolve => setImmediate(resolve))
    assert.equal(state.windows[0]!.visible, false)
    state.callbacks[1]!(); await new Promise(resolve => setImmediate(resolve))
    assert.equal(state.windows[0]!.visible, true)
  } finally { load.resolve(); state.controller.dispose() }
})

test('failed shortcut cleanup still destroys its window and disposal can retry the owned key', async () => {
  let failures = 1
  const state = setup(true, () => { if (failures-- > 0) throw Error('simulated unregister failure') })
  try {
    state.controller.registerShortcut(); state.callbacks[0]!()
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(state.windows[0]!.visible, true)
    assert.throws(() => state.controller.dispose(), /unregister failure/)
    assert.equal(state.windows[0]!.destroyed, true, 'Native key cleanup failure must not retain the window')
    state.callbacks[0]!(); await new Promise(resolve => setImmediate(resolve))
    assert.equal(state.windows.length, 1)
    state.controller.dispose()
    assert.deepEqual(state.unregistrations, ['Option+Space', 'Option+Space'])
    state.controller.setShortcutPaused(false)
    assert.equal(state.registrations.length, 1, 'A disposed owner must never acquire a key')
  } finally { state.controller.registerShortcut(); state.controller.destroyWindow() }
})

test('disposal preserves native and window cleanup failures while retiring every owner', async () => {
  const keyFailure = Error('key cleanup failure'), registryFailure = Error('window disposer failure'), ownerFailure = Error('owner cleanup failure')
  let failKey = true, disposed = 0, cleared = 0
  const state = setup(true, () => { if (failKey) { failKey = false; throw keyFailure } }, async () => {}, {
    dispose: () => { disposed++; throw registryFailure }, cleared: () => { cleared++; throw ownerFailure },
  })
  const errors = (error: unknown): unknown[] => error instanceof AggregateError ? error.errors.flatMap(errors) : [error]
  try {
    state.controller.registerShortcut(); state.callbacks[0]!()
    await new Promise(resolve => setImmediate(resolve))
    let failure: unknown
    try { state.controller.dispose() } catch (error) { failure = error }
    assert.deepEqual(errors(failure), [keyFailure, registryFailure, ownerFailure])
    assert.equal(state.windows[0]!.destroyed, true)
    assert.equal(disposed, 1); assert.equal(cleared, 1)
    state.controller.dispose()
    assert.deepEqual(state.unregistrations, ['Option+Space', 'Option+Space'])
    assert.equal(disposed, 1); assert.equal(cleared, 1, 'Do not replay owner revocation callbacks')
  } finally { state.controller.dispose(); state.controller.destroyWindow() }
})

test('failed window load retains its original error and still destroys the window after cleanup callbacks fail', async () => {
  const loadFailure = Error('load failure'), registryFailure = Error('window disposer failure'), ownerFailure = Error('owner cleanup failure')
  const state = setup(true, undefined, async () => { throw loadFailure }, {
    dispose: () => { throw registryFailure }, cleared: () => { throw ownerFailure },
  })
  const errors = (error: unknown): unknown[] => error instanceof AggregateError ? error.errors.flatMap(errors) : [error]
  try {
    await assert.rejects(state.controller.show(), error => {
      assert.deepEqual(errors(error), [loadFailure, registryFailure, ownerFailure]); return true
    })
    assert.equal(state.windows[0]!.destroyed, true)
  } finally { state.controller.dispose(); state.controller.destroyWindow() }
})
