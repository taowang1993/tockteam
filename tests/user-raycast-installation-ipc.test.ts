import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { USER_RAYCAST_IPC, type UserRaycastSelection, type UserRaycastStatus } from '../src/user-raycast-contract.ts'

const first = { id: 'legacy', digest: 'a'.repeat(64), installed: true, enabled: true, hasPrevious: false, extension: { extensionId: 'first-extension', command: 'run', title: 'First Extension', digest: 'a'.repeat(64) } }
const second = { ...first, id: 'b'.repeat(64), digest: 'c'.repeat(64), enabled: false, extension: { ...first.extension, extensionId: 'second-extension', title: 'Second Extension', digest: 'c'.repeat(64) } }
type StateReader = (isCurrent: () => boolean, state: UserRaycastStatus) => UserRaycastStatus | Promise<UserRaycastStatus>
function fixture(t: TestContext, stateReader?: StateReader) {
  const owner = { webContentsId: 42 }, event = { owner }, handlers = new Map<string, (...args: any[]) => unknown>()
  let current = true, state: UserRaycastStatus = { digest: first.digest, installed: true, enabled: true, hasPrevious: false, selectedId: first.id, installations: [first, second] }
  const mutations: unknown[] = [], selections: UserRaycastSelection[] = [], opens: unknown[] = [], approvals: string[] = [], sourceBuilds: string[] = []
  let stateFailure: Error | undefined, selectFailure: Error | undefined, mutationFailure: Error | undefined
  const dispose = registerUserRaycastIpcHandlers({
    guard: { assert(raw: unknown) { if (!current || raw !== event) throw new Error('Launcher owner denied'); return { role: 'launcher', ...owner } } } as any,
    ipcMain: { handle(name: string, callback: (...args: any[]) => unknown) { handlers.set(name, callback) }, removeHandler(name: string) { handlers.delete(name) } } as any,
    getState: (isCurrent: () => boolean) => { if (stateFailure) throw stateFailure; return stateReader ? stateReader(isCurrent, state) : state },
    choose: async () => undefined,
    sourcePrepare: async () => { throw new Error('Unused') }, sourceBuild: async (_owner, digest: string) => { sourceBuilds.push(digest); return state }, approve: async (_owner, digest: string) => { approvals.push(digest); return state },
    select: async (actual: typeof owner, request: UserRaycastSelection) => { if (selectFailure) throw selectFailure; assert.deepEqual(actual, { role: 'launcher', ...owner }); selections.push(request); const target = state.installations!.find(entry => entry.id === request.id)!; state = { ...state, selectedId: target.id, digest: target.digest, enabled: target.enabled }; return state },
    mutate: (action, selection) => { if (mutationFailure) throw mutationFailure; mutations.push({ action, selection }); return state },
    open: async (_actual, request) => { opens.push(request) }, send: () => {}, close: async () => {},
  })
  t.after(dispose)
  const invoke = async (channel: string, ...args: unknown[]) => {
    const handler = handlers.get(channel); assert.ok(handler, `Missing guarded installation-selection handler: ${channel}`)
    return handler(event, ...args)
  }
  return { invoke, event, handlers, selections, mutations, opens, approvals, sourceBuilds, state: () => state, loseOwner: () => { current = false }, failState: (error: Error) => { stateFailure = error }, failSelect: (error: Error) => { selectFailure = error }, failMutation: (error: Error) => { mutationFailure = error } }
}

function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (error: Error) => void
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

test('the owning launcher selects only an exact installation/digest from its inert roster', async t => {
  const f = fixture(t), request = { id: second.id, digest: second.digest }
  const selected = await f.invoke('user-raycast:select', request) as UserRaycastStatus
  assert.equal(selected.selectedId, second.id); assert.equal(selected.enabled, false)
  assert.deepEqual(f.selections, [request]); assert.equal(Object.isFrozen(f.selections[0]), true)
})

test('selection rejects stale, missing, extra or path-bearing targets before the Host callback', async t => {
  const f = fixture(t)
  for (const args of [[], [{ id: second.id, digest: first.digest }], [{ id: 'd'.repeat(64), digest: second.digest }], [{ id: '../install', digest: second.digest }], [{ id: second.id, digest: second.digest, path: '/private/user' }], [{ id: second.id, digest: second.digest }, true]]) {
    await assert.rejects(f.invoke('user-raycast:select', ...args), /selection|installation/i)
  }
  assert.deepEqual(f.selections, [])
  f.loseOwner()
  await assert.rejects(f.invoke('user-raycast:select', { id: second.id, digest: second.digest }), /owner denied/)
})

test('a stale unscoped management action cannot disable a newly selected installation', async t => {
  const f = fixture(t)
  await assert.rejects(f.invoke(USER_RAYCAST_IPC.mutate, 'disable'), /selection|installation/i)
  await f.invoke(USER_RAYCAST_IPC.mutate, { action: 'disable', id: first.id, digest: first.digest })
  assert.deepEqual(f.mutations, [{ action: 'disable', selection: { id: first.id, digest: first.digest } }])
  await f.invoke('user-raycast:select', { id: second.id, digest: second.digest })
  await assert.rejects(f.invoke(USER_RAYCAST_IPC.mutate, { action: 'disable', id: first.id, digest: first.digest }), /selection|installation/i)
  assert.equal(f.mutations.length, 1)
})

test('a catalog launch requires its exact selected installation as well as reviewed argument bytes', async t => {
  const f = fixture(t)
  await assert.rejects(f.invoke(USER_RAYCAST_IPC.open, { digest: first.digest, arguments: {} }), /selection|installation/i)
  await f.invoke(USER_RAYCAST_IPC.open, { installationId: first.id, digest: first.digest, arguments: {} })
  assert.deepEqual(f.opens, [{ installationId: first.id, digest: first.digest, arguments: {} }])
  await assert.rejects(f.invoke(USER_RAYCAST_IPC.open, { installationId: second.id, digest: first.digest, arguments: {} }), /selection|installation/i)
})

test('catalog read, selection and mutation errors do not disclose private installation paths to the renderer', async t => {
  const f = fixture(t), privateFailure = new Error('EACCES: /private/profile/user-raycast-catalog/member/state/Private Data')
  const safe = (error: unknown) => error instanceof Error && !error.message.includes('/private/') && /extension|installation/i.test(error.message)
  f.failSelect(privateFailure)
  await assert.rejects(f.invoke('user-raycast:select', { id: second.id, digest: second.digest }), safe)
  f.failMutation(privateFailure)
  await assert.rejects(f.invoke(USER_RAYCAST_IPC.mutate, { action: 'disable', id: first.id, digest: first.digest }), safe)
  f.failState(privateFailure)
  await assert.rejects(f.invoke(USER_RAYCAST_IPC.state), safe)
  await assert.rejects(f.invoke('user-raycast:select', { id: second.id, digest: second.digest }), safe)
})

test('preload carries only bounded snapshotted selection and mutation requests', async () => {
  const calls: unknown[] = [], selected: UserRaycastStatus = { digest: second.digest, installed: true, enabled: false, hasPrevious: false, selectedId: second.id, installations: [first, second] }
  const bridge = createLauncherPreloadBridge({ invoke: async (channel, request) => { calls.push({ channel, request }); return selected } })
  assert.equal(typeof (bridge as any).userRaycastSelect, 'function', 'Preload does not expose inert installation selection')
  await (bridge as any).userRaycastSelect({ id: second.id, digest: second.digest })
  await bridge.userRaycastMutate('enable', { id: second.id, digest: second.digest })
  assert.deepEqual(calls, [{ channel: 'user-raycast:select', request: { id: second.id, digest: second.digest } }, { channel: USER_RAYCAST_IPC.mutate, request: { action: 'enable', id: second.id, digest: second.digest } }])
  assert.equal(Object.isFrozen((calls[0] as any).request), true)
  for (const request of [{ id: '/private/root', digest: second.digest }, { id: second.id, digest: second.digest, extra: true }]) await assert.rejects((bridge as any).userRaycastSelect(request), /selection|installation/i)
  assert.equal(calls.length, 2)
})

test('installation state waits for an asynchronous catalog status read', async t => {
  const gate = deferred<UserRaycastStatus>(), started = deferred<void>()
  const f = fixture(t, () => { started.resolve(); return gate.promise })
  let settled = false
  const outcome = f.invoke(USER_RAYCAST_IPC.state).then(value => { settled = true; return { value } }, error => { settled = true; return { error } })
  try {
    await started.promise
    await Promise.resolve()
    assert.equal(settled, false, 'state IPC returned before catalog status settled')
    gate.resolve(f.state())
    const result = await outcome
    assert.deepEqual(result, { value: f.state() })
  } finally { gate.resolve(f.state()) }
})

test('owner loss during an asynchronous status read blocks state and every guarded action callback', async t => {
  const candidate = { command: 'browse', digest: 'b'.repeat(64), extensionId: 'local-example', title: 'Local Example' }
  const sourceCandidate = { command: 'generate', digest: 'c'.repeat(64), extensionId: 'uuid-generator', title: 'UUID Generator', license: 'MIT', revision: 'a'.repeat(40), tree: 'b'.repeat(40), files: 3, bytes: 321, mode: 'no-view', source: `https://github.com/raycast/extensions/tree/${'a'.repeat(40)}/extensions/uuid-generator` }
  const state = { digest: first.digest, installed: true, enabled: true, hasPrevious: false, selectedId: first.id, installations: [first, second], candidate, sourceCandidate } as UserRaycastStatus
  const cases: Array<{ name: string; channel: string; args: unknown[] }> = [
    { name: 'state', channel: USER_RAYCAST_IPC.state, args: [] },
    { name: 'select', channel: USER_RAYCAST_IPC.select, args: [{ id: second.id, digest: second.digest }] },
    { name: 'mutate', channel: USER_RAYCAST_IPC.mutate, args: [{ action: 'disable', id: first.id, digest: first.digest }] },
    { name: 'open', channel: USER_RAYCAST_IPC.open, args: [{ installationId: first.id, digest: first.digest, arguments: {} }] },
    { name: 'approve', channel: USER_RAYCAST_IPC.approve, args: [{ digest: candidate.digest }] },
    { name: 'sourceBuild', channel: USER_RAYCAST_IPC.sourceBuild, args: [{ digest: sourceCandidate.digest }] },
  ]
  for (const item of cases) await t.test(item.name, async subtest => {
    const gate = deferred<UserRaycastStatus>(), started = deferred<void>()
    const f = fixture(subtest, () => { started.resolve(); return gate.promise })
    const outcome = f.invoke(item.channel, ...item.args).then(value => ({ value }), error => ({ error }))
    try {
      await started.promise
      f.loseOwner()
      gate.resolve(state)
      const result = await outcome
      assert.ok('error' in result, `${item.name} returned data after its owner retired`)
      assert.match(String(result.error), /owner denied/i)
      assert.deepEqual(f.selections, [], `${item.name} reached select after owner loss`)
      assert.deepEqual(f.mutations, [], `${item.name} reached mutate after owner loss`)
      assert.deepEqual(f.opens, [], `${item.name} reached open after owner loss`)
      assert.deepEqual(f.approvals, [], `${item.name} reached approve after owner loss`)
      assert.deepEqual(f.sourceBuilds, [], `${item.name} reached sourceBuild after owner loss`)
    } finally { gate.resolve(state) }
  })
})

test('an asynchronous catalog read rejection is sanitized before it reaches the launcher', async t => {
  const gate = deferred<UserRaycastStatus>(), started = deferred<void>()
  const f = fixture(t, () => { started.resolve(); return gate.promise })
  void gate.promise.catch(() => {})
  const outcome = f.invoke(USER_RAYCAST_IPC.state).then(value => ({ value }), error => ({ error }))
  try {
    await started.promise
    gate.reject(new Error('EACCES: /private/profile/user-raycast-catalog/member/state/Private Data'))
    const result = await outcome
    assert.ok('error' in result)
    assert.doesNotMatch(String(result.error), /\/private\/|Private Data/)
    assert.match(String(result.error), /details could not be read/i)
  } finally { gate.resolve(f.state()) }
})

test('mutable IPC arguments are snapshotted before the asynchronous status precondition settles', async t => {
  const candidate = { command: 'browse', digest: 'b'.repeat(64), extensionId: 'local-example', title: 'Local Example' }
  const sourceCandidate = { command: 'generate', digest: 'c'.repeat(64), extensionId: 'uuid-generator', title: 'UUID Generator', license: 'MIT', revision: 'a'.repeat(40), tree: 'b'.repeat(40), files: 3, bytes: 321, mode: 'no-view', source: `https://github.com/raycast/extensions/tree/${'a'.repeat(40)}/extensions/uuid-generator` }
  const state = { ...fixtureState(), candidate, sourceCandidate } as UserRaycastStatus
  const cases: Array<{ name: string; channel: string; request: Record<string, unknown>; args: unknown[]; verify: (f: ReturnType<typeof fixture>) => void }> = [
    { name: 'select', channel: USER_RAYCAST_IPC.select, request: { id: first.id, digest: first.digest }, args: [], verify: f => assert.deepEqual(f.selections[0], { id: first.id, digest: first.digest }) },
    { name: 'mutate', channel: USER_RAYCAST_IPC.mutate, request: { action: 'disable', id: first.id, digest: first.digest }, args: [], verify: f => assert.deepEqual(f.mutations[0], { action: 'disable', selection: { id: first.id, digest: first.digest } }) },
    { name: 'open', channel: USER_RAYCAST_IPC.open, request: { installationId: first.id, digest: first.digest, arguments: {} }, args: [], verify: f => assert.deepEqual(f.opens[0], { installationId: first.id, digest: first.digest, arguments: {} }) },
    { name: 'approve', channel: USER_RAYCAST_IPC.approve, request: { digest: candidate.digest }, args: [], verify: f => assert.deepEqual(f.approvals, [candidate.digest]) },
    { name: 'sourceBuild', channel: USER_RAYCAST_IPC.sourceBuild, request: { digest: sourceCandidate.digest }, args: [], verify: f => assert.deepEqual(f.sourceBuilds, [sourceCandidate.digest]) },
  ]
  for (const item of cases) await t.test(item.name, async subtest => {
    const gate = deferred<UserRaycastStatus>(), started = deferred<void>(), f = fixture(subtest, () => { started.resolve(); return gate.promise })
    const request = { ...item.request }
    const outcome = f.invoke(item.channel, request, ...item.args).then(value => ({ value }), error => ({ error }))
    try {
      await started.promise
      for (const key of Object.keys(request)) request[key] = key === 'action' ? 'enable' : 'd'.repeat(64)
      gate.resolve(state)
      const result = await outcome
      assert.ok('value' in result, `${item.name} did not complete after the reviewed status read`)
      item.verify(f)
    } finally { gate.resolve(state) }
  })
})

function fixtureState(): UserRaycastStatus {
  return { digest: first.digest, installed: true, enabled: true, hasPrevious: false, selectedId: first.id, installations: [first, second] }
}
