import { createHash } from 'node:crypto'
import { isAbsolute, join, resolve } from 'node:path'
import { types } from 'node:util'
import { encodeSnapshotCheckpoint } from './saved-menu-snapshot-progress.mjs'

const identityFields = ['phase', 'childPid', 'parentPid', 'ownerSha256', 'rootDev', 'rootIno', 'rootUid', 'channelId']
const requestFields = ['schemaVersion', 'type', ...identityFields, 'requestSequence', 'stage', 'metadata']
const reserved = ['workerRequestSequence', 'workerRequestSha256', 'workerChannelId', 'workerChildPid']
const maximumCheckpointBytes = 512 * 1024
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const invalid = message => { throw new TypeError(message) }

function ownRecord(value, fields, maximum = fields?.length ?? 44) {
  if (!value || typeof value !== 'object' || types.isProxy(value)) invalid('Progress requires an own-data record')
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) invalid('Progress requires a plain record')
  const keys = Reflect.ownKeys(value)
  if (keys.length > maximum || fields && keys.length !== fields.length) invalid('Progress record field count is invalid')
  const result = Object.create(null)
  for (const key of keys) {
    if (typeof key !== 'string' || fields && !fields.includes(key)) invalid('Progress record fields are invalid')
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) invalid('Progress requires own data values')
    result[key] = descriptor.value
  }
  if (fields && fields.some(field => !Object.hasOwn(result, field))) invalid('Progress record fields are missing')
  return result
}
function normalizedIdentity(input) {
  const value = ownRecord(input, identityFields)
  if (typeof value.phase !== 'string' || !/^[a-z0-9-]{1,40}$/u.test(value.phase)) invalid('Invalid progress phase')
  if (!Number.isSafeInteger(value.childPid) || value.childPid <= 1 || !Number.isSafeInteger(value.parentPid) ||
      value.parentPid <= 1 || value.childPid === value.parentPid) invalid('Invalid progress process identities')
  for (const field of ['ownerSha256', 'channelId']) {
    if (typeof value[field] !== 'string' || !/^[a-f0-9]{64}$/u.test(value[field])) invalid('Invalid progress channel identity')
  }
  for (const field of ['rootDev', 'rootIno', 'rootUid']) {
    if (typeof value[field] !== 'string' || !/^(?:0|[1-9][0-9]{0,19})$/u.test(value[field]) ||
        BigInt(value[field]) > 18446744073709551615n) invalid('Invalid progress root identity')
  }
  return Object.freeze(Object.fromEntries(identityFields.map(field => [field, value[field]])))
}
function normalizedMetadata(input) {
  const record = ownRecord(input, undefined, 44)
  for (const [key, value] of Object.entries(record)) {
    const scalar = value === null || typeof value === 'boolean' ||
      typeof value === 'string' && Buffer.byteLength(value) <= 4096 ||
      typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= Number.MAX_SAFE_INTEGER
    if (!/^[A-Za-z][A-Za-z0-9]{0,63}$/u.test(key) || reserved.includes(key) || !scalar) invalid('Invalid progress scalar metadata')
  }
  return Object.freeze(Object.fromEntries(Object.keys(record).sort().map(key => [key, record[key]])))
}
function normalizedRequest(input, expected) {
  const value = ownRecord(input, requestFields)
  if (value.schemaVersion !== 1 || value.type !== 'snapshot-progress-request') invalid('Invalid progress request envelope')
  const identity = normalizedIdentity(Object.fromEntries(identityFields.map(field => [field, value[field]])))
  for (const field of identityFields) if (identity[field] !== expected[field]) invalid('Progress channel identity does not match')
  if (!Number.isSafeInteger(value.requestSequence) || value.requestSequence < 0 || value.requestSequence >= 128) invalid('Progress request sequence exceeds its bound')
  if (typeof value.stage !== 'string' || !/^[a-z0-9-]{1,73}$/u.test(value.stage)) invalid('Invalid progress request stage')
  const metadata = normalizedMetadata(value.metadata)
  const request = Object.freeze({ schemaVersion: 1, type: 'snapshot-progress-request', ...identity,
    requestSequence: value.requestSequence, stage: value.stage, metadata })
  const text = JSON.stringify(request) + '\n'
  if (Buffer.byteLength(text) > maximumCheckpointBytes) invalid('Progress request exceeds its encoded bound')
  const requestSha256 = sha(text)
  const persistedMetadata = Object.freeze({ ...metadata, workerRequestSequence: request.requestSequence, workerRequestSha256: requestSha256,
    workerChannelId: identity.channelId, workerChildPid: identity.childPid })
  // Reserve the longest possible global checkpoint sequence before invoking the writer.
  encodeSnapshotCheckpoint({ sequence: 127, stage: 'worker-' + request.stage, ownerSha256: expected.ownerSha256, metadata: persistedMetadata })
  return { request, requestSha256, persistedMetadata }
}
function savedReceipt(input, directory, lastSequence, stage, metadata, ownerSha256) {
  const value = ownRecord(input, ['path', 'sequence', 'bytes', 'sha256'])
  if (!Number.isSafeInteger(value.sequence) || value.sequence < 0 || value.sequence >= 128 || value.sequence <= lastSequence) invalid('Invalid saved checkpoint sequence')
  if (typeof value.path !== 'string' || value.path !== join(directory, 'snapshot-progress-' + String(value.sequence).padStart(3, '0') + '.json')) invalid('Saved checkpoint path does not match')
  if (!Number.isSafeInteger(value.bytes) || value.bytes < 1 || value.bytes > maximumCheckpointBytes ||
      typeof value.sha256 !== 'string' || !/^[a-f0-9]{64}$/u.test(value.sha256)) invalid('Invalid saved checkpoint receipt')
  const bytes = encodeSnapshotCheckpoint({ sequence: value.sequence, stage, ownerSha256, metadata })
  if (bytes.length !== value.bytes || sha(bytes) !== value.sha256) invalid('Saved checkpoint content does not match the request')
  return value
}

/** Trusted synchronous parent writer only; this protocol grants no filesystem or PID authority. */
export function createSnapshotProgressServer(options) {
  const config = ownRecord(options, ['identity', 'directory', 'writeCheckpoint'])
  const identity = normalizedIdentity(config.identity), directory = config.directory, writeCheckpoint = config.writeCheckpoint
  if (typeof directory !== 'string' || directory.includes('\0') || Buffer.byteLength(directory) > 4096 ||
      !isAbsolute(directory) || resolve(directory) !== directory) invalid('Invalid supervisor progress directory')
  if (typeof writeCheckpoint !== 'function' || types.isProxy(writeCheckpoint)) invalid('A trusted synchronous checkpoint writer is required')
  let nextRequestSequence = 0, lastCheckpointSequence = -1, busy = false, failed = false, failure
  return Object.freeze({
    receive(input) {
      if (failed) throw new Error('Worker progress channel is failed', { cause: failure })
      if (busy) {
        const error = new TypeError('Worker progress request is already in progress')
        failed = true; failure = error
        throw error
      }
      busy = true
      try {
        const { request, requestSha256, persistedMetadata } = normalizedRequest(input, identity)
        if (request.requestSequence !== nextRequestSequence) invalid('Progress request sequence is not contiguous')
        const stage = 'worker-' + request.stage
        const receipt = writeCheckpoint(stage, persistedMetadata)
        if (failed) throw failure
        const saved = savedReceipt(receipt, directory, lastCheckpointSequence, stage, persistedMetadata, identity.ownerSha256)
        nextRequestSequence++; lastCheckpointSequence = saved.sequence
        return Object.freeze({ schemaVersion: 1, type: 'snapshot-progress-ack', ...identity, requestSequence: request.requestSequence,
          requestSha256, checkpointSequence: saved.sequence, checkpointBytes: saved.bytes, checkpointSha256: saved.sha256 })
      } catch (error) {
        if (!failed) { failed = true; failure = error; throw error }
        if (Object.is(error, failure)) throw error
        failure = new AggregateError([error, failure], 'Progress persistence and channel failure', { cause: error })
        throw failure
      } finally { busy = false }
    },
  })
}

const ProgressPromise = Promise
const acknowledgementFields = ['schemaVersion', 'type', ...identityFields, 'requestSequence', 'requestSha256',
  'checkpointSequence', 'checkpointBytes', 'checkpointSha256']
function normalizedAcknowledgement(input, prepared, lastCheckpointSequence) {
  const value = ownRecord(input, acknowledgementFields)
  if (value.schemaVersion !== 1 || value.type !== 'snapshot-progress-ack') invalid('Invalid progress acknowledgement envelope')
  for (const field of identityFields) if (value[field] !== prepared.request[field]) invalid('Progress acknowledgement channel does not match')
  if (value.requestSequence !== prepared.request.requestSequence || value.requestSha256 !== prepared.requestSha256) invalid('Progress acknowledgement request does not match')
  if (!Number.isSafeInteger(value.checkpointSequence) || value.checkpointSequence < 0 || value.checkpointSequence >= 128 ||
      value.checkpointSequence <= lastCheckpointSequence) invalid('Invalid acknowledged checkpoint sequence')
  if (!Number.isSafeInteger(value.checkpointBytes) || value.checkpointBytes < 1 || value.checkpointBytes > maximumCheckpointBytes ||
      typeof value.checkpointSha256 !== 'string' || !/^[a-f0-9]{64}$/u.test(value.checkpointSha256)) invalid('Invalid acknowledged checkpoint receipt')
  const bytes = encodeSnapshotCheckpoint({ sequence: value.checkpointSequence, stage: 'worker-' + prepared.request.stage,
    ownerSha256: prepared.request.ownerSha256, metadata: prepared.persistedMetadata })
  if (bytes.length !== value.checkpointBytes || sha(bytes) !== value.checkpointSha256) invalid('Acknowledged checkpoint content does not match')
  return Object.freeze({ schemaVersion: 1, type: 'snapshot-progress-ack',
    ...Object.fromEntries(identityFields.map(field => [field, value[field]])),
    requestSequence: value.requestSequence, requestSha256: value.requestSha256, checkpointSequence: value.checkpointSequence,
    checkpointBytes: value.checkpointBytes, checkpointSha256: value.checkpointSha256 })
}

/** Trusted callback-style boolean-returning send port; the caller supplies observed disconnects. */
export function createSnapshotProgressClient(options) {
  const config = ownRecord(options, ['identity', 'send']), identity = normalizedIdentity(config.identity), send = config.send
  if (typeof send !== 'function' || types.isProxy(send)) invalid('A trusted callback-style progress send port is required')
  let nextSequence = 0, lastCheckpointSequence = -1, pending
  let failed = false, failure, disconnected = false, draining = false, drainPromise, resolveDrain, rejectDrain, drainSettled = false

  function pump() {
    const selected = pending
    if (selected) {
      if (failed && !selected.requestSettled && !selected.inCall) {
        selected.requestSettled = true; selected.reject(failure)
      }
      if (!failed && !selected.requestSettled && selected.acknowledgement && selected.sendSettled && !selected.inCall) {
        selected.requestSettled = true
        nextSequence++; lastCheckpointSequence = selected.acknowledgement.checkpointSequence
        selected.resolve(selected.acknowledgement)
      }
      // Neither abort nor disconnect proves that the native send callback has retired.
      if (selected.requestSettled && !selected.inCall && selected.sendSettled) pending = undefined
    }
    if (draining && !pending && !drainSettled) {
      drainSettled = true
      if (failed) rejectDrain(failure)
      else resolveDrain(Object.freeze({ requestsAcknowledged: nextSequence, lastCheckpointSequence }))
    }
  }
  function fail(reason) {
    if (!failed) { failed = true; failure = reason }
    else if (!Object.is(reason, failure)) failure = new AggregateError([reason, failure], 'Progress channel and transport failure', { cause: reason })
    pump()
  }
  function abort(reason = new Error('Worker progress aborted')) {
    if (!failed) fail(reason)
    else pump()
  }
  function disconnect(reason = new Error('Worker progress channel disconnected')) {
    if (disconnected) return
    disconnected = true
    fail(reason)
  }
  function onSend(selected, error) {
    // Native callbacks must not throw into their caller. At most one duplicate detail is retained per send.
    try {
      if (selected.sendSettled) {
        if (selected.duplicateSeen) return
        selected.duplicateSeen = true
        const duplicate = new TypeError('Progress send callback was repeated')
        if (error !== null && error !== undefined) fail(new AggregateError([error, duplicate], 'Native send failure and duplicate callback', { cause: error }))
        else fail(duplicate)
        return
      }
      selected.sendSettled = true
      if (error !== null && error !== undefined) fail(error)
      else pump()
    } catch (error) { fail(error) }
  }
  return Object.freeze({
    request(stage, metadata) {
      if (failed) throw new Error('Worker progress client is failed', { cause: failure })
      if (pending || draining) {
        const error = new TypeError(draining ? 'Worker progress client is draining' : 'A progress request is already pending')
        fail(error); throw error
      }
      let prepared
      try {
        prepared = normalizedRequest({ schemaVersion: 1, type: 'snapshot-progress-request', ...identity,
          requestSequence: nextSequence, stage, metadata }, identity)
      } catch (error) { fail(error); throw error }
      let resolveRequest, rejectRequest
      const promise = new ProgressPromise((resolve, reject) => { resolveRequest = resolve; rejectRequest = reject })
      const selected = { prepared, resolve: resolveRequest, reject: rejectRequest, requestSettled: false,
        sendSettled: false, duplicateSeen: false, inCall: true, acknowledgement: undefined }
      pending = selected
      try {
        const result = send(prepared.request, error => onSend(selected, error))
        if (typeof result !== 'boolean') invalid('Progress send must return a boolean')
      } catch (error) { fail(error) }
      finally { selected.inCall = false; pump() }
      return promise
    },
    receive(input) {
      if (failed) throw new Error('Worker progress client is failed', { cause: failure })
      try {
        if (!pending || pending.requestSettled || pending.acknowledgement) invalid('No unacknowledged progress request is pending')
        pending.acknowledgement = normalizedAcknowledgement(input, pending.prepared, lastCheckpointSequence)
        pump()
      } catch (error) { fail(error); throw error }
    },
    abort, disconnect,
    drain() {
      if (drainPromise) return drainPromise
      draining = true
      drainPromise = new ProgressPromise((resolve, reject) => { resolveDrain = resolve; rejectDrain = reject })
      pump()
      return drainPromise
    },
  })
}
