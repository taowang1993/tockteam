import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import test from 'node:test'
import { LauncherOverlayController } from '../src/launcher-window-controller.ts'

function fixture(initiallyVisible = false, initiallyFocused = false) {
  const events = new EventEmitter()
  const contents = new EventEmitter() as EventEmitter & {
    id: number
    send: (...args: unknown[]) => void
  }
  contents.id = 41
  contents.send = () => {}
  const calls = { show: 0, showInactive: 0, focus: 0, focusApp: 0, beforeShow: 0, destroy: 0 }
  let visible = initiallyVisible
  let destroyed = false
  let bounds: { x: number; y: number; width: number; height: number } | undefined
  const window = {
    webContents: contents,
    once: events.once.bind(events),
    on: events.on.bind(events),
    loadURL: async () => {},
    setAlwaysOnTop: () => {},
    setVisibleOnAllWorkspaces: () => {},
    setBounds: (value: typeof bounds) => { bounds = value },
    show: () => { calls.show++; visible = true },
    showInactive: () => { calls.showInactive++; visible = true },
    focus: () => { calls.focus++; },
    hide: () => { visible = false },
    isVisible: () => visible,
    isFocused: () => initiallyFocused,
    isDestroyed: () => destroyed,
    destroy: () => { calls.destroy++; destroyed = true; events.emit('closed') },
  }
  return { window, calls, get bounds() { return bounds }, isVisible: () => visible }
}

function controllerFor(
  fake: ReturnType<typeof fixture>,
  showInactive: boolean,
  platform: 'darwin' | 'linux' = 'darwin',
) {
  const args: ConstructorParameters<typeof LauncherOverlayController>[0] & { hiddenProof: boolean } = {
    hiddenProof: true,
    beforeShow: async () => { fake.calls.beforeShow++ },
    createWindow: () => fake.window,
    getDisplayWorkArea: () => ({ x: 0, y: 0, width: 1280, height: 800 }),
    globalShortcut: { register: () => true, unregister: () => {} },
    loadWindow: async () => {},
    platform,
    showInactive,
    registerWindow: () => () => {},
    focusApp: () => { fake.calls.focusApp++ },
  }
  return new LauncherOverlayController(args)
}

for (const platform of ['darwin', 'linux'] as const) for (const showInactive of [true, false]) {
  test(`hidden proof stays hidden on ${platform} with showInactive=${showInactive}`, async () => {
    const fake = fixture()
    const controller = controllerFor(fake, showInactive, platform)
    try {
      const prepared = await controller.prepare()
      assert.equal(prepared, fake.window)
      assert.equal(fake.isVisible(), false)
      await controller.show()
      await controller.show()
      await controller.toggle()
      assert.equal(fake.isVisible(), false)
      assert.deepEqual(fake.calls, { show: 0, showInactive: 0, focus: 0, focusApp: 0, beforeShow: 0, destroy: 0 })
      assert.ok(fake.bounds && fake.bounds.width > 0 && fake.bounds.height > 0)
    } finally {
      controller.dispose()
    }
    assert.equal(fake.calls.destroy, 1)
  })
}

for (const state of ['visible', 'focused'] as const) for (const operation of ['prepare', 'show'] as const) {
  test(`hidden proof rejects an already-${state} owned window during ${operation}`, async () => {
    const fake = fixture(state === 'visible', state === 'focused')
    const controller = controllerFor(fake, true)
    try {
      await assert.rejects(controller[operation](), /hidden/iu)
      assert.equal(fake.isVisible(), state === 'visible')
      assert.deepEqual(fake.calls, { show: 0, showInactive: 0, focus: 0, focusApp: 0, beforeShow: 0, destroy: 0 })
    } finally {
      controller.dispose()
    }
    assert.equal(fake.calls.destroy, 1)
  })
}

test('hidden proof rejects an owner destroyed during its geometry update', async () => {
  const fake = fixture()
  const controller = controllerFor(fake, true)
  fake.window.setBounds = () => { controller.destroyWindow() }
  try {
    await assert.rejects(controller.show(), /hidden|window/iu)
    assert.deepEqual(fake.calls, { show: 0, showInactive: 0, focus: 0, focusApp: 0, beforeShow: 0, destroy: 1 })
  } finally {
    controller.dispose()
  }
})
