import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import test from 'node:test'
import { installLauncherFocusProof, type LauncherFocusProofMessage } from '../src/launcher-focus-proof.ts'
import { createFocusProofClient, type FocusProofChild } from '../scripts/trusted-raycast-focus-proof-client.ts'

const nonce = 'd'.repeat(64)

class OwnedWindow extends EventEmitter {
  readonly id = 91
  isFocused() { return false }
  isVisible() { return false }
  isFullScreen() { return false }
  isMaximized() { return false }
  getBounds() { return { x: -750, y: 20, width: 750, height: 475 } }
}

class OwnedChild extends EventEmitter implements FocusProofChild {
  connected = true
  closed = false
  readonly commands = new EventEmitter()
  disconnect() { this.close(1) }
  close(code: number) { this.connected = false; this.closed = true; this.emit('close', code, null) }
  send(message: unknown, callback: (error: Error | null) => void) {
    this.commands.emit('message', message)
    callback(null)
    return true
  }
}

function bridge(hidden: boolean) {
  const child = new OwnedChild(), app = new EventEmitter(), window = new OwnedWindow(), exits: number[] = []
  const client = createFocusProofClient(child, nonce, { expectHidden: hidden, timeoutMs: 1_000 })
  const channel = Object.assign(child.commands, {
    connected: true,
    send(message: LauncherFocusProofMessage, callback: (error: Error | null) => void) {
      child.emit('message', message)
      callback(null)
      return true
    },
  })
  const proof = installLauncherFocusProof({
    app, channel, enabled: true, hidden, nonce,
    getAllWindows: () => [window],
    scheduleExit: callback => { queueMicrotask(callback) },
    shutdown: code => { exits.push(code); child.close(code) },
    emergencyExit: () => { throw new Error('Unexpected emergency exit in the in-memory bridge') },
  })
  return { child, client, exits, proof, window }
}

for (const hidden of [false, true]) {
  test(`real provider and client compose over an in-memory owned channel with hidden=${hidden}`, async () => {
    const fixture = bridge(hidden)
    try {
      await fixture.client.ready()
      const checkpoint = await fixture.client.checkpoint('composed')
      assert.deepEqual(checkpoint.windows, [{ id: 91, focused: false }])
      if (hidden) assert.deepEqual(checkpoint.hiddenState, {
        violationCount: 0,
        windows: [{ id: 91, visible: false, fullScreen: false, maximized: false,
          bounds: { x: -750, y: 20, width: 750, height: 475 } }],
      })
      else assert.equal('hiddenState' in checkpoint, false)
      await fixture.client.shutdownAndWait()
      assert.equal(fixture.child.closed, true)
      assert.deepEqual(fixture.exits, [0])
      assert.equal(fixture.proof.faulted, false)
    } finally {
      if (!fixture.child.closed) await fixture.client.shutdownAndWait().catch(() => {})
    }
  })
}

test('a transient native show stays rejected across the real provider, client, and owned shutdown', async () => {
  const fixture = bridge(true)
  try {
    await fixture.client.ready()
    fixture.window.emit('show')
    assert.equal(fixture.window.isVisible(), false)
    await assert.rejects(() => fixture.client.checkpoint('transient-show'), /hidden/iu)
    await assert.rejects(() => fixture.client.assertClean())
    await assert.rejects(() => fixture.client.shutdownAndWait())
    assert.deepEqual(fixture.exits, [1])
    assert.equal(fixture.child.closed, true)
  } finally {
    if (!fixture.child.closed) await fixture.client.shutdownAndWait().catch(() => {})
  }
})
