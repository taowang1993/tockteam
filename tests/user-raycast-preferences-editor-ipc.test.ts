import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { USER_RAYCAST_PREFERENCE_IPC, type UserRaycastPreferenceView } from '../src/user-raycast-preference-contract.ts'

const digest = 'a'.repeat(64), request = { id: 'b'.repeat(64), digest, command: 'caller' }
const view: UserRaycastPreferenceView = { ...request, revision: null, definitions: [], values: {}, passwords: [], missingRequired: [], invalidSaved: [] }
function fixture(t: TestContext) {
  const event = {}, owner = { role: 'launcher' as const, webContentsId: 42 }, handlers = new Map<string, (...args: any[]) => any>()
  const state = { digest: '', installed: false, enabled: false, hasPrevious: false, selectedId: 'legacy', installations: [] }
  let granted = true, current = true, targetFailure = false, gets = 0, updates = 0, picks = 0
  const gate = Promise.withResolvers<void>()
  const stateEntered = Promise.withResolvers<void>()
  const stateGate = Promise.withResolvers<void>()
  const admissions = { update: Promise.withResolvers<void>(), pick: Promise.withResolvers<void>() }
  let held = false
  let holdState = false
  const dispose = registerUserRaycastIpcHandlers({
    guard: { assert(raw: unknown) { if (raw !== event || !current) throw Error('Launcher owner denied'); return owner } },
    ipcMain: { handle(name: string, handler: (...args: any[]) => any) { handlers.set(name, handler) }, removeHandler(name: string) { handlers.delete(name) } } as any,
    getState: async (isCurrent: () => boolean) => {
      if (holdState) { stateEntered.resolve(); await stateGate.promise }
      if (!isCurrent()) throw Error('Launcher owner denied')
      return state
    }, choose: async () => undefined, sourcePrepare: async () => { throw Error('unused') }, sourceBuild: async () => state,
    approve: async () => state, mutate: () => state, open: async () => {}, send: () => {}, close: async () => {},
    preferencesTarget: (actual: typeof owner, target: typeof request) => { if (targetFailure) throw Error('/private/settings/secret-value'); return granted && actual.webContentsId === 42 && target.id === request.id && target.digest === request.digest && target.command === request.command },
    preferencesGet: () => { gets++; return view },
    preferencesUpdate: async () => { updates++; admissions.update.resolve(); if (held) await gate.promise; return view },
    preferencesPick: async (_owner: unknown, target: object) => { picks++; admissions.pick.resolve(); if (held) await gate.promise; return { ...target, path: null } },
  } as any)
  t.after(() => { gate.resolve(); stateGate.resolve(); dispose() })
  return { invoke: async (kind: 'get' | 'update' | 'pick', value: unknown) => await handlers.get(USER_RAYCAST_PREFERENCE_IPC[kind])!(event, value),
    counts: () => ({ gets, updates, picks }), revoke: () => { granted = false }, failTarget: () => { targetFailure = true }, loseWindow: () => { current = false },
    hold: () => { held = true }, release: () => gate.resolve(), waitForAdmission: (kind: 'update' | 'pick') => admissions[kind].promise,
    holdState: () => { holdState = true }, waitForStateRead: () => stateEntered.promise, releaseState: () => stateGate.resolve() }
}

test('guarded preferences IPC permits only the exact Host-opened caller target outside the management selection', async t => {
  const f = fixture(t)
  assert.deepEqual(await f.invoke('get', request), view)
  assert.deepEqual(await f.invoke('update', { ...request, revision: null, patch: {} }), view)
  const picking = { ...request, revision: null, name: 'file' }
  assert.deepEqual(await f.invoke('pick', picking), { ...picking, path: null })
  for (const changed of [{ id: 'c'.repeat(64) }, { digest: 'c'.repeat(64) }, { command: 'foreign' }]) {
    await assert.rejects(f.invoke('get', { ...request, ...changed }), /selection changed/)
  }
  assert.deepEqual(f.counts(), { gets: 1, updates: 1, picks: 1 })
  f.revoke()
  await assert.rejects(f.invoke('get', request), /selection changed/)
  await assert.rejects(f.invoke('update', { ...request, revision: null, patch: {} }), /selection changed/)
  await assert.rejects(f.invoke('pick', picking), /selection changed/)
  assert.deepEqual(f.counts(), { gets: 1, updates: 1, picks: 1 })
})

test('target authorization failures do not disclose private Host diagnostics', async t => {
  const f = fixture(t); f.failTarget()
  await assert.rejects(f.invoke('get', request), error => {
    assert.equal((error as Error).message.includes('/private/'), false)
    assert.equal((error as Error).message.includes('secret-value'), false)
    return true
  })
  assert.deepEqual(f.counts(), { gets: 0, updates: 0, picks: 0 })
})

for (const kind of ['update', 'pick'] as const) test(`a revoked editor cannot return a late ${kind} result`, async t => {
  const f = fixture(t); f.hold()
  const result = f.invoke(kind, kind === 'update' ? { ...request, revision: null, patch: {} } : { ...request, revision: null, name: 'file' })
  void result.catch(() => {})
  await f.waitForAdmission(kind)
  assert.equal(f.counts()[kind === 'update' ? 'updates' : 'picks'], 1, 'The owned operation was admitted before revocation')
  f.revoke(); f.release()
  await assert.rejects(result, /identity changed|selection changed/)
})

for (const kind of ['get', 'update', 'pick'] as const) test(`retiring the owner during ${kind} authorization cannot enter the preference callback`, async t => {
  const f = fixture(t); f.holdState()
  const value = kind === 'get' ? request
    : kind === 'update' ? { ...request, revision: null, patch: {} }
      : { ...request, revision: null, name: 'file' }
  const result = f.invoke(kind, value)
  void result.catch(() => {})
  await f.waitForStateRead()
  f.loseWindow()
  f.releaseState()

  await assert.rejects(result, /owner denied/i)
  assert.deepEqual(f.counts(), { gets: 0, updates: 0, picks: 0 })
})
