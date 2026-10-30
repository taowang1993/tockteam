import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LauncherActionStore } from '../src/launcher-actions.ts'
import { LAUNCHER_IPC_CHANNELS } from '../src/launcher-contract.ts'
import { registerLauncherIpcHandlers } from '../src/launcher-ipc.ts'

const owner = { role: 'launcher' as const, webContentsId: 41 }
const row = (name: string) => ({ id: `command:${name}`, name, description: 'Owned Command', sourceExtension: 'User Extensions',
  defaultAction: { handlerKey: 'user-raycast-command', argument: name, description: 'Open Command' } })
const request = (searchTerm: string) => ({ searchTerm, fuzziness: 0, maxSearchResultItems: 10, searchEngineId: 'fuzzysort' })

test('a Host-owned command frame cannot be replaced by an earlier pending search', async () => {
  const handlers = new Map<string, (...args: any[]) => any>(), gate = Promise.withResolvers<void>()
  let nextId = 0
  const actions = new LauncherActionStore({ createId: () => `owned-frame-${++nextId}`, execute: async () => undefined })
  const registration = registerLauncherIpcHandlers({
    actions, guard: { assert: () => owner },
    ipcMain: { handle: (name, handler) => { handlers.set(name, handler) }, removeHandler: name => { handlers.delete(name) } },
    search: async term => {
      if (term === 'old') await gate.promise
      const item = row(term)
      return { before: [], after: [item], sections: [{ id: 'commands', items: [item] }], status: { indexedItemCount: 1, rescanStatus: 'idle' } }
    },
  })
  try {
    const search = handlers.get(LAUNCHER_IPC_CHANNELS.search)!
    const pending = (search({ sender: {} }, request('old')) as Promise<unknown>).then(value => ({ value }), error => ({ error }))
    registration.supersedeSearch(owner)
    const frame = actions.publish({ owner, items: [row('shortcut')] })
    gate.resolve()
    const late = await pending
    assert.ok('error' in late, 'the pending search must reject before issuing replacement action handles')
    assert.equal(actions.currentResultSet(owner), frame.resultSetId)
    assert.ok(actions.inspect({ owner, resultSetId: frame.resultSetId, actionId: frame.items[0]!.defaultAction.actionId }))
    const fresh = await search({ sender: {} }, request('later'))
    assert.equal(fresh.after[0].name, 'later')
    assert.notEqual(fresh.resultSetId, frame.resultSetId)
  } finally { gate.resolve(); registration() }
})

test('disposed search callbacks cannot publish another frame or reopen the Host fence', async () => {
  const handlers = new Map<string, (...args: any[]) => any>()
  let published = 0
  const registration = registerLauncherIpcHandlers({
    actions: {
      cancel: async () => ({ ok: true }), invoke: async () => ({ ok: true }),
      publish: () => { published++; return { items: [], resultSetId: `launcher-results:${published}` } },
    }, guard: { assert: () => owner },
    ipcMain: { handle: (name, handler) => { handlers.set(name, handler) }, removeHandler: name => { handlers.delete(name) } },
    search: async () => ({ before: [], after: [], sections: [], status: { indexedItemCount: 0, rescanStatus: 'idle' } }),
  })
  const captured = handlers.get(LAUNCHER_IPC_CHANNELS.search)!
  registration()
  await assert.rejects(captured({ sender: {} }, request('after-close')) as Promise<unknown>, /failed|closed/i)
  assert.equal(published, 0)
  assert.throws(() => registration.supersedeSearch(owner), /closed/i)
  registration()
})
