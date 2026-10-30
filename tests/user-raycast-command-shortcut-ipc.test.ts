import assert from 'node:assert/strict'
import { test } from 'node:test'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { USER_RAYCAST_COMMAND_SHORTCUT_IPC } from '../src/user-raycast-command-shortcut-contract.ts'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'

const digest = 'a'.repeat(64), owner = { role: 'launcher' as const, webContentsId: 81 }
const request = { id: 'legacy', digest, command: 'run', accelerator: 'Command+Alt+R', previousAccelerator: '' }
const state = (accelerator = ''): UserRaycastStatus => ({ digest, installed: true, enabled: false, hasPrevious: false, selectedId: 'legacy',
  installations: [{ id: 'legacy', digest, installed: true, enabled: false, hasPrevious: false, extension: { extensionId: 'fixture', title: 'Fixture', command: 'run', digest } }],
  commandShortcuts: [{ command: 'run', title: 'Run', accelerator, canAssign: true }] })

function fixture() {
  const handlers = new Map<string, (...args: any[]) => any>()
  let current = true, calls = 0, value = state(), reply: UserRaycastStatus | undefined
  const options = { ipcMain: { handle: (name: string, handler: (...args: any[]) => any) => { handlers.set(name, handler) }, removeHandler: (name: string) => { handlers.delete(name) } },
    guard: { assert: (_event: unknown, role?: string) => { if (!current || role !== 'launcher') throw Error('untrusted owner'); return owner } },
    getState: async () => value, choose: async () => undefined, sourcePrepare: async () => { throw Error('must not prepare') },
    sourceBuild: async () => value, approve: async () => value, mutate: async () => value, open: async () => {}, send: () => {}, close: async () => {},
    commandShortcutUpdate: async (actual: unknown, input: unknown, isCurrent: () => boolean) => {
      assert.equal(actual, owner); assert.equal(isCurrent(), true); assert.ok(Object.isFrozen(input)); calls++
      return reply ?? state(request.accelerator)
    },
  }
  const dispose = registerUserRaycastIpcHandlers(options)
  return { handlers, dispose, options, calls: () => calls, setCurrent: (next: boolean) => { current = next }, setState: (next: UserRaycastStatus) => { value = next }, setReply: (next: UserRaycastStatus) => { reply = next } }
}

test('only the current selected command shortcut can be edited through owned IPC', async () => {
  const f = fixture()
  try {
    const handler = f.handlers.get(USER_RAYCAST_COMMAND_SHORTCUT_IPC)
    assert.equal(typeof handler, 'function', 'the selected command shortcut has a finite owned write channel')
    assert.equal((await handler!({}, request)).commandShortcuts[0].accelerator, request.accelerator)
    assert.equal(f.calls(), 1)
    for (const bad of [{ ...request, extra: true }, { ...request, accelerator: 'Alt+Space' }, { ...request, command: 'missing' }, { ...request, digest: 'b'.repeat(64) }, { ...request, previousAccelerator: 'Command+Alt+S' }]) await assert.rejects(handler!({}, bad))
    await assert.rejects(handler!({}, request, 'extra'))
    assert.equal(f.calls(), 1)
    f.setCurrent(false); await assert.rejects(handler!({}, request), /untrusted/u)
    assert.equal(f.calls(), 1)
    f.setCurrent(true); f.setReply(state('Command+Alt+S'))
    await assert.rejects(handler!({}, request), /confirmation|changed/u)
  } finally { f.dispose() }
})

test('retained shortcut handlers and queued writes lose their owner when IPC closes', async () => {
  const f = fixture(), handler = f.handlers.get(USER_RAYCAST_COMMAND_SHORTCUT_IPC)!
  f.dispose()
  await assert.rejects(handler({}, request), /unavailable|owner/u)
  assert.equal(f.calls(), 0)
  const g = fixture(), gate = Promise.withResolvers<void>(), entered = Promise.withResolvers<void>()
  let liveAfterClose = true
  g.options.commandShortcutUpdate = async (_owner, _request, current) => { entered.resolve(); await gate.promise; liveAfterClose = current(); return state(request.accelerator) }
  const pending = g.handlers.get(USER_RAYCAST_COMMAND_SHORTCUT_IPC)!({}, request)
  try { await entered.promise; g.dispose(); gate.resolve(); await assert.rejects(pending, /unavailable|owner/u); assert.equal(liveAfterClose, false) }
  finally { gate.resolve(); await Promise.allSettled([pending]); g.dispose() }
})
