import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import fs, * as fsNamespace from 'node:fs'
import fsPromises from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { installFixtureFileHandleHooks } from './saved-menu-fixture-file-handle-hooks.mjs'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const workBase = fileURLToPath(new URL('.', import.meta.url))
const rootMode = 0o700
const fileMode = 0o600
const payload = Buffer.from('small fixture FileHandle hook payload\n')

test('fixture FileHandle hooks shadow, forward, and restore one actual handle', async t => {
  const root = join(workBase, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  const filePath = join(root, 'handle-data.bin')
  let rootAttempted = false
  let rootAcknowledged = false
  let rootIdentity
  let fileIdentity
  let handle
  let originalMethods
  let originalDescriptors
  let originalPrototype
  let receipt
  let hooks
  let closeConfirmed = false
  let primary
  let failed = false
  const cleanupErrors = []
  const calls = []
  const settlements = []
  let observedWriteFailure
  const globalBindings = {
    fsOpenSync: fs.openSync,
    fsNamespaceOpen: fsNamespace.open,
    promisesOpen: fsPromises.open,
  }

  t.diagnostic(JSON.stringify({ event: 'file-handle-hooks-fixture-planned', root }))
  try {
    rootAttempted = true
    fs.mkdirSync(root, { mode: rootMode })
    rootAcknowledged = true
    const rootStat = fs.lstatSync(root)
    assert.ok(rootStat.isDirectory() && !rootStat.isSymbolicLink())
    assert.equal(rootStat.uid, process.getuid())
    assert.equal(rootStat.mode & 0o777, rootMode)
    assert.equal(fs.realpathSync(root), root)
    rootIdentity = { path: root, dev: rootStat.dev, ino: rootStat.ino, uid: rootStat.uid, mode: rootStat.mode }
    t.diagnostic(JSON.stringify({ event: 'file-handle-hooks-fixture-created', identity: rootIdentity }))

    handle = await fsPromises.open(filePath, 'wx', fileMode)
    originalMethods = {
      writeFile: handle.writeFile,
      sync: handle.sync,
      close: handle.close,
    }
    originalDescriptors = {
      ownWriteFile: Object.getOwnPropertyDescriptor(handle, 'writeFile'),
      ownSync: Object.getOwnPropertyDescriptor(handle, 'sync'),
      ownClose: Object.getOwnPropertyDescriptor(handle, 'close'),
    }
    originalPrototype = Object.getPrototypeOf(handle)
    const prototypeDescriptors = {
      writeFile: Object.getOwnPropertyDescriptor(originalPrototype, 'writeFile'),
      sync: Object.getOwnPropertyDescriptor(originalPrototype, 'sync'),
      close: Object.getOwnPropertyDescriptor(originalPrototype, 'close'),
    }
    const createdFileStat = fs.lstatSync(filePath)
    assert.ok(createdFileStat.isFile() && !createdFileStat.isSymbolicLink())
    assert.equal(createdFileStat.uid, rootIdentity.uid)
    assert.equal(createdFileStat.mode & 0o777, fileMode)
    assert.equal(fs.realpathSync(filePath), filePath)
    fileIdentity = { path: filePath, dev: createdFileStat.dev, ino: createdFileStat.ino, uid: createdFileStat.uid, mode: createdFileStat.mode }

    const wrap = name => function (...args) {
      const promise = Reflect.apply(originalMethods[name], this, args)
      const row = { name, receiver: this, promise }
      calls.push(row)
      promise.then(
        value => { settlements.push({ name, value }) },
        error => { settlements.push({ name, error }) },
      )
      return promise
    }
    const replacements = {
      writeFile: wrap('writeFile'),
      sync: wrap('sync'),
      close: wrap('close'),
    }
    hooks = installFixtureFileHandleHooks({ handle, overrides: replacements })
    const callsBeforeUse = calls.length

    const writePromise = handle.writeFile(payload)
    const writeValue = await writePromise
    const syncPromise = handle.sync()
    const syncValue = await syncPromise
    const closePromise = handle.close()
    const closeValue = await closePromise
    closeConfirmed = handle.fd === -1

    const failedWritePromise = handle.writeFile(payload)
    try { await failedWritePromise } catch (error) { observedWriteFailure = error }

    const rootAfter = fs.lstatSync(root)
    assert.deepEqual({ path: root, dev: rootAfter.dev, ino: rootAfter.ino, uid: rootAfter.uid, mode: rootAfter.mode }, rootIdentity)
    assert.equal(fs.realpathSync(root), root)
    assert.deepEqual(fs.readdirSync(root), ['handle-data.bin'])
    assert.equal(handle.fd, -1)
    const fileStat = fs.lstatSync(filePath)
    assert.ok(fileStat.isFile() && !fileStat.isSymbolicLink())
    assert.deepEqual({ path: filePath, dev: fileStat.dev, ino: fileStat.ino, uid: fileStat.uid, mode: fileStat.mode }, fileIdentity)
    assert.equal(fileStat.mode & 0o777, fileMode)
    assert.equal(fs.realpathSync(filePath), filePath)
    assert.deepEqual(fs.readFileSync(filePath), payload)
    const completeReceipt = captureRosterFixture(root)
    assert.ok(completeReceipt.totals.bytes < 1024 * 1024)
    receipt = completeReceipt

    // Seal the known tree and closed handle before the first manager-binding assertion.
    assert.strictEqual(handle.writeFile, replacements.writeFile)
    assert.strictEqual(handle.sync, replacements.sync)
    assert.strictEqual(handle.close, replacements.close)
    assert.equal(callsBeforeUse, 0, 'The manager does not invoke replacement methods')
    assert.strictEqual(fs.openSync, globalBindings.fsOpenSync)
    assert.strictEqual(fsNamespace.open, globalBindings.fsNamespaceOpen)
    assert.strictEqual(fsPromises.open, globalBindings.promisesOpen)
    assert.strictEqual(Object.getPrototypeOf(handle), originalPrototype)
    assert.equal(hooks.verify(), true)
    assert.ok(Object.isFrozen(hooks))
    const installedSnapshot = hooks.snapshot()
    assert.deepEqual(installedSnapshot, { installed: true, restored: false, methodNames: ['writeFile', 'sync', 'close'] })
    assert.ok(Object.isFrozen(installedSnapshot) && Object.isFrozen(installedSnapshot.methodNames))

    assert.equal(originalDescriptors.ownWriteFile, undefined)
    assert.equal(originalDescriptors.ownSync, undefined)
    const installedWrite = Object.getOwnPropertyDescriptor(handle, 'writeFile')
    const installedSync = Object.getOwnPropertyDescriptor(handle, 'sync')
    const installedClose = Object.getOwnPropertyDescriptor(handle, 'close')
    for (const [descriptor, replacement, name] of [
      [installedWrite, replacements.writeFile, 'writeFile'],
      [installedSync, replacements.sync, 'sync'],
    ]) {
      assert.ok(descriptor && Object.hasOwn(descriptor, 'value'))
      assert.strictEqual(descriptor.value, replacement)
      assert.equal(descriptor.writable, true)
      assert.equal(descriptor.enumerable, false)
      assert.equal(descriptor.configurable, true)
      assert.equal(name in handle, true)
    }
    assert.deepEqual(installedClose, { ...originalDescriptors.ownClose, value: replacements.close })
    assert.deepEqual({
      writeFile: Object.getOwnPropertyDescriptor(originalPrototype, 'writeFile'),
      sync: Object.getOwnPropertyDescriptor(originalPrototype, 'sync'),
      close: Object.getOwnPropertyDescriptor(originalPrototype, 'close'),
    }, prototypeDescriptors)
    assert.deepEqual(calls.map(row => row.name), ['writeFile', 'sync', 'close', 'writeFile'])
    assert.ok(calls.every(row => row.receiver === handle))
    assert.strictEqual(calls[0].promise, writePromise)
    assert.strictEqual(calls[1].promise, syncPromise)
    assert.strictEqual(calls[2].promise, closePromise)
    assert.strictEqual(calls[3].promise, failedWritePromise)
    assert.equal(writeValue, undefined)
    assert.equal(syncValue, undefined)
    assert.equal(closeValue, undefined)
    assert.equal(observedWriteFailure?.code, 'EBADF')
    const failedSettlement = settlements.find(row => row.name === 'writeFile' && Object.hasOwn(row, 'error'))
    assert.ok(failedSettlement)
    assert.strictEqual(failedSettlement.error, observedWriteFailure)
    assert.equal(settlements.filter(row => Object.hasOwn(row, 'value')).length, 3)

    assert.equal(hooks.restore(), true)
    assert.equal(hooks.restore(), true)
    const restoredSnapshot = hooks.snapshot()
    assert.deepEqual(restoredSnapshot, { installed: false, restored: true, methodNames: ['writeFile', 'sync', 'close'] })
    assert.ok(Object.isFrozen(restoredSnapshot) && Object.isFrozen(restoredSnapshot.methodNames))
    assert.equal(Object.getOwnPropertyDescriptor(handle, 'writeFile'), originalDescriptors.ownWriteFile)
    assert.equal(Object.getOwnPropertyDescriptor(handle, 'sync'), originalDescriptors.ownSync)
    assert.deepEqual(Object.getOwnPropertyDescriptor(handle, 'close'), originalDescriptors.ownClose)
    assert.strictEqual(handle.writeFile, originalMethods.writeFile)
    assert.strictEqual(handle.sync, originalMethods.sync)
    assert.strictEqual(handle.close, originalMethods.close)
    assert.deepEqual({
      writeFile: Object.getOwnPropertyDescriptor(originalPrototype, 'writeFile'),
      sync: Object.getOwnPropertyDescriptor(originalPrototype, 'sync'),
      close: Object.getOwnPropertyDescriptor(originalPrototype, 'close'),
    }, prototypeDescriptors)
    assert.strictEqual(fs.openSync, globalBindings.fsOpenSync)
    assert.strictEqual(fsNamespace.open, globalBindings.fsNamespaceOpen)
    assert.strictEqual(fsPromises.open, globalBindings.promisesOpen)
    t.diagnostic(JSON.stringify({ event: 'file-handle-hooks-contract', calls: calls.length, closed: closeConfirmed, fixtureBytes: receipt.totals.bytes }))
  } catch (error) {
    failed = true
    primary = error
  } finally {
    if (hooks) {
      try {
        if (hooks.restore() !== true) cleanupErrors.push(new Error('FileHandle hooks did not confirm restoration'))
      } catch (error) { cleanupErrors.push(error) }
    }
    if (handle && originalMethods?.close) {
      try {
        const closePromise = Reflect.apply(originalMethods.close, handle, [])
        await closePromise
        closeConfirmed = handle.fd === -1
      } catch (error) { cleanupErrors.push(error) }
    }
    if (receipt && closeConfirmed) {
      try {
        assert.deepEqual(captureRosterFixture(root), receipt, 'The sealed fixture remains exact before cleanup')
        const cleanup = removeRosterFixture(root, receipt)
        assert.equal(cleanup.removed, true)
        t.diagnostic(JSON.stringify({ event: 'file-handle-hooks-fixture-cleanup', removed: true, bytes: receipt.totals.bytes }))
      } catch (error) { cleanupErrors.push(error) }
    } else if (rootAttempted) {
      t.diagnostic(JSON.stringify({ event: 'file-handle-hooks-fixture-preserved', root, rootAcknowledged,
        rootIdentity: rootIdentity ?? null, completeReceipt: Boolean(receipt), closeConfirmed }))
    }
  }
  if (failed && cleanupErrors.length) throw new AggregateError([primary, ...cleanupErrors], 'FileHandle hooks and fixture cleanup failed', { cause: primary })
  if (failed) throw primary
  if (cleanupErrors.length === 1) throw cleanupErrors[0]
  if (cleanupErrors.length > 1) throw new AggregateError(cleanupErrors, 'FileHandle hooks fixture cleanup failed', { cause: cleanupErrors[0] })
})
