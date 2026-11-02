import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { createFocusProofClient, type FocusProofChild } from '../scripts/trusted-raycast-focus-proof-client.ts'

const nonce = 'b'.repeat(64)
type ClientOptions = Parameters<typeof createFocusProofClient>[2] & { expectHidden?: boolean }
const createClient = (child: FakeChild, options: ClientOptions = {}) => (createFocusProofClient as unknown as
  (child: FocusProofChild, nonce: string, options: ClientOptions) => ReturnType<typeof createFocusProofClient>)(child, nonce, options)
type NativeRow = { id: number; visible: boolean; fullScreen: boolean; maximized: boolean; bounds: { x: number; y: number; width: number; height: number } }
class FakeChild extends EventEmitter implements FocusProofChild {
  connected = true
  commands: unknown[] = []
  disconnect(): void { this.connected = false; this.emit('close', 1, null) }
  send(message: unknown, callback: (error: Error | null) => void): boolean { this.commands.push(message); callback(null); return true }
}
function ready(hidden: boolean, sequence = 1): Record<string, unknown> {
  return { channel: 'tockteam-launcher-focus-proof', faulted: false, focusInconclusiveCount: 0, nonce, sequence, type: 'READY', ...(hidden ? { hidden: true } : {}) }
}
function checkpoint(requestSequence: number, sequence: number, native: unknown, ids = [11]): Record<string, unknown> {
  return { channel: 'tockteam-launcher-focus-proof', faulted: false, focusInconclusiveCount: 0, focusedWindowCount: 0,
    nonce, requestSequence, sequence, type: 'CHECKPOINT_ACK', windows: ids.map(id => ({ focused: false, id })), hiddenState: native }
}
const row = (id = 11, patch: Partial<NativeRow> = {}): NativeRow => ({ id, visible: false, fullScreen: false, maximized: false,
  bounds: { x: -20, y: 30, width: 700, height: 450 }, ...patch })
function begin(hidden: boolean, initial: Record<string, unknown> = ready(hidden)) {
  const child = new FakeChild(), client = createClient(child, { expectHidden: hidden, timeoutMs: 500 })
  child.emit('message', initial)
  return { child, client }
}
async function expectCheckpointRejected(message: Record<string, unknown>, ids = [11]): Promise<void> {
  const { child, client } = begin(true)
  await client.ready()
  const pending = client.checkpoint('hidden-check')
  child.emit('message', checkpoint(1, 2, message, ids))
  await assert.rejects(pending)
  await assert.rejects(() => client.assertClean())
}

test('legacy client accepts the original READY and checkpoint protocol', async () => {
  const { child, client } = begin(false, { channel: 'tockteam-launcher-focus-proof', faulted: false, focusInconclusiveCount: 0, nonce, sequence: 1, type: 'READY' })
  await client.ready()
  const pending = client.checkpoint('legacy')
  child.emit('message', { channel: 'tockteam-launcher-focus-proof', faulted: false, focusInconclusiveCount: 0, focusedWindowCount: 0, nonce, requestSequence: 1, sequence: 2, type: 'CHECKPOINT_ACK', windows: [] })
  const result = await pending
  assert.equal(result.checkpoint, 'legacy')
  assert.deepEqual(result.windows, [])
  await client.assertClean()
})

test('hidden client accepts a valid hidden READY and deeply freezes copied checkpoint data', async () => {
  const { child, client } = begin(true)
  await client.ready()
  const source = { violationCount: 0, windows: [row()] }
  const pending = client.checkpoint('native')
  child.emit('message', checkpoint(1, 2, source))
  const result = await pending as Awaited<typeof pending> & { hiddenState: { windows: readonly NativeRow[] } }
  assert.deepEqual(result.hiddenState, source)
  assert.ok(Object.isFrozen(result.hiddenState) && Object.isFrozen(result.hiddenState.windows) && Object.isFrozen(result.hiddenState.windows[0]) && Object.isFrozen(result.hiddenState.windows[0]!.bounds))
  source.windows[0]!.bounds.x = 999
  source.windows.push(row(12))
  assert.equal(result.hiddenState.windows.length, 1)
  assert.equal(result.hiddenState.windows[0]!.bounds.x, -20)
})

test('hidden client rejects a legacy READY without hidden advertisement', async () => {
  const { client } = begin(true, { channel: 'tockteam-launcher-focus-proof', faulted: false, focusInconclusiveCount: 0, nonce, sequence: 1, type: 'READY' })
  await assert.rejects(() => client.ready())
  await assert.rejects(() => client.assertClean())
})

test('legacy client rejects hidden READY advertisement', async () => {
  const { client } = begin(false, ready(true))
  await assert.rejects(() => client.ready())
})

test('hidden client rejects checkpoint without native state', async () => {
  const { child, client } = begin(true); await client.ready()
  const pending = client.checkpoint('missing')
  const message = checkpoint(1, 2, { violationCount: 0, windows: [row()] })
  delete message.hiddenState
  child.emit('message', message)
  await assert.rejects(pending)
  await assert.rejects(() => client.assertClean())
})

test('legacy client rejects a hidden checkpoint', async () => {
  const { child, client } = begin(false, { ...ready(false), sequence: 1 }); await client.ready()
  const pending = client.checkpoint('unexpected-hidden')
  const message = checkpoint(1, 2, { violationCount: 0, windows: [] }, [])
  child.emit('message', message)
  await assert.rejects(pending)
  await assert.rejects(() => client.assertClean())
})

test('hidden client rejects native state with unknown keys', async () => {
  await expectCheckpointRejected({ violationCount: 0, windows: [row()], extra: true })
})

test('hidden client rejects native count outside the bounded integer range', async () => {
  await expectCheckpointRejected({ violationCount: 65, windows: [row()] })
})

test('hidden client rejects malformed native booleans', async () => {
  await expectCheckpointRejected({ violationCount: 0, windows: [{ ...row(), visible: 0 }] })
})

test('hidden client rejects nonpositive or unsafe native window ids', async () => {
  await expectCheckpointRejected({ violationCount: 0, windows: [row(0)] }, [0])
})

test('hidden client rejects duplicate native window ids', async () => {
  await expectCheckpointRejected({ violationCount: 0, windows: [row(), row()] }, [11, 11])
})

test('hidden client rejects native row ids that do not match base windows in order', async () => {
  await expectCheckpointRejected({ violationCount: 0, windows: [row(12)] }, [11])
})

test('hidden client rejects native and base window count mismatch', async () => {
  await expectCheckpointRejected({ violationCount: 0, windows: [] }, [11])
})

test('hidden client rejects more than 32 native windows', async () => {
  const rows = Array.from({ length: 33 }, (_, index) => row(index + 1))
  await expectCheckpointRejected({ violationCount: 0, windows: rows }, rows.map(item => item.id))
})

test('hidden client rejects malformed signed 32-bit native bounds', async () => {
  await expectCheckpointRejected({ violationCount: 0, windows: [row(11, { bounds: { x: 2 ** 31, y: 0, width: 10, height: 10 } })] })
})

test('hidden client rejects zero native width', async () => {
  await expectCheckpointRejected({ violationCount: 0, windows: [row(11, { bounds: { x: 0, y: 0, width: 0, height: 10 } })] })
})

test('hidden client rejects visible native window even when peer reports no fault', async () => {
  await expectCheckpointRejected({ violationCount: 0, windows: [row(11, { visible: true })] })
})

test('hidden client rejects fullscreen native window even when peer reports no fault', async () => {
  await expectCheckpointRejected({ violationCount: 0, windows: [row(11, { fullScreen: true })] })
})

test('hidden client rejects maximized native window even when peer reports no fault', async () => {
  await expectCheckpointRejected({ violationCount: 0, windows: [row(11, { maximized: true })] })
})

test('hidden client rejects positive native violation count even when current windows are hidden', async () => {
  await expectCheckpointRejected({ violationCount: 1, windows: [row()] })
})

test('hidden client accepts empty native snapshot only when base window list is empty', async () => {
  const { child, client } = begin(true); await client.ready()
  const pending = client.checkpoint('empty')
  child.emit('message', checkpoint(1, 2, { violationCount: 0, windows: [] }, []))
  const result = await pending
  assert.equal(result.checkpoint, 'empty')
  await client.assertClean()
})

test('client refuses a malformed hidden mode expectation', () => {
  assert.throws(() => createClient(new FakeChild(), { expectHidden: '1' } as unknown as ClientOptions), /hidden/iu)
})

test('hidden client retains a provider fault after rejecting its checkpoint', async () => {
  const { child, client } = begin(true)
  await client.ready()
  const pending = client.checkpoint('faulted-provider')
  child.emit('message', { ...checkpoint(1, 2, { violationCount: 0, windows: [row()] }), faulted: true })
  await assert.rejects(pending)
  await assert.rejects(() => client.assertClean())
})

test('hidden client rejects a sparse native window list', async () => {
  await expectCheckpointRejected({ violationCount: 0, windows: new Array<NativeRow>(1) })
})
