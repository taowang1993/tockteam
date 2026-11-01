import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { types } from 'node:util'
import { assessSavedMenuComparison } from './saved-menu-comparison-assessment.mjs'
import { createSnapshotProgressServer } from './saved-menu-worker-progress.mjs'
import { encodeSnapshotCheckpoint } from './saved-menu-snapshot-progress.mjs'

const identityFields = ['phase', 'childPid', 'parentPid', 'ownerSha256', 'rootDev', 'rootIno', 'rootUid', 'channelId']
const controlFields = ['matrixFinished', 'sourceIntegrity', 'fixtureIntegrity', 'resourcesPassed', 'actorsStopped', 'fixtureRemoved', 'resultSaved']
const rowFields = ['round', 'comparator', 'wallMs', 'maxEventLoopGapMs', 'restoredButtons', 'closedControllers', 'runtimeCalls', 'nativeCallMs']
const reserved = ['workerRequestSequence', 'workerRequestSha256', 'workerChannelId', 'workerChildPid']
const comparators = ['current-node', 'batched-node', 'batched-native-four']
const stageFields = { 'worker-before-case': ['round', 'comparator'], 'worker-after-case': ['round', 'comparator', 'rowJson'],
  'worker-finished': ['completedCases'] }
const maximumBytes = 512 * 1024
const invalid = message => { throw new TypeError(message) }
const hash = bytes => createHash('sha256').update(bytes).digest('hex')

function ownRecord(input, fields) {
  if (!input || typeof input !== 'object' || types.isProxy(input)) invalid('Expected a bounded own-data comparison record')
  const prototype = Object.getPrototypeOf(input)
  if (prototype !== null && prototype !== Object.prototype) invalid('Expected a plain comparison record')
  const keys = Reflect.ownKeys(input)
  if (keys.length !== fields.length || keys.some(key => typeof key !== 'string' || !fields.includes(key))) invalid('Unexpected comparison fields')
  const result = Object.create(null)
  // Preserve metadata insertion order for the existing checkpoint encoder.
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(input, key)
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) invalid('Comparison accessors are unsupported')
    result[key] = descriptor.value
  }
  return result
}
function denseArray(input, maximum) {
  if (!input || typeof input !== 'object' || types.isProxy(input) || !Array.isArray(input)) invalid('Expected a bounded comparison array')
  const prototype = Object.getPrototypeOf(input)
  if (prototype !== null && prototype !== Array.prototype) invalid('Unexpected comparison array prototype')
  const descriptor = Object.getOwnPropertyDescriptor(input, 'length')
  if (!descriptor || !Object.hasOwn(descriptor, 'value') || !Number.isSafeInteger(descriptor.value) ||
      descriptor.value < 0 || descriptor.value > maximum) invalid('Comparison array exceeds its bound')
  const length = descriptor.value
  if (Reflect.ownKeys(input).length !== length + 1) invalid('Comparison arrays must be dense own data')
  const result = []
  for (let index = 0; index < length; index++) {
    const slot = Object.getOwnPropertyDescriptor(input, String(index))
    if (!slot || !Object.hasOwn(slot, 'value')) invalid('Comparison array accessors or holes are unsupported')
    result.push(slot.value)
  }
  return result
}
function time(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) invalid('Comparison observations must be finite and nonnegative')
  return value
}
function copyRow(input, round, comparator, expectedButtons) {
  const row = ownRecord(input, rowFields)
  if (row.round !== round || row.comparator !== comparator || row.restoredButtons !== expectedButtons ||
      row.closedControllers !== expectedButtons || row.runtimeCalls !== 0) invalid('Comparison row does not match its case')
  const calls = denseArray(row.nativeCallMs, 8).map(time)
  if (calls.length !== (comparator === 'batched-native-four' ? Math.ceil(expectedButtons / 8) : 0)) invalid('Comparison native-call count does not match')
  return Object.freeze({ round, comparator, wallMs: time(row.wallMs), maxEventLoopGapMs: time(row.maxEventLoopGapMs),
    restoredButtons: expectedButtons, closedControllers: expectedButtons, runtimeCalls: 0, nativeCallMs: Object.freeze(calls) })
}
function parseRow(text, round, comparator, expectedButtons) {
  if (typeof text !== 'string' || Buffer.byteLength(text) > 4096) invalid('Comparison row JSON exceeds its bound')
  let parsed
  try { parsed = JSON.parse(text) } catch { invalid('Comparison row JSON is invalid') }
  const result = copyRow(parsed, round, comparator, expectedButtons)
  if (JSON.stringify(result) !== text) invalid('Comparison row JSON must use its canonical representation')
  return result
}

/** Canonical metadata for one trusted harness row; this grants no measured-result or cleanup authority. */
export function encodeComparisonWorkerRow(options) {
  const config = ownRecord(options, ['row', 'round', 'comparator', 'expectedButtons'])
  if (!Number.isSafeInteger(config.round) || config.round < 0 || config.round > 2 || !comparators.includes(config.comparator) ||
      !Number.isSafeInteger(config.expectedButtons) || config.expectedButtons < 1 || config.expectedButtons > 64) invalid('Invalid comparison row case')
  const text = JSON.stringify(copyRow(config.row, config.round, config.comparator, config.expectedButtons))
  if (Buffer.byteLength(text) > 4096) invalid('Comparison row JSON exceeds its bound')
  return text
}

/** Pure saved-data validation only; the caller authenticates producer, actor and fixture evidence. */
export function assessComparisonWorkerCheckpoints(options) {
  const config = ownRecord(options, ['identity', 'directory', 'expectedButtons', 'checkpoints', 'controls'])
  const captured = ownRecord(config.identity, identityFields)
  const identity = Object.freeze(Object.fromEntries(identityFields.map(field => [field, captured[field]])))
  const controls = ownRecord(config.controls, controlFields)
  for (const field of controlFields) if (typeof controls[field] !== 'boolean') invalid('Parent controls must be boolean own data')
  const expectedButtons = config.expectedButtons
  if (!Number.isSafeInteger(expectedButtons) || expectedButtons < 1 || expectedButtons > 64) invalid('Expected button count exceeds its bound')
  const checkpoints = denseArray(config.checkpoints, 128), rows = []
  let selected, pending = false, finished = false, lastGlobalSequence = -1
  const server = createSnapshotProgressServer({ identity, directory: config.directory, writeCheckpoint(stage, metadata) {
    const encoded = encodeSnapshotCheckpoint({ sequence: selected.value.sequence, stage, ownerSha256: identity.ownerSha256, metadata })
    if (!encoded.equals(selected.content) || encoded.length !== selected.record.bytes || hash(encoded) !== selected.record.sha256) {
      invalid('Worker provenance does not match the saved checkpoint')
    }
    return { path: selected.record.path, sequence: selected.value.sequence, bytes: selected.record.bytes, sha256: selected.record.sha256 }
  } })
  for (const input of checkpoints) {
    const record = ownRecord(input, ['path', 'bytes', 'sha256', 'value'])
    const value = ownRecord(record.value, ['schemaVersion', 'sequence', 'stage', 'ownerSha256', 'metadata'])
    if (value.schemaVersion !== 1 || !Number.isSafeInteger(value.sequence) || value.sequence < 0 || value.sequence >= 128 ||
        value.sequence <= lastGlobalSequence || value.ownerSha256 !== identity.ownerSha256) invalid('Invalid comparison checkpoint envelope')
    if (typeof value.stage !== 'string' || !Object.hasOwn(stageFields, value.stage) || finished) invalid('Unexpected comparison checkpoint stage')
    const fields = stageFields[value.stage], metadata = ownRecord(value.metadata, [...fields, ...reserved])
    if (typeof record.path !== 'string' || record.path !== join(config.directory, 'snapshot-progress-' + String(value.sequence).padStart(3, '0') + '.json') ||
        !Number.isSafeInteger(record.bytes) || record.bytes < 1 || record.bytes > maximumBytes ||
        typeof record.sha256 !== 'string' || !/^[a-f0-9]{64}$/u.test(record.sha256)) invalid('Invalid comparison checkpoint receipt')
    const round = Math.floor(rows.length / 3), comparator = comparators[(round + rows.length % 3) % 3]
    let nextRow
    if (value.stage === 'worker-finished') {
      if (pending || rows.length !== 9 || metadata.completedCases !== 9) invalid('Worker completion requires all nine matched cases')
    } else {
      if (rows.length >= 9 || metadata.round !== round || metadata.comparator !== comparator) invalid('Worker case order does not match the fixed rotation')
      if (value.stage === 'worker-before-case') {
        if (pending) invalid('A worker case is already pending')
      } else {
        if (!pending) invalid('Worker case requires its before checkpoint')
        nextRow = parseRow(metadata.rowJson, round, comparator, expectedButtons)
      }
    }
    const content = encodeSnapshotCheckpoint({ sequence: value.sequence, stage: value.stage, ownerSha256: value.ownerSha256, metadata })
    if (content.length !== record.bytes || hash(content) !== record.sha256) invalid('Comparison checkpoint bytes do not match')
    const userMetadata = Object.fromEntries(fields.map(field => [field, metadata[field]]))
    selected = { record, value, content }
    let acknowledgement
    try {
      acknowledgement = server.receive({ schemaVersion: 1, type: 'snapshot-progress-request', ...identity,
        requestSequence: metadata.workerRequestSequence, stage: value.stage.slice('worker-'.length), metadata: userMetadata })
    } finally { selected = undefined }
    if (acknowledgement.requestSequence !== metadata.workerRequestSequence || acknowledgement.requestSha256 !== metadata.workerRequestSha256 ||
        acknowledgement.checkpointSequence !== value.sequence || acknowledgement.checkpointBytes !== record.bytes ||
        acknowledgement.checkpointSha256 !== record.sha256) invalid('Worker acknowledgement does not match the saved checkpoint')
    lastGlobalSequence = value.sequence
    if (value.stage === 'worker-before-case') pending = true
    else if (value.stage === 'worker-after-case') { rows.push(nextRow); pending = false }
    else finished = true
  }
  const assessment = expectedButtons === 64 && finished && controlFields.every(field => controls[field] === true)
    ? assessSavedMenuComparison({ rows, controls }) : Object.freeze({ evaluated: false, materialGain: null })
  return Object.freeze({ rows: Object.freeze(rows), completedCases: rows.length, workerFinished: finished, assessment })
}
