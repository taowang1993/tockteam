import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmdirSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { types } from 'node:util'
import { compileFunction } from 'node:vm'
import { test } from 'node:test'
import { emitFixtureVariant } from './saved-menu-comparison-fixture-variant.mjs'
import { directoryPin } from '/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-snapshot-custody-prepare.mjs'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const repoRoot = '/Users/taowang/projects/tockteam', cache = join(repoRoot, '.cache')
const workBase = fileURLToPath(new URL('.', import.meta.url))

test('the isolated fixture owner guard accepts and snapshots the existing creator receipt', t => {
  const sourceRoot = join(workBase, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  const cacheRoot = join(cache, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  let sourceAttempted = false, sourceAcknowledged = false, sourceCreator, sourceReceipt
  let cacheAttempted = false, cacheAcknowledged = false, cacheCreator
  let primaryFailed = false, primaryFailure
  const cleanupErrors = []
  const cacheParent = directoryPin(cache)
  t.diagnostic(JSON.stringify({ event: 'fixture-owner-guard-planned', sourceRoot, cacheRoot, fullBuilderInvoked: false }))
  try {
    sourceAttempted = true
    mkdirSync(sourceRoot, { mode: 0o700 }); sourceAcknowledged = true
    sourceCreator = directoryPin(sourceRoot, true)
    t.diagnostic(JSON.stringify({ event: 'fixture-owner-source-created', creator: sourceCreator }))
    const variant = emitFixtureVariant({ directory: sourceRoot })
    sourceReceipt = captureRosterFixture(sourceRoot)
    assert.ok(sourceReceipt.totals.bytes <= 1024 * 1024)
    const text = readFileSync(variant.modulePath, 'utf8')
    const start = "  const cache = join(repoRoot, '.cache')\n"
    const end = '  const promises = createSnapshotPromiseObserver()\n'
    assert.equal(text.split(start).length, 2); assert.equal(text.split(end).length, 2)
    const from = text.indexOf(start), to = text.indexOf(end, from)
    assert.ok(to > from)
    const block = text.slice(from, to)
    assert.doesNotMatch(block, /seedSavedRosterState|new UserRaycast|writeSource|MAX_BUNDLE_BYTES/u)
    // Execute only the exact read-only owner preflight. The full builder is never imported or called.
    const preflight = compileFunction(block + '\nreturn guard\n',
      ['repoRoot', 'createdRoot', 'rootIdentity', 'lstatSync', 'readFileSync', 'readdirSync', 'realpathSync',
        'basename', 'dirname', 'isAbsolute', 'join', 'resolve', 'assert', 'process', 'types'],
      { filename: 'saved-menu-fixture-owner-guard-only.mjs' })
    assert.deepEqual(directoryPin(cache), cacheParent)
    cacheAttempted = true
    mkdirSync(cacheRoot, { mode: 0o700 }); cacheAcknowledged = true
    cacheCreator = directoryPin(cacheRoot, true)
    t.diagnostic(JSON.stringify({ event: 'fixture-owner-empty-cache-created', creator: cacheCreator, bytes: 0 }))
    const receipt = { ...cacheCreator }
    let guard
    assert.doesNotThrow(() => {
      guard = preflight(repoRoot, cacheRoot, receipt, lstatSync, readFileSync, readdirSync, realpathSync,
        basename, dirname, isAbsolute, join, resolve, assert, process, types)
    }, 'The existing directoryPin creator receipt must be accepted unchanged')
    assert.equal(typeof guard, 'function')
    receipt.path += '-different'; receipt.ino++
    assert.doesNotThrow(guard, 'Mutating caller data cannot retarget the captured creator identity')
    assert.deepEqual(directoryPin(cacheRoot, true), cacheCreator)
    assert.deepEqual(readdirSync(cacheRoot), [])
    t.diagnostic(JSON.stringify({ event: 'fixture-owner-guard-contract', creatorReceiptAccepted: true,
      inputMutationHasNoAuthority: true, cacheBytes: 0,
      fullBuilderImported: false, fullBuilderInvoked: false, fullFixtureCreated: false }))
  } catch (error) { primaryFailed = true; primaryFailure = error }
  finally {
    // An empty, acknowledged creator directory is the only cache cleanup authority here.
    if (cacheCreator) try {
      assert.deepEqual(directoryPin(cache), cacheParent)
      assert.deepEqual(directoryPin(cacheRoot, true), cacheCreator)
      assert.deepEqual(readdirSync(cacheRoot), [])
      rmdirSync(cacheRoot)
      assert.throws(() => lstatSync(cacheRoot), { code: 'ENOENT' })
      t.diagnostic(JSON.stringify({ event: 'fixture-owner-empty-cache-removed', root: cacheRoot, bytes: 0 }))
    } catch (error) { cleanupErrors.push(error) }
    else if (cacheAttempted) t.diagnostic(JSON.stringify({ event: 'fixture-owner-cache-preserved', root: cacheRoot, acknowledged: cacheAcknowledged, creator: cacheCreator ?? null }))
    if (sourceReceipt) try {
      assert.deepEqual(captureRosterFixture(sourceRoot), sourceReceipt)
      const cleanup = removeRosterFixture(sourceRoot, sourceReceipt)
      assert.equal(cleanup.removed, true)
      t.diagnostic(JSON.stringify({ event: 'fixture-owner-source-removed', root: sourceRoot, bytes: sourceReceipt.totals.bytes }))
    } catch (error) { cleanupErrors.push(error) }
    else if (sourceAttempted) t.diagnostic(JSON.stringify({ event: 'fixture-owner-source-preserved', root: sourceRoot, acknowledged: sourceAcknowledged, creator: sourceCreator ?? null }))
  }
  if (primaryFailed && cleanupErrors.length) throw new AggregateError([primaryFailure, ...cleanupErrors], 'Owner guard and cleanup failed', { cause: primaryFailure })
  if (primaryFailed) throw primaryFailure
  if (cleanupErrors.length === 1) throw cleanupErrors[0]
  if (cleanupErrors.length > 1) throw new AggregateError(cleanupErrors, 'Owner guard cleanup failed', { cause: cleanupErrors[0] })
})
