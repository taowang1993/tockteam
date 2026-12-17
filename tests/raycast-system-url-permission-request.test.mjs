import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import test from 'node:test'
import { encodeSystemUrlPermissionRequest, invokeSystemUrlPermissionHelper, runSystemUrlPermissionFlow } from '../scripts/raycast-system-url-delivery-host.mjs'

const path = resolve(import.meta.dirname, '../.cache/raycast-installed-proof.noindex-A1b2C3/transition.noindex/Applications/TockTeam Desktop.app')
const receiver = {
  pid: 123, path, uid: process.getuid(), parentPid: process.pid,
  group: 123, executablePath: path + '/Contents/MacOS/TockTeam Desktop',
}
const target = { ...receiver, startedAt: 1700000000000000,
  parentStartedAt: 1699999999000000, bundleId: 'ai.deepseek.tockteam-desktop' }

test('encodes permission inspection with dedicated approval and no delivery input', () => {
  const input = encodeSystemUrlPermissionRequest('inspect-permission', {
    approvedPermissionPrompt: true, receiver,
  })
  assert.deepEqual(JSON.parse(input.toString('utf8')), {
    operation: 'inspect-permission', approvedPermissionPrompt: true, receiver,
  })
})

test('requests consent once for the inspected target and returns the OS result separately', async () => {
  const app = Object.freeze({ pid: receiver.pid, path, executable: receiver.executablePath })
  const calls = []
  const permission = { status: 0, reason: 'checked', permissionCalled: true, osStatus: 0,
    authorized: true, targetBefore: target, targetAfter: target }
  const result = await runSystemUrlPermissionFlow({
    approvedPermissionPrompt: true,
    receiver: app,
    assertReceiver: async value => { assert.equal(value, app) },
    requestPermission: async (operation, request) => {
      calls.push([operation, request])
      return operation === 'inspect-permission' ? { status: 0, target } : permission
    },
  })
  assert.deepEqual(calls, [
    ['inspect-permission', { approvedPermissionPrompt: true, receiver }],
    ['request-permission', { approvedPermissionPrompt: true, target }],
  ])
  assert.deepEqual(result, { target, permission })
})

test('delivery approval, delivery fields and malformed permission records cannot reach a helper', async () => {
  for (const approval of [undefined, false, 1, 'true', null]) {
    const request = { approvedPermissionPrompt: approval, receiver }
    assert.throws(() => encodeSystemUrlPermissionRequest('inspect-permission', request))
    await assert.rejects(invokeSystemUrlPermissionHelper(undefined, 'inspect-permission', request))
  }
  for (const request of [
    { approvedDelivery: true, receiver },
    { approvedPermissionPrompt: true, receiver, url: 'tockteam://example' },
    { approvedPermissionPrompt: true, receiver, approvedDelivery: true },
    { approvedPermissionPrompt: true, receiver, operation: 'deliver' },
    { approvedPermissionPrompt: true, target },
    Object.assign(Object.create({ inherited: true }), { approvedPermissionPrompt: true, receiver }),
    Object.defineProperty({ receiver }, 'approvedPermissionPrompt', { get() { throw Error('Do not invoke an accessor') }, enumerable: true }),
    Object.assign({ approvedPermissionPrompt: true, receiver }, { [Symbol('extra')]: true }),
  ]) assert.throws(() => encodeSystemUrlPermissionRequest('inspect-permission', request))
  for (const operation of ['inspect', 'deliver', 'unknown', undefined]) {
    assert.throws(() => encodeSystemUrlPermissionRequest(operation, { approvedPermissionPrompt: true, receiver }))
  }
})

test('permission requests retain the exact bounded owned target identity', () => {
  assert.deepEqual(JSON.parse(encodeSystemUrlPermissionRequest('request-permission', {
    approvedPermissionPrompt: true, target,
  })), { operation: 'request-permission', approvedPermissionPrompt: true, target })
  for (const change of [
    { pid: true }, { pid: 1.5 }, { pid: process.pid }, { pid: 2147483648 },
    { uid: process.getuid() + 1 }, { parentPid: process.pid + 1 }, { group: 124 },
    { path: '/Applications/TockTeam Desktop.app' },
    { path: path.replace('A1b2C3', '../foreign') },
    { path: path.replace('A1b2C3', 'a'.repeat(97)) },
    { executablePath: '/tmp/unexpected' }, { bundleId: 'com.example.foreign' },
    { startedAt: true }, { startedAt: 1.5 }, { parentStartedAt: 0 },
    { parentStartedAt: Number.MAX_SAFE_INTEGER + 1 }, { extra: true },
  ]) assert.throws(() => encodeSystemUrlPermissionRequest('request-permission', {
    approvedPermissionPrompt: true, target: { ...target, ...change },
  }))
  const missing = { ...target }; delete missing.group
  for (const value of [undefined, null, [], 'target', missing]) {
    assert.throws(() => encodeSystemUrlPermissionRequest('request-permission', { approvedPermissionPrompt: true, target: value }))
  }
})

function permissionHarness({ osStatus = 0, inspection, outcome, failCall, staleAt, abortAfterInspection = false } = {}) {
  const app = Object.freeze({ pid: receiver.pid, path, executable: receiver.executablePath })
  const controller = new AbortController(), calls = []
  let checks = 0
  const options = {
    approvedPermissionPrompt: true, receiver: app, signal: controller.signal,
    assertReceiver: async value => {
      assert.equal(value, app)
      checks++
      if (checks === staleAt) throw Error('Original receiver changed')
    },
    requestPermission: async (operation, request) => {
      calls.push([operation, request])
      if (calls.length === failCall) throw Error('Helper failed')
      if (operation === 'inspect-permission') {
        if (abortAfterInspection) controller.abort(Error('Cancelled'))
        return inspection ?? { status: 0, target }
      }
      return outcome ?? { status: 0, reason: 'checked', permissionCalled: true, osStatus,
        authorized: osStatus === 0, targetBefore: target, targetAfter: target }
    },
  }
  return { options, calls, checks: () => checks }
}

test('a denied or failed OS query remains a raw result without a retry or delivery', async () => {
  for (const osStatus of [-1743, -1744, -600, -50]) {
    const h = permissionHarness({ osStatus })
    const { permission } = await runSystemUrlPermissionFlow(h.options)
    assert.equal(permission.osStatus, osStatus); assert.equal(permission.authorized, false)
    assert.equal(h.calls.length, 2); assert.equal(h.checks(), 3)
  }
})

test('missing approval, stale receivers and cancellation stop before prompting', async () => {
  for (const approval of [undefined, false, 1]) {
    const h = permissionHarness()
    await assert.rejects(runSystemUrlPermissionFlow({ ...h.options, approvedPermissionPrompt: approval }))
    assert.equal(h.calls.length, 0); assert.equal(h.checks(), 0)
  }
  for (const staleAt of [1, 2]) {
    const h = permissionHarness({ staleAt })
    await assert.rejects(runSystemUrlPermissionFlow(h.options), /Original receiver changed/u)
    assert.equal(h.calls.length, staleAt - 1)
  }
  const h = permissionHarness({ abortAfterInspection: true })
  await assert.rejects(runSystemUrlPermissionFlow(h.options), /Cancelled/u)
  assert.equal(h.calls.length, 1)
})

test('a foreign inspection or malformed query result cannot be accepted', async () => {
  for (const inspection of [
    { status: 1, target }, { status: 0, target, unexpected: true },
    { status: 0, target: { ...target, pid: 124, group: 124 } },
    { status: 0, target: { ...target, startedAt: null } },
  ]) {
    const h = permissionHarness({ inspection })
    await assert.rejects(runSystemUrlPermissionFlow(h.options))
    assert.equal(h.calls.length, 1)
  }
  const valid = { status: 0, reason: 'checked', permissionCalled: true, osStatus: 0,
    authorized: true, targetBefore: target, targetAfter: target }
  for (const change of [
    { osStatus: '0' }, { osStatus: 2147483648 }, { permissionCalled: false },
    { status: 1 }, { reason: 'target-after' }, { authorized: false },
    { targetBefore: { ...target, startedAt: 42 } }, { targetAfter: null }, { extra: true },
  ]) {
    const h = permissionHarness({ outcome: { ...valid, ...change } })
    await assert.rejects(runSystemUrlPermissionFlow(h.options))
    assert.equal(h.calls.length, 2)
  }
})

test('helper failures and a target changed after consent remain failures with no automatic retry', async () => {
  for (const failCall of [1, 2]) {
    const h = permissionHarness({ failCall })
    await assert.rejects(runSystemUrlPermissionFlow(h.options), /Helper failed/u)
    assert.equal(h.calls.length, failCall)
  }
  const h = permissionHarness({ staleAt: 3 })
  await assert.rejects(runSystemUrlPermissionFlow(h.options), /Original receiver changed/u)
  assert.equal(h.calls.length, 2)
})
