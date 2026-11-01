import { join } from 'node:path'
import { isDeepStrictEqual, types } from 'node:util'
import { readSnapshotCheckpoint } from './saved-menu-snapshot-custody-collect.mjs'
import { directoryPin } from './saved-menu-snapshot-custody-prepare.mjs'
import { encodeSnapshotCheckpoint } from './saved-menu-snapshot-progress.mjs'
import { assessComparisonWorkerCheckpoints } from './saved-menu-comparison-checkpoints.mjs'

const identityFields = ['phase', 'childPid', 'parentPid', 'ownerSha256', 'rootDev', 'rootIno', 'rootUid', 'channelId']
const controlFields = ['matrixFinished', 'sourceIntegrity', 'fixtureIntegrity', 'resourcesPassed', 'actorsStopped', 'fixtureRemoved', 'resultSaved']
const fileIdentityFields = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs']
const maximumBytes = 512 * 1024
const invalid = message => { throw new TypeError(message) }

function ownRecord(input, fields) {
  if (!input || typeof input !== 'object' || types.isProxy(input)) invalid('Expected an own-data collector record')
  const prototype = Object.getPrototypeOf(input)
  if (prototype !== null && prototype !== Object.prototype) invalid('Expected a plain collector record')
  const keys = Reflect.ownKeys(input)
  if (keys.length !== fields.length || keys.some(key => typeof key !== 'string' || !fields.includes(key))) invalid('Unexpected collector fields')
  const entries = []
  for (const key of fields) {
    const descriptor = Object.getOwnPropertyDescriptor(input, key)
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) invalid('Collector accessors are unsupported')
    entries.push([key, descriptor.value])
  }
  return Object.freeze(Object.fromEntries(entries))
}

function readArray(input) {
  if (!input || typeof input !== 'object' || types.isProxy(input) || !Array.isArray(input)) invalid('Expected a bounded collector read array')
  const prototype = Object.getPrototypeOf(input)
  if (prototype !== null && prototype !== Array.prototype) invalid('Unexpected collector array prototype')
  const descriptor = Object.getOwnPropertyDescriptor(input, 'length')
  if (!descriptor || !Object.hasOwn(descriptor, 'value') || !Number.isSafeInteger(descriptor.value) ||
      descriptor.value < 0 || descriptor.value > 19) invalid('Collector reads exceed the worker request bound')
  const length = descriptor.value
  if (Reflect.ownKeys(input).length !== length + 1) invalid('Collector reads must be dense own data')
  const result = []
  for (let index = 0; index < length; index++) {
    const slot = Object.getOwnPropertyDescriptor(input, String(index))
    if (!slot || !Object.hasOwn(slot, 'value')) invalid('Collector array accessors or holes are unsupported')
    result.push(slot.value)
  }
  return result
}

function capture(options) {
  const config = ownRecord(options, ['identity', 'directory', 'directoryIdentity', 'expectedButtons', 'reads', 'controls'])
  const identity = ownRecord(config.identity, identityFields), controls = ownRecord(config.controls, controlFields)
  const directoryIdentity = ownRecord(config.directoryIdentity, ['path', 'dev', 'ino', 'uid', 'mode'])
  const { directory, expectedButtons } = config
  // Reuse the protocol and codec's pure common validation before any filesystem access.
  assessComparisonWorkerCheckpoints({ identity, directory, expectedButtons, checkpoints: [], controls })
  if (directoryIdentity.path !== directory || directoryIdentity.mode !== 0o40700 ||
      ['dev', 'ino', 'uid', 'mode'].some(field => !Number.isSafeInteger(directoryIdentity[field]) || directoryIdentity[field] < 0) ||
      String(directoryIdentity.dev) !== identity.rootDev || String(directoryIdentity.ino) !== identity.rootIno ||
      String(directoryIdentity.uid) !== identity.rootUid) invalid('Original collector directory identity does not match')
  let lastSequence = -1
  const reads = readArray(config.reads).map(input => {
    const entry = ownRecord(input, ['receipt', 'identity'])
    const receipt = ownRecord(entry.receipt, ['path', 'sequence', 'bytes', 'sha256'])
    const originalIdentity = ownRecord(entry.identity, fileIdentityFields)
    if (!Number.isSafeInteger(receipt.sequence) || receipt.sequence < 0 || receipt.sequence >= 128 ||
        receipt.sequence <= lastSequence || typeof receipt.path !== 'string' ||
        receipt.path !== join(directory, 'snapshot-progress-' + String(receipt.sequence).padStart(3, '0') + '.json') ||
        !Number.isSafeInteger(receipt.bytes) || receipt.bytes < 1 || receipt.bytes > maximumBytes ||
        typeof receipt.sha256 !== 'string' || !/^[a-f0-9]{64}$/u.test(receipt.sha256)) invalid('Invalid original checkpoint receipt')
    for (const field of fileIdentityFields) {
      if (typeof originalIdentity[field] !== 'string' || !/^(?:0|[1-9][0-9]{0,29})$/u.test(originalIdentity[field])) {
        invalid('Original checkpoint identity requires bounded decimal strings')
      }
    }
    if (originalIdentity.dev !== identity.rootDev || originalIdentity.uid !== identity.rootUid ||
        originalIdentity.mode !== String(0o100600) || originalIdentity.size !== String(receipt.bytes)) invalid('Original checkpoint identity does not match its receipt')
    lastSequence = receipt.sequence
    return Object.freeze({ receipt, identity: originalIdentity })
  })
  return Object.freeze({ identity, directory, directoryIdentity, expectedButtons, reads: Object.freeze(reads), controls })
}

function followedByDirectoryGuard(operation, guard) {
  let value, failed = false, failure
  try { value = operation() } catch (error) { failed = true; failure = error }
  try { guard() } catch (error) {
    if (failed) throw new AggregateError([failure, error], 'Checkpoint operation and directory guard failed', { cause: failure })
    throw error
  }
  if (failed) throw failure
  return value
}

/** Read only original parent receipts; origin and lifecycle controls remain caller obligations. */
export function collectComparisonWorkerCheckpoints(options) {
  const { identity, directory, directoryIdentity, expectedButtons, reads, controls } = capture(options)
  const guard = () => {
    if (!isDeepStrictEqual(directoryPin(directory, true), directoryIdentity)) invalid('Collector directory changed from its original identity')
  }
  const checkpoints = []
  for (const entry of reads) {
    guard()
    const checkpoint = followedByDirectoryGuard(() => {
      const { receipt, identity: originalIdentity } = entry
      const selected = readSnapshotCheckpoint(receipt.path)
      if (!isDeepStrictEqual(selected.identity, originalIdentity)) invalid('Checkpoint file identity does not match its original read')
      if (selected.bytes !== receipt.bytes || selected.sha256 !== receipt.sha256) invalid('Checkpoint receipt does not match')
      let parsed
      try { parsed = JSON.parse(selected.content.toString('utf8')) } catch { invalid('Checkpoint JSON is invalid') }
      const value = ownRecord(parsed, ['schemaVersion', 'sequence', 'stage', 'ownerSha256', 'metadata'])
      if (value.schemaVersion !== 1 || value.sequence !== receipt.sequence || value.ownerSha256 !== identity.ownerSha256 ||
          !['worker-before-case', 'worker-after-case', 'worker-finished'].includes(value.stage)) invalid('Checkpoint envelope does not match its original receipt')
      const canonical = encodeSnapshotCheckpoint({ sequence: value.sequence, stage: value.stage,
        ownerSha256: value.ownerSha256, metadata: value.metadata })
      if (!canonical.equals(selected.content)) invalid('Checkpoint bytes must use their canonical representation')
      return { path: receipt.path, bytes: receipt.bytes, sha256: receipt.sha256, value }
    }, guard)
    checkpoints.push(checkpoint)
  }
  const result = followedByDirectoryGuard(() => assessComparisonWorkerCheckpoints({
    identity, directory, expectedButtons, checkpoints, controls,
  }), guard)
  return Object.freeze({ ...result, files: reads })
}
