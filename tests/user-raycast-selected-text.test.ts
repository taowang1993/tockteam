import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createUserRaycastSelectedTextReader, snapshotUserRaycastSelectionTarget, type UserRaycastNativeSelectionRequest } from '../src/user-raycast-selected-text.ts'

const app = { pid: 101, startedAt: 1700000000123456, bundleId: 'example.Editor', path: '/fixture/Editor.app' }
const other = { pid: 102, startedAt: 1700000000654321, bundleId: 'example.Other', path: '/fixture/Other.app' }
const input = { kind: 'text' } as const
const current = () => true, signal = () => new AbortController().signal
const reader = (query: (request: UserRaycastNativeSelectionRequest, signal: AbortSignal) => Promise<unknown>) => createUserRaycastSelectedTextReader({ helperPath: '/fixture/applications-helper', platform: 'darwin', ownProcessId: 99, query })
const deferred = <T>() => Promise.withResolvers<T>()

test('a foreground session keeps its original private process identity and exact selected text', async t => {
  const requests: UserRaycastNativeSelectionRequest[] = [], text = '  Selected 李\n\tText  ', supplied = { ...app }
  const r = reader(async request => { requests.push(request); return request.kind === 'selection-target' ? supplied : text })
  t.after(() => r.close()); await r.capture()
  const read = r.forSession('view')
  supplied.pid = 777 // The helper's mutable result must not change the captured identity.
  assert.equal(await read(input, current, signal()), text)
  assert.deepEqual(requests, [{ kind: 'selection-target', excludeProcessId: 99 }, { kind: 'selected-text', target: app }])
  assert.ok(requests.every(Object.isFrozen)); assert.ok(Object.isFrozen((requests[1] as { target: object }).target))
})

test('clear and a newer opening revoke the old session rather than retargeting it', async t => {
  let captured = app, queries = 0
  const r = reader(async request => { queries++; return request.kind === 'selection-target' ? captured : 'Selected' })
  t.after(() => r.close()); await r.capture()
  const old = r.forSession('no-view'); r.clear()
  await assert.rejects(old(input, current, signal()), /no longer current/)
  captured = other; await r.capture()
  await assert.rejects(old(input, current, signal()), /no longer current/)
  assert.equal(await r.forSession('view')(input, current, signal()), 'Selected')
  assert.equal(queries, 3)
})

test('crossed captures cannot let an older late target replace the newer opening', async t => {
  const captures: ReturnType<typeof deferred<unknown>>[] = [], started = deferred<void>()
  const requests: UserRaycastNativeSelectionRequest[] = []
  const r = reader(async request => {
    requests.push(request)
    if (request.kind !== 'selection-target') return 'New selection'
    const gate = deferred<unknown>(); captures.push(gate); if (captures.length === 1) started.resolve(); return gate.promise
  })
  t.after(() => r.close())
  const first = r.capture(); await started.promise
  const second = r.capture(); await new Promise(resolve => setImmediate(resolve))
  assert.equal(captures.length, 2)
  captures[1]!.resolve(other); await second; captures[0]!.resolve(app); await first
  assert.equal(await r.forSession('view')(input, current, signal()), 'New selection')
  assert.deepEqual((requests.at(-1) as { target: unknown }).target, other)
})

test('failed, missing and own-process captures never fall back to an older application', async t => {
  let capture: unknown = app
  const r = reader(async request => { if (request.kind === 'selected-text') throw Error('Unexpected read'); if (capture instanceof Error) throw capture; return capture })
  t.after(() => r.close())
  for (const unavailable of [null, {}, { ...app, pid: 99 }, Error('Capture refused')]) {
    capture = app; await r.capture(); capture = unavailable; await r.capture()
    await assert.rejects(r.forSession('view')(input, current, signal()), /No application selection target/)
  }
})

test('manual menus and background commands capture a fresh external target for every read', async t => {
  let chosen = app
  const requests: UserRaycastNativeSelectionRequest[] = []
  const r = reader(async request => { requests.push(request); return request.kind === 'selection-target' ? chosen : 'Current' })
  t.after(() => r.close()); await r.capture(); r.clear(); chosen = other
  for (const read of [r.forSession('menu-bar'), r.forSession('no-view', 'background')]) {
    assert.equal(await read(input, current, signal()), 'Current')
    assert.deepEqual(requests.at(-2), { kind: 'selection-target', excludeProcessId: 99 })
    assert.deepEqual(requests.at(-1), { kind: 'selected-text', target: other })
  }
})

test('selection target records refuse hidden, inherited, extra and invalid identity without getters', () => {
  let getters = 0
  const accessor = { ...app }; Object.defineProperty(accessor, 'pid', { enumerable: true, get() { getters++; return 101 } })
  for (const value of [null, [], {}, accessor, { ...app, pid: 0 }, { ...app, pid: true }, { ...app, pid: 0x80000000 },
    { ...app, startedAt: NaN }, { ...app, startedAt: 1.5 }, { ...app, startedAt: Number.MAX_SAFE_INTEGER + 1 }, { ...app, startedAt: 0 },
    { ...app, bundleId: '' }, { ...app, bundleId: '\ud800' }, { ...app, bundleId: 'a\nb' }, { ...app, bundleId: '字'.repeat(86) },
    { ...app, path: 'relative.app' }, { ...app, path: '/fixture/../Editor.app' }, { ...app, path: '/fixture/Editor' }, { ...app, extra: 1 },
    Object.assign(Object.create({ inherited: true }), app), Object.defineProperty({ ...app }, 'pid', { value: 101, enumerable: false }), { ...app, [Symbol()]: 1 }]) assert.equal(snapshotUserRaycastSelectionTarget(value), undefined)
  assert.equal(getters, 0); assert.deepEqual(snapshotUserRaycastSelectionTarget(app), app)
})

test('selection requests and native results stay finite, exact and inert', async t => {
  let result: unknown = 'Selected', queries = 0, getters = 0
  const r = reader(async request => { queries++; return request.kind === 'selection-target' ? app : result })
  t.after(() => r.close()); await r.capture(); const read = r.forSession('view')
  await assert.rejects(read({ kind: 'text', pid: 102 } as typeof input, current, signal()), /Invalid/); assert.equal(queries, 1)
  for (const unavailable of ['permission', 'no-selection', 'target', 'unavailable']) { result = { unavailable }; await assert.rejects(read(input, current, signal()), /Accessibility|No text|unavailable|could not be read/) }
  const accessor = Object.defineProperty({}, 'unavailable', { enumerable: true, get() { getters++; return 'permission' } })
  for (result of ['', '\ud800', 'x'.repeat(65535), '\n'.repeat(32768), {}, null, 1, ['Selected'], { text: 'Selected' }, accessor, { unavailable: 'invented' }, { unavailable: 'permission', extra: true }, Object.assign(Object.create({ inherited: true }), { unavailable: 'permission' })]) await assert.rejects(read(input, current, signal()), /invalid or oversized/)
  result = 'x'.repeat(65534); assert.equal(await read(input, current, signal()), result); assert.equal(getters, 0)
})

test('owner cancellation and stale currentness discard late native text', async t => {
  const gate = deferred<unknown>(), started = deferred<void>(); let live = true
  const r = reader(async request => { if (request.kind === 'selection-target') return app; started.resolve(); return gate.promise })
  t.after(() => r.close()); await r.capture()
  const owner = new AbortController(), pending = r.forSession('view')(input, () => live, owner.signal)
  const rejected = assert.rejects(pending, /no longer current/)
  await started.promise; owner.abort(); live = false; gate.resolve('Late private text'); await rejected
})

test('native helper failures expose no private path or captured process metadata', async t => {
  let failCapture = false
  const r = reader(async request => {
    if (request.kind === 'selection-target' && !failCapture) return app
    throw Error('Internal /private/user-data/applications-helper failed for pid101 and example.Editor')
  })
  t.after(() => r.close()); await r.capture()
  await assert.rejects(r.forSession('view')(input, current, signal()), error => error instanceof Error && error.message === 'Selection could not be read from the captured application')
  failCapture = true
  await assert.rejects(r.forSession('menu-bar')(input, current, signal()), error => error instanceof Error && error.message === 'Selection could not be read from the captured application')
})

test('the reader limits outstanding helper jobs to eight and recovers after completion', async t => {
  const gates: ReturnType<typeof deferred<unknown>>[] = []
  const r = reader(async request => { if (request.kind === 'selection-target') return app; const gate = deferred<unknown>(); gates.push(gate); return gate.promise })
  t.after(() => r.close()); await r.capture(); const read = r.forSession('view')
  const pending = Array.from({ length: 8 }, () => read(input, current, signal()))
  try {
    await assert.rejects(read(input, current, signal()), /busy/)
    assert.equal(gates.length, 8); for (const gate of gates) gate.resolve('Accepted')
    assert.deepEqual(await Promise.all(pending), Array(8).fill('Accepted'))
    const next = read(input, current, signal()); await new Promise(resolve => setImmediate(resolve)); gates.at(-1)!.resolve('Recovered'); assert.equal(await next, 'Recovered')
  } finally { for (const gate of gates) gate.resolve('Cleanup'); await Promise.allSettled(pending) }
})

test('close aborts work immediately, waits for actual helper retirement and prevents new jobs', async () => {
  const gate = deferred<unknown>(), started = deferred<AbortSignal>()
  const r = reader(async (request, ownerSignal) => { if (request.kind === 'selection-target') return app; started.resolve(ownerSignal); return gate.promise })
  await r.capture(); const pending = r.forSession('view')(input, current, signal()), rejected = assert.rejects(pending, /closed/)
  const activeSignal = await started.promise; let stopped = false
  const closing = r.close().then(() => { stopped = true })
  assert.equal(activeSignal.aborted, true); await new Promise(resolve => setImmediate(resolve)); assert.equal(stopped, false)
  await assert.rejects(r.forSession('menu-bar')(input, current, signal()), /closed/)
  gate.resolve('Late'); await rejected; await closing; assert.equal(stopped, true)
})

test('Windows startup accepts the packaged helper path without enabling native selection', async t => {
  const helperPath = String.raw`D:\a\_temp\portable\TockTeam Desktop\resources\app.asar.unpacked\dist\user-raycast\applications-helper`
  let calls = 0
  const query = async () => { calls++; throw Error('Unexpected native query') }
  const r = createUserRaycastSelectedTextReader({ helperPath, platform: 'win32', query })
  t.after(() => r.close())
  await r.capture()
  await assert.rejects(r.forSession('menu-bar')(input, current, signal()), /unsupported/)
  assert.equal(calls, 0)
  for (const invalid of ['D:relative', helperPath + '\0', helperPath + '\ud800', helperPath + '李'.repeat(1400)]) {
    assert.throws(() => createUserRaycastSelectedTextReader({ helperPath: invalid, platform: 'win32', query }), /helper path/)
  }
  assert.throws(() => createUserRaycastSelectedTextReader({ helperPath, platform: 'darwin', query }), /helper path/)
})

test('unsupported platforms and invalid fixed helper identities never run a native query', async () => {
  let calls = 0
  const r = createUserRaycastSelectedTextReader({ helperPath: '/fixture/applications-helper', platform: 'linux', query: async () => { calls++; throw Error('No native query') } })
  await r.capture(); await assert.rejects(r.forSession('menu-bar')(input, current, signal()), /unsupported/); await r.close(); assert.equal(calls, 0)
  for (const helperPath of ['relative', '/tmp/a\0b']) assert.throws(() => createUserRaycastSelectedTextReader({ helperPath }), /helper path/)
  for (const ownProcessId of [0, 1.5, 0x80000000, NaN]) assert.throws(() => createUserRaycastSelectedTextReader({ helperPath: '/fixture/helper', ownProcessId }), /owner process/)
})
