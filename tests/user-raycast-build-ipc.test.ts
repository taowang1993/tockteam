import assert from 'node:assert/strict'
import { test } from 'node:test'
import { USER_RAYCAST_IPC, type UserRaycastStatus } from '../src/user-raycast-contract.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { createUserRaycastBuildMainFixture as fixture, deferred } from './fixtures/user-raycast-build-main.ts'

for (const reason of ['owner retired', 'IPC disposed'] as const) test(`source-build IPC keeps a live currentness guard through approval after ${reason}`, { timeout: 5_000 }, async t => {
  const f = fixture(t), opened = deferred<void>(), approved = deferred<{ response: number }>()
  const handlers = new Map<string, (...args: any[]) => any>(), event = {}, state = await f.context.userRaycastState() as UserRaycastStatus
  let current = true
  f.context.dialog.showMessageBox = async () => { opened.resolve(); return await approved.promise }
  const dispose = registerUserRaycastIpcHandlers({
    guard: { assert: () => { if (!current) throw Error('Owner retired'); return { role: 'launcher', webContentsId: f.owner.webContentsId } } },
    ipcMain: { handle: (name, handler) => { handlers.set(name, handler) }, removeHandler: name => { handlers.delete(name) } },
    getState: () => state, sourceBuild: f.build, choose: async () => undefined,
    sourcePrepare: async () => { throw Error('Unused') }, approve: async () => state, mutate: () => state,
    open: async () => {}, send: () => {}, close: async () => {},
  })
  const outcome = (handlers.get(USER_RAYCAST_IPC.sourceBuild)!(event, { digest: f.digest }) as Promise<unknown>).then(value => ({ value }), error => ({ error }))
  try {
    await Promise.race([opened.promise, outcome.then(value => { throw 'error' in value ? value.error : Error('Approval was skipped') })])
    if (reason === 'owner retired') current = false
    else dispose()
    approved.resolve({ response: 0 })
    const result = await outcome
    assert.ok('error' in result)
    assert.match(String(result.error), /canceled or changed/u)
    assert.deepEqual(f.counts(), { imports: 0, builds: 0, stores: 0 })
    assert.equal(f.context.userRaycastSourceBusy, false)
    assert.equal(f.context.userRaycastBuildAbort, undefined)
    assert.equal(f.context.userRaycastBuildDone, undefined)
  } finally { approved.resolve({ response: 1 }); f.imported.resolve(); await outcome; dispose() }
})
