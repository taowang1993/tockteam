import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { installLauncherFocusProof, type LauncherFocusProofMessage } from '../src/launcher-focus-proof.ts'

const nonce = 'a'.repeat(64)
type NativeBounds = { x: number; y: number; width: number; height: number }
type NativeState = { visible: unknown; fullScreen: unknown; maximized: unknown; bounds: unknown }
type NativeWindow = EventEmitter & {
  readonly id: number
  isFocused(): boolean
  isVisible(): unknown
  isFullScreen(): unknown
  isMaximized(): unknown
  getBounds(): unknown
  state: NativeState
}
type HiddenOptions = Parameters<typeof installLauncherFocusProof>[0] & { hidden?: boolean }
const installHidden = installLauncherFocusProof as (options: HiddenOptions) => ReturnType<typeof installLauncherFocusProof>
const data = (message: LauncherFocusProofMessage): Record<string, any> => message as unknown as Record<string, any>

class App extends EventEmitter {}
class Channel extends EventEmitter {
  connected = true
  sent: LauncherFocusProofMessage[] = []
  callbacks: Array<(error: Error | null) => void> = []
  send(message: LauncherFocusProofMessage, callback: (error: Error | null) => void): boolean {
    this.sent.push(message); this.callbacks.push(callback); return true
  }
  flush(): void { this.callbacks.shift()?.(null) }
}
function nativeWindow(id: number, patch: Partial<NativeState> = {}): NativeWindow {
  const state: NativeState = { visible: false, fullScreen: false, maximized: false, bounds: { x: 10, y: 20, width: 700, height: 450 }, ...patch }
  return Object.assign(new EventEmitter(), {
    id, state,
    isFocused: () => false,
    isVisible: () => state.visible,
    isFullScreen: () => state.fullScreen,
    isMaximized: () => state.maximized,
    getBounds: () => state.bounds,
  }) as NativeWindow
}
function setup(windows: NativeWindow[], hidden = true) {
  const app = new App(), channel = new Channel(), scheduled: Array<() => void> = [], exits: number[] = []
  const proof = installHidden({ app: app as never, channel: channel as never, enabled: true, hidden, nonce,
    getAllWindows: () => windows as never, scheduleExit: callback => { scheduled.push(callback) },
    shutdown: code => { exits.push(code) }, emergencyExit: () => {} })
  const command = (name: 'CHECKPOINT' | 'SHUTDOWN', sequence: number): void => {
    channel.emit('message', { channel: 'tockteam-launcher-focus-proof', command: name, nonce, sequence })
  }
  const finishShutdown = (): void => {
    while (channel.callbacks.length) channel.flush()
    while (scheduled.length) scheduled.shift()!()
  }
  return { app, channel, command, exits, finishShutdown, proof, scheduled, windows }
}

test('ordinary focus proof leaves READY and CHECKPOINT shape compatible without native methods', () => {
  const app = new App(), channel = new Channel()
  installLauncherFocusProof({ app: app as never, channel: channel as never, enabled: true, nonce,
    getAllWindows: () => [{ id: 1, isFocused: () => false, on: () => {} }], scheduleExit: () => {},
    shutdown: () => {}, emergencyExit: () => {} })
  assert.deepEqual(Object.keys(data(channel.sent[0]!)).sort(), ['channel', 'faulted', 'focusInconclusiveCount', 'nonce', 'sequence', 'type'])
  channel.emit('message', { channel: 'tockteam-launcher-focus-proof', command: 'CHECKPOINT', nonce, sequence: 1 })
  assert.equal(data(channel.sent.at(-1)!).type, 'CHECKPOINT_ACK')
  assert.equal('hiddenState' in data(channel.sent.at(-1)!), false)
})

test('hidden READY advertises mode and checkpoint returns an immutable native snapshot', () => {
  const window = nativeWindow(8), state = setup([window])
  assert.equal(data(state.channel.sent[0]!).hidden, true)
  state.command('CHECKPOINT', 1)
  const ack = data(state.channel.sent.at(-1)!), snapshot = ack.hiddenState
  assert.equal(ack.type, 'CHECKPOINT_ACK')
  assert.deepEqual(snapshot, { violationCount: 0, windows: [{ id: 8, visible: false, fullScreen: false, maximized: false, bounds: { x: 10, y: 20, width: 700, height: 450 } }] })
  assert.ok(Object.isFrozen(snapshot) && Object.isFrozen(snapshot.windows) && Object.isFrozen(snapshot.windows[0]) && Object.isFrozen(snapshot.windows[0]!.bounds))
  window.state.visible = true; (window.state.bounds as NativeBounds).x = 99
  assert.deepEqual(snapshot.windows[0]!.bounds, { x: 10, y: 20, width: 700, height: 450 })
})

const invalidNativeCases: readonly [string, () => NativeWindow][] = [
  ['non-boolean visibility', () => nativeWindow(1, { visible: 0 })],
  ['non-boolean fullscreen', () => nativeWindow(1, { fullScreen: 'false' })],
  ['non-boolean maximize', () => nativeWindow(1, { maximized: null })],
  ['unsafe id', () => nativeWindow(Number.MAX_SAFE_INTEGER + 1)],
  ['zero id', () => nativeWindow(0)],
  ['out-of-range x', () => nativeWindow(1, { bounds: { x: 2 ** 31, y: 0, width: 10, height: 10 } })],
  ['out-of-range width', () => nativeWindow(1, { bounds: { x: 0, y: 0, width: 2 ** 31, height: 10 } })],
  ['zero height', () => nativeWindow(1, { bounds: { x: 0, y: 0, width: 10, height: 0 } })],
  ['fractional coordinate', () => nativeWindow(1, { bounds: { x: 0.5, y: 0, width: 10, height: 10 } })],
  ['non-finite coordinate', () => nativeWindow(1, { bounds: { x: 0, y: NaN, width: 10, height: 10 } })],
  ['throwing native query', () => { const window = nativeWindow(1); window.isFullScreen = () => { throw new Error('native query failed') }; return window }],
  ['missing native query', () => { const window = nativeWindow(1); delete (window as unknown as Record<string, unknown>).isVisible; return window }],
]
for (const [name, create] of invalidNativeCases) {
  test('hidden sampling rejects ' + name + ' without fabricating native fields', () => {
    const state = setup([create()]); state.command('CHECKPOINT', 1)
    const ack = data(state.channel.sent.at(-1)!)
    assert.equal(ack.faulted, true)
    assert.ok(ack.hiddenState.violationCount >= 1)
    assert.deepEqual(ack.hiddenState.windows, [])
  })
}

for (const field of ['visible', 'fullScreen', 'maximized'] as const) {
  test('hidden sampling latches a currently true ' + field, () => {
    const state = setup([nativeWindow(1, { [field]: true })]); state.command('CHECKPOINT', 1)
    const ack = data(state.channel.sent.at(-1)!)
    assert.equal(ack.faulted, true)
    assert.ok(ack.hiddenState.violationCount >= 1)
    assert.equal(ack.hiddenState.windows[0][field], true)
  })
}

test('hidden sampling rejects duplicate window ids', () => {
  const state = setup([nativeWindow(1), nativeWindow(1)])
  state.command('CHECKPOINT', 1)
  assert.equal(data(state.channel.sent.at(-1)!).faulted, true)
})

test('hidden mode cannot disable its proof observer', () => {
  const app = new App(), channel = new Channel()
  assert.throws(() => installHidden({ app: app as never, channel: channel as never, enabled: false, hidden: true, nonce,
    getAllWindows: () => [], scheduleExit: () => {}, shutdown: () => {}, emergencyExit: () => {} }), /hidden/iu)
})

test('hidden mode refuses malformed mode requests', () => {
  const app = new App(), channel = new Channel()
  assert.throws(() => installHidden({ app: app as never, channel: channel as never, enabled: true, hidden: '1', nonce,
    getAllWindows: () => [], scheduleExit: () => {}, shutdown: () => {}, emergencyExit: () => {} } as unknown as HiddenOptions), /hidden/iu)
})

test('hidden mode observes a window created after READY', () => {
  const state = setup([]), window = nativeWindow(7)
  state.windows.push(window)
  state.app.emit('browser-window-created', {}, window)
  window.emit('show')
  state.command('CHECKPOINT', 1)
  const ack = data(state.channel.sent.at(-1)!)
  assert.equal(ack.faulted, true)
  assert.equal(ack.hiddenState.violationCount, 1)
})

test('hidden show, maximize, and fullscreen events latch transient violations', () => {
  for (const event of ['show', 'maximize', 'enter-full-screen']) {
    const window = nativeWindow(9), state = setup([window])
    window.emit(event)
    window.state.visible = false; window.state.maximized = false; window.state.fullScreen = false
    state.command('CHECKPOINT', 1)
    const ack = data(state.channel.sent.at(-1)!)
    assert.equal(ack.hiddenState.violationCount, 1, event)
    assert.equal(ack.faulted, true, event)
  }
})

test('hidden mode caps sampled rows and saturates violation count', () => {
  const windows = Array.from({ length: 33 }, (_, i) => nativeWindow(i + 1, { visible: true }))
  const state = setup(windows)
  for (let i = 0; i < 70; i++) windows[0]!.emit('show')
  state.command('CHECKPOINT', 1)
  const hidden = data(state.channel.sent.at(-1)!).hiddenState
  assert.equal(hidden.windows.length, 32)
  assert.equal(hidden.violationCount, 64)
  assert.equal(data(state.channel.sent.at(-1)!).faulted, true)
})

test('shutdown resamples native state and rejects visible windows', () => {
  const window = nativeWindow(2), state = setup([window])
  window.state.visible = true
  state.command('SHUTDOWN', 1)
  assert.equal(data(state.channel.sent.at(-1)!).type, 'SHUTDOWN_REJECTED')
  state.finishShutdown()
  assert.deepEqual(state.exits, [1])
})

test('late hidden visibility event after successful exit upgrades shutdown status', () => {
  const window = nativeWindow(3), state = setup([window])
  state.command('SHUTDOWN', 1)
  assert.equal(data(state.channel.sent.at(-1)!).type, 'SHUTDOWN_ACK')
  state.finishShutdown()
  assert.deepEqual(state.exits, [0])
  window.emit('show')
  assert.deepEqual(state.exits, [0, 1])
})

test('hidden observer bounds per-window listeners across the whole session', () => {
  const windows = Array.from({ length: 33 }, (_, index) => nativeWindow(index + 1))
  const state = setup(windows)
  assert.equal(state.proof.faulted, true)
  assert.equal(windows[31]!.listenerCount('focus'), 1)
  assert.equal(windows[32]!.listenerCount('focus'), 0)
  assert.equal(windows[32]!.listenerCount('show'), 0)
})
