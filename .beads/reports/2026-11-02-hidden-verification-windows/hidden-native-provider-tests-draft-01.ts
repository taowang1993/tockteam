import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { installLauncherFocusProof, type LauncherFocusProofMessage } from '/Users/taowang/projects/tockteam/src/launcher-focus-proof.ts'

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
  assert.ok(Object.isFrozen(snapshot) && Object.isFrozen(snapshot.windows) && Object.isFrozen(snapshot.windows[0]) && Object.isFrozen(snapshot.windows[0].bounds))
  window.state.visible = true; window.state.bounds.x = 99
  assert.deepEqual(snapshot.windows[0].bounds, { x: 10, y: 20, width: 700, height: 450 })
})

test('hidden sampling faults on invalid booleans, ids, and signed 32-bit bounds', () => {
  const badWindows = [
    nativeWindow(1, { visible: 0 }),
    nativeWindow(Number.MAX_SAFE_INTEGER + 1),
    nativeWindow(3, { bounds: { x: 2 ** 31, y: 0, width: 10, height: 10 } }),
    nativeWindow(4, { bounds: { x: 0, y: 0, width: 2 ** 31, height: 10 } }),
    nativeWindow(5, { bounds: { x: 0, y: 0, width: 10, height: 0 } }),
  ]
  for (const window of badWindows) {
    const state = setup([window]); state.command('CHECKPOINT', 1)
    const ack = data(state.channel.sent.at(-1)!)
    assert.equal(ack.faulted, true)
    assert.ok(ack.hiddenState.violationCount >= 1)
  }
  const throwing = nativeWindow(6); throwing.isFullScreen = () => { throw new Error('native query failed') }
  const state = setup([throwing]); state.command('CHECKPOINT', 1)
  assert.equal(data(state.channel.sent.at(-1)!).faulted, true)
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
