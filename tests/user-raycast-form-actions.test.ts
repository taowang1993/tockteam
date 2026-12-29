import assert from 'node:assert/strict'
import { getEventListeners } from 'node:events'
import { test } from 'node:test'
import { observeFormActions } from './fixtures/user-raycast-form-actions.ts'

const owner = { webContentsId: 17 }
const frame = { sessionId: 'one', revision: 1, extensionId: 'form-probe', type: 'ready' } as const
const reply = { ...frame, revision: 2, type: 'outcome', eventId: 'submit', succeeded: true } as const

test('slow form action waits for its own outcome without sending twice', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const observer = observeFormActions(t.signal), send = t.mock.fn(() => {})
  const post = (msg: (typeof observer.messages)[number]) => observer.handlers.onMessage(owner, msg)
  post(reply)
  const pending = observer.act({ send }, owner, frame, reply.eventId)
  t.mock.timers.tick(3400)
  post({ ...reply, eventId: 'unrelated' })
  post({ ...reply, sessionId: 'prior' })
  observer.handlers.onMessage(owner, { ...frame, type: 'patch', revision: 2 })
  await assert.rejects(observer.act({ send }, owner, frame, reply.eventId), /already pending/)
  const failed = { ...reply, succeeded: false, message: 'Could not persist' }
  post(failed)
  assert.equal(await pending, failed)
  assert.equal(send.mock.callCount(), 1)
  assert.equal(observer.messages.length, 5)
  assert.equal(await observer.act({ send() { post(reply) } }, owner, frame, reply.eventId), reply)
})

test('missing form outcome times out and a previous reply is ignored after restart', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const controller = new AbortController(), observer = observeFormActions(controller.signal)
  const pending = observer.act({ send() {} }, owner, frame, reply.eventId)
  const expired = assert.rejects(pending, /Timed out/)
  t.mock.timers.tick(10_000)
  await expired
  observer.handlers.onMessage(owner, reply)
  const second = observer.act({ send() {} }, owner, frame, reply.eventId)
  observer.handlers.onError(owner, Error('Worker exited'))
  await assert.rejects(second, /Worker exited/)
  assert.deepEqual(observer.errors, ['Worker exited'])
  assert.equal(getEventListeners(controller.signal, 'abort').length, 0)
})

test('cancellation and rejected dispatch release the pending form action', async () => {
  const controller = new AbortController(), observer = observeFormActions(controller.signal)
  await assert.rejects(observer.act({ send() { throw Error('stale action') } }, owner, frame, reply.eventId), /stale action/)
  await assert.rejects(observer.act({ async send() { throw Error('worker closed') } }, owner, frame, reply.eventId), /worker closed/)
  const pending = observer.act({ send() {} }, owner, frame, reply.eventId)
  controller.abort(Error('stopped'))
  await assert.rejects(pending, /stopped/)
  await assert.rejects(observer.act({ send() { assert.fail('unexpected send') } }, owner, frame, reply.eventId), /stopped/)
  assert.equal(getEventListeners(controller.signal, 'abort').length, 0)
})
