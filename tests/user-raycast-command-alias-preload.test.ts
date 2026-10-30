import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { USER_RAYCAST_COMMAND_ALIAS_IPC } from '../src/user-raycast-command-alias-contract.ts'

test('preload copies bounded nickname requests and requires the exact saved command reply', async () => {
  const digest = 'a'.repeat(64), extension = { extensionId: 'fixture', title: 'Fixture', command: 'run', digest }
  const state = { digest, selectedId: 'legacy', installed: true, enabled: false, hasPrevious: false,
    installations: [{ id: 'legacy', digest, installed: true, enabled: false, hasPrevious: false, extension }],
    commandAliases: [{ command: 'run', title: 'Run Command', alias: 'My Command' }] }
  let response: unknown = state
  const calls: unknown[] = []
  const bridge = createLauncherPreloadBridge({ invoke: async (channel, input) => { assert.equal(channel, USER_RAYCAST_COMMAND_ALIAS_IPC); calls.push(input); return response } })
  const request = { id: 'legacy', digest, command: 'run', alias: 'My Command', previousAlias: '' }
  await bridge.userRaycastCommandAliasUpdate(request)
  assert.deepEqual(calls, [request])
  assert.notEqual(calls[0], request)
  assert.ok(Object.isFrozen(calls[0]))
  await assert.rejects(bridge.userRaycastCommandAliasUpdate({ ...request, alias: 'x'.repeat(65) }), /invalid/i)
  assert.equal(calls.length, 1)
  response = { ...state, commandAliases: [{ command: 'run', title: 'Run Command', alias: 'Different' }] }
  await assert.rejects(bridge.userRaycastCommandAliasUpdate(request), /confirmation/i)
  response = { ...state, digest: 'b'.repeat(64) }
  await assert.rejects(bridge.userRaycastCommandAliasUpdate(request), /confirmation/i)
})
