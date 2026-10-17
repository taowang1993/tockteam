import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import * as clipboardModule from '../src/user-raycast-clipboard.ts'

type Request = Readonly<{ kind: 'content' | 'text' }>
type Channel = { lookup: (request: Request) => Promise<unknown>; receive: (value: unknown) => boolean; close: () => void }
function fixture(t: TestContext, revision = -1) {
  const make = (clipboardModule as Record<string, unknown>).createUserRaycastClipboardLookup
  assert.equal(typeof make, 'function', 'The private clipboard transport is required')
  const frames: Array<Record<string, unknown>> = []
  const channel = (make as (owner: object, send: (frame: object) => void) => Channel)({ extensionId: 'fixture', sessionId: 'session', revision: () => revision }, frame => { frames.push(frame as Record<string, unknown>) })
  t.after(() => channel.close())
  const reply = (frame: Record<string, unknown>, result: unknown = { text: 'Fixture' }, changes: Record<string, unknown> = {}) => channel.receive({ type: 'clipboard-result', extensionId: 'fixture', sessionId: 'session', revision: frame.revision, requestId: frame.requestId, succeeded: true, result, ...changes })
  return { channel, frames, reply, setRevision: (value: number) => { revision = value } }
}

test('private clipboard reads return data during module startup without granting native mutation authority', async t => {
  const f = fixture(t), pending = f.channel.lookup({ kind: 'content' })
  assert.deepEqual(f.frames, [{ type: 'clipboard-read', extensionId: 'fixture', sessionId: 'session', revision: 0, requestId: 'clipboard-1', request: { kind: 'content' } }])
  assert.equal(f.reply(f.frames[0]!), true)
  assert.deepEqual(await pending, { text: 'Fixture' })
})

const settle = (value: Promise<unknown>) => value.then(result => ({ result }), error => ({ error: String(error) }))

test('clipboard requests reject accessor, inherited, hidden and additional fields before consuming an ID', async t => {
  const f = fixture(t); let getters = 0
  const accessor = Object.defineProperty({}, 'kind', { enumerable: true, get() { getters++; return 'content' } })
  for (const request of [accessor, Object.create({ kind: 'content' }), Object.defineProperty({}, 'kind', { value: 'content' }), { kind: 'other' },
    { kind: 'content', offset: 0 }, { kind: 'content', [Symbol('extra')]: 1 }, null, []]) {
    await assert.rejects(f.channel.lookup(request as Request), /Invalid/)
    assert.equal(f.frames.length, 0)
  }
  const pending = f.channel.lookup({ kind: 'text' }); assert.equal(f.frames[0]!.requestId, 'clipboard-1')
  f.reply(f.frames[0]!, null); assert.equal(await pending, null); assert.equal(getters, 0)
})

test('clipboard result identity cannot be crossed with an application read, another session or another revision', async t => {
  const f = fixture(t, 3), pending = f.channel.lookup({ kind: 'content' }), request = f.frames[0]!
  assert.equal(f.channel.receive({ type: 'application-result', succeeded: true, result: [] }), false)
  for (const changes of [{ extensionId: 'other' }, { sessionId: 'other' }, { revision: 4 }, { requestId: 'application-1' },
    { requestId: 'clipboard-2' }, { requestId: 'clipboard-01' }, { requestId: 'clipboard-9007199254740992' }, { extra: true }]) {
    assert.throws(() => f.reply(request, { text: 'Wrong' }, changes), /Invalid|Unowned/)
  }
  f.setRevision(4); f.reply(request)
  assert.deepEqual(await pending, { text: 'Fixture' })
  assert.equal(f.reply(request, { text: 'Duplicate' }), true)
})

test('malformed private payloads reject only their matching clipboard read without invoking getters', async t => {
  const f = fixture(t); let getters = 0
  const accessor = Object.defineProperty({}, 'text', { enumerable: true, get() { getters++; return 'Wrong' } })
  for (const result of [null, [], {}, accessor, { text: 'x'.repeat(65536) }, { text: 'Safe', file: 'relative' }]) {
    const pending = f.channel.lookup({ kind: 'content' })
    f.reply(f.frames.at(-1)!, result); await assert.rejects(pending, /invalid or oversized/)
  }
  const pending = f.channel.lookup({ kind: 'text' }); f.reply(f.frames.at(-1)!, 'Recovered')
  assert.equal(await pending, 'Recovered'); assert.equal(getters, 0)
})

test('clipboard timeout cancels the original identity and never settles a newer read with late data', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const f = fixture(t, 2), pending = settle(f.channel.lookup({ kind: 'content' }))
  t.mock.timers.tick(10000)
  assert.match((await pending as { error?: string }).error!, /timed out/)
  assert.deepEqual(f.frames[1], { type: 'clipboard-cancel', extensionId: 'fixture', sessionId: 'session', revision: 2, requestId: 'clipboard-1' })
  const next = f.channel.lookup({ kind: 'text' }); f.reply(f.frames[0]!, { text: 'Late' }); f.reply(f.frames[2]!, '')
  assert.equal(await next, ''); t.mock.timers.tick(20000); assert.equal(f.frames.length, 3)
})

test('the clipboard read queue is bounded to eight and closes every pending read without an action receipt', async t => {
  const f = fixture(t), pending = Array.from({ length: 8 }, () => settle(f.channel.lookup({ kind: 'content' })))
  await assert.rejects(f.channel.lookup({ kind: 'content' }), /busy/); assert.equal(f.frames.length, 8)
  f.channel.close(); for (const result of await Promise.all(pending)) assert.match((result as { error?: string }).error!, /closed/)
  await assert.rejects(f.channel.lookup({ kind: 'text' }), /closed/)
  assert.ok(f.frames.every(frame => frame.type === 'clipboard-read'))
})
