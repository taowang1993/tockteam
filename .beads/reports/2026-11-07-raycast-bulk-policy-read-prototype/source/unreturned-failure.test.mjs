import assert from 'node:assert/strict'
import fs, * as fsNamespace from 'node:fs'
import promises, * as promiseNamespace from 'node:fs/promises'
import { createHash, randomUUID } from 'node:crypto'
import { syncBuiltinESMExports } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { freemem, totalmem } from 'node:os'
import { test } from 'node:test'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const repo = '/Users/taowang/projects/tockteam'
const work = dirname(fileURLToPath(import.meta.url))
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0')
assert.equal(process.versions.modules, '137')
assert.equal(process.env.NODE_OPTIONS, undefined)
assert.equal(process.env.TOCKTEAM_BULK_WITNESS_TARGET, 'prototype')
const modulePath = join(work, 'saved-menu-fixture-mutation-witness-bulk-policy.mjs')
const syncNames = ['mkdirSync', 'chmodSync', 'openSync', 'fchmodSync', 'writeFileSync', 'fsyncSync', 'closeSync', 'renameSync', 'unlinkSync', 'rmdirSync', 'rmSync']
const promiseNames = ['mkdir', 'open', 'rename', 'chmod', 'rm']
const originals = Object.fromEntries(syncNames.map(name => [name, Object.getOwnPropertyDescriptor(fs, name)]))
const promiseOriginals = Object.fromEntries(promiseNames.map(name => [name, Object.getOwnPropertyDescriptor(promises, name)]))
const native = Object.freeze({
  mkdir: fs.mkdirSync, lstat: fs.lstatSync, realpath: fs.realpathSync, open: fs.openSync,
  fstat: fs.fstatSync, readFile: fs.readFileSync, statfs: fs.statfsSync,
})
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
function resource(phase) {
  const disk = native.statfs(work, { bigint: true })
  const value = { phase, total: totalmem(), free: freemem(), available: process.availableMemory(), constraint: process.constrainedMemory(), rss: process.memoryUsage.rss(), disk: Number(disk.bavail * disk.bsize) }
  value.pass = value.total >= 8 * 1024 ** 3 && value.free >= 512 * 1024 ** 2 && value.available >= 4 * 1024 ** 3 &&
    (value.constraint === 0 || value.constraint >= 4 * 1024 ** 3) && value.rss <= 2 * 1024 ** 3 && value.disk >= 12 * 1024 ** 3
  assert.ok(value.pass, 'Unchanged resource floor refused ' + phase)
  return value
}
function rootPin(root) {
  const stat = native.lstat(root)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(stat.uid, process.getuid()); assert.equal(stat.mode & 0o777, 0o700); assert.equal(native.realpath(root), root)
  return { path: root, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
}
function globalsRestored() {
  for (const [name, descriptor] of Object.entries(originals)) {
    assert.deepEqual(Object.getOwnPropertyDescriptor(fs, name), descriptor)
    assert.strictEqual(fsNamespace[name], descriptor.value)
  }
  for (const [name, descriptor] of Object.entries(promiseOriginals)) {
    assert.deepEqual(Object.getOwnPropertyDescriptor(promises, name), descriptor)
    assert.strictEqual(promiseNamespace[name], descriptor.value)
  }
}
const diagnostic = value => JSON.stringify(value, (_key, item) => typeof item === 'bigint' ? item.toString() : item)

test('Bulk Policy Failure Closes the Unreturned Descriptor', async t => {
  const samples = [resource('before-fixture')]
  const root = join(work, 'tockteam-user-raycast-roster-' + randomUUID() + '.noindex')
  const path = join(root, 'payload.bin')
  const payload = Buffer.alloc(1024 ** 2, 0x5a)
  const injectedError = new Error('injected synchronous bulk policy refusal')
  Object.defineProperty(injectedError, 'policyAttempted', { value: true, enumerable: true, writable: true, configurable: true })
  Object.defineProperty(injectedError, 'policyCallAccepted', { value: false, enumerable: true, writable: true, configurable: true })

  let created = false, owner, emptyRootReceipt, callbackReceipt, callbackReceiptSummary, callbackRecord
  let witness, writerError, writerReturned = false, writeReturn, postAttemptFstat, postAttemptSnapshot, postAttemptPolicySnapshot
  let mutationBeforeReceipt, mutationAfterReceipt, resourceStateBeforeRestore, cleanupSnapshot
  let drained = false, restored = false, removed = false, primary, callbackCount = 0
  const cleanupErrors = [], lifecycle = {
    writerAttempted: false, callbackEntered: false, callbackReceiptCaptured: false, callbackReceiptBoundToDescriptor: false,
    injectedErrorThrown: false, postAttemptDescriptorProbed: false,
    receiptPreserved: false, drained: false, hooksRestored: false, removed: false,
  }

  const applyBulkNoCache = (fd, dev, ino) => {
    callbackCount++
    lifecycle.callbackEntered = true
    let stat
    try { stat = native.fstat(fd, { bigint: true }) }
    catch (error) { callbackRecord = { fd, dev, ino, fstatError: { code: error.code, errno: error.errno } } }
    if (stat) callbackRecord = {
      fd, dev, ino, uid: stat.uid, mode: stat.mode, nlink: stat.nlink, size: stat.size,
      regular: stat.isFile(), sameDev: stat.dev === dev, sameIno: stat.ino === ino,
      actualUid: BigInt(process.getuid()), permissionBits: Number(stat.mode) & 0o7777,
    }
    mutationBeforeReceipt = witness.snapshot()
    assert.ok(stat && callbackRecord.regular && callbackRecord.sameDev && callbackRecord.sameIno, 'Require the retained creator descriptor before a failure receipt')
    assert.equal(stat.uid, BigInt(process.getuid())); assert.equal(Number(stat.mode) & 0o7777, 0o600); assert.equal(stat.nlink, 1n); assert.equal(stat.size, 0n)
    const candidate = captureRosterFixture(root), payloadEntry = candidate.entries.find(entry => entry.path === 'payload.bin')
    assert.ok(payloadEntry && payloadEntry.kind === 'file', 'Failure receipt must include the known writer file')
    for (const key of ['dev', 'ino', 'uid']) assert.equal(BigInt(String(payloadEntry[key])), stat[key], 'Refuse a failure receipt for a different creator file')
    const afterReceipt = native.fstat(fd, { bigint: true })
    for (const key of ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs']) assert.equal(afterReceipt[key], stat[key], 'Writer metadata changed while issuing its failure receipt')
    callbackRecord.postReceiptFdUnchanged = true
    callbackReceipt = candidate
    lifecycle.callbackReceiptBoundToDescriptor = true
    callbackReceiptSummary = {
      root: callbackReceipt.root, canonical: callbackReceipt.canonical,
      totals: callbackReceipt.totals, sha256: callbackReceipt.sha256,
      payload: callbackReceipt.entries.find(entry => entry.path === 'payload.bin') ?? null,
    }
    mutationAfterReceipt = witness.snapshot()
    lifecycle.callbackReceiptCaptured = true
    lifecycle.injectedErrorThrown = true
    throw injectedError
  }

  try {
    assert.throws(() => native.lstat(root), { code: 'ENOENT' })
    native.mkdir(root, { mode: 0o700 }); created = true; owner = rootPin(root)
    emptyRootReceipt = captureRosterFixture(root)
    assert.deepEqual(emptyRootReceipt.totals, { files: 0, directories: 1, bytes: 0, symlinks: 0 })

    const { installFixtureMutationWitness } = await import(pathToFileURL(modulePath).href)
    witness = installFixtureMutationWitness({ root, rootIdentity: owner, ensureCurrent: () => undefined, applyBulkNoCache })
    lifecycle.writerAttempted = true
    try {
      writeReturn = witness.fixtureIO.writeFileSync(path, payload, { flag: 'wx', mode: 0o600 })
      writerReturned = true
    } catch (error) { writerError = error }

    // Probe only the callback's retained descriptor before any await or other filesystem operation.
    if (callbackRecord && Number.isInteger(callbackRecord.fd)) {
      try {
        const stat = native.fstat(callbackRecord.fd, { bigint: true })
        postAttemptFstat = { open: true, dev: stat.dev, ino: stat.ino, size: stat.size, mode: stat.mode, nlink: stat.nlink }
      } catch (error) { postAttemptFstat = { open: false, code: error.code, errno: error.errno } }
    } else postAttemptFstat = { open: false, code: 'NO_CALLBACK_FD' }
    lifecycle.postAttemptDescriptorProbed = true
    postAttemptSnapshot = witness.snapshot()
    postAttemptPolicySnapshot = witness.policySnapshot()

    if (writerReturned && !postAttemptSnapshot.failed) {
      callbackReceipt = witness.fixtureIO.captureRosterFixture(root)
      callbackReceiptSummary = {
        root: callbackReceipt.root, canonical: callbackReceipt.canonical,
        totals: callbackReceipt.totals, sha256: callbackReceipt.sha256,
        payload: callbackReceipt.entries.find(entry => entry.path === 'payload.bin') ?? null,
      }
      lifecycle.callbackReceiptCaptured = true
    }
  } catch (error) { primary = error }
  finally {
    if (witness) {
      try { await witness.drain(); drained = true; lifecycle.drained = true }
      catch (error) { cleanupErrors.push(error) }
      try {
        const state = witness.snapshot()
        resourceStateBeforeRestore = {
          openDescriptors: state.openDescriptors, openFileHandles: state.openFileHandles, pendingOperations: state.pendingOperations,
          failed: state.failed, restored: state.restored,
        }
        if (!callbackReceipt && !state.failed) {
          callbackReceipt = witness.fixtureIO.captureRosterFixture(root)
          callbackReceiptSummary = {
            root: callbackReceipt.root, canonical: callbackReceipt.canonical,
            totals: callbackReceipt.totals, sha256: callbackReceipt.sha256,
            payload: callbackReceipt.entries.find(entry => entry.path === 'payload.bin') ?? null,
          }
          lifecycle.callbackReceiptCaptured = true
        }
        if (callbackReceipt) lifecycle.receiptPreserved = true
        if (state.openDescriptors === 0 && state.openFileHandles === 0 && state.pendingOperations === 0) {
          restored = witness.restore() === true
          if (restored) globalsRestored()
          lifecycle.hooksRestored = restored
          cleanupSnapshot = witness.snapshot()
        }
      } catch (error) { cleanupErrors.push(error) }
    } else {
      callbackReceipt = emptyRootReceipt
      lifecycle.receiptPreserved = !!callbackReceipt
    }

    if (created && owner && callbackReceipt && drained && restored && resourceStateBeforeRestore &&
        resourceStateBeforeRestore.openDescriptors === 0 && resourceStateBeforeRestore.openFileHandles === 0 && resourceStateBeforeRestore.pendingOperations === 0) {
      try {
        assert.deepEqual(rootPin(root), owner)
        const result = removeRosterFixture(root, callbackReceipt)
        assert.equal(result.removed, true)
        assert.throws(() => native.lstat(root), { code: 'ENOENT' })
        removed = true; lifecycle.removed = true
      } catch (error) { cleanupErrors.push(error) }
    }

    t.diagnostic(diagnostic({ event: 'bulk-policy-unreturned-failure-cleanup', root, removed, drained, restored, lifecycle,
      callbackCount, callbackRecord, callbackReceipt: callbackReceiptSummary,
      writerReturned, primaryError: primary ? String(primary.message).slice(0, 512) : null, writerError: writerError ? String(writerError.message).slice(0, 512) : null,
      writerErrorIsInjected: writerError === injectedError,
      injectedErrorDataFlags: { policyAttempted: injectedError.policyAttempted, policyCallAccepted: injectedError.policyCallAccepted },
      postAttemptFstat, postAttemptSnapshot, postAttemptPolicySnapshot,
      mutationSnapshots: [mutationBeforeReceipt, mutationAfterReceipt, postAttemptSnapshot, cleanupSnapshot].map(value => value && ({ mutationEvents: value.mutationEvents, eventSha256: value.eventSha256 })),
      resourceStateBeforeRestore, cleanupErrors: cleanupErrors.map(error => String(error.message).slice(0, 512)) }))
    if (removed) samples.push(resource('after-cleanup'))
    t.diagnostic(diagnostic({ event: 'bulk-policy-unreturned-failure-resources', samples }))
  }

  if (primary && cleanupErrors.length) throw new AggregateError([primary, ...cleanupErrors], 'Bulk policy failure and cleanup failed', { cause: primary })
  if (primary) throw primary
  if (cleanupErrors.length) throw new AggregateError(cleanupErrors, 'Bulk policy failure cleanup failed')

  assert.equal(removed, true)
  assert.equal(callbackCount, 1)
  assert.ok(callbackRecord && callbackRecord.size === 0n)
  assert.equal(callbackRecord.regular, true)
  assert.equal(callbackRecord.uid, BigInt(process.getuid()))
  assert.equal(callbackRecord.permissionBits, 0o600)
  assert.equal(callbackRecord.nlink, 1n)
  assert.equal(callbackRecord.sameDev, true); assert.equal(callbackRecord.sameIno, true)
  assert.equal(callbackRecord.postReceiptFdUnchanged, true); assert.equal(lifecycle.callbackReceiptBoundToDescriptor, true)
  for (const key of ['dev', 'ino', 'uid']) assert.equal(BigInt(String(callbackReceiptSummary.payload[key])), callbackRecord[key], 'Failure cleanup receipt remains bound to the same descriptor creator')
  assert.equal(writerReturned, false, 'A refused write must not return')
  assert.strictEqual(writerError, injectedError, 'The original policy Error must retain its identity')
  assert.equal(postAttemptFstat?.open, false); assert.equal(postAttemptFstat?.code, 'EBADF')
  assert.equal(postAttemptSnapshot?.failed, true)
  assert.equal(postAttemptSnapshot?.openDescriptors, 0); assert.equal(postAttemptSnapshot?.openFileHandles, 0); assert.equal(postAttemptSnapshot?.pendingOperations, 0)
  assert.deepEqual(Object.keys(postAttemptSnapshot).sort(), [
    'createdDirectories', 'createdFiles', 'eventSha256', 'failed', 'installed', 'liveBytes', 'liveDirectories', 'liveFiles',
    'mutationEvents', 'openDescriptors', 'openFileHandles', 'pendingOperations', 'removedDirectories', 'removedFiles', 'restored', 'trackedEntries',
  ].sort(), 'Mutation snapshot keeps its original schema')
  assert.deepEqual(postAttemptPolicySnapshot, {
    enabled: true, thresholdBytes: 1024 ** 2, attempts: 1, returnedUndefined: 0, errors: 1,
    unknownOutcomes: 0, eventSha256: postAttemptPolicySnapshot.eventSha256,
  })
  assert.notEqual(postAttemptPolicySnapshot.eventSha256, hash('fixture-bulk-policy-observations-v1'))
  assert.deepEqual(callbackReceiptSummary?.totals, { files: 1, directories: 1, bytes: 0, symlinks: 0 })
  assert.deepEqual(callbackReceiptSummary?.payload && { bytes: callbackReceiptSummary.payload.bytes, mode: callbackReceiptSummary.payload.mode & 0o777 }, { bytes: 0, mode: 0o600 })
  assert.equal(resourceStateBeforeRestore?.openDescriptors, 0)
  assert.equal(resourceStateBeforeRestore?.openFileHandles, 0)
  assert.equal(resourceStateBeforeRestore?.pendingOperations, 0)
  assert.equal(drained, true); assert.equal(restored, true); assert.equal(lifecycle.hooksRestored, true)
  assert.deepEqual(mutationBeforeReceipt && { mutationEvents: mutationBeforeReceipt.mutationEvents, eventSha256: mutationBeforeReceipt.eventSha256 },
    mutationAfterReceipt && { mutationEvents: mutationAfterReceipt.mutationEvents, eventSha256: mutationAfterReceipt.eventSha256 },
    'Receipt capture inside the setter must not add mutation authority')
  assert.equal(postAttemptSnapshot.mutationEvents, mutationAfterReceipt.mutationEvents)
  assert.equal(postAttemptSnapshot.eventSha256, mutationAfterReceipt.eventSha256)
  assert.deepEqual(injectedErrorDataFlags(injectedError), { policyAttempted: true, policyCallAccepted: false })
})

function injectedErrorDataFlags(error) {
  const attempted = Object.getOwnPropertyDescriptor(error, 'policyAttempted')
  const accepted = Object.getOwnPropertyDescriptor(error, 'policyCallAccepted')
  return { policyAttempted: attempted?.value, policyCallAccepted: accepted?.value }
}
