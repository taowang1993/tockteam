import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import test from 'node:test'
import { runComparisonWorkerEvidence } from './saved-menu-comparison-worker.mjs'
import { assessComparisonWorkerCheckpoints } from './saved-menu-comparison-checkpoints.mjs'
import { createSnapshotProgressClient, createSnapshotProgressServer } from './saved-menu-worker-progress.mjs'
import { encodeSnapshotCheckpoint } from './saved-menu-snapshot-progress.mjs'

const identity = Object.freeze({ phase: 'comparison', childPid: 301301, parentPid: 301302,
  ownerSha256: 'a'.repeat(64), rootDev: '1', rootIno: '2', rootUid: '3', channelId: 'b'.repeat(64) })
const directory = '/comparison-evidence-fixture'
const controls = Object.freeze({ matrixFinished: true, sourceIntegrity: true, fixtureIntegrity: true,
  resourcesPassed: true, actorsStopped: true, fixtureRemoved: true, resultSaved: true })
const comparators = ['current-node', 'batched-node', 'batched-native-four']
const caseFields = ['round', 'comparator']
const rowFields = ['round', 'comparator', 'wallMs', 'maxEventLoopGapMs', 'restoredButtons',
  'closedControllers', 'runtimeCalls', 'nativeCallMs']
const hash = bytes => createHash('sha256').update(bytes).digest('hex')

function caseAt(index) {
  const round = Math.floor(index / 3)
  return { round, comparator: comparators[(round + index % 3) % 3] }
}
function makeRow({ round, comparator }, buttons = 64) {
  const wallMs = comparator === 'batched-native-four' ? 70 : comparator === 'batched-node' ? 95 : 100
  return { round, comparator, wallMs, maxEventLoopGapMs: wallMs, restoredButtons: buttons,
    closedControllers: buttons, runtimeCalls: 0,
    nativeCallMs: comparator === 'batched-native-four' ? Array(Math.ceil(buttons / 8)).fill(1) : [] }
}
function deferred() {
  let resolve, reject
  const promise = new Promise((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}
async function flushMicrotasks() {
  for (let index = 0; index < 12; index++) await new Promise(resolve => queueMicrotask(resolve))
}
async function captureFailure(start) {
  try { await start(); return { rejected: false } } catch (reason) { return { rejected: true, reason } }
}
function makeCheckpointChannel() {
  const checkpoints = []
  let client
  const server = createSnapshotProgressServer({ identity, directory, writeCheckpoint(stage, metadata) {
    const sequence = 3 + checkpoints.length * 2
    const content = encodeSnapshotCheckpoint({ sequence, stage, ownerSha256: identity.ownerSha256, metadata })
    const value = JSON.parse(content.toString('utf8'))
    const path = join(directory, 'snapshot-progress-' + String(sequence).padStart(3, '0') + '.json')
    checkpoints.push({ path, bytes: content.length, sha256: hash(content), value })
    return { path, sequence, bytes: content.length, sha256: hash(content) }
  } })
  client = createSnapshotProgressClient({ identity, send(request, callback) {
    const acknowledgement = server.receive(request)
    callback(null)
    client.receive(acknowledgement)
    return true
  } })
  return { checkpoints, request: (stage, metadata) => client.request(stage, metadata) }
}
function workerConfig({ expectedButtons = 64, runParity, runCase, request }) {
  return { expectedButtons, runParity, runCase, request }
}
function successPorts(buttons = 64, trace = []) {
  let parityCalls = 0
  return {
    runParity: async () => { parityCalls++; trace.push({ kind: 'parity' }) },
    runCase: async input => { trace.push({ kind: 'case', input }); return makeRow(input, buttons) },
    get parityCalls() { return parityCalls },
  }
}
function canonicalRow(row) { return JSON.stringify(row) }
function allSteps(channel) { return channel.checkpoints.map(record => record.value) }

// The directory is an inert protocol string. Every writer below stores only memory records.
test('the worker emits the full rotated 19-checkpoint transcript and returns only completion', async () => {
  const channel = makeCheckpointChannel(), trace = [], ports = successPorts(64, trace)
  const request = async (stage, metadata) => { trace.push({ kind: 'request', stage, metadata }); return channel.request(stage, metadata) }
  const result = await runComparisonWorkerEvidence(workerConfig({ expectedButtons: 64,
    runParity: ports.runParity, runCase: ports.runCase, request }))
  assert.deepEqual(result, { completedCases: 9, workerFinished: true })
  assert.ok(Object.isFrozen(result))
  assert.equal(ports.parityCalls, 1)
  const requests = trace.filter(event => event.kind === 'request')
  const cases = trace.filter(event => event.kind === 'case')
  assert.equal(requests.length, 19); assert.equal(cases.length, 9)
  for (let index = 0; index < 9; index++) {
    const input = caseAt(index), before = requests[index * 2], after = requests[index * 2 + 1]
    assert.equal(before.stage, 'before-case'); assert.deepEqual(before.metadata, input)
    assert.ok(Object.isFrozen(before.metadata)); assert.deepEqual(Object.keys(before.metadata), caseFields)
    assert.deepEqual(cases[index].input, input); assert.ok(Object.isFrozen(cases[index].input))
    assert.deepEqual(Object.keys(cases[index].input), caseFields)
    assert.equal(after.stage, 'after-case')
    assert.deepEqual(Object.keys(after.metadata), ['round', 'comparator', 'rowJson'])
    assert.ok(Object.isFrozen(after.metadata)); assert.ok(Buffer.byteLength(after.metadata.rowJson) <= 4096)
    assert.equal(after.metadata.round, input.round); assert.equal(after.metadata.comparator, input.comparator)
    const row = JSON.parse(after.metadata.rowJson)
    assert.deepEqual(Object.keys(row), rowFields); assert.equal(canonicalRow(row), after.metadata.rowJson)
    assert.equal(row.restoredButtons, 64); assert.equal(row.closedControllers, 64); assert.equal(row.runtimeCalls, 0)
    assert.equal(row.nativeCallMs.length, input.comparator === 'batched-native-four' ? 8 : 0)
  }
  assert.equal(requests.at(-1).stage, 'finished')
  assert.deepEqual(requests.at(-1).metadata, { completedCases: 9 })
  assert.ok(Object.isFrozen(requests.at(-1).metadata))
  assert.equal(channel.checkpoints.length, 19)
  assert.deepEqual(channel.checkpoints.map(record => record.value.sequence), Array.from({ length: 19 }, (_, i) => 3 + 2 * i))
  assert.deepEqual(allSteps(channel).map(value => value.stage), requests.map(event => 'worker-' + event.stage))
  const codec = assessComparisonWorkerCheckpoints({ identity, directory, expectedButtons: 64,
    checkpoints: channel.checkpoints, controls })
  assert.equal(codec.workerFinished, true); assert.equal(codec.completedCases, 9)
  assert.deepEqual(codec.assessment, { evaluated: true, materialGain: true })
})

test('parity, before, after, next-case, and finish are strict await fences', async () => {
  const parity = deferred(), beforeFirst = deferred(), afterFirst = deferred(), beforeSecond = deferred(), finish = deferred()
  const finishReached = deferred()
  const events = []
  let beforeCalls = 0, afterCalls = 0
  const request = (stage, metadata) => {
    events.push(`request:${stage}:${metadata.round ?? ''}`)
    if (stage === 'before-case' && ++beforeCalls === 1) return beforeFirst.promise
    if (stage === 'before-case' && beforeCalls === 2) return beforeSecond.promise
    if (stage === 'after-case' && ++afterCalls === 1) return afterFirst.promise
    if (stage === 'finished') { finishReached.resolve(); return finish.promise }
    return undefined
  }
  const runParity = () => { events.push('parity'); return parity.promise }
  const runCase = input => { events.push(`case:${input.round}:${input.comparator}`); return makeRow(input) }
  const pending = runComparisonWorkerEvidence(workerConfig({ runParity, runCase, request }))
  await flushMicrotasks()
  assert.deepEqual(events, ['parity'])
  parity.resolve(); await flushMicrotasks()
  assert.equal(events.at(-1), 'request:before-case:0')
  assert.equal(events.some(event => event.startsWith('case:')), false)
  beforeFirst.resolve(); await flushMicrotasks()
  assert.ok(events.includes('case:0:current-node'))
  assert.equal(events.at(-1), 'request:after-case:0')
  assert.equal(events.includes('case:0:batched-node'), false)
  afterFirst.resolve(); await flushMicrotasks()
  assert.equal(events.at(-1), 'request:before-case:0')
  assert.equal(events.includes('case:0:batched-node'), false)
  beforeSecond.resolve(); await finishReached.promise
  assert.ok(events.includes('case:0:batched-node'))
  assert.equal(events.at(-1), 'request:finished:')
  let settled = false
  pending.then(() => { settled = true }, () => { settled = true })
  await flushMicrotasks(); assert.equal(settled, false)
  finish.resolve(); assert.deepEqual(await pending, { completedCases: 9, workerFinished: true })
})

test('port failures preserve even falsey original rejection values and stop later work', async () => {
  const failure = { parity: undefined, before: null, case: false, after: new Error('after failed'), finish: 0 }
  const scenarios = ['parity', 'before', 'case', 'after', 'finish']
  for (const boundary of scenarios) {
    const requests = [], cases = []
    const request = (stage, metadata) => {
      requests.push(stage)
      if (boundary === 'before' && stage === 'before-case') throw failure.before
      if (boundary === 'after' && stage === 'after-case') return Promise.reject(failure.after)
      if (boundary === 'finish' && stage === 'finished') throw failure.finish
      return undefined
    }
    const runParity = () => boundary === 'parity' ? Promise.reject(failure.parity) : undefined
    const runCase = input => {
      cases.push(input)
      return boundary === 'case' ? Promise.reject(failure.case) : makeRow(input)
    }
    const outcome = await captureFailure(() => runComparisonWorkerEvidence(workerConfig({ runParity, runCase, request })))
    assert.equal(outcome.rejected, true, boundary)
    assert.ok(Object.is(outcome.reason, failure[boundary]), boundary)
    if (boundary === 'parity') { assert.deepEqual(requests, []); assert.deepEqual(cases, []) }
    if (boundary === 'before') { assert.deepEqual(requests, ['before-case']); assert.deepEqual(cases, []) }
    if (boundary === 'case') { assert.deepEqual(requests, ['before-case']); assert.equal(cases.length, 1) }
    if (boundary === 'after') { assert.deepEqual(requests, ['before-case', 'after-case']); assert.equal(cases.length, 1) }
    if (boundary === 'finish') { assert.equal(requests.length, 19); assert.equal(cases.length, 9); assert.equal(requests.at(-1), 'finished') }
  }
})

test('row schema, own-data shape, and case tuple failures stop before the after checkpoint', async () => {
  const invalidRows = [
    row => { delete row.runtimeCalls },
    row => { row.extra = true },
    row => { row.round = 1 },
    row => { row.comparator = 'batched-node' },
    row => { row.restoredButtons = 63 },
    row => { row.closedControllers = 63 },
    row => { row.runtimeCalls = 1 },
    row => { row.nativeCallMs = [1] },
  ]
  for (const mutate of invalidRows) {
    const requests = [], input = caseAt(0)
    const runCase = () => { const row = makeRow(input); mutate(row); return row }
    const outcome = await captureFailure(() => runComparisonWorkerEvidence(workerConfig({
      runParity: () => undefined, runCase, request: stage => { requests.push(stage) },
    })))
    assert.equal(outcome.rejected, true); assert.ok(outcome.reason instanceof TypeError)
    assert.deepEqual(requests, ['before-case'])
  }
  let getterCalls = 0
  const getterRow = makeRow(caseAt(0))
  Object.defineProperty(getterRow, 'wallMs', { enumerable: true, get() { getterCalls++; return 100 } })
  const accessorOutcome = await captureFailure(() => runComparisonWorkerEvidence(workerConfig({
    runParity: () => undefined, runCase: () => getterRow, request: () => undefined,
  })))
  assert.equal(accessorOutcome.rejected, true); assert.equal(getterCalls, 0)
  const proxyRow = new Proxy(makeRow(caseAt(0)), { ownKeys() { getterCalls++; return [] } })
  const proxyOutcome = await captureFailure(() => runComparisonWorkerEvidence(workerConfig({
    runParity: () => undefined, runCase: () => proxyRow, request: () => undefined,
  })))
  assert.equal(proxyOutcome.rejected, true); assert.equal(getterCalls, 0)
})

test('times and native-call arrays must be finite, nonnegative, dense, and case-sized', async () => {
  const invalid = [
    row => { row.wallMs = Number.NaN },
    row => { row.maxEventLoopGapMs = Number.POSITIVE_INFINITY },
    row => { row.wallMs = -1 },
    row => { row.wallMs = '100' },
  ]
  for (const mutate of invalid) {
    const row = makeRow(caseAt(0)); mutate(row)
    const outcome = await captureFailure(() => runComparisonWorkerEvidence(workerConfig({
      runParity: () => undefined, runCase: () => row, request: () => undefined,
    })))
    assert.equal(outcome.rejected, true); assert.ok(outcome.reason instanceof TypeError)
  }
  for (const nativeCallMs of [Array(7).fill(1), Array(9).fill(1),
    ...[Number.NaN, Number.POSITIVE_INFINITY, -1, null].map(value => [value, ...Array(7).fill(1)])]) {
    let calls = 0
    const runCase = input => {
      const row = makeRow(input)
      return input.comparator === 'batched-native-four' ? { ...row, nativeCallMs } : row
    }
    const outcome = await captureFailure(() => runComparisonWorkerEvidence(workerConfig({
      runParity: () => undefined, runCase, request: () => { calls++ },
    })))
    assert.equal(outcome.rejected, true); assert.ok(outcome.reason instanceof TypeError)
    assert.equal(calls, 5)
  }
  const sparseNative = new Array(8); sparseNative[0] = 1
  let nativeCases = 0
  const sparseOutcome = await captureFailure(() => runComparisonWorkerEvidence(workerConfig({
    runParity: () => undefined,
    runCase: input => { nativeCases++; const row = makeRow(input); return input.comparator === 'batched-native-four' ? { ...row, nativeCallMs: sparseNative } : row },
    request: () => undefined,
  })))
  assert.equal(sparseOutcome.rejected, true); assert.ok(sparseOutcome.reason instanceof TypeError)
  assert.equal(nativeCases, 3)
})

test('the four-field configuration rejects accessors, proxies, omissions, and extra fields without hooks', async () => {
  let calls = 0, traps = 0
  const valid = workerConfig({ runParity: () => { calls++ }, runCase: input => { calls++; return makeRow(input) }, request: () => { calls++ } })
  const missing = { ...valid }; delete missing.request
  const extra = { ...valid, unused: true }
  for (const config of [missing, extra]) {
    const outcome = await captureFailure(() => runComparisonWorkerEvidence(config))
    assert.equal(outcome.rejected, true); assert.ok(outcome.reason instanceof TypeError)
  }
  const getterConfig = { expectedButtons: 64, runParity: valid.runParity, request: valid.request }
  Object.defineProperty(getterConfig, 'runCase', { enumerable: true, get() { calls++; return valid.runCase } })
  const getterOutcome = await captureFailure(() => runComparisonWorkerEvidence(getterConfig))
  assert.equal(getterOutcome.rejected, true); assert.equal(calls, 0)
  const proxyConfig = new Proxy(valid, { ownKeys() { traps++; return Reflect.ownKeys(valid) } })
  const proxyOutcome = await captureFailure(() => runComparisonWorkerEvidence(proxyConfig))
  assert.equal(proxyOutcome.rejected, true); assert.equal(traps, 0)
})

test('all three ports reject proxy and generator functions before invocation', async () => {
  let traps = 0, calls = 0
  const proxied = new Proxy(() => { calls++ }, { apply() { traps++; calls++ } })
  function* generated() { calls++; yield undefined }
  async function* asyncGenerated() { calls++; yield undefined }
  for (const key of ['runParity', 'runCase', 'request']) {
    for (const fn of [proxied, generated, asyncGenerated]) {
      const config = workerConfig({ runParity: () => { calls++ }, runCase: input => { calls++; return makeRow(input) }, request: () => { calls++ } })
      config[key] = fn
      const outcome = await captureFailure(() => runComparisonWorkerEvidence(config))
      assert.equal(outcome.rejected, true); assert.ok(outcome.reason instanceof TypeError)
      assert.equal(calls, 0)
    }
  }
  assert.equal(traps, 0)
})

test('invalid expected button counts reject before invoking any port', async () => {
  for (const expectedButtons of [0, 65, '64', Number.NaN, 1.5]) {
    let calls = 0
    const outcome = await captureFailure(() => runComparisonWorkerEvidence(workerConfig({ expectedButtons,
      runParity: () => { calls++ }, runCase: input => { calls++; return makeRow(input) }, request: () => { calls++ },
    })))
    assert.equal(outcome.rejected, true); assert.ok(outcome.reason instanceof TypeError)
    assert.equal(calls, 0)
  }
})

test('row mutation while after-case is pending cannot alter the already serialized checkpoint', async () => {
  const channel = makeCheckpointChannel(), gate = deferred()
  const afterReached = deferred()
  let heldMetadata, blocked = false
  const request = async (stage, metadata) => {
    const pending = channel.request(stage, metadata)
    if (stage === 'after-case' && metadata.comparator === 'batched-native-four' && !blocked) {
      blocked = true; heldMetadata = metadata; afterReached.resolve()
      await gate.promise
    }
    return pending
  }
  let nativeOriginal
  const runCase = input => {
    if (input.comparator === 'batched-native-four') { nativeOriginal = makeRow(input); return nativeOriginal }
    return makeRow(input)
  }
  const pending = runComparisonWorkerEvidence(workerConfig({ runParity: () => undefined, runCase, request }))
  await afterReached.promise
  assert.equal(blocked, true)
  const serialized = canonicalRow(makeRow(caseAt(2)))
  assert.equal(heldMetadata.rowJson, serialized)
  nativeOriginal.wallMs = 999; nativeOriginal.nativeCallMs[0] = 999
  gate.resolve()
  assert.deepEqual(await pending, { completedCases: 9, workerFinished: true })
  const nativeRecord = channel.checkpoints.find(record => record.value.stage === 'worker-after-case' &&
    record.value.metadata.comparator === 'batched-native-four')
  assert.equal(nativeRecord.value.metadata.rowJson, serialized)
  const result = assessComparisonWorkerCheckpoints({ identity, directory, expectedButtons: 64,
    checkpoints: channel.checkpoints, controls })
  assert.equal(result.assessment.evaluated, true)
})

test('safe null-prototype inputs and reordered row fields produce canonical copied metadata', async () => {
  const requests = []
  const config = Object.assign(Object.create(null), workerConfig({
    runParity: () => undefined,
    runCase: input => {
      const row = makeRow(input)
      Object.setPrototypeOf(row.nativeCallMs, null)
      return Object.assign(Object.create(null), Object.fromEntries(Object.entries(row).reverse()))
    },
    request: (stage, metadata) => { requests.push({ stage, metadata }) },
  }))
  assert.deepEqual(await runComparisonWorkerEvidence(config), { completedCases: 9, workerFinished: true })
  assert.equal(requests.length, 19)
  const after = requests.filter(event => event.stage === 'after-case')
  after.forEach((event, index) => {
    assert.equal(event.metadata.rowJson, canonicalRow(makeRow(caseAt(index))))
    assert.deepEqual(Object.keys(JSON.parse(event.metadata.rowJson)), rowFields)
  })
})

test('nine-button observations complete transport but stay outside the fixed research gate', async () => {
  const channel = makeCheckpointChannel(), buttons = 9
  const result = await runComparisonWorkerEvidence(workerConfig({ expectedButtons: buttons,
    runParity: async () => undefined, runCase: async input => makeRow(input, buttons), request: channel.request }))
  assert.deepEqual(result, { completedCases: 9, workerFinished: true })
  assert.equal(channel.checkpoints.length, 19)
  const native = channel.checkpoints.filter(record => record.value.stage === 'worker-after-case' &&
    record.value.metadata.comparator === 'batched-native-four')
  assert.equal(native.length, 3)
  assert.ok(native.every(record => JSON.parse(record.value.metadata.rowJson).nativeCallMs.length === 2))
  const assessment = assessComparisonWorkerCheckpoints({ identity, directory, expectedButtons: buttons,
    checkpoints: channel.checkpoints, controls })
  assert.equal(assessment.completedCases, 9); assert.equal(assessment.workerFinished, true)
  assert.deepEqual(assessment.assessment, { evaluated: false, materialGain: null })
})
