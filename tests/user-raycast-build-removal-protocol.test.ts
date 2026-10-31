import assert from 'node:assert/strict'
import * as recoveryProtocol from '../src/user-raycast-build-recovery-protocol.ts'
import { test } from 'node:test'

type RemovalRequest = { version: 2; operation: 'remove'; nonce: string; registryRoot: string; temporaryRoot: string; actorId: string; pin: unknown; milliseconds: number; limits: Readonly<Record<string, number>> }
const api = recoveryProtocol as unknown as {
  USER_RAYCAST_BUILD_REMOVAL_LIMITS: Readonly<{ depth: number; entries: number; directories: number; bytes: number; pathBytes: number }>
  snapshotUserRaycastBuildRemovalLimits(value?: unknown): Readonly<{ depth: number; entries: number; directories: number; bytes: number; pathBytes: number }>
  snapshotUserRaycastBuildRemovalRequest(value: unknown): RemovalRequest
  snapshotUserRaycastBuildRemovalResponse(value: unknown, request: RemovalRequest, pid: number): Readonly<{ version: 2; nonce: string; id: string; actorId: string; pid: number; state: 'removed' }>
  snapshotUserRaycastBuildRecoveryRequest(value: unknown): { version: 1 }
  encodeUserRaycastBuildRecoveryFrame(value: unknown): Buffer
  decodeUserRaycastBuildRecoveryFrame(frame: Buffer): unknown
}
const id = (n: number) => n.toString(16).padStart(32, '0')
const digest = (n: number) => n.toString(16).padStart(64, '0')
const identity = (n: number) => ({ dev: '1', ino: String(n), birth: '3', uid: '501', mode: '448' })
const fileIdentity = (n: number) => ({ ...identity(n), nlink: '1', size: String(n), modified: '4', changed: '5' })
const pin = () => ({ id: id(1), nonce: id(2), base: { id: id(1), namespaceDigest: digest(3), recordDigest: digest(4), root: identity(5) },
  activityDigest: digest(6), evidenceDigest: digest(7), claim: fileIdentity(8), actorDirectory: identity(9),
  files: [{ name: 'intent.json', file: fileIdentity(10) }, { name: 'started.json', file: fileIdentity(11) }, { name: 'stopped.json', file: fileIdentity(12) }] })
const removalRequest = (patch: Record<string, unknown> = {}) => ({ version: 2, operation: 'remove', nonce: id(13), registryRoot: '/tmp/private-registry',
  temporaryRoot: '/tmp/private-builds', actorId: id(14), pin: pin(), milliseconds: 30000,
  limits: { depth: 64, entries: 100000, directories: 10000, bytes: 1099511627776, pathBytes: 4096 }, ...patch })
const invalid = /Invalid build recovery worker message/u
const frame = (json: string) => {
  const body = Buffer.from(json), result = Buffer.alloc(body.length + 4)
  result.writeUInt32BE(body.length); body.copy(result, 4); return result
}

test('version two removal requests snapshot the creator-admitted actor pin', () => {
  const input = removalRequest(), result = api.snapshotUserRaycastBuildRemovalRequest(input)
  assert.equal(result.version, 2)
  assert.equal(result.operation, 'remove')
  assert.equal(result.milliseconds, 30000)
  assert.ok(Object.isFrozen(result) && Object.isFrozen(result.limits) && Object.isFrozen(result.pin))
  input.registryRoot = '/tmp/changed'; input.limits.depth = 1; input.pin.files[0]!.file.ino = '999'
  assert.equal(result.registryRoot, '/tmp/private-registry'); assert.equal(result.limits.depth, 64)
  assert.equal((result.pin as ReturnType<typeof pin>).files[0]!.file.ino, '10')
  assert.deepEqual(api.snapshotUserRaycastBuildRemovalRequest(removalRequest({ milliseconds: 1 })).milliseconds, 1)
})

test('removal limit snapshot has exact bounded fields and freezes a detached copy', () => {
  const defaults = api.snapshotUserRaycastBuildRemovalLimits()
  assert.deepEqual(defaults, api.USER_RAYCAST_BUILD_REMOVAL_LIMITS)
  assert.equal(Object.isFrozen(defaults), true)
  const values = { depth: 1, entries: 1, directories: 1, bytes: 1, pathBytes: 1 }
  assert.deepEqual(api.snapshotUserRaycastBuildRemovalLimits(values), values)
  for (const [field, max] of Object.entries({ depth: 64, entries: 100000, directories: 10000, bytes: 1099511627776, pathBytes: 4096 })) {
    for (const value of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, max + 1])
      assert.throws(() => api.snapshotUserRaycastBuildRemovalLimits({ ...values, [field]: value }), invalid, `${field}=${value}`)
  }
  assert.throws(() => api.snapshotUserRaycastBuildRemovalLimits({ ...values, extra: true }), invalid)
  assert.throws(() => api.snapshotUserRaycastBuildRemovalLimits({ ...values, depth: undefined }), invalid)
})

test('v1 read requests remain valid only in the existing contract and v2 remove is operation-specific', () => {
  const oldRequest = { version: 1, nonce: id(13), registryRoot: '/tmp/private-registry', temporaryRoot: '/tmp/private-builds',
    actorId: id(14), pin: pin(), milliseconds: 30000 }
  assert.equal(api.snapshotUserRaycastBuildRecoveryRequest(oldRequest).version, 1)
  assert.throws(() => api.snapshotUserRaycastBuildRecoveryRequest(removalRequest()), invalid)
  assert.throws(() => api.snapshotUserRaycastBuildRemovalRequest(oldRequest), invalid)
  assert.equal(api.snapshotUserRaycastBuildRemovalRequest(removalRequest()).version, 2)
})

test('removal requests reject malformed schemas, identities, correlations and bounds', () => {
  const base = removalRequest(), malformedPins = [
    { ...pin(), extra: true }, { ...pin(), id: id(99) }, { ...pin(), base: { ...pin().base, id: id(99) } },
    { ...pin(), activityDigest: 'z'.repeat(64) }, { ...pin(), evidenceDigest: '1'.repeat(63) },
    { ...pin(), claim: { ...fileIdentity(8), changed: 'x' } }, { ...pin(), actorDirectory: { ...identity(9), mode: 'x' } },
    { ...pin(), files: [{ name: 'unknown.json', file: fileIdentity(10) }] },
    { ...pin(), files: [{ name: 'started.json', file: fileIdentity(11) }, { name: 'intent.json', file: fileIdentity(10) }] },
    { ...pin(), files: Array(1) },
  ]
  const cases: Record<string, unknown>[] = [
    { version: 1 }, { version: 3 }, { operation: 'inspect' }, { nonce: 'z'.repeat(32) }, { actorId: 'bad' },
    { registryRoot: 'relative/path' }, { registryRoot: '/tmp/../outside' }, { temporaryRoot: `/tmp/${'x'.repeat(4097)}` },
    { milliseconds: 0 }, { milliseconds: 30001 }, { milliseconds: 1.5 }, { extra: true },
    ...malformedPins.map(value => ({ pin: value })),
    { limits: { ...base.limits, directories: 10001 } }, { limits: { ...base.limits, pathBytes: 0 } },
  ]
  for (const [index, patch] of cases.entries()) assert.throws(() => api.snapshotUserRaycastBuildRemovalRequest({ ...base, ...patch }), invalid, `case ${index}`)
})

test('request data accessors and sparse actor-file arrays are rejected without running getters', () => {
  let reads = 0
  const accessor = Object.defineProperty(removalRequest(), 'registryRoot', { enumerable: true, get() { reads++; return '/tmp/private-registry' } })
  assert.throws(() => api.snapshotUserRaycastBuildRemovalRequest(accessor), invalid); assert.equal(reads, 0)
  const files = pin().files
  Object.defineProperty(files, 0, { enumerable: true, configurable: true, get() { reads++; return { name: 'intent.json', file: fileIdentity(10) } } })
  assert.throws(() => api.snapshotUserRaycastBuildRemovalRequest(removalRequest({ pin: { ...pin(), files } })), invalid)
  assert.equal(reads, 0)
})

test('removal response confirms exactly the selected request, actor and expected PID', () => {
  const req = api.snapshotUserRaycastBuildRemovalRequest(removalRequest())
  const input = { version: 2, nonce: req.nonce, id: id(1), actorId: req.actorId, pid: 321, state: 'removed' }
  const response = api.snapshotUserRaycastBuildRemovalResponse(input, req, 321)
  assert.deepEqual(response, input); assert.equal(Object.isFrozen(response), true)
  input.pid = 99; assert.equal(response.pid, 321)
  for (const patch of [
    { version: 1 }, { nonce: id(99) }, { id: id(99) }, { actorId: id(99) }, { pid: 322 }, { state: 'admitted' }, { extra: true },
  ]) assert.throws(() => api.snapshotUserRaycastBuildRemovalResponse({ ...input, ...patch, pid: patch.pid ?? 321 }, req, 321), invalid)
  for (const pid of [0, -1, 1.5, Number.MAX_SAFE_INTEGER]) assert.throws(() => api.snapshotUserRaycastBuildRemovalResponse({ ...response, pid }, req, 321), invalid)
  assert.throws(() => api.snapshotUserRaycastBuildRemovalResponse(response, { ...req, nonce: id(99) }, 321), invalid)
})

test('v2 remove requests and confirmations use the existing bounded frame codec', () => {
  const req = api.snapshotUserRaycastBuildRemovalRequest(removalRequest())
  const encodedRequest = api.encodeUserRaycastBuildRecoveryFrame(req)
  assert.equal(encodedRequest.readUInt32BE(), encodedRequest.length - 4)
  assert.deepEqual(api.decodeUserRaycastBuildRecoveryFrame(encodedRequest), req)
  const response = api.snapshotUserRaycastBuildRemovalResponse({ version: 2, nonce: req.nonce, id: id(1), actorId: req.actorId,
    pid: 321, state: 'removed' }, req, 321)
  assert.deepEqual(api.decodeUserRaycastBuildRecoveryFrame(api.encodeUserRaycastBuildRecoveryFrame(response)), response)
  assert.throws(() => api.decodeUserRaycastBuildRecoveryFrame(frame('{"x": 1}')))
  assert.throws(() => api.encodeUserRaycastBuildRecoveryFrame({ payload: 'x'.repeat(70_000) }), invalid)
})

test('a correlated limited outcome preserves data and has an exact separate response schema', () => {
  const req = recoveryProtocol.snapshotUserRaycastBuildRemovalRequest(removalRequest())
  const input = { version: 2, nonce: req.nonce, id: req.pin.id, actorId: req.actorId, pid: 321, state: 'preserved', reason: 'limited' }
  const result = recoveryProtocol.snapshotUserRaycastBuildRemovalResponse(input, req, 321)
  assert.deepEqual(result, input); assert.equal(Object.isFrozen(result), true)
  for (const patch of [{ reason: 'unknown' }, { reason: undefined }, { version: 1 }, { pid: 322 }, { extra: true }, { state: 'removed' }])
    assert.throws(() => recoveryProtocol.snapshotUserRaycastBuildRemovalResponse({ ...input, ...patch }, req, 321), invalid)
  const { reason: _reason, ...missing } = input
  assert.throws(() => recoveryProtocol.snapshotUserRaycastBuildRemovalResponse(missing, req, 321), invalid)
  let reads = 0
  const getter = Object.defineProperty({ ...input }, 'reason', { enumerable: true, get() { reads++; return 'limited' } })
  assert.throws(() => recoveryProtocol.snapshotUserRaycastBuildRemovalResponse(getter, req, 321), invalid); assert.equal(reads, 0)
})
