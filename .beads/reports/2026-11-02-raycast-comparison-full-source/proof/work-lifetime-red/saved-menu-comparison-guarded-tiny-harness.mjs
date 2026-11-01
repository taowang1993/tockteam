import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { types } from 'node:util'
import { createSnapshotPromiseObserver } from './saved-menu-snapshot-port-promises.mjs'
import fs, * as fsNamespace from 'node:fs'
import promises, * as promiseNamespace from 'node:fs/promises'
import { isAbsolute, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createSavedMenuComparisonHarness } from './saved-menu-comparison-harness.mjs'
import { installFixtureMutationWitness } from './saved-menu-fixture-mutation-witness.mjs'
import { emitVariant } from './saved-menu-batch-variant.mjs'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const repo = '/Users/taowang/projects/tockteam'
const comparators = ['current-node', 'batched-node', 'batched-native-four']
const syncNames = ['mkdirSync', 'chmodSync', 'openSync', 'fchmodSync', 'writeFileSync', 'fsyncSync', 'closeSync',
  'renameSync', 'unlinkSync', 'rmdirSync', 'rmSync', 'lstatSync', 'fstatSync', 'realpathSync', 'readdirSync', 'readSync']
const promiseNames = ['mkdir', 'open', 'rename', 'chmod', 'rm']
const originalSync = Object.fromEntries(syncNames.map(name => [name, Object.getOwnPropertyDescriptor(fs, name)]))
const originalPromises = Object.fromEntries(promiseNames.map(name => [name, Object.getOwnPropertyDescriptor(promises, name)]))
const native = Object.freeze({ mkdir: fs.mkdirSync, stat: fs.lstatSync, realpath: fs.realpathSync, names: fs.readdirSync })
const button = title => ({ type: 'root', props: {}, children: [{ type: 'raycast-menu-bar',
  props: { title, tooltip: 'Saved ' + title, icon: 'Circle' }, children: [] }] })
function pin(path) {
  const stat = native.stat(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(native.realpath(path), path); assert.equal(stat.uid, process.getuid()); assert.equal(stat.mode & 0o777, 0o700)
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

const unsupportedControlPrototypes = [Object.getPrototypeOf(async function () {}), Object.getPrototypeOf(function* () {}), Object.getPrototypeOf(async function* () {})]
function captureComparisonControls(value) {
  if (!value || typeof value !== 'object' || types.isProxy(value) ||
      ![null, Object.prototype].includes(Object.getPrototypeOf(value))) throw new TypeError('Guarded tiny controls require plain own data')
  const names = ['sample', 'now', 'ensureCurrent'], descriptors = Object.getOwnPropertyDescriptors(value), keys = Reflect.ownKeys(descriptors)
  if (keys.length !== names.length || keys.some(key => !names.includes(key))) throw new TypeError('Unexpected guarded tiny control fields')
  return Object.freeze(Object.fromEntries(names.map(name => {
    const descriptor = descriptors[name], fn = descriptor?.value
    if (!descriptor || !Object.hasOwn(descriptor, 'value') || typeof fn !== 'function' || types.isProxy(fn) ||
        types.isAsyncFunction(fn) || types.isGeneratorFunction(fn) || unsupportedControlPrototypes.includes(Object.getPrototypeOf(fn))) {
      throw new TypeError('Guarded tiny controls require own synchronous functions')
    }
    return [name, fn]
  })))
}

/** Pure adapter for trusted control ports; the fixture owns the active-work predicate and cleanup. */
export function createGuardedTinyControlPorts(comparisonControls, canCall) {
  const controls = captureComparisonControls(comparisonControls)
  if (typeof canCall !== 'function' || types.isProxy(canCall) || types.isAsyncFunction(canCall) ||
      types.isGeneratorFunction(canCall) || unsupportedControlPrototypes.includes(Object.getPrototypeOf(canCall))) {
    throw new TypeError('A synchronous active-work predicate is required')
  }
  const promises = createSnapshotPromiseObserver(), calls = { sample: 0, now: 0, ensureCurrent: 0 }
  const invoke = (name, args) => {
    const active = canCall()
    if (promises.observe(active) !== 'not-a-promise' || typeof active !== 'boolean') throw new TypeError('The active-work predicate must return a boolean synchronously')
    if (!active) throw new Error('Guarded tiny controls require active owned work')
    calls[name]++
    const value = Reflect.apply(controls[name], comparisonControls, args)
    if (promises.observe(value) !== 'not-a-promise') throw new TypeError('Guarded tiny controls must finish synchronously')
    if (name === 'now') {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new TypeError('A guarded tiny clock must return a finite nonnegative number')
      return value
    }
    if (value !== undefined) throw new TypeError('Guarded tiny sample and currentness ports must return undefined')
    return undefined
  }
  return Object.freeze({
    sample: event => invoke('sample', [event]),
    now: () => invoke('now', []),
    ensureCurrent: () => invoke('ensureCurrent', []),
    snapshot: () => Object.freeze({ calls: Object.freeze({ ...calls }), rejection: promises.snapshot() }),
  })
}

/** Private nine-button public-API fixture with injected work controls and fixed synthetic observer/native hash ports. */
export function createTinySavedMenuHarness({ parentDirectory, comparisonControls }) {
  const controlPorts = createGuardedTinyControlPorts(comparisonControls, () => workActive && !disposeAttempted)
  assert.ok(isAbsolute(parentDirectory) && resolve(parentDirectory) === parentDirectory)
  const root = join(parentDirectory, 'tockteam-user-raycast-roster-' + randomUUID() + '.noindex')
  let parentPin, owner, witness, receipt, harness, originalCatalog, descriptors, parity
  let attempted = false, acknowledged = false, setupStarted = false, ready = false, sealed = false, workActive = false
  let disposed = false, disposeAttempted = false, disposeFailed = false, disposeFailure, removed = false, removedBytes = 0
  let sampleCalls = 0, clockReads = 0, measureCalls = 0
  const openMenus = new Set(), runs = [], nativePortRows = []
  const ensureCurrent = () => {
    assert.deepEqual(pin(parentDirectory), parentPin); assert.deepEqual(pin(root), owner)
    // Cleanup retains identity checks while bypassing failed work-admission policy.
    if (workActive && !disposeAttempted) controlPorts.ensureCurrent()
  }
  const captureKnown = () => {
    ensureCurrent()
    const state = witness.snapshot()
    assert.equal(state.failed, false); assert.equal(state.openDescriptors, 0); assert.equal(state.openFileHandles, 0); assert.equal(state.pendingOperations, 0)
    const known = witness.fixtureIO.captureRosterFixture(root)
    assert.deepEqual(captureRosterFixture(root), known)
    receipt = known
    assert.ok(known.totals.bytes <= 1024 * 1024); assert.equal(known.totals.symlinks, 0)
    return known
  }
  const withWork = async operation => {
    if (workActive || disposeAttempted) throw new Error('Tiny harness work is active or disposal has started')
    workActive = true
    try { return await operation() } finally { workActive = false }
  }
  const observeCatalog = catalog => {
    const read = catalog.savedMenuSnapshot.bind(catalog)
    catalog.savedMenuSnapshot = id => { runs.at(-1).singles.push(id); return read(id) }
    if (typeof catalog.savedMenuSnapshots === 'function') {
      const batch = catalog.savedMenuSnapshots.bind(catalog)
      catalog.savedMenuSnapshots = ids => { runs.at(-1).batches.push([...ids]); return batch(ids) }
    }
    return catalog
  }
  const observeMenus = createMenus => options => {
    const counters = { ports: [], errors: [], runtimeCalls: 0, singles: [], batches: [] }
    const menus = createMenus({ ...options,
      createNative() {
        const port = options.createNative(), observed = { snapshots: [], closes: 0 }
        counters.ports.push(observed)
        return { update(value) { observed.snapshots.push(JSON.parse(value)); return port.update(value) },
          close() { observed.closes++; return port.close() } }
      },
      open(...args) { counters.runtimeCalls++; return options.open(...args) },
      send(...args) { counters.runtimeCalls++; return options.send(...args) },
      onTracking(...args) { counters.runtimeCalls++; return options.onTracking(...args) },
      onError(error) { counters.errors.push(error); return options.onError(error) },
    })
    const close = menus.close.bind(menus)
    menus.close = (...args) => { const value = close(...args); openMenus.delete(menus); return value }
    openMenus.add(menus); runs.push(counters)
    return menus
  }
  const digestJobs = (jobs, threads) => {
    assert.equal(threads, 4)
    const digests = jobs.map(spans => { const hash = createHash('sha256'); for (const span of spans) hash.update(span); return hash.digest('hex') })
    const buffers = new Set(); let spanBytes = 0
    for (const spans of jobs) for (const span of spans) { spanBytes += span.byteLength; buffers.add(span.buffer) }
    const backingBytes = [...buffers].reduce((sum, buffer) => sum + buffer.byteLength, 0)
    const stats = { digests, threadsStarted: 4, threadsJoined: 4, peakActive: Math.min(4, Math.max(1, jobs.length)),
      pendingThreads: 0, spanBytes, backingBytes }
    nativePortRows.push(structuredClone({ jobCount: jobs.length, ...stats }))
    return stats
  }
  return Object.freeze({
    async setup() {
      assert.equal(setupStarted, false); assert.equal(disposeAttempted, false); setupStarted = true
      return await withWork(async () => {
        parentPin = pin(parentDirectory); assert.deepEqual(native.names(parentDirectory), [])
        assert.throws(() => native.stat(root), { code: 'ENOENT' })
        attempted = true; native.mkdir(root, { mode: 0o700 }); acknowledged = true; owner = pin(root)
        receipt = captureRosterFixture(root); assert.deepEqual(receipt.totals, { files: 0, directories: 1, bytes: 0, symlinks: 0 })
        witness = installFixtureMutationWitness({ root, rootIdentity: owner, ensureCurrent })
        const io = witness.fixtureIO, sourceDirectory = join(root, 'private-src')
        io.mkdirSync(sourceDirectory, { mode: 0o700 }); captureKnown()
        const { UserRaycastInstallCatalog: OriginalCatalog } = await import(pathToFileURL(join(repo, 'src/user-raycast-catalog.ts')).href)
        const { createUserRaycastDesktopMenus: createOriginalMenus } = await import(pathToFileURL(join(repo, 'src/user-raycast-desktop-menus.ts')).href)
        const { fileIconPNG } = await import(pathToFileURL(join(repo, 'tests/fixtures/user-raycast-file-icon.ts')).href)
        const icon = Buffer.from(fileIconPNG.slice(fileIconPNG.indexOf(',') + 1), 'base64')
        const catalogRoot = join(root, 'catalog'), legacyRoot = join(root, 'legacy')
        originalCatalog = new OriginalCatalog({ root: catalogRoot, legacyRoot }); captureKnown()
        for (let index = 0; index < 9; index++) {
          const suffix = String(index).padStart(3, '0'), extensionId = 'harness-fixture-' + suffix, source = join(root, 'source-' + suffix)
          io.mkdirSync(source, { mode: 0o700 })
          io.writeFileSync(join(source, 'package.json'), JSON.stringify({ name: extensionId, author: 'Harness Fixture Owner ' + suffix,
            title: 'Harness Fixture ' + suffix, version: '1.0.0', commands: [{ name: 'menu', mode: 'menu-bar',
              arguments: [{ name: 'query', type: 'text', required: true }] }] }), { flag: 'wx', mode: 0o600 })
          io.writeFileSync(join(source, 'menu.js'), "throw Error('Synthetic command body must never execute')", { flag: 'wx', mode: 0o600 })
          io.writeFileSync(join(source, 'icon.png'), icon, { flag: 'wx', mode: 0o600 }); captureKnown()
          const candidate = await originalCatalog.prepare(source, 'menu'); captureKnown()
          const applied = await originalCatalog.approve(candidate.digest); captureKnown()
          applied.install.enable(); captureKnown()
          const launch = { arguments: { query: 'Saved query ' + suffix } }
          applied.install.activateMenu('menu', launch, candidate.digest); captureKnown()
          applied.install.updateMenuButton(extensionId, 'menu', candidate.digest, launch, button('Saved Button ' + suffix)); captureKnown()
        }
        const expectedDiscovery = [], discoveryRead = originalCatalog.savedMenuSnapshot.bind(originalCatalog)
        assert.equal(Object.getOwnPropertyDescriptor(originalCatalog, 'savedMenuSnapshot'), undefined)
        const observeDiscovery = id => { const value = discoveryRead(id); expectedDiscovery.push({ id, absent: value === undefined }); return value }
        Object.defineProperty(originalCatalog, 'savedMenuSnapshot', { value: observeDiscovery, configurable: true, writable: true })
        let discovered
        try { discovered = [...originalCatalog.iterateSavedMenuSnapshots()] }
        finally { assert.strictEqual(originalCatalog.savedMenuSnapshot, observeDiscovery); delete originalCatalog.savedMenuSnapshot }
        assert.equal(discovered.length, 9); assert.ok(discovered.every(item => item.snapshot?.enabled && !item.snapshot.error))
        const expectedIds = discovered.filter(item => item.snapshot.enabled && item.snapshot.candidate.extensionId !== 'color-picker' &&
          item.snapshot.records.some(record => record.button)).map(item => item.id)
        assert.equal(expectedIds.length, 9); assert.equal(new Set(expectedIds).size, 9)
        assert.deepEqual(expectedDiscovery, [{ id: 'legacy', absent: true }, ...expectedIds.map(id => ({ id, absent: false }))])
        assert.ok(discovered.every(item => item.snapshot.records.filter(record => record.button).length === 1))
        const variant = emitVariant({ repoRoot: repo, directory: sourceDirectory }); captureKnown()
        assert.equal(variant.directory, sourceDirectory); assert.equal(variant.files.length, 3)
        const { UserRaycastInstallCatalog: DerivedCatalog } = await import(pathToFileURL(join(sourceDirectory, 'user-raycast-catalog.ts')).href)
        const { createUserRaycastDesktopMenus: createDerivedMenus } = await import(pathToFileURL(join(sourceDirectory, 'user-raycast-desktop-menus.ts')).href)
        observeCatalog(originalCatalog)
        descriptors = { read: Object.getOwnPropertyDescriptor(originalCatalog, 'savedMenuSnapshot'),
          iterate: Object.getOwnPropertyDescriptor(originalCatalog, 'iterateSavedMenuSnapshots') }
        harness = createSavedMenuComparisonHarness({ originalCatalog,
          createDerivedCatalog: ({ hashBatch }) => observeCatalog(new DerivedCatalog({ root: catalogRoot, legacyRoot, hashBatch })),
          createOriginalMenus: observeMenus(createOriginalMenus), createDerivedMenus: observeMenus(createDerivedMenus),
          expectedIds, expectedDiscovery,
          sample(event) { sampleCalls++; assert.ok(comparators.includes(event.comparator)); controlPorts.sample(event); return undefined },
          now() { clockReads++; return controlPorts.now() },
          measure: async call => { measureCalls++; return { value: await call(), wallMs: 7, maxEventLoopGapMs: 9, initialTimerLatenessMs: 9 } },
          ensureCurrent, digestJobs })
        captureKnown()
        const sealedReceipt = witness.sealAndRestore(receipt)
        assert.strictEqual(sealedReceipt.fixtureSnapshot, receipt); assert.equal(sealedReceipt.witness.restored, true)
        sealed = true; bindingsRestored(); ensureCurrent()
        assert.deepEqual(captureRosterFixture(root), receipt)
        ready = true
      })
    },
    async runParity() {
      assert.equal(ready, true); assert.equal(disposeAttempted, false)
      return await withWork(async () => {
        parity = await harness.runParity()
        assert.equal(parity.length, 3); assert.deepEqual(parity.map(row => row.comparator), comparators)
        assert.ok(parity.every(row => row.row === null))
        return parity
      })
    },
    async runCase(event) {
      assert.equal(ready, true); assert.equal(disposeAttempted, false)
      return await withWork(() => harness.runCase(event))
    },
    async dispose() {
      if (workActive) throw new Error('Cannot dispose the tiny harness while work is active')
      if (disposed) return Object.freeze({ root, removed, bytes: removedBytes })
      if (disposeAttempted) { if (disposeFailed) throw disposeFailure; throw new Error('Tiny harness disposal is already in progress') }
      disposeAttempted = true
      const errors = []
      let drained = !witness, restored = !witness, bindings = false, harnessDisposed = !harness
      if (harness) {
        try { harness.dispose(); assert.equal(harness.snapshot().disposed, true); harnessDisposed = true
          assert.deepEqual(Object.getOwnPropertyDescriptor(originalCatalog, 'savedMenuSnapshot'), descriptors.read)
          assert.deepEqual(Object.getOwnPropertyDescriptor(originalCatalog, 'iterateSavedMenuSnapshots'), descriptors.iterate)
        } catch (error) { errors.push(error) }
      }
      for (const menus of [...openMenus]) { try { menus.close() } catch (error) { errors.push(error) } }
      if (witness) {
        try { await witness.drain(); drained = true } catch (error) { errors.push(error) }
        try {
          const state = witness.snapshot()
          assert.equal(state.openDescriptors, 0); assert.equal(state.openFileHandles, 0); assert.equal(state.pendingOperations, 0)
          assert.equal(witness.restore(), true); assert.equal(witness.snapshot().restored, true); restored = true
        } catch (error) { errors.push(error) }
      }
      try { bindingsRestored(); bindings = true } catch (error) { errors.push(error) }
      if (acknowledged && receipt && drained && restored && bindings && harnessDisposed && openMenus.size === 0) {
        try {
          ensureCurrent(); assert.deepEqual(captureRosterFixture(root), receipt, 'Cleanup requires the already issued complete known receipt')
          const cleanup = removeRosterFixture(root, receipt)
          assert.equal(cleanup.removed, true); assert.equal(cleanup.verifiedIdentity, true); assert.equal(cleanup.verifiedContents, true)
          assert.throws(() => native.stat(root), { code: 'ENOENT' }); removed = true; removedBytes = receipt.totals.bytes
          assert.deepEqual(pin(parentDirectory), parentPin); assert.deepEqual(native.names(parentDirectory), [])
        } catch (error) { errors.push(error) }
      } else if (attempted) errors.push(new Error('Tiny harness fixture preserved because ownership or quiescence is unconfirmed'))
      if (errors.length) {
        disposeFailed = true
        disposeFailure = errors.length === 1 ? errors[0] : new AggregateError(errors, 'Tiny harness disposal failed', { cause: errors[0] })
        throw disposeFailure
      }
      disposed = true
      return Object.freeze({ root, removed, bytes: removedBytes })
    },
    contract() {
      assert.equal(ready, true); assert.equal(sealed, true); assert.equal(disposed, true); assert.equal(removed, true)
      const state = harness.snapshot()
      assert.equal(state.failed, false); assert.equal(state.parityComplete, true); assert.equal(state.timedCases, 9)
      assert.equal(state.startedCases, 12); assert.equal(state.results.length, 12); assert.equal(state.disposed, true)
      assert.equal(runs.length, 12); assert.equal(sampleCalls, 96); assert.equal(clockReads, 48); assert.equal(measureCalls, 9)
      assert.equal(nativePortRows.length, 8); assert.equal(openMenus.size, 0)
      assert.equal(controlPorts.snapshot().calls.sample, sampleCalls); assert.equal(controlPorts.snapshot().calls.now, clockReads); assert.ok(controlPorts.snapshot().calls.ensureCurrent > 0)
      const generations = new Set(); let firstPayloads
      for (const run of runs) {
        assert.deepEqual(run.errors, []); assert.equal(run.runtimeCalls, 0); assert.equal(run.ports.length, 9)
        assert.ok(run.ports.every(port => port.closes === 1))
        assert.deepEqual(run.ports.map(port => port.snapshots.at(-1)?.title).sort(),
          Array.from({ length: 9 }, (_, index) => 'Saved Button ' + String(index).padStart(3, '0')).sort())
        const payloads = run.ports.map(port => {
          const { generation, ...payload } = port.snapshots.at(-1)
          assert.match(generation, /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/u)
          assert.equal(generations.has(generation), false); generations.add(generation)
          return payload
        })
        if (firstPayloads) assert.deepEqual(payloads, firstPayloads); else firstPayloads = payloads
      }
      assert.equal(generations.size, 108)
      return Object.freeze({ parityCases: parity.length, timedCases: state.timedCases, restores: state.results.length,
        simulatedControllersClosed: runs.reduce((sum, run) => sum + run.ports.filter(port => port.closes === 1).length, 0),
        sampleEvents: sampleCalls, injectedClockReads: clockReads, fakeNativeCalls: nativePortRows.length,
        controlCalls: controlPorts.snapshot().calls, controlPromiseRejectionObserved: controlPorts.snapshot().rejection.observed,
        harnessDisposed: state.disposed, fixtureRemoved: removed, nativeAddonLoaded: false,
        clockSource: 'caller control', resourceSource: 'caller control', observerUsesFixedSyntheticValues: true, performanceMeasured: false })
    },
    snapshot: () => Object.freeze({ root, attempted, acknowledged, ready, sealed, workActive, disposed, removed, removedBytes,
      completePriorReceipt: Boolean(receipt), witness: witness ? witness.snapshot() : null, openMenus: openMenus.size,
      controlCalls: controlPorts.snapshot().calls, controlPromiseRejection: controlPorts.snapshot().rejection }),
  })
}
