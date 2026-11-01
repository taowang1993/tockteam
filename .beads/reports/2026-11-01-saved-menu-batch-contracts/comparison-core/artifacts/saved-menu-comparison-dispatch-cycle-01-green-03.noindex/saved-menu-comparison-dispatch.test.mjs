import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { chmodSync, lstatSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { runSavedMenuComparisonCases } from './saved-menu-comparison-dispatch.mjs'
import { emitVariant } from './saved-menu-batch-variant.mjs'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const repoRoot = '/Users/taowang/projects/tockteam'
const workBase = fileURLToPath(new URL('.', import.meta.url))
const comparatorNames = ['current-node', 'batched-node', 'batched-native-four']
const button = title => ({ type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props: { title, tooltip: `Saved ${title}`, icon: 'Circle' }, children: [] }] })

function makeHashBackend(counter) {
  return jobs => {
    counter.batchSizes.push(jobs.length)
    const digests = jobs.map(spans => {
      const hash = createHash('sha256')
      for (const span of spans) hash.update(span)
      return hash.digest('hex')
    })
    counter.digestCounts.push(digests.length)
    return digests
  }
}

test('dispatch runs three real saved-menu restores in the prescribed rotating order', async t => {
  const fixtureRoot = join(workBase, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  const privateSourceRoot = join(fixtureRoot, 'private-src')

  let fixtureReceipt
  let creationAttempted = false
  let creationAcknowledged = false
  let creatorIdentity
  const openMenus = new Set()
  const caseValues = []
  let checkpointPending = false
  const phaseCounters = {
    'batched-node': { batchSizes: [], digestCounts: [] },
    'batched-native-four': { batchSizes: [], digestCounts: [] },
  }
  let baselineRestoredButtons = 0
  const expectedTitles = Array.from({ length: 9 }, (_, index) => `Saved Button ${String(index).padStart(3, '0')}`).sort()

  const makeMenus = (createMenus, catalog, counters) => createMenus({
    catalog,
    createNative: () => {
      const port = { snapshots: [], closes: 0 }
      counters.ports.push(port)
      return {
        update: value => port.snapshots.push(JSON.parse(value)),
        close: () => { port.closes++ },
      }
    },
    icon: bytes => bytes,
    open: () => { counters.calls.open++; counters.calls.runtime++; throw Error('Saved menu dispatch must not open a command') },
    send: () => { counters.calls.send++; counters.calls.runtime++; throw Error('Saved menu dispatch must not send to a command') },
    onTracking: () => { counters.calls.tracking++ },
    onError: error => { counters.errors.push(error instanceof Error ? error.message : String(error)) },
  })

  try {
    t.diagnostic(JSON.stringify({ event: 'small-fixture-planned', root: fixtureRoot }))
    creationAttempted = true
    mkdirSync(fixtureRoot, { mode: 0o700 })
    creationAcknowledged = true
    chmodSync(fixtureRoot, 0o700)
    const stat = lstatSync(fixtureRoot)
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700)
    assert.equal(realpathSync(fixtureRoot), fixtureRoot)
    creatorIdentity = { path: fixtureRoot, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
    t.diagnostic(JSON.stringify({ event: 'small-fixture-created', creatorIdentity }))
    mkdirSync(privateSourceRoot, { mode: 0o700 })
    chmodSync(privateSourceRoot, 0o700)
    const { UserRaycastInstallCatalog: OriginalCatalog } = await import(pathToFileURL(join(repoRoot, 'src/user-raycast-catalog.ts')).href)
    const { createUserRaycastDesktopMenus: createOriginalMenus } = await import(pathToFileURL(join(repoRoot, 'src/user-raycast-desktop-menus.ts')).href)
    const { fileIconPNG } = await import(pathToFileURL(join(repoRoot, 'tests/fixtures/user-raycast-file-icon.ts')).href)
    const icon = Buffer.from(fileIconPNG.slice(fileIconPNG.indexOf(',') + 1), 'base64')
    const catalogRoot = join(fixtureRoot, 'catalog')
    const legacyRoot = join(fixtureRoot, 'legacy')
    const originalCatalog = new OriginalCatalog({ root: catalogRoot, legacyRoot })

    for (let index = 0; index < 9; index++) {
      const suffix = String(index).padStart(3, '0')
      const extensionId = `comparison-fixture-${suffix}`
      const owner = `Comparison Fixture Owner ${suffix}`
      const title = `Comparison Fixture ${suffix}`
      const command = 'menu'
      const source = join(fixtureRoot, `source-${suffix}`)
      mkdirSync(source, { mode: 0o700 })
      chmodSync(source, 0o700)
      const manifest = {
        name: extensionId,
        author: owner,
        title,
        version: '1.0.0',
        commands: [{ name: command, mode: 'menu-bar', arguments: [{ name: 'query', type: 'text', required: true }] }],
      }
      const commandBody = "throw Error('Synthetic command body must never execute')"
      writeFileSync(join(source, 'package.json'), JSON.stringify(manifest), { flag: 'wx', mode: 0o600 })
      writeFileSync(join(source, `${command}.js`), commandBody, { flag: 'wx', mode: 0o600 })
      writeFileSync(join(source, 'icon.png'), icon, { flag: 'wx', mode: 0o600 })

      const candidate = await originalCatalog.prepare(source, command)
      const applied = await originalCatalog.approve(candidate.digest)
      applied.install.enable()
      const launch = { arguments: { query: `Saved query ${suffix}` } }
      applied.install.activateMenu(command, launch, candidate.digest)
      applied.install.updateMenuButton(extensionId, command, candidate.digest, launch, button(`Saved Button ${suffix}`))
    }

    const variant = await emitVariant({ repoRoot, directory: privateSourceRoot })
    assert.equal(variant.directory, privateSourceRoot)
    assert.equal(variant.files.length, 3)

    const { UserRaycastInstallCatalog: DerivedCatalog } = await import(pathToFileURL(join(variant.directory, 'user-raycast-catalog.ts')).href)
    const { createUserRaycastDesktopMenus: createDerivedMenus } = await import(pathToFileURL(join(variant.directory, 'user-raycast-desktop-menus.ts')).href)
    const batchCounters = {
      'batched-node': phaseCounters['batched-node'],
      'batched-native-four': phaseCounters['batched-native-four'],
    }
    const catalogs = {
      'current-node': originalCatalog,
      'batched-node': new DerivedCatalog({ root: catalogRoot, legacyRoot, hashBatch: makeHashBackend(batchCounters['batched-node']) }),
      'batched-native-four': new DerivedCatalog({ root: catalogRoot, legacyRoot, hashBatch: makeHashBackend(batchCounters['batched-native-four']) }),
    }

    // Seal exact fixture identity and bytes after all known setup writes and before restore begins.
    fixtureReceipt = captureRosterFixture(fixtureRoot)
    assert.ok(fixtureReceipt.totals.bytes <= 1024 * 1024, 'The inert dispatch fixture must remain below 1 MiB')

    const dispatchEvents = []
    const runSavedCase = async ({ round, comparator }) => {
      assert.equal(checkpointPending, false, 'Each case waits for its preceding metadata checkpoint')
      const counters = { ports: [], errors: [], calls: { open: 0, send: 0, tracking: 0, runtime: 0 } }
      if (comparator !== 'current-node') {
        batchCounters[comparator].batchSizes.length = 0
        batchCounters[comparator].digestCounts.length = 0
      }
      const menuFactory = comparator === 'current-node' ? createOriginalMenus : createDerivedMenus
      const catalog = catalogs[comparator]
      const menus = makeMenus(menuFactory, catalog, counters)
      openMenus.add(menus)
      let restored = false
      try {
        restored = await menus.restore()
      } finally {
        try { menus.close() } finally { openMenus.delete(menus) }
      }
      assert.equal(restored, true, `${comparator} round ${round} restore`)
      assert.deepEqual(counters.errors, [], `${comparator} round ${round} reported errors`)
      assert.equal(counters.ports.length, 9, `${comparator} round ${round} creates nine controllers`)
      assert.ok(counters.ports.every(port => port.closes === 1), `${comparator} round ${round} closes every controller once`)
      const snapshots = counters.ports.map(port => port.snapshots.at(-1))
      const titles = snapshots.map(snapshot => snapshot?.title).sort()
      assert.deepEqual(titles, expectedTitles, `${comparator} round ${round} restores the exact nine saved buttons`)
      assert.deepEqual(counters.calls, { open: 0, send: 0, tracking: 0, runtime: 0 })

      const batchSizes = comparator === 'current-node' ? [] : [...batchCounters[comparator].batchSizes]
      const digestCount = comparator === 'current-node' ? 0 : batchCounters[comparator].digestCounts.reduce((sum, count) => sum + count, 0)
      if (comparator !== 'current-node') assert.deepEqual(batchSizes, [8, 1], `${comparator} uses one eight-item and one one-item batch`)
      const value = {
        titles,
        snapshots,
        controllerCount: counters.ports.length,
        controllersClosedOnce: counters.ports.filter(port => port.closes === 1).length,
        calls: { ...counters.calls },
        hashBatchSizes: batchSizes,
        digestCount,
      }
      caseValues.push({ round, comparator, value })
      if (comparator === 'current-node') baselineRestoredButtons += titles.length
      return value
    }

    const result = await runSavedMenuComparisonCases({
      runCase: runSavedCase,
      onCase: event => new Promise(resolve => {
        assert.equal(checkpointPending, false, 'Metadata checkpoints do not overlap')
        checkpointPending = true
        queueMicrotask(() => {
          dispatchEvents.push({ ...event })
          checkpointPending = false
          resolve()
        })
      }),
    })
    assert.equal(checkpointPending, false, 'Dispatch waits for the final metadata checkpoint')
    const expectedCases = Array.from({ length: 3 }, (_, round) => Array.from({ length: 3 }, (_, order) => ({
      round,
      comparator: comparatorNames[(round + order) % 3],
    }))).flat()
    assert.equal(Object.isFrozen(result), true)
    assert.equal(result.length, 9)
    assert.deepEqual(result.map(({ round, comparator }) => ({ round, comparator })), expectedCases)
    assert.ok(result.every(Object.isFrozen), 'Each dispatch result row is frozen')
    assert.deepEqual(result.map(row => Object.keys(row).sort()), Array(9).fill(['comparator', 'round', 'value']))
    for (let index = 0; index < result.length; index++) assert.strictEqual(result[index].value, caseValues[index].value)

    const expectedEvents = expectedCases.flatMap(({ round, comparator }) => [
      { stage: 'before-case', round, comparator },
      { stage: 'after-case', round, comparator },
    ])
    assert.deepEqual(dispatchEvents, expectedEvents)
    assert.deepEqual(result.map(row => row.value.titles), Array(9).fill(expectedTitles))
    const content = ({ generation, ...snapshot }) => snapshot
    const baselineSnapshots = result.find(row => row.comparator === 'current-node').value.snapshots.map(content)
    const generations = new Set()
    for (const row of result) {
      for (const snapshot of row.value.snapshots) {
        assert.match(snapshot.generation, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u)
        assert.equal(generations.has(snapshot.generation), false, 'Every new controller has a fresh generation')
        generations.add(snapshot.generation)
      }
      assert.deepEqual(row.value.snapshots.map(content), baselineSnapshots, 'All menu content matches after separately validating fresh controller generations')
    }
    assert.equal(generations.size, 81)
    assert.ok(result.every(row => row.value.controllerCount === 9 && row.value.controllersClosedOnce === 9))
    assert.ok(result.every(row => row.value.calls.open === 0 && row.value.calls.send === 0 && row.value.calls.tracking === 0 && row.value.calls.runtime === 0))
    for (const comparator of ['batched-node', 'batched-native-four']) {
      const rows = result.filter(row => row.comparator === comparator)
      assert.equal(rows.length, 3)
      for (const row of rows) {
        assert.deepEqual(row.value.hashBatchSizes, [8, 1], `${comparator} round ${row.round} uses batches of eight and one`)
        assert.equal(row.value.digestCount, 9)
      }
      assert.equal(rows.reduce((sum, row) => sum + row.value.digestCount, 0), 27)
    }
    assert.equal(baselineRestoredButtons, 27)
    t.diagnostic(JSON.stringify({
      event: 'small-comparison-dispatch',
      cases: result.length,
      restoredButtons: result.reduce((sum, row) => sum + row.value.titles.length, 0),
      simulatedControllersClosed: result.reduce((sum, row) => sum + row.value.controllersClosedOnce, 0),
      distinctControllerGenerations: generations.size,
      nativeAddonLoaded: false,
      performanceMeasured: false,
      fixtureBytes: fixtureReceipt.totals.bytes,
    }))
  } finally {
    for (const menus of openMenus) menus.close()
    openMenus.clear()
    if (fixtureReceipt) {
      assert.deepEqual(captureRosterFixture(fixtureRoot), fixtureReceipt, 'Fixture bytes and identities remain unchanged through all cases')
      const cleanup = removeRosterFixture(fixtureRoot, fixtureReceipt)
      assert.equal(cleanup.removed, true)
      t.diagnostic(JSON.stringify({ event: 'small-fixture-cleanup', removed: cleanup.removed, bytes: fixtureReceipt.totals.bytes }))
    } else if (creationAttempted) {
      t.diagnostic(JSON.stringify({ event: 'small-fixture-preserved', root: fixtureRoot, creationAcknowledged, creatorIdentity: creatorIdentity ?? null, completeReceipt: false }))
    }
  }
})
