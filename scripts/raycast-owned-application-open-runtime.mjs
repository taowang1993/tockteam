import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, realpathSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { ownedOpenWithProofViewerPath, selectOwnedOpenWithProofApplications } from '../src/launcher-proof-mode.ts'
import { snapshotUserRaycastApplications } from '../src/user-raycast-contract.ts'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'
import { prepareSmokeEnvironmentRoots, smokeEnvironment, waitFor } from './launcher-packaged-smoke.mjs'
import { hasOwnedChildRetired, spawnOwnedChild, stopTrackedChild, watchTrackedChild } from './trusted-raycast-process.mjs'
import { OWNED_APPLICATION_OPEN_DOCUMENT_BASENAME, OWNED_APPLICATION_OPEN_DOCUMENT_SHA256, OWNED_APPLICATION_OPEN_DOCUMENT_TEXT, OWNED_OPEN_WITH_DOCUMENT_BASENAME } from './raycast-owned-application-open-proof-scene.mjs'

const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const directoryIdentity = path => { const s = lstatSync(path); return { path, dev: s.dev, ino: s.ino, uid: s.uid, mode: s.mode & 0o777 } }
const stagedViewerPath = root => join(root, 'owned-viewer', 'TockLauncher File Check.app')

function viewerPathForPreparation(prepared) {
  if (prepared.atApplications !== true) return stagedViewerPath(prepared.root.path)
  assert.equal(prepared.variant, 'open-with')
  const path = ownedOpenWithProofViewerPath(prepared.home)
  const parent = dirname(path), stat = lstatSync(parent)
  assert.ok(stat.isDirectory() && stat.uid === prepared.root.uid && (stat.mode & 0o022) === 0)
  assert.equal(realpathSync(parent), parent)
  return path
}

export function assertOwnedApplicationViewerCurrent(prepared) {
  const { root, viewer } = prepared
  assert.match(root.path, /^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+$/u)
  assert.equal(realpathSync(root.path), root.path)
  assert.deepEqual(directoryIdentity(root.path), root, 'Prepared profile root identity changed')
  assert.ok(lstatSync(root.path).isDirectory() && root.uid === process.getuid() && root.mode === 0o700)
  assert.equal(viewer.app, viewerPathForPreparation(prepared))
  assert.equal(viewer.executable, join(viewer.app, 'Contents', 'MacOS', 'Electron'))
  assert.equal(realpathSync(viewer.app), viewer.app)
  assert.deepEqual(directoryIdentity(viewer.app), viewer.identity, 'Prepared viewer identity changed')
  assert.ok(lstatSync(viewer.app).isDirectory() && lstatSync(viewer.executable).isFile())
  assert.equal(realpathSync(viewer.executable), viewer.executable)
  assert.deepEqual(fingerprintMacBundle(viewer.app), viewer.bundle, 'Prepared viewer bundle changed')
}

/** File-only admission; this verifies no macOS delivery or application execution. */
export function readOwnedApplicationOpenPreparation(path, expectedSha256, { variant, atApplications = false } = {}) {
  assert.ok(variant === undefined || variant === 'open-with', 'Unknown application-open preparation variant')
  assert.ok(!atApplications || variant === 'open-with', 'Applications location is only for Open With')
  assert.match(expectedSha256 ?? '', /^[a-f0-9]{64}$/u)
  assert.equal(resolve(path), path); assert.equal(realpathSync(path), path)
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  let bytes
  try {
    const before = fstatSync(fd, { bigint: true })
    assert.ok(before.isFile() && before.nlink === 1n && before.uid === BigInt(process.getuid()) && before.size > 0n && before.size <= 128n * 1024n)
    bytes = Buffer.alloc(Number(before.size))
    let offset = 0
    while (offset < bytes.length) {
      const count = readSync(fd, bytes, offset, bytes.length - offset, offset)
      assert.ok(count > 0, 'Prepared receipt shortened while reading')
      offset += count
    }
    assert.equal(readSync(fd, Buffer.alloc(1), 0, 1, offset), 0, 'Prepared receipt grew while reading')
    const current = fstatSync(fd, { bigint: true }), selected = lstatSync(path, { bigint: true })
    for (const key of ['dev', 'ino', 'uid', 'mode', 'nlink', 'size', 'mtimeNs', 'ctimeNs']) {
      assert.equal(current[key], before[key]); assert.equal(selected[key], before[key])
    }
    assert.equal(BigInt(bytes.length), before.size)
  } finally { closeSync(fd) }
  assert.equal(hash(bytes), expectedSha256, 'Prepared application-open receipt digest changed')
  const prepared = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  assert.equal(prepared.schema, 'owned-application-open-preparation/v1')
  assert.equal(prepared.variant, variant, 'Application-open preparation variant does not match the requested scene')
  assert.equal(prepared.appLaunched, false); assert.equal(prepared.nativeAcceptance, false)
  assert.equal(prepared.home, process.env.HOME); assert.equal(typeof prepared.home, 'string')
  assert.equal(prepared.viewer.signatureVerified, true)
  assert.equal(prepared.atApplications, undefined, 'Preparation must describe the original staged viewer')
  const staged = stagedViewerPath(prepared.root.path)
  assert.equal(prepared.viewer.app, staged)
  assert.equal(prepared.viewer.identity.path, staged)
  assert.equal(prepared.viewer.executable, join(staged, 'Contents', 'MacOS', 'Electron'))
  const app = atApplications ? ownedOpenWithProofViewerPath(prepared.home) : staged
  const active = atApplications ? { ...prepared, atApplications: true,
    viewer: { ...prepared.viewer, app, executable: join(app, 'Contents', 'MacOS', 'Electron'),
      identity: { ...prepared.viewer.identity, path: app } } } : prepared
  assertOwnedApplicationViewerCurrent(active)
  assert.deepEqual(readdirSync(prepared.root.path), ['owned-viewer'], 'Prepared profile contents changed before launch')
  const staging = dirname(staged)
  assert.ok(lstatSync(staging).isDirectory() && realpathSync(staging) === staging)
  assert.deepEqual(readdirSync(staging), atApplications ? [] : ['TockLauncher File Check.app'])
  return active
}

/** Register only the sealed temporary viewer; callers retain the app until unregister succeeds. */
export async function runOwnedApplicationViewerRegistration({ prepared, approved, operation, signal, onSpawn }) {
  assert.equal(approved, true, 'Temporary viewer registration requires explicit effect approval')
  assert.ok(operation === 'register' || operation === 'unregister', 'Invalid temporary viewer registration operation')
  assert.equal(prepared?.variant, 'open-with', 'Temporary registration requires the chooser variant')
  assert.equal(typeof onSpawn, 'function')
  assert.equal(process.platform, 'darwin')
  assert.ok(typeof prepared.home === 'string' && prepared.home.length > 0)
  assert.equal(prepared.home, process.env.HOME, 'Temporary registration must preserve HOME')
  signal.throwIfAborted(); assertOwnedApplicationViewerCurrent(prepared)
  const temporary = join(prepared.root.path, 'registration-tmp')
  try { mkdirSync(temporary, { mode: 0o700 }) } catch (error) { if (error.code !== 'EEXIST') throw error }
  const stat = lstatSync(temporary)
  assert.ok(stat.isDirectory() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700 && realpathSync(temporary) === temporary)
  const executable = '/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister'
  const args = [operation === 'register' ? '-f' : '-u', prepared.viewer.app]
  signal.throwIfAborted()
  const child = spawnOwnedChild(executable, args, { cwd: prepared.root.path, detached: true, shell: false,
    env: { HOME: prepared.home, PATH: '/usr/bin:/bin:/usr/sbin:/sbin', LC_ALL: 'C', LANG: 'C', TMPDIR: temporary, TMP: temporary, TEMP: temporary },
    stdio: ['ignore', 'pipe', 'pipe'] })
  const stopWatching = watchTrackedChild(child)
  let stdout = '', stderr = '', exit, failure, failed = false, timer, rejectFault
  const fault = new Promise((_, reject) => { rejectFault = reject })
  const terminal = new Promise(resolve => child.once('close', (code, signal) => resolve({ code, signal })))
  const fail = error => { failed = true; failure ??= error; rejectFault(error) }
  child.once('error', fail)
  const append = (kind, chunk) => {
    if (failed) return
    const current = kind === 'stdout' ? stdout : stderr
    if (Buffer.byteLength(current) + Buffer.byteLength(chunk) > 32768) { fail(Error('Temporary viewer registration output exceeded its bound')); return }
    if (kind === 'stdout') stdout += chunk
    else stderr += chunk
  }
  child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8')
  child.stdout.on('data', chunk => append('stdout', chunk)); child.stderr.on('data', chunk => append('stderr', chunk))
  const abort = () => fail(Error('Temporary viewer registration was aborted', { cause: signal.reason }))
  signal.addEventListener('abort', abort, { once: true })
  timer = setTimeout(() => fail(Error('Temporary viewer registration timed out')), 5000)
  try {
    if (signal.aborted) abort()
    await Promise.race([Promise.resolve().then(() => onSpawn(child)), fault])
    exit = await Promise.race([terminal, fault])
    signal.throwIfAborted()
    assert.deepEqual(exit, { code: 0, signal: null }, 'Temporary viewer registration did not exit normally')
  } catch (error) { failed = true; failure ??= error }
  finally {
    clearTimeout(timer); signal.removeEventListener('abort', abort)
    try { await stopWatching() } catch (error) { failure = failed ? new AggregateError([failure, error], 'Registration and owned cleanup failed') : error; failed = true }
  }
  const originalHandleRetired = hasOwnedChildRetired(child, { group: true })
  let viewerUnchanged = false
  try { assertOwnedApplicationViewerCurrent(prepared); viewerUnchanged = true }
  catch (error) { failure = failed ? new AggregateError([failure, error], 'Registration and viewer custody failed') : error; failed = true }
  if (!originalHandleRetired) { failed = true; failure ??= Error('Temporary viewer registration owner did not retire') }
  const evidence = { operation, succeeded: !failed, exit, originalHandleRetired, viewerUnchanged,
    viewerApp: prepared.viewer.app, pid: child.pid, executable, args, stdout, stderr }
  if (failed) {
    const error = failure instanceof Error ? failure : Error('Temporary viewer registration failed', { cause: failure })
    error.registrationEvidence = evidence; throw error
  }
  return evidence
}

export async function startOwnedApplicationViewer({ prepared, approved, onSpawn, signal, startupTimeoutMs = 10000 }) {
  assert.equal(approved, true, 'The owned viewer requires explicit effect approval')
  assert.equal(typeof onSpawn, 'function')
  assert.ok(Number.isSafeInteger(startupTimeoutMs) && startupTimeoutMs >= 1000 && startupTimeoutMs <= 60000,
    'Invalid owned viewer startup deadline')
  signal.throwIfAborted(); assertOwnedApplicationViewerCurrent(prepared)
  assert.ok(prepared.variant === undefined || prepared.variant === 'open-with', 'Unknown owned viewer variant')
  const openWith = prepared.variant === 'open-with'
  const maximumDeliveries = openWith ? 2 : 3
  const userData = join(prepared.root.path, 'viewer-user-data')
  await prepareSmokeEnvironmentRoots(userData)
  const env = smokeEnvironment({}, userData)
  env.HOME = prepared.home
  assert.equal(env.HOME, process.env.HOME, 'The viewer must preserve HOME')
  signal.throwIfAborted()
  const startedAt = performance.now()
  const child = spawnOwnedChild(prepared.viewer.executable, ['--use-mock-keychain', '--user-data-dir=' + userData], {
    cwd: prepared.viewer.app, env, detached: true, stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  })
  const stopWatching = watchTrackedChild(child)
  const receipts = [], received = [], startupStages = []
  const expectedStartupStages = ['main-entered', 'electron-ready', 'window-created']
  let pending = '', stderr = '', bytes = 0, failure, exit = null
  child.once('close', (code, signal) => { exit = { code, signal } })
  child.once('error', error => { failure ??= error })
  child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8')
  child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-16000) })
  child.stdout.on('data', chunk => {
    if (failure) return
    try {
      bytes += Buffer.byteLength(chunk)
      assert.ok(bytes <= 32768 && receipts.length <= 5, 'Owned viewer output exceeded its bound')
      pending += chunk
      const lines = pending.split('\n'); pending = lines.pop()
      for (const line of lines) {
        assert.ok(line.length <= 4096)
        const frame = JSON.parse(line)
        assert.equal(frame.type, 'owned-application-viewer'); assert.equal(frame.pid, child.pid)
        assert.equal(frame.executable, prepared.viewer.executable)
        if (frame.status === 'failed') throw Error('Owned viewer refused: ' + String(frame.error).slice(0, 128))
        if (frame.status === 'startup-stage') {
          const expected = expectedStartupStages[startupStages.length]
          assert.ok(openWith && receipts.length === 0 && expected !== undefined && frame.stage === expected,
            'Unexpected owned viewer startup stage')
          startupStages.push({ stage: expected, elapsedMs: Math.round(performance.now() - startedAt) })
          continue
        }
        assert.ok(frame.status === 'ready' || frame.status === 'received')
        if (frame.status === 'ready') {
          assert.equal(receipts.length, 0); assert.equal(frame.visible, false); assert.equal(frame.focused, false)
        } else {
          assert.equal(receipts[0]?.status, 'ready'); assert.equal(frame.sequence, received.length + 1); assert.ok(frame.sequence <= maximumDeliveries)
          assert.equal(typeof frame.target, 'string'); assert.ok(frame.target.length <= 4096)
          assert.equal(frame.sha256, OWNED_APPLICATION_OPEN_DOCUMENT_SHA256)
          assert.equal(frame.bytes, Buffer.byteLength(OWNED_APPLICATION_OPEN_DOCUMENT_TEXT))
          assert.equal(frame.visible, true); assert.equal(frame.focused, true)
          received.push(frame)
        }
        receipts.push(frame)
      }
      assert.ok(pending.length <= 4096)
    } catch (error) { failure ??= error }
  })
  const inspect = () => { signal.throwIfAborted(); if (failure) throw failure }
  const evidence = () => ({ receipts: [...receipts], received: [...received], stderr, closed: exit !== null, failure: failure?.message ?? null,
    ...(openWith ? { startupStages: startupStages.map(stage => ({ ...stage })), exit } : {}) })
  const snapshot = () => { inspect(); return evidence() }
  const remainingStartupMs = () => Math.ceil(startupTimeoutMs - (performance.now() - startedAt))
  const startupDeadlineMessage = 'Owned viewer startup deadline expired'
  let observerTimer
  try {
    await Promise.race([
      Promise.resolve().then(() => onSpawn(child)),
      new Promise((_, reject) => {
        observerTimer = setTimeout(() => reject(Error(startupDeadlineMessage)), Math.max(0, remainingStartupMs()))
      }),
    ])
    clearTimeout(observerTimer)
    const remaining = remainingStartupMs()
    assert.ok(remaining > 0, startupDeadlineMessage)
    await waitFor(evidence, value => signal.aborted || value.closed || value.failure !== null || value.receipts[0]?.status === 'ready',
      remaining)
    inspect()
    assert.equal(exit, null, 'Owned viewer closed during startup')
    assert.ok(remainingStartupMs() > 0, startupDeadlineMessage)
    return { child, inspect, snapshot, evidence,
      waitForReceived: count => waitFor(() => { const value = snapshot(); assert.equal(value.closed, false); return value }, value => value.received.length === count, 10000),
      quit: () => { inspect(); assert.equal(child.connected, true); child.send({ type: 'owned-application-viewer-quit' }) },
    }
  } catch (error) {
    const startupFailure = error instanceof Error ? error : Error('Owned viewer startup failed', { cause: error })
    const viewerEvidence = evidence()
    startupFailure.viewerEvidence = viewerEvidence
    try { await stopWatching() } catch (cleanup) {
      throw Object.assign(new AggregateError([startupFailure, cleanup], 'Owned viewer startup and cleanup failed'), { viewerEvidence })
    }
    throw startupFailure
  } finally { clearTimeout(observerTimer) }
}

/** Observe the original child pipes without changing their request/reply behavior. */
export function observeOwnedApplicationOpen(childPid, variant) {
  const key = Symbol.for('tockteam.private-owned-application-open-observations')
  if (variant !== undefined && variant !== 'open-with') throw Error('Invalid application-open observer variant')
  if (childPid !== undefined) {
    if (!Number.isSafeInteger(childPid) || childPid <= 0 || process[key]
      || !process.argv.includes('--tockteam-launcher-owned-application-open-proof')) throw Error('Invalid application-open observer owner')
    const { ChildProcess } = process.getBuiltinModule('child_process')
    const children = process._getActiveHandles().filter(handle => handle instanceof ChildProcess && handle.pid === childPid
      && handle.spawnargs.some(path => /\/tockteam-user-raycast-[^/]+\/child\.mjs$/u.test(path)))
    if (children.length !== 1 || !children[0].stdin?.writable) throw Error('Original application-open child is unavailable')
    const extensionId = variant === 'open-with' ? 'owned-open-with-proof' : 'owned-application-open-proof'
    const state = process[key] = { childPid, extensionId, requests: [], replies: [], outcomes: [], lookups: [], lookupReplies: [] }
    const input = children[0].stdin, write = input.write
    input.write = function (chunk, ...args) {
      const accepted = Reflect.apply(write, this, [chunk, ...args])
      try {
        if (typeof chunk === 'string' && chunk.length <= 2048 && chunk.startsWith('{"type":"native-result",') && state.replies.length < 6) {
          const frame = JSON.parse(chunk)
          state.replies.push({ revision: frame.revision, eventId: frame.eventId, requestId: frame.requestId, succeeded: frame.succeeded,
            ...(typeof frame.message === 'string' ? { message: frame.message.slice(0, 512) } : {}) })
        }
        if (variant === 'open-with' && typeof chunk === 'string' && chunk.length <= 8192
          && chunk.startsWith('{"type":"application-result",') && state.lookupReplies.length < 4) {
          const frame = JSON.parse(chunk)
          if (frame.extensionId === extensionId) state.lookupReplies.push({ sessionId: frame.sessionId, revision: frame.revision,
            requestId: frame.requestId, succeeded: frame.succeeded, ...(frame.succeeded ? { result: frame.result } : { message: frame.message }) })
        }
      } catch { /* Observation must preserve the original pipe behavior. */ }
      return accepted
    }
    let pending = ''
    children[0].stdout.on('data', chunk => {
      try {
        if (typeof chunk !== 'string' || chunk.length > 65536) { pending = ''; return }
        pending += chunk
        if (pending.length > 65536) { pending = ''; return }
        const lines = pending.split('\n'); pending = lines.pop()
        for (const line of lines) {
          if (line.length > 8192 || !line.startsWith('{"type":')) continue
          const frame = JSON.parse(line)
          if (frame.extensionId !== extensionId) continue
          if (frame.type === 'native' && frame.kind === 'openApplication' && state.requests.length < 6) {
            state.requests.push({ sessionId: frame.sessionId, revision: frame.revision, eventId: frame.eventId, requestId: frame.requestId,
              target: frame.target, application: frame.application })
          } else if (variant === 'open-with' && frame.type === 'application-lookup' && state.lookups.length < 4) {
            state.lookups.push({ sessionId: frame.sessionId, revision: frame.revision, requestId: frame.requestId, request: frame.request })
          } else if (frame.type === 'outcome' && state.outcomes.length < (variant === 'open-with' ? 12 : 6)) {
            state.outcomes.push({ sessionId: frame.sessionId, revision: frame.revision, eventId: frame.eventId, succeeded: frame.succeeded, message: frame.message })
          }
        }
      } catch { /* A malformed observation cannot reject the child stream. */ }
    })
  }
  return { succeeded: true, pid: process.pid, executable: process.execPath, ...(process[key] ?? { requests: [], replies: [], outcomes: [] }) }
}

function assertOwnedApplicationOpenTarget(target, userData, variant) {
  const prefix = join(userData, 'tmp') + '/tockteam-user-raycast-'
  assert.ok(typeof target === 'string' && target.startsWith(prefix))
  const parts = target.slice(prefix.length).split('/')
  assert.equal(parts.length, 4); assert.match(parts[0], /^[A-Za-z0-9]+$/u)
  assert.deepEqual(parts.slice(1), ['source', 'assets', variant === 'open-with'
    ? OWNED_OPEN_WITH_DOCUMENT_BASENAME : OWNED_APPLICATION_OPEN_DOCUMENT_BASENAME])
}

function readOwnedOpenWithLookup(observation, fixtures, index) {
  assert.equal(observation.lookups.length, index); assert.equal(observation.lookupReplies.length, index)
  const lookup = observation.lookups[index - 1], lookupReply = observation.lookupReplies[index - 1]
  assert.ok(lookup?.request && lookupReply, 'Missing correlated Open With lookup')
  assert.deepEqual(lookup.request, { kind: 'suitable', path: lookup.request.path })
  assertOwnedApplicationOpenTarget(lookup.request.path, fixtures.userData, 'open-with')
  assert.match(lookup.requestId, /^application-[1-9]\d*$/u)
  assert.ok(typeof lookup.sessionId === 'string' && lookup.sessionId.length > 0 && lookup.sessionId.length <= 128)
  assert.ok(Number.isSafeInteger(lookup.revision) && lookup.revision >= 0)
  for (const key of ['requestId', 'revision', 'sessionId']) assert.equal(lookupReply[key], lookup[key])
  assert.equal(typeof lookupReply.succeeded, 'boolean')
  if (lookupReply.succeeded) assert.ok(Array.isArray(lookupReply.result) && lookupReply.result.length <= 1024)
  return { lookup, lookupReply }
}

function assertOwnedOpenWithViewer(lookupReply, viewerPath) {
  assert.equal(lookupReply.succeeded, true, 'Owned Open With lookup was rejected')
  const expected = [{ path: viewerPath, name: 'TockLauncher File Check', localizedName: 'TockLauncher File Check', bundleId: 'dev.tockteam.owned-open-with-viewer' }]
  assert.ok(isDeepStrictEqual(lookupReply.result, expected), 'Owned Open With lookup did not return the temporary viewer')
}

/** Diagnose discovery without retaining other installed applications' metadata. */
export function summarizeOwnedOpenWithDiscovery(value, viewerPath) {
  const staged = /^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+\/owned-viewer\/TockLauncher File Check\.app$/u.test(viewerPath)
  assert.ok(staged || viewerPath === ownedOpenWithProofViewerPath(process.env.HOME))
  const applications = snapshotUserRaycastApplications(value)
  assert.ok(applications, 'Native Open With lookup returned invalid metadata')
  const viewer = applications.filter(app => app.bundleId === 'dev.tockteam.owned-open-with-viewer')
  const tmpAlias = staged ? viewerPath.slice('/private'.length) : undefined
  return {
    returnedCount: applications.length,
    viewerBundleCount: viewer.length,
    exactViewerPathCount: viewer.filter(app => app.path === viewerPath).length,
    tmpAliasViewerPathCount: viewer.filter(app => app.path === tmpAlias).length,
    matchingViewerDisplayCount: viewer.filter(app => app.name === 'TockLauncher File Check' && app.localizedName === 'TockLauncher File Check').length,
    admittedViewerCount: selectOwnedOpenWithProofApplications(applications, viewerPath).length,
  }
}

export function verifyOwnedApplicationOpenStep({ observation, delivery, fixtures, index, variant }) {
  assert.ok(variant === undefined || variant === 'open-with')
  assert.ok(Number.isSafeInteger(index) && index >= 1 && index <= (variant === 'open-with' ? 2 : 3))
  assert.equal(observation.requests.length, index); assert.equal(observation.replies.length, index)
  assert.equal(delivery.received.length, index)
  const request = observation.requests[index - 1], reply = observation.replies[index - 1], received = delivery.received[index - 1]
  assert.ok(request && reply && received)
  for (const key of ['sessionId', 'eventId', 'requestId']) assert.ok(typeof request[key] === 'string' && request[key].length > 0 && request[key].length <= 128)
  assert.ok(Number.isSafeInteger(request.revision) && request.revision >= 0)
  assert.deepEqual(request.application, { kind: 'path', value: fixtures.viewerPath })
  assertOwnedApplicationOpenTarget(request.target, fixtures.userData, variant)
  assert.equal(received.target, request.target); assert.equal(received.sequence, index)
  assert.equal(received.sha256, OWNED_APPLICATION_OPEN_DOCUMENT_SHA256); assert.equal(received.bytes, Buffer.byteLength(OWNED_APPLICATION_OPEN_DOCUMENT_TEXT))
  assert.equal(received.visible, true); assert.equal(received.focused, true)
  assert.equal(reply.succeeded, true)
  for (const key of ['requestId', 'eventId', 'revision']) assert.equal(reply[key], request[key])
  const outcomes = observation.outcomes.filter(outcome => outcome.eventId === request.eventId && outcome.revision === request.revision && outcome.sessionId === request.sessionId)
  assert.equal(outcomes.length, 1)
  const outcome = outcomes[0]; assert.equal(outcome.succeeded, true); assert.equal(outcome.message, '')
  let lookup, lookupReply
  if (variant === 'open-with') {
    ({ lookup, lookupReply } = readOwnedOpenWithLookup(observation, fixtures, index))
    assert.equal(lookup.request.path, request.target)
    assert.equal(lookup.sessionId, request.sessionId)
    assertOwnedOpenWithViewer(lookupReply, fixtures.viewerPath)
  }
  return { request, reply, outcome, delivery: received, ...(variant === 'open-with' ? { lookup, lookupReply } : {}) }
}

export async function runOwnedApplicationOpenProof(page, { fixtures, phase, shot, activeChildren, evaluateMain, viewer, signal, variant, onLookup }) {
  assert.ok(variant === undefined || variant === 'open-with', 'Unknown application-open proof variant')
  const chooser = variant === 'open-with', commandTitle = chooser ? 'Show Open With Proof' : 'Show Application Open Proof'
  const prefix = chooser ? 'owned-open-with' : 'owned-application-open'
  const search = page.locator('#launcher-search')
  assert.deepEqual(activeChildren(), [])
  await search.fill(commandTitle)
  await page.locator('[data-result-id="user-raycast:legacy:show"][aria-selected="true"]').waitFor()
  await search.press('Enter')
  await page.getByText(chooser ? 'Application Chooser Ready' : 'File Opening Ready', { exact: true }).waitFor({ state: 'visible' })
  assert.equal(activeChildren().length, 1)
  const originalChild = activeChildren()[0], childPid = Number(originalChild.split(':')[0])
  await evaluateMain(observeOwnedApplicationOpen, chooser ? [childPid, 'open-with'] : [childPid], prefix + '-arm')
  await shot(prefix + '-ready-dark.png')
  const steps = []
  const actions = chooser ? [
    [1, 'Choose an Application', 'Current Action.OpenWith Succeeded'],
    [2, 'Choose an Application (Legacy)', 'Legacy OpenWithAction Succeeded'],
  ] : [
    [1, 'Open With Viewer', 'Current Action.Open Succeeded'],
    [2, 'Legacy Open With Viewer', 'Legacy OpenAction Succeeded'],
    [3, 'Open With Viewer API', 'Direct Open API Succeeded'],
  ]
  for (const [index, title, status] of actions) {
    signal.throwIfAborted(); viewer.inspect(); phase(prefix + '-' + index)
    await page.getByRole('button', { name: 'Actions', exact: true }).click()
    await page.getByRole('dialog', { name: 'Extension Actions', exact: true }).getByRole('option', { name: title, exact: true }).click()
    if (chooser) {
      const observed = await waitFor(() => evaluateMain(observeOwnedApplicationOpen, [], prefix + '-lookup-' + index),
        value => value.lookups.length >= index && value.lookupReplies.length >= index, 5500)
      const { lookup, lookupReply } = readOwnedOpenWithLookup(observed, fixtures, index)
      onLookup?.({ index, requestId: lookup.requestId, sessionId: lookup.sessionId, revision: lookup.revision,
        target: lookup.request.path, succeeded: lookupReply.succeeded, returnedCount: lookupReply.succeeded ? lookupReply.result.length : null })
      assertOwnedOpenWithViewer(lookupReply, fixtures.viewerPath)
      await page.getByText('TockLauncher File Check', { exact: true }).waitFor({ state: 'visible' })
      if (index === 1) await shot(prefix + '-chooser-dark.png')
      await page.getByRole('button', { name: 'Actions', exact: true }).click()
      await page.getByRole('dialog', { name: 'Extension Actions', exact: true }).getByRole('option', { name: 'Open With TockLauncher File Check', exact: true }).click()
    } else await page.getByText(status, { exact: true }).waitFor({ state: 'visible' })
    const observation = await waitFor(() => evaluateMain(observeOwnedApplicationOpen, [], prefix + '-read-' + index), value => {
      const request = value.requests[index - 1]
      return value.requests.length === index && value.replies.length === index && request !== undefined
        && value.outcomes.some(outcome => outcome.sessionId === request.sessionId && outcome.revision === request.revision && outcome.eventId === request.eventId)
        && (!chooser || value.lookups.length === index && value.lookupReplies.length === index)
    }, 5000)
    const delivery = await viewer.waitForReceived(index)
    const verified = verifyOwnedApplicationOpenStep({ observation, delivery, fixtures, index, variant })
    if (chooser) {
      await page.getByRole('button', { name: 'Back', exact: true }).click()
      await page.getByText(status, { exact: true }).waitFor({ state: 'visible' })
    }
    assert.equal(activeChildren()[0].split(':')[0], String(childPid))
    steps.push({ title, status, ...verified })
  }
  assert.equal(new Set(steps.map(step => step.request.sessionId)).size, 1)
  assert.equal(new Set(steps.map(step => step.request.target)).size, 1)
  assert.equal(new Set(steps.map(step => step.request.requestId)).size, steps.length)
  await shot(prefix + '-completed-dark.png')
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await waitFor(() => activeChildren(), value => value.length === 0, 5000)
  assert.equal(fixtures.install.status().digest, fixtures.identity.digest)
  assert.equal(fixtures.install.status().enabled, true)
  return { steps, children: [originalChild], oneOriginalSession: true, nativeDeliveryObserved: true, viewer: viewer.snapshot(),
    openWithChooserTested: chooser, ...(chooser ? { actualApplicationLookupObserved: true } : {}), defaultApplicationTested: false, wholeGoalComplete: false }
}
