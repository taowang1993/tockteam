import assert from 'node:assert/strict'
import { test } from 'node:test'
// @ts-expect-error First-party proof-only receiver supervision.
import { createOwnedExternalReceiverProtocol, startOwnedExternalReceiver } from '../scripts/raycast-owned-external-receiver-runtime.mjs'

const owner = { nonce: 'a'.repeat(32), pid: 72, executable: '/private/fixture/Receiver.app/Contents/MacOS/Electron' }
const frame = (status: string, sequence: number, phase: string, extra = {}) => ({ type: 'owned-external-receiver', ...owner, status, sequence, phase, visible: phase !== 'idle', focused: phase !== 'idle', fieldMatches: phase === 'selection', selectionMatches: phase === 'selection', ...extra })

test('receiver control is correlated to one original process, nonce, sequence and phase', () => {
  const protocol = createOwnedExternalReceiverProtocol(owner)
  protocol.accept(frame('ready', 0, 'idle'))
  const arm = protocol.command('arm-selection')
  assert.deepEqual(arm, { type: 'owned-external-receiver', nonce: owner.nonce, sequence: 1, operation: 'arm-selection' })
  assert.throws(() => protocol.command('snapshot'), /pending/)
  protocol.accept(frame('armed', 1, 'selection'))
  protocol.command('snapshot')
  protocol.accept(frame('snapshot', 2, 'selection'))
  protocol.command('arm-paste')
  protocol.accept(frame('armed', 3, 'paste'))
  protocol.command('snapshot')
  protocol.accept(frame('snapshot', 4, 'paste', { fieldMatches: true }))
  protocol.command('quit')
  protocol.accept(frame('quitting', 5, 'paste', { fieldMatches: true }))
  assert.equal(protocol.snapshot().quitting, true)
  assert.throws(() => protocol.command('snapshot'), /quitting/)
})

test('receiver receipts cannot redirect control or smuggle unrelated field contents', () => {
  for (const extra of [{ nonce: 'b'.repeat(32) }, { pid: 73 }, { executable: '/Applications/Other.app' }, { sequence: 1 }, { text: 'private text' }, { visible: true }, { focused: true }]) {
    const protocol = createOwnedExternalReceiverProtocol(owner)
    assert.throws(() => protocol.accept(frame('ready', 0, 'idle', extra)), /receiver/i)
  }
  const protocol = createOwnedExternalReceiverProtocol(owner)
  protocol.accept(frame('ready', 0, 'idle'))
  assert.throws(() => protocol.command('arm-paste'), /phase/)
  assert.throws(() => protocol.command('arbitrary-script'), /operation/)
  protocol.command('arm-selection')
  assert.throws(() => protocol.accept(frame('armed', 1, 'paste')), /phase/)
  assert.throws(() => protocol.accept(frame('armed', 1, 'selection', { selectionMatches: false })), /selection/i)
})

test('display authority alone cannot launch a separate receiver', async () => {
  let spawned = false
  await assert.rejects(startOwnedExternalReceiver({ approved: false, prepared: {}, onSpawn: () => { spawned = true }, signal: new AbortController().signal }), /external receiver.*approval/i)
  assert.equal(spawned, false)
})

test('paste-only continuation has a distinct idle-only command and exact empty-field receipt', () => {
  const protocol = createOwnedExternalReceiverProtocol(owner)
  protocol.accept(frame('ready', 0, 'idle'))
  protocol.command('arm-paste-only')
  protocol.accept(frame('armed', 1, 'paste'))
  assert.equal(protocol.snapshot().phase, 'paste')
  assert.throws(() => protocol.command('arm-paste-only'), /phase/)
  protocol.command('quit')
  protocol.accept(frame('quitting', 2, 'paste'))
})
