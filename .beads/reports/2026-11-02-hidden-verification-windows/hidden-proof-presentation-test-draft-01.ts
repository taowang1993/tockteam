import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import test from 'node:test'
import { LauncherOverlayController } from '../src/launcher-window-controller.ts'

function fixture(initiallyVisible = false) {
  const events = new EventEmitter()
  const contents = new EventEmitter() as EventEmitter & {
    id: number
    send: (...args: unknown[]) => void
  }
  contents.id = 41
  contents.send = () => {}
  const calls = { show: 0, showInactive: 0, focus: 0, focusApp: 0, destroy: 0 }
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
    isFocused: () => false,
    isDestroyed: () => destroyed,
    destroy: () => { calls.destroy++; destroyed = true; events.emit('closed') },
  }
  return { window, calls, get bounds() { return bounds }, isVisible: () => visible }
}

function controllerFor(
  fake: ReturnType<typeof fixture>,
  showInactive: boolean,
) {
  const args: ConstructorParameters<typeof LauncherOverlayController>[0] & { hiddenProof: boolean } = {
    hiddenProof: true,
    createWindow: () => fake.window,
    getDisplayWorkArea: () => ({ x: 0, y: 0, width: 1280, height: 800 }),
    globalShortcut: { register: () => true, unregister: () => {} },
    loadWindow: async () => {},
    platform: 'linux',
    showInactive,
    registerWindow: () => () => {},
    focusApp: () => { fake.calls.focusApp++ },
  }
  return new LauncherOverlayController(args)
}

for (const showInactive of [true, false]) {
  test(`hidden proof stays hidden with showInactive=${showInactive}`, async () => {
    const fake = fixture()
    const controller = controllerFor(fake, showInactive)
    try {
      const prepared = await controller.prepare()
      assert.equal(prepared, fake.window)
      assert.equal(fake.isVisible(), false)
      await controller.show()
      assert.equal(fake.isVisible(), false)
      assert.deepEqual(fake.calls, { show: 0, showInactive: 0, focus: 0, focusApp: 0, destroy: 0 })
      assert.ok(fake.bounds && fake.bounds.width > 0 && fake.bounds.height > 0)
    } finally {
      controller.dispose()
    }
    assert.equal(fake.calls.destroy, 1)
  })
}

test('hidden proof rejects an already-visible owned window without presenting it', async () => {
  const fake = fixture(true)
  const controller = controllerFor(fake, true)
  try {
    await assert.rejects(controller.show(), /hidden/iu)
    assert.equal(fake.isVisible(), true)
    assert.deepEqual(fake.calls, { show: 0, showInactive: 0, focus: 0, focusApp: 0, destroy: 0 })
  } finally {
    controller.dispose()
  }
  assert.equal(fake.calls.destroy, 1)
})
