import assert from 'node:assert/strict'
import { test } from 'node:test'
import { USER_RAYCAST_IPC } from '../src/user-raycast-contract.ts'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'

const digest = 'a'.repeat(64), input = { digest, arguments: { query: '  Étude 李 🙂  ', optional: '' } }

test('preload forwards one inert argument request without granting context or background authority', async () => {
  const calls: unknown[] = [], bridge = createLauncherPreloadBridge({ invoke: async (channel, request) => { calls.push({ channel, request }); return { ok: true } } })
  await bridge.userRaycastOpen(input)
  assert.deepEqual(calls, [{ channel: USER_RAYCAST_IPC.open, request: input }])
  for (const request of [{ ...input, launchType: 'background' }, { ...input, launchContext: { authority: true } }, { ...input, path: '/Never' }, { ...input, command: 'sibling' }, { ...input, selectedCommand: 'sibling' }, { digest, arguments: { query: 1 } }, { digest, arguments: { query: '\ud800' } }]) await assert.rejects(bridge.userRaycastOpen(request as any), /Invalid|arguments/)
  assert.equal(calls.length, 1)
  await bridge.userRaycastOpen(); assert.equal(calls.length, 2, 'Legacy no-input callers remain valid')
})

test('Host argument launch is bound to the current reviewed digest and exact owning window', async () => {
  const handlers = new Map<string, (...args: any[]) => unknown>(), sender = { id: 42 }, event = { sender }, requests: unknown[] = []
  let current = true, closes = 0
  const dispose = registerUserRaycastIpcHandlers({
    guard: { assert(raw: unknown) { if (!current || (raw as any).sender !== sender) throw Error('Launcher owner denied'); return { role: 'launcher', webContentsId: sender.id } } } as any,
    ipcMain: { handle: (key: string, callback: (...args: any[]) => unknown) => handlers.set(key, callback), removeHandler: (key: string) => handlers.delete(key) } as any,
    getState: () => ({ installed: true, enabled: true, digest, hasPrevious: false }), choose: async () => undefined, sourcePrepare: async () => { throw Error('Not available') }, sourceBuild: async () => { throw Error('Not available') }, approve: async () => { throw Error('Not available') }, mutate: async () => { throw Error('Not available') },
    open: async (owner, request) => { requests.push({ owner, request }); if (request?.arguments.query === 'Retire') current = false }, send: () => {}, close: async () => { closes++ },
  })
  try {
    await handlers.get(USER_RAYCAST_IPC.open)!(event, input)
    assert.deepEqual(requests, [{ owner: { role: 'launcher', webContentsId: 42 }, request: input }])
    for (const request of [{ ...input, digest: 'b'.repeat(64) }, { ...input, launchType: 'background' }, { ...input, command: 'sibling' }, { ...input, selectedCommand: 'sibling' }, { ...input, arguments: { query: 3 } }]) await assert.rejects(handlers.get(USER_RAYCAST_IPC.open)!(event, request) as Promise<unknown>, /Invalid|review|digest/i)
    await assert.rejects(handlers.get(USER_RAYCAST_IPC.open)!({ sender: { id: 99 } }, input) as Promise<unknown>, /owner denied/)
    assert.equal(requests.length, 1)
    await assert.rejects(handlers.get(USER_RAYCAST_IPC.open)!(event, { ...input, arguments: { query: 'Retire' } }) as Promise<unknown>, /owner denied/)
    assert.equal(closes, 1, 'A window retired during launch revokes its new command')
  } finally { dispose() }
})
