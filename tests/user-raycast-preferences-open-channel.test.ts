import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { createUserRaycastReadChannel } from '../src/user-raycast-read.ts'
import { isUserRaycastPreferenceOpenRequest } from '../src/user-raycast-preference-contract.ts'

const identity = { extensionId: 'preferences-fixture', sessionId: 'settings-session', revision: 3 }
function fixture(t: TestContext, revision = 3, timeoutMs = 10000) {
  const frames: any[] = []
  const channel = createUserRaycastReadChannel({ ...identity, revision: () => revision }, frame => frames.push(frame), {
    channel: 'preferences', label: 'Extension preferences', timeoutMs,
    isRequest: isUserRaycastPreferenceOpenRequest,
    snapshot: (_request, value) => value === null ? null : typeof value === 'string' && new TextEncoder().encode(value).byteLength <= 512 * 1024 ? value : undefined,
  })
  t.after(() => channel.close())
  const result = (index: number, fields: object = {}) => {
    const sent = frames.filter(frame => frame.type === 'preferences-open')[index]!
    return { type: 'preferences-result', extensionId: sent.extensionId, sessionId: sent.sessionId, revision: sent.revision, requestId: sent.requestId, succeeded: true, result: null, ...fields }
  }
  return { channel, frames, result }
}

test('preferences open awaits its exact owned null acknowledgement', async t => {
  const f = fixture(t), pending = f.channel.lookup({})
  assert.deepEqual(f.frames, [{ type: 'preferences-open', ...identity, requestId: 'preferences-1', request: {} }])
  for (const fields of [{ extensionId: 'foreign' }, { sessionId: 'replaced' }, { revision: 4 }, { requestId: 'preferences-2' }, { requestId: 'preferences-01' }, { extra: true }]) {
    assert.throws(() => f.channel.receive(f.result(0, fields)), /Unowned/)
  }
  assert.equal(f.channel.receive({ ...f.result(0), type: 'clipboard-result' }), false)
  assert.equal(f.channel.receive(f.result(0)), true)
  assert.equal(await pending, null)
  const wrong = f.channel.lookup({})
  void wrong.catch(() => {})
  assert.equal(f.channel.receive(f.result(1, { result: false })), true)
  await assert.rejects(wrong, /invalid or oversized/)
  const good = f.channel.lookup({})
  assert.equal(f.channel.receive(f.result(2)), true)
  assert.equal(await good, null)
})

test('preferences requests accept only empty plain data records without getters', async t => {
  const f = fixture(t), getter = Object.defineProperty({}, 'name', { enumerable: true, get() { throw Error('must not read') } })
  for (const value of [null, [], { name: 'app' }, { [Symbol('extra')]: true }, Object.assign(Object.create({ inherited: true }), {}), getter]) {
    await assert.rejects(f.channel.lookup(value as any), /Invalid extension preferences request/)
  }
  assert.deepEqual(f.frames, [])
})

test('preferences open has eight pending slots, monotonic IDs, timeout cancellation, and close drains late replies', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const f = fixture(t), pending = Array.from({ length: 8 }, () => f.channel.lookup({}).then(value => ({ value }), error => ({ error: String(error) })))
  try {
    await assert.rejects(f.channel.lookup({}), /busy/)
    assert.deepEqual(f.frames.map(frame => frame.requestId), Array.from({ length: 8 }, (_, index) => `preferences-${index + 1}`))
    t.mock.timers.tick(10000)
    for (const result of await Promise.all(pending)) assert.match((result as { error: string }).error, /timed out/)
    assert.equal(f.frames.filter(frame => frame.type === 'preferences-cancel').length, 8)
    const next = f.channel.lookup({})
    void next.catch(() => {})
    assert.equal(f.frames.filter(frame => frame.type === 'preferences-open').at(-1)?.requestId, 'preferences-9')
    f.channel.receive(f.result(0)) // a well-formed response after cancellation is ignored
    assert.equal(f.channel.receive(f.result(8)), true)
    assert.equal(await next, null)
    const closed = f.channel.lookup({})
    void closed.catch(() => {})
    f.channel.close()
    await assert.rejects(closed, /closed/)
    assert.equal(f.channel.receive(f.result(9)), true)
    await assert.rejects(f.channel.lookup({}), /closed/)
  } finally { f.channel.close(); t.mock.timers.reset() }
})

test('preference results enforce the sanitized wire-size limit', async t => {
  const f = fixture(t), pending = f.channel.lookup({})
  void pending.catch(() => {})
  const value = 'x'.repeat(1024 * 1024 + 1)
  assert.equal(f.channel.receive(f.result(0, { result: value })), true)
  await assert.rejects(pending, /invalid or oversized/)
  const recovered = f.channel.lookup({})
  assert.equal(f.channel.receive(f.result(1)), true)
  assert.equal(await recovered, null)
  f.channel.close()
})
