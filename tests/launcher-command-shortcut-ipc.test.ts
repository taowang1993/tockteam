import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LauncherActionStore } from '../src/launcher-actions.ts'
import { LAUNCHER_IPC_CHANNELS } from '../src/launcher-contract.ts'
import { registerLauncherIpcHandlers } from '../src/launcher-ipc.ts'
import { registerLauncherCommandShortcutIpc } from '../src/launcher-command-shortcut-ipc.ts'
import { LAUNCHER_COMMAND_SHORTCUT_IPC, type LauncherCommandShortcutOpenFrame } from '../src/launcher-command-shortcut-contract.ts'

class FakeIpc {
  readonly handlers = new Map<string, (...args: any[]) => any>()
  handle(channel: string, handler: (...args: any[]) => any): void { this.handlers.set(channel, handler) }
  removeHandler(channel: string): void { this.handlers.delete(channel) }
}
const owner = Object.freeze({ role: 'launcher' as const, webContentsId: 41 })
const request = { searchTerm: '', fuzziness: 0, maxSearchResultItems: 10, searchEngineId: 'fuzzysort' }
const shortcutRequest = { intentId: `launcher-shortcut:${'a'.repeat(32)}`, resultSetId: 'launcher-results:1' }
const frame = (): LauncherCommandShortcutOpenFrame => ({ type: 'open', ...shortcutRequest, resultSetId: 'launcher-results:2', activation: 'review',
  item: { id: 'user-raycast:legacy:show', name: 'Show', description: 'Fixture', sourceExtension: 'User Extensions', commandInput: 'command',
    defaultAction: { actionId: 'launcher-action:shortcut-fixture', description: 'Run Command' } },
  info: { installationId: 'legacy', fallback: false, launch: { digest: 'a'.repeat(64), command: 'show', title: 'Show', arguments: [] } } })

test('a queued search cannot replace a pending shortcut, including requests arriving after supersession', async () => {
  const ipc = new FakeIpc(), actions = new LauncherActionStore({ execute: async () => undefined })
  const frame = actions.publish({ owner, items: [{ id: 'shortcut', name: 'Shortcut', description: 'Inert Fixture', sourceExtension: 'User Extensions', defaultAction: { description: 'Run', handlerKey: 'inert', argument: '' } }] })
  let held = true, release!: () => void
  let wait = Promise.resolve()
  const args = { actions, ipcMain: ipc, guard: { assert: () => owner }, allowPublication: () => !held,
    search: async () => { await wait; return { before: [], after: [], sections: [], status: { indexedItemCount: 0, rescanStatus: 'idle' as const } } } }
  const dispose = registerLauncherIpcHandlers(args)
  try {
    dispose.supersedeSearch(owner)
    const search = ipc.handlers.get(LAUNCHER_IPC_CHANNELS.search)!
    await assert.rejects(search({ sender: {} }, request), /operation|superseded/u)
    assert.equal(actions.currentResultSet(owner), frame.resultSetId)
    held = false
    wait = new Promise<void>(resolve => { release = resolve })
    const pending = search({ sender: {} }, request)
    held = true; release()
    await assert.rejects(pending, /operation|superseded/u)
    assert.equal(actions.currentResultSet(owner), frame.resultSetId)
    held = false
    assert.notEqual((await search({ sender: {} }, request)).resultSetId, frame.resultSetId)
  } finally { dispose() }
})

test('only a guarded launcher can refresh or dismiss its exact shortcut request; no opening authority is exposed', async () => {
  const ipc = new FakeIpc(), calls: unknown[] = []
  let allowed = true, getters = 0
  const dispose = registerLauncherCommandShortcutIpc({ ipcMain: ipc,
    guard: { assert: (_event, role) => { assert.equal(role, 'launcher'); if (!allowed) throw Error('untrusted owner'); return owner } },
    refresh: async (actual, input) => { assert.equal(actual, owner); assert.ok(Object.isFrozen(input)); calls.push(input); return frame() },
    dismiss: (actual, input) => { assert.equal(actual, owner); calls.push(input) },
  })
  try {
    assert.deepEqual([...ipc.handlers.keys()].sort(), [LAUNCHER_COMMAND_SHORTCUT_IPC.dismiss, LAUNCHER_COMMAND_SHORTCUT_IPC.refresh].sort())
    const refresh = ipc.handlers.get(LAUNCHER_COMMAND_SHORTCUT_IPC.refresh)!, dismiss = ipc.handlers.get(LAUNCHER_COMMAND_SHORTCUT_IPC.dismiss)!
    const hostile = Object.defineProperty({}, 'intentId', { enumerable: true, get() { getters++; return shortcutRequest.intentId } })
    allowed = false
    await assert.rejects(refresh({}, hostile), /untrusted/u)
    assert.throws(() => dismiss({}, hostile), /untrusted/u)
    assert.equal(getters, 0); assert.equal(calls.length, 0)
    allowed = true
    for (const bad of [undefined, { ...shortcutRequest, extra: true }, hostile, { ...shortcutRequest, resultSetId: 'bad' }]) {
      await assert.rejects(refresh({}, bad), /request/u)
      assert.throws(() => dismiss({}, bad), /request/u)
    }
    await assert.rejects(refresh({}, shortcutRequest, 'extra'), /request/u)
    assert.throws(() => dismiss({}, shortcutRequest, 'extra'), /request/u)
    assert.equal(getters, 0); assert.equal(calls.length, 0)
    const result = await refresh({}, shortcutRequest)
    assert.deepEqual(result, frame()); assert.ok(Object.isFrozen(result.info.launch))
    assert.deepEqual(dismiss({}, shortcutRequest), { ok: true })
    assert.equal(calls.length, 2)
  } finally { dispose() }
})

test('shortcut refresh rechecks window ownership, lifetime and review response after asynchronous work', async () => {
  for (const cause of ['owner', 'dispose', 'response', 'failure'] as const) {
    const ipc = new FakeIpc(), gate = Promise.withResolvers<LauncherCommandShortcutOpenFrame>()
    let actualOwner: { role: 'launcher'; webContentsId: number } = owner
    const dispose = registerLauncherCommandShortcutIpc({ ipcMain: ipc, guard: { assert: () => actualOwner },
      refresh: async () => gate.promise, dismiss: () => {} })
    const refresh = ipc.handlers.get(LAUNCHER_COMMAND_SHORTCUT_IPC.refresh)!, dismiss = ipc.handlers.get(LAUNCHER_COMMAND_SHORTCUT_IPC.dismiss)!
    const pending = refresh({}, shortcutRequest)
    if (cause === 'owner') actualOwner = { role: 'launcher', webContentsId: 42 }
    if (cause === 'dispose') { dispose(); assert.throws(() => dismiss({}, shortcutRequest), /unavailable/u) }
    if (cause === 'failure') gate.reject(Error('private path must not escape'))
    else gate.resolve({ ...frame(), ...(cause === 'response' ? { activation: 'automatic' } : {}) })
    await assert.rejects(pending, /owner changed|unavailable|confirmation|could not be refreshed/u)
    dispose()
    assert.throws(() => dismiss({}, shortcutRequest), /unavailable/u)
    await assert.rejects(refresh({}, shortcutRequest), /unavailable/u)
  }
})
