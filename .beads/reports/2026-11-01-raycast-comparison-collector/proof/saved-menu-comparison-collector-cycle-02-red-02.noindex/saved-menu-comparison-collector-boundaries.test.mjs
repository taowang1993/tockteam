import assert from 'node:assert/strict'
import fs from 'node:fs'
import { basename, resolve } from 'node:path'
import { test } from 'node:test'
import { createSnapshotProgress } from './saved-menu-snapshot-progress-writer.mjs'
import { createSnapshotProgressServer } from './saved-menu-worker-progress.mjs'
import { readSnapshotCheckpoint } from './saved-menu-snapshot-custody-collect.mjs'
import { runComparisonWorkerEvidence } from './saved-menu-comparison-worker.mjs'
import { collectComparisonWorkerCheckpoints } from './saved-menu-comparison-collector.mjs'
import { withComparisonCollectorFixture, seedComparisonCollectorOwner, comparisonCollectorIdentityFor } from './saved-menu-comparison-collector-fixture.mjs'

const controls = Object.freeze({ matrixFinished: false, sourceIntegrity: false, fixtureIntegrity: false,
  resourcesPassed: false, actorsStopped: false, fixtureRemoved: false, resultSaved: false })
const identityFields = ['phase', 'childPid', 'parentPid', 'ownerSha256', 'rootDev', 'rootIno', 'rootUid', 'channelId']
const controlFields = ['matrixFinished', 'sourceIntegrity', 'fixtureIntegrity', 'resourcesPassed', 'actorsStopped', 'fixtureRemoved', 'resultSaved']
const fileIdentityFields = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs']
const ownKeys = value => Reflect.ownKeys(value)
const copyReads = reads => reads.map(({ receipt, identity }) => ({ receipt: { ...receipt }, identity: { ...identity } }))
const makeInput = (context, identity, reads, overrides = {}) => ({ identity: { ...identity }, directory: context.root,
  directoryIdentity: { ...context.owner }, expectedButtons: 9, reads: copyReads(reads), controls: { ...controls }, ...overrides })
const expectTypeError = call => assert.throws(call, TypeError)

async function withEvidenceFixture(t, label, body) {
  await withComparisonCollectorFixture(t, label, async context => {
    const ownerSha256 = seedComparisonCollectorOwner(context)
    const identity = comparisonCollectorIdentityFor(context, ownerSha256)
    const writer = createSnapshotProgress({ directory: context.root, rootIdentity: context.owner, ownerSha256 })
    const reads = [], transcript = []
    const server = createSnapshotProgressServer({ identity, directory: context.root, writeCheckpoint(stage, metadata) {
      const receipt = writer.write(stage, metadata), selected = readSnapshotCheckpoint(receipt.path)
      assert.equal(selected.bytes, receipt.bytes); assert.equal(selected.sha256, receipt.sha256)
      reads.push(Object.freeze({ receipt, identity: Object.freeze({ ...selected.identity }) }))
      transcript.push({ stage, metadata })
      context.captureKnown()
      return receipt
    } })
    const record = context.createClient(identity)
    const workerResult = await runComparisonWorkerEvidence({
      expectedButtons: 9,
      runParity: () => undefined,
      runCase: ({ round, comparator }) => ({ round, comparator, wallMs: 1, maxEventLoopGapMs: 1,
        restoredButtons: 9, closedControllers: 9, runtimeCalls: 0,
        nativeCallMs: comparator === 'batched-native-four' ? [1, 1] : [] }),
      request(stage, metadata) {
        const pending = record.start(stage, metadata), index = record.sent.length - 1
        const acknowledgement = server.receive(record.sent[index])
        record.client.receive(acknowledgement)
        record.callbacks[index](null)
        return pending
      },
    })
    assert.deepEqual(workerResult, { completedCases: 9, workerFinished: true })
    assert.equal(reads.length, 19)
    const cleanup = context.captureKnown()
    assert.ok(cleanup.totals.bytes <= 65536)
    assert.deepEqual(await record.client.drain(), { requestsAcknowledged: 19, lastCheckpointSequence: 18 })
    assert.ok(record.callbackCalls.every(count => count === 1))
    record.retiredVerified = true
    const rows = transcript.filter(row => row.stage === 'worker-after-case').map(row => JSON.parse(row.metadata.rowJson))
    assert.equal(rows.length, 9)
    for (let i = 0; i < 9; i++) {
      assert.equal(rows[i].round, Math.floor(i / 3))
      assert.equal(rows[i].comparator, ['current-node', 'batched-node', 'batched-native-four'][(Math.floor(i / 3) + (i % 3)) % 3])
    }
    const witnessEvents = context.witness.snapshot().mutationEvents
    await body({ context, identity, reads, rows, witnessEvents })
  })
}

function assertNoBuffers(value, seen = new Set()) {
  assert.equal(Buffer.isBuffer(value), false)
  if (!value || typeof value !== 'object' || seen.has(value)) return
  seen.add(value)
  for (const key of Reflect.ownKeys(value)) assertNoBuffers(value[key], seen)
}
function nullProtoCopy(value) {
  if (Array.isArray(value)) {
    const result = value.map(nullProtoCopy)
    Object.setPrototypeOf(result, null)
    return result
  }
  if (value && typeof value === 'object') {
    const result = Object.create(null)
    for (const key of Object.keys(value)) result[key] = nullProtoCopy(value[key])
    return result
  }
  return value
}
function assertUnevaluated(result, rows, files) {
  assert.equal(result.completedCases, rows)
  assert.equal(result.workerFinished, files === 19)
  assert.equal(result.rows.length, rows)
  assert.equal(result.files.length, files)
  assert.equal(result.assessment.evaluated, false)
  assert.equal(result.assessment.materialGain, null)
}

test('valid full transcript returns frozen copied rows, original receipts, and unchanged file identities', async t => {
  await withEvidenceFixture(t, 'collector-valid-full-transcript', async ({ context, identity, reads, rows, witnessEvents }) => {
    const originalOwner = { ...context.owner }
    const supplied = makeInput(context, identity, reads)
    const expectedFiles = copyReads(reads)
    const result = collectComparisonWorkerCheckpoints(supplied)
    assert.deepEqual(ownKeys(result).sort(), ['assessment', 'completedCases', 'files', 'rows', 'workerFinished'].sort())
    assert.equal(result.completedCases, 9); assert.equal(result.workerFinished, true)
    assert.deepEqual(result.rows, rows)
    assert.equal(result.files.length, 19)
    assert.deepEqual(result.files, expectedFiles)
    assert.ok(Object.isFrozen(result)); assert.ok(Object.isFrozen(result.rows)); assert.ok(Object.isFrozen(result.files))
    for (const row of result.rows) { assert.ok(Object.isFrozen(row)); assert.ok(Object.isFrozen(row.nativeCallMs)) }
    for (const file of result.files) {
      assert.ok(Object.isFrozen(file)); assert.ok(Object.isFrozen(file.receipt)); assert.ok(Object.isFrozen(file.identity))
      assert.deepEqual(ownKeys(file.receipt).sort(), ['path', 'sequence', 'bytes', 'sha256'].sort())
      assert.deepEqual(ownKeys(file.identity).sort(), [...fileIdentityFields].sort())
      assert.equal(file.receipt.sequence, result.files.indexOf(file))
      assert.ok(file.receipt.path.startsWith(context.root + '/')); assert.equal(resolve(file.receipt.path), file.receipt.path)
      assert.match(basename(file.receipt.path), /^snapshot-progress-[0-9]{3}\.json$/u)
      assert.equal(file.identity.uid, String(process.getuid()))
      assert.equal(Number(file.identity.mode) & 0o777, 0o600)
      assert.equal(file.identity.size, String(file.receipt.bytes))
      for (const field of fileIdentityFields) assert.match(file.identity[field], /^(?:0|[1-9][0-9]{0,29})$/u)
    }
    assertNoBuffers(result)
    supplied.reads[0].receipt.path = context.root + '/mutated-after-call.json'
    supplied.reads[0].identity.ino = '0'
    supplied.identity.ownerSha256 = '0'.repeat(64)
    assert.deepEqual(result.files, expectedFiles)
    assert.deepEqual(result.rows, rows)
    assert.equal(context.witness.snapshot().mutationEvents, witnessEvents)
    assert.equal(context.witness.snapshot().openDescriptors, 0)
    assert.equal(context.witness.snapshot().openFileHandles, 0)
    assert.equal(context.witness.snapshot().pendingOperations, 0)
    assert.equal(result.assessment.evaluated, false); assert.equal(result.assessment.materialGain, null)
    assert.deepEqual(context.owner, originalOwner)
  })
})

test('all valid transcript prefixes remain unevaluated and finish only at the final record', async t => {
  await withEvidenceFixture(t, 'collector-valid-prefixes', async ({ context, identity, reads, rows, witnessEvents }) => {
    for (let count = 0; count <= 19; count++) {
      const completed = Math.floor(count / 2)
      const result = collectComparisonWorkerCheckpoints(makeInput(context, identity, reads.slice(0, count)))
      assertUnevaluated(result, completed, count)
      assert.deepEqual(result.rows, rows.slice(0, completed))
    }
    assert.equal(context.witness.snapshot().mutationEvents, witnessEvents)
  })
})

test('six-field config, eight-field identity, five-field directory pin, and controls reject malformed own-data shapes', async t => {
  await withEvidenceFixture(t, 'collector-own-data-config', async ({ context, identity, reads }) => {
    const originalOwner = { ...context.owner }
    const base = makeInput(context, identity, reads)
    for (const field of ['identity', 'directory', 'directoryIdentity', 'expectedButtons', 'reads', 'controls']) {
      const missing = { ...base }; delete missing[field]
      expectTypeError(() => collectComparisonWorkerCheckpoints(missing))
    }
    expectTypeError(() => collectComparisonWorkerCheckpoints({ ...base, extra: false }))
    const symbolConfig = { ...base }; symbolConfig[Symbol('extra')] = false
    expectTypeError(() => collectComparisonWorkerCheckpoints(symbolConfig))
    let getterCalls = 0
    const accessorConfig = { ...base }
    Object.defineProperty(accessorConfig, 'identity', { enumerable: true, get() { getterCalls++; throw new Error('getter ran') } })
    expectTypeError(() => collectComparisonWorkerCheckpoints(accessorConfig)); assert.equal(getterCalls, 0)
    const protoConfig = Object.assign(Object.create({ inherited: true }), base)
    expectTypeError(() => collectComparisonWorkerCheckpoints(protoConfig))
    let proxyTraps = 0
    const proxyConfig = new Proxy(base, { ownKeys() { proxyTraps++; throw new Error('ownKeys trap') }, get() { proxyTraps++; throw new Error('get trap') } })
    expectTypeError(() => collectComparisonWorkerCheckpoints(proxyConfig)); assert.equal(proxyTraps, 0)

    for (const field of identityFields) {
      const badIdentity = { ...identity }; delete badIdentity[field]
      expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { identity: badIdentity })))
    }
    const extraIdentity = { ...identity, extra: 1 }
    expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { identity: extraIdentity })))
    for (const field of controlFields) {
      const badControls = { ...controls, [field]: 0 }
      expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { controls: badControls })))
    }
    const extraControls = { ...controls, extra: false }
    expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { controls: extraControls })))
    const missingPin = { ...context.owner }; delete missingPin.mode
    expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { directoryIdentity: missingPin })))
    const extraPin = { ...context.owner, extra: false }
    expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { directoryIdentity: extraPin })))
    assert.deepEqual(context.owner, originalOwner)
  })
})

test('identity bindings and root pins reject wrong types, mismatches, accessors, and proxies without traps', async t => {
  await withEvidenceFixture(t, 'collector-identity-pins', async ({ context, identity, reads }) => {
    const originalOwner = { ...context.owner }
    const changes = [
      ['phase', 'other'], ['childPid', '101'], ['parentPid', NaN], ['ownerSha256', 'x'],
      ['rootDev', '00'], ['rootIno', '0'], ['rootUid', 'x'], ['channelId', 'f'.repeat(64)],
    ]
    for (const [field, value] of changes) {
      const badIdentity = { ...identity, [field]: value }
      expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { identity: badIdentity })))
    }
    for (const field of ['path', 'dev', 'ino', 'uid', 'mode']) {
      const badPin = { ...context.owner, [field]: field === 'path' ? context.root + '/other' : context.owner[field] + 1 }
      expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { directoryIdentity: badPin })))
    }
    const badRoot = { ...context.owner, path: context.root + '/other' }
    expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { directoryIdentity: badRoot })))
    expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { directory: context.root + '/other' })))
    let calls = 0
    const accessorIdentity = { ...identity }
    Object.defineProperty(accessorIdentity, 'rootDev', { enumerable: true, get() { calls++; return identity.rootDev } })
    expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { identity: accessorIdentity })))
    const proxyIdentity = new Proxy({ ...identity }, { ownKeys() { calls++; throw new Error('identity proxy trap') } })
    expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { identity: proxyIdentity })))
    const proxyPin = new Proxy({ ...context.owner }, { getOwnPropertyDescriptor() { calls++; throw new Error('pin proxy trap') } })
    expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { directoryIdentity: proxyPin })))
    assert.equal(calls, 0)
    assert.deepEqual(context.owner, originalOwner)
  })
})

test('dense own read arrays and records reject holes, accessors, proxies, and extra keys but allow null prototypes', async t => {
  await withEvidenceFixture(t, 'collector-read-own-data', async ({ context, identity, reads }) => {
    const sparse = copyReads(reads); delete sparse[4]
    expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { reads: sparse })))
    const extraArray = copyReads(reads); extraArray.extra = true
    expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { reads: extraArray })))
    let traps = 0
    const proxyReads = new Proxy(copyReads(reads), { ownKeys() { traps++; throw new Error('array trap') } })
    expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { reads: proxyReads })))
    const accessorReads = copyReads(reads)
    Object.defineProperty(accessorReads[0], 'receipt', { enumerable: true, get() { traps++; throw new Error('record getter') } })
    expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { reads: accessorReads })))
    const extraRecord = copyReads(reads); extraRecord[0].extra = true
    expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { reads: extraRecord })))
    const proxyRecord = copyReads(reads)
    proxyRecord[0] = new Proxy(proxyRecord[0], { get() { traps++; throw new Error('record proxy') } })
    expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { reads: proxyRecord })))
    assert.equal(traps, 0)
    const safe = nullProtoCopy(makeInput(context, identity, reads))
    const result = collectComparisonWorkerCheckpoints(safe)
    assert.equal(result.completedCases, 9); assert.equal(result.workerFinished, true)
    assert.equal(result.rows.length, 9); assert.equal(result.files.length, 19)
    assert.equal(result.assessment.evaluated, false); assert.equal(result.assessment.materialGain, null)
  })
})

test('expected button bounds and all seven false-control boolean types are enforced', async t => {
  await withEvidenceFixture(t, 'collector-bounds-and-controls', async ({ context, identity, reads }) => {
    for (const expectedButtons of [0, 65, '9', NaN, Infinity, null]) {
      expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { expectedButtons })))
    }
    for (const field of controlFields) {
      for (const value of [0, 1, 'false', null, undefined]) {
        const badControls = { ...controls, [field]: value }
        expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { controls: badControls })))
      }
    }
  })
})

test('checkpoint receipts require four canonical fields, bounded bytes, safe paths, and increasing sequences', async t => {
  await withEvidenceFixture(t, 'collector-receipt-shape', async ({ context, identity, reads }) => {
    const alter = fn => { const inputReads = copyReads(reads); fn(inputReads); expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { reads: inputReads }))) }
    alter(inputReads => { inputReads[0].receipt.path = inputReads[0].receipt.path.replace(context.root + '/', context.root + '/./') })
    alter(inputReads => { inputReads[0].receipt.path = context.root + '/wrong-name.json' })
    alter(inputReads => { inputReads[0].receipt.sequence = -1 })
    alter(inputReads => { inputReads[0].receipt.sequence = 128 })
    alter(inputReads => { inputReads[1].receipt.sequence = inputReads[0].receipt.sequence })
    alter(inputReads => { inputReads[0].receipt.bytes = 0 })
    alter(inputReads => { inputReads[0].receipt.bytes = 512 * 1024 + 1 })
    alter(inputReads => { inputReads[0].receipt.sha256 = 'x' })
    alter(inputReads => { inputReads[0].receipt.sha256 = 'f'.repeat(64) })
    alter(inputReads => { inputReads[0].receipt.extra = true })
    let getterCalls = 0
    const accessorReads = copyReads(reads)
    Object.defineProperty(accessorReads[0].receipt, 'sequence', { enumerable: true, get() { getterCalls++; return 0 } })
    expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { reads: accessorReads })))
    assert.equal(getterCalls, 0)
    const overCap = copyReads(reads).concat(copyReads(reads).slice(0, 1))
    expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { reads: overCap })))
  })
})

test('original full-seven file pins require canonical decimal strings, owner uid, and private file mode', async t => {
  await withEvidenceFixture(t, 'collector-original-file-pins', async ({ context, identity, reads }) => {
    for (const field of fileIdentityFields) {
      const altered = copyReads(reads)
      altered[0].identity[field] = field === 'mtimeNs' || field === 'ctimeNs' ? '01' : '0'
      expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { reads: altered })))
    }
    for (const value of [1, '01', '-1', '', 'x']) {
      const altered = copyReads(reads); altered[0].identity.ino = value
      expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { reads: altered })))
    }
    let calls = 0
    const altered = copyReads(reads)
    Object.defineProperty(altered[0].identity, 'mtimeNs', { enumerable: true, get() { calls++; return reads[0].identity.mtimeNs } })
    expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { reads: altered })))
    assert.equal(calls, 0)
  })
})

test('all input records validate before the collector attempts its first file read', async t => {
  await withEvidenceFixture(t, 'collector-validate-before-read', async ({ context, identity, reads }) => {
    const parked = context.root + '/parked-first.json'
    fs.renameSync(reads[0].receipt.path, parked)
    const cleanup = context.captureKnown()
    assert.ok(cleanup.totals.bytes <= 65536)
    const invalidLate = copyReads(reads)
    invalidLate[18].receipt.bytes = 'bad'
    assert.throws(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { reads: invalidLate })),
      error => error instanceof TypeError && error.code === undefined)
    assert.equal(fs.lstatSync(parked).isFile(), true)
  })
})

test('missing original first file errors are preserved and identify the first requested path', async t => {
  await withEvidenceFixture(t, 'collector-reader-error-order', async ({ context, identity, reads }) => {
    const firstParked = context.root + '/parked-first.json'
    const secondParked = context.root + '/parked-second.json'
    fs.renameSync(reads[0].receipt.path, firstParked)
    fs.renameSync(reads[1].receipt.path, secondParked)
    const cleanup = context.captureKnown()
    assert.ok(cleanup.totals.bytes <= 65536)
    let caught
    try { collectComparisonWorkerCheckpoints(makeInput(context, identity, reads)) } catch (error) { caught = error }
    assert.ok(caught)
    assert.equal(caught.code, 'ENOENT')
    assert.equal(caught.path, reads[0].receipt.path)
    assert.notEqual(caught.path, reads[1].receipt.path)
    assert.equal(fs.lstatSync(firstParked).isFile(), true)
    assert.equal(fs.lstatSync(secondParked).isFile(), true)
  })
})

test('valid-shaped forged receipt digests, byte counts, and full-seven identities are rejected', async t => {
  await withEvidenceFixture(t, 'collector-forged-receipt', async ({ context, identity, reads }) => {
    const cases = [
      inputReads => { inputReads[0].receipt.sha256 = inputReads[0].receipt.sha256 === 'f'.repeat(64) ? '0'.repeat(64) : 'f'.repeat(64) },
      inputReads => { inputReads[0].receipt.bytes += 1 },
      inputReads => { inputReads[0].identity.ino = String(Number(inputReads[0].identity.ino) + 1) },
      inputReads => { inputReads[0].identity.ctimeNs = String(BigInt(inputReads[0].identity.ctimeNs) + 1n) },
    ]
    for (const mutate of cases) {
      const altered = copyReads(reads); mutate(altered)
      expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { reads: altered })))
    }
  })
})

test('noncanonical checkpoint bytes are rejected even with matching forged receipt and current file pin', async t => {
  await withEvidenceFixture(t, 'collector-noncanonical-checkpoint', async ({ context, identity, reads }) => {
    const original = readSnapshotCheckpoint(reads[0].receipt.path)
    const bytes = Buffer.from(JSON.stringify(JSON.parse(original.content.toString('utf8')), null, 2) + '\n')
    assert.equal(bytes.equals(original.content), false)
    const next = context.root + '/checkpoint-forged.json'
    fs.writeFileSync(next, bytes, { flag: 'wx', mode: 0o600 })
    fs.renameSync(next, reads[0].receipt.path)
    const cleanup = context.captureKnown()
    assert.ok(cleanup.totals.bytes <= 65536)
    const changed = readSnapshotCheckpoint(reads[0].receipt.path)
    // Deliberately forge supplied evidence after a known test mutation; this is not a pre-ACK origin claim.
    const forged = copyReads(reads)
    forged[0] = { receipt: { ...forged[0].receipt, bytes: changed.bytes, sha256: changed.sha256 }, identity: { ...changed.identity } }
    expectTypeError(() => collectComparisonWorkerCheckpoints(makeInput(context, identity, reads, { reads: forged })))
  })
})
