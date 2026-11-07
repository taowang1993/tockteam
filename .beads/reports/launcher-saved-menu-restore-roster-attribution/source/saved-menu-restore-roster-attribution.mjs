import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import fs, * as fsExports from 'node:fs'
import promises, * as promiseExports from 'node:fs/promises'
import { basename, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { captureRosterFixture, removeRosterFixture, measureSavedMenuRestore } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'
import { directoryPin } from './saved-menu-snapshot-custody-prepare.mjs'
import { createFullSavedMenuFixture } from './saved-menu-comparison-full-recipe-01.mjs'
import { installFixtureMutationWitness } from './saved-menu-fixture-mutation-witness.mjs'
import { createSavedMenuComparisonObserver } from './saved-menu-comparison-observer.mjs'
import { createSnapshotDeadlines } from './saved-menu-snapshot-deadlines.mjs'
import { createSnapshotResourceBoundary } from './saved-menu-snapshot-resources.mjs'
import { readSnapshotSystemResources } from './saved-menu-snapshot-system-sampler.mjs'
import { emitRestoreTimingProbe } from './saved-menu-restore-probe-copy.mjs'
import { assessRestoreRosterSamples } from './saved-menu-restore-roster-assess.mjs'

const repo = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const cache = join(repo, '.cache')
const expectedButtons = 64
const importFile = path => import(pathToFileURL(path).href)
const emit = (event, fields = {}) => console.log(JSON.stringify({ event, ...fields }))
const absent = path => assert.throws(() => fs.lstatSync(path), { code: 'ENOENT' })

assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.deepEqual(process.execArgv, [])
assert.equal(process.argv.length, 2)
assert.equal(process.argv[1], join(work, 'saved-menu-restore-roster-attribution.mjs'))
assert.equal(process.cwd(), work)
assert.equal(process.version, 'v24.20.0')
assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53')
assert.equal(process.platform, 'darwin')
assert.equal(process.arch, 'arm64')
assert.equal(process.env.NODE_OPTIONS, undefined)

const cachePin = directoryPin(cache), workPin = directoryPin(work)
const observedBindings = [
  [fs, fsExports, ['mkdirSync', 'openSync', 'closeSync', 'fchmodSync', 'writeFileSync', 'fsyncSync',
    'renameSync', 'unlinkSync', 'rmdirSync', 'rmSync', 'chmodSync']],
  [promises, promiseExports, ['mkdir', 'open', 'rename', 'chmod', 'rm']],
].flatMap(([target, named, keys]) => keys.map(key => ({ target, named, key, descriptor: Object.getOwnPropertyDescriptor(target, key) })))

function assertOrdinaryBindings() {
  for (const { target, named, key, descriptor } of observedBindings) {
    assert.deepEqual(Object.getOwnPropertyDescriptor(target, key), descriptor)
    assert.strictEqual(named[key], descriptor.value)
  }
}

const deadlines = createSnapshotDeadlines({ now: () => performance.now() })
const resources = createSnapshotResourceBoundary({ readResources: () => {
  const sample = readSnapshotSystemResources(cache)
  assert.deepEqual(sample.failures, [])
  return sample.values
} })
const resource = stage => emit('resource', { sample: resources.check(stage) })
let cancelled = null, checks = 0
const onTerm = () => { cancelled ??= 'SIGTERM' }
const onInterrupt = () => { cancelled ??= 'SIGINT' }
process.on('SIGTERM', onTerm)
process.on('SIGINT', onInterrupt)

function current(stage) {
  if (cancelled !== null) throw new Error(`Attribution cancelled by ${cancelled}`)
  deadlines.check(stage)
}

function setupCurrent() {
  current('setup-work')
  if (++checks % 128 === 0) resource('setup-work')
}

function newOwner(parent, parentPin, role) {
  assert.deepEqual(directoryPin(parent), parentPin)
  const path = join(parent, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  fs.mkdirSync(path, { mode: 0o700 })
  const identity = directoryPin(path, true)
  const receipt = captureRosterFixture(path)
  assert.deepEqual(receipt.totals, { files: 0, directories: 1, bytes: 0, symlinks: 0 })
  assert.deepEqual(directoryPin(parent), parentPin)
  emit('created', { role, path, identity })
  return { path, identity, parent, parentPin, role, receipt }
}

function assertOwner(owner) {
  assert.deepEqual(directoryPin(owner.parent), owner.parentPin)
  assert.deepEqual(directoryPin(owner.path, true), owner.identity)
}

function dispose(owner) {
  assertOwner(owner)
  const removed = removeRosterFixture(owner.path, owner.receipt)
  assert.equal(removed.removed, true)
  assert.equal(removed.verifiedIdentity, true)
  assert.equal(removed.verifiedContents, true)
  absent(owner.path)
  assert.deepEqual(directoryPin(owner.parent), owner.parentPin)
  emit('removed', { role: owner.role, path: owner.path, ...removed })
}

function quiescent(witness) {
  const state = witness.snapshot()
  assert.equal(state.openDescriptors, 0)
  assert.equal(state.openFileHandles, 0)
  assert.equal(state.pendingOperations, 0)
  return state
}

async function prepareProbe(owner) {
  const { catalogPath, menusPath, timingPath, installPath } = emitRestoreTimingProbe(owner.path, owner.receipt.owner)
  const leaves = [catalogPath, menusPath, timingPath, installPath].map(path => `probe/${basename(path)}`)
  const receipt = captureRosterFixture(owner.path)
  assert.deepEqual(receipt.owner, owner.receipt.owner)
  assert.deepEqual(receipt.entries.map(entry => entry.path).sort(), ['', 'probe', ...leaves].sort())
  assert.deepEqual(receipt.totals, { files: 4, directories: 2, bytes: receipt.totals.bytes, symlinks: 0 })
  assert.ok(receipt.totals.bytes > 90000 && receipt.totals.bytes < 100000)
  owner.receipt = receipt
  const [{ UserRaycastInstallCatalog }, { createUserRaycastDesktopMenus }, { probe }] = await Promise.all(
    [catalogPath, menusPath, timingPath].map(importFile),
  )
  assertOwner(owner)
  return { Catalog: UserRaycastInstallCatalog, createMenus: createUserRaycastDesktopMenus, probe }
}

const observer = createSavedMenuComparisonObserver({ ensureCurrent: () => current('observe-restore'), performance, setImmediate, clearImmediate })

async function restoreSample({ Catalog, createMenus, probe }, roots, expectedTitles, round, comparator) {
  const catalog = new Catalog(roots), wires = []
  const tracedCreate = options => createMenus({ ...options, createNative: (...args) => {
    const port = options.createNative(...args)
    return { close: port.close, update(wire) { wires.push(wire); port.update(wire) } }
  } })
  const restored = await measureSavedMenuRestore(tracedCreate, catalog, expectedButtons, observer.measure)
  assert.equal(wires.length, expectedButtons)
  const snapshots = wires.map(wire => {
    const { generation, ...fields } = JSON.parse(wire)
    assert.equal(typeof generation, 'string')
    return fields
  })
  assert.deepEqual(snapshots.map(snapshot => snapshot.title).sort(), expectedTitles)
  const wireSha256 = createHash('sha256').update(JSON.stringify(snapshots)).digest('hex')
  const timing = probe?.report('restored', expectedButtons) ?? null
  if (comparator === 'probe') {
    assert.equal(timing.status, 'complete')
    assert.equal(timing.catalogCalls, expectedButtons)
  }
  const { wallMs, maxEventLoopGapMs, initialTimerLatenessMs } = restored.observation
  return { event: 'sample', round, comparator, restoredButtons: restored.restoredButtons,
    closed: restored.simulatedNativeClosed, runtimeCalls: restored.runtimeCalls, errors: restored.errors,
    wireSha256, wallMs, maxEventLoopGapMs, initialTimerLatenessMs, timing }
}

const probes = [], samples = []
let owner, witness, result, failure
const cleanupErrors = []
try {
  let release = ''
  for await (const bytes of process.stdin) {
    assert.ok(release.length + bytes.length <= 4, 'Invalid supervisor release length')
    release += bytes.toString('utf8')
  }
  assert.equal(release, 'run\n', 'Require release from the scoped supervisor')
  current('before-owner')
  resource('before-owner')
  assertOrdinaryBindings()
  owner = newOwner(cache, cachePin, 'roster')
  witness = installFixtureMutationWitness({ root: owner.path, rootIdentity: owner.identity, ensureCurrent: () => assertOwner(owner) })
  const { UserRaycastInstall } = await importFile(join(repo, 'src/user-raycast-install.ts'))
  const { UserRaycastInstallCatalog } = await importFile(join(repo, 'src/user-raycast-catalog.ts'))
  const { createUserRaycastDesktopMenus } = await importFile(join(repo, 'src/user-raycast-desktop-menus.ts'))
  const ordinary = { Catalog: UserRaycastInstallCatalog, createMenus: createUserRaycastDesktopMenus }
  current('before-fixture')
  resource('before-fixture')
  const fixture = await createFullSavedMenuFixture({ createdRoot: owner.path, rootIdentity: owner.identity,
    UserRaycastInstall, UserRaycastInstallCatalog, ensureCurrent: setupCurrent, fixtureIO: witness.fixtureIO })
  assert.deepEqual(fixture.privateMetadata, { subtitleRecords: 8125, subtitleBytesPerRecord: 510,
    preferenceNamespaces: 65, savedMenuRecords: 64, valuesVerified: true })
  const expectedTitles = fixture.keyed.map(entry => `Saved ${entry.extensionId}`).sort()
  assert.equal(expectedTitles.length, expectedButtons)
  assert.equal(new Set(expectedTitles).size, expectedButtons)
  await witness.drain()
  assert.equal(quiescent(witness).failed, false)
  const sealed = witness.sealAndRestore(fixture.fixtureSnapshot)
  assert.strictEqual(sealed.fixtureSnapshot, fixture.fixtureSnapshot)
  assert.equal(sealed.witness.restored, true)
  owner.receipt = sealed.fixtureSnapshot
  assertOrdinaryBindings()
  assertOwner(owner)
  emit('sealed', { path: owner.path, totals: owner.receipt.totals, receiptSha256: owner.receipt.sha256,
    witness: sealed.witness, privateMetadata: fixture.privateMetadata })
  resource('after-seal')

  const instrumented = []
  for (let index = 0; index < 3; index++) {
    current('probe-source')
    const probeOwner = newOwner(work, workPin, `probe-${index + 1}`)
    probes.push(probeOwner)
    instrumented.push(await prepareProbe(probeOwner))
  }
  deadlines.completeSetup()
  const roots = { root: join(owner.path, 'catalog'), legacyRoot: join(owner.path, 'legacy') }
  const order = [['ordinary', 'probe'], ['probe', 'ordinary'], ['ordinary', 'probe']]
  for (const [index, pair] of order.entries()) {
    for (const comparator of pair) {
      const label = `${index + 1}-${comparator}`
      current(`before-${label}`)
      resource(`before-${label}`)
      assertOwner(owner)
      assertOrdinaryBindings()
      emit('sample-start', { round: index + 1, comparator })
      const sample = await restoreSample(comparator === 'probe' ? instrumented[index] : ordinary, roots, expectedTitles, index + 1, comparator)
      samples.push(sample)
      console.log(JSON.stringify(sample))
      resource(`after-${label}`)
    }
  }
  result = assessRestoreRosterSamples(samples)
} catch (error) { failure = error }
finally {
  if (witness) try {
    await witness.drain()
    const state = quiescent(witness)
    if (!state.restored && !state.failed) {
      const receipt = witness.fixtureIO.captureRosterFixture(owner.path)
      const sealed = witness.sealAndRestore(receipt)
      assert.equal(sealed.witness.restored, true)
      owner.receipt = sealed.fixtureSnapshot
    }
    assert.equal(witness.restore(), true)
    assert.equal(quiescent(witness).failed, false)
  } catch (error) { cleanupErrors.push(error) }
  if (owner && cleanupErrors.length === 0) try {
    assertOrdinaryBindings()
    dispose(owner)
  } catch (error) { cleanupErrors.push(error) }
  for (const probeOwner of probes) try { dispose(probeOwner) } catch (error) { cleanupErrors.push(error) }
  process.off('SIGTERM', onTerm)
  process.off('SIGINT', onInterrupt)
}

if (failure || cleanupErrors.length || cancelled !== null) {
  emit('failure', { error: failure?.stack?.slice(0, 5000) ?? null, cancelled,
    cleanupErrors: cleanupErrors.map(error => String(error).slice(0, 1000)),
    roster: owner?.path ?? null, probes: probes.map(probe => probe.path), resources: resources.snapshots().length })
  process.exitCode = 1
} else {
  resource('after-removal')
  emit('complete', { result, samples: samples.length, resourceCount: resources.snapshots().length,
    deadline: deadlines.lastObservation(), controller: 'simulated', stagedNode: true, wholeGoalComplete: false })
}
