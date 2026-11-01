import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { types } from 'node:util'
import { createSnapshotProgressParentPort } from './saved-menu-worker-progress-parent-port.mjs'

const repository = '/Users/taowang/projects/tockteam'
const node = join(repository, '.stage/node-runtime/bin/node')
const base = fileURLToPath(new URL('.', import.meta.url))
const native = Object.freeze({ mkdir: fs.mkdirSync, rmdir: fs.rmdirSync, stat: fs.lstatSync, realpath: fs.realpathSync, names: fs.readdirSync })
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
function ownRecord(value, fields) {
  assert.ok(value && typeof value === 'object' && !types.isProxy(value))
  assert.ok(Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
  const descriptors = Object.getOwnPropertyDescriptors(value)
  assert.deepEqual(Reflect.ownKeys(descriptors).sort(), [...fields].sort())
  return Object.fromEntries(fields.map(field => {
    assert.ok(Object.hasOwn(descriptors[field], 'value'))
    return [field, descriptors[field].value]
  }))
}
function packetType(value) {
  assert.ok(value && typeof value === 'object' && !types.isProxy(value))
  const descriptor = Object.getOwnPropertyDescriptor(value, 'type')
  assert.ok(descriptor && Object.hasOwn(descriptor, 'value') && typeof descriptor.value === 'string')
  return descriptor.value
}
function directoryPin(path) {
  const stat = native.stat(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(native.realpath(path), path); assert.equal(stat.uid, process.getuid()); assert.equal(stat.mode & 0o777, 0o700)
  return { path, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
}
function observe(promise) {
  assert.ok(types.isPromise(promise))
  const record = { status: 'pending', value: undefined, done: undefined }
  record.done = Reflect.apply(Promise.prototype.then, promise, [
    value => { record.status = 'fulfilled'; record.value = value },
    reason => { record.status = 'rejected'; record.value = reason },
  ])
  return record
}
async function bounded(promise, milliseconds, label) {
  let timer
  try {
    return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(label)), milliseconds) })])
  } finally { clearTimeout(timer) }
}
function sendControl(child, packet) {
  let inCall = true, callbackSeen = false, failed = false, failure, callbacks = 0
  let resolveWork, rejectWork, resolveRetirement
  const work = new Promise((resolve, reject) => { resolveWork = resolve; rejectWork = reject })
  const retirement = new Promise(resolve => { resolveRetirement = resolve })
  const observed = observe(work)
  const pump = () => { if (!inCall) { if (failed) rejectWork(failure); else if (callbackSeen) resolveWork() } }
  try {
    const result = child.send(packet, error => {
      callbacks++
      if (callbackSeen) { failed = true; failure = new Error('Control callback repeated'); pump(); return }
      callbackSeen = true; resolveRetirement()
      if (error !== null && error !== undefined) { failed = true; failure = error }
      pump()
    })
    if (typeof result !== 'boolean') throw new TypeError('Native control send must return a boolean')
  } catch (reason) { failed = true; failure = reason }
  finally { inCall = false; pump() }
  return { observed, retirement, get callbackSeen() { return callbackSeen }, get callbacks() { return callbacks } }
}

export async function runComparisonHarnessIpcActor(t, context, mode, ownerSha256, writeCheckpoint) {
  assert.ok(['saved', 'resource-refused'].includes(mode))
  const temporary = join(base, 'progress-ipc-tmp-' + randomUUID() + '.noindex')
  let temporaryPin, temporaryCreated = false, temporaryRemoved = false
  let child, capturedPid, identity, exited = false, closed = false, terminal, parent, releaseSend, stopSend, parentDrain
  let listenersRemoved = false
  let expectedDisconnect = false, released = false, continued, interrupted, listening, writerFailed = false, writerError
  let faulted = false, fault, primaryFailed = false, primary, acknowledgementSends = 0, acknowledgementCallbacks = 0
  let resolveClose, resolveSpawn, rejectSpawn, resolveListening, rejectListening, forcedStop = false
  const close = new Promise(resolve => { resolveClose = resolve })
  const spawned = new Promise((resolve, reject) => { resolveSpawn = resolve; rejectSpawn = reject })
  const ready = new Promise((resolve, reject) => { resolveListening = resolve; rejectListening = reject })
  spawned.then(() => undefined, () => undefined); ready.then(() => undefined, () => undefined)
  const deliveries = [], cleanupErrors = [], output = [], errors = []
  const listeners = []
  const listen = (emitter, event, callback, once = false) => {
    assert.ok(listeners.length < 16)
    listeners.push({ emitter, event, callback })
    emitter[once ? 'once' : 'on'](event, callback)
  }
  let outputBytes = 0, errorBytes = 0
  const controlFields = ['type', 'phase', 'childPid', 'parentPid', 'ownerSha256', 'channelId']
  const channelId = hash(context.root + '/' + randomUUID())
  const noteFault = reason => {
    if (!faulted) { faulted = true; fault = reason }
    rejectSpawn(reason); rejectListening(reason)
    if (parent) parent.abort(reason)
  }
  context.requireQuiescent(() => closed && listenersRemoved && temporaryRemoved && (!releaseSend || releaseSend.callbackSeen) && (!stopSend || stopSend.callbackSeen) && (!parent || parentDrain?.status !== 'pending' && parentDrain !== undefined))
  t.diagnostic(JSON.stringify({ event: 'progress-ipc-temporary-planned', mode, path: temporary }))
  try {
    assert.throws(() => native.stat(temporary), { code: 'ENOENT' })
    native.mkdir(temporary, { mode: 0o700 }); temporaryCreated = true
    temporaryPin = directoryPin(temporary); assert.deepEqual(native.names(temporary), [])
    const env = { HOME: process.env.HOME, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C', NODE_DISABLE_COMPILE_CACHE: '1', TMPDIR: temporary, TMP: temporary, TEMP: temporary }
    child = spawn(node, [join(base, 'saved-menu-comparison-guarded-harness-ipc-child.mjs'), ownerSha256, channelId, mode],
      { cwd: repository, env, detached: false, shell: false, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] })
    listen(child, 'spawn', () => {
      try {
        capturedPid = child.pid; assert.ok(Number.isSafeInteger(capturedPid) && capturedPid > 1 && capturedPid !== process.pid)
        resolveSpawn()
      } catch (reason) { noteFault(reason) }
    }, true)
    listen(child, 'error', reason => noteFault(reason), true)
    listen(child, 'exit', () => { exited = true }, true)
    listen(child, 'close', (code, signal) => {
      closed = true; terminal = { code, signal }; resolveClose(terminal)
      if (!listening) rejectListening(new Error('IPC child closed before listening'))
    }, true)
    listen(child, 'disconnect', () => {
      if (!expectedDisconnect && !continued) {
        const reason = new Error('Unexpected IPC child disconnect')
        if (parent) parent.disconnect(reason)
        noteFault(reason)
      }
    })
    const collect = (chunk, target, stderr = false) => {
      const size = stderr ? (errorBytes += chunk.length) : (outputBytes += chunk.length)
      if (size > (stderr ? 8192 : 32768)) { noteFault(new Error('IPC child output exceeded its bound')); return }
      target.push(Buffer.from(chunk))
    }
    listen(child.stdout, 'data', chunk => collect(chunk, output)); listen(child.stderr, 'data', chunk => collect(chunk, errors, true))
    listen(child.stdout, 'error', noteFault); listen(child.stderr, 'error', noteFault)
    listen(child, 'message', packet => {
      try {
        const type = packetType(packet)
        if (type === 'listening') {
          assert.equal(listening, undefined)
          listening = ownRecord(packet, controlFields); resolveListening(listening)
        } else if (type === 'snapshot-progress-request') {
          assert.ok(released && parent && !closed && !writerFailed)
          try {
            const delivery = observe(parent.receive(packet))
            deliveries.push(delivery)
            delivery.done.then(() => { if (delivery.status === 'rejected' && !writerFailed) noteFault(delivery.value) })
          } catch (reason) {
            writerFailed = true; writerError = reason
            expectedDisconnect = true
            // The peer must close its endpoint after drain so Node receives IPC EOF.
            stopSend = sendControl(child, { type: 'stop', ...identity })
            stopSend.observed.done.then(() => { if (stopSend.observed.status === 'rejected') noteFault(stopSend.observed.value) })
          }
        } else if (type === 'continued') {
          assert.equal(continued, undefined); assert.equal(interrupted, undefined); assert.ok(released)
          continued = ownRecord(packet, [...controlFields, 'summary', 'acknowledgements', 'progressCallbacks'])
          assert.deepEqual(Object.fromEntries(controlFields.map(field => [field, continued[field]])),
            { type: 'continued', phase: 'ipc-proof', childPid: capturedPid, parentPid: process.pid, ownerSha256, channelId })
        } else if (type === 'interrupted') {
          assert.equal(mode, 'resource-refused'); assert.ok(released)
          assert.equal(interrupted, undefined); assert.equal(continued, undefined)
          interrupted = ownRecord(packet, controlFields)
          assert.deepEqual(interrupted, { type: 'interrupted', phase: 'ipc-proof', childPid: capturedPid, parentPid: process.pid, ownerSha256, channelId })
          expectedDisconnect = true
        } else throw new TypeError('Unexpected IPC fixture message')
      } catch (reason) { noteFault(reason) }
    })
    await bounded(spawned, 2000, 'IPC child did not spawn')
    await bounded(ready, 3000, 'IPC child did not listen')
    const partialIdentity = { type: 'listening', phase: 'ipc-proof', childPid: capturedPid, parentPid: process.pid, ownerSha256, channelId }
    assert.deepEqual(listening, partialIdentity)
    if (faulted) throw fault
    identity = Object.freeze({ phase: 'ipc-proof', childPid: capturedPid, parentPid: process.pid, ownerSha256,
      rootDev: String(context.owner.dev), rootIno: String(context.owner.ino), rootUid: String(context.owner.uid), channelId })
    // This is the actual synchronous callback API, not a Promise-returning adapter.
    parent = createSnapshotProgressParentPort({ identity, directory: context.root, writeCheckpoint,
      send(packet, callback) {
        acknowledgementSends++
        return child.send(packet, reason => { acknowledgementCallbacks++; callback(reason) })
      },
    })
    released = true
    releaseSend = sendControl(child, { type: 'captured', ...identity })
    await bounded(releaseSend.observed.done, 2000, 'IPC release did not settle')
    if (releaseSend.observed.status === 'rejected') throw releaseSend.observed.value
    await bounded(close, 25000, 'IPC child did not close')
    if (faulted) throw fault
  } catch (reason) { primaryFailed = true; primary = reason }
  finally {
    if (child && !closed) {
      try {
        expectedDisconnect = true
        if (!exited && capturedPid !== undefined) { forcedStop = true; child.kill('SIGTERM') }
        try { await bounded(close, 2000, 'Owned IPC child did not close after stop') }
        catch (reason) {
          if (!exited && capturedPid !== undefined) { forcedStop = true; child.kill('SIGKILL') }
          await bounded(close, 2000, 'Owned IPC child close remains unconfirmed')
        }
      } catch (reason) { cleanupErrors.push(reason) }
    }
    if (releaseSend) {
      try { await bounded(releaseSend.retirement, 2000, 'Native release callback retirement remains unconfirmed') }
      catch (reason) { cleanupErrors.push(reason) }
    }
    if (stopSend) {
      try { await bounded(stopSend.retirement, 2000, 'Native stop callback retirement remains unconfirmed') }
      catch (reason) { cleanupErrors.push(reason) }
    }
    if (parent) {
      parentDrain = observe(parent.drain())
      try { await bounded(parentDrain.done, 2000, 'Parent acknowledgement drain remains pending') }
      catch (reason) { cleanupErrors.push(reason) }
    }
    const parentRetired = !parent || parentDrain !== undefined && parentDrain.status !== 'pending'
    if (closed && parentRetired && (!releaseSend || releaseSend.callbackSeen) && (!stopSend || stopSend.callbackSeen)) {
      try {
        await bounded(Promise.all([...deliveries.map(record => record.done), ...(releaseSend ? [releaseSend.observed.done] : []), ...(stopSend ? [stopSend.observed.done] : [])]), 2000, 'Parent delivery observers remain pending')
        for (const { emitter, event, callback } of listeners) emitter.removeListener(event, callback)
        for (const { emitter, event, callback } of listeners) assert.equal(emitter.listeners(event).includes(callback), false)
        listenersRemoved = true
      } catch (reason) { cleanupErrors.push(reason) }
    }
    if (temporaryCreated && closed && parentRetired && listenersRemoved && (!releaseSend || releaseSend.callbackSeen) && (!stopSend || stopSend.callbackSeen)) {
      try {
        assert.deepEqual(directoryPin(temporary), temporaryPin); assert.deepEqual(native.names(temporary), [])
        native.rmdir(temporary); assert.throws(() => native.stat(temporary), { code: 'ENOENT' }); temporaryRemoved = true
      } catch (reason) { cleanupErrors.push(reason) }
    }
    t.diagnostic(JSON.stringify({ event: 'progress-ipc-actor-cleanup', mode, pid: capturedPid ?? null, parentPid: process.pid,
      closed, terminal: terminal ?? null, forcedStop, temporary, temporaryRemoved, releaseCallbackRetired: !releaseSend || releaseSend.callbackSeen,
      acknowledgementSends, acknowledgementCallbacks, listenersRemoved, stopControlSent: Boolean(stopSend), stopCallbackRetired: !stopSend || stopSend.callbackSeen,
      parentDrainStatus: parentDrain?.status ?? 'not-created', interruptedControlObserved: Boolean(interrupted), fullGoalComplete: false }))
    t.diagnostic(JSON.stringify({ event: 'comparison-harness-ipc-child-output', mode, stdoutBytes: outputBytes, stderrBytes: errorBytes,
      stdoutTruncated: outputBytes > 32768, stderrTruncated: errorBytes > 8192, stdout: Buffer.concat(output).toString('utf8'), stderr: Buffer.concat(errors).toString('utf8'), fullGoalComplete: false }))
  }
  if (faulted && !primaryFailed) { primaryFailed = true; primary = fault }
  if (primaryFailed && cleanupErrors.length) throw new AggregateError([primary, ...cleanupErrors], 'IPC actor proof and cleanup failed', { cause: primary })
  if (primaryFailed) throw primary
  if (cleanupErrors.length) throw new AggregateError(cleanupErrors, 'IPC actor cleanup failed', { cause: cleanupErrors[0] })
  assert.equal(closed, true); assert.equal(forcedStop, false); assert.equal(temporaryRemoved, true)
  assert.equal(listenersRemoved, true)
  assert.equal(releaseSend.callbacks, 1); assert.equal(errorBytes, 0)
  if (stopSend) { assert.equal(stopSend.callbacks, 1); assert.equal(stopSend.observed.status, 'fulfilled') }
  assert.equal(acknowledgementCallbacks, acknowledgementSends)
  const lines = Buffer.concat(output, outputBytes).toString('utf8').trim().split('\n')
  assert.equal(lines.length, 1)
  const childResult = JSON.parse(lines[0])
  assert.equal(childResult.event, 'progress-ipc-child-result'); assert.equal(childResult.pid, capturedPid); assert.equal(childResult.parentPid, process.pid)
  assert.equal(childResult.drainSettled, true); assert.equal(childResult.controlPending, 0); assert.equal(childResult.listenerCleanupComplete, true)
  return { identity, terminal, continued, interrupted, childResult, deliveries, writerFailed, writerError, parentDrain, acknowledgementSends }
}

