import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { chmodSync, lstatSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { createSavedMenuComparisonSampler } from './saved-menu-comparison-sampling.mjs'
import { emitVariant } from './saved-menu-batch-variant.mjs'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const repoRoot = '/Users/taowang/projects/tockteam'
const workBase = fileURLToPath(new URL('.', import.meta.url))
const comparatorNames = ['current-node', 'batched-node', 'batched-native-four']
const button = title => ({ type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props: { title, tooltip: `Saved ${title}`, icon: 'Circle' }, children: [] }] })
const expectedSamplingTrace = (comparator, failed) => {
  const trace = []
  for (let group = 0; group < 2; group++) {
    trace.push({ kind: 'sample', group, stage: 'before-group' })
    if (comparator === 'current-node') {
      const first = group * 8
      const last = Math.min(first + 8, 9) - 1
      for (let index = first; index < last; index++) trace.push({ kind: 'read', group, id: `fixture-id-${index}` })
    } else trace.push({ kind: 'read-batch', group, size: Math.min(8, 9 - group * 8) })
    trace.push({ kind: 'sample', group, stage: 'before-kernel' })
    if (failed && group === 1) {
      trace.push({ kind: 'sample', group, stage: 'after-group' })
      break
    }
    trace.push({ kind: 'clock', group, value: group * 2 })
    if (comparator === 'current-node') trace.push({ kind: 'read', group, id: `fixture-id-${Math.min(group * 8 + 7, 8)}` })
    else trace.push({ kind: 'hash', group, jobs: Math.min(8, 9 - group * 8) })
    trace.push({ kind: 'clock', group, value: group * 2 + 1 })
    trace.push({ kind: 'sample', group, stage: 'after-kernel' }, { kind: 'sample', group, stage: 'after-group' })
  }
  return trace
}
const digestJobs = jobs => jobs.map(spans => {
  const hash = createHash('sha256')
  for (const span of spans) hash.update(span)
  return hash.digest('hex')
})
test('sampling wraps current and derived public restores without changing their results', async t => {
  const fixtureRoot = join(workBase, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  const privateSourceRoot = join(fixtureRoot, 'private-src')
  let fixtureReceipt
  let creationAttempted = false
  let creationAcknowledged = false
  let creatorIdentity
  let activeRun
  let expectedIds = []
  const expectedDiscoveryIds = [], expectedDiscoveryAbsent = []
  const openMenus = new Set()
  const attempts = []
  let originalCatalog
  const makeMenus = (createMenus, catalog, counters) => createMenus({
    catalog,
    createNative: () => {
      assert.ok(activeRun?.finalMicrotaskQueued && !activeRun.finalMicrotaskRan, 'Publication remains in the final synchronous interval')
      const port = { snapshots: [], closes: 0 }
      counters.ports.push(port)
      return { update: value => {
        if (!activeRun.restorationSettled) assert.equal(activeRun.finalMicrotaskRan, false, 'Publication does not yield after final authentication')
        port.snapshots.push(JSON.parse(value))
      }, close: () => { port.closes++ } }
    },
    icon: bytes => bytes,
    open: () => { counters.calls.open++; counters.calls.runtime++; throw Error('Synthetic saved commands must not open') },
    send: () => { counters.calls.send++; counters.calls.runtime++; throw Error('Synthetic saved commands must not send') },
    onTracking: () => { counters.calls.tracking++; throw Error('Synthetic saved commands must not track') },
    onError: error => counters.errors.push(error),
  })

  try {
    t.diagnostic(JSON.stringify({ event: 'small-sampling-fixture-planned', root: fixtureRoot }))
    creationAttempted = true
    mkdirSync(fixtureRoot, { mode: 0o700 })
    creationAcknowledged = true
    chmodSync(fixtureRoot, 0o700)
    const stat = lstatSync(fixtureRoot)
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700)
    assert.equal(realpathSync(fixtureRoot), fixtureRoot)
    creatorIdentity = { path: fixtureRoot, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
    t.diagnostic(JSON.stringify({ event: 'small-sampling-fixture-created', creatorIdentity }))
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
      const extensionId = `sampling-fixture-${suffix}`
      const source = join(fixtureRoot, `source-${suffix}`)
      mkdirSync(source, { mode: 0o700 })
      chmodSync(source, 0o700)
      writeFileSync(join(source, 'package.json'), JSON.stringify({
        name: extensionId,
        author: `Sampling Fixture Owner ${suffix}`,
        title: `Sampling Fixture ${suffix}`,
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

    // Freeze the expected first-use order before installing instrumentation.
    const discoveryRead = originalCatalog.savedMenuSnapshot.bind(originalCatalog)
    assert.equal(Object.getOwnPropertyDescriptor(originalCatalog, 'savedMenuSnapshot'), undefined)
    const observeDiscovery = id => {
      const value = discoveryRead(id)
      expectedDiscoveryIds.push(id)
      expectedDiscoveryAbsent.push(value === undefined)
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
    expectedIds = discovered
      .filter(item => item.snapshot?.enabled && item.snapshot.candidate.extensionId !== 'color-picker' && item.snapshot.records.some(record => record.button))
      .map(item => item.id)
    assert.equal(expectedIds.length, 9)
    assert.equal(new Set(expectedIds).size, 9)
    assert.deepEqual(expectedDiscoveryIds, ['legacy', ...expectedIds], 'Discovery also freshly checks the inactive legacy slot')
    assert.deepEqual(expectedDiscoveryAbsent, [true, ...expectedIds.map(() => false)])
    assert.ok(discovered.filter(item => expectedIds.includes(item.id)).every(item => item.snapshot.records.filter(record => record.button).length === 1))
    const variant = await emitVariant({ repoRoot, directory: privateSourceRoot })
    assert.equal(variant.directory, privateSourceRoot)
    assert.equal(variant.files.length, 3)
    const { UserRaycastInstallCatalog: DerivedCatalog } = await import(pathToFileURL(join(variant.directory, 'user-raycast-catalog.ts')).href)
    const { createUserRaycastDesktopMenus: createDerivedMenus } = await import(pathToFileURL(join(variant.directory, 'user-raycast-desktop-menus.ts')).href)

    const makeDerivedHasher = comparator => jobs => {
      assert.ok(activeRun, 'Derived hashing is scoped to an active comparison attempt')
      assert.equal(activeRun.comparator, comparator, 'The selected catalog owns this hash backend')
      const spanArrays = [...jobs]
      activeRun.submissions.push({ jobs, spanArrays })
      activeRun.batchSizes.push(jobs.length)
      const result = activeRun.sampler.hashBatch(jobs, passedJobs => {
        assert.strictEqual(passedJobs, jobs, 'The exact submitted array reaches the CPU hash adapter')
        const group = activeRun.batchSizes.length - 1
        activeRun.trace.push({ kind: 'hash', group, jobs: passedJobs.length })
        activeRun.nodeHashCalls++
        const digests = digestJobs(passedJobs)
        activeRun.hashResults.push(digests)
        return digests
      })
      assert.strictEqual(result, activeRun.hashResults.at(-1), 'The hash adapter result is returned unchanged')
      return result
    }
    const catalogs = {
      'current-node': originalCatalog,
      'batched-node': new DerivedCatalog({ root: catalogRoot, legacyRoot, hashBatch: makeDerivedHasher('batched-node') }),
      'batched-native-four': new DerivedCatalog({ root: catalogRoot, legacyRoot, hashBatch: makeDerivedHasher('batched-native-four') }),
    }
    for (const [comparator, catalog] of Object.entries(catalogs)) {
      const originalRead = catalog.savedMenuSnapshot.bind(catalog)
      const originalIterate = catalog.iterateSavedMenuSnapshots.bind(catalog)
      catalog.iterateSavedMenuSnapshots = function* () {
        const run = activeRun
        assert.ok(run && run.comparator === comparator && !run.discovering && !run.discoveryFinished)
        run.discovering = true
        try {
          yield* originalIterate()
          // All three original generators authenticate during discovery; only full exhaustion begins the final phase.
          assert.strictEqual(activeRun, run)
          run.discoveryFinished = true
        } finally { run.discovering = false }
      }
      catalog.savedMenuSnapshot = function (id) {
        const run = activeRun
        assert.ok(run && run.comparator === comparator)
        if (!run.discoveryFinished) {
          assert.equal(run.discovering, true)
          assert.equal(id, expectedDiscoveryIds[run.discoveryReadCount])
          const value = originalRead(id)
          assert.equal(value === undefined, expectedDiscoveryAbsent[run.discoveryReadCount])
          run.discoveryReadCount++
          run.discoveryIds.push(id)
          return value
        }
        assert.equal(run.discovering, false)
        assert.equal(comparator, 'current-node', 'Derived final authentication must use the batch method')
        let sourceValue
        const value = run.sampler.currentSnapshot(id, requestedId => {
          assert.equal(requestedId, id)
          assert.equal(requestedId, expectedIds[run.currentReadCount])
          const group = Math.floor(run.currentReadCount / 8)
          run.trace.push({ kind: 'read', group, id: `fixture-id-${run.currentReadCount}` })
          run.currentReadCount++
          sourceValue = originalRead(requestedId)
          run.readResults.push(sourceValue)
          return sourceValue
        })
        assert.strictEqual(value, sourceValue, 'Current sampling returns the original opaque snapshot')
        return value
      }
      if (comparator === 'current-node') continue
      const originalBatchRead = catalog.savedMenuSnapshots.bind(catalog)
      catalog.savedMenuSnapshots = function (ids) {
        assert.ok(activeRun)
        assert.strictEqual(catalog, catalogs[activeRun.comparator])
        let sourceValue
        const value = activeRun.sampler.batchSnapshots(ids, receivedIds => {
          assert.strictEqual(receivedIds, ids, 'Batch sampling forwards the exact ID array')
          const group = activeRun.batchReadCount++
          activeRun.trace.push({ kind: 'read-batch', group, size: receivedIds.length })
          sourceValue = originalBatchRead(receivedIds)
          activeRun.readResults.push(sourceValue)
          return sourceValue
        })
        assert.strictEqual(value, sourceValue, 'Batch sampling returns the original outcome array')
        return value
      }
    }
    fixtureReceipt = captureRosterFixture(fixtureRoot)
    assert.ok(fixtureReceipt.totals.bytes <= 1024 * 1024, 'The public API fixture remains below 1 MiB')

    const runAttempt = async (comparator, injectFailure) => {
      const sentinel = injectFailure ? new Error(`${comparator} injected second-group sampling failure`) : undefined
      const counters = { ports: [], errors: [], calls: { open: 0, send: 0, tracking: 0, runtime: 0 } }
      const run = {
        comparator, counters, submissions: [], batchSizes: [], nodeHashCalls: 0, readResults: [], sampleEvents: [], clocks: [],
        hashResults: [], trace: [], currentReadCount: 0, batchReadCount: 0, activeGroup: 0, discoveryReadCount: 0,
        discoveryIds: [], discovering: false, discoveryFinished: false,
        finalMicrotaskQueued: false, finalMicrotaskRan: false, restorationSettled: false,
      }
      run.sampler = createSavedMenuComparisonSampler({
        comparator,
        ids: expectedIds,
        sample(event) {
          assert.ok(run.discoveryFinished && !run.discovering, 'Only final authentication is sampled')
          if (!run.finalMicrotaskQueued) {
            assert.deepEqual({ group: event.group, stage: event.stage }, { group: 0, stage: 'before-group' })
            run.finalMicrotaskQueued = true
            queueMicrotask(() => { run.finalMicrotaskRan = true })
          }
          assert.equal(run.finalMicrotaskRan, false, 'Sampling never yields within final authentication')
          run.activeGroup = event.group
          run.sampleEvents.push({ comparator: event.comparator, group: event.group, stage: event.stage })
          run.trace.push({ kind: 'sample', group: event.group, stage: event.stage })
          if (sentinel && event.group === 1 && event.stage === 'before-kernel') throw sentinel
        },
        now() {
          assert.equal(run.finalMicrotaskRan, false)
          const value = run.clocks.length; run.clocks.push(value); run.trace.push({ kind: 'clock', group: run.activeGroup, value }); return value
        },
      })
      const createMenus = comparator === 'current-node' ? createOriginalMenus : createDerivedMenus
      const menus = makeMenus(createMenus, catalogs[comparator], counters)
      openMenus.add(menus)
      activeRun = run
      let restored
      let failure
      try { restored = await menus.restore() } catch (error) { failure = error }
      finally {
        run.restorationSettled = true
        try { menus.close() } finally { openMenus.delete(menus); activeRun = undefined }
      }
      t.diagnostic(JSON.stringify({ event: 'small-sampling-attempt-returned', comparator, injectFailure,
        restored: restored ?? null, failure: failure instanceof Error ? { name: failure.name, message: failure.message, stack: failure.stack?.slice(0, 8192) } : failure ?? null,
        discoveryReadCount: run.discoveryReadCount, discoveryIds: run.discoveryIds,
        discoveryFinished: run.discoveryFinished, discovering: run.discovering,
        finalMicrotaskQueued: run.finalMicrotaskQueued, finalMicrotaskRan: run.finalMicrotaskRan,
        ports: counters.ports.length, uiErrors: counters.errors.map(error => error instanceof Error ? error.message : String(error)),
        sampler: run.sampler.snapshot(),
      }))
      assert.equal(run.finalMicrotaskQueued, true)
      assert.equal(run.finalMicrotaskRan, true, 'The queued observation does run after restoration settles')
      assert.deepEqual(counters.errors, [], `${comparator} does not report restore errors to the UI`)
      assert.deepEqual(counters.calls, { open: 0, send: 0, tracking: 0, runtime: 0 })
      assert.equal(run.discoveryReadCount, expectedDiscoveryIds.length, 'Every comparator retains all original unsampled discovery reads')
      assert.deepEqual(run.discoveryIds, expectedDiscoveryIds)
      assert.ok(run.discoveryFinished && !run.discovering)
      if (injectFailure) {
        assert.strictEqual(failure, sentinel, `${comparator} preserves the injected error`)
        assert.equal(restored, undefined)
        assert.equal(counters.ports.length, 0, 'No controller is published after a later authentication failure')
        assert.equal(run.sampler.snapshot().failed, true)
        const incomplete = (() => { try { run.sampler.assertComplete() } catch (error) { return error } })()
        assert.strictEqual(incomplete, sentinel)
        assert.deepEqual(run.sampleEvents.map(({ group, stage }) => ({ group, stage })), [
          { group: 0, stage: 'before-group' }, { group: 0, stage: 'before-kernel' },
          { group: 0, stage: 'after-kernel' }, { group: 0, stage: 'after-group' },
          { group: 1, stage: 'before-group' }, { group: 1, stage: 'before-kernel' },
          { group: 1, stage: 'after-group' },
        ])
        assert.deepEqual(run.trace, expectedSamplingTrace(comparator, true))
        assert.equal(run.nodeHashCalls, comparator === 'current-node' ? 0 : 1)
        assert.equal(run.batchSizes.length, comparator === 'current-node' ? 0 : 2)
        if (comparator !== 'current-node') assert.deepEqual(run.batchSizes, [8, 1])
      } else {
        assert.equal(failure, undefined, `${comparator} restore succeeds`)
        assert.equal(restored, true)
        assert.equal(run.sampler.assertComplete(), undefined)
        const sampling = run.sampler.snapshot()
        assert.equal(sampling.failed, false)
        assert.equal(sampling.completedIds, 9)
        assert.equal(sampling.completedGroups, 2)
        assert.equal(sampling.kernelCalls, 2)
        assert.deepEqual(sampling.kernelMs, [1, 1])
        assert.equal(sampling.trace.length, 8)
        assert.deepEqual(run.sampleEvents.map(({ group, stage }) => ({ group, stage })), [
          { group: 0, stage: 'before-group' }, { group: 0, stage: 'before-kernel' },
          { group: 0, stage: 'after-kernel' }, { group: 0, stage: 'after-group' },
          { group: 1, stage: 'before-group' }, { group: 1, stage: 'before-kernel' },
          { group: 1, stage: 'after-kernel' }, { group: 1, stage: 'after-group' },
        ])
        assert.deepEqual(run.trace, expectedSamplingTrace(comparator, false))
        assert.deepEqual(run.clocks, [0, 1, 2, 3])
        assert.equal(counters.ports.length, 9)
        assert.ok(counters.ports.every(port => port.closes === 1))
      }
      if (comparator === 'current-node') {
        assert.equal(run.readResults.length, injectFailure ? 8 : 9)
      }
      else {
        assert.equal(run.readResults.length, 2)
        assert.equal(run.nodeHashCalls, injectFailure ? 1 : 2)
        assert.deepEqual(run.batchSizes, [8, 1])
        for (const submission of run.submissions) {
          assert.equal(submission.jobs.length, 0, 'Private emitter clears the submitted outer jobs array')
          assert.ok(submission.spanArrays.every(spans => spans.length === 0), 'Private emitter clears each captured span array')
        }
      }
      const value = { comparator, injectFailure, sentinel, counters, run }
      attempts.push(value)
      return value
    }
    const successes = []
    const failures = []
    for (const comparator of comparatorNames) {
      successes.push(await runAttempt(comparator, false))
      failures.push(await runAttempt(comparator, true))
    }

    const expectedTitles = Array.from({ length: 9 }, (_, index) => `Saved Button ${String(index).padStart(3, '0')}`).sort()
    const generations = new Set()
    let baselineContent
    for (const success of successes) {
      const snapshots = success.counters.ports.map(port => port.snapshots.at(-1))
      assert.deepEqual(snapshots.map(snapshot => snapshot?.title).sort(), expectedTitles)
      const content = snapshots.map(({ generation, ...snapshot }) => snapshot)
      if (baselineContent) assert.deepEqual(content, baselineContent)
      else baselineContent = content
      for (const snapshot of snapshots) {
        assert.match(snapshot.generation, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u)
        assert.equal(generations.has(snapshot.generation), false)
        generations.add(snapshot.generation)
      }
    }
    assert.equal(generations.size, 27)
    assert.equal(successes.reduce((sum, item) => sum + item.counters.ports.filter(port => port.closes === 1).length, 0), 27)
    assert.equal(failures.reduce((sum, item) => sum + item.counters.ports.length, 0), 0)
    assert.equal(attempts.length, 6)
    t.diagnostic(JSON.stringify({
      event: 'small-public-sampling-contract', attempts: attempts.length, successes: successes.length,
      intentionalFailures: failures.length, controllersClosed: 27, distinctGenerations: generations.size,
      nativeAddonLoaded: false, performanceMeasured: false, fixtureBytes: fixtureReceipt.totals.bytes,
    }))
  } finally {
    for (const menus of openMenus) menus.close()
    openMenus.clear()
    if (fixtureReceipt) {
      assert.deepEqual(captureRosterFixture(fixtureRoot), fixtureReceipt, 'Fixture bytes and identities remain unchanged through all restores')
      const cleanup = removeRosterFixture(fixtureRoot, fixtureReceipt)
      assert.equal(cleanup.removed, true)
      t.diagnostic(JSON.stringify({ event: 'small-sampling-fixture-cleanup', removed: cleanup.removed, bytes: fixtureReceipt.totals.bytes }))
    } else if (creationAttempted) {
      t.diagnostic(JSON.stringify({ event: 'small-sampling-fixture-preserved', root: fixtureRoot, creationAcknowledged, creatorIdentity: creatorIdentity ?? null, completeReceipt: false }))
    }
  }
})
