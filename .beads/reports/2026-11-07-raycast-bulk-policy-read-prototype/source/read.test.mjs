import assert from 'node:assert/strict'
import fs, * as fsNamespace from 'node:fs'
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
const mode = process.env.TOCKTEAM_BULK_WITNESS_TARGET
assert.ok(mode === 'original' || mode === 'prototype', 'Use an explicitly admitted witness target')
const modulePath = join(work, mode === 'original' ? 'saved-menu-fixture-mutation-witness.mjs' : 'saved-menu-fixture-mutation-witness-bulk-policy.mjs')
const names = ['openSync', 'readSync', 'closeSync']
const originals = Object.fromEntries(names.map(name => [name, Object.getOwnPropertyDescriptor(fs, name)]))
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
}

const sameDescriptor = (actual, expected) => !!actual && !!expected && actual.value === expected.value &&
  actual.writable === expected.writable && actual.enumerable === expected.enumerable && actual.configurable === expected.configurable

test('Bulk Read Lifetimes Receive Policy Before First Read', async t => {
  const samples = [resource('before-fixture')]
  const root = join(work, 'tockteam-user-raycast-roster-' + randomUUID() + '.noindex')
  const path = join(root, 'payload.bin')
  const payload = Buffer.alloc(1024 ** 2, 0x5a)
  const active = new Map(), closed = [], policyCalls = [], untrackedReads = [], cleanupErrors = []
  let phase = 'setup', sequence = 0, generation = 0, historyOverflow = false, created = false, owner
  let receipt, witness, sealed, primary, removed = false, spyInstallStarted = false, writerSnapshot, captureSnapshot, cleanupSnapshot
  const installedNames = []
  let writeReturn
  const lifecycle = { writeReturned: false, receiptVerified: false, sealVerified: false, ordinaryReadVerified: false, hooksRestored: false }
  const retain = (array, item) => { if (array.length < 128) array.push(item); else historyOverflow = true }
  const diagnostic = value => JSON.stringify(value, (_key, item) => typeof item === 'bigint' ? item.toString() : item)
  const withinRoot = value => typeof value === 'string' && (value === root || value.startsWith(root + '/'))
  const descriptorInfo = fd => {
    try {
      const stat = native.fstat(fd, { bigint: true })
      return { dev: stat.dev, ino: stat.ino, uid: stat.uid, size: stat.size, mode: stat.mode, nlink: stat.nlink, regular: stat.isFile() }
    } catch { return undefined }
  }
  const openSpy = function (...args) {
    const fd = Reflect.apply(originals.openSync.value, this, args)
    if (withinRoot(args[0])) {
      const info = descriptorInfo(fd)
      if (active.has(fd) || !info || active.size >= 128) historyOverflow = true
      else {
        active.set(fd, {
          fd, generation: ++generation, path: args[0], flags: args[1], phaseAtOpen: phase,
          openSequence: ++sequence, dev: info.dev, ino: info.ino, uidAtOpen: info.uid, sizeAtOpen: info.size,
          modeAtOpen: info.mode, nlinkAtOpen: info.nlink, regularAtOpen: info.regular,
          firstPolicySequence: null, firstReadSequence: null, firstReadPhase: null,
          readCalls: 0, bytesRead: 0, firstReadSize: null, firstReadMode: null,
          firstReadNlink: null, firstReadRegular: null,
        })
      }
    }
    return fd
  }
  const readSpy = function (...args) {
    const fd = args[0], row = active.get(fd)
    let readSequence
    if (row && args[3] > 0) {
      readSequence = ++sequence
      row.readCalls++
      const info = descriptorInfo(fd)
      if (info && info.regular && info.size >= 1024n ** 2n && row.firstReadSequence === null) {
        row.firstReadSequence = readSequence; row.firstReadPhase = phase
        row.firstReadSize = info.size; row.firstReadMode = info.mode; row.firstReadNlink = info.nlink; row.firstReadRegular = info.regular
      }
    } else if (!row && args[3] > 0 && (phase === 'write' || phase === 'capture')) {
      retain(untrackedReads, { fd, phase, sequence: ++sequence })
    }
    const count = Reflect.apply(originals.readSync.value, this, args)
    if (row && count > 0) row.bytesRead += count
    return count
  }
  const closeSpy = function (...args) {
    const fd = args[0], row = active.get(fd)
    const result = Reflect.apply(originals.closeSync.value, this, args)
    if (row) {
      row.closeSequence = ++sequence
      active.delete(fd)
      retain(closed, { ...row, closed: true })
    }
    return result
  }
  const spies = { openSync: openSpy, readSync: readSpy, closeSync: closeSpy }
  const setSpies = () => {
    for (const name of names) {
      assert.ok(originals[name]?.writable && originals[name]?.configurable, 'Filesystem binding cannot be safely observed: ' + name)
      assert.ok(sameDescriptor(Object.getOwnPropertyDescriptor(fs, name), originals[name]), 'Filesystem binding changed before spy install: ' + name)
      assert.strictEqual(fsNamespace[name], originals[name].value, 'Filesystem ESM binding changed before spy install: ' + name)
    }
    spyInstallStarted = true
    for (const name of names) {
      const current = Object.getOwnPropertyDescriptor(fs, name)
      if (!sameDescriptor(current, originals[name])) throw new Error('Filesystem binding changed during spy install: ' + name)
      const installed = { ...originals[name], value: spies[name] }
      try { Object.defineProperty(fs, name, installed) }
      catch (error) {
        if (sameDescriptor(Object.getOwnPropertyDescriptor(fs, name), installed) && !installedNames.includes(name)) installedNames.push(name)
        throw error
      }
      if (sameDescriptor(Object.getOwnPropertyDescriptor(fs, name), installed) && !installedNames.includes(name)) installedNames.push(name)
      if (!sameDescriptor(Object.getOwnPropertyDescriptor(fs, name), installed)) throw new Error('Filesystem spy install did not retain its descriptor: ' + name)
    }
    syncBuiltinESMExports()
    for (const name of names) {
      assert.ok(sameDescriptor(Object.getOwnPropertyDescriptor(fs, name), { ...originals[name], value: spies[name] }))
      assert.strictEqual(fsNamespace[name], spies[name])
    }
  }
  const restoreSpies = () => {
    for (const name of names) {
      const installed = installedNames.includes(name)
      const expected = installed ? { ...originals[name], value: spies[name] } : originals[name]
      assert.ok(sameDescriptor(Object.getOwnPropertyDescriptor(fs, name), expected), 'Test spy descriptor changed: ' + name)
    }
    syncBuiltinESMExports()
    for (const name of names) {
      const installed = installedNames.includes(name)
      assert.strictEqual(fsNamespace[name], installed ? spies[name] : originals[name].value, 'Test spy ESM binding changed: ' + name)
    }
    for (const name of installedNames) Object.defineProperty(fs, name, originals[name])
    syncBuiltinESMExports(); globalsRestored()
    spyInstallStarted = false; installedNames.length = 0
  }
  const applyBulkNoCache = (fd, dev, ino) => {
    const row = active.get(fd), info = descriptorInfo(fd)
    const selected = {
      sequence: ++sequence, fd, generation: row?.generation ?? null, path: row?.path ?? null,
      phase, dev: typeof dev === 'bigint' ? dev.toString() : typeof dev,
      ino: typeof ino === 'bigint' ? ino.toString() : typeof ino,
      matchesCurrent: !!row && !!info && info.dev === dev && info.ino === ino,
      flags: row?.flags ?? null, size: info?.size?.toString() ?? null,
      uid: info?.uid?.toString() ?? null, mode: info?.mode?.toString() ?? null,
      nlink: info?.nlink?.toString() ?? null, regular: info?.regular ?? false,
    }
    if (row && row.firstPolicySequence === null) row.firstPolicySequence = selected.sequence
    retain(policyCalls, selected)
    return undefined
  }
  try {
    assert.throws(() => native.lstat(root), { code: 'ENOENT' })
    native.mkdir(root, { mode: 0o700 }); created = true; owner = rootPin(root)
    receipt = captureRosterFixture(root)
    assert.deepEqual(receipt.totals, { files: 0, directories: 1, bytes: 0, symlinks: 0 })
    setSpies()
    const { installFixtureMutationWitness } = await import(pathToFileURL(modulePath).href)
    witness = installFixtureMutationWitness({ root, rootIdentity: owner, ensureCurrent: () => undefined, applyBulkNoCache })

    phase = 'write'
    writeReturn = witness.fixtureIO.writeFileSync(path, payload, { flag: 'wx', mode: 0o600 })
    lifecycle.writeReturned = true
    writerSnapshot = witness.snapshot()

    phase = 'capture'
    receipt = witness.fixtureIO.captureRosterFixture(root)
    const entry = receipt.entries.find(row => row.path === 'payload.bin')
    assert.deepEqual(receipt.totals, { files: 1, directories: 1, bytes: payload.length, symlinks: 0 })
    assert.equal(entry.sha256, hash(payload)); assert.equal(entry.mode & 0o777, 0o600)
    lifecycle.receiptVerified = true
    captureSnapshot = witness.snapshot()

    sealed = witness.sealAndRestore(receipt)
    assert.strictEqual(sealed.fixtureSnapshot, receipt); assert.equal(sealed.witness.failed, false)
    lifecycle.sealVerified = true

    phase = 'restored'
    const callbackCount = policyCalls.length
    assert.ok(native.readFile(path).equals(payload))
    assert.equal(policyCalls.length, callbackCount, 'Restored reads do not apply setup policy')
    lifecycle.ordinaryReadVerified = true
  } catch (error) { primary = error }
  finally {
    let drained = !witness, restored = !witness
    if (witness) {
      try { await witness.drain(); drained = true } catch (error) { cleanupErrors.push(error) }
      try {
        const state = witness.snapshot()
        assert.equal(state.openDescriptors, 0); assert.equal(state.openFileHandles, 0); assert.equal(state.pendingOperations, 0)
        if (!receipt || (!sealed && !state.failed)) { phase = 'capture'; receipt = witness.fixtureIO.captureRosterFixture(root) }
        assert.equal(witness.restore(), true); restored = true
        cleanupSnapshot = witness.snapshot()
      } catch (error) { cleanupErrors.push(error) }
    }
    if (spyInstallStarted) {
      try { restoreSpies(); lifecycle.hooksRestored = true }
      catch (error) { cleanupErrors.push(error); restored = false }
    }
    if (created && owner && receipt && drained && restored) {
      try {
        assert.deepEqual(rootPin(root), owner)
        const result = removeRosterFixture(root, receipt)
        assert.equal(result.removed, true); assert.throws(() => native.lstat(root), { code: 'ENOENT' }); removed = true
      } catch (error) { cleanupErrors.push(error) }
    }
    t.diagnostic(diagnostic({ event: 'bulk-policy-test-cleanup', mode, root, removed, drained, restored, lifecycle,
      writeReturnWasUndefined: writeReturn === undefined, primaryError: primary ? String(primary.message).slice(0, 512) : null,
      policyCalls, readLifetimes: closed, untrackedReads, activeDescriptorCount: active.size, historyOverflow,
      mutationSnapshots: [writerSnapshot, captureSnapshot, cleanupSnapshot].map(value => value && ({ mutationEvents: value.mutationEvents, eventSha256: value.eventSha256 })),
      cleanupErrors: cleanupErrors.map(error => String(error.message).slice(0, 512)) }))
    if (removed) samples.push(resource('after-cleanup'))
    t.diagnostic(diagnostic({ event: 'bulk-policy-test-resources', samples }))
  }
  if (primary && cleanupErrors.length) throw new AggregateError([primary, ...cleanupErrors], 'Bulk read policy check and cleanup failed', { cause: primary })
  if (primary) throw primary
  if (cleanupErrors.length) throw new AggregateError(cleanupErrors, 'Bulk read policy cleanup failed')

  assert.equal(removed, true)
  assert.equal(writeReturn, undefined, 'The public write result is unchanged')
  assert.equal(historyOverflow, false, 'Read-order recorder exceeded its fixed bound')
  assert.equal(active.size, 0, 'Every observed descriptor generation must retire')
  assert.deepEqual(untrackedReads, [], 'Every fixture read must have an observed current FD lifetime')
  const bulkReads = closed.filter(row => row.firstReadSequence !== null && row.firstReadSize >= 1024n ** 2n &&
    (row.firstReadPhase === 'write' || row.firstReadPhase === 'capture'))
  assert.ok(bulkReads.some(row => row.firstReadPhase === 'write'), 'Write verification must perform an observed bulk read')
  assert.ok(bulkReads.some(row => row.firstReadPhase === 'capture'), 'Receipt capture must perform an observed bulk read')
  for (const row of bulkReads) {
    assert.ok(row.regularAtOpen && row.firstReadRegular, 'Bulk read descriptor must refer to a regular file')
    assert.equal(Number(row.firstReadMode) & 0o777, 0o600)
    assert.equal(row.firstReadNlink, 1n)
    assert.ok(row.firstPolicySequence !== null && row.firstPolicySequence < row.firstReadSequence,
      'Policy callback must precede the first bulk read on each descriptor lifetime')
  }
  for (const call of policyCalls) {
    assert.equal(call.matchesCurrent, true, 'Policy callback must match the current FD identity')
    assert.equal(call.regular, true, 'Policy callback requires a regular file')
    assert.equal(Number(call.mode) & 0o7777, 0o600, 'Policy callback requires exact private file mode')
    assert.equal(call.nlink, '1', 'Policy callback requires a single-link file')
    assert.equal(call.uid, String(process.getuid()), 'Policy callback requires the current UID')
    const generationRow = closed.find(row => row.fd === call.fd && row.generation === call.generation)
    assert.ok(generationRow, 'Policy callback must map to a retained, closed FD generation')
    assert.equal(generationRow.path, call.path)
    assert.equal(generationRow.flags, call.flags)
    assert.equal(generationRow.dev.toString(), call.dev)
    assert.equal(generationRow.ino.toString(), call.ino)
    assert.equal(generationRow.uidAtOpen.toString(), call.uid)
  }
  assert.ok(policyCalls.some(call => call.path === path && call.phase === 'write' && call.size === '0' &&
    closed.some(row => row.fd === call.fd && row.generation === call.generation && row.flags === 'wx')),
    'The bulk writer must receive policy while its own payload is still empty')
  assert.ok(writerSnapshot && captureSnapshot && cleanupSnapshot)
  assert.equal(writerSnapshot.mutationEvents, captureSnapshot.mutationEvents, 'Receipt capture must not advance the mutation epoch')
  assert.equal(writerSnapshot.eventSha256, captureSnapshot.eventSha256, 'Receipt capture must not alter the mutation digest')
  assert.equal(writerSnapshot.mutationEvents, cleanupSnapshot.mutationEvents, 'Read-only verification must not advance the mutation epoch')
  assert.equal(writerSnapshot.eventSha256, cleanupSnapshot.eventSha256, 'Read-only verification must not alter the mutation digest')
})
