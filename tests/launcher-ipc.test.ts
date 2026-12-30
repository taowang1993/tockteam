import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LauncherActionExpiredError, LauncherActionStore } from '../src/launcher-actions.ts'
import { LAUNCHER_IPC_CHANNELS, LAUNCHER_SURFACE_IPC_CHANNELS } from '../src/launcher-contract.ts'
import { registerLauncherIpcHandlers } from '../src/launcher-ipc.ts'
import { bindLinearSearch, bindLinearAction } from '../src/user-raycast-oauth-host.ts'
import { LINEAR_VIEWS, LINEAR_COMMANDS } from '../src/user-raycast-linear-package.ts'

class FakeIpc {
  readonly handlers = new Map<string, (...args: any[]) => any>()
  readonly removed: string[] = []
  handle(channel: string, handler: (...args: any[]) => any): void { this.handlers.set(channel, handler) }
  removeHandler(channel: string): void { this.removed.push(channel); this.handlers.delete(channel) }
}

test('image observation receives only a successfully published owner frame and cannot break its actions', async () => {
  const ipc = new FakeIpc(), owner = { role: 'launcher' as const, webContentsId: 41 }
  const item = { id: 'user-raycast:legacy:run', name: 'Run', description: 'Inert', sourceExtension: 'User Extensions', inheritsExtensionIcon: true,
    defaultAction: { handlerKey: 'user-raycast-open', argument: 'inert', description: 'Open Command' } }
  let nextId = 0, calls = 0
  const actions = new LauncherActionStore({ createId: () => `image-test-${++nextId}`, execute: async () => undefined })
  const dispose = registerLauncherIpcHandlers({ actions, guard: { assert: () => owner }, ipcMain: ipc,
    search: async () => ({ before: [], after: [item], sections: [{ id: 'commands', items: [item] }], status: { indexedItemCount: 1, rescanStatus: 'idle' } }),
    onPublished: (publishedOwner, resultSetId, items) => {
      calls++
      assert.deepEqual(publishedOwner, owner)
      assert.equal(actions.currentResultSet(owner), resultSetId)
      assert.equal(items[0], item)
      throw Error('injected display failure')
    },
  })
  try {
    const response = await ipc.handlers.get(LAUNCHER_IPC_CHANNELS.search)!({ sender: {} }, { searchTerm: '', fuzziness: 0, maxSearchResultItems: 10, searchEngineId: 'fuzzysort' })
    assert.equal(calls, 1)
    assert.ok(actions.inspect({ owner, resultSetId: response.resultSetId, actionId: response.after[0].defaultAction.actionId }))
    assert.equal(Object.hasOwn(response.after[0], 'inheritsExtensionIcon'), false)
    await assert.rejects(ipc.handlers.get(LAUNCHER_IPC_CHANNELS.search)!({ sender: {} }, { searchTerm: '', fuzziness: 0, maxSearchResultItems: 10, searchEngineId: 'fuzzysort' }, 'extra') as Promise<unknown>, /arguments/u)
    assert.equal(calls, 1, 'rejected requests never create display observers')
  } finally { dispose() }
})

test('launcher search IPC guards, publishes opaque actions, rejects stale requests, and disposes', async () => {
  const ipc = new FakeIpc()
  let releaseOld: (() => void) | undefined
  const old = new Promise<void>(resolve => { releaseOld = resolve })
  let published = 0
  const dispose = registerLauncherIpcHandlers({
    actions: {
      cancel: async () => ({ ok: true as const }),
      invoke: async () => ({ ok: true as const }),
      publish: ({ owner }) => {
        published += 1
        return { items: [{ defaultAction: { actionId: 'launcher-action:opaque', description: 'Focus' }, description: 'TockCoder', id: 'coder', name: 'TockCoder', sourceExtension: 'TockTeam' }], resultSetId: `launcher-results:${published}` }
      },
    },
    guard: { assert: () => ({ role: 'launcher', webContentsId: 41 }) },
    ipcMain: ipc,
    search: async term => {
      if (term === 'old') await old
      return { after: [], before: [{ defaultAction: { argument: 'coder', description: 'Focus', handlerKey: 'focus-workbench' }, description: 'TockCoder', id: 'coder', name: 'TockCoder', sourceExtension: 'TockTeam' }], sections: [{ id: 'pinned', items: [{ defaultAction: { argument: 'coder', description: 'Focus', handlerKey: 'focus-workbench' }, description: 'TockCoder', id: 'coder', name: 'TockCoder', sourceExtension: 'TockTeam' }] }], status: { indexedItemCount: 1, rescanStatus: 'idle' as const } }
    },
  })
  const sender = {}
  const event = { sender }
  const input = (searchTerm: string) => ({ fuzziness: 0.5, maxSearchResultItems: 50, searchEngineId: 'fuzzysort', searchTerm })
  const stale = ipc.handlers.get(LAUNCHER_IPC_CHANNELS.search)!(event, input('old')) as Promise<unknown>
  const current = ipc.handlers.get(LAUNCHER_IPC_CHANNELS.search)!(event, input('new')) as Promise<unknown>
  await current
  releaseOld?.()
  await assert.rejects(stale, /superseded/u)
  assert.equal(published, 1)
  await assert.rejects(ipc.handlers.get(LAUNCHER_IPC_CHANNELS.search)!(event, input('extra'), 'extra') as Promise<unknown>, /arguments/u)
  await assert.rejects(ipc.handlers.get(LAUNCHER_IPC_CHANNELS.invokeAction)!(event, { actionId: 'launcher-action:opaque' }, 'extra') as Promise<unknown>, /arguments/u)
  const cancel = ipc.handlers.get(LAUNCHER_IPC_CHANNELS.cancelAction)!
  assert.deepEqual(await cancel(event, { actionId: 'launcher-action:opaque', resultSetId: 'launcher-results:1' }), { ok: true })
  await assert.rejects(cancel(event, { actionId: 'launcher-action:opaque', resultSetId: 'launcher-results:1' }, 'extra') as Promise<unknown>, /arguments/u)
  await assert.rejects(cancel(event, { actionId: 'launcher-action:opaque', resultSetId: 'launcher-results:bad' }) as Promise<unknown>, /cancellation|operation/u)
  dispose()
  assert.deepEqual(ipc.removed.sort(), Object.values(LAUNCHER_IPC_CHANNELS).sort())
})

test('workflow invocation fences a pending search while preserving cancellation', async () => {
  const ipc = new FakeIpc()
  const owner = { role: 'launcher' as const, webContentsId: 41 }
  let releaseSearch!: () => void
  const pendingSearch = new Promise<void>(resolve => { releaseSearch = resolve })
  let releaseWorkflow!: () => void
  const pendingWorkflow = new Promise<void>(resolve => { releaseWorkflow = resolve })
  let nextId = 0
  const actions = new LauncherActionStore({
    cancel: async () => { releaseWorkflow(); return true },
    createId: () => `workflow-${nextId++}`,
    execute: async () => await pendingWorkflow,
  })
  const initial = actions.publish({
    items: [{ defaultAction: { argument: 'opaque', description: 'Invoke', handlerKey: 'invoke-workflow' }, description: 'Workflow', id: 'workflow', name: 'Workflow', sourceExtension: 'Workflow' }],
    owner,
  })
  const dispose = registerLauncherIpcHandlers({
    actions,
    guard: { assert: () => owner },
    ipcMain: ipc,
    search: async () => {
      await pendingSearch
      return { after: [], before: [], sections: [], status: { indexedItemCount: 1, rescanStatus: 'idle' as const } }
    },
  })
  const event = { sender: {} }
  const search = ipc.handlers.get(LAUNCHER_IPC_CHANNELS.search)!
  const invoke = ipc.handlers.get(LAUNCHER_IPC_CHANNELS.invokeAction)!
  const cancel = ipc.handlers.get(LAUNCHER_IPC_CHANNELS.cancelAction)!
  const searchPending = search(event, { fuzziness: 0.5, maxSearchResultItems: 50, searchEngineId: 'fuzzysort', searchTerm: 'late' }) as Promise<unknown>
  const invokePending = invoke(event, { actionId: initial.items[0]!.defaultAction.actionId }) as Promise<unknown>
  releaseSearch()
  await assert.rejects(searchPending, /operation|superseded/u)
  await cancel(event, { actionId: initial.items[0]!.defaultAction.actionId, resultSetId: initial.resultSetId })
  releaseWorkflow()
  await invokePending
  dispose()
})

test('launcher IPC rechecks ownership after search and maps expiry without exposing internals', async () => {
  const ipc = new FakeIpc()
  let release: (() => void) | undefined
  const pending = new Promise<void>(resolve => { release = resolve })
  let guardCalls = 0
  let published = 0
  const dispose = registerLauncherIpcHandlers({
    actions: {
      cancel: async () => ({ ok: true as const }),
      invoke: async () => { throw new LauncherActionExpiredError() },
      publish: () => {
        published += 1
        return { items: [], resultSetId: 'launcher-results:1' }
      },
    },
    guard: {
      assert: () => {
        guardCalls += 1
        if (guardCalls > 1) throw new Error('launcher window was replaced')
        return { role: 'launcher', webContentsId: 41 }
      },
    },
    ipcMain: ipc,
    search: async () => {
      await pending
      return { after: [], before: [], sections: [], status: { indexedItemCount: 0, rescanStatus: 'idle' as const } }
    },
  })
  const search = ipc.handlers.get(LAUNCHER_IPC_CHANNELS.search)!
  const event = { sender: {} }
  const request = search(event, { fuzziness: 0.5, maxSearchResultItems: 50, searchEngineId: 'fuzzysort', searchTerm: 'coder' }) as Promise<unknown>
  release?.()
  await assert.rejects(request, /replaced/u)
  assert.equal(published, 0)
  guardCalls = 0

  const invoke = ipc.handlers.get(LAUNCHER_IPC_CHANNELS.invokeAction)!
  const result = await invoke(event, { actionId: 'launcher-action:expired' })
  assert.deepEqual(result, { ok: false, reason: 'expired' })
  dispose()
})

test('only a current Linear registration failure returns a setup hint without provider details', async t => {
  const ipc = new FakeIpc()
  const origin = { extensionId: 'linear', command: 'search-projects', digest: LINEAR_VIEWS.digest,
    mode: 'view', launchType: 'userInitiated', sessionId: 'test' } as const
  let active = true, imitate = false, action = false
  const dispose = registerLauncherIpcHandlers({
    actions: {
      cancel: async () => ({ ok: true as const }),
      invoke: async () => {
        if (imitate) throw new Error('This Linear view needs a matching read-only registration.')
        if (action) bindLinearAction({ ...origin, digest: LINEAR_COMMANDS.digest, command: 'create-issue' }, undefined, () => active)
        bindLinearSearch(origin, () => { throw new Error('private setup details') }, () => active)
        return { ok: true as const }
      },
      publish: () => ({ items: [], resultSetId: 'launcher-results:1' }),
    },
    guard: { assert: () => ({ role: 'launcher', webContentsId: 41 }) }, ipcMain: ipc,
    search: async () => { throw new Error('unexpected search') },
  })
  t.after(() => dispose())
  const invoke = () => ipc.handlers.get(LAUNCHER_IPC_CHANNELS.invokeAction)!({ sender: {} }, { actionId: 'launcher-action:opaque' })
  assert.deepEqual(await invoke(), { ok: false, reason: 'linear-registration-required' })
  action = true
  assert.deepEqual(await invoke(), { ok: false, reason: 'linear-action-registration-required' })
  action = false
  active = false
  await assert.rejects(invoke(), /^Error: TockLauncher operation failed$/)
  imitate = true
  await assert.rejects(invoke(), /^Error: TockLauncher operation failed$/)
})

test('overlay operations hide downstream path errors', async () => {
  const ipc = new FakeIpc()
  const path = '/private/user/secrets/settings.json'
  const dispose = registerLauncherIpcHandlers({
    actions: {
      cancel: async () => { throw new Error('cancel unavailable') },
      invoke: async () => { throw new Error(`EACCES ${path}`) },
      publish: () => ({ items: [], resultSetId: 'launcher-results:1' }),
    },
    guard: { assert: () => ({ role: 'launcher', webContentsId: 41 }) },
    ipcMain: ipc,
    search: async () => { throw new Error(`lstat ${path}`) },
    surface: {
      getSettings: () => { throw new Error(`read ${path}`) },
      recordSearch: async () => { throw new Error(`write ${path}`) },
    },
  })
  const event = { sender: {} }
  const safe = (error: unknown): boolean => error instanceof Error && error.message === 'TockLauncher operation failed' && !error.message.includes(path)
  await assert.rejects(
    ipc.handlers.get(LAUNCHER_IPC_CHANNELS.search)!(event, { fuzziness: 0.5, maxSearchResultItems: 50, searchEngineId: 'fuzzysort', searchTerm: '' }),
    safe,
  )
  await assert.rejects(ipc.handlers.get(LAUNCHER_IPC_CHANNELS.invokeAction)!(event, { actionId: 'launcher-action:opaque' }), safe)
  assert.throws(() => ipc.handlers.get(LAUNCHER_SURFACE_IPC_CHANNELS.getSettings)!(event), safe)
  await assert.rejects(ipc.handlers.get(LAUNCHER_SURFACE_IPC_CHANNELS.recordSearch)!(event, 'query'), safe)
  dispose()
})
