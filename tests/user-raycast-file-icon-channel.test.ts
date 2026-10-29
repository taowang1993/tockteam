import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { UserRaycastApplicationLookup } from '../src/user-raycast-contract.ts'
import { createUserRaycastApplicationLookup } from '../src/user-raycast-application-lookup.ts'
import { fileIconPNG } from './fixtures/user-raycast-file-icon.ts'

const owner = { extensionId: 'fixture', sessionId: 'fixture-session' }
const request = (): UserRaycastApplicationLookup => ({ kind: 'file-icon', path: '/Applications/Fixture.app' })
const settle = (promise: Promise<unknown>): Promise<{ value?: unknown; error?: string }> => promise.then(value => ({ value }), error => ({ error: error instanceof Error ? error.message : String(error) }))
type Lookup = ReturnType<typeof createUserRaycastApplicationLookup>
function fixture(t: import('node:test').TestContext) {
  let revision = 3
  const frames: Array<Record<string, unknown>> = []
  const transport = createUserRaycastApplicationLookup({ ...owner, revision: () => revision }, frame => { frames.push(frame as Record<string, unknown>) })
  t.after(() => transport.close())
  const reply = (frame: Record<string, unknown>, result: unknown, changes: Record<string, unknown> = {}) => transport.receive({
    type: 'application-result', extensionId: owner.extensionId, sessionId: owner.sessionId, revision: frame.revision,
    requestId: frame.requestId, succeeded: true, result, ...changes,
  })
  return { transport, frames, reply, setRevision: (value: number) => { revision = value } }
}

test('system artwork uses the same private request identity and validated PNG result', async t => {
  const { transport, frames, reply } = fixture(t)
  const input = { kind: 'system-icon', path: '/System/Library/CoreServices/CoreTypes.bundle/Contents/Resources/UserIcon.icns' } as const
  const pending = transport.lookup(input)
  assert.equal(frames.length, 1)
  assert.deepEqual(frames[0]!.request, input)
  reply(frames[0]!, fileIconPNG)
  assert.equal(await pending, fileIconPNG)
})

test('file icon requests return an owned PNG data source through the private lookup channel', async t => {
  const frames: Array<Record<string, unknown>> = []
  const transport = createUserRaycastApplicationLookup({ ...owner, revision: () => 3 }, frame => {
    frames.push(frame as Record<string, unknown>)
  })
  t.after(() => transport.close())

  const pending = transport.lookup(request()).then(value => ({ value }), error => ({ error: error instanceof Error ? error.message : String(error) }))
  const frame = frames[0]
  if (frame) {
    assert.deepEqual(frame.request, { kind: 'file-icon', path: '/Applications/Fixture.app' })
    assert.equal(transport.receive({ type: 'application-result', extensionId: 'fixture', sessionId: 'fixture-session', revision: 3,
      requestId: 'application-1', succeeded: true, result: fileIconPNG }), true)
  }
  assert.deepEqual(await pending, { value: fileIconPNG })
})

test('file icon requests snapshot canonical paths and reject accessors or extra authority before sending', async t => {
  const f = fixture(t)
  let reads = 0
  const getter = Object.defineProperty({ kind: 'file-icon' }, 'path', { enumerable: true, get() { reads++; return '/Applications/Fixture.app' } })
  const invalid = [
    getter,
    { kind: 'file-icon', path: '/Applications/../Fixture.app' },
    { kind: 'file-icon', path: '/Applications//Fixture.app' },
    { kind: 'file-icon', path: '/Applications/./Fixture.app' },
    { kind: 'file-icon', path: 'relative/Fixture.app' },
    { kind: 'file-icon', path: '/' + 'a'.repeat(4096) },
    { kind: 'file-icon', path: '/Applications/Fixture.app', extra: true },
    Object.assign(Object.create({ inherited: true }), { kind: 'file-icon', path: '/Applications/Fixture.app' }),
    { kind: 'file-icon', path: '/Applications/Fixture.app', [Symbol('extra')]: true },
  ]
  for (const candidate of invalid) assert.match((await settle(f.transport.lookup(candidate as UserRaycastApplicationLookup))).error ?? '', /Invalid/)
  assert.equal(reads, 0)
  assert.equal(f.frames.length, 0)

  const mutable = { kind: 'file-icon' as const, path: '/Applications/Fixture.app' }
  const pending = settle(f.transport.lookup(mutable))
  mutable.path = '/Applications/Changed.app'
  assert.deepEqual(f.frames[0]!.request, { kind: 'file-icon', path: '/Applications/Fixture.app' })
  assert.equal(Object.isFrozen(f.frames[0]!.request), true)
  f.reply(f.frames[0]!, fileIconPNG)
  assert.deepEqual(await pending, { value: fileIconPNG })
})

test('file icon results remain bound to their channel identity and captured revision', async t => {
  const f = fixture(t), pending = settle(f.transport.lookup(request())), frame = f.frames[0]!
  for (const changes of [{ extensionId: 'other' }, { sessionId: 'other' }, { revision: 2 }, { requestId: 'application-99' }]) {
    assert.throws(() => f.reply(frame, fileIconPNG, changes), /Invalid|Unowned/)
  }
  f.setRevision(4)
  assert.equal(f.reply(frame, fileIconPNG), true, 'an admitted result still matches its captured revision after the owner revision advances')
  assert.deepEqual(await pending, { value: fileIconPNG })
})

test('file icon results accept only the validated PNG source string', async t => {
  const f = fixture(t)
  let reads = 0
  const accessor = Object.defineProperty({}, 'source', { enumerable: true, get() { reads++; return fileIconPNG } })
  const invalid = [undefined, null, 1, {}, { source: fileIconPNG }, accessor,
    'data:image/png;base64,AAAA', fileIconPNG.replace('data:image/png', 'data:image/jpeg'), fileIconPNG + '#fragment']
  for (const value of invalid) {
    const pending = settle(f.transport.lookup(request()))
    assert.equal(f.reply(f.frames.at(-1)!, value), true)
    assert.deepEqual(await pending, { error: 'Application lookup returned invalid or oversized results' })
  }
  assert.equal(reads, 0)

  const next = settle(f.transport.lookup(request()))
  assert.equal(f.frames.at(-1)!.requestId, `application-${invalid.length + 1}`)
  f.reply(f.frames.at(-1)!, fileIconPNG)
  assert.deepEqual(await next, { value: fileIconPNG })
})

test('pre-aborted file icon requests do not consume IDs; abort cancels one read and ignores late results', async t => {
  const f = fixture(t), preAborted = new AbortController()
  preAborted.abort()
  assert.match((await settle(f.transport.lookup(request(), preAborted.signal))).error ?? '', /no longer current/)
  assert.equal(f.frames.length, 0)

  const controller = new AbortController(), pending = settle(f.transport.lookup(request(), controller.signal)), frame = f.frames[0]!
  assert.equal(frame.requestId, 'application-1')
  controller.abort()
  assert.deepEqual(await pending, { error: 'Application lookup is no longer current' })
  assert.deepEqual(f.frames[1], { type: 'application-cancel', ...owner, revision: 3, requestId: 'application-1' })
  assert.equal(f.reply(frame, fileIconPNG), true, 'a crossed late result is recognized but cannot revive the canceled read')

  const next = settle(f.transport.lookup(request()))
  assert.equal(f.frames[2]!.requestId, 'application-2')
  f.reply(f.frames[2]!, fileIconPNG)
  assert.deepEqual(await next, { value: fileIconPNG })
})

test('an abort during synchronous send emits cancellation after admission', async t => {
  const controller = new AbortController(), frames: Array<Record<string, unknown>> = []
  const transport = createUserRaycastApplicationLookup({ ...owner, revision: () => 3 }, frame => {
    const sent = frame as Record<string, unknown>
    frames.push(sent)
    if (sent.type === 'application-lookup') controller.abort()
  })
  t.after(() => transport.close())
  assert.deepEqual(await settle(transport.lookup(request(), controller.signal)), { error: 'Application lookup is no longer current' })
  assert.deepEqual(frames.map(frame => frame.type), ['application-lookup', 'application-cancel'])
  assert.equal(frames[1]!.requestId, frames[0]!.requestId)
})

test('a synchronous file icon reply settles the admitted request once', async t => {
  const frames: Array<Record<string, unknown>> = []
  let transport!: Lookup
  transport = createUserRaycastApplicationLookup({ ...owner, revision: () => 3 }, frame => {
    const sent = frame as Record<string, unknown>
    frames.push(sent)
    if (sent.type === 'application-lookup') transport.receive({ type: 'application-result', ...owner, revision: sent.revision,
      requestId: sent.requestId, succeeded: true, result: fileIconPNG })
  })
  t.after(() => transport.close())
  assert.equal(await transport.lookup(request()), fileIconPNG)
  assert.equal(frames.length, 1)
})

test('file icon reads share the eight-request application channel limit and release it on close', async t => {
  const f = fixture(t), pending = Array.from({ length: 8 }, (_, index) => settle(f.transport.lookup(index === 7 ? { kind: 'all' } : request())))
  assert.equal(f.frames.length, 8)
  assert.match((await settle(f.transport.lookup(request()))).error ?? '', /busy/)
  assert.equal(f.frames.length, 8, 'a busy rejection consumes no request ID')
  assert.equal(f.reply(f.frames[0]!, fileIconPNG), true)
  assert.deepEqual(await pending[0], { value: fileIconPNG })
  const next = settle(f.transport.lookup(request()))
  assert.equal(f.frames[8]!.requestId, 'application-9')
  f.reply(f.frames[8]!, fileIconPNG)
  assert.deepEqual(await next, { value: fileIconPNG })
  f.transport.close()
  for (const unresolved of pending.slice(1)) assert.match((await unresolved).error ?? '', /closed/)
  assert.match((await settle(f.transport.lookup(request()))).error ?? '', /closed/)
})

test('timeout and send failure cancel or close file icon reads without reviving crossed replies', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const f = fixture(t), timed = settle(f.transport.lookup(request())), timedFrame = f.frames[0]!
  t.mock.timers.tick(10000)
  assert.deepEqual(await timed, { error: 'Application lookup timed out' })
  assert.deepEqual(f.frames[1], { type: 'application-cancel', ...owner, revision: 3, requestId: timedFrame.requestId })
  assert.equal(f.reply(timedFrame, fileIconPNG), true)
  const recovered = settle(f.transport.lookup(request()))
  assert.equal(f.frames[2]!.requestId, 'application-2')
  f.reply(f.frames[2]!, fileIconPNG)
  assert.deepEqual(await recovered, { value: fileIconPNG })

  let failSend = false
  const frames: Array<Record<string, unknown>> = []
  const broken = createUserRaycastApplicationLookup({ ...owner, revision: () => 3 }, frame => {
    frames.push(frame as Record<string, unknown>)
    if (failSend) throw Error('fixture send failed')
  })
  t.after(() => broken.close())
  const first = settle(broken.lookup(request()))
  failSend = true
  const second = settle(broken.lookup(request()))
  assert.match((await first).error ?? '', /closed/)
  assert.match((await second).error ?? '', /closed/)
  assert.match((await settle(broken.lookup(request()))).error ?? '', /closed/)
  assert.equal(frames.length, 2)
})
