import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import fsDefault, * as fsNamespace from 'node:fs'
import { mkdirSync as namedMkdirSync } from 'node:fs'
import promisesDefault, * as promisesNamespace from 'node:fs/promises'
import { mkdir as namedMkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { installFixtureFsHooks } from './saved-menu-fixture-fs-hooks.mjs'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const workBase = fileURLToPath(new URL('.', import.meta.url))
const modes = { root: 0o700, child: 0o700 }
const sameBindings = expected => {
  const dynamicFsPromise = import('node:fs')
  const dynamicPromisesPromise = import('node:fs/promises')
  return Promise.all([dynamicFsPromise, dynamicPromisesPromise]).then(([dynamicFs, dynamicPromises]) => {
    assert.strictEqual(fsDefault.mkdirSync, expected.sync)
    assert.strictEqual(fsNamespace.mkdirSync, expected.sync)
    assert.strictEqual(namedMkdirSync, expected.sync)
    assert.strictEqual(dynamicFs.mkdirSync, expected.sync)
    assert.strictEqual(promisesDefault.mkdir, expected.promise)
    assert.strictEqual(promisesNamespace.mkdir, expected.promise)
    assert.strictEqual(namedMkdir, expected.promise)
    assert.strictEqual(dynamicPromises.mkdir, expected.promise)
  })
}

test('fixture filesystem hooks update and restore sync, promise, namespace, default and named exports', async t => {
  const root = join(workBase, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  const syncDir = join(root, 'sync-created')
  const promiseDir = join(root, 'promise-created')
  const originalSync = fsDefault.mkdirSync
  const originalPromise = promisesDefault.mkdir
  const originalDescriptors = {
    fsDefault: Object.getOwnPropertyDescriptor(fsDefault, 'mkdirSync'),
    fsNamespace: Object.getOwnPropertyDescriptor(fsNamespace, 'mkdirSync'),
    promisesDefault: Object.getOwnPropertyDescriptor(promisesDefault, 'mkdir'),
    promisesNamespace: Object.getOwnPropertyDescriptor(promisesNamespace, 'mkdir'),
  }
  let rootAttempted = false
  let rootAcknowledged = false
  let rootIdentity
  let receipt
  let hooks
  let restoreConfirmed = false
  let primaryFailure
  const cleanupErrors = []
  let primaryFailed = false

  t.diagnostic(JSON.stringify({ event: 'filesystem-hooks-fixture-planned', root }))
  try {
    rootAttempted = true
    Reflect.apply(originalSync, fsDefault, [root, { mode: modes.root }])
    rootAcknowledged = true
    const stat = fsDefault.lstatSync(root)
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid() && (stat.mode & 0o777) === modes.root)
    assert.equal(fsDefault.realpathSync(root), root)
    rootIdentity = { path: root, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
    t.diagnostic(JSON.stringify({ event: 'filesystem-hooks-fixture-created', identity: rootIdentity }))

    const syncReceiverCalls = []
    const syncResults = []
    const syncNativeReceivers = []
    const promiseReceiverCalls = []
    const promiseResults = []
    const promiseNativeReceivers = []
    const promiseSettlements = []
    const capturedNativeSync = function (...args) {
      syncNativeReceivers.push(this)
      return Reflect.apply(originalSync, this, args)
    }
    const capturedNativePromise = function (...args) {
      promiseNativeReceivers.push(this)
      return Reflect.apply(originalPromise, this, args)
    }
    const syncOverride = function (...args) {
      syncReceiverCalls.push(this)
      const result = Reflect.apply(capturedNativeSync, fsDefault, args)
      syncResults.push(result)
      return result
    }
    const promiseOverride = function (...args) {
      promiseReceiverCalls.push(this)
      const result = Reflect.apply(capturedNativePromise, promisesDefault, args)
      promiseResults.push(result)
      result.then(value => promiseSettlements.push({ value }), error => promiseSettlements.push({ error }))
      return result
    }

    hooks = installFixtureFsHooks({ syncOverrides: { mkdirSync: syncOverride }, promiseOverrides: { mkdir: promiseOverride } })
    const dynamicFs = await import('node:fs')
    const dynamicPromises = await import('node:fs/promises')
    const preflightCalls = syncReceiverCalls.length + promiseReceiverCalls.length
    const verified = hooks.verify()
    const initialSnapshot = hooks.snapshot()
    const afterVerifyCalls = syncReceiverCalls.length + promiseReceiverCalls.length

    const syncDefaultResult = fsDefault.mkdirSync(syncDir, { mode: modes.child })
    const syncNamespaceResult = fsNamespace.mkdirSync(syncDir, { recursive: true })
    const syncNamedResult = namedMkdirSync(syncDir, { recursive: true })
    const promiseDefault = promisesDefault.mkdir(promiseDir, { mode: modes.child })
    const promiseDefaultValue = await promiseDefault
    const promiseNamespace = promisesNamespace.mkdir(promiseDir, { recursive: true })
    const promiseNamespaceValue = await promiseNamespace
    const promiseNamed = namedMkdir(promiseDir, { recursive: true })
    const promiseNamedValue = await promiseNamed
    const promiseFailure = namedMkdir(promiseDir)
    let observedPromiseError
    try { await promiseFailure } catch (error) { observedPromiseError = error }

    // Seal the exact expected small tree before checking any hook binding assertions.
    const expectedNames = ['promise-created', 'sync-created']
    assert.deepEqual(fsDefault.readdirSync(root).sort(), expectedNames)
    const beforeSeal = fsDefault.lstatSync(root)
    assert.deepEqual({ path: root, dev: beforeSeal.dev, ino: beforeSeal.ino, uid: beforeSeal.uid, mode: beforeSeal.mode }, rootIdentity)
    assert.equal(fsDefault.realpathSync(root), root)
    for (const path of [syncDir, promiseDir]) {
      const child = fsDefault.lstatSync(path)
      assert.ok(child.isDirectory() && !child.isSymbolicLink() && child.uid === rootIdentity.uid && (child.mode & 0o777) === modes.child)
      assert.equal(fsDefault.realpathSync(path), path)
      assert.deepEqual(fsDefault.readdirSync(path), [], 'Only the known empty directories enter the receipt')
    }
    const completeReceipt = captureRosterFixture(root)
    assert.ok(completeReceipt.totals.bytes < 1024 * 1024)
    receipt = completeReceipt

    // The first behavioral assertion is the intended stub RED, after custody is sealed.
    assert.strictEqual(fsDefault.mkdirSync, syncOverride)
    assert.strictEqual(fsNamespace.mkdirSync, syncOverride)
    assert.strictEqual(namedMkdirSync, syncOverride)
    assert.strictEqual(dynamicFs.mkdirSync, syncOverride)
    assert.strictEqual(promisesDefault.mkdir, promiseOverride)
    assert.strictEqual(promisesNamespace.mkdir, promiseOverride)
    assert.strictEqual(namedMkdir, promiseOverride)
    assert.strictEqual(dynamicPromises.mkdir, promiseOverride)
    assert.equal(preflightCalls, 0, 'The manager does not call installed overrides itself')
    assert.equal(afterVerifyCalls, 0, 'Verification does not call installed overrides')
    assert.equal(verified, true)
    assert.ok(Object.isFrozen(hooks))
    assert.ok(Object.isFrozen(initialSnapshot))
    assert.deepEqual(initialSnapshot, { installed: true, restored: false, syncNames: ['mkdirSync'], promiseNames: ['mkdir'] })
    assert.ok(Object.isFrozen(initialSnapshot.syncNames) && Object.isFrozen(initialSnapshot.promiseNames))
    assert.deepEqual(syncReceiverCalls, [fsDefault, fsNamespace, undefined])
    assert.deepEqual(syncNativeReceivers, [fsDefault, fsDefault, fsDefault])
    assert.deepEqual(syncResults, [syncDefaultResult, syncNamespaceResult, syncNamedResult])
    assert.deepEqual(syncResults, [undefined, undefined, undefined])
    assert.deepEqual(promiseReceiverCalls, [promisesDefault, promisesNamespace, undefined, undefined])
    assert.equal(promiseResults.length, 4)
    assert.strictEqual(promiseResults[0], promiseDefault)
    assert.strictEqual(promiseResults[1], promiseNamespace)
    assert.strictEqual(promiseResults[2], promiseNamed)
    assert.strictEqual(promiseResults[3], promiseFailure)
    assert.deepEqual(promiseNativeReceivers, Array(4).fill(promisesDefault))
    assert.deepEqual([promiseDefaultValue, promiseNamespaceValue, promiseNamedValue], [undefined, undefined, undefined])
    assert.equal(observedPromiseError?.code, 'EEXIST')
    const settledFailure = promiseSettlements.find(row => Object.hasOwn(row, 'error'))
    assert.ok(settledFailure)
    assert.strictEqual(settledFailure.error, observedPromiseError)
    assert.equal(promiseSettlements.filter(row => Object.hasOwn(row, 'value')).length, 3)

    const firstRestore = hooks.restore()
    restoreConfirmed = firstRestore === true
    const secondRestore = hooks.restore()
    assert.equal(firstRestore, true)
    assert.equal(secondRestore, true)
    const restoredSnapshot = hooks.snapshot()
    assert.deepEqual(restoredSnapshot, { installed: false, restored: true, syncNames: ['mkdirSync'], promiseNames: ['mkdir'] })
    assert.ok(Object.isFrozen(restoredSnapshot))
    assert.ok(Object.isFrozen(restoredSnapshot.syncNames) && Object.isFrozen(restoredSnapshot.promiseNames))
    await sameBindings({ sync: originalSync, promise: originalPromise })
    assert.deepEqual(Object.getOwnPropertyDescriptor(fsDefault, 'mkdirSync'), originalDescriptors.fsDefault)
    assert.deepEqual(Object.getOwnPropertyDescriptor(fsNamespace, 'mkdirSync'), originalDescriptors.fsNamespace)
    assert.deepEqual(Object.getOwnPropertyDescriptor(promisesDefault, 'mkdir'), originalDescriptors.promisesDefault)
    assert.deepEqual(Object.getOwnPropertyDescriptor(promisesNamespace, 'mkdir'), originalDescriptors.promisesNamespace)
    t.diagnostic(JSON.stringify({ event: 'filesystem-hooks-contract', syncCalls: syncResults.length, promiseCalls: promiseResults.length,
      verifiedWhileOwned: verified, restoredIdempotently: true, fixtureBytes: receipt.totals.bytes }))
  } catch (error) {
    primaryFailed = true
    primaryFailure = error
  } finally {
    if (hooks && !restoreConfirmed) {
      try {
        const restored = hooks.restore()
        restoreConfirmed = restored === true
        if (!restoreConfirmed) cleanupErrors.push(new Error('Filesystem hooks did not confirm restoration'))
      } catch (error) { cleanupErrors.push(error) }
    }
    if (receipt) {
      try {
        assert.deepEqual(captureRosterFixture(root), receipt, 'The sealed fixture matches before exact cleanup')
        const cleanup = removeRosterFixture(root, receipt)
        assert.equal(cleanup.removed, true)
        t.diagnostic(JSON.stringify({ event: 'filesystem-hooks-fixture-cleanup', removed: true, bytes: receipt.totals.bytes }))
      } catch (error) { cleanupErrors.push(error) }
    } else if (rootAttempted) {
      t.diagnostic(JSON.stringify({ event: 'filesystem-hooks-fixture-preserved', root, rootAcknowledged, rootIdentity: rootIdentity ?? null, completeReceipt: false }))
    }
  }
  if (primaryFailed && cleanupErrors.length) throw new AggregateError([primaryFailure, ...cleanupErrors], 'Filesystem hooks and fixture cleanup failed', { cause: primaryFailure })
  if (primaryFailed) throw primaryFailure
  if (cleanupErrors.length === 1) throw cleanupErrors[0]
  if (cleanupErrors.length > 1) throw new AggregateError(cleanupErrors, 'Filesystem hooks fixture cleanup failed', { cause: cleanupErrors[0] })
})
