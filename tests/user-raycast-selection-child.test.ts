import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { createUserRaycastSelectionLookup } from '../src/user-raycast-selection.ts'

const owner = { extensionId: 'selection-fixture', sessionId: 'selection-session', revision: () => 4 }
const settle = (promise: Promise<unknown>): Promise<{ value?: unknown; error?: string }> => promise.then(value => ({ value }), error => ({ error: error instanceof Error ? error.message : String(error) }))
function fixture(t: TestContext) {
  let revision = 4
  const frames: Array<Record<string, unknown>> = []
  const transport = createUserRaycastSelectionLookup({ ...owner, revision: () => revision }, frame => { frames.push(frame as Record<string, unknown>) })
  t.after(() => transport.close())
  const reply = (request: Record<string, unknown>, result: unknown, changes: Record<string, unknown> = {}) => transport.receive({
    type: 'selection-result', extensionId: owner.extensionId, sessionId: owner.sessionId, revision: request.revision,
    requestId: request.requestId, succeeded: true, result, ...changes,
  })
  return { transport, frames, reply, setRevision: (value: number) => { revision = value } }
}

test('selected-text reads use the exact private request and preserve returned whitespace', async t => {
  const f = fixture(t), pending = settle(f.transport.lookup({ kind: 'text' }))
  assert.deepEqual(f.frames, [{ type: 'selection-read', extensionId: owner.extensionId, sessionId: owner.sessionId, revision: 4, requestId: 'selection-1', request: { kind: 'text' } }])
  assert.equal(f.reply(f.frames[0]!, '  Selected 李\n\tText  '), true)
  assert.deepEqual(await pending, { value: '  Selected 李\n\tText  ' })
})

test('selection request admission refuses extra, inherited, hidden and accessor data without invoking getters', async t => {
  const f = fixture(t)
  let reads = 0
  const getter = Object.defineProperty({}, 'kind', { enumerable: true, get() { reads++; return 'text' } })
  const inherited = Object.assign(Object.create({ kind: 'text' }), {})
  const hidden = Object.defineProperty({}, 'kind', { value: 'text' })
  for (const input of [getter, inherited, hidden, { kind: 'text', extra: true }, { kind: 'text', [Symbol('extra')]: true }, null, []]) {
    const result = await settle(f.transport.lookup(input as { kind: 'text' }))
    assert.match(result.error!, /Invalid selected text request/i)
  }
  assert.equal(reads, 0)
  assert.deepEqual(f.frames, [])
})

test('selection results enforce the original request identity and exact result envelope', async t => {
  const f = fixture(t), pending = settle(f.transport.lookup({ kind: 'text' })), request = f.frames[0]!
  assert.equal(f.transport.receive({ type: 'native-result', extensionId: owner.extensionId, sessionId: owner.sessionId, revision: 4, requestId: 'selection-1', succeeded: true, result: 'wrong channel' }), false)
  for (const changes of [{ sessionId: 'other-session' }, { extensionId: 'other-extension' }, { revision: 3 }, { requestId: 'selection-2' }, { succeeded: 1 }]) {
    assert.throws(() => f.reply(request, 'not accepted', changes), /Invalid|Unowned selected text result/i)
  }
  assert.equal(f.reply(request, 'wrong channel', { type: 'application-result' }), false)
  f.setRevision(5)
  assert.equal(f.reply(request, 'accepted from original revision'), true)
  assert.deepEqual(await pending, { value: 'accepted from original revision' })
})

test('selected text rejects empty, malformed, lossy and oversized provider results', async t => {
  const f = fixture(t)
  for (const value of ['', null, undefined, 1, {}, [], 'x'.repeat(65535), '李'.repeat(21845), '\ud800']) {
    const pending = settle(f.transport.lookup({ kind: 'text' }))
    f.reply(f.frames.at(-1)!, value)
    assert.equal((await pending).error, 'Selected text returned invalid or oversized results')
  }

  const atLimit = 'x'.repeat(65534)
  assert.equal(Buffer.byteLength(JSON.stringify(atLimit)), 65536)
  const pending = settle(f.transport.lookup({ kind: 'text' }))
  f.reply(f.frames.at(-1)!, atLimit)
  assert.deepEqual(await pending, { value: atLimit })
})

test('selection reads are bounded to eight pending requests and do not spend another sequence when busy', async t => {
  const f = fixture(t), reads = Array.from({ length: 8 }, () => settle(f.transport.lookup({ kind: 'text' })))
  assert.match((await settle(f.transport.lookup({ kind: 'text' }))).error!, /Selected text is busy/)
  assert.equal(f.frames.length, 8)
  assert.equal(f.reply(f.frames[0]!, 'first'), true)
  assert.deepEqual(await reads[0], { value: 'first' })
  const next = settle(f.transport.lookup({ kind: 'text' }))
  assert.equal(f.frames[8]!.requestId, 'selection-9')
  f.reply(f.frames[8]!, 'after capacity')
  assert.deepEqual(await next, { value: 'after capacity' })
  for (const request of f.frames.slice(1, 8)) f.reply(request!, 'remaining')
  await Promise.all(reads.slice(1))
})

test('timeouts send one cancellation, ignore late text, and permit a fresh lookup', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const f = fixture(t), timed = settle(f.transport.lookup({ kind: 'text' }))
  t.mock.timers.tick(9999)
  assert.equal(f.frames.length, 1)
  t.mock.timers.tick(1)
  assert.deepEqual(f.frames[1], { type: 'selection-cancel', extensionId: owner.extensionId, sessionId: owner.sessionId, revision: 4, requestId: 'selection-1' })
  assert.match((await timed).error!, /Selected text timed out/)
  assert.equal(f.reply(f.frames[0]!, 'late old text'), true)
  const fresh = settle(f.transport.lookup({ kind: 'text' }))
  assert.equal(f.frames[2]!.requestId, 'selection-2')
  f.reply(f.frames[2]!, 'fresh text')
  assert.deepEqual(await fresh, { value: 'fresh text' })
  t.mock.timers.tick(20000)
  assert.equal(f.frames.length, 3)
})

test('closing a selection channel rejects every pending read and future request', async t => {
  const f = fixture(t), pending = settle(f.transport.lookup({ kind: 'text' }))
  f.transport.close(); f.transport.close()
  assert.match((await pending).error!, /Selected text is closed/)
  assert.match((await settle(f.transport.lookup({ kind: 'text' }))).error!, /Selected text is closed/)
  assert.equal(f.frames.length, 1)
})
