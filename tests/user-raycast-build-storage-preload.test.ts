import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'

const id = 'a'.repeat(32)
const page = () => ({ state: 'available', entries: [{ id, state: 'unknown' }], unknownEntries: 0, truncated: false })
const measurements = () => [{ id, state: 'measured', bytes: 12, files: 1, directories: 1 }]
const operations = [
  ['userRaycastBuildStorageList', 'user-raycast:build-storage-list', {}, page],
  ['userRaycastBuildStorageMeasure', 'user-raycast:build-storage-measure', { ids: [id] }, measurements],
  ['userRaycastBuildStorageRemove', 'user-raycast:build-storage-remove', { id }, () => ({ id, state: 'removed' })],
] as const

test('preload exposes only the fixed storage channels and snapshots their requests and replies', async () => {
  for (const [name, channel, request, reply] of operations) {
    const calls: Array<{ channel: string; input: unknown }> = [], hostReply = reply()
    const bridge = createLauncherPreloadBridge({ invoke: async (channel, input) => { calls.push({ channel, input }); return hostReply } })
    const runtime = bridge as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>
    assert.equal(typeof runtime[name], 'function', `Missing restricted preload method: ${name}`)
    const result = await runtime[name]!(request)
    assert.deepEqual(result, hostReply)
    assert.notEqual(result, hostReply)
    assert.ok(Object.isFrozen(result))
    assert.equal(calls.length, 1)
    assert.equal(calls[0]?.channel, channel)
    assert.deepEqual(calls[0]?.input, request)
    assert.notEqual(calls[0]?.input, request)
    assert.ok(Object.isFrozen(calls[0]?.input))
  }
})

test('preload rejects malformed storage input and exact arity failures without transport', async () => {
  let calls = 0, getters = 0
  const bridge = createLauncherPreloadBridge({ invoke: async () => { calls++; throw Error('Transport must remain inert') } })
  const runtime = bridge as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>
  for (const [name, , request] of operations) {
    const invoke = runtime[name]!
    await assert.rejects(invoke(), /arguments|Invalid/u)
    await assert.rejects(invoke(request, true), /arguments|Invalid/u)
    await assert.rejects(invoke({ ...request, pid: 42 }), /Invalid/u)
    await assert.rejects(invoke(null), /Invalid/u)
  }
  await assert.rejects(runtime.userRaycastBuildStorageMeasure!({ ids: [] }), /Invalid/u)
  await assert.rejects(runtime.userRaycastBuildStorageList!({ after: '../private' }), /Invalid/u)
  await assert.rejects(runtime.userRaycastBuildStorageRemove!(Object.defineProperty({}, 'id', { enumerable: true, get() { getters++; return id } })), /Invalid/u)
  assert.equal(getters, 0)
  assert.equal(calls, 0)
})

test('preload retains its original request during a held invoke and deeply copies replies', async () => {
  const gate = Promise.withResolvers<unknown>(), ids = [id], reply = measurements()
  let received: unknown
  const bridge = createLauncherPreloadBridge({ invoke: async (_channel, input) => { received = input; return gate.promise } })
  const pending = bridge.userRaycastBuildStorageMeasure({ ids })
  ids[0] = 'b'.repeat(32)
  gate.resolve(reply)
  const result = await pending
  assert.deepEqual(received, { ids: [id] })
  assert.deepEqual(result, measurements())
  reply[0]!.bytes = 999
  assert.equal(result[0]?.state === 'measured' && result[0].bytes, 12)
  assert.ok(Object.isFrozen(result[0]))
})

test('preload rejects extra fields and mismatched storage confirmations and masks transport diagnostics', async () => {
  for (const [name, , request, reply] of operations) {
    let raw: unknown = name === 'userRaycastBuildStorageList' ? { ...page(), path: '/private/path' }
      : name === 'userRaycastBuildStorageMeasure' ? [{ id: 'b'.repeat(32), state: 'unavailable' }] : { id: 'b'.repeat(32), state: 'removed' }
    const bridge = createLauncherPreloadBridge({ invoke: async () => raw })
    const invoke = (bridge as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>)[name]!
    await assert.rejects(invoke(request), /confirmation/u)
    raw = { ...reply(), pid: 42 }
    await assert.rejects(invoke(request), /confirmation/u)
    const failing = createLauncherPreloadBridge({ invoke: async () => { throw Error('/private/worker pid=987654') } })
    await assert.rejects((failing as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>)[name]!(request), error => {
      assert.doesNotMatch(String(error), /private|worker|987654/u)
      assert.match(String(error), /Build storage/u)
      return true
    })
  }
})
