import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  decodeUserRaycastBuildRecoveryFrame,
  encodeUserRaycastBuildRecoveryFrame,
  snapshotUserRaycastBuildRecoveryRequest,
  snapshotUserRaycastBuildRecoveryResponse,
} from '../src/user-raycast-build-recovery-protocol.ts'

const invalid = /Invalid build (?:recovery worker message|storage measurement)/u
const id = (n: number) => n.toString(16).padStart(32, '0')
const digest = (n: number) => n.toString(16).padStart(64, '0')
const identity = (n: number) => ({ dev: '1', ino: String(n), birth: '3', uid: '501', mode: '448' })
const fileIdentity = (n: number) => ({ ...identity(n), nlink: '1', size: String(n), modified: '4', changed: '5' })
const pin = () => ({
  id: id(1), nonce: id(2),
  base: { id: id(1), namespaceDigest: digest(3), recordDigest: digest(4), root: identity(5) },
  activityDigest: digest(6), evidenceDigest: digest(7), claim: fileIdentity(8), actorDirectory: identity(9),
  files: [
    { name: 'intent.json', file: fileIdentity(10) },
    { name: 'started.json', file: fileIdentity(11) },
  ],
})
const request = (patch: Record<string, unknown> = {}) => ({ version: 1, nonce: id(12), registryRoot: '/tmp/private-registry',
  temporaryRoot: '/tmp/private-builds', actorId: id(13), pin: pin(), milliseconds: 30000, ...patch })
const framed = (json: string) => {
  const body = Buffer.from(json), result = Buffer.alloc(body.length + 4)
  result.writeUInt32BE(body.length); body.copy(result, 4); return result
}

test('request snapshots validate and deeply freeze an admission pin', () => {
  const input = request(), copy = snapshotUserRaycastBuildRecoveryRequest(input)
  assert.equal(copy.version, 1)
  assert.equal(copy.nonce, id(12))
  assert.equal(copy.milliseconds, 30000)
  assert.ok(Object.isFrozen(copy) && Object.isFrozen(copy.pin) && Object.isFrozen(copy.pin.base)
    && Object.isFrozen(copy.pin.base.root) && Object.isFrozen(copy.pin.claim) && Object.isFrozen(copy.pin.actorDirectory)
    && Object.isFrozen(copy.pin.files) && copy.pin.files.every(row => Object.isFrozen(row) && Object.isFrozen(row.file)))
  input.registryRoot = '/tmp/changed'
  input.pin.files[0]!.file.ino = '999'
  assert.equal(copy.registryRoot, '/tmp/private-registry')
  assert.equal(copy.pin.files[0]!.file.ino, '10')
  assert.deepEqual(snapshotUserRaycastBuildRecoveryRequest(request({ milliseconds: 1 })).milliseconds, 1)
})

test('request rejects malformed roots, correlation fields, identities, and exact schemas', () => {
  const base = request()
  const malformedPins = [
    { ...pin(), extra: true },
    { ...pin(), id: id(99) },
    { ...pin(), activityDigest: 'G'.repeat(64) },
    { ...pin(), claim: { ...fileIdentity(8), size: '8x' } },
    { ...pin(), actorDirectory: { ...identity(9), nlink: '1' } },
    { ...pin(), files: [{ name: 'unknown.json', file: fileIdentity(10) }] },
    { ...pin(), files: [{ name: 'started.json', file: fileIdentity(11) }, { name: 'intent.json', file: fileIdentity(10) }] },
    { ...pin(), files: Array(1) },
    { ...pin(), files: Array.from({ length: 5 }, (_, index) => ({ name: ['intent.json', 'started.json', 'stopped.json', 'not-started.json', 'intent.json'][index], file: fileIdentity(index + 1) })) },
  ]
  for (const [index, patch] of [
    { version: 2 }, { nonce: 'x'.repeat(32) }, { actorId: 'bad' }, { registryRoot: 'relative/path' },
    { registryRoot: '/tmp/../outside' }, { temporaryRoot: `/tmp/${'x'.repeat(4097)}` }, { milliseconds: 0 },
    { milliseconds: 30001 }, { milliseconds: 1.5 }, { unexpected: true },
    ...malformedPins.map(value => ({ pin: value })),
    { pin: { ...pin(), base: { ...pin().base, id: id(99) } } },
    { pin: { ...pin(), files: [{ name: 'intent.json', file: { ...fileIdentity(1), changed: 'x' } }] } },
  ].entries()) assert.throws(() => snapshotUserRaycastBuildRecoveryRequest({ ...base, ...patch }), invalid, `invalid request case ${index}`)
})

test('request validators reject accessors without evaluating them and reject unsafe arrays', () => {
  let reads = 0
  const accessor = Object.defineProperty(request(), 'registryRoot', { enumerable: true, get() { reads++; return '/tmp/private-registry' } })
  assert.throws(() => snapshotUserRaycastBuildRecoveryRequest(accessor), invalid)
  assert.equal(reads, 0)

  const nested = pin(), files = nested.files
  Object.defineProperty(files, 0, { enumerable: true, configurable: true, get() { reads++; return { name: 'intent.json', file: fileIdentity(10) } } })
  assert.throws(() => snapshotUserRaycastBuildRecoveryRequest(request({ pin: nested })), invalid)
  assert.equal(reads, 0)

  const mutatingLength = [
    { name: 'intent.json', file: fileIdentity(10) },
    { name: 'started.json', file: fileIdentity(11) },
  ]
  Object.defineProperty(mutatingLength, 0, { enumerable: true, configurable: true, get() { mutatingLength.length = 0; return { name: 'intent.json', file: fileIdentity(10) } } })
  assert.throws(() => snapshotUserRaycastBuildRecoveryRequest(request({ pin: { ...pin(), files: mutatingLength } })), invalid)
})

test('responses are tied to the exact request owner, actor, and expected PID', () => {
  const req = snapshotUserRaycastBuildRecoveryRequest(request())
  const source = { version: 1, nonce: req.nonce, id: req.pin.id, actorId: req.actorId, pid: 321, state: 'admitted' }
  const copy = snapshotUserRaycastBuildRecoveryResponse(source, req, 321)
  assert.deepEqual(copy, source)
  assert.ok(Object.isFrozen(copy))
  source.pid = 123
  assert.equal(copy.pid, 321)
  for (const patch of [
    { version: 2 }, { nonce: id(99) }, { id: id(99) }, { actorId: id(99) }, { pid: 322 }, { state: 'running' }, { extra: true },
  ]) assert.throws(() => snapshotUserRaycastBuildRecoveryResponse({ ...source, ...patch, pid: patch.pid ?? 321 }, req, 321), invalid)
  for (const pid of [0, -1, 1.5, Number.MAX_SAFE_INTEGER]) assert.throws(() => snapshotUserRaycastBuildRecoveryResponse({ ...copy, pid }, req, 321), invalid)
  assert.throws(() => snapshotUserRaycastBuildRecoveryResponse({ ...copy, pid: 321 }, { ...req, nonce: id(99) }, 321), invalid)
})

test('request and response frames use bounded length-prefixed canonical JSON', () => {
  const req = snapshotUserRaycastBuildRecoveryRequest(request()), encoded = encodeUserRaycastBuildRecoveryFrame(req)
  assert.equal(encoded.readUInt32BE(), encoded.length - 4)
  assert.deepEqual(decodeUserRaycastBuildRecoveryFrame(encoded), req)
  const response = snapshotUserRaycastBuildRecoveryResponse({ version: 1, nonce: req.nonce, id: req.pin.id,
    actorId: req.actorId, pid: 321, state: 'admitted' }, req, 321)
  assert.deepEqual(decodeUserRaycastBuildRecoveryFrame(encodeUserRaycastBuildRecoveryFrame(response)), response)
  for (const value of [Buffer.alloc(0), Buffer.from([0, 0, 0]), encoded.subarray(0, -1), Buffer.concat([encoded, encoded])])
    assert.throws(() => decodeUserRaycastBuildRecoveryFrame(value), invalid)
  assert.throws(() => decodeUserRaycastBuildRecoveryFrame(framed('{"x": 1}')), invalid)
  assert.throws(() => decodeUserRaycastBuildRecoveryFrame(framed('{broken')))
  assert.throws(() => encodeUserRaycastBuildRecoveryFrame({ value: 'x'.repeat(70_000) }), invalid)
  assert.throws(() => decodeUserRaycastBuildRecoveryFrame(Buffer.alloc(65_537)), invalid)
})
