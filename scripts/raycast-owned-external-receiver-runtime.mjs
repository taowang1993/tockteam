// Own one fixed external test application. These functions do nothing at import time.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { constants, closeSync, fstatSync, lstatSync, mkdirSync, openSync, readdirSync, readSync, realpathSync, rmSync, rmdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'
import { spawnOwnedChild, watchTrackedChild, hasOwnedChildRetired } from './trusted-raycast-process.mjs'

const rootPattern = /^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+$/u
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const directory = path => { const s = lstatSync(path); return { path, dev: s.dev, ino: s.ino, uid: s.uid, mode: s.mode & 0o777 } }
const frameKeys = ['type', 'nonce', 'pid', 'executable', 'status', 'sequence', 'phase', 'visible', 'focused', 'fieldMatches', 'selectionMatches'].sort()

/** Pure receipt validator; never grants authority to choose text, a path, or a process. */
export function createOwnedExternalReceiverProtocol(owner) {
  assert.match(owner.nonce ?? '', /^[a-f0-9]{32}$/u)
  assert.ok(Number.isSafeInteger(owner.pid) && owner.pid > 0)
  assert.ok(typeof owner.executable === 'string' && owner.executable.startsWith('/'))
  const receipts = []
  let phase = 'idle', sequence = 0, pending, ready = false, quitting = false
  return {
    command(operation) {
      assert.ok(ready && !quitting, 'External receiver is not ready or is quitting')
      assert.equal(pending, undefined, 'External receiver command is pending')
      assert.ok(['arm-selection', 'arm-paste', 'arm-paste-only', 'snapshot', 'quit'].includes(operation), 'Invalid external receiver operation')
      if (operation === 'arm-selection') assert.equal(phase, 'idle', 'External receiver phase mismatch')
      if (operation === 'arm-paste') assert.equal(phase, 'selection', 'External receiver phase mismatch')
      if (operation === 'arm-paste-only') assert.equal(phase, 'idle', 'External receiver phase mismatch')
      if (operation === 'snapshot') assert.notEqual(phase, 'idle', 'External receiver phase mismatch')
      assert.ok(sequence < 64, 'External receiver command bound exceeded')
      pending = { sequence: ++sequence, operation }
      return { type: 'owned-external-receiver', nonce: owner.nonce, ...pending }
    },
    accept(frame) {
      assert.ok(frame && typeof frame === 'object' && Object.getPrototypeOf(frame) === Object.prototype, 'Invalid external receiver frame')
      assert.deepEqual(Object.keys(frame).sort(), frame.status === 'failed' ? [...frameKeys, 'error'].sort() : frameKeys, 'Unexpected external receiver fields')
      assert.equal(frame.type, 'owned-external-receiver', 'Invalid external receiver type')
      for (const key of ['nonce', 'pid', 'executable']) assert.equal(frame[key], owner[key], 'External receiver owner mismatch')
      for (const key of ['visible', 'focused', 'fieldMatches', 'selectionMatches']) assert.equal(typeof frame[key], 'boolean', 'Invalid external receiver state')
      assert.ok(receipts.length < 66 && !quitting, 'External receiver output bound exceeded or quitting')
      if (frame.status === 'failed') throw Error('External receiver refused: ' + String(frame.error).slice(0, 80))
      if (!ready) {
        assert.equal(frame.status, 'ready', 'External receiver did not start ready')
        assert.equal(frame.sequence, 0, 'External receiver startup sequence mismatch')
        assert.equal(frame.phase, 'idle', 'External receiver startup phase mismatch')
        for (const key of ['visible', 'focused', 'fieldMatches', 'selectionMatches']) assert.equal(frame[key], false, 'External receiver activated before arming')
        ready = true
      } else {
        assert.ok(pending, 'Unsolicited external receiver frame')
        assert.equal(frame.sequence, pending.sequence, 'External receiver sequence mismatch')
        const status = pending.operation === 'quit' ? 'quitting' : pending.operation === 'snapshot' ? 'snapshot' : 'armed'
        const nextPhase = pending.operation === 'arm-selection' ? 'selection' : ['arm-paste', 'arm-paste-only'].includes(pending.operation) ? 'paste' : phase
        assert.equal(frame.status, status, 'External receiver response mismatch')
        assert.equal(frame.phase, nextPhase, 'External receiver phase mismatch')
        if (status === 'armed') {
          assert.ok(frame.visible && frame.focused, 'External receiver did not gain focus')
          assert.equal(frame.fieldMatches, nextPhase === 'selection', 'External receiver field was not armed')
          assert.equal(frame.selectionMatches, nextPhase === 'selection', 'External receiver selection was not armed')
        }
        phase = nextPhase
        quitting = status === 'quitting'
        pending = undefined
      }
      receipts.push(Object.freeze({ ...frame }))
    },
    snapshot: () => ({ ready, phase, sequence, quitting, pending: pending ? { ...pending } : undefined, receipts: [...receipts] }),
  }
}

export function assertOwnedExternalReceiverCurrent(prepared) {
  assert.equal(prepared.schema, 'owned-external-receiver-preparation/v1')
  assert.equal(prepared.home, process.env.HOME)
  assert.equal(prepared.appLaunched, false)
  assert.equal(prepared.nativeAcceptance, false)
  assert.match(prepared.nonce, /^[a-f0-9]{32}$/u)
  assert.match(prepared.root.path, rootPattern)
  assert.equal(realpathSync(prepared.root.path), prepared.root.path)
  assert.deepEqual(directory(prepared.root.path), prepared.root, 'External receiver root identity changed')
  assert.equal(prepared.root.uid, process.getuid())
  assert.equal(prepared.root.mode, 0o700)
  const { receiver } = prepared
  assert.equal(receiver.app, join(prepared.root.path, 'owned-receiver', 'TockLauncher External Check.app'))
  assert.equal(receiver.executable, join(receiver.app, 'Contents/MacOS/Electron'))
  assert.equal(realpathSync(receiver.app), receiver.app)
  assert.equal(realpathSync(receiver.executable), receiver.executable)
  assert.equal(receiver.signatureVerified, true)
  assert.match(receiver.bundleId, /^com\.tockteam\.ownedexternal\.[a-z0-9]+$/u)
  assert.deepEqual(directory(receiver.app), receiver.identity, 'External receiver app identity changed')
  assert.deepEqual(fingerprintMacBundle(receiver.app), receiver.bundle, 'External receiver bundle changed')
}

/** Bounded file-only admission. No native module is loaded and no app is executed. */
export function readOwnedExternalReceiverPreparation(path, sha256) {
  assert.match(sha256 ?? '', /^[a-f0-9]{64}$/u)
  assert.equal(resolve(path), path)
  assert.equal(realpathSync(path), path)
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  let bytes
  try {
    const before = fstatSync(fd, { bigint: true })
    assert.ok(before.isFile() && before.nlink === 1n && before.uid === BigInt(process.getuid()) && before.size > 0n && before.size <= 131072n)
    bytes = Buffer.alloc(Number(before.size))
    let offset = 0
    while (offset < bytes.length) { const count = readSync(fd, bytes, offset, bytes.length - offset, offset); assert.ok(count > 0); offset += count }
    assert.equal(readSync(fd, Buffer.alloc(1), 0, 1, offset), 0)
    for (const now of [fstatSync(fd, { bigint: true }), lstatSync(path, { bigint: true })]) for (const key of ['dev', 'ino', 'uid', 'mode', 'nlink', 'size', 'mtimeNs', 'ctimeNs']) assert.equal(now[key], before[key])
  } finally { closeSync(fd) }
  assert.equal(hash(bytes), sha256, 'External receiver preparation changed')
  const prepared = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  assertOwnedExternalReceiverCurrent(prepared)
  return prepared
}

/** Caller must first certify retirement of the original observed app tree. Preserve private profile evidence. */
export function removeOwnedExternalReceiverApp(prepared) {
  assertOwnedExternalReceiverCurrent(prepared)
  const parent = join(prepared.root.path, 'owned-receiver')
  assert.equal(realpathSync(parent), parent)
  assert.deepEqual(readdirSync(parent), ['TockLauncher External Check.app'])
  rmSync(prepared.receiver.app, { recursive: true })
  rmdirSync(parent)
  return { appRemoved: true, privateProfileRetained: true, app: prepared.receiver.app }
}

export async function startOwnedExternalReceiver({ prepared, approved, onSpawn, signal }) {
  assert.equal(approved, true, 'The external receiver requires fresh effects approval')
  assert.equal(typeof onSpawn, 'function')
  signal.throwIfAborted()
  assertOwnedExternalReceiverCurrent(prepared)
  const userData = join(prepared.root.path, 'external-receiver-user-data'), temporary = join(prepared.root.path, 'external-receiver-tmp')
  for (const path of [userData, temporary]) mkdirSync(path, { mode: 0o700 })
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(?:DSH_|TOCKTEAM_|ELECTRON_RUN_AS_NODE$|NODE_OPTIONS$)/u.test(key)))
  Object.assign(env, { HOME: prepared.home, TMPDIR: temporary, TMP: temporary, TEMP: temporary })
  const child = spawnOwnedChild(prepared.receiver.executable, ['--use-mock-keychain', '--user-data-dir=' + userData], { cwd: prepared.receiver.app, env, detached: true, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] })
  const stop = watchTrackedChild(child)
  const protocol = createOwnedExternalReceiverProtocol({ nonce: prepared.nonce, pid: child.pid, executable: prepared.receiver.executable })
  let failure, pending = '', outputBytes = 0, stderr = '', closed = false, exit
  const completion = new Promise(resolve => child.once('close', (code, signal) => { closed = true; exit = { code, signal }; resolve(exit) }))
  child.once('error', error => { failure ??= error })
  child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8')
  child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-16000) })
  child.stdout.on('data', chunk => {
    try {
      outputBytes += Buffer.byteLength(chunk); assert.ok(outputBytes <= 131072, 'External receiver output exceeded its bound')
      pending += chunk
      const lines = pending.split('\n'); pending = lines.pop()
      for (const line of lines) { assert.ok(Buffer.byteLength(line) <= 4096); protocol.accept(JSON.parse(line)) }
      assert.ok(Buffer.byteLength(pending) <= 4096)
    } catch (error) { failure ??= error }
  })
  const inspect = () => { signal.throwIfAborted(); if (failure) throw failure }
  const waitFor = async (predicate, timeout = 10000) => {
    const end = Date.now() + timeout
    while (!predicate()) { inspect(); assert.equal(closed, false, 'External receiver closed before its receipt'); assert.ok(Date.now() < end, 'External receiver response timed out'); await new Promise(resolve => setTimeout(resolve, 25)) }
    inspect()
  }
  const command = async operation => {
    inspect(); assert.equal(child.connected, true, 'Original external receiver pipe is unavailable')
    const request = protocol.command(operation)
    child.send(request, error => { if (error) failure ??= error })
    await waitFor(() => protocol.snapshot().receipts.at(-1)?.sequence === request.sequence)
    return protocol.snapshot().receipts.at(-1)
  }
  const evidence = () => ({ ...protocol.snapshot(), pid: child.pid, closed, exit, groupRetired: hasOwnedChildRetired(child, { group: true }), stderr, failure: failure?.message ?? null })
  try {
    await onSpawn(child)
    await waitFor(() => protocol.snapshot().ready)
    return { child, command, inspect, evidence, stop,
      identity: () => ({ pid: child.pid, alive: !closed && child.exitCode === null && child.signalCode === null, connected: child.connected, bundleId: prepared.receiver.bundleId, path: prepared.receiver.app }),
      async quit() {
        await command('quit')
        await Promise.race([completion, new Promise((_resolve, reject) => { const t = setTimeout(() => reject(Error('External receiver did not quit normally')), 5000); t.unref() })])
        assert.deepEqual(exit, { code: 0, signal: null }, 'External receiver abnormal exit')
        await stop(250)
        assert.equal(hasOwnedChildRetired(child, { group: true }), true)
        return evidence()
      },
    }
  } catch (error) {
    error.receiverEvidence = evidence()
    try { await stop(250) } catch (cleanup) { throw new AggregateError([error, cleanup], 'External receiver startup and cleanup failed') }
    throw error
  }
}
