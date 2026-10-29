import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { createUserRaycastReadChannel } from '../src/user-raycast-read.ts'
import { isUserRaycastInternalOpenRequest } from '../src/user-raycast-internal-link.ts'

const identity = { extensionId: 'internal-fixture', sessionId: 'source-session' }
const request = { url: 'raycast://extensions/Studio/tools/run' }

function fixture(t: TestContext) {
  const frames: any[] = [], channel = createUserRaycastReadChannel({ ...identity, revision: () => -1 }, frame => frames.push(frame), {
    channel: 'internal', label: 'Internal link', isRequest: isUserRaycastInternalOpenRequest,
    snapshot: (_request, value) => value === null ? null : undefined,
  })
  t.after(() => channel.close())
  const result = (index: number, fields: object = {}) => {
    const sent = frames.filter(frame => frame.type === 'internal-open')[index]!
    return { type: 'internal-result', extensionId: sent.extensionId, sessionId: sent.sessionId, revision: sent.revision, requestId: sent.requestId, succeeded: true, result: null, ...fields }
  }
  return { channel, frames, result }
}

test('internal open emits its own bounded frame with the exact URL and accepts only its null receipt', async t => {
  const f = fixture(t), pending = f.channel.lookup(request)
  assert.deepEqual(f.frames, [{ type: 'internal-open', ...identity, revision: 0, requestId: 'internal-1', request }])
  for (const fields of [{ extensionId: 'foreign' }, { sessionId: 'replaced' }, { revision: 1 }, { requestId: 'internal-2' }, { extra: true }]) assert.throws(() => f.channel.receive(f.result(0, fields)), /Unowned/)
  assert.equal(f.channel.receive({ ...f.result(0), type: 'command-launch-result' }), false)
  assert.equal(f.channel.receive(f.result(0)), true)
  assert.equal(await pending, null)

  const paletteUrl = `raycast://${'a'.repeat(4086)}`
  const palette = f.channel.lookup({ url: paletteUrl })
  assert.equal(f.frames.at(-1)?.request.url, paletteUrl)
  assert.equal(f.channel.receive(f.result(1)), true)
  assert.equal(await palette, null)
  await assert.rejects(f.channel.lookup({ url: `raycast://${'a'.repeat(4087)}` }), /Invalid internal link request/)
})

test('internal open rejects forged results without accepting a non-null value', async t => {
  const f = fixture(t), pending = f.channel.lookup(request)
  assert.equal(f.channel.receive(f.result(0, { result: { accepted: true } })), true)
  await assert.rejects(pending, /invalid or oversized/)
})

test('internal open enforces eight pending requests and ignores late results after timeout', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const f = fixture(t), pending = Array.from({ length: 8 }, () => f.channel.lookup(request).then(value => ({ value }), error => ({ error: String(error) })))
  try {
    await assert.rejects(f.channel.lookup(request), /busy/)
    assert.deepEqual(f.frames.map(frame => frame.requestId), Array.from({ length: 8 }, (_, index) => `internal-${index + 1}`))
    t.mock.timers.tick(10000)
    for (const outcome of await Promise.all(pending)) assert.match((outcome as { error: string }).error, /timed out/)
    assert.equal(f.frames.filter(frame => frame.type === 'internal-cancel').length, 8)
    const next = f.channel.lookup(request)
    assert.equal(f.channel.receive(f.result(0)), true)
    assert.equal(f.channel.receive(f.result(8)), true)
    assert.equal(await next, null)
  } finally { f.channel.close(); t.mock.timers.reset() }
})

test('internal open cancellation, pre-abort, close, and late receipts never borrow another request', async t => {
  const f = fixture(t), aborted = new AbortController(); aborted.abort()
  await assert.rejects(f.channel.lookup(request, aborted.signal), /no longer current/)
  assert.equal(f.frames.length, 0)

  const controller = new AbortController(), cancelled = f.channel.lookup(request, controller.signal)
  void cancelled.catch(() => {})
  controller.abort()
  await assert.rejects(cancelled, /no longer current/)
  assert.deepEqual(f.frames.map(frame => frame.type), ['internal-open', 'internal-cancel'])
  assert.equal(f.channel.receive(f.result(0)), true)

  const closing = f.channel.lookup(request)
  void closing.catch(() => {})
  f.channel.close()
  await assert.rejects(closing, /closed/)
  assert.equal(f.channel.receive(f.result(1)), true)
  await assert.rejects(f.channel.lookup(request), /closed/)
})
