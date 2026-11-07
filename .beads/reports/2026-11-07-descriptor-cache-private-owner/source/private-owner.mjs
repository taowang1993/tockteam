import assert from 'node:assert/strict'
import fs, * as fsNamespace from 'node:fs'
import promises, * as promiseNamespace from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { types } from 'node:util'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createSavedMenuComparisonHarness } from './saved-menu-comparison-harness.mjs'
import { installFixtureMutationWitness } from './saved-menu-fixture-mutation-witness-bulk-policy.mjs'
import { emitFullVariant } from './saved-menu-comparison-full-variant-01.mjs'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const functionSourceText = Function.prototype.toString
const repo = '/Users/taowang/projects/tockteam', cache = join(repo, '.cache')
const syncNames = ['mkdirSync', 'chmodSync', 'openSync', 'fchmodSync', 'writeFileSync', 'fsyncSync', 'closeSync',
  'renameSync', 'unlinkSync', 'rmdirSync', 'rmSync', 'lstatSync', 'fstatSync', 'realpathSync', 'readdirSync', 'readSync']
const promiseNames = ['mkdir', 'open', 'rename', 'chmod', 'rm']
const originalSync = Object.fromEntries(syncNames.map(name => [name, Object.getOwnPropertyDescriptor(fs, name)]))
const originalPromises = Object.fromEntries(promiseNames.map(name => [name, Object.getOwnPropertyDescriptor(promises, name)]))
const native = Object.freeze({ mkdir: fs.mkdirSync, stat: fs.lstatSync, realpath: fs.realpathSync })
function directory(path, privateMode = false) {
  const stat = native.stat(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(native.realpath(path), path); assert.equal(stat.uid, process.getuid())
  assert.equal(stat.mode & 0o022, 0)
  if (privateMode) assert.equal(stat.mode & 0o777, 0o700)
  return Object.freeze({ path, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode })
}
function bindingsRestored() {
  assert.strictEqual(fsNamespace.default, fs); assert.strictEqual(promiseNamespace.default, promises)
  for (const name of syncNames) {
    assert.deepEqual(Object.getOwnPropertyDescriptor(fs, name), originalSync[name])
    assert.strictEqual(fsNamespace[name], originalSync[name].value)
  }
  for (const name of promiseNames) {
    assert.deepEqual(Object.getOwnPropertyDescriptor(promises, name), originalPromises[name])
    assert.strictEqual(promiseNamespace[name], originalPromises[name].value)
  }
}
function quiescent(witness) {
  const state = witness.snapshot()
  assert.equal(state.failed, false)
  assert.equal(state.openDescriptors, 0); assert.equal(state.openFileHandles, 0); assert.equal(state.pendingOperations, 0)
  return state
}

/** Internal first-party composition. Only setup acquires a fixture; imports of the full recipe are deferred. */
export function createFullSavedMenuFixtureOwner({ ports, lifetime, applyBulkNoCache }) {
  if (!(typeof applyBulkNoCache === 'function' && !types.isProxy(applyBulkNoCache) &&
    Object.getPrototypeOf(applyBulkNoCache) === Function.prototype && !types.isAsyncFunction(applyBulkNoCache) &&
    !types.isGeneratorFunction(applyBulkNoCache))) throw new TypeError('Require an ordinary synchronous setup bulk policy setter')
  const callbackSource = Reflect.apply(functionSourceText, applyBulkNoCache, [])
  if ((/^class(?=\s|[{/])/u.test(callbackSource) && Object.hasOwn(applyBulkNoCache, 'prototype')) ||
    /\{\s*\[native code\]\s*\}$/u.test(callbackSource)) throw new TypeError('Require an ordinary synchronous setup bulk policy setter')
  // Retain the cleanup handle before any asynchronous setup operation can run.
  const state = { root: null, parent: null, owner: null, attempted: false, acknowledged: false,
    witness: null, receipt: null, receiptSource: null, recipe: null, comparison: null, descriptors: null,
    ready: false, sealed: false, fullBuilderImportAttempted: false, fullBuilderImported: false,
    removed: false, removedBytes: 0, restored: false, setupPolicySealed: null }
  const openMenus = new Set()
  const identityCurrent = () => {
    assert.ok(state.parent && state.owner && state.root)
    assert.deepEqual(directory(cache), state.parent)
    assert.deepEqual(directory(state.root, true), state.owner)
  }
  const advance = () => {
    identityCurrent()
    ports.ensureCurrent()
    identityCurrent()
  }
  const captureKnownRoot = () => {
    identityCurrent(); quiescent(state.witness)
    const receipt = state.witness.fixtureIO.captureRosterFixture(state.root)
    assert.equal(receipt.totals.symlinks, 0); assert.ok(receipt.totals.bytes <= 5 * 1024 ** 3)
    state.receipt = receipt; state.receiptSource = 'witness-complete'
    return receipt
  }
  const observeMenus = createMenus => options => {
    const menus = createMenus(options), close = menus.close.bind(menus)
    menus.close = (...args) => { const value = close(...args); openMenus.delete(menus); return value }
    openMenus.add(menus)
    return menus
  }
  async function setupOwned() {
    ports.ensureCurrent()
    bindingsRestored()
    state.parent = directory(cache)
    state.root = join(cache, 'tockteam-user-raycast-roster-' + randomUUID() + '.noindex')
    assert.throws(() => native.stat(state.root), { code: 'ENOENT' })
    ports.ensureCurrent(); assert.deepEqual(directory(cache), state.parent)
    state.attempted = true
    native.mkdir(state.root, { mode: 0o700 })
    state.acknowledged = true
    state.owner = directory(state.root, true)
    identityCurrent()
    state.receipt = captureRosterFixture(state.root); state.receiptSource = 'creator-empty'
    assert.deepEqual(state.receipt.totals, { files: 0, directories: 1, bytes: 0, symlinks: 0 })
    // Witness currentness is identity-only. Failed work admission must not poison cleanup custody.
    state.witness = installFixtureMutationWitness({ root: state.root, rootIdentity: state.owner, ensureCurrent: identityCurrent, applyBulkNoCache })
    advance()
    const { UserRaycastInstall } = await import(pathToFileURL(join(repo, 'src/user-raycast-install.ts')).href)
    advance()
    const { UserRaycastInstallCatalog } = await import(pathToFileURL(join(repo, 'src/user-raycast-catalog.ts')).href)
    advance()
    const { createUserRaycastDesktopMenus: createOriginalMenus } = await import(pathToFileURL(join(repo, 'src/user-raycast-desktop-menus.ts')).href)
    advance()
    state.fullBuilderImportAttempted = true
    const { createFullSavedMenuFixture } = await import(new URL('./saved-menu-comparison-full-recipe-01.mjs', import.meta.url).href)
    state.fullBuilderImported = true
    advance()
    // No private source directory may be written before the unchanged recipe's empty-root check.
    state.recipe = await createFullSavedMenuFixture({
      createdRoot: state.root, rootIdentity: state.owner, UserRaycastInstall, UserRaycastInstallCatalog,
      ensureCurrent: ports.ensureCurrent, fixtureIO: state.witness.fixtureIO,
    })
    advance()
    assert.equal(state.recipe.requiresSeparateCustodyValidation, true)
    assert.equal(state.recipe.keyed.length, 64); assert.equal(state.recipe.seededPrivateStateFolders, 65)
    assert.deepEqual(state.recipe.privateMetadata, { subtitleRecords: 8125, subtitleBytesPerRecord: 510,
      preferenceNamespaces: 65, savedMenuRecords: 64, valuesVerified: true })
    state.receipt = state.recipe.fixtureSnapshot; state.receiptSource = 'witness-recipe'
    const catalog = state.recipe.catalog, discovery = []
    const priorRead = Object.getOwnPropertyDescriptor(catalog, 'savedMenuSnapshot')
    assert.equal(priorRead, undefined)
    const read = catalog.savedMenuSnapshot.bind(catalog)
    const observeDiscovery = id => { const value = read(id); discovery.push({ id, absent: value === undefined }); return value }
    Object.defineProperty(catalog, 'savedMenuSnapshot', { value: observeDiscovery, configurable: true, writable: true })
    let discovered
    try { discovered = [...catalog.iterateSavedMenuSnapshots()] }
    finally {
      assert.strictEqual(catalog.savedMenuSnapshot, observeDiscovery)
      delete catalog.savedMenuSnapshot
    }
    advance()
    const selected = discovered.filter(item => item.snapshot?.enabled && !item.snapshot.error &&
      item.snapshot.candidate.extensionId !== 'color-picker' && item.snapshot.records.some(record => record.button))
    const expectedIds = selected.map(item => item.id)
    assert.equal(expectedIds.length, 64); assert.equal(new Set(expectedIds).size, 64)
    assert.ok(selected.every(item => item.snapshot.records.filter(record => record.button).length === 1))
    assert.deepEqual([...expectedIds].sort(), state.recipe.keyed.map(item => item.id).sort())
    assert.equal(discovery.length, 65); assert.equal(new Set(discovery.map(item => item.id)).size, 65)
    assert.equal(discovery[0].id, 'legacy')
    const sourceDirectory = join(state.root, 'private-src')
    state.witness.fixtureIO.mkdirSync(sourceDirectory, { mode: 0o700 })
    advance()
    const variant = emitFullVariant({ repoRoot: repo, directory: sourceDirectory, fixtureRoot: state.root, rootIdentity: state.owner })
    advance()
    assert.equal(variant.directory, sourceDirectory); assert.equal(variant.files.length, 3)
    const { UserRaycastInstallCatalog: DerivedCatalog } = await import(pathToFileURL(join(sourceDirectory, 'user-raycast-catalog.ts')).href)
    advance()
    const { createUserRaycastDesktopMenus: createDerivedMenus } = await import(pathToFileURL(join(sourceDirectory, 'user-raycast-desktop-menus.ts')).href)
    advance()
    const catalogRoot = join(state.root, 'catalog'), legacyRoot = join(state.root, 'legacy')
    state.descriptors = { read: Object.getOwnPropertyDescriptor(catalog, 'savedMenuSnapshot'),
      iterate: Object.getOwnPropertyDescriptor(catalog, 'iterateSavedMenuSnapshots') }
    state.comparison = createSavedMenuComparisonHarness({
      originalCatalog: catalog,
      createDerivedCatalog: ({ hashBatch }) => new DerivedCatalog({ root: catalogRoot, legacyRoot, hashBatch }),
      createOriginalMenus: observeMenus(createOriginalMenus), createDerivedMenus: observeMenus(createDerivedMenus),
      expectedIds, expectedDiscovery: discovery, sample: ports.sample, now: ports.now,
      measure: ports.measure, ensureCurrent: advance, digestJobs: ports.digestJobs,
    })
    advance()
    const receipt = captureKnownRoot(), sealed = state.witness.sealAndRestore(receipt)
    assert.strictEqual(sealed.fixtureSnapshot, receipt); assert.equal(sealed.witness.restored, true)
    state.sealed = true; state.restored = true
    const policy = state.witness.policySnapshot()
    assert.equal(policy.enabled, true); assert.equal(policy.thresholdBytes, 1024 ** 2)
    assert.ok(Number.isSafeInteger(policy.attempts) && policy.attempts > 0 && policy.attempts <= 1000000)
    assert.equal(policy.returnedUndefined, policy.attempts); assert.equal(policy.errors, 0); assert.equal(policy.unknownOutcomes, 0)
    assert.match(policy.eventSha256, /^[a-f0-9]{64}$/u); state.setupPolicySealed = policy
    bindingsRestored(); identityCurrent()
    advance()
    state.ready = true
  }
  async function cleanupOwned() {
    if (!state.attempted) return Object.freeze({ root: null, fixtureCreated: false, removed: false, bytes: 0 })
    const errors = []
    let harnessDisposed = !state.comparison, drained = !state.witness, restored = !state.witness, bindings = false, healthy = !state.witness
    if (state.comparison) {
      try {
        state.comparison.dispose(); assert.equal(state.comparison.snapshot().disposed, true)
        assert.deepEqual(Object.getOwnPropertyDescriptor(state.recipe.catalog, 'savedMenuSnapshot'), state.descriptors.read)
        assert.deepEqual(Object.getOwnPropertyDescriptor(state.recipe.catalog, 'iterateSavedMenuSnapshots'), state.descriptors.iterate)
        harnessDisposed = true
      } catch (error) { errors.push(error) }
    }
    for (const menus of [...openMenus]) { try { menus.close() } catch (error) { errors.push(error) } }
    if (state.witness) {
      try { await state.witness.drain(); drained = true } catch (error) { errors.push(error) }
      if (drained && harnessDisposed && openMenus.size === 0) {
        try {
          quiescent(state.witness); healthy = true
          if (!state.sealed) {
            const receipt = captureKnownRoot(), sealed = state.witness.sealAndRestore(receipt)
            assert.strictEqual(sealed.fixtureSnapshot, receipt); assert.equal(sealed.witness.restored, true)
            state.sealed = true
          }
        } catch (error) { healthy = false; errors.push(error) }
      }
      try {
        const observed = state.witness.snapshot()
        assert.equal(observed.openDescriptors, 0); assert.equal(observed.openFileHandles, 0); assert.equal(observed.pendingOperations, 0)
        assert.equal(state.witness.restore(), true); assert.equal(state.witness.snapshot().restored, true)
        restored = true; state.restored = true
      } catch (error) { errors.push(error) }
    }
    try { bindingsRestored(); bindings = true } catch (error) { errors.push(error) }
    if (errors.length === 0 && state.acknowledged && state.owner && state.receipt &&
        drained && restored && bindings && healthy && harnessDisposed && openMenus.size === 0) {
      try {
        identityCurrent()
        // The remover validates this already-issued complete receipt; it cannot adopt new contents.
        const removed = removeRosterFixture(state.root, state.receipt)
        assert.equal(removed.removed, true); assert.equal(removed.verifiedIdentity, true); assert.equal(removed.verifiedContents, true)
        assert.throws(() => native.stat(state.root), { code: 'ENOENT' })
        assert.deepEqual(directory(cache), state.parent)
        state.removed = true; state.removedBytes = state.receipt.totals.bytes
      } catch (error) { errors.push(error) }
    } else errors.push(new Error('Full comparison fixture preserved because ownership or quiescence is unconfirmed'))
    if (errors.length === 1) throw errors[0]
    if (errors.length > 1) throw new AggregateError(errors, 'Full comparison disposal failed', { cause: errors[0] })
    return Object.freeze({ root: state.root, fixtureCreated: true, removed: state.removed, bytes: state.removedBytes })
  }
  return Object.freeze({
    researchArtifact: true,
    setup: () => lifetime.prepare(setupOwned),
    runParity: () => lifetime.work(() => { assert.equal(state.ready, true); return state.comparison.runParity() }),
    runCase: event => lifetime.work(() => { assert.equal(state.ready, true); return state.comparison.runCase(event) }),
    dispose: () => lifetime.dispose(cleanupOwned),
    snapshot: () => Object.freeze({ ...lifetime.snapshot(), root: state.root, attempted: state.attempted,
      fixtureCreated: state.acknowledged, ready: state.ready, sealed: state.sealed,
      fullBuilderImportAttempted: state.fullBuilderImportAttempted, fullBuilderImported: state.fullBuilderImported,
      completePriorReceipt: Boolean(state.receipt), receiptSource: state.receiptSource,
      receiptSummary: state.receipt ? Object.freeze({ sha256: state.receipt.sha256, totals: Object.freeze({ ...state.receipt.totals }) }) : null,
      witness: state.witness ? state.witness.snapshot() : null,
      setupPolicy: state.witness ? state.witness.policySnapshot() : null, setupPolicySealed: state.setupPolicySealed,
      openMenus: openMenus.size,
      comparison: state.comparison ? state.comparison.snapshot() : null, ports: ports.snapshot(),
      removed: state.removed, removedBytes: state.removedBytes, restored: state.restored }),
    contract() {
      const phase = lifetime.snapshot(), comparison = state.comparison?.snapshot()
      assert.equal(phase.phase, 'disposed'); assert.equal(phase.failed, false)
      assert.equal(state.ready, true); assert.equal(state.sealed, true); assert.equal(state.removed, true)
      assert.equal(state.restored, true); assert.equal(openMenus.size, 0)
      assert.equal(comparison?.disposed, true); assert.equal(comparison.failed, false)
      assert.equal(comparison.parityComplete, true); assert.equal(comparison.startedCases, 12); assert.equal(comparison.timedCases, 9)
      assert.equal(comparison.results.length, 12)
      assert.ok(comparison.results.every(result => result.completed && result.restoredButtons === 64 && result.closedControllers === 64 && result.runtimeCalls === 0))
      assert.ok(state.setupPolicySealed); assert.deepEqual(state.witness.policySnapshot(), state.setupPolicySealed)
      const controls = ports.snapshot()
      assert.equal(controls.digestCalls, 32); assert.equal(controls.measureCalls, 9)
      return Object.freeze({ parityCases: 3, timedCases: 9, restores: 12, restoredButtonsPerCase: 64,
        simulatedControllersClosed: 768, nativeDigestCalls: controls.digestCalls, measureCalls: controls.measureCalls,
        controlCalls: controls.control.calls, harnessDisposed: comparison.disposed, fixtureRemoved: state.removed,
        witnessRestored: state.restored, originalRecipePreserved: true })
    },
  })
}
