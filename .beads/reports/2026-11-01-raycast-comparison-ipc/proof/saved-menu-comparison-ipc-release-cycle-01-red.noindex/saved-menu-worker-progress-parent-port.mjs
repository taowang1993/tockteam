import { types } from 'node:util'
import { createSnapshotProgressServer } from './saved-menu-worker-progress.mjs'

const PortPromise = Promise

function ownConfiguration(value) {
  const fields = ['identity', 'directory', 'writeCheckpoint', 'send']
  if (!value || typeof value !== 'object' || types.isProxy(value)) throw new TypeError('Require an own parent progress configuration')
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) throw new TypeError('Require a plain parent progress configuration')
  const descriptors = Object.getOwnPropertyDescriptors(value), keys = Reflect.ownKeys(descriptors)
  if (keys.length !== fields.length || keys.some(key => !fields.includes(key))) throw new TypeError('Invalid parent progress configuration fields')
  const copy = Object.create(null)
  for (const field of fields) {
    const descriptor = descriptors[field]
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) throw new TypeError('Require own parent progress data values')
    copy[field] = descriptor.value
  }
  return copy
}

/** Trusted synchronous writer and callback-style boolean send; callers own IPC events and actor deadlines. */
export function createSnapshotProgressParentPort(options) {
  const config = ownConfiguration(options), send = config.send
  if (typeof send !== 'function' || types.isProxy(send)) throw new TypeError('A trusted parent acknowledgement send port is required')
  const server = createSnapshotProgressServer({ identity: config.identity, directory: config.directory, writeCheckpoint: config.writeCheckpoint })
  const pending = new Set()
  let acknowledgementsSent = 0, lastCheckpointSequence = -1, receiving = 0
  let failed = false, failure, disconnected = false, sealed = false
  let drainPromise, resolveDrain, rejectDrain, drainSettled = false

  function finishDrain() {
    // A synchronous writer may request drain before its accepted send record exists.
    if (!sealed || receiving !== 0 || pending.size !== 0 || drainSettled) return
    drainSettled = true
    if (failed) rejectDrain(failure)
    else resolveDrain(Object.freeze({ acknowledgementsSent, lastCheckpointSequence }))
  }
  function pump(selected) {
    if (!selected.inCall) {
      if (!selected.deliverySettled) {
        if (failed) { selected.deliverySettled = true; selected.reject(failure) }
        else if (selected.sendSettled) {
          selected.deliverySettled = true
          acknowledgementsSent++
          selected.resolve(selected.acknowledgement)
        }
      }
      // Neither a stop reason nor a disconnected channel retires a native callback.
      if (selected.deliverySettled && selected.sendSettled) pending.delete(selected)
    }
    finishDrain()
  }
  function fail(reason) {
    if (!failed) { failed = true; failure = reason }
    else if (!Object.is(reason, failure)) failure = new AggregateError([reason, failure], 'Parent progress and acknowledgement failure', { cause: reason })
    for (const selected of pending) pump(selected)
    finishDrain()
  }
  function onSend(selected, error) {
    // At most one duplicate detail per bounded send; never throw from a native callback.
    try {
      if (selected.sendSettled) {
        if (selected.duplicateSeen) return
        selected.duplicateSeen = true
        const duplicate = new TypeError('Parent acknowledgement callback was repeated')
        if (error !== null && error !== undefined) fail(new AggregateError([error, duplicate], 'Native acknowledgement failure and duplicate callback', { cause: error }))
        else fail(duplicate)
        return
      }
      selected.sendSettled = true
      if (error !== null && error !== undefined) fail(error)
      else pump(selected)
    } catch (reason) { fail(reason) }
  }
  function abort(reason = new Error('Parent progress aborted')) {
    if (!failed) fail(reason)
    else finishDrain()
  }
  function disconnect(reason = new Error('Parent progress channel disconnected')) {
    if (disconnected) return
    disconnected = true
    fail(reason)
  }
  return Object.freeze({
    receive(input) {
      if (failed) throw new Error('Parent progress port is failed', { cause: failure })
      if (sealed) {
        const error = new TypeError('Parent progress port is draining')
        fail(error); throw error
      }
      receiving++
      try {
        let acknowledgement
        try {
          // The server validates contiguous request 0..127 and the checked writer receipt.
          acknowledgement = server.receive(input)
          if (failed) throw failure
        } catch (reason) { fail(reason); throw reason }
        let resolveDelivery, rejectDelivery
        const promise = new PortPromise((resolve, reject) => { resolveDelivery = resolve; rejectDelivery = reject })
        const selected = { acknowledgement, resolve: resolveDelivery, reject: rejectDelivery,
          inCall: true, sendSettled: false, deliverySettled: false, duplicateSeen: false }
        pending.add(selected)
        lastCheckpointSequence = acknowledgement.checkpointSequence
        try {
          const result = send(acknowledgement, error => onSend(selected, error))
          if (typeof result !== 'boolean') throw new TypeError('Parent acknowledgement send must return a boolean')
        } catch (reason) { fail(reason) }
        finally { selected.inCall = false; pump(selected) }
        return promise
      } finally { receiving--; finishDrain() }
    },
    abort, disconnect,
    drain() {
      if (drainPromise) return drainPromise
      sealed = true
      drainPromise = new PortPromise((resolve, reject) => { resolveDrain = resolve; rejectDrain = reject })
      finishDrain()
      return drainPromise
    },
  })
}
