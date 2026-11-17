import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'
import { prepareSmokeEnvironmentRoots, smokeEnvironment, waitFor } from './launcher-packaged-smoke.mjs'
import { spawnOwnedChild, stopTrackedChild, watchTrackedChild } from './trusted-raycast-process.mjs'
import { OWNED_APPLICATION_OPEN_DOCUMENT_BASENAME, OWNED_APPLICATION_OPEN_DOCUMENT_SHA256, OWNED_APPLICATION_OPEN_DOCUMENT_TEXT } from './raycast-owned-application-open-proof-scene.mjs'

const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const directoryIdentity = path => { const s = lstatSync(path); return { path, dev: s.dev, ino: s.ino, uid: s.uid, mode: s.mode & 0o777 } }

export function assertOwnedApplicationViewerCurrent(prepared) {
  const { root, viewer } = prepared
  assert.match(root.path, /^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+$/u)
  assert.equal(realpathSync(root.path), root.path)
  assert.deepEqual(directoryIdentity(root.path), root, 'Prepared profile root identity changed')
  assert.ok(lstatSync(root.path).isDirectory() && root.uid === process.getuid() && root.mode === 0o700)
  assert.equal(viewer.app, join(root.path, 'owned-viewer', 'TockLauncher File Check.app'))
  assert.equal(viewer.executable, join(viewer.app, 'Contents', 'MacOS', 'Electron'))
  assert.equal(realpathSync(viewer.app), viewer.app)
  assert.deepEqual(directoryIdentity(viewer.app), viewer.identity, 'Prepared viewer identity changed')
  assert.ok(lstatSync(viewer.app).isDirectory() && lstatSync(viewer.executable).isFile())
  assert.equal(realpathSync(viewer.executable), viewer.executable)
  assert.deepEqual(fingerprintMacBundle(viewer.app), viewer.bundle, 'Prepared viewer bundle changed')
}

/** File-only admission; this verifies no macOS delivery or application execution. */
export function readOwnedApplicationOpenPreparation(path, expectedSha256) {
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
  assert.equal(prepared.appLaunched, false); assert.equal(prepared.nativeAcceptance, false)
  assert.equal(prepared.home, process.env.HOME); assert.equal(typeof prepared.home, 'string')
  assert.equal(prepared.viewer.signatureVerified, true)
  assertOwnedApplicationViewerCurrent(prepared)
  assert.deepEqual(readdirSync(prepared.root.path), ['owned-viewer'], 'Prepared profile contents changed before launch')
  assert.deepEqual(readdirSync(join(prepared.root.path, 'owned-viewer')), ['TockLauncher File Check.app'])
  return prepared
}

export async function startOwnedApplicationViewer({ prepared, approved, onSpawn, signal }) {
  assert.equal(approved, true, 'The owned viewer requires explicit effect approval')
  assert.equal(typeof onSpawn, 'function')
  signal.throwIfAborted(); assertOwnedApplicationViewerCurrent(prepared)
  const userData = join(prepared.root.path, 'viewer-user-data')
  await prepareSmokeEnvironmentRoots(userData)
  const env = smokeEnvironment({}, userData)
  env.HOME = prepared.home
  assert.equal(env.HOME, process.env.HOME, 'The viewer must preserve HOME')
  signal.throwIfAborted()
  const child = spawnOwnedChild(prepared.viewer.executable, ['--use-mock-keychain', '--user-data-dir=' + userData], {
    cwd: prepared.viewer.app, env, detached: true, stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  })
  const stopWatching = watchTrackedChild(child)
  const receipts = [], received = []
  let pending = '', stderr = '', bytes = 0, failure, closed = false
  child.once('close', () => { closed = true })
  child.once('error', error => { failure ??= error })
  child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8')
  child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-16000) })
  child.stdout.on('data', chunk => {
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
        assert.ok(frame.status === 'ready' || frame.status === 'received')
        if (frame.status === 'ready') {
          assert.equal(receipts.length, 0); assert.equal(frame.visible, false); assert.equal(frame.focused, false)
        } else {
          assert.equal(receipts[0]?.status, 'ready'); assert.equal(frame.sequence, received.length + 1); assert.ok(frame.sequence <= 3)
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
  const evidence = () => ({ receipts: [...receipts], received: [...received], stderr, closed, failure: failure?.message ?? null })
  const snapshot = () => { inspect(); return evidence() }
  try {
    await onSpawn(child)
    await waitFor(() => { const value = snapshot(); assert.equal(closed, false, 'Owned viewer closed before readiness'); return value }, value => value.receipts[0]?.status === 'ready', 10000)
    return { child, inspect, snapshot, evidence,
      waitForReceived: count => waitFor(() => { const value = snapshot(); assert.equal(closed, false); return value }, value => value.received.length === count, 10000),
      quit: () => { inspect(); assert.equal(child.connected, true); child.send({ type: 'owned-application-viewer-quit' }) },
    }
  } catch (error) {
    error.viewerEvidence = evidence()
    try { await stopWatching() } catch (cleanup) { throw new AggregateError([error, cleanup], 'Owned viewer startup and cleanup failed') }
    throw error
  }
}

/** Observe the original child pipes without changing their request/reply behavior. */
export function observeOwnedApplicationOpen(childPid) {
  const key = Symbol.for('tockteam.private-owned-application-open-observations')
  if (childPid !== undefined) {
    if (!Number.isSafeInteger(childPid) || childPid <= 0 || process[key]
      || !process.argv.includes('--tockteam-launcher-owned-application-open-proof')) throw Error('Invalid application-open observer owner')
    const { ChildProcess } = process.getBuiltinModule('child_process')
    const children = process._getActiveHandles().filter(handle => handle instanceof ChildProcess && handle.pid === childPid
      && handle.spawnargs.some(path => /\/tockteam-user-raycast-[^/]+\/child\.mjs$/u.test(path)))
    if (children.length !== 1 || !children[0].stdin?.writable) throw Error('Original application-open child is unavailable')
    const state = process[key] = { childPid, requests: [], replies: [], outcomes: [] }
    const input = children[0].stdin, write = input.write
    input.write = function (chunk, ...args) {
      const accepted = Reflect.apply(write, this, [chunk, ...args])
      try {
        if (typeof chunk === 'string' && chunk.length <= 2048 && chunk.startsWith('{"type":"native-result",') && state.replies.length < 6) {
          const frame = JSON.parse(chunk)
          state.replies.push({ revision: frame.revision, eventId: frame.eventId, requestId: frame.requestId, succeeded: frame.succeeded,
            ...(typeof frame.message === 'string' ? { message: frame.message.slice(0, 512) } : {}) })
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
          if (frame.extensionId !== 'owned-application-open-proof') continue
          if (frame.type === 'native' && frame.kind === 'openApplication' && state.requests.length < 6) {
            state.requests.push({ sessionId: frame.sessionId, revision: frame.revision, eventId: frame.eventId, requestId: frame.requestId,
              target: frame.target, application: frame.application })
          } else if (frame.type === 'outcome' && state.outcomes.length < 6) {
            state.outcomes.push({ sessionId: frame.sessionId, revision: frame.revision, eventId: frame.eventId, succeeded: frame.succeeded, message: frame.message })
          }
        }
      } catch { /* A malformed observation cannot reject the child stream. */ }
    })
  }
  return { succeeded: true, pid: process.pid, executable: process.execPath, ...(process[key] ?? { requests: [], replies: [], outcomes: [] }) }
}

export async function runOwnedApplicationOpenProof(page, { fixtures, phase, shot, activeChildren, evaluateMain, viewer, signal }) {
  const commandTitle = 'Show Application Open Proof'
  const search = page.locator('#launcher-search')
  assert.deepEqual(activeChildren(), [])
  await search.fill(commandTitle)
  await page.locator('[data-result-id="user-raycast:legacy:show"][aria-selected="true"]').waitFor()
  await search.press('Enter')
  await page.getByText('File Opening Ready', { exact: true }).waitFor({ state: 'visible' })
  assert.equal(activeChildren().length, 1)
  const originalChild = activeChildren()[0], childPid = Number(originalChild.split(':')[0])
  await evaluateMain(observeOwnedApplicationOpen, [childPid], 'owned-application-open-arm')
  await shot('owned-application-open-ready-dark.png')
  const steps = []
  for (const [index, title, status] of [
    [1, 'Open With Viewer', 'Current Action.Open Succeeded'],
    [2, 'Legacy Open With Viewer', 'Legacy OpenAction Succeeded'],
    [3, 'Open With Viewer API', 'Direct Open API Succeeded'],
  ]) {
    signal.throwIfAborted(); viewer.inspect(); phase('owned-application-open-' + index)
    await page.getByRole('button', { name: 'Actions', exact: true }).click()
    await page.getByRole('dialog', { name: 'Extension Actions', exact: true }).getByRole('option', { name: title, exact: true }).click()
    await page.getByText(status, { exact: true }).waitFor({ state: 'visible' })
    const observation = await waitFor(() => evaluateMain(observeOwnedApplicationOpen, [], 'owned-application-open-read-' + index),
      value => value.requests.length === index && value.replies.length === index && value.outcomes.length === index, 5000)
    const delivery = await viewer.waitForReceived(index)
    const request = observation.requests[index - 1], reply = observation.replies[index - 1], outcome = observation.outcomes[index - 1]
    for (const key of ['sessionId', 'eventId', 'requestId']) assert.ok(typeof request[key] === 'string' && request[key].length > 0 && request[key].length <= 128)
    assert.ok(Number.isSafeInteger(request.revision) && request.revision >= 0)
    assert.deepEqual(request.application, { kind: 'path', value: fixtures.viewerPath })
    assert.ok(request.target.startsWith(join(fixtures.userData, 'tmp') + '/tockteam-user-raycast-') && request.target.endsWith('/source/assets/' + OWNED_APPLICATION_OPEN_DOCUMENT_BASENAME))
    assert.equal(delivery.received[index - 1].target, request.target)
    assert.equal(reply.succeeded, true); assert.equal(outcome.succeeded, true); assert.equal(outcome.message, '')
    assert.equal(reply.requestId, request.requestId); assert.equal(reply.eventId, request.eventId); assert.equal(reply.revision, request.revision)
    assert.equal(outcome.eventId, request.eventId); assert.equal(outcome.revision, request.revision); assert.equal(outcome.sessionId, request.sessionId)
    assert.equal(activeChildren()[0].split(':')[0], String(childPid))
    steps.push({ title, status, request, reply, outcome, delivery: delivery.received[index - 1] })
  }
  assert.equal(new Set(steps.map(step => step.request.sessionId)).size, 1)
  assert.equal(new Set(steps.map(step => step.request.target)).size, 1)
  assert.equal(new Set(steps.map(step => step.request.requestId)).size, 3)
  await shot('owned-application-open-completed-dark.png')
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await waitFor(() => activeChildren(), value => value.length === 0, 5000)
  assert.equal(fixtures.install.status().digest, fixtures.identity.digest)
  assert.equal(fixtures.install.status().enabled, true)
  return { steps, children: [originalChild], oneOriginalSession: true, nativeDeliveryObserved: true, viewer: viewer.snapshot(),
    openWithChooserTested: false, defaultApplicationTested: false, wholeGoalComplete: false }
}
