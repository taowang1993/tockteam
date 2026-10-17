import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { createUserRaycastReadChannel } from '../src/user-raycast-read.ts'
import { isUserRaycastCommandLaunch } from '../src/user-raycast-launch.ts'

function fixture(t: TestContext) {
  const frames: any[] = [], channel = createUserRaycastReadChannel({ extensionId: 'launch-fixture', sessionId: 'source-session', revision: () => -1 }, frame => frames.push(frame), { channel: 'launch', label: 'Command launch', isRequest: isUserRaycastCommandLaunch, snapshot: (_request, value) => value === null ? null : undefined })
  t.after(() => channel.close())
  const result = (index: number, fields: object = {}) => { const sent = frames[index]; return { type: 'launch-result', extensionId: sent.extensionId, sessionId: sent.sessionId, revision: sent.revision, requestId: sent.requestId, succeeded: true, result: null, ...fields } }
  return { channel, frames, result }
}
const intent = { name: 'target', type: 'background' as const }

test('the private launch channel has its own bounded sequence and acknowledges only exact null receipts', async t => {
  const f = fixture(t), pending = f.channel.lookup(intent)
  assert.deepEqual(f.frames, [{ type: 'command-launch', extensionId: 'launch-fixture', sessionId: 'source-session', revision: 0, requestId: 'launch-1', request: intent }])
  for (const fields of [{ extensionId: 'foreign' }, { sessionId: 'replaced' }, { revision: 1 }, { requestId: 'launch-2' }, { requestId: 'launch-01' }, { extra: true }]) assert.throws(() => f.channel.receive(f.result(0, fields)), /Unowned/)
  assert.equal(f.channel.receive(f.result(0, { type: 'clipboard-result' })), false)
  f.channel.receive(f.result(0)); assert.equal(await pending, null)
  const bad = f.channel.lookup(intent); f.channel.receive(f.result(1, { result: { succeeded: true } })); await assert.rejects(bad, /invalid or oversized/)
  const valid = f.channel.lookup(intent); f.channel.receive(f.result(2)); assert.equal(await valid, null)
})

test('un-normalized SDK fields and getter payloads never enter the private channel', async t => {
  const f = fixture(t); let reads = 0
  const getter = Object.defineProperty({ type: 'background' }, 'name', { enumerable: true, get() { reads++; return 'target' } })
  for (const value of [getter, { ...intent, context: null }, { ...intent, context: { date: new Date() } }, { ...intent, context: { buffer: Buffer.from('Data') } }, { ...intent, arguments: undefined }, { ...intent, source: 'Other' }]) await assert.rejects(f.channel.lookup(value as any), /Invalid command launch/)
  assert.equal(reads, 0); assert.deepEqual(f.frames, [])
})

test('launch timeouts, eight-call backpressure, close and crossed results cannot settle another request', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const f = fixture(t), pending = Array.from({ length: 8 }, () => f.channel.lookup(intent).then(value => ({ value }), error => ({ error: String(error) })))
  await assert.rejects(f.channel.lookup(intent), /busy/); assert.equal(f.frames.length, 8)
  t.mock.timers.tick(10000); for (const result of await Promise.all(pending)) assert.match((result as { error: string }).error, /timed out/)
  assert.equal(f.frames.filter(frame => frame.type === 'launch-cancel').length, 8)
  const next = f.channel.lookup(intent); f.channel.receive(f.result(0)); f.channel.receive(f.result(16)); assert.equal(await next, null)
  const closed = f.channel.lookup(intent); f.channel.close(); await assert.rejects(closed, /closed/); f.channel.receive(f.result(17)); await assert.rejects(f.channel.lookup(intent), /closed/)
})
