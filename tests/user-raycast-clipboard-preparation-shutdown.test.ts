import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  publishPreparedUserRaycastClipboard,
  withIsolatedUserRaycastClipboardPreparation,
} from '../src/user-raycast-mac-clipboard.ts'
import { createUserRaycastClipboardPreparer } from '../src/user-raycast-clipboard-preparer.ts'

type NativeBridge = Parameters<typeof withIsolatedUserRaycastClipboardPreparation>[0]
const textWire = JSON.stringify({ kind: 'copy', content: { text: 'Shutdown fixture' }, concealed: false })
const fileWire = JSON.stringify({ kind: 'copy', content: { file: '/tmp/shutdown-image.png' }, concealed: false })

function fixture(basePrepare: NativeBridge['prepare']) {
  const calls: string[] = [], receipt = Object.freeze({ handle: 'base-receipt' })
  let workerStarts = 0
  const broker = createUserRaycastClipboardPreparer({
    nodePath: process.execPath,
    workerPath: '/tmp/fixture/clipboard-preparer.mjs',
    onProcess: () => { workerStarts++ },
  })
  const bridge: NativeBridge = {
    prepare: wire => { calls.push(`prepare:${wire}`); return basePrepare(wire) },
    write: value => { calls.push('write'); assert.equal(value, receipt); return true },
    discard: value => { calls.push('discard'); assert.equal(value, receipt) },
    attachPreparedImage: () => { calls.push('attach-image') },
  }
  const wrapped = withIsolatedUserRaycastClipboardPreparation(bridge, broker, () => true)
  const publish = (wire: string) => publishPreparedUserRaycastClipboard(wire, () => true, wrapped)
  return { broker, calls, publish, receipt, workerStarts: () => workerStarts }
}

for (const [label, wire] of [['plain text', textWire], ['optional image', fileWire]] as const) test(`broker close waits for an in-flight ${label} base preparation`, async t => {
  let release!: (value: unknown) => void, started!: () => void
  const preparationStarted = new Promise<void>(resolve => { started = resolve })
  const prepared = new Promise<unknown>(resolve => { release = resolve })
  const f = fixture(async actualWire => { assert.equal(actualWire, wire); started(); return prepared })

  const pendingWrite = f.publish(wire)
  let closing: Promise<void> | undefined
  t.after(async () => {
    release(f.receipt)
    await Promise.allSettled([pendingWrite, ...(closing ? [closing] : [])])
    await f.broker.close()
  })
  await preparationStarted
  let closeSettled = false
  closing = f.broker.close().then(() => { closeSettled = true })
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(closeSettled, false, 'close must retain the registered preparation while base preparation is pending')
  assert.deepEqual(f.calls, [`prepare:${wire}`])

  release(f.receipt)
  await assert.rejects(pendingWrite, /preparation is no longer current/)
  await closing
  assert.equal(closeSettled, true)
  assert.deepEqual(f.calls, [`prepare:${wire}`, 'discard'])
  assert.equal(f.workerStarts(), 0)
})

test('closed preparer refuses future wrapped requests before base preparation', async () => {
  let baseCalls = 0
  const f = fixture(async () => { baseCalls++; return f.receipt })
  await f.broker.close()
  await assert.rejects(f.publish(textWire), /closed|no longer current/i)
  assert.equal(baseCalls, 0)
  assert.equal(f.calls.includes('discard'), false)
  assert.equal(f.workerStarts(), 0)
})

test('close waits for a held base preparation failure without inventing a receipt to release', async t => {
  let reject!: (error: Error) => void, started!: () => void
  const preparationStarted = new Promise<void>(resolve => { started = resolve })
  const prepared = new Promise<unknown>((_resolve, rejectPromise) => { reject = rejectPromise })
  const f = fixture(async () => { started(); return prepared })
  const pendingWrite = f.publish(textWire)
  let closing: Promise<void> | undefined
  t.after(async () => {
    reject(Error('Fixture cleanup rejection'))
    await Promise.allSettled([pendingWrite, ...(closing ? [closing] : [])])
    await f.broker.close()
  })
  await preparationStarted
  let closeSettled = false
  closing = f.broker.close().then(() => { closeSettled = true })
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(closeSettled, false)
  reject(Error('Fixture base preparation failed'))
  await assert.rejects(pendingWrite, /Fixture base preparation failed/)
  await closing
  assert.equal(closeSettled, true)
  assert.equal(f.calls.includes('discard'), false)
  assert.equal(f.calls.includes('write'), false)
  assert.equal(f.workerStarts(), 0)
})
