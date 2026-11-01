import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import test from 'node:test'
import { assessComparisonWorkerCheckpoints } from './saved-menu-comparison-checkpoints.mjs'
import { createSnapshotProgressServer } from './saved-menu-worker-progress.mjs'
import { encodeSnapshotCheckpoint } from './saved-menu-snapshot-progress.mjs'

const identity = Object.freeze({ phase: 'comparison', childPid: 301301, parentPid: 301302,
  ownerSha256: 'a'.repeat(64), rootDev: '1', rootIno: '2', rootUid: '3', channelId: 'b'.repeat(64) })
const directory = '/comparison-evidence-fixture'
const controlNames = ['matrixFinished', 'sourceIntegrity', 'fixtureIntegrity', 'resourcesPassed',
  'actorsStopped', 'fixtureRemoved', 'resultSaved']
const controls = Object.freeze(Object.fromEntries(controlNames.map(name => [name, true])))
const comparators = ['current-node', 'batched-node', 'batched-native-four']
const rowNames = ['round', 'comparator', 'wallMs', 'maxEventLoopGapMs', 'restoredButtons',
  'closedControllers', 'runtimeCalls', 'nativeCallMs']
const sha = bytes => createHash('sha256').update(bytes).digest('hex')

function standardSteps({ buttons = 64, nativeCallCount = Math.ceil(buttons / 8) } = {}) {
  const steps = [], sourceRows = []
  for (let round = 0; round < 3; round++) {
    for (let order = 0; order < 3; order++) {
      const comparator = comparators[(round + order) % comparators.length]
      const duration = comparator === 'batched-native-four' ? 70 : comparator === 'batched-node' ? 95 : 100
      const row = { round, comparator, wallMs: duration, maxEventLoopGapMs: duration,
        restoredButtons: buttons, closedControllers: buttons, runtimeCalls: 0,
        nativeCallMs: comparator === 'batched-native-four' ? Array(nativeCallCount).fill(1) : [] }
      sourceRows.push(row)
      steps.push({ stage: 'before-case', metadata: { round, comparator } })
      steps.push({ stage: 'after-case', metadata: { round, comparator, rowJson: JSON.stringify(row) } })
    }
  }
  steps.push({ stage: 'finished', metadata: { completedCases: 9 } })
  return { steps, sourceRows }
}

function makeTranscript({ steps = standardSteps().steps, sequenceFor = index => index + 3 } = {}) {
  const records = []
  const server = createSnapshotProgressServer({ identity, directory, writeCheckpoint(stage, metadata) {
    const sequence = sequenceFor(records.length)
    const content = encodeSnapshotCheckpoint({ sequence, stage, ownerSha256: identity.ownerSha256, metadata })
    const value = JSON.parse(content.toString('utf8'))
    const receipt = { path: join(directory, 'snapshot-progress-' + String(sequence).padStart(3, '0') + '.json'),
      sequence, bytes: content.length, sha256: sha(content) }
    records.push({ path: receipt.path, bytes: receipt.bytes, sha256: receipt.sha256, value })
    return receipt
  } })
  let requestSequence = 0
  for (const step of steps) {
    server.receive({ schemaVersion: 1, type: 'snapshot-progress-request', ...identity,
      requestSequence: requestSequence++, stage: step.stage, metadata: step.metadata })
  }
  return records
}

function assess(checkpoints, overrides = {}) {
  return assessComparisonWorkerCheckpoints({ identity, directory, expectedButtons: 64, checkpoints, controls, ...overrides })
}

function replaceStep(steps, index, edit) {
  const copy = structuredClone(steps)
  edit(copy[index])
  return copy
}

function rewriteRecord(record, value, { unchecked = false } = {}) {
  const input = { sequence: value.sequence, stage: value.stage, ownerSha256: value.ownerSha256, metadata: value.metadata }
  const content = unchecked
    ? Buffer.from(JSON.stringify({ schemaVersion: 1, ...input }, null, 2) + '\n')
    : encodeSnapshotCheckpoint(input)
  const saved = JSON.parse(content.toString('utf8'))
  return { path: join(directory, 'snapshot-progress-' + String(value.sequence).padStart(3, '0') + '.json'),
    bytes: content.length, sha256: sha(content), value: saved }
}

function mutateRecord(records, index, mutate, options) {
  const copy = records.slice()
  const value = structuredClone(copy[index].value)
  mutate(value)
  copy[index] = rewriteRecord(copy[index], value, options)
  return copy
}

function assertUnevaluated(value) {
  assert.deepEqual(value.assessment, { evaluated: false, materialGain: null })
}

function assertRejects(checkpoints, overrides = {}) {
  assert.throws(() => assess(checkpoints, overrides), TypeError)
}

test('completed worker checkpoints return a frozen, copied assessment for the 64-button matrix', () => {
  const { steps, sourceRows } = standardSteps()
  const checkpoints = makeTranscript({ steps })
  assert.equal(checkpoints.length, 19)
  const before = structuredClone(checkpoints)
  const result = assess(checkpoints)
  assert.equal(result.completedCases, 9)
  assert.equal(result.workerFinished, true)
  assert.deepEqual(result.rows, sourceRows)
  assert.deepEqual(result.assessment, { evaluated: true, materialGain: true })
  assert.ok(Object.isFrozen(result)); assert.ok(Object.isFrozen(result.rows)); assert.ok(Object.isFrozen(result.assessment))
  for (let i = 0; i < result.rows.length; i++) {
    assert.ok(Object.isFrozen(result.rows[i])); assert.ok(Object.isFrozen(result.rows[i].nativeCallMs))
    assert.notStrictEqual(result.rows[i], sourceRows[i])
    assert.notStrictEqual(result.rows[i].nativeCallMs, sourceRows[i].nativeCallMs)
    assert.deepEqual(Object.keys(result.rows[i]), rowNames)
  }
  assert.deepEqual(checkpoints, before)
})

test('every valid unfinished prefix remains incomplete and unevaluated', () => {
  const checkpoints = makeTranscript()
  for (let length = 0; length < checkpoints.length; length++) {
    const result = assess(checkpoints.slice(0, length))
    assert.equal(result.workerFinished, false, `prefix length ${length}`)
    assert.equal(result.completedCases, Math.floor(length / 2), `prefix length ${length}`)
    assert.equal(result.rows.length, result.completedCases)
    assertUnevaluated(result)
  }
})

test('each false parent control keeps a complete transcript unevaluated', () => {
  const checkpoints = makeTranscript()
  for (const name of controlNames) {
    const result = assess(checkpoints, { controls: { ...controls, [name]: false } })
    assert.equal(result.completedCases, 9, name)
    assert.equal(result.workerFinished, true, name)
    assert.equal(result.rows.length, 9, name)
    assertUnevaluated(result)
  }
})

test('configuration, identity, controls, and checkpoint arrays require exact own-data shapes', () => {
  const checkpoints = makeTranscript()
  const valid = { identity, directory, expectedButtons: 64, checkpoints, controls }
  assert.throws(() => assessComparisonWorkerCheckpoints({ ...valid, unexpected: true }), TypeError)
  assert.throws(() => assessComparisonWorkerCheckpoints({ ...valid, controls: { ...controls, extra: true } }), TypeError)
  assert.throws(() => assessComparisonWorkerCheckpoints({ ...valid, identity: { ...identity, extra: 1 } }), TypeError)
  const missingIdentity = { ...identity }; delete missingIdentity.rootUid
  assert.throws(() => assessComparisonWorkerCheckpoints({ ...valid, identity: missingIdentity }), TypeError)

  const sparse = checkpoints.slice(); sparse[3] = undefined; delete sparse[3]
  assert.throws(() => assessComparisonWorkerCheckpoints({ ...valid, checkpoints: sparse }), TypeError)
  const extraArrayKey = checkpoints.slice(); extraArrayKey.extra = true
  assert.throws(() => assessComparisonWorkerCheckpoints({ ...valid, checkpoints: extraArrayKey }), TypeError)
  assert.throws(() => assessComparisonWorkerCheckpoints({ ...valid, checkpoints: Array(129).fill(checkpoints[0]) }), TypeError)

  let getterCalls = 0
  const getterConfig = { identity, directory, checkpoints, controls }
  Object.defineProperty(getterConfig, 'expectedButtons', { enumerable: true, get() { getterCalls++; return 64 } })
  assert.throws(() => assessComparisonWorkerCheckpoints(getterConfig), TypeError)
  assert.equal(getterCalls, 0)

  let proxyTraps = 0
  const proxy = new Proxy(valid, { ownKeys() { proxyTraps++; return Reflect.ownKeys(valid) },
    getOwnPropertyDescriptor(target, key) { proxyTraps++; return Reflect.getOwnPropertyDescriptor(target, key) } })
  assert.throws(() => assessComparisonWorkerCheckpoints(proxy), TypeError)
  assert.equal(proxyTraps, 0)
})

test('each foreign identity field invalidates otherwise valid checkpoint provenance', () => {
  const checkpoints = makeTranscript()
  const foreign = {
    phase: 'other-phase', childPid: 301303, parentPid: 301304, ownerSha256: 'c'.repeat(64),
    rootDev: '4', rootIno: '5', rootUid: '6', channelId: 'd'.repeat(64),
  }
  for (const field of Object.keys(identity)) {
    assertRejects(checkpoints, { identity: { ...identity, [field]: foreign[field] } })
  }
  const mutableIdentity = { ...identity }
  const snapshot = { ...mutableIdentity }
  const result = assessComparisonWorkerCheckpoints({ identity: mutableIdentity, directory,
    expectedButtons: 64, checkpoints, controls })
  assert.deepEqual(mutableIdentity, snapshot)
  assert.equal(result.completedCases, 9)
})

test('checkpoint path, byte count, digest, owner, and global sequence tampering is rejected', () => {
  const checkpoints = makeTranscript()
  const wrongPath = checkpoints.slice(); wrongPath[0] = { ...wrongPath[0], path: join(directory, 'foreign.json') }
  assertRejects(wrongPath)
  const wrongBytes = checkpoints.slice(); wrongBytes[0] = { ...wrongBytes[0], bytes: wrongBytes[0].bytes + 1 }
  assertRejects(wrongBytes)
  const wrongDigest = checkpoints.slice(); wrongDigest[0] = { ...wrongDigest[0], sha256: 'z'.repeat(64) }
  assertRejects(wrongDigest)
  const changedDigest = checkpoints.slice(); changedDigest[0] = { ...changedDigest[0], sha256: 'f'.repeat(64) }
  assertRejects(changedDigest)
  const foreignOwner = mutateRecord(checkpoints, 0, value => { value.ownerSha256 = 'f'.repeat(64) })
  assertRejects(foreignOwner)
  assertRejects(mutateRecord(checkpoints, 1, value => { value.sequence = checkpoints[0].value.sequence }))
  assertRejects(mutateRecord(checkpoints, 2, value => { value.sequence = 2 }))
  const outOfRangeSequence = mutateRecord(checkpoints, 0, value => { value.sequence = 128 }, { unchecked: true })
  assertRejects(outOfRangeSequence)
})

test('stage transitions reject duplicate, missing, mismatched, parent, unknown, early, and repeated finish events', () => {
  const scenarios = []
  scenarios.push(replaceStep(standardSteps().steps, 1, step => { step.stage = 'before-case'; step.metadata = { round: 0, comparator: 'current-node' } }))
  scenarios.push(standardSteps().steps.slice(1))
  scenarios.push(replaceStep(standardSteps().steps, 1, step => { step.metadata = { ...step.metadata, round: 1, comparator: 'batched-node' } }))
  scenarios.push(replaceStep(standardSteps().steps, 0, step => { step.stage = 'parent-before-case' }))
  scenarios.push(replaceStep(standardSteps().steps, 0, step => { step.stage = 'unrecognized-stage' }))

  const early = standardSteps().steps
  early.splice(2, 0, { stage: 'finished', metadata: { completedCases: 9 } })
  scenarios.push(early)
  const pendingFinish = standardSteps().steps
  pendingFinish.splice(1, 0, { stage: 'finished', metadata: { completedCases: 9 } })
  scenarios.push(pendingFinish)
  const repeated = standardSteps().steps
  repeated.push(structuredClone(repeated.at(-1)))
  scenarios.push(repeated)
  const afterFinish = standardSteps().steps
  afterFinish.push({ stage: 'before-case', metadata: { round: 0, comparator: 'current-node' } })
  scenarios.push(afterFinish)

  for (const steps of scenarios) assertRejects(makeTranscript({ steps }))
})

test('finish metadata must report exactly nine completed cases', () => {
  for (const metadata of [
    { completedCases: 8 },
    { completedCases: '9' },
    { completedCases: 9, extra: true },
  ]) {
    const steps = replaceStep(standardSteps().steps, 18, step => { step.metadata = metadata })
    assertRejects(makeTranscript({ steps }))
  }
})

test('row JSON must be canonical and satisfy tuple, timing, cleanup, and native-call bounds', () => {
  const invalidRows = []
  invalidRows.push('{')
  invalidRows.push(JSON.stringify(JSON.parse(standardSteps().steps[1].metadata.rowJson), null, 2))
  const original = JSON.parse(standardSteps().steps[1].metadata.rowJson)
  invalidRows.push(JSON.stringify({ comparator: original.comparator, round: original.round,
    wallMs: original.wallMs, maxEventLoopGapMs: original.maxEventLoopGapMs,
    restoredButtons: original.restoredButtons, closedControllers: original.closedControllers,
    runtimeCalls: original.runtimeCalls, nativeCallMs: original.nativeCallMs }))
  for (const alter of [
    row => { row.unknown = true },
    row => { row.round = 1 },
    row => { row.wallMs = '100' },
    row => { row.wallMs = -1 },
    row => { row.maxEventLoopGapMs = null },
    row => { row.restoredButtons = 63 },
    row => { row.closedControllers = 63 },
    row => { row.runtimeCalls = 1 },
  ]) {
    const row = JSON.parse(standardSteps().steps[1].metadata.rowJson)
    alter(row); invalidRows.push(JSON.stringify(row))
  }
  for (const rowJson of invalidRows) {
    const steps = replaceStep(standardSteps().steps, 1, step => { step.metadata = { ...step.metadata, rowJson } })
    assertRejects(makeTranscript({ steps }))
  }
  // Keep native-call defects on their matching tuple so another check cannot mask them.
  for (const [index, count] of [[1, 1], [5, 7], [5, 9]]) {
    const steps = standardSteps().steps
    const row = JSON.parse(steps[index].metadata.rowJson)
    row.nativeCallMs = Array(count).fill(1)
    steps[index].metadata.rowJson = JSON.stringify(row)
    assertRejects(makeTranscript({ steps }))
  }
  for (const invalid of [-1, null]) {
    const steps = standardSteps().steps
    const row = JSON.parse(steps[5].metadata.rowJson)
    row.nativeCallMs[0] = invalid
    steps[5].metadata.rowJson = JSON.stringify(row)
    assertRejects(makeTranscript({ steps }))
  }
  const tupleSteps = replaceStep(standardSteps().steps, 1, step => {
    step.metadata = { round: 0, comparator: 'batched-node', rowJson: step.metadata.rowJson }
  })
  assertRejects(makeTranscript({ steps: tupleSteps }))
})

test('worker-authored cleanup and result claims are rejected even when checkpoint encoding accepts them', () => {
  for (const name of ['actorsStopped', 'fixtureRemoved', 'resultSaved']) {
    const steps = replaceStep(standardSteps().steps, 18, step => { step.metadata = { ...step.metadata, [name]: true } })
    assertRejects(makeTranscript({ steps }))
  }
})

test('expected button bounds are enforced, while a smaller valid matrix cannot earn research assessment', () => {
  const checkpoints = makeTranscript()
  for (const expectedButtons of [0, 65, '64', Number.NaN]) {
    assertRejects(checkpoints, { expectedButtons })
  }
  const tiny = makeTranscript({ steps: standardSteps({ buttons: 9, nativeCallCount: 2 }).steps })
  const result = assess(tiny, { expectedButtons: 9 })
  assert.equal(result.completedCases, 9)
  assert.equal(result.workerFinished, true)
  assert.equal(result.rows.length, 9)
  assert.ok(result.rows.filter(row => row.comparator === 'batched-native-four').every(row => row.nativeCallMs.length === 2))
  assertUnevaluated(result)
})

test('global sequence gaps are valid, request sequences stay contiguous, and reserved bindings are checked', () => {
  const gapped = makeTranscript({ sequenceFor: index => 3 + index + Math.floor(index / 3) })
  assert.equal(gapped.length, 19)
  assert.equal(assess(gapped).assessment.evaluated, true)
  for (const [name, value] of [
    ['workerRequestSequence', 99],
    ['workerChannelId', 'c'.repeat(64)],
    ['workerChildPid', 301399],
    ['workerRequestSha256', 'e'.repeat(64)],
  ]) {
    const changed = mutateRecord(gapped, 4, record => { record.metadata[name] = value })
    assertRejects(changed)
  }
})

test('accessors and proxies are rejected before any user trap or getter runs', () => {
  const checkpoints = makeTranscript()
  let getterCalls = 0, proxyTraps = 0
  const value = { schemaVersion: 1, sequence: checkpoints[0].value.sequence,
    stage: checkpoints[0].value.stage, ownerSha256: checkpoints[0].value.ownerSha256 }
  Object.defineProperty(value, 'metadata', { enumerable: true, get() { getterCalls++; throw new Error('must not run') } })
  const accessorRecords = checkpoints.slice()
  accessorRecords[0] = { ...accessorRecords[0], value }
  assertRejects(accessorRecords)
  assert.equal(getterCalls, 0)

  const proxiedValue = new Proxy(checkpoints[0].value, {
    ownKeys() { proxyTraps++; return Reflect.ownKeys(checkpoints[0].value) },
    getOwnPropertyDescriptor(target, key) { proxyTraps++; return Reflect.getOwnPropertyDescriptor(target, key) },
  })
  const proxyRecords = checkpoints.slice()
  proxyRecords[0] = { ...proxyRecords[0], value: proxiedValue }
  assertRejects(proxyRecords)
  assert.equal(proxyTraps, 0)

  const proxiedMetadata = new Proxy(checkpoints[0].value.metadata, { ownKeys() { proxyTraps++; return [] } })
  const metadataRecords = checkpoints.slice()
  metadataRecords[0] = { ...metadataRecords[0], value: { ...metadataRecords[0].value, metadata: proxiedMetadata } }
  assertRejects(metadataRecords)
  assert.equal(proxyTraps, 0)

  const accessorMetadata = { ...checkpoints[0].value.metadata }
  Object.defineProperty(accessorMetadata, 'workerRequestSequence', { enumerable: true,
    get() { getterCalls++; return 0 } })
  const metadataAccessorRecords = checkpoints.slice()
  metadataAccessorRecords[0] = { ...metadataAccessorRecords[0],
    value: { ...metadataAccessorRecords[0].value, metadata: accessorMetadata } }
  assertRejects(metadataAccessorRecords)
  assert.equal(getterCalls, 0)
})

test('safe null-prototype records and checkpoint arrays remain admissible', () => {
  const checkpoints = makeTranscript()
  for (const checkpoint of checkpoints) {
    Object.setPrototypeOf(checkpoint, null)
    Object.setPrototypeOf(checkpoint.value, null)
    Object.setPrototypeOf(checkpoint.value.metadata, null)
  }
  Object.setPrototypeOf(checkpoints, null)
  const options = Object.assign(Object.create(null), { directory, expectedButtons: 64, checkpoints,
    identity: Object.assign(Object.create(null), identity), controls: Object.assign(Object.create(null), controls) })
  const result = assessComparisonWorkerCheckpoints(options)
  assert.equal(result.completedCases, 9)
  assert.equal(result.workerFinished, true)
  assert.deepEqual(result.assessment, { evaluated: true, materialGain: true })
})
