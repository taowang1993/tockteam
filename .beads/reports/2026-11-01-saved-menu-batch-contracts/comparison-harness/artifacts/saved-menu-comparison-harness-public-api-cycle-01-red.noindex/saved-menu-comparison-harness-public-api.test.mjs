import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { chmodSync, lstatSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { createSavedMenuComparisonHarness } from './saved-menu-comparison-harness.mjs'
import { runSavedMenuComparisonCases } from './saved-menu-comparison-dispatch.mjs'
import { emitVariant } from './saved-menu-batch-variant.mjs'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const repoRoot = '/Users/taowang/projects/tockteam'
const workBase = fileURLToPath(new URL('.', import.meta.url))
const comparators = ['current-node', 'batched-node', 'batched-native-four']
const button = title => ({ type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props: { title, tooltip: `Saved ${title}`, icon: 'Circle' }, children: [] }] })
const digestJobs = (jobs, threads) => {
  assert.equal(threads, 4, 'The inert native port always receives the four-thread mode')
  const digests = jobs.map(spans => {
    const hash = createHash('sha256')
    for (const span of spans) hash.update(span)
    return hash.digest('hex')
  })
  const buffers = new Set()
  let spanBytes = 0
  for (const spans of jobs) for (const span of spans) { spanBytes += span.byteLength; buffers.add(span.buffer) }
  const backingBytes = [...buffers].reduce((sum, buffer) => sum + buffer.byteLength, 0)
  const stats = { digests, threadsStarted: 4, threadsJoined: 4, peakActive: Math.min(4, Math.max(1, jobs.length)), pendingThreads: 0, spanBytes, backingBytes }
  nativePortRows.push(structuredClone({ jobCount: jobs.length, ...stats }))
  return stats
}
const nativePortRows = []

test('the comparison harness completes parity and nine measured cases on the public saved-menu API', async t => {
  const fixtureRoot = join(workBase, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  const privateSourceRoot = join(fixtureRoot, 'private-src')
  let fixtureReceipt
  let creationAttempted = false
  let creationAcknowledged = false
  let creatorIdentity
  let harness
  let harnessDisposed = false
  const openMenus = new Set()
  const observedRuns = []
  let sampleCalls = 0
  let clockReads = 0
  let measureCalls = 0
  let currentClock = 0
  let originalCatalog
  let originalMethodDescriptors
  let primaryFailed = false, primaryFailure
  const cleanupErrors = []

  const observeCatalog = catalog => {
    const read = catalog.savedMenuSnapshot.bind(catalog)
    catalog.savedMenuSnapshot = id => {
      observedRuns.at(-1).singles.push(id)
      return read(id)
    }
    if (typeof catalog.savedMenuSnapshots === 'function') {
      const batch = catalog.savedMenuSnapshots.bind(catalog)
      catalog.savedMenuSnapshots = ids => {
        observedRuns.at(-1).batches.push([...ids])
        return batch(ids)
      }
    }
    return catalog
  }

  const observeMenuFactory = createMenus => options => {
    const counters = { ports: [], errors: [], runtimeCalls: 0, singles: [], batches: [] }
    const menus = createMenus({
      ...options,
      createNative: () => {
        const native = options.createNative()
        const port = { snapshots: [], closes: 0 }
        counters.ports.push(port)
        return { update: value => { port.snapshots.push(JSON.parse(value)); return native.update(value) },
          close: () => { port.closes++; return native.close() } }
      },
      open: (...args) => { counters.runtimeCalls++; return options.open(...args) },
      send: (...args) => { counters.runtimeCalls++; return options.send(...args) },
      onTracking: (...args) => { counters.runtimeCalls++; return options.onTracking(...args) },
      onError: error => { counters.errors.push(error); return options.onError(error) },
    })
    const close = menus.close.bind(menus)
    menus.close = (...args) => { const value = close(...args); openMenus.delete(menus); return value }
    openMenus.add(menus)
    observedRuns.push(counters)
    return menus
  }

  try {
    t.diagnostic(JSON.stringify({ event: 'comparison-harness-fixture-planned', root: fixtureRoot }))
    creationAttempted = true
    mkdirSync(fixtureRoot, { mode: 0o700 })
    creationAcknowledged = true
    chmodSync(fixtureRoot, 0o700)
    const stat = lstatSync(fixtureRoot)
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700)
    assert.equal(realpathSync(fixtureRoot), fixtureRoot)
    creatorIdentity = { path: fixtureRoot, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
    t.diagnostic(JSON.stringify({ event: 'comparison-harness-fixture-created', creatorIdentity }))
    mkdirSync(privateSourceRoot, { mode: 0o700 })
    chmodSync(privateSourceRoot, 0o700)

    const { UserRaycastInstallCatalog: OriginalCatalog } = await import(pathToFileURL(join(repoRoot, 'src/user-raycast-catalog.ts')).href)
    const { createUserRaycastDesktopMenus: createOriginalMenus } = await import(pathToFileURL(join(repoRoot, 'src/user-raycast-desktop-menus.ts')).href)
    const { fileIconPNG } = await import(pathToFileURL(join(repoRoot, 'tests/fixtures/user-raycast-file-icon.ts')).href)
    const icon = Buffer.from(fileIconPNG.slice(fileIconPNG.indexOf(',') + 1), 'base64')
    const catalogRoot = join(fixtureRoot, 'catalog')
    const legacyRoot = join(fixtureRoot, 'legacy')
    originalCatalog = new OriginalCatalog({ root: catalogRoot, legacyRoot })

    for (let index = 0; index < 9; index++) {
      const suffix = String(index).padStart(3, '0')
      const extensionId = `harness-fixture-${suffix}`
      const source = join(fixtureRoot, `source-${suffix}`)
      mkdirSync(source, { mode: 0o700 })
      chmodSync(source, 0o700)
      writeFileSync(join(source, 'package.json'), JSON.stringify({
        name: extensionId,
        author: `Harness Fixture Owner ${suffix}`,
        title: `Harness Fixture ${suffix}`,
        version: '1.0.0',
        commands: [{ name: 'menu', mode: 'menu-bar', arguments: [{ name: 'query', type: 'text', required: true }] }],
      }), { flag: 'wx', mode: 0o600 })
      writeFileSync(join(source, 'menu.js'), "throw Error('Synthetic command body must never execute')", { flag: 'wx', mode: 0o600 })
      writeFileSync(join(source, 'icon.png'), icon, { flag: 'wx', mode: 0o600 })
      const candidate = await originalCatalog.prepare(source, 'menu')
      const applied = await originalCatalog.approve(candidate.digest)
      applied.install.enable()
      const launch = { arguments: { query: `Saved query ${suffix}` } }
      applied.install.activateMenu('menu', launch, candidate.digest)
      applied.install.updateMenuButton(extensionId, 'menu', candidate.digest, launch, button(`Saved Button ${suffix}`))
    }

    const expectedDiscovery = []
    const discoveryRead = originalCatalog.savedMenuSnapshot.bind(originalCatalog)
    assert.equal(Object.getOwnPropertyDescriptor(originalCatalog, 'savedMenuSnapshot'), undefined)
    const observeDiscovery = id => {
      const value = discoveryRead(id)
      expectedDiscovery.push({ id, absent: value === undefined })
      return value
    }
    Object.defineProperty(originalCatalog, 'savedMenuSnapshot', { value: observeDiscovery, configurable: true, writable: true })
    let discovered
    try { discovered = [...originalCatalog.iterateSavedMenuSnapshots()] }
    finally {
      assert.strictEqual(originalCatalog.savedMenuSnapshot, observeDiscovery)
      delete originalCatalog.savedMenuSnapshot
    }
    assert.equal(discovered.length, 9)
    assert.ok(discovered.every(item => item.snapshot?.enabled && !item.snapshot.error))
    const expectedIds = discovered
      .filter(item => item.snapshot.enabled && item.snapshot.candidate.extensionId !== 'color-picker' && item.snapshot.records.some(record => record.button))
      .map(item => item.id)
    assert.equal(expectedIds.length, 9)
    assert.equal(new Set(expectedIds).size, 9)
    assert.deepEqual(expectedDiscovery, [{ id: 'legacy', absent: true }, ...expectedIds.map(id => ({ id, absent: false }))])
    assert.ok(discovered.every(item => item.snapshot.records.filter(record => record.button).length === 1))

    const variant = await emitVariant({ repoRoot, directory: privateSourceRoot })
    assert.equal(variant.directory, privateSourceRoot)
    assert.equal(variant.files.length, 3)
    const { UserRaycastInstallCatalog: DerivedCatalog } = await import(pathToFileURL(join(variant.directory, 'user-raycast-catalog.ts')).href)
    const { createUserRaycastDesktopMenus: createDerivedMenus } = await import(pathToFileURL(join(variant.directory, 'user-raycast-desktop-menus.ts')).href)
    observeCatalog(originalCatalog)
    const originalDescriptor = Object.getOwnPropertyDescriptor(originalCatalog, 'savedMenuSnapshot')
    const iterateDescriptor = Object.getOwnPropertyDescriptor(originalCatalog, 'iterateSavedMenuSnapshots')
    originalMethodDescriptors = { originalDescriptor, iterateDescriptor }
    const createDerivedCatalog = ({ hashBatch }) => observeCatalog(new DerivedCatalog({ root: catalogRoot, legacyRoot, hashBatch }))
    harness = createSavedMenuComparisonHarness({
      originalCatalog,
      createDerivedCatalog,
      createOriginalMenus: observeMenuFactory(createOriginalMenus),
      createDerivedMenus: observeMenuFactory(createDerivedMenus),
      expectedIds,
      expectedDiscovery,
      sample(event) { sampleCalls++; assert.ok(comparators.includes(event.comparator)); return undefined },
      now() { clockReads++; return currentClock++ },
      measure: async call => { measureCalls++; return { value: await call(), wallMs: 7, maxEventLoopGapMs: 9, initialTimerLatenessMs: 9 } },
      ensureCurrent() { return undefined },
      digestJobs,
    })

    // The exact fixture receipt is sealed after every known setup write and before parity begins.
    fixtureReceipt = captureRosterFixture(fixtureRoot)
    assert.ok(fixtureReceipt.totals.bytes <= 1024 * 1024)

    const parity = await harness.runParity()
    assert.ok(Array.isArray(parity), 'Parity returns three completed public restore records')
    assert.equal(parity.length, 3)
    assert.deepEqual(parity.map(result => result.comparator), comparators)
    assert.ok(parity.every(result => result.row === null))

    const dispatched = await runSavedMenuComparisonCases({
      runCase: event => harness.runCase(event),
      onCase: () => undefined,
    })
    const expectedTimed = Array.from({ length: 3 }, (_, round) => Array.from({ length: 3 }, (_, order) => ({ round, comparator: comparators[(round + order) % 3] }))).flat()
    assert.equal(dispatched.length, 9)
    assert.deepEqual(dispatched.map(({ round, comparator }) => ({ round, comparator })), expectedTimed)

    const state = harness.snapshot()
    assert.equal(state.parityComplete, true)
    assert.equal(state.timedCases, 9)
    assert.equal(state.startedCases, 12)
    assert.equal(state.failed, false)
    assert.equal(state.disposed, false)
    assert.equal(state.results.length, 12)
    const expectedRuns = [...comparators.map(comparator => ({ comparator, row: null })), ...expectedTimed.map(row => ({ comparator: row.comparator, row }))]
    const signatures = [], finalSignatures = []
    let nativeCallCount = 0
    for (let index = 0; index < state.results.length; index++) {
      const result = state.results[index], expected = expectedRuns[index]
      assert.equal(result.comparator, expected.comparator)
      if (index < 3) assert.equal(result.row, null)
      else {
        assert.deepEqual(result.row, {
          ...expected.row, wallMs: 7, maxEventLoopGapMs: 9,
          restoredButtons: 9, closedControllers: 9, runtimeCalls: 0,
          nativeCallMs: expected.comparator === 'batched-native-four' ? result.row.nativeCallMs : [],
        })
        assert.ok(Array.isArray(result.row.nativeCallMs))
        assert.equal(result.row.nativeCallMs.length, expected.comparator === 'batched-native-four' ? 2 : 0)
        assert.ok(result.row.nativeCallMs.every(value => Number.isFinite(value) && value >= 0))
      }
      assert.equal(result.restoredButtons, 9)
      assert.equal(result.closedControllers, 9)
      assert.equal(result.runtimeCalls, 0)
      assert.equal(result.signatures.length, 9)
      assert.equal(result.finalSignatures.length, 9)
      assert.ok(result.signatures.every(value => /^[a-f0-9]{64}$/u.test(value)))
      assert.ok(result.finalSignatures.every(value => /^[a-f0-9]{64}$/u.test(value)))
      signatures.push(result.signatures)
      finalSignatures.push(result.finalSignatures)
      assert.equal(result.sampling.failed, false)
      assert.equal(result.sampling.comparator, expected.comparator)
      assert.equal(result.sampling.completedIds, 9)
      assert.equal(result.sampling.completedGroups, 2)
      assert.equal(result.sampling.kernelCalls, 2)
      assert.equal(result.sampling.trace.length, 8)
      assert.deepEqual(result.sampling.kernelMs, [1, 1])
      if (expected.comparator === 'batched-native-four') {
        assert.ok(result.nativeStats && Array.isArray(result.nativeStats.calls))
        nativeCallCount = result.nativeStats.calls.length
      } else assert.equal(result.nativeStats, null)
      const attempt = observedRuns[index]
      assert.equal(attempt.ports.length, 9)
      assert.ok(attempt.ports.every(port => port.closes === 1))
      assert.deepEqual(attempt.errors, [])
      assert.equal(attempt.runtimeCalls, 0)
      assert.deepEqual(attempt.singles, [...expectedDiscovery.map(item => item.id), ...(expected.comparator === 'current-node' ? expectedIds : [])], 'Original discovery and final reads remain independently observable')
      assert.deepEqual(attempt.batches, expected.comparator === 'current-node' ? [] : [expectedIds.slice(0, 8), expectedIds.slice(8)])
    }
    for (let index = 1; index < 12; index++) {
      assert.deepEqual(signatures[index], signatures[0])
      assert.deepEqual(finalSignatures[index], finalSignatures[0])
    }
    assert.equal(observedRuns.length, 12)
    assert.equal(sampleCalls, 96)
    assert.equal(clockReads, 48)
    assert.equal(measureCalls, 9)
    assert.equal(nativePortRows.length, 8)
    assert.equal(nativeCallCount, 8)
    assert.deepEqual(nativePortRows.map(row => row.digests.length), [8, 1, 8, 1, 8, 1, 8, 1])
    assert.ok(nativePortRows.every(row => row.threadsStarted === 4 && row.threadsJoined === 4 && row.pendingThreads === 0 && row.peakActive >= 1 && row.peakActive <= 4))
    const finalNative = state.results.filter(result => result.comparator === 'batched-native-four').at(-1).nativeStats.calls
    assert.deepEqual(finalNative, nativePortRows)
    const generations = new Set()
    let firstPayloads
    for (const counters of observedRuns) {
      const titles = counters.ports.map(port => port.snapshots.at(-1)?.title).sort()
      assert.deepEqual(titles, Array.from({ length: 9 }, (_, index) => `Saved Button ${String(index).padStart(3, '0')}`).sort())
      const payloads = counters.ports.map(port => {
        const { generation, ...payload } = port.snapshots.at(-1)
        assert.match(generation, /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/u)
        assert.equal(generations.has(generation), false); generations.add(generation)
        return payload
      })
      if (firstPayloads) assert.deepEqual(payloads, firstPayloads)
      else firstPayloads = payloads
    }
    assert.equal(generations.size, 108)
    t.diagnostic(JSON.stringify({ event: 'comparison-harness-public-api', parityCases: parity.length, timedCases: dispatched.length,
      restores: state.results.length, simulatedControllersClosed: observedRuns.reduce((sum, run) => sum + run.ports.filter(port => port.closes === 1).length, 0),
      sampleEvents: sampleCalls, manualClockReads: clockReads, fakeNativeCalls: nativePortRows.length,
      nativeAddonLoaded: false, actualHostClockUsed: false, actualHostResourcesRead: false, performanceMeasured: false,
      fixtureBytes: fixtureReceipt.totals.bytes }))

    harness.dispose()
    harnessDisposed = true
    const disposed = harness.snapshot()
    assert.equal(disposed.disposed, true)
    assert.deepEqual(Object.getOwnPropertyDescriptor(originalCatalog, 'savedMenuSnapshot'), originalMethodDescriptors.originalDescriptor)
    assert.deepEqual(Object.getOwnPropertyDescriptor(originalCatalog, 'iterateSavedMenuSnapshots'), originalMethodDescriptors.iterateDescriptor)
  } catch (error) { primaryFailed = true; primaryFailure = error }
  finally {
    if (harness && !harnessDisposed) {
      try { harness.dispose(); harnessDisposed = true } catch (error) { cleanupErrors.push(error) }
    }
    for (const menus of openMenus) { try { menus.close() } catch (error) { cleanupErrors.push(error) } }
    if (fixtureReceipt) {
      try {
        assert.deepEqual(captureRosterFixture(fixtureRoot), fixtureReceipt, 'Fixture bytes and identities remain unchanged')
        const cleanup = removeRosterFixture(fixtureRoot, fixtureReceipt)
        assert.equal(cleanup.removed, true)
        t.diagnostic(JSON.stringify({ event: 'comparison-harness-fixture-cleanup', removed: cleanup.removed, bytes: fixtureReceipt.totals.bytes }))
      } catch (error) { cleanupErrors.push(error) }
    } else if (creationAttempted) {
      t.diagnostic(JSON.stringify({ event: 'comparison-harness-fixture-preserved', root: fixtureRoot, creationAcknowledged, creatorIdentity: creatorIdentity ?? null, completeReceipt: false }))
    }
  }
  if (primaryFailed && cleanupErrors.length) throw new AggregateError([primaryFailure, ...cleanupErrors], 'Public API check and cleanup failed', { cause: primaryFailure })
  if (primaryFailed) throw primaryFailure
  if (cleanupErrors.length === 1) throw cleanupErrors[0]
  if (cleanupErrors.length > 1) throw new AggregateError(cleanupErrors, 'Public API cleanup failed', { cause: cleanupErrors[0] })
})
