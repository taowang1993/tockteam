import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createUserRaycastCloseReceipt } from '../src/user-raycast-close-receipt.ts'
import type { UserRaycastHudOptions } from '../src/user-raycast-hud-contract.ts'

const identity = { sessionId: 'session-one', revision: 7, requestId: 'request-one' }
const options = Object.freeze({ clearRootSearch: true, popToRootType: 'suspended' as const })
const applied = { ...identity, disposition: 'applied' as const }
const discarded = { ...identity, disposition: 'discarded' as const }
function receipt(signal = new AbortController().signal, current: () => boolean = () => true, onApplied: (value: UserRaycastHudOptions) => void = () => {}) {
  return createUserRaycastCloseReceipt({ ...identity, options, signal, current, onApplied })
}

test('an exact applied acknowledgement settles its waiter and publishes frozen options once', async () => {
  const calls: unknown[] = [], item = receipt(undefined, undefined, value => calls.push(value))
  assert.equal(item.pending, true)
  item.receiveApplied(applied)
  await item.promise
  assert.equal(item.pending, false)
  assert.deepEqual(calls, [options])
  assert.equal(Object.isFrozen(calls[0]), true)
  assert.throws(() => item.receiveApplied(applied), /settled|pending|duplicate/i)
  assert.equal(calls.length, 1)
})

test('aborting rejects promptly but keeps late exact applied bookkeeping until receipt', async () => {
  const controller = new AbortController(), calls: unknown[] = [], item = receipt(controller.signal, () => true, value => calls.push(value))
  controller.abort()
  await assert.rejects(item.promise, /abort|cancel|current/i)
  assert.equal(item.pending, true)
  assert.deepEqual(calls, [])
  item.receiveApplied(applied)
  assert.equal(item.pending, false)
  assert.deepEqual(calls, [options])
  item.dispose()
})

test('a discarded acknowledgement rejects and never applies HUD options', async () => {
  const calls: unknown[] = [], item = receipt(undefined, undefined, value => calls.push(value))
  item.receiveApplied(discarded)
  await assert.rejects(item.promise, /discard|not applied|receipt/i)
  assert.equal(item.pending, false)
  assert.deepEqual(calls, [])
})

test('forged, mismatched, future, and owner-lost receipts leave the legitimate waiter intact', async () => {
  let live = true
  const item = receipt(undefined, () => live)
  for (const bad of [
    { ...applied, sessionId: 'foreign' },
    { ...applied, revision: 8 },
    { ...applied, requestId: 'other' },
  ]) assert.throws(() => item.receiveApplied(bad), /identity|current|receipt|owner/i)
  live = false
  assert.throws(() => item.receiveApplied(applied), /current|owner|receipt/i)
  assert.equal(item.pending, true)
  live = true
  item.receiveApplied(applied)
  await item.promise
})

test('dispose rejects an unresolved receipt and prevents later acknowledgement effects', async () => {
  const calls: unknown[] = [], item = receipt(undefined, () => true, value => calls.push(value))
  item.dispose()
  await assert.rejects(item.promise, /disposed|revoked|cancel|current/i)
  assert.equal(item.pending, false)
  assert.throws(() => item.receiveApplied(applied), /disposed|settled|pending|receipt/i)
  assert.deepEqual(calls, [])
})
