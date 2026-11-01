import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { encodeSnapshotCheckpoint } from './saved-menu-snapshot-progress.mjs'
import { createSnapshotProgressServer } from './saved-menu-worker-progress.mjs'

test('worker progress is persisted before its request is acknowledged', () => {
  const directory = '/progress-root'
  const identity = {
    phase: 'comparison',
    childPid: 101,
    parentPid: 100,
    ownerSha256: 'a'.repeat(64),
    rootDev: '1',
    rootIno: '2',
    rootUid: '501',
    channelId: 'b'.repeat(64),
  }
  const request = {
    schemaVersion: 1,
    type: 'snapshot-progress-request',
    ...identity,
    requestSequence: 0,
    stage: 'before-case',
    metadata: { comparator: 'current-node', round: 0 },
  }
  const requestSha256 = createHash('sha256')
    .update(JSON.stringify(request) + '\n')
    .digest('hex')
  const expectedMetadata = {
    comparator: 'current-node',
    round: 0,
    workerRequestSequence: 0,
    workerRequestSha256: requestSha256,
    workerChannelId: identity.channelId,
    workerChildPid: 101,
  }
  const writerCalls = []
  const events = []
  let checkpointBytes
  let checkpointSha256

  const server = createSnapshotProgressServer({
    identity,
    directory,
    writeCheckpoint(stage, metadata) {
      writerCalls.push({ stage, metadata })
      events.push('persist')
      const bytes = encodeSnapshotCheckpoint({
        sequence: 9,
        stage,
        ownerSha256: identity.ownerSha256,
        metadata,
      })
      checkpointBytes = bytes.length
      checkpointSha256 = createHash('sha256').update(bytes).digest('hex')
      return Object.freeze({
        path: '/progress-root/snapshot-progress-009.json',
        sequence: 9,
        bytes: checkpointBytes,
        sha256: checkpointSha256,
      })
    },
  })

  const acknowledgement = server.receive(request)
  events.push('ack')

  assert.equal(writerCalls.length, 1)
  assert.equal(writerCalls[0].stage, 'worker-before-case')
  assert.deepEqual(writerCalls[0].metadata, expectedMetadata)
  assert.deepEqual(events, ['persist', 'ack'])
  assert.equal(Object.isFrozen(acknowledgement), true)
  assert.deepEqual(acknowledgement, Object.freeze({
    schemaVersion: 1,
    type: 'snapshot-progress-ack',
    ...identity,
    requestSequence: 0,
    requestSha256,
    checkpointSequence: 9,
    checkpointBytes,
    checkpointSha256,
  }))
})

const wireIdentity = () => ({
  phase: 'comparison', childPid: 101, parentPid: 100, ownerSha256: 'a'.repeat(64),
  rootDev: '1', rootIno: '2', rootUid: '501', channelId: 'b'.repeat(64),
})
const packet = (identity, requestSequence = 0, stage = 'before-case', metadata = { comparator: 'current-node', round: 0 }) => ({
  schemaVersion: 1, type: 'snapshot-progress-request', ...identity, requestSequence, stage, metadata,
})
const checkpointReceipt = (stage, metadata, sequence) => {
  const bytes = encodeSnapshotCheckpoint({ sequence, stage, ownerSha256: 'a'.repeat(64), metadata })
  return Object.freeze({ path: '/progress-root/snapshot-progress-' + String(sequence).padStart(3, '0') + '.json',
    sequence, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') })
}
function serverHarness(write, identity = wireIdentity()) {
  const calls = []
  let sequence = 0
  const server = createSnapshotProgressServer({ identity, directory: '/progress-root',
    writeCheckpoint(stage, metadata) {
      calls.push({ stage, metadata })
      return write ? write(stage, metadata, sequence++) : checkpointReceipt(stage, metadata, sequence++)
    } })
  return { server, calls, identity }
}
function refusesBeforeWrite(value, label = '') {
  const h = serverHarness()
  assert.throws(() => h.server.receive(value), TypeError, label)
  assert.equal(h.calls.length, 0, label)
}
test('invalid envelope fields never reach the persistence port', () => {
  const good = packet(wireIdentity())
  const missing = { ...good }; delete missing.stage
  const nonData = { ...good }; Object.defineProperty(nonData, 'stage', { get() { throw new Error('Foreign getter ran') }, enumerable: true })
  const symbol = { ...good, [Symbol('extra')]: true }
  for (const [label, value] of [
    ['wrong type', { ...good, type: 'snapshot-progress-ack' }], ['wrong schema', { ...good, schemaVersion: 2 }],
    ['extra success field', { ...good, successClaim: true }], ['missing stage', missing], ['symbol field', symbol],
    ['accessor field', nonData], ['array', []], ['custom prototype', Object.assign(Object.create({}), good)],
  ]) refusesBeforeWrite(value, label)
})
test('every channel identity field must match its captured value', () => {
  const good = packet(wireIdentity())
  for (const [key, value] of Object.entries({ phase: 'other', childPid: 102, parentPid: 99, ownerSha256: 'c'.repeat(64),
    rootDev: '3', rootIno: '4', rootUid: '502', channelId: 'd'.repeat(64) })) {
    refusesBeforeWrite({ ...good, [key]: value }, key)
  }
})
test('request sequence is contiguous and cannot be replayed', () => {
  refusesBeforeWrite(packet(wireIdentity(), 1), 'first request must be zero')
  const h = serverHarness()
  h.server.receive(packet(h.identity, 0))
  assert.throws(() => h.server.receive(packet(h.identity, 0)), TypeError)
  assert.equal(h.calls.length, 1)
})
test('canonical field ordering binds the same request digest', () => {
  const a = serverHarness(), b = serverHarness()
  const original = packet(a.identity)
  const reversed = Object.fromEntries(Object.entries(packet(b.identity, 0, 'before-case', { round: 0, comparator: 'current-node' })).reverse())
  const x = a.server.receive(original), y = b.server.receive(reversed)
  assert.equal(x.requestSha256, y.requestSha256)
  assert.equal(x.checkpointSha256, y.checkpointSha256)
})
test('metadata is bounded scalar own data with reserved provenance fields', () => {
  const good = packet(wireIdentity())
  const values = [
    ['nested object', { value: {} }], ['array', { value: [] }], ['function', { value() {} }],
    ['bigint', { value: 1n }], ['nonfinite', { value: Infinity }], ['unsafe number', { value: Number.MAX_SAFE_INTEGER + 1 }],
    ['byte length', { value: '界'.repeat(1366) }], ['bad key', { _bad: 1 }],
    ['too many fields', Object.fromEntries(Array.from({ length: 45 }, (_, i) => ['f' + i, i]))],
    ['reserved sequence', { workerRequestSequence: 0 }], ['reserved digest', { workerRequestSha256: 'a'.repeat(64) }],
    ['reserved channel', { workerChannelId: 'b'.repeat(64) }], ['reserved pid', { workerChildPid: 101 }],
    ['custom prototype', Object.assign(Object.create({ inherited: 1 }), { value: 1 })],
    ['escaped checkpoint bound', Object.fromEntries(Array.from({ length: 44 }, (_, i) => ['f' + i, '\0'.repeat(4096)]))],
  ]
  for (const [label, metadata] of values) refusesBeforeWrite({ ...good, metadata }, label)
})
test('message and metadata hooks cannot execute during rejection', () => {
  for (const kind of ['packet-proxy', 'metadata-proxy', 'metadata-getter', 'toJSON']) {
    let hooks = 0
    const value = packet(wireIdentity())
    const trap = () => { hooks++; throw new Error('Foreign hook ran') }
    let input = value
    if (kind === 'packet-proxy') input = new Proxy(value, { get: trap, ownKeys: trap, getPrototypeOf: trap })
    if (kind === 'metadata-proxy') value.metadata = new Proxy({}, { get: trap, ownKeys: trap, getPrototypeOf: trap })
    if (kind === 'metadata-getter') Object.defineProperty(value.metadata, 'value', { get: trap, enumerable: true })
    if (kind === 'toJSON') value.metadata.toJSON = trap
    refusesBeforeWrite(input, kind)
    assert.equal(hooks, 0, kind)
  }
})
test('safe null-prototype records and maximum stage length are accepted', () => {
  const h = serverHarness()
  const value = Object.assign(Object.create(null), packet(h.identity, 0, 's'.repeat(73), Object.assign(Object.create(null), { value: null })))
  const result = h.server.receive(value)
  assert.equal(result.requestSequence, 0)
  assert.equal(h.calls.length, 1)
  assert.equal(h.calls[0].stage.length, 80)
  for (const stage of ['', 's'.repeat(74), 'Before-Case', '../before', 'before\ncase']) refusesBeforeWrite(packet(wireIdentity(), 0, stage), stage)
})
test('only a correctly bound synchronous writer receipt can be acknowledged', () => {
  const mutations = [
    ['foreign path', r => ({ ...r, path: '/elsewhere/progress.json' })],
    ['extra field', r => ({ ...r, complete: true })], ['bad sequence', r => ({ ...r, sequence: 128 })],
    ['wrong byte count', r => ({ ...r, bytes: r.bytes + 1 })], ['wrong digest', r => ({ ...r, sha256: 'e'.repeat(64) })],
    ['promise', r => Promise.resolve(r)],
    ['accessor', r => { const v = { ...r }; Object.defineProperty(v, 'sha256', { get() { throw new Error('Receipt getter ran') }, enumerable: true }); return v }],
  ]
  for (const [label, change] of mutations) {
    const h = serverHarness((stage, metadata, sequence) => change(checkpointReceipt(stage, metadata, sequence)))
    assert.throws(() => h.server.receive(packet(h.identity)), TypeError, label)
    assert.equal(h.calls.length, 1, label)
  }
})
test('global checkpoint receipt sequence may skip but cannot repeat', () => {
  const h = serverHarness((stage, metadata) => checkpointReceipt(stage, metadata, 9))
  assert.equal(h.server.receive(packet(h.identity, 0)).checkpointSequence, 9)
  assert.throws(() => h.server.receive(packet(h.identity, 1)), TypeError)
  assert.equal(h.calls.length, 2)
})
test('the 128 request bound refuses before a 129th persistence call', () => {
  const h = serverHarness()
  for (let sequence = 0; sequence < 128; sequence++) {
    const ack = h.server.receive(packet(h.identity, sequence))
    assert.equal(ack.requestSequence, sequence)
  }
  assert.throws(() => h.server.receive(packet(h.identity, 128)), TypeError)
  assert.equal(h.calls.length, 128)
})
test('a falsey writer failure remains sticky without another write', () => {
  const h = serverHarness(() => { throw 0 })
  assert.throws(() => h.server.receive(packet(h.identity)), error => error === 0)
  assert.equal(h.calls.length, 1)
  assert.throws(() => h.server.receive(packet(h.identity)), error => error instanceof Error && error.cause === 0)
  assert.equal(h.calls.length, 1)
})
test('a rejected request poisons the channel before another write', () => {
  const h = serverHarness()
  let original
  try { h.server.receive(packet(h.identity, 5)) } catch (error) { original = error }
  assert.ok(original instanceof TypeError)
  assert.throws(() => h.server.receive(packet(h.identity)), error => error instanceof Error && error.cause === original)
  assert.equal(h.calls.length, 0)
})
test('reentrant requests cannot produce an outer acknowledgement', () => {
  let h, nestedError
  h = serverHarness((stage, metadata, sequence) => {
    if (sequence === 0) { try { h.server.receive(packet(h.identity, 1)) } catch (error) { nestedError = error } }
    return checkpointReceipt(stage, metadata, sequence)
  })
  assert.throws(() => h.server.receive(packet(h.identity)), TypeError)
  assert.ok(nestedError instanceof TypeError)
  assert.equal(h.calls.length, 1)
})
test('server configuration is captured and validates data without foreign hooks', () => {
  const h = serverHarness()
  const good = packet(wireIdentity())
  h.identity.childPid = 999
  const ack = h.server.receive(good)
  assert.equal(ack.childPid, 101)
  for (const identity of [
    { ...wireIdentity(), rootDev: '01' }, { ...wireIdentity(), rootIno: '18446744073709551616' },
    { ...wireIdentity(), childPid: 100 }, { ...wireIdentity(), channelId: 'x' }, { ...wireIdentity(), phase: '../bad' },
  ]) assert.throws(() => createSnapshotProgressServer({ identity, directory: '/progress-root', writeCheckpoint() {} }), TypeError)
  for (const directory of ['relative', '/progress-root/', '/a/../b', '/bad\0path']) {
    assert.throws(() => createSnapshotProgressServer({ identity: wireIdentity(), directory, writeCheckpoint() {} }), TypeError)
  }
  let hooks = 0
  const options = { identity: wireIdentity(), directory: '/progress-root' }
  Object.defineProperty(options, 'writeCheckpoint', { get() { hooks++; throw new Error('Configuration getter ran') }, enumerable: true })
  assert.throws(() => createSnapshotProgressServer(options), TypeError)
  assert.equal(hooks, 0)
})
