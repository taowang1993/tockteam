import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import type { UserRaycastApplicationLookup } from '../src/user-raycast-contract.ts'
import { createUserRaycastApplicationLookup } from '../src/user-raycast-application-lookup.ts'

const app = { name: 'Fixture', path: '/fixture/Fixture.app', bundleId: 'com.example.fixture' }
const owner = { extensionId: 'fixture', sessionId: 'fixture-session', revision: () => -1 }
const settle = (promise: Promise<unknown>): Promise<{ value?: unknown; error?: string }> => promise.then(value => ({ value }), error => ({ error: error instanceof Error ? error.message : String(error) }))
function fixture(t: TestContext) {
  let revision = 3
  const frames: Array<Record<string, unknown>> = []
  const transport = createUserRaycastApplicationLookup({ ...owner, revision: () => revision }, frame => { frames.push(frame as Record<string, unknown>) })
  t.after(() => transport.close())
  const reply = (request: Record<string, unknown>, result: unknown = [app], changes: Record<string, unknown> = {}) => transport.receive({ type: 'application-result', extensionId: owner.extensionId, sessionId: owner.sessionId, revision: request.revision, requestId: request.requestId, succeeded: true, result, ...changes })
  return { transport, frames, reply, setRevision: (value: number) => { revision = value } }
}

test('application reads receive private host results before the first view exists', async t => {
  const frames: object[] = []
  const transport = createUserRaycastApplicationLookup(owner, frame => { frames.push(frame) })
  t.after(() => transport.close())
  const pending = transport.lookup({ kind: 'all' }).then(value => ({ value }), error => ({ error: String(error) }))
  assert.deepEqual(frames, [{ type: 'application-lookup', extensionId: owner.extensionId, sessionId: owner.sessionId, revision: 0, requestId: 'application-1', request: { kind: 'all' } }])
  assert.equal(transport.receive({ type: 'application-result', extensionId: owner.extensionId, sessionId: owner.sessionId, revision: 0, requestId: 'application-1', succeeded: true, result: [app] }), true)
  assert.deepEqual(await pending, { value: [app] })
})

test('application replies stay bound to the original session, request and revision', async t => {
  const f = fixture(t), pending = settle(f.transport.lookup({ kind: 'all' })), request = f.frames[0]!
  for (const changes of [{ sessionId: 'other' }, { extensionId: 'other' }, { revision: 2 }, { requestId: 'application-99' }]) {
    assert.throws(() => f.reply(request, [app], changes), /Invalid|Unowned/)
  }
  f.setRevision(4)
  assert.equal(f.reply(request), true)
  assert.deepEqual(await pending, { value: [app] })
})

test('requests are validated and snapshotted before they cross the private channel', async t => {
  const f = fixture(t)
  let reads = 0
  const getter = Object.defineProperty({ kind: 'suitable' }, 'path', { enumerable: true, get() { reads++; return '/fixture/Document.md' } })
  for (const invalid of [getter, { kind: 'all', extra: 1 }, { kind: 'default', path: '/fixture/../Document.md' }, { kind: 'frontmost', [Symbol('extra')]: true }]) {
    const pending = settle(f.transport.lookup(invalid as UserRaycastApplicationLookup))
    assert.equal(f.frames.length, 0)
    assert.match((await pending).error!, /Invalid/)
  }
  assert.equal(reads, 0); assert.equal(f.frames.length, 0)
  const request = { kind: 'default' as const, path: '/fixture/Document.md' }, pending = settle(f.transport.lookup(request))
  request.path = '/fixture/Changed.md'
  assert.deepEqual(f.frames[0]!.request, { kind: 'default', path: '/fixture/Document.md' })
  assert.equal(Object.isFrozen(f.frames[0]!.request), true)
  f.reply(f.frames[0]!, app)
  assert.deepEqual(await pending, { value: app })
})

test('concurrent reads stop at eight without consuming request IDs or a native action', async t => {
  const f = fixture(t), reads = Array.from({ length: 8 }, () => settle(f.transport.lookup({ kind: 'all' })))
  const busy = settle(f.transport.lookup({ kind: 'frontmost' }))
  assert.equal(f.frames.length, 8); assert.match((await busy).error!, /busy/)
  f.reply(f.frames[0]!); await reads[0]
  const next = settle(f.transport.lookup({ kind: 'frontmost' }))
  assert.equal(f.frames[8]!.requestId, 'application-9')
  f.reply(f.frames[8]!, app); assert.deepEqual(await next, { value: app })
  f.transport.close(); await Promise.all(reads)
  assert.ok(f.frames.every(frame => frame.type === 'application-lookup'))
})

test('owner close retires every pending read and refuses future requests', async t => {
  const f = fixture(t), pending = settle(f.transport.lookup({ kind: 'all' }))
  f.transport.close(); f.transport.close()
  assert.match((await pending).error!, /closed/)
  const later = settle(f.transport.lookup({ kind: 'all' }))
  assert.equal(f.frames.length, 1)
  assert.match((await later).error!, /closed/)
})

test('timed out reads send one owned cancellation and ignore crossed late results', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const f = fixture(t), pending = settle(f.transport.lookup({ kind: 'all' }))
  t.mock.timers.tick(9999); assert.equal(f.frames.length, 1)
  t.mock.timers.tick(1)
  assert.deepEqual(f.frames[1], { type: 'application-cancel', extensionId: owner.extensionId, sessionId: owner.sessionId, revision: 3, requestId: 'application-1' })
  assert.match((await pending).error!, /timed out/)
  const next = settle(f.transport.lookup({ kind: 'all' }))
  assert.equal(f.reply(f.frames[0]!), true)
  f.reply(f.frames[2]!); assert.deepEqual(await next, { value: [app] })
  t.mock.timers.tick(20000); assert.equal(f.frames.length, 3)
})

test('reply payloads are bounded snapshots and missing scalar applications remain null', async t => {
  const f = fixture(t), supplied = [{ ...app }], pending = settle(f.transport.lookup({ kind: 'suitable', path: '/fixture/Document.md' }))
  f.reply(f.frames[0]!, supplied)
  supplied[0]!.name = 'Changed'; supplied.push(app)
  assert.deepEqual(await pending, { value: [app] })
  for (const kind of ['default', 'frontmost'] as const) {
    const request = kind === 'default' ? { kind, path: '/fixture/Document.md' } : { kind }
    const missing = settle(f.transport.lookup(request))
    f.reply(f.frames.at(-1)!, null); assert.deepEqual(await missing, { value: null })
  }
})

test('invalid or oversized host payloads reject rather than silently returning partial data', async t => {
  const f = fixture(t)
  let getters = 0
  const getter = { ...app }; Object.defineProperty(getter, 'name', { get() { getters++; return 'Unsafe' } })
  for (const result of [null, app, [getter], [{ ...app, args: [] }], Array(1025).fill(app), Array.from({ length: 20 }, () => ({ name: 'Fixture', path: '/'+ 'a'.repeat(3990)+'.app' }))]) {
    const pending = settle(f.transport.lookup({ kind: 'all' }))
    f.reply(f.frames.at(-1)!, result)
    assert.equal((await pending).error, 'Application lookup returned invalid or oversized results')
  }
  for (const result of [[app], undefined, { ...app, path: 'relative.app' }]) {
    const pending = settle(f.transport.lookup({ kind: 'frontmost' }))
    f.reply(f.frames.at(-1)!, result, { result })
    assert.equal((await pending).error, 'Application lookup returned invalid or oversized results')
  }
  assert.equal(getters, 0)
})

test('extra or accessor reply fields never acquire ownership or execute getters', async t => {
  const f = fixture(t), pending = settle(f.transport.lookup({ kind: 'all' }))
  const valid = { type: 'application-result', extensionId: owner.extensionId, sessionId: owner.sessionId, revision: 3, requestId: 'application-1', succeeded: true, result: [app] }
  let getters = 0
  const getter = { ...valid }; Object.defineProperty(getter, 'result', { get() { getters++; return [app] } })
  const proto = JSON.parse(JSON.stringify(valid).replace('"type":', '"__proto__":{},"type":'))
  const hidden = { ...valid }; Object.defineProperty(hidden, 'hidden', { value: true })
  for (const frame of [{ ...valid, extra: 1 }, { ...valid, succeeded: 1 }, { ...valid, [Symbol('extra')]: true }, Object.assign(Object.create({ inherited: true }), valid), getter, proto, hidden]) {
    assert.throws(() => f.transport.receive(frame), /Invalid|Unowned/)
  }
  assert.equal(getters, 0)
  f.reply(f.frames[0]!); assert.deepEqual(await pending, { value: [app] })
})

test('host refusals reject the matching read and release its timeout', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const f = fixture(t), pending = settle(f.transport.lookup({ kind: 'all' })), request = f.frames[0]!
  assert.equal(f.transport.receive({ type: 'application-result', extensionId: owner.extensionId, sessionId: owner.sessionId, revision: 3, requestId: request.requestId, succeeded: false, message: 'Fixture lookup refused' }), true)
  assert.deepEqual(await pending, { error: 'Fixture lookup refused' })
  t.mock.timers.tick(20000); assert.equal(f.frames.length, 1)
})

test('duplicates and unrelated native replies cannot settle another application read', async t => {
  const f = fixture(t), first = settle(f.transport.lookup({ kind: 'all' })), second = settle(f.transport.lookup({ kind: 'frontmost' }))
  for (const unrelated of [null, 1, [], {}, { type: 'native-result', requestId: 'application-2', succeeded: true }]) assert.equal(f.transport.receive(unrelated), false)
  f.reply(f.frames[0]!); await first
  f.reply(f.frames[0]!)
  f.reply(f.frames[1]!, app); assert.deepEqual(await second, { value: app })
})

test('invalid revision and response identities never consume or retire an admitted read', async t => {
  const f = fixture(t)
  for (const revision of [-2, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    f.setRevision(revision)
    const pending = settle(f.transport.lookup({ kind: 'all' }))
    assert.equal(f.frames.length, 0); assert.match((await pending).error!, /Invalid/)
  }
  f.setRevision(0)
  const pending = settle(f.transport.lookup({ kind: 'all' })), request = f.frames[0]!
  assert.equal(request.requestId, 'application-1')
  for (const changes of [{ requestId: 'application-0' }, { requestId: 'application-01' }, { requestId: 'application-9007199254740992' }, { revision: -1 }, { revision: 0.5 }]) {
    assert.throws(() => f.reply(request, [app], changes), /Invalid|Unowned/)
  }
  for (const message of [42, undefined, 'x'.repeat(513)]) {
    assert.throws(() => f.transport.receive({ type: 'application-result', extensionId: owner.extensionId, sessionId: owner.sessionId, revision: 0, requestId: 'application-1', succeeded: false, message }), /Invalid|Unowned/)
  }
  f.reply(request, []); assert.deepEqual(await pending, { value: [] })
})

test('a broken send channel closes outstanding reads and never sends a gapped sequence', async t => {
  let refused = false, sends = 0
  const transport = createUserRaycastApplicationLookup(owner, () => { sends++; if (refused) throw new Error('Fixture pipe failed') })
  t.after(() => transport.close())
  const first = settle(transport.lookup({ kind: 'all' }))
  refused = true
  const second = settle(transport.lookup({ kind: 'frontmost' }))
  assert.match((await first).error!, /closed/); assert.match((await second).error!, /closed/)
  assert.match((await settle(transport.lookup({ kind: 'all' }))).error!, /closed/)
  assert.equal(sends, 2)
})

test('a failed cancellation closes other reads without throwing from a timer', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const transport = createUserRaycastApplicationLookup(owner, frame => { if ((frame as { type: string }).type === 'application-cancel') throw new Error('Fixture pipe failed') })
  t.after(() => transport.close())
  const first = settle(transport.lookup({ kind: 'all' })), second = settle(transport.lookup({ kind: 'frontmost' }))
  assert.doesNotThrow(() => t.mock.timers.tick(10000))
  assert.match((await first).error!, /timed out/); assert.match((await second).error!, /closed/)
})

test('the public SDK performs all four reads through the private transport without native authority', async t => {
  const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
  const react = pathToFileURL(require.resolve('react')).href
  const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
  const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())
  const prohibited = async (): Promise<never> => { throw new Error('Native/selection effects prohibited') }
  const base = { native: prohibited, selection: prohibited, toast: () => { throw new Error('Feedback prohibited') } }
  const frames: Array<Record<string, unknown>> = []
  const transport = createUserRaycastApplicationLookup(owner, frame => {
    const request = frame as Record<string, unknown>
    frames.push(request)
    const kind = (request.request as UserRaycastApplicationLookup).kind
    transport.receive({ type: 'application-result', extensionId: owner.extensionId, sessionId: owner.sessionId, revision: 0, requestId: request.requestId, succeeded: true, result: kind === 'all' || kind === 'suitable' ? [app] : app })
  })
  t.after(() => { transport.close(); api.configureCompatibility(base) })
  api.configureCompatibility({ ...base, applicationLookup: transport.lookup })
  assert.deepEqual(await api.getApplications(), [app])
  assert.deepEqual(await api.getApplications(Buffer.from('/fixture/Document #1.md')), [app])
  assert.deepEqual(await api.getDefaultApplication(new URL('file:///fixture/Document%20%231.md')), app)
  assert.deepEqual(await api.getFrontmostApplication(), app)
  assert.deepEqual(frames.map(frame => frame.request), [{ kind: 'all' }, { kind: 'suitable', path: '/fixture/Document #1.md' }, { kind: 'default', path: '/fixture/Document #1.md' }, { kind: 'frontmost' }])
})
