import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import { types } from 'node:util'
import { describeFullSetupFailure } from './saved-menu-full-setup-failure.mjs'
import { SNAPSHOT_DEADLINE_LIMITS } from './saved-menu-snapshot-deadlines.mjs'
import { createSnapshotResourceBoundary } from './saved-menu-snapshot-resources.mjs'
import { createSnapshotProgressParentPort } from './saved-menu-worker-progress-parent-port.mjs'

const repository = '/Users/taowang/projects/tockteam'
const node = join(repository, '.stage/node-runtime/bin/node')
const phase = 'full-setup-probe'
const childName = 'saved-menu-full-setup-probe-child-05.mjs'
const identityFields = ['phase', 'childPid', 'parentPid', 'ownerSha256', 'rootDev', 'rootIno', 'rootUid', 'channelId']
const envelopeFields = ['event', 'phase', 'childPid', 'parentPid', 'ownerSha256', 'channelId']
const resourceFields = ['availableMemory', 'constrainedMemory', 'freeMemory', 'totalMemory', 'rss', 'heapTotal', 'heapUsed', 'external', 'arrayBuffers', 'diskFreeBytes']
const resourceRecordFields = ['stage', ...resourceFields, 'constrainedMemoryState', 'promiseObservation', 'passed', 'issues']
const native = Object.freeze({ stat: fs.lstatSync, fstat: fs.fstatSync, realpath: fs.realpathSync,
  mkdir: fs.mkdirSync, rmdir: fs.rmdirSync, names: fs.readdirSync, open: fs.openSync,
  write: fs.writeFileSync, read: fs.readSync, fsync: fs.fsyncSync, close: fs.closeSync })
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const fileIdentity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const normalFunction = fn => typeof fn === 'function' && !types.isProxy(fn) &&
  !types.isAsyncFunction(fn) && !types.isGeneratorFunction(fn) &&
  ![Object.getPrototypeOf(function* () {}), Object.getPrototypeOf(async function* () {})].includes(Object.getPrototypeOf(fn))
function ownRecord(value, names) {
  assert.ok(value && typeof value === 'object' && !types.isProxy(value))
  assert.ok([Object.prototype, null].includes(Object.getPrototypeOf(value)))
  const descriptors = Object.getOwnPropertyDescriptors(value)
  assert.deepEqual(Reflect.ownKeys(descriptors).sort(), [...names].sort())
  return Object.fromEntries(names.map(name => {
    assert.ok(Object.hasOwn(descriptors[name], 'value'))
    return [name, descriptors[name].value]
  }))
}
function packetType(value) {
  assert.ok(value && typeof value === 'object' && !types.isProxy(value))
  const descriptor = Object.getOwnPropertyDescriptor(value, 'type')
  assert.ok(descriptor && Object.hasOwn(descriptor, 'value') && typeof descriptor.value === 'string')
  return descriptor.value
}
function directoryPin(path) {
  assert.ok(typeof path === 'string' && isAbsolute(path) && resolve(path) === path && Buffer.byteLength(path) <= 4096)
  const stat = native.stat(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(native.realpath(path), path); assert.equal(stat.uid, process.getuid()); assert.equal(stat.mode & 0o777, 0o700)
  return { path, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
}
function observe(promise) {
  assert.ok(types.isPromise(promise) && Object.getPrototypeOf(promise) === Promise.prototype)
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
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(label)), milliseconds)
    })])
  } finally { clearTimeout(timer) }
}
function sendControl(child, packet) {
  let inCall = true, callbackSeen = false, failed = false, failure, callbacks = 0
  let resolveWork, rejectWork, resolveRetirement
  const work = new Promise((resolve, reject) => { resolveWork = resolve; rejectWork = reject })
  const retirement = new Promise(resolve => { resolveRetirement = resolve })
  const observed = observe(work)
  const pump = () => { if (!inCall) { if (failed) rejectWork(failure); else if (callbackSeen) resolveWork(undefined) } }
  try {
    const result = child.send(packet, error => {
      callbacks++
      if (callbackSeen) { failed = true; failure = new Error('Setup control callback repeated'); pump(); return }
      callbackSeen = true; resolveRetirement(undefined)
      if (error !== null && error !== undefined) { failed = true; failure = error }
      pump()
    })
    if (typeof result !== 'boolean') throw new TypeError('Native control send must return a boolean')
  } catch (reason) { failed = true; failure = reason }
  finally { inCall = false; pump() }
  return { observed, retirement, get callbackSeen() { return callbackSeen }, get callbacks() { return callbacks } }
}

/**
 * Trusted creator-owned directory/writer only. No fixture inventory or removal is performed here.
 * The exact pinned synchronous writer must return its ordinary own-data receipt.
 * No arbitrary or Promise-returning writer is supported. Calling this actor requires
 * a separately reviewed launch profile; importing it has no effects.
 */
export async function runFullSetupProbeActor(options) {
  const config = ownRecord(options, ['directory', 'rootIdentity', 'ownerSha256', 'writeCheckpoint'])
  assert.ok(normalFunction(config.writeCheckpoint))
  const expectedRoot = ownRecord(config.rootIdentity, ['dev', 'ino', 'uid'])
  for (const value of Object.values(expectedRoot)) assert.ok(Number.isSafeInteger(value) && value >= 0)
  const directory = config.directory, ownerSha256 = config.ownerSha256
  assert.match(ownerSha256, /^[a-f0-9]{64}$/u)
  assert.equal(process.platform, 'darwin'); assert.equal(process.execPath, node)
  assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
  assert.equal(process.versions.v8, '13.6.233.17-node.53')
  assert.ok(Number.isInteger(fs.constants.O_NOFOLLOW) && Number.isInteger(fs.constants.O_NONBLOCK))
  assert.equal(process.env.NODE_DISABLE_COMPILE_CACHE, '1')
  assert.equal(process.env.NODE_OPTIONS, undefined); assert.equal(process.env.NODE_PATH, undefined)
  assert.ok(typeof process.env.HOME === 'string' && process.env.HOME.length > 0)
  const rootPin = directoryPin(directory)
  assert.deepEqual({ dev: rootPin.dev, ino: rootPin.ino, uid: rootPin.uid }, expectedRoot)
  const sourceDirectory = join(directory, 'sources'), sourcePin = directoryPin(sourceDirectory)
  const custody = () => {
    assert.deepEqual(directoryPin(directory), rootPin)
    assert.deepEqual(directoryPin(sourceDirectory), sourcePin)
  }
  custody()
  const channelId = hash(directory + '/' + randomUUID())
  const temporary = join(directory, 'child-tmp-' + randomUUID() + '.noindex')
  const childFile = join(sourceDirectory, childName)
  const args = [childFile, ownerSha256, channelId], expectedCommand = [node, ...args].join(' ')
  let temporaryIdentity, temporaryCreated = false, temporaryRemoved = false
  let child, capturedPid, capturedActor, identity, released = false, exited = false, closed = false, terminal
  let faulted = false, firstFailure, forcedStop = false, expectedDisconnect = false
  let parent, releaseSend, stopSend, parentDrain, listening, outcome, finalFrame, disposalFrame, rootFrame, workSettledFrame
  let listenersRemoved = false, acknowledgementSends = 0, acknowledgementCallbacks = 0
  let stdoutBytes = 0, stderrBytes = 0, stdoutTruncated = false, stderrTruncated = false, stdoutTail = Buffer.alloc(0), stdoutParsingFailed = false, loggingStopped = false
  let stdoutLog, stderrLog, setupTimer, overallTimer, cleanupFailureCount = 0
  let resolveClose, resolveSpawn, rejectSpawn, resolveListening, rejectListening
  const close = new Promise(resolve => { resolveClose = resolve })
  const spawned = new Promise((resolve, reject) => { resolveSpawn = resolve; rejectSpawn = reject })
  const ready = new Promise((resolve, reject) => { resolveListening = resolve; rejectListening = reject })
  spawned.then(() => undefined, () => undefined); ready.then(() => undefined, () => undefined)
  const deliveries = [], checkpointReceipts = [], listeners = [], cleanupFailures = [], processQueries = [], resourceRecords = [], resourceChunks = [], logHandles = [], seedFrames = []
  const rememberCleanup = reason => { cleanupFailureCount++; if (cleanupFailures.length < 16) cleanupFailures.push(reason) }
  const workStarted = performance.now()
  const noteFault = reason => {
    if (!faulted) { faulted = true; firstFailure = reason }
    rejectSpawn(reason); rejectListening(reason)
    if (parent) parent.abort(reason)
  }
  function requestStop(reason) {
    noteFault(reason); expectedDisconnect = true
    if (child && identity && released && child.connected && !closed && !stopSend) {
      stopSend = sendControl(child, { type: 'stop', ...identity })
    } else if (child?.connected && !released) {
      // The exact own IPC endpoint can be closed without signaling an unconfirmed PID.
      try { child.disconnect() } catch (error) { rememberCleanup(error) }
    }
  }
  const listen = (emitter, event, callback, once = false) => {
    assert.ok(listeners.length < 16); listeners.push({ emitter, event, callback })
    emitter[once ? 'once' : 'on'](event, callback)
  }
  function queryCurrentChild() {
    assert.ok(child && Number.isSafeInteger(capturedPid) && capturedPid > 1 && capturedPid !== process.pid)
    assert.equal(exited, false); assert.equal(closed, false)
    assert.ok(processQueries.length < 4)
    let output
    try {
      output = execFileSync('/bin/ps', ['-ww', '-p', String(capturedPid), '-o', 'pid=,ppid=,uid=,lstart=,command='],
        { encoding: 'utf8', timeout: 5000, maxBuffer: 16384, env: { PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C' } })
    } catch (error) {
      if (error.status === 1) { processQueries.push({ pid: capturedPid, absent: true }); return null }
      throw error
    }
    const lines = output.trim().split('\n'); assert.equal(lines.length, 1)
    const match = /^(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\d+\s+\d\d:\d\d:\d\d\s+\d{4})\s+(.+)$/u.exec(lines[0])
    assert.ok(match, 'Cannot parse the newly spawned worker identity')
    const row = { pid: Number(match[1]), parentPid: Number(match[2]), uid: Number(match[3]),
      startedAt: match[4].replace(/\s+/gu, ' '), command: match[5] }
    assert.equal(row.pid, capturedPid); assert.equal(row.parentPid, process.pid)
    assert.equal(row.uid, process.getuid()); assert.equal(row.command, expectedCommand)
    processQueries.push({ ...row, rawSha256: hash(Buffer.from(output)) })
    return row
  }
  function signalCurrentChild(signal) {
    if (!child || exited || closed || !capturedActor) return false
    const current = queryCurrentChild()
    if (!current) return false
    assert.deepEqual(current, capturedActor, 'Worker identity changed; no signal is authorized')
    forcedStop = true
    return child.kill(signal)
  }
  function openLog(name, limit) {
    custody()
    const path = join(directory, name); assert.throws(() => native.stat(path), { code: 'ENOENT' })
    const fd = native.open(path, 'wx', 0o600), handle = { fd, path, closeAttempted: false, closed: false }
    logHandles.push(handle)
    const stat = native.fstat(fd)
    assert.ok(stat.isFile() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o600)
    const selected = { dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
    let bytes = 0, retired = false, receipt
    let lastIdentity = fileIdentity(native.fstat(fd, { bigint: true }))
    const digest = createHash('sha256')
    const guard = () => {
      custody()
      for (const value of [native.fstat(fd), native.stat(path)]) {
        assert.ok(value.isFile() && !value.isSymbolicLink())
        assert.deepEqual({ dev: value.dev, ino: value.ino, uid: value.uid, mode: value.mode }, selected)
        assert.equal(value.size, bytes)
      }
      assert.equal(native.realpath(path), path)
      assert.deepEqual(fileIdentity(native.fstat(fd, { bigint: true })), lastIdentity)
      assert.deepEqual(fileIdentity(native.stat(path, { bigint: true })), lastIdentity)
    }
    function verifySaved(expectedSha256) {
      const readFd = native.open(path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK)
      const handle = { fd: readFd, path, closeAttempted: false, closed: false }
      logHandles.push(handle)
      const errors = [], buffer = Buffer.alloc(32768), savedDigest = createHash('sha256')
      let total = 0
      try {
        assert.deepEqual(fileIdentity(native.fstat(readFd, { bigint: true })), lastIdentity)
        for (;;) {
          const count = native.read(readFd, buffer, 0, Math.min(buffer.length, bytes + 1 - total), null)
          if (count === 0) break
          total += count; assert.ok(total <= bytes && total <= limit)
          savedDigest.update(buffer.subarray(0, count))
        }
        assert.equal(total, bytes); assert.equal(savedDigest.digest('hex'), expectedSha256)
        assert.deepEqual(fileIdentity(native.fstat(readFd, { bigint: true })), lastIdentity)
        guard()
      } catch (reason) { errors.push(reason) }
      handle.closeAttempted = true
      try { native.close(readFd); handle.closed = true } catch (reason) { errors.push(reason) }
      if (errors.length === 1) throw errors[0]
      if (errors.length > 1) throw new AggregateError(errors, 'Probe log readback and close failed', { cause: errors[0] })
    }
    return {
      path,
      append(chunk) {
        assert.equal(retired, false); guard()
        const part = chunk.subarray(0, Math.max(0, limit - bytes))
        if (part.length) {
          native.write(fd, part); bytes += part.length; digest.update(part); native.fsync(fd)
          lastIdentity = fileIdentity(native.fstat(fd, { bigint: true }))
        }
        guard()
        return part.length === chunk.length
      },
      close() {
        if (retired) return receipt
        assert.equal(handle.closeAttempted, false, 'A failed close must not be retried')
        const errors = []
        let sha256
        try { guard(); native.fsync(fd); sha256 = digest.digest('hex'); verifySaved(sha256) } catch (reason) { errors.push(reason) }
        try { handle.closeAttempted = true; native.close(fd); handle.closed = true; retired = true } catch (reason) { errors.push(reason) }
        if (errors.length === 1) throw errors[0]
        if (errors.length > 1) throw new AggregateError(errors, 'Probe log finalization failed', { cause: errors[0] })
        receipt = { path, bytes, sha256, identity: lastIdentity, closed: true, verifiedContents: true }
        return receipt
      },
    }
  }

  function matchedFrame(packet, names) {
    const frame = ownRecord(packet, [...envelopeFields, ...names])
    assert.equal(frame.phase, phase); assert.equal(frame.childPid, capturedPid); assert.equal(frame.parentPid, process.pid)
    assert.equal(frame.ownerSha256, ownerSha256); assert.equal(frame.channelId, channelId)
    return frame
  }
  function failureSummary(value) {
    const row = ownRecord(value, ['encoding', 'prefixBase64', 'prefixBytes', 'sourceCodeUnits',
      'digestScope', 'sha256', 'truncated', 'messageSource', 'reasonKind', 'stackCaptured', 'codePrefix'])
    assert.equal(row.encoding, 'base64'); assert.equal(row.digestScope, 'retained-prefix'); assert.equal(row.stackCaptured, false)
    assert.ok(typeof row.prefixBase64 === 'string' && row.prefixBase64.length <= 5464)
    const bytes = Buffer.from(row.prefixBase64, 'base64')
    assert.equal(bytes.toString('base64'), row.prefixBase64)
    assert.ok(bytes.length <= 4096); assert.equal(row.prefixBytes, bytes.length); assert.equal(row.sha256, hash(bytes))
    assert.ok(Number.isSafeInteger(row.sourceCodeUnits) && row.sourceCodeUnits >= 0)
    assert.equal(typeof row.truncated, 'boolean')
    assert.ok(['own-message-data', 'unavailable-own-message', 'string-reason', 'non-error-reason'].includes(row.messageSource))
    assert.ok(['native-error', 'proxy', 'null', 'undefined', 'boolean', 'number', 'string', 'object', 'function', 'symbol', 'bigint'].includes(row.reasonKind))
    assert.ok(row.codePrefix === null || typeof row.codePrefix === 'string' && row.codePrefix.length <= 64)
    return row
  }
  function resourceRecord(input) {
    const row = ownRecord(input, resourceRecordFields)
    assert.ok(['before-owner', 'before-fixture', 'setup-current', 'after-inventory'].includes(row.stage))
    for (const name of resourceFields) assert.ok(row[name] === null ||
      typeof row[name] === 'number' && Number.isFinite(row[name]) ||
      typeof row[name] === 'string' && /^[A-Za-z0-9.+-]{1,128}$/u.test(row[name]))
    assert.ok(['unknown-zero', 'known-or-invalid'].includes(row.constrainedMemoryState))
    assert.equal(row.promiseObservation, 'not-a-promise'); assert.equal(typeof row.passed, 'boolean')
    assert.ok(typeof row.issues === 'string' && Buffer.byteLength(row.issues) <= 4096)
    return row
  }
  function frameSeedCount(frame) {
    assert.ok(Number.isSafeInteger(frame.seedProgressCount) && frame.seedProgressCount >= 0 && frame.seedProgressCount <= 8)
    assert.equal(typeof frame.consoleBridgeInstalled, 'boolean'); assert.equal(typeof frame.consoleBridgeRestored, 'boolean')
    return frame.seedProgressCount
  }
  function parseFrame(packet) {
    assert.ok(packet && typeof packet === 'object' && !Array.isArray(packet))
    const event = Object.getOwnPropertyDescriptor(packet, 'event')
    assert.ok(event && Object.hasOwn(event, 'value') && typeof event.value === 'string')
    assert.equal(finalFrame, undefined, 'Output arrived after the final worker frame')
    if (event.value === 'full-setup-root-selected') {
      assert.equal(rootFrame, undefined); assert.equal(disposalFrame, undefined); assert.equal(workSettledFrame, undefined)
      rootFrame = matchedFrame(packet, ['fixtureRoot', 'attempted', 'fixtureCreated', 'cleanupAuthority'])
      assert.ok(typeof rootFrame.fixtureRoot === 'string' &&
        /^\/Users\/taowang\/projects\/tockteam\/\.cache\/tockteam-user-raycast-roster-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.noindex$/u.test(rootFrame.fixtureRoot))
      assert.equal(typeof rootFrame.attempted, 'boolean'); assert.equal(typeof rootFrame.fixtureCreated, 'boolean')
      assert.equal(rootFrame.cleanupAuthority, false)
    } else if (event.value === 'full-setup-seed-progress') {
      assert.equal(workSettledFrame, undefined); assert.equal(disposalFrame, undefined)
      const frame = matchedFrame(packet, ['keyedInstallations'])
      assert.ok(seedFrames.length < 8); assert.equal(frame.keyedInstallations, (seedFrames.length + 1) * 8)
      seedFrames.push(frame.keyedInstallations)
    } else if (event.value === 'full-setup-work-settled') {
      assert.equal(workSettledFrame, undefined); assert.equal(disposalFrame, undefined)
      workSettledFrame = matchedFrame(packet, ['setupSucceeded', 'fixtureRoot', 'workActive', 'cleanupStarted', 'progressDrainStarted',
        'seedProgressCount', 'consoleBridgeInstalled', 'consoleBridgeRestored'])
      assert.equal(typeof workSettledFrame.setupSucceeded, 'boolean'); assert.equal(workSettledFrame.workActive, false)
      assert.equal(workSettledFrame.cleanupStarted, false); assert.equal(workSettledFrame.progressDrainStarted, false)
      assert.ok(workSettledFrame.fixtureRoot === null || workSettledFrame.fixtureRoot === rootFrame?.fixtureRoot)
      assert.equal(frameSeedCount(workSettledFrame), seedFrames.length)
      clearTimeout(setupTimer)
    } else if (event.value === 'full-setup-fixture-disposal') {
      assert.ok(workSettledFrame)
      assert.equal(disposalFrame, undefined)
      disposalFrame = matchedFrame(packet, ['setupSucceeded', 'fixtureState', 'disposalResult',
        'cleanupFailureReports', 'progressDrainStarted', 'cleanupAuthority'])
      assert.equal(disposalFrame.progressDrainStarted, false); assert.equal(disposalFrame.cleanupAuthority, false)
      assert.equal(typeof disposalFrame.setupSucceeded, 'boolean')
      assert.ok(Array.isArray(disposalFrame.cleanupFailureReports) && disposalFrame.cleanupFailureReports.length <= 8)
      for (const failure of disposalFrame.cleanupFailureReports) failureSummary(failure)
    } else if (event.value === 'full-setup-resource-chunk') {
      assert.ok(disposalFrame)
      const frame = matchedFrame(packet, ['chunkIndex', 'records'])
      assert.ok(resourceChunks.length < 32); assert.equal(frame.chunkIndex, resourceChunks.length)
      assert.ok(Array.isArray(frame.records) && frame.records.length >= 1 && frame.records.length <= 64)
      assert.ok(resourceRecords.length + frame.records.length <= 2048)
      for (const row of frame.records) resourceRecords.push(resourceRecord(row))
      resourceChunks.push({ chunkIndex: frame.chunkIndex, records: frame.records.length })
    } else if (event.value === 'full-setup-probe-child-result') {
      assert.ok(disposalFrame)
      finalFrame = matchedFrame(packet, ['success', 'setupSucceeded', 'fixtureState', 'guardState', 'disposalResult',
        'resourceEvidence', 'progress', 'clientSummary', 'coalescerDrainSettled', 'clientDrainSettled', 'clientDrainedSuccessfully',
        'progressCallbacks', 'progressPending', 'controlCallbacks', 'controlPending', 'ipcListenerCleanupComplete',
        'disconnectObserved', 'parentStopObserved', 'transportFailed', 'failureReport', 'cleanupFailureReports',
        'unexpectedDigestCalls', 'unexpectedMeasureCalls', 'unexpectedAddonLoads',
        'seedProgressCount', 'consoleBridgeInstalled', 'consoleBridgeRestored', 'nativeAddonGuardRetainedUntilExit', 'outputErrorGuardRetainedUntilExit',
        'comparisonInvoked', 'nativeAddonLoaded', 'performanceMeasured', 'fixtureSeedClockNotSeparatelyInstrumented', 'fullGoalComplete'])
      for (const key of ['success', 'setupSucceeded', 'coalescerDrainSettled', 'clientDrainSettled', 'clientDrainedSuccessfully',
        'ipcListenerCleanupComplete', 'disconnectObserved', 'parentStopObserved', 'transportFailed']) assert.equal(typeof finalFrame[key], 'boolean')
      assert.equal(finalFrame.comparisonInvoked, false); assert.equal(finalFrame.nativeAddonLoaded, false)
      assert.equal(finalFrame.performanceMeasured, false); assert.equal(finalFrame.fullGoalComplete, false)
      assert.equal(finalFrame.nativeAddonGuardRetainedUntilExit, true); assert.equal(finalFrame.outputErrorGuardRetainedUntilExit, true); assert.equal(finalFrame.fixtureSeedClockNotSeparatelyInstrumented, true)
      for (const key of ['progressCallbacks', 'progressPending', 'controlCallbacks', 'controlPending', 'unexpectedDigestCalls',
        'unexpectedMeasureCalls', 'unexpectedAddonLoads']) assert.ok(Number.isSafeInteger(finalFrame[key]) && finalFrame[key] >= 0 && finalFrame[key] <= 128)
      assert.equal(frameSeedCount(finalFrame), seedFrames.length)
      if (finalFrame.failureReport !== null) failureSummary(finalFrame.failureReport)
      assert.ok(Array.isArray(finalFrame.cleanupFailureReports) && finalFrame.cleanupFailureReports.length <= 8)
      for (const failure of finalFrame.cleanupFailureReports) failureSummary(failure)
    } else throw new TypeError('Unexpected setup worker output frame')
  }
  function collectStdout(chunk) {
    stdoutBytes += chunk.length
    if (loggingStopped) { stdoutTruncated = true; return }
    try {
      if (!stdoutLog.append(chunk)) { stdoutTruncated = true; requestStop(new Error('Setup worker stdout exceeded 4 MiB')); return }
      if (stdoutParsingFailed) return
      stdoutTail = Buffer.concat([stdoutTail, chunk])
      for (;;) {
        const newline = stdoutTail.indexOf(10)
        if (newline < 0) break
        assert.ok(newline >= 1 && newline + 1 <= 65536, 'Worker output line exceeds its byte bound')
        const bytes = stdoutTail.subarray(0, newline)
        const text = bytes.toString('utf8')
        assert.ok(Buffer.from(text).equals(bytes), 'Worker output is not canonical UTF8')
        parseFrame(JSON.parse(text))
        stdoutTail = stdoutTail.subarray(newline + 1)
      }
      assert.ok(stdoutTail.length <= 65536, 'Worker output has an overlarge unterminated line')
    } catch (reason) { stdoutParsingFailed = true; stdoutTail = Buffer.alloc(0); requestStop(reason) }
  }
  function collectStderr(chunk) {
    stderrBytes += chunk.length
    if (loggingStopped) { stderrTruncated = true; return }
    try {
      if (!stderrLog.append(chunk)) stderrTruncated = true
      requestStop(new Error('Setup worker wrote unexpected stderr'))
    } catch (reason) { requestStop(reason) }
  }
  function receivePacket(packet) {
    try {
      const type = packetType(packet)
      if (type === 'listening') {
        assert.equal(listening, undefined)
        listening = ownRecord(packet, ['type', 'phase', 'childPid', 'parentPid', 'ownerSha256', 'channelId'])
        assert.deepEqual(listening, { type: 'listening', phase, childPid: capturedPid, parentPid: process.pid, ownerSha256, channelId })
        resolveListening(listening)
      } else if (type === 'snapshot-progress-request') {
        assert.ok(released && parent && !closed)
        assert.ok(deliveries.length < 64)
        const delivery = observe(parent.receive(packet))
        deliveries.push(delivery)
        delivery.done.then(() => {
          if (delivery.status === 'rejected') requestStop(delivery.value)
        })
      } else if (type === 'setup-complete' || type === 'setup-interrupted') {
        assert.ok(released); assert.equal(outcome, undefined)
        outcome = ownRecord(packet, ['type', ...identityFields, 'setupSucceeded', 'fixtureRemoved', 'coalescerDrainSettled',
          'clientDrainSettled', 'clientDrainedSuccessfully', 'requestsAcknowledged', 'progressCallbacks', 'progressPending', 'controlPending'])
        for (const key of identityFields) assert.equal(outcome[key], identity[key])
        expectedDisconnect = true
        if (type === 'setup-interrupted') noteFault(new Error('Setup worker reported an interrupted attempt'))
      } else throw new TypeError('Unexpected setup worker control packet')
    } catch (reason) { requestStop(reason) }
  }

  let stdoutReceipt = null, stderrReceipt = null
  try {
    custody()
    assert.throws(() => native.stat(temporary), { code: 'ENOENT' })
    native.mkdir(temporary, { mode: 0o700 }); temporaryCreated = true
    temporaryIdentity = directoryPin(temporary); assert.deepEqual(native.names(temporary), [])
    stdoutLog = openLog('child-stdout.ndjson', 4 * 1024 ** 2)
    stderrLog = openLog('child-stderr.txt', 8192)
    const env = { HOME: process.env.HOME, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C',
      NODE_DISABLE_COMPILE_CACHE: '1', TMPDIR: temporary, TMP: temporary, TEMP: temporary }
    overallTimer = setTimeout(() => requestStop(new Error('Full setup overall work deadline reached')),
      SNAPSHOT_DEADLINE_LIMITS.overallMilliseconds)
    child = spawn(node, args, { cwd: repository, env, detached: false, shell: false,
      stdio: ['ignore', 'pipe', 'pipe', 'ipc'] })
    listen(child, 'spawn', () => {
      try {
        capturedPid = child.pid
        assert.ok(Number.isSafeInteger(capturedPid) && capturedPid > 1 && capturedPid !== process.pid)
        resolveSpawn(undefined)
      } catch (reason) { noteFault(reason) }
    }, true)
    listen(child, 'error', reason => requestStop(reason), true)
    listen(child, 'exit', () => { exited = true }, true)
    listen(child, 'close', (code, signal) => {
      closed = true; terminal = { code, signal }; resolveClose(terminal)
      if (!listening) rejectListening(new Error('Setup worker closed before listening'))
    }, true)
    listen(child, 'disconnect', () => {
      if (!expectedDisconnect) {
        const reason = new Error('Setup worker disconnected before its outcome control')
        if (parent) parent.disconnect(reason)
        noteFault(reason)
      }
    })
    listen(child.stdout, 'data', collectStdout); listen(child.stderr, 'data', collectStderr)
    listen(child.stdout, 'error', requestStop); listen(child.stderr, 'error', requestStop)
    listen(child, 'message', receivePacket)
    await bounded(spawned, 30000, 'Setup worker spawn was not observed')
    capturedActor = queryCurrentChild()
    assert.ok(capturedActor, 'Spawned worker identity was not observed; no release is authorized')
    await bounded(ready, 30000, 'Setup worker did not complete its listening handshake')
    if (faulted) throw firstFailure
    custody()
    identity = Object.freeze({ phase, childPid: capturedPid, parentPid: process.pid, ownerSha256,
      rootDev: String(expectedRoot.dev), rootIno: String(expectedRoot.ino), rootUid: String(expectedRoot.uid), channelId })
    parent = createSnapshotProgressParentPort({
      identity, directory,
      writeCheckpoint(stage, metadata) {
        custody(); assert.ok(checkpointReceipts.length < 64)
        const receipt = Reflect.apply(config.writeCheckpoint, options, [stage, metadata])
        checkpointReceipts.push(ownRecord(receipt, ['path', 'sequence', 'bytes', 'sha256']))
        custody()
        return receipt
      },
      send(packet, callback) {
        acknowledgementSends++
        return child.send(packet, reason => { acknowledgementCallbacks++; callback(reason) })
      },
    })
    setupTimer = setTimeout(() => {
      if (!workSettledFrame) requestStop(new Error('Full setup work did not settle within 45 minutes'))
    }, SNAPSHOT_DEADLINE_LIMITS.setupMilliseconds)
    released = true
    releaseSend = sendControl(child, { type: 'captured', ...identity })
    await bounded(releaseSend.observed.done, 30000, 'Native setup release delivery did not settle')
    if (releaseSend.observed.status === 'rejected') throw releaseSend.observed.value
    const remaining = Math.max(1, SNAPSHOT_DEADLINE_LIMITS.overallMilliseconds - (performance.now() - workStarted))
    await bounded(close, remaining, 'Full setup worker did not close within the overall work budget')
    if (faulted) throw firstFailure
  } catch (reason) { requestStop(reason) }
  finally {
    clearTimeout(setupTimer); clearTimeout(overallTimer)
    if (child && !closed) {
      requestStop(faulted ? firstFailure : new Error('Setup actor entered cleanup before child close'))
      // A setup refusal leaves the remaining overall budget for settled-work disposal.
      const remaining = SNAPSHOT_DEADLINE_LIMITS.overallMilliseconds - (performance.now() - workStarted)
      if (remaining > 0) {
        try { await bounded(close, remaining, 'Setup child cleanup did not close within the remaining budget') }
        catch (reason) { rememberCleanup(reason) }
      }
      if (!closed) {
        expectedDisconnect = true
        try {
          if (!exited && capturedActor) signalCurrentChild('SIGTERM')
          else if (child.connected) child.disconnect()
          try { await bounded(close, 5000, 'Owned setup child did not close after the stop deadline') }
          catch (reason) {
            if (!exited && capturedActor) signalCurrentChild('SIGKILL')
            else if (child.connected) child.disconnect()
            await bounded(close, 5000, 'Owned setup child close remains unconfirmed')
          }
        } catch (reason) {
          rememberCleanup(reason)
          if (child.connected) { try { child.disconnect() } catch (error) { rememberCleanup(error) } }
        }
      }
    }
    for (const [name, send] of [['release', releaseSend], ['stop', stopSend]]) {
      if (send) {
        try { await bounded(send.retirement, 30000, 'Native ' + name + ' callback retirement remains unconfirmed') }
        catch (reason) { rememberCleanup(reason) }
      }
    }
    if (parent) {
      parentDrain = observe(parent.drain())
      try { await bounded(parentDrain.done, 30000, 'Parent acknowledgement callbacks remain pending') }
      catch (reason) { rememberCleanup(reason) }
    }
    const parentRetired = !parent || parentDrain !== undefined && parentDrain.status !== 'pending'
    const controlRetired = (!releaseSend || releaseSend.callbackSeen) && (!stopSend || stopSend.callbackSeen)
    if (closed && parentRetired && controlRetired) {
      try {
        await bounded(Promise.all([...deliveries.map(record => record.done),
          ...(releaseSend ? [releaseSend.observed.done] : []), ...(stopSend ? [stopSend.observed.done] : [])]),
        30000, 'Setup delivery observers remain pending')
        for (const { emitter, event, callback } of listeners) emitter.removeListener(event, callback)
        for (const { emitter, event, callback } of listeners) assert.equal(emitter.listeners(event).includes(callback), false)
        listenersRemoved = true
      } catch (reason) { rememberCleanup(reason) }
    }
    // A failed attempt may retain listeners and incomplete output. Never append after closing logs.
    loggingStopped = true
    for (const [name, log] of [['stdout', stdoutLog], ['stderr', stderrLog]]) {
      if (log) {
        try {
          const receipt = log.close()
          if (name === 'stdout') stdoutReceipt = receipt ?? null
          else stderrReceipt = receipt ?? null
        } catch (reason) { rememberCleanup(reason) }
      }
    }
    // Registration occurs immediately after open, before even the first fstat can fail.
    // A close that threw is uncertain and must not be retried against a reused descriptor number.
    for (const handle of logHandles) {
      if (!handle.closeAttempted) {
        handle.closeAttempted = true
        try { native.close(handle.fd); handle.closed = true }
        catch (reason) { rememberCleanup(reason) }
      }
    }
    if (temporaryCreated && closed && parentRetired && controlRetired && listenersRemoved &&
        logHandles.every(handle => handle.closed)) {
      try {
        custody(); assert.deepEqual(directoryPin(temporary), temporaryIdentity)
        assert.deepEqual(native.names(temporary), [], 'Unknown child temporary contents must be preserved')
        native.rmdir(temporary); assert.throws(() => native.stat(temporary), { code: 'ENOENT' })
        temporaryRemoved = true; custody()
      } catch (reason) { rememberCleanup(reason) }
    }
  }

  const parentRetired = !parent || parentDrain !== undefined && parentDrain.status !== 'pending'
  const controlRetired = (!releaseSend || releaseSend.callbackSeen) && (!stopSend || stopSend.callbackSeen)
  const deliveryObserversSettled = deliveries.every(record => record.status !== 'pending')
  const logDescriptorsClosed = logHandles.every(handle => handle.closed)
  const quiescent = closed && listenersRemoved && temporaryRemoved && parentRetired && controlRetired &&
    deliveryObserversSettled && logDescriptorsClosed
  let resourceHistory = null, success = false
  try {
    if (faulted) throw firstFailure
    assert.equal(cleanupFailures.length, 0)
    assert.equal(closed, true); assert.equal(exited, true); assert.equal(forcedStop, false)
    assert.deepEqual(terminal, { code: 0, signal: null })
    assert.equal(quiescent, true); assert.equal(child.connected, false)
    assert.equal(stdoutTruncated, false); assert.equal(stderrTruncated, false); assert.equal(stdoutParsingFailed, false)
    assert.equal(stderrBytes, 0); assert.equal(stdoutTail.length, 0)
    assert.ok(stdoutReceipt?.closed && stdoutReceipt.verifiedContents)
    assert.ok(stderrReceipt?.closed && stderrReceipt.verifiedContents)
    assert.equal(stdoutReceipt.bytes, stdoutBytes); assert.equal(stderrReceipt.bytes, stderrBytes)
    assert.equal(releaseSend?.callbacks, 1); assert.equal(releaseSend.observed.status, 'fulfilled')
    assert.equal(stopSend, undefined)
    assert.equal(parentDrain?.status, 'fulfilled')
    assert.ok(listening && identity && workSettledFrame && disposalFrame && finalFrame && outcome && rootFrame)
    assert.equal(outcome.type, 'setup-complete')
    assert.equal(workSettledFrame.setupSucceeded, true); assert.equal(disposalFrame.setupSucceeded, true)
    assert.equal(finalFrame.success, true); assert.equal(finalFrame.setupSucceeded, true)
    assert.equal(finalFrame.failureReport, null); assert.deepEqual(finalFrame.cleanupFailureReports, [])
    assert.deepEqual(disposalFrame.cleanupFailureReports, [])
    assert.equal(finalFrame.ipcListenerCleanupComplete, true); assert.equal(finalFrame.transportFailed, false)
    assert.equal(finalFrame.disconnectObserved, false); assert.equal(finalFrame.parentStopObserved, false)
    assert.equal(finalFrame.coalescerDrainSettled, true); assert.equal(finalFrame.clientDrainSettled, true)
    assert.equal(finalFrame.clientDrainedSuccessfully, true); assert.equal(finalFrame.progressPending, 0)
    assert.equal(finalFrame.controlPending, 0); assert.equal(finalFrame.controlCallbacks, 2)
    assert.equal(finalFrame.unexpectedDigestCalls, 0); assert.equal(finalFrame.unexpectedMeasureCalls, 0)
    assert.equal(finalFrame.unexpectedAddonLoads, 0)
    assert.deepEqual(seedFrames, [8, 16, 24, 32, 40, 48, 56, 64])
    assert.equal(finalFrame.seedProgressCount, 8); assert.equal(finalFrame.consoleBridgeInstalled, true)
    assert.equal(finalFrame.consoleBridgeRestored, true); assert.equal(workSettledFrame.consoleBridgeRestored, true)
    const fixture = finalFrame.fixtureState, guard = finalFrame.guardState, progress = finalFrame.progress
    assert.ok(fixture && guard && progress && finalFrame.clientSummary)
    assert.equal(fixture.root, rootFrame.fixtureRoot); assert.equal(workSettledFrame.fixtureRoot, fixture.root)
    assert.deepEqual(disposalFrame.fixtureState, fixture); assert.deepEqual(disposalFrame.disposalResult, finalFrame.disposalResult)
    for (const key of ['attempted', 'fixtureCreated', 'ready', 'sealed', 'restored', 'disposed', 'removed',
      'fullBuilderImportAttempted', 'fullBuilderImported', 'completePriorReceipt']) assert.equal(fixture[key], true)
    assert.equal(fixture.workActive, false); assert.equal(fixture.failed, false); assert.equal(fixture.openMenus, 0)
    assert.equal(fixture.witness?.failed, false); assert.equal(fixture.witness.restored, true)
    assert.equal(fixture.witness.openDescriptors, 0); assert.equal(fixture.witness.openFileHandles, 0)
    assert.equal(fixture.witness.pendingOperations, 0)
    assert.equal(fixture.comparison?.disposed, true); assert.equal(fixture.comparison.failed, false)
    assert.equal(fixture.comparison.parityComplete, false); assert.equal(fixture.comparison.startedCases, 0)
    assert.equal(fixture.comparison.timedCases, 0); assert.equal(fixture.comparison.resultCount, 0)
    assert.equal(fixture.ports.digestCalls, 0); assert.equal(fixture.ports.measureCalls, 0)
    assert.ok(fixture.receiptSummary && /^[a-f0-9]{64}$/u.test(fixture.receiptSummary.sha256))
    assert.equal(finalFrame.disposalResult?.fixtureCreated, true); assert.equal(finalFrame.disposalResult.removed, true)
    assert.equal(finalFrame.disposalResult.root, fixture.root)
    assert.equal(finalFrame.disposalResult.bytes, fixture.removedBytes)
    assert.equal(finalFrame.disposalResult.bytes, fixture.receiptSummary.totals.bytes)
    assert.equal(guard.failed, false); assert.equal(guard.active, false); assert.equal(guard.disposed, true)
    assert.equal(guard.cleanupAttempted, true); assert.equal(guard.cleanupFailure, null)
    assert.equal(guard.parityComplete, false); assert.equal(guard.completedCases, 0)
    assert.equal(guard.resourceReaderIsSynthetic, false); assert.equal(guard.observationClockIsSynthetic, false)
    assert.equal(guard.actualHostResourcesRead, true)
    assert.equal(guard.disposalCounterProofs.length, 1); assert.equal(guard.disposalCounterProofs[0].passed, true)
    assert.deepEqual(guard.disposalCounterProofs[0].before, guard.disposalCounterProofs[0].after)
    assert.ok(guard.clockReads > 0 && Number.isSafeInteger(guard.clockReads))
    assert.equal(guard.resourceReads, resourceRecords.length)
    assert.ok(resourceRecords.length >= 3 && resourceRecords.length <= 2048)
    const resourceBytes = Buffer.from(JSON.stringify(resourceRecords))
    assert.ok(resourceBytes.length <= 2 * 1024 ** 2)
    resourceHistory = { records: resourceRecords.length, passed: resourceRecords.filter(row => row.passed).length,
      bytes: resourceBytes.length, sha256: hash(resourceBytes) }
    assert.equal(resourceHistory.passed, resourceHistory.records)
    let savedValues
    const policy = createSnapshotResourceBoundary({ readResources() { return savedValues } })
    for (const row of resourceRecords) {
      savedValues = Object.fromEntries(resourceFields.map(name => [name, row[name]]))
      assert.deepEqual(policy.check(row.stage), row, 'Saved child resource values do not pass the fixed policy')
    }
    const expectedResourceEvidence = { ...resourceHistory, firstFailed: null }
    assert.deepEqual(finalFrame.resourceEvidence, expectedResourceEvidence)
    assert.deepEqual(guard.resourceEvidence, expectedResourceEvidence)
    assert.equal(guard.deadline?.passed, true); assert.equal(guard.deadline.promiseObservation, 'not-a-promise')
    assert.equal(guard.deadline.setupBudgetMs, SNAPSHOT_DEADLINE_LIMITS.setupMilliseconds)
    assert.equal(guard.deadline.overallBudgetMs, SNAPSHOT_DEADLINE_LIMITS.overallMilliseconds)
    assert.ok(guard.deadline.elapsedMs >= 0 && guard.deadline.elapsedMs < SNAPSHOT_DEADLINE_LIMITS.setupMilliseconds)
    assert.equal(progress.failed, false); assert.equal(progress.inFlight, false); assert.equal(progress.queued, false)
    assert.equal(progress.draining, true); assert.equal(progress.drained, true)
    assert.ok(Number.isSafeInteger(progress.requestsStarted) && progress.requestsStarted >= 1 && progress.requestsStarted <= 64)
    assert.equal(progress.requestsCompleted, progress.requestsStarted)
    assert.equal(progress.observations, progress.requestsStarted + progress.coalesced)
    const acknowledged = finalFrame.clientSummary.requestsAcknowledged
    assert.equal(acknowledged, progress.requestsCompleted)
    assert.equal(finalFrame.progressCallbacks, acknowledged)
    assert.equal(acknowledgementSends, acknowledged); assert.equal(acknowledgementCallbacks, acknowledged)
    assert.equal(deliveries.length, acknowledged); assert.equal(checkpointReceipts.length, acknowledged)
    assert.equal(parentDrain.value.acknowledgementsSent, acknowledged)
    assert.equal(parentDrain.value.lastCheckpointSequence, finalFrame.clientSummary.lastCheckpointSequence)
    assert.ok(deliveries.every(record => record.status === 'fulfilled'))
    for (const key of ['setupSucceeded', 'fixtureRemoved', 'coalescerDrainSettled', 'clientDrainSettled', 'clientDrainedSuccessfully']) assert.equal(outcome[key], true)
    assert.equal(outcome.requestsAcknowledged, acknowledged); assert.equal(outcome.progressCallbacks, acknowledged)
    assert.equal(outcome.progressPending, 0); assert.equal(outcome.controlPending, 0)
    custody()
    success = true
  } catch (reason) { noteFault(reason) }
  return Object.freeze({ phase, identity: identity ?? null, capturedActor: capturedActor ?? null,
    capturedPid: capturedPid ?? null, processQueries, released, exited, closed, terminal: terminal ?? null,
    success, quiescent, forcedStop, temporary, temporaryCreated, temporaryRemoved, listenersRemoved,
    logDescriptorsClosed, retainedLogDescriptors: logHandles.filter(handle => !handle.closed).map(handle =>
      ({ path: handle.path, closeAttempted: handle.closeAttempted })),
    releaseCallbackRetired: !releaseSend || releaseSend.callbackSeen,
    releaseCallbackCount: releaseSend?.callbacks ?? 0, releaseStatus: releaseSend?.observed.status ?? 'not-created',
    stopControlSent: Boolean(stopSend), stopCallbackRetired: !stopSend || stopSend.callbackSeen,
    stopCallbackCount: stopSend?.callbacks ?? 0, stopStatus: stopSend?.observed.status ?? 'not-created',
    parentDrainStatus: parentDrain?.status ?? 'not-created',
    parentDrainSummary: parentDrain?.status === 'fulfilled' ? parentDrain.value : null,
    parentDrainFailure: parentDrain?.status === 'rejected' ? describeFullSetupFailure(parentDrain.value) : null,
    acknowledgementSends, acknowledgementCallbacks, deliveryCount: deliveries.length, deliveryObserversSettled,
    checkpointReceipts, stdout: stdoutReceipt, stderr: stderrReceipt, stdoutBytes, stderrBytes,
    stdoutTruncated, stderrTruncated, stdoutParsingFailed,
    rootLocator: rootFrame ?? null, workSettled: workSettledFrame ?? null, fixtureDisposal: disposalFrame ?? null,
    outcome: outcome ?? null, childResult: finalFrame ?? null, seedProgress: seedFrames, resourceChunks, resourceHistory,
    failureReport: faulted ? describeFullSetupFailure(firstFailure) : null,
    cleanupFailureCount, cleanupFailureReportsTruncated: cleanupFailureCount > cleanupFailures.length,
    cleanupFailureReports: cleanupFailures.map(describeFullSetupFailure),
    parentPerformsFixtureCleanup: false, performanceMeasured: false, fullGoalComplete: false })
}
