import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { closeSync, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, readdirSync, rmdirSync, writeSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { checkedFile, directoryPin } from './saved-menu-snapshot-custody-prepare.mjs'
import { readSnapshotCheckpoint } from './saved-menu-snapshot-custody-collect.mjs'
import { createSnapshotProgress } from './saved-menu-snapshot-progress-writer.mjs'
import { createSnapshotProgressParentPort } from './saved-menu-worker-progress-parent-port.mjs'
import { collectComparisonWorkerCheckpoints } from './saved-menu-comparison-collector.mjs'
import { assessSavedMenuComparison } from './saved-menu-comparison-assessment.mjs'
import { createSnapshotResourceBoundary } from './saved-menu-snapshot-resources.mjs'
import { readSnapshotSystemResources } from './saved-menu-snapshot-system-sampler.mjs'
import { SNAPSHOT_DEADLINE_LIMITS as deadlines } from './saved-menu-snapshot-deadlines.mjs'
import { describeFullSetupFailure } from './saved-menu-full-setup-failure.mjs'
import {
  profilePhase as phase, profileFrameLimit, profileFrameCountLimit, profileStdoutLimit, profileStderrLimit,
  validateProfileFrame, validateCompletedBulkPolicyChild,
} from './saved-menu-bulk-policy-profile-evidence.mjs'

const repo = '/Users/taowang/projects/tockteam', cache = join(repo, '.cache')
const node = join(repo, '.stage/node-runtime/bin/node')
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const baseEnv = Object.freeze({ HOME: '/Users/taowang', PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C',
  NODE_DISABLE_COMPILE_CACHE: '1', __CF_USER_TEXT_ENCODING: '0x1F5:0x0:0x52' })
const full = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const sha = value => createHash('sha256').update(value).digest('hex')
const metadataWait = 30000

function latch() {
  let resolve, reject
  const promise = new Promise((pass, fail) => { resolve = pass; reject = fail })
  promise.then(() => undefined, () => undefined)
  return { promise, resolve, reject }
}
function observe(promise) {
  const record = { state: 'pending', value: undefined, done: null }
  record.done = promise.then(
    value => { record.state = 'fulfilled'; record.value = value },
    reason => { record.state = 'rejected'; record.value = reason },
  )
  return record
}
async function within(promise, milliseconds, message) {
  let timer
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), Math.max(1, milliseconds))
    })])
  } finally { clearTimeout(timer) }
}

// Native delivery and retirement are separate, including on synchronous send failure.
function controlSend(child, packet, fault) {
  const delivery = latch(), retirement = latch()
  const result = { delivery: observe(delivery.promise), retired: retirement.promise, callbackSeen: false }
  let inCall = true, failed = false, firstFailure
  function settle() {
    if (inCall) return
    if (failed) delivery.reject(firstFailure)
    else if (result.callbackSeen) delivery.resolve()
  }
  try {
    const value = child.send(packet, reason => {
      if (result.callbackSeen) { fault(new Error('Parent control callback repeated')); return }
      result.callbackSeen = true
      retirement.resolve()
      if (reason != null && !failed) { failed = true; firstFailure = reason }
      settle()
    })
    assert.equal(typeof value, 'boolean')
  } catch (reason) {
    if (!failed) { failed = true; firstFailure = reason }
  } finally { inCall = false; settle() }
  return result
}

function ownedLog({ directory, name, maximum, current }) {
  assert.equal(name, basename(name)); current()
  const path = join(directory, name), fd = openSync(path, 'wx', 0o600)
  let bytes = 0, closeAttempted = false, closed = false, truncated = false
  const digest = createHash('sha256')
  function append(chunk) {
    assert.equal(closeAttempted, false)
    const prefix = chunk.subarray(0, maximum - bytes)
    if (prefix.length) {
      current()
      let offset = 0
      while (offset < prefix.length) {
        const count = writeSync(fd, prefix, offset, prefix.length - offset)
        assert.ok(count > 0 && count <= prefix.length - offset)
        digest.update(prefix.subarray(offset, offset + count)); offset += count; bytes += count
      }
      current()
    }
    if (prefix.length !== chunk.length) {
      truncated = true
      throw new Error('Evidence output exceeded its bound: ' + name)
    }
  }
  function finish() {
    assert.equal(closeAttempted, false); closeAttempted = true
    const errors = []
    let identity, expected
    try {
      current()
      fsyncSync(fd); identity = full(fstatSync(fd, { bigint: true })); expected = digest.digest('hex')
      assert.equal(Number(identity.mode), 0o100600); assert.equal(Number(identity.size), bytes)
      assert.deepEqual(full(lstatSync(path, { bigint: true })), identity)
    } catch (reason) { errors.push(reason) }
    try { closeSync(fd); closed = true } catch (reason) { errors.push(reason) }
    if (errors.length === 1) throw errors[0]
    if (errors.length > 1) throw new AggregateError(errors, 'Evidence sync and close failed', { cause: errors[0] })
    const saved = checkedFile(path, maximum, false)
    assert.equal(saved.bytes, bytes); assert.equal(saved.sha256, expected); assert.deepEqual(saved.identity, identity)
    current()
    return { path, bytes, sha256: expected, identity, truncated }
  }
  return Object.freeze({ append, finish, closed: () => closed })
}
function saveEvidence(directory, name, payload, current, maximum = 65536) {
  const content = Buffer.from(JSON.stringify(payload, null, 2) + '\n')
  assert.ok(content.length <= maximum)
  const log = ownedLog({ directory, name, maximum, current })
  let first, failed = false, saved
  try { log.append(content) } catch (reason) { failed = true; first = reason }
  try { saved = log.finish() } catch (reason) {
    if (failed) throw new AggregateError([first, reason], 'Evidence write and retirement failed', { cause: first })
    throw reason
  }
  if (failed) throw first
  return saved
}

function queryOwnedChild(child, command) {
  assert.ok(Number.isSafeInteger(child.pid) && child.pid > 1 && child.pid !== process.pid)
  let raw
  try {
    raw = execFileSync('/bin/ps', ['-ww', '-p', String(child.pid), '-o', 'pid=,ppid=,uid=,lstart=,command='],
      { encoding: 'utf8', timeout: 5000, maxBuffer: 16384, env: { PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C' } })
  } catch (reason) {
    if (reason.status === 1) return null
    throw reason
  }
  const match = /^(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\d+\s+\d\d:\d\d:\d\d\s+\d{4})\s+([^\n]+)$/u.exec(raw.trim())
  assert.ok(match, 'Cannot parse newly spawned comparison child identity')
  const actor = { pid: Number(match[1]), parentPid: Number(match[2]), uid: Number(match[3]),
    startedAt: match[4].replace(/\s+/gu, ' '), command: match[5] }
  assert.equal(actor.pid, child.pid); assert.equal(actor.parentPid, process.pid)
  assert.equal(actor.uid, process.getuid()); assert.equal(actor.command, command)
  return { ...actor, rawSha256: sha(raw) }
}

/** First-party parent. The reviewed launch wrapper owns exact source pre/postflight and authorizes a single call. */
export async function runBulkPolicyComparisonProfile({ scope, scopePath, scopeSha256, verifyInputs }) {
  assert.equal(process.execPath, node); assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
  assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.equal(process.platform, 'darwin'); assert.equal(process.arch, 'arm64')
  assert.equal(process.getuid(), 501); assert.equal(process.cwd(), work)
  assert.deepEqual(process.argv, [node]); assert.deepEqual(process.execArgv, ['--input-type=module'])
  assert.deepEqual(Object.fromEntries(Object.entries(process.env)), baseEnv)
  assert.equal(scope.schema, 'bulk-policy-comparison-profile-scope/v1')
  assert.equal(dirname(scopePath), work); assert.match(scopeSha256, /^[a-f0-9]{64}$/u)
  assert.equal(dirname(scope.child.path), work); assert.equal(scope.node.path, node)
  const directory = scope.directory, temporary = join(directory, 'child-tmp.noindex')
  assert.equal(dirname(directory), work)
  assert.match(basename(directory), /^bulk-policy-comparison-profile-[0-9]{2}\.noindex$/u)
  const baseCurrent = () => {
    assert.deepEqual(directoryPin(work), scope.workDirectory)
    assert.deepEqual(directoryPin(cache), scope.cacheDirectory)
  }
  baseCurrent(); verifyInputs()
  mkdirSync(directory, { mode: 0o700 })
  const directoryIdentity = directoryPin(directory, true)
  const current = () => { baseCurrent(); assert.deepEqual(directoryPin(directory, true), directoryIdentity) }
  assert.deepEqual(readdirSync(directory), [])
  const channelId = randomBytes(32).toString('hex'), parentPid = process.pid
  const started = performance.now()
  let ownerPin, temporaryIdentity, child, actor, identity, parent, releaseSend, stopSend, parentDrain, outcome, exit, terminal
  let overallTimer, setupTimer, stdoutLog, stderrLog, stdoutPin, stderrPin, observedCreator
  let released = false, listeningSeen = false, expectedDisconnect = false, listenersRemoved = false
  let postflightPassed = false, temporaryRemoved = false, faulted = false, firstFault, validation
  let ackSends = 0, ackCallbacks = 0, stdoutTail = Buffer.alloc(0), stdoutParsingFailed = false, loggingStopped = false
  const frames = [], reads = [], deliveries = [], signals = [], listeners = [], cleanupFailures = []
  const spawned = latch(), listening = latch(), closed = latch()
  const parentResources = createSnapshotResourceBoundary({ readResources: () => readSnapshotSystemResources(cache).values })
  let preSample, postSample
  function remember(reason) {
    if (!faulted) { faulted = true; firstFault = reason }
    spawned.reject(reason); listening.reject(reason)
    parent?.abort(reason)
  }
  function cleanupFailure(reason) {
    if (cleanupFailures.length < 8) cleanupFailures.push(describeFullSetupFailure(reason))
    remember(reason)
  }
  function requestStop(reason) {
    remember(reason); expectedDisconnect = true
    if (!child?.connected || terminal || stopSend) return
    if (identity && released) stopSend = controlSend(child, { type: 'stop', ...identity }, remember)
    else { try { child.disconnect() } catch (error) { cleanupFailure(error) } }
  }
  const listen = (emitter, event, fn) => { listeners.push({ emitter, event, fn }); emitter.on(event, fn) }
  function signalOwned(signal, command) {
    if (exit || terminal || !actor) return false
    const observed = queryOwnedChild(child, command)
    if (!observed) return false
    // The OS row's pid/ppid/uid/start/command must still match the captured actor.
    assert.deepEqual(observed, actor)
    const sent = child.kill(signal)
    signals.push({ signal, sent })
    return sent
  }
  function readFrame(line) {
    assert.ok(line.length > 0 && line.length + 1 <= profileFrameLimit)
    const text = line.toString('utf8')
    assert.ok(Buffer.from(text, 'utf8').equals(line))
    const frame = JSON.parse(text)
    assert.ok(identity); validateProfileFrame(frame, identity)
    assert.ok(frames.length < profileFrameCountLimit)
    frames.push(frame)
    if (frame.event === 'fixture-root-created') {
      assert.equal(observedCreator, undefined)
      assert.equal(dirname(frame.fixtureRoot), cache)
      assert.match(basename(frame.fixtureRoot), /^tockteam-user-raycast-roster-[a-f0-9-]{36}\.noindex$/u)
      // This observation gives no deletion authority. If a failed setup already removed the root,
      // leave the independent live pin absent and keep the child prefix as interrupted evidence.
      try { observedCreator = directoryPin(frame.fixtureRoot, true) }
      catch (reason) { if (reason.code !== 'ENOENT') throw reason }
      if (observedCreator) assert.deepEqual(frame.creator, observedCreator)
    }
    if (frame.event === 'setup-ready' || frame.event === 'work-settled') clearTimeout(setupTimer)
  }
  function collectStdout(chunk) {
    if (loggingStopped) return
    try { stdoutLog.append(chunk) } catch (reason) { stdoutParsingFailed = true; requestStop(reason) }
    if (stdoutParsingFailed) return
    try {
      const bytes = Buffer.concat([stdoutTail, chunk])
      let offset = 0
      for (;;) {
        const end = bytes.indexOf(10, offset)
        if (end < 0) break
        readFrame(bytes.subarray(offset, end)); offset = end + 1
      }
      stdoutTail = Buffer.from(bytes.subarray(offset))
      assert.ok(stdoutTail.length < profileFrameLimit, 'Child stdout has an oversized unfinished frame')
    } catch (reason) { stdoutParsingFailed = true; requestStop(reason) }
  }
  function collectStderr(chunk) {
    if (loggingStopped) return
    try { stderrLog.append(chunk) } catch (reason) { requestStop(reason) }
  }
  function receive(packet) {
    try {
      if (packet?.type === 'listening') {
        assert.ok(!listeningSeen && identity)
        assert.deepEqual(packet, { type: 'listening', ...identity })
        listeningSeen = true; listening.resolve()
      } else if (packet?.type === 'snapshot-progress-request') {
        assert.ok(released && parent && !terminal && !outcome && deliveries.length < 19)
        const delivery = observe(parent.receive(packet))
        deliveries.push(delivery)
        delivery.done.then(() => { if (delivery.state === 'rejected') requestStop(delivery.value) })
      } else if (packet?.type === 'complete' || packet?.type === 'interrupted') {
        assert.ok(released && !outcome)
        const { type, drainSettled, fixtureRemoved, requestsAcknowledged } = packet
        assert.deepEqual(packet, { type, ...identity, drainSettled, fixtureRemoved, requestsAcknowledged })
        assert.equal(typeof drainSettled, 'boolean'); assert.equal(typeof fixtureRemoved, 'boolean')
        assert.ok(requestsAcknowledged === null || Number.isSafeInteger(requestsAcknowledged) &&
          requestsAcknowledged >= 0 && requestsAcknowledged <= 19)
        outcome = packet; expectedDisconnect = true
        if (type === 'interrupted') remember(new Error('Comparison child reported an interrupted attempt'))
      } else throw new Error('Unexpected comparison child control packet')
    } catch (reason) { requestStop(reason) }
  }

  let command
  try {
    preSample = parentResources.check('profile-before-spawn')
    mkdirSync(temporary, { mode: 0o700 })
    temporaryIdentity = directoryPin(temporary, true)
    assert.deepEqual(readdirSync(temporary), [])
    ownerPin = saveEvidence(directory, 'owner.json', { schema: 'bulk-policy-comparison-profile-owner/v1',
      phase, parentPid, scopeSha256, channelId, directoryIdentity, temporaryIdentity }, current)
    const writer = createSnapshotProgress({ directory, rootIdentity: directoryIdentity, ownerSha256: ownerPin.sha256 })
    stdoutLog = ownedLog({ directory, name: 'child-stdout.ndjson', maximum: profileStdoutLimit, current })
    stderrLog = ownedLog({ directory, name: 'child-stderr.txt', maximum: profileStderrLimit, current })
    const args = [scope.child.path, scopePath, scopeSha256, directory, ownerPin.sha256, channelId]
    command = [node, ...args].join(' ')
    current()
    overallTimer = setTimeout(() => requestStop(new Error('Parent comparison overall work deadline reached')), deadlines.overallMilliseconds)
    child = spawn(node, args, { cwd: repo, shell: false, detached: false,
      env: { ...baseEnv, TMPDIR: temporary, TMP: temporary, TEMP: temporary }, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] })
    identity = Object.freeze({ phase, childPid: child.pid, parentPid, ownerSha256: ownerPin.sha256, channelId,
      rootDev: String(directoryIdentity.dev), rootIno: String(directoryIdentity.ino), rootUid: String(directoryIdentity.uid) })
    listen(child, 'spawn', () => spawned.resolve())
    listen(child, 'error', requestStop)
    listen(child, 'exit', (code, signal) => { exit = { code, signal } })
    listen(child, 'close', (code, signal) => {
      terminal = { code, signal }; closed.resolve(terminal)
      if (!listeningSeen) listening.reject(new Error('Child closed before comparison handshake'))
    })
    listen(child, 'disconnect', () => {
      if (expectedDisconnect) return
      const reason = new Error('Child disconnected before its comparison outcome')
      parent?.disconnect(reason); remember(reason)
    })
    listen(child, 'message', receive)
    listen(child.stdout, 'data', collectStdout); listen(child.stderr, 'data', collectStderr)
    listen(child.stdout, 'error', requestStop); listen(child.stderr, 'error', requestStop)
    await within(spawned.promise, metadataWait, 'Owned comparison spawn not observed')
    assert.equal(exit, undefined); assert.equal(terminal, undefined)
    actor = queryOwnedChild(child, command)
    assert.ok(actor, 'New comparison child identity could not be captured; no release')
    await within(listening.promise, metadataWait, 'Owned comparison child did not become ready for release')
    if (faulted) throw firstFault
    current()
    parent = createSnapshotProgressParentPort({
      identity, directory,
      writeCheckpoint(stage, metadata) {
        current()
        const sequence = reads.length
        assert.ok(sequence < 19)
        assert.equal(stage, sequence === 18 ? 'worker-finished' : sequence % 2 === 0 ? 'worker-before-case' : 'worker-after-case')
        const receipt = writer.write(stage, metadata), saved = readSnapshotCheckpoint(receipt.path)
        assert.equal(receipt.sequence, sequence); assert.equal(saved.bytes, receipt.bytes); assert.equal(saved.sha256, receipt.sha256)
        reads.push({ receipt, identity: saved.identity }); current()
        return receipt
      },
      send(packet, callback) {
        ackSends++
        return child.send(packet, reason => { ackCallbacks++; callback(reason) })
      },
    })
    released = true
    setupTimer = setTimeout(() => requestStop(new Error('Parent comparison setup deadline reached')), deadlines.setupMilliseconds)
    releaseSend = controlSend(child, { type: 'captured', ...identity }, remember)
    await within(releaseSend.delivery.done, metadataWait, 'Comparison release delivery not observed')
    if (releaseSend.delivery.state !== 'fulfilled') throw releaseSend.delivery.value
    await within(closed.promise, deadlines.overallMilliseconds - (performance.now() - started), 'Comparison child did not close within the overall budget')
  } catch (reason) { requestStop(reason) }
  finally {
    clearTimeout(setupTimer); clearTimeout(overallTimer)
    if (child && !terminal) {
      requestStop(faulted ? firstFault : new Error('Comparison parent entered cleanup before child close'))
      const remaining = deadlines.overallMilliseconds - (performance.now() - started)
      if (remaining > 0) {
        try { await within(closed.promise, remaining, 'Child did not retire within the remaining disposal budget') }
        catch (reason) { cleanupFailure(reason) }
      }
      if (!terminal) {
        try {
          signalOwned('SIGTERM', command)
          try { await within(closed.promise, 5000, 'Owned comparison child close missing after TERM') }
          catch (reason) {
            cleanupFailure(reason); signalOwned('SIGKILL', command)
            await within(closed.promise, 5000, 'Owned comparison child close remains unconfirmed')
          }
        } catch (reason) { cleanupFailure(reason) }
      }
    }
    for (const send of [releaseSend, stopSend]) if (send) {
      try { await within(send.retired, metadataWait, 'Native control callback retirement is unconfirmed') }
      catch (reason) { cleanupFailure(reason) }
    }
    if (parent) {
      parentDrain = observe(parent.drain())
      try { await within(parentDrain.done, metadataWait, 'Parent acknowledgement callbacks remain pending') }
      catch (reason) { cleanupFailure(reason) }
    }
    const callbacksRetired = (!releaseSend || releaseSend.callbackSeen) && (!stopSend || stopSend.callbackSeen) &&
      (!parent || parentDrain && parentDrain.state !== 'pending') && deliveries.every(delivery => delivery.state !== 'pending')
    if (terminal && callbacksRetired) {
      for (const { emitter, event, fn } of listeners) emitter.removeListener(event, fn)
      listenersRemoved = listeners.every(({ emitter, event, fn }) => !emitter.listeners(event).includes(fn))
    }
    loggingStopped = true
    try { if (stdoutLog) stdoutPin = stdoutLog.finish() } catch (reason) { cleanupFailure(reason) }
    try { if (stderrLog) stderrPin = stderrLog.finish() } catch (reason) { cleanupFailure(reason) }
    if (temporaryIdentity && (!child || terminal && callbacksRetired && listenersRemoved) &&
      (!stdoutLog || stdoutLog.closed()) && (!stderrLog || stderrLog.closed())) {
      try {
        current(); assert.deepEqual(directoryPin(temporary, true), temporaryIdentity)
        assert.deepEqual(readdirSync(temporary), [])
        rmdirSync(temporary); assert.throws(() => lstatSync(temporary), { code: 'ENOENT' }); current()
        temporaryRemoved = true
      } catch (reason) { cleanupFailure(reason) }
    }
    try { verifyInputs(); current(); postflightPassed = true } catch (reason) { remember(reason) }
    if (terminal && preSample) {
      try { postSample = parentResources.check('profile-after-close') } catch (reason) { remember(reason) }
    }
  }

  if (!faulted) {
    try {
      assert.ok(actor && listeningSeen && released && listenersRemoved && temporaryRemoved && postflightPassed)
      assert.deepEqual(exit, { code: 0, signal: null }); assert.deepEqual(terminal, exit)
      assert.deepEqual(signals, []); assert.deepEqual(cleanupFailures, [])
      assert.equal(stdoutParsingFailed, false); assert.equal(stdoutTail.length, 0)
      assert.ok(stdoutPin && !stdoutPin.truncated && stderrPin && stderrPin.bytes === 0 && !stderrPin.truncated)
      assert.ok(releaseSend.callbackSeen && releaseSend.delivery.state === 'fulfilled' && !stopSend)
      assert.equal(ackSends, 19); assert.equal(ackCallbacks, 19); assert.equal(reads.length, 19)
      assert.equal(deliveries.length, 19); assert.ok(deliveries.every(delivery => delivery.state === 'fulfilled'))
      assert.equal(parentDrain.state, 'fulfilled')
      assert.deepEqual(parentDrain.value, { acknowledgementsSent: 19, lastCheckpointSequence: 18 })
      assert.deepEqual(outcome, { type: 'complete', ...identity, drainSettled: true, fixtureRemoved: true, requestsAcknowledged: 19 })
      assert.ok(preSample?.passed && postSample?.passed)
      validation = validateCompletedBulkPolicyChild({ frames, identity, cache, observedCreator })
      current(); assert.throws(() => lstatSync(validation.root), { code: 'ENOENT' }); current()
    } catch (reason) { remember(reason) }
  }
  const parentReceipt = saveEvidence(directory, 'parent-lifecycle.json', {
    schema: 'bulk-policy-comparison-profile-parent/v1', scopePath, scopeSha256, directoryIdentity, ownerPin: ownerPin ?? null,
    identity: identity ?? null, actor: actor ?? null, listeningSeen, released, exit: exit ?? null, terminal: terminal ?? null,
    signals, parentResourceRecords: parentResources.snapshots(), postflightPassed, listenersRemoved, temporaryRemoved,
    release: releaseSend ? { state: releaseSend.delivery.state, callbackSeen: releaseSend.callbackSeen } : null,
    stop: stopSend ? { state: stopSend.delivery.state, callbackSeen: stopSend.callbackSeen } : null,
    parentDrain: parentDrain ? { state: parentDrain.state, value: parentDrain.state === 'fulfilled' ? parentDrain.value :
      parentDrain.state === 'rejected' ? describeFullSetupFailure(parentDrain.value) : null } : null,
    outcome: outcome ?? null, ackSends, ackCallbacks, deliveries: deliveries.map(delivery => delivery.state),
    stdoutPin: stdoutPin ?? null, stderrPin: stderrPin ?? null, stdoutParsingFailed, unfinishedStdoutBytes: stdoutTail.length,
    framesSeen: frames.map(frame => frame.event), observedCreator: observedCreator ?? null, reads,
    failure: faulted ? describeFullSetupFailure(firstFault) : null, cleanupFailures,
    preAssessmentControlsPassed: !faulted && Boolean(validation), resultSaved: false, noAutomaticRetry: true, wholeGoalComplete: false,
  }, current, 256 * 1024)

  let collected, collectionFailure
  const complete = !faulted && Boolean(validation)
  const beforeSave = { matrixFinished: complete, sourceIntegrity: postflightPassed, fixtureIntegrity: complete,
    resourcesPassed: complete, actorsStopped: Boolean(exit && terminal && listenersRemoved),
    fixtureRemoved: complete, resultSaved: false }
  if (identity) {
    try {
      collected = collectComparisonWorkerCheckpoints({ identity, directory, directoryIdentity, expectedButtons: 64, reads, controls: beforeSave })
      assert.deepEqual(collected.assessment, { evaluated: false, materialGain: null })
      if (complete) {
        assert.equal(collected.workerFinished, true); assert.equal(collected.completedCases, 9)
        assert.deepEqual(collected.rows, validation.rows)
      }
    } catch (reason) { collectionFailure = describeFullSetupFailure(reason); collected = undefined }
  }

  const rawReceipt = saveEvidence(directory, 'comparison-result.json', {
    schema: 'bulk-policy-comparison-profile-raw-result/v1', parentReceipt, controlsBeforeSave: beforeSave,
    validation: complete && collected ? validation : null, collectionFailure: collectionFailure ?? null,
    comparison: collected ? { rows: collected.rows, completedCases: collected.completedCases, workerFinished: collected.workerFinished } : null,
    wholeGoalComplete: false,
  }, current)
  // The authenticated comparison rows now have an exclusive, synced, read-back result receipt.
  const controls = { ...beforeSave, resultSaved: true }
  let assessment = { evaluated: false, materialGain: null }, assessmentFailure = null
  if (complete && collected) {
    try {
      current()
      const saved = checkedFile(rawReceipt.path, 65536)
      assert.equal(saved.bytes, rawReceipt.bytes); assert.equal(saved.sha256, rawReceipt.sha256)
      assert.deepEqual(saved.identity, rawReceipt.identity); current()
      const raw = JSON.parse(saved.content)
      assert.equal(raw.controlsBeforeSave.resultSaved, false)
      assert.deepEqual(raw.comparison.rows, collected.rows)
      assessment = assessSavedMenuComparison({ rows: raw.comparison.rows, controls })
      assert.equal(assessment.evaluated, true)
    } catch (reason) {
      assessmentFailure = describeFullSetupFailure(reason)
      assessment = { evaluated: false, materialGain: null }
    }
  }
  const successful = complete && Boolean(collected) && assessment.evaluated
  const receipt = saveEvidence(directory, 'comparison-assessment.json', {
    schema: 'bulk-policy-comparison-profile-assessment/v1', rawReceipt, parentReceipt, controls,
    successful, assessment, assessmentFailure, noAutomaticRetry: true, wholeGoalComplete: false,
  }, current)
  return Object.freeze({ receipt, rawReceipt, parentReceipt, successful, evaluated: assessment.evaluated,
    materialGain: assessment.materialGain, terminal: terminal ?? null, completedCases: collected?.completedCases ?? 0,
    firstFailure: faulted ? describeFullSetupFailure(firstFault) : collectionFailure ?? assessmentFailure })
}
