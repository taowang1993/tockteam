import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { createUserRaycastSelectionLookup, snapshotUserRaycastFinderItems } from '../src/user-raycast-selection.ts'

const owner = { extensionId: 'finder-fixture', sessionId: 'finder-session', revision: () => 9 }
const settle = (promise: Promise<unknown>): Promise<{ value?: unknown; error?: string }> => promise.then(value => ({ value }), error => ({ error: error instanceof Error ? error.message : String(error) }))
function fixture(t: TestContext) {
  let revision = 9
  const frames: Array<Record<string, unknown>> = []
  const transport = createUserRaycastSelectionLookup({ ...owner, revision: () => revision }, frame => { frames.push(frame as Record<string, unknown>) })
  t.after(() => transport.close())
  const reply = (request: Record<string, unknown>, result: unknown, changes: Record<string, unknown> = {}) => transport.receive({
    type: 'selection-result', extensionId: owner.extensionId, sessionId: owner.sessionId, revision: request.revision,
    requestId: request.requestId, succeeded: true, result, ...changes,
  })
  return { transport, frames, reply, setRevision: (value: number) => { revision = value } }
}

test('Finder result snapshots are frozen copies with exact canonical paths', () => {
  const input = [{ path: '/Users/tao/桌面/one.txt' }, { path: '/tmp/two' }]
  const result = snapshotUserRaycastFinderItems(input)
  assert.deepEqual(result, input)
  assert.notEqual(result, input)
  assert.notEqual(result![0], input[0])
  assert.equal(Object.isFrozen(result), true)
  assert.equal(Object.isFrozen(result![0]), true)
  assert.equal(snapshotUserRaycastFinderItems([])?.length, 0)
})

test('Finder snapshots reject non-plain, sparse, duplicate, noncanonical and oversized records', () => {
  const accessor = Object.defineProperty({}, 'path', { enumerable: true, get() { throw Error('must not execute') } })
  const inherited = Object.assign(Object.create({ path: '/tmp/inherited' }), {})
  const hidden = Object.defineProperty({}, 'path', { value: '/tmp/hidden' })
  const sparse = new Array(1)
  const invalid: unknown[] = [null, undefined, {}, 'x', sparse, [null], [accessor], [inherited], [hidden],
    [{ path: '/tmp/a', extra: true }], [{ path: '/tmp/a', [Symbol('extra')]: true }],
    [{ path: 'relative' }], [{ path: '/tmp/../a' }], [{ path: '/tmp/./a' }], [{ path: '/tmp//a' }],
    [{ path: '/tmp/a/' }], [{ path: '/tmp/a' }, { path: '/tmp/a' }],
    Array.from({ length: 257 }, (_, index) => ({ path: `/tmp/${index}` })), [{ path: `/${'x'.repeat(4096)}` }],
    [{ path: `/tmp/${'x'.repeat(65536)}` }], [{ path: '/tmp/\ud800' }]]
  for (const value of invalid) assert.equal(snapshotUserRaycastFinderItems(value), undefined)
})

test('Finder reads use the shared selection sequence and exact private request shape', async t => {
  const f = fixture(t), pending = settle(f.transport.lookup({ kind: 'finder' }))
  assert.deepEqual(f.frames, [{ type: 'selection-read', extensionId: owner.extensionId, sessionId: owner.sessionId, revision: 9, requestId: 'selection-1', request: { kind: 'finder' } }])
  assert.equal(f.reply(f.frames[0]!, [{ path: '/tmp/one' }, { path: '/tmp/two' }]), true)
  assert.deepEqual(await pending, { value: [{ path: '/tmp/one' }, { path: '/tmp/two' }] })
})

test('Finder request and response admission reject unknown, inherited, stale and malformed data', async t => {
  const f = fixture(t)
  const accessor = Object.defineProperty({}, 'kind', { enumerable: true, get() { throw Error('must not execute') } })
  const inherited = Object.assign(Object.create({ kind: 'finder' }), {})
  const hidden = Object.defineProperty({}, 'kind', { value: 'finder' })
  for (const value of [accessor, inherited, hidden, { kind: 'finder', extra: true }, null, []]) {
    assert.match((await settle(f.transport.lookup(value as { kind: 'finder' })).then(result => result.error ?? '')).toLowerCase(), /invalid.*request/)
  }
  const pending = settle(f.transport.lookup({ kind: 'finder' })), request = f.frames[0]!
  assert.equal(f.transport.receive({ type: 'native-result', extensionId: owner.extensionId, sessionId: owner.sessionId, revision: 9, requestId: 'selection-1', succeeded: true, result: 'wrong channel' }), false)
  assert.throws(() => f.reply(request, [{ path: '/tmp/one' }], { sessionId: 'other-session' }), /Unowned.*selection|Finder/i)
  f.setRevision(10)
  assert.equal(f.reply(request, [{ path: '/tmp/one' }]), true)
  assert.deepEqual(await pending, { value: [{ path: '/tmp/one' }] })
})

test('Finder failures, timeout, capacity and close follow the shared bounded selection lifecycle', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const f = fixture(t), reads = Array.from({ length: 8 }, () => settle(f.transport.lookup({ kind: 'finder' })))
  assert.match((await settle(f.transport.lookup({ kind: 'finder' })).then(result => result.error ?? '')).toLowerCase(), /busy/)
  f.reply(f.frames[0]!, [{ path: '/tmp/first' }]); await reads[0]
  for (const request of f.frames.slice(1, 8)) f.reply(request!, [{ path: '/tmp/remaining' }])
  await Promise.all(reads.slice(1))
  const timed = settle(f.transport.lookup({ kind: 'finder' }))
  assert.equal(f.frames.at(-1)!.requestId, 'selection-9')
  t.mock.timers.tick(10000)
  assert.match((await timed).error!, /timed out/i)
  assert.equal(f.frames.at(-1)!.type, 'selection-cancel')
  const next = settle(f.transport.lookup({ kind: 'finder' }))
  assert.equal(f.frames.at(-1)!.requestId, 'selection-10')
  f.reply(f.frames.at(-1)!, [{ path: '/tmp/after-timeout' }])
  assert.deepEqual(await next, { value: [{ path: '/tmp/after-timeout' }] })
  const held = settle(f.transport.lookup({ kind: 'finder' }))
  f.transport.close()
  assert.match((await held).error!, /closed/i)
  assert.match((await settle(f.transport.lookup({ kind: 'finder' })).then(result => result.error ?? '')).toLowerCase(), /closed/)
})

for (const cause of ['abort', 'close', 'fill capacity']) {
  test('Finder retirement during revision capture prevents dispatch after ' + cause, async t => {
    const controller = new AbortController()
    const frames: unknown[] = []
    const nested: Promise<unknown>[] = []
    let first = true
    function revision(): number {
      if (first) {
        first = false
        if (cause === 'abort') controller.abort()
        else if (cause === 'close') channel.close()
        else for (let i = 0; i < 8; i++) nested.push(settle(channel.lookup({ kind: 'finder' })))
      }
      return 9
    }
    const channel = createUserRaycastSelectionLookup({ ...owner, revision }, frame => frames.push(frame))
    t.after(() => channel.close())
    const pending = settle(channel.lookup({ kind: 'finder' }, controller.signal))
    const sent = frames.length
    channel.close()
    await Promise.all(nested)
    assert.equal(sent, cause === 'fill capacity' ? 8 : 0)
    assert.match((await pending).error!, cause === 'abort' ? /no longer current/ : cause === 'close' ? /closed/ : /busy/)
  })
}

for (const order of ['abort first', 'reply first']) {
  test('Finder retirement respects the first event inside send with ' + order, async t => {
    const controller = new AbortController()
    const events: string[] = []
    const items = [{ path: '/fixture/selected' }]
    const channel = createUserRaycastSelectionLookup(owner, frame => {
      const { type, requestId } = frame as { type: string; requestId: string }
      events.push(type)
      if (type !== 'selection-read') return
      if (order === 'abort first') controller.abort()
      channel.receive({ type: 'selection-result', extensionId: owner.extensionId, sessionId: owner.sessionId,
        revision: 9, requestId, succeeded: true, result: items })
      if (order === 'reply first') controller.abort()
    })
    t.after(() => channel.close())
    const result = await settle(channel.lookup({ kind: 'finder' }, controller.signal))
    if (order === 'abort first') {
      assert.deepEqual(result, { error: 'Selection is no longer current' })
      assert.deepEqual(events, ['selection-read', 'selection-cancel'])
    } else {
      assert.deepEqual(result, { value: items })
      assert.deepEqual(events, ['selection-read'])
    }
  })
}
