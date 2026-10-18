import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { createUserRaycastReadChannel } from '../src/user-raycast-read.ts'

const identity = { extensionId: 'window-fixture', sessionId: 'window-session', revision: 7 }
type WindowRequest = Readonly<{ clearRootSearch: boolean; popToRootType: 'default' | 'immediate' | 'suspended' }>
function isWindowRequest(value: unknown): value is WindowRequest {
  if (!value || typeof value !== 'object' || Array.isArray(value) || ![null, Object.prototype].includes(Object.getPrototypeOf(value))) return false
  const keys = Reflect.ownKeys(value)
  if (keys.length !== 2 || !keys.includes('clearRootSearch') || !keys.includes('popToRootType')) return false
  const descriptors = Object.getOwnPropertyDescriptors(value)
  if (Object.values(descriptors).some(entry => !entry.enumerable || !Object.hasOwn(entry, 'value'))) return false
  return typeof descriptors.clearRootSearch?.value === 'boolean'
    && ['default', 'immediate', 'suspended'].includes(descriptors.popToRootType?.value)
}
function fixture(t: TestContext, revision = 7, timeoutMs = 10000) {
  const frames: any[] = []
  const channel = createUserRaycastReadChannel({ ...identity, revision: () => revision }, frame => frames.push(frame), {
    channel: 'window', label: 'Close main window', timeoutMs, isRequest: isWindowRequest,
    snapshot: (_request, value) => value === null ? null : undefined,
  })
  t.after(() => channel.close())
  const request = Object.freeze({ clearRootSearch: true, popToRootType: 'immediate' as const })
  const result = (index: number, fields: object = {}) => {
    const sent = frames.filter(frame => frame.type === 'window-close')[index]!
    return { type: 'window-result', extensionId: sent.extensionId, sessionId: sent.sessionId, revision: sent.revision, requestId: sent.requestId, succeeded: true, result: null, ...fields }
  }
  return { channel, frames, request, result }
}

test('closeMainWindow waits for its exact owned null result and snapshots options', async t => {
  const f = fixture(t), options = { clearRootSearch: true, popToRootType: 'immediate' as const }, pending = f.channel.lookup(options)
  void pending.catch(() => {})
  options.clearRootSearch = false
  assert.deepEqual(f.frames, [{ type: 'window-close', ...identity, requestId: 'window-1', request: f.request }])
  assert.equal(Object.isFrozen(f.frames[0]!.request), true)
  for (const fields of [{ extensionId: 'foreign' }, { sessionId: 'replaced' }, { revision: 8 }, { requestId: 'window-2' }, { requestId: 'window-01' }, { extra: true }]) {
    assert.throws(() => f.channel.receive(f.result(0, fields)), /Unowned/)
  }
  assert.equal(f.channel.receive({ ...f.result(0), type: 'clipboard-result' }), false)
  assert.equal(f.channel.receive(f.result(0)), true)
  assert.equal(await pending, null)
  const invalid = f.channel.lookup(f.request)
  void invalid.catch(() => {})
  assert.equal(f.channel.receive(f.result(1, { result: false })), true)
  await assert.rejects(invalid, /invalid or oversized/)
  const recovered = f.channel.lookup(f.request)
  assert.equal(f.channel.receive(f.result(2)), true)
  assert.equal(await recovered, null)
})

test('window close options reject accessors, inherited, extra, and malformed fields before dispatch', async t => {
  const f = fixture(t), getter = Object.defineProperty({ popToRootType: 'default' }, 'clearRootSearch', { enumerable: true, get() { throw Error('must not read') } })
  for (const value of [null, [], {}, { clearRootSearch: true }, { clearRootSearch: true, popToRootType: 'root' }, { clearRootSearch: true, popToRootType: 'default', extra: true },
    Object.assign(Object.create({ inherited: true }), { clearRootSearch: true, popToRootType: 'default' }), getter, { clearRootSearch: true, popToRootType: 'default', [Symbol('extra')]: true }]) {
    await assert.rejects(f.channel.lookup(value as any), /Invalid close main window request/)
  }
  assert.deepEqual(f.frames, [])
})

test('window close has eight pending slots, monotonic IDs, timeout cancellation, and ignores late results after close', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const f = fixture(t), pending = Array.from({ length: 8 }, () => f.channel.lookup(f.request).then(value => ({ value }), error => ({ error: String(error) })))
  try {
    await assert.rejects(f.channel.lookup(f.request), /busy/)
    assert.deepEqual(f.frames.map(frame => frame.requestId), Array.from({ length: 8 }, (_, index) => `window-${index + 1}`))
    t.mock.timers.tick(10000)
    for (const result of await Promise.all(pending)) assert.match((result as { error: string }).error, /timed out/)
    assert.equal(f.frames.filter(frame => frame.type === 'window-cancel').length, 8)
    const next = f.channel.lookup(f.request)
    void next.catch(() => {})
    assert.equal(f.frames.filter(frame => frame.type === 'window-close').at(-1)?.requestId, 'window-9')
    f.channel.receive(f.result(0))
    assert.equal(f.channel.receive(f.result(8)), true)
    assert.equal(await next, null)
    const closing = f.channel.lookup(f.request)
    void closing.catch(() => {})
    f.channel.close()
    await assert.rejects(closing, /closed/)
    assert.equal(f.channel.receive(f.result(9)), true)
    await assert.rejects(f.channel.lookup(f.request), /closed/)
  } finally { f.channel.close(); t.mock.timers.reset() }
})
