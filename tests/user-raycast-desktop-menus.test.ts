import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import fs, { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import type { UserRaycastMacMenuClick, UserRaycastMacMenuSnapshot, UserRaycastMacMenuTracking } from '../src/user-raycast-desktop-menu.ts'
import { createUserRaycastDesktopMenus } from '../src/user-raycast-desktop-menus.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { canonicalSupportRoot } from '../src/user-raycast-owned-directory.ts'
import type { UserRaycastOwner, UserRaycastMessage } from '../src/user-raycast-manager.ts'

const button = (title: string) => ({ type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props: { title, tooltip: 'Saved Help', icon: 'Circle' }, children: [] }] })
const liveTree = (title: string, eventId: string) => ({ type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props: { title }, children: [
  { type: 'raycast-menu-item', props: { title: 'Run', actionEventId: eventId }, children: [] },
] }] })

function fixture(t: TestContext, script = "throw Error('Cold menu restoration must not import command code')") {
  const root = mkdtempSync(join(fs.realpathSync(tmpdir()), 'tockteam-desktop-menus-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = join(root, 'source'); mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'menu-fixture', author: 'Fixture Author', title: 'Menu Fixture', commands: [
    { name: 'run', mode: 'menu-bar', arguments: [{ name: 'query', type: 'text', required: true }] },
    { name: 'other', mode: 'menu-bar' },
  ] }))
  writeFileSync(join(source, 'run.js'), script)
  writeFileSync(join(source, 'other.js'), "throw Error('Cold menu restoration must not import command code')")
  writeFileSync(join(source, 'icon.png'), readFileSync('assets/icon.png'))
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  return { root, source, catalog }
}

async function installed(t: TestContext, options: { command?: string; buttonTitle?: string; script?: string } = {}) {
  const f = fixture(t, options.script), candidate = await f.catalog.prepare(f.source, options.command ?? 'run'), applied = await f.catalog.approve(candidate.digest)
  applied.install.enable()
  if (options.buttonTitle) {
    const launch = { arguments: { query: 'Saved query 李' } }
    applied.install.activateMenu(options.command ?? 'run', launch, candidate.digest)
    applied.install.updateMenuButton(candidate.extensionId, options.command ?? 'run', candidate.digest, launch, button(options.buttonTitle))
  }
  return { ...f, install: applied.install, candidate, id: applied.id }
}

async function addInstalled(catalog: UserRaycastInstallCatalog, root: string, name: string, buttonTitle: string) {
  const source = join(root, `source-${name}`)
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name, author: 'Fixture Author', title: `Menu ${name}`, commands: [
    { name: 'run', mode: 'menu-bar', arguments: [{ name: 'query', type: 'text', required: true }] },
  ] }))
  writeFileSync(join(source, 'run.js'), "throw Error('Cold menu restoration must not import command code')")
  writeFileSync(join(source, 'icon.png'), readFileSync('assets/icon.png'))
  const candidate = await catalog.prepare(source, 'run'), applied = await catalog.approve(candidate.digest)
  applied.install.enable()
  const launch = { arguments: { query: `Saved query ${name}` } }
  applied.install.activateMenu('run', launch, candidate.digest)
  applied.install.updateMenuButton(candidate.extensionId, 'run', candidate.digest, launch, button(`Saved ${buttonTitle}`))
  return { id: applied.id, install: applied.install, candidate }
}

type NativeRecord = { click: UserRaycastMacMenuClick; tracking: UserRaycastMacMenuTracking; snapshots: UserRaycastMacMenuSnapshot[]; closes: number; failClose: boolean }
function roster(catalog: UserRaycastInstallCatalog, extras: Partial<Parameters<typeof createUserRaycastDesktopMenus>[0]> = {}, onUpdate?: (count: number) => void) {
  const natives: NativeRecord[] = [], opens: Array<{ install: UserRaycastInstall; command: string; digest: string; saved: unknown }> = [], sends: unknown[] = [], errors: Error[] = [], tracks: unknown[] = []
  let updates = 0
  const menus = createUserRaycastDesktopMenus({ catalog, createNative: (click, tracking) => {
    const record: NativeRecord = { click, tracking, snapshots: [], closes: 0, failClose: false }; natives.push(record)
    return { update: snapshot => {
      record.snapshots.push(JSON.parse(snapshot) as UserRaycastMacMenuSnapshot)
      onUpdate?.(++updates)
    }, close: () => { record.closes++; if (record.failClose) { record.failClose = false; throw new Error('close failed') } } }
  }, icon: bytes => bytes, open: async (target, saved) => { opens.push({ install: target.install, command: target.command, digest: target.digest, saved }) },
  send: (_owner, event) => { sends.push(event) }, onTracking: (_owner, sessionId, open) => tracks.push([sessionId, open]), onError: error => errors.push(error), ...extras })
  return { menus, natives, opens, sends, errors, tracks }
}

for (const folder of ['catalog', 'member', 'state']) {
  test(`a failed ${folder} directory check after the saved menu batch prevents publication`, async t => {
    const first = await installed(t, { buttonTitle: 'Saved Menu' })
    const second = await addInstalled(first.catalog, first.root, 'second-menu', 'Second')
    const catalog = join(first.root, 'catalog'), member = join(catalog, first.id)
    const refused = folder === 'catalog' ? catalog : folder === 'member' ? member : join(member, 'state')
    let completed = false
    const view = roster(first.catalog, {
      readSavedMenuBatch(jobs) {
        const results = jobs.map(job => batchOutput(job, [first, second]))
        completed = true
        return results
      },
      getSavedMenuDirectoryWalk: () => path => {
        if (completed && path === refused) throw Error('Refused directory')
        return Float64Array.from(canonicalSupportRoot(path).ancestors.flatMap(({ dev, ino }) => [dev, ino]))
      },
    })
    t.after(() => view.menus.close())
    await assert.rejects(view.menus.restore(), /Refused directory|Saved menu state is unavailable/)
    assert.equal(completed, true)
    assert.deepEqual(view.natives, [])
  })
}

test('readSavedMenuBatch joins two restore snapshots before same-turn publication', async t => {
  const first = await installed(t, { buttonTitle: 'Saved Batch One' })
  const second = await addInstalled(first.catalog, first.root, 'menu-fixture-second', 'Batch Two')
  const bundles = [first, second]
  const receipt = join(first.root, 'catalog', 'catalog.v1.json')
  const memberReceipts = bundles.map(({ id }) => join(first.root, 'catalog', id, 'member.v1.json')).sort()
  const watchedReceipts = new Set([receipt, ...memberReceipts])
  const admissionReads: string[] = [], namespaceReads: string[] = []
  let finalReads: string[] | undefined
  const discover = first.catalog.iterateSavedMenuSnapshots.bind(first.catalog)
  const discovery = t.mock.method(first.catalog, 'iterateSavedMenuSnapshots', function* () {
    yield* discover()
    finalReads = admissionReads
  })
  const openSync = fs.openSync
  const read = t.mock.method(fs, 'openSync', ((file: fs.PathLike, ...args: unknown[]) => {
    const path = String(file)
    if (watchedReceipts.has(path)) finalReads?.push(path)
    return (openSync as (...args: unknown[]) => number)(file, ...args)
  }) as typeof fs.openSync)
  syncBuiltinESMExports()
  let view!: ReturnType<typeof roster>
  let calls = 0, jobsSeen: readonly SavedMenuBatchJob[] | undefined
  const nativeCounts: number[] = []
  let microtaskTitles: string[] | undefined
  const port: SavedMenuBatchPort = { readSavedMenuBatch(jobs) {
    calls++
    jobsSeen = jobs
    nativeCounts.push(view.natives.length)
    const outputs = jobs.map(job => batchOutput(job, bundles))
    nativeCounts.push(view.natives.length)
    finalReads = namespaceReads
    queueMicrotask(() => { microtaskTitles = view.natives.map(record => record.snapshots.at(-1)?.title ?? '').sort() })
    return outputs
  } }
  view = roster(first.catalog, port as unknown as Partial<Parameters<typeof createUserRaycastDesktopMenus>[0]>)
  t.after(() => view.menus.close())

  try {
    assert.equal(await view.menus.restore(), true)
  } finally {
    discovery.mock.restore()
    read.mock.restore()
    syncBuiltinESMExports()
  }
  assert.equal(calls, 1, 'The optional Host batch reader must receive both restore jobs once')
  assert.ok(jobsSeen)
  assert.equal(jobsSeen.length, 2)
  const orderedIds = jobsSeen.map(job => bundles.find(bundle => job[1].some(file => file[0] === join(bundle.install.runtimeDir()!, 'package.json')))?.id)
  assert.deepEqual(orderedIds, bundles.map(bundle => bundle.id).sort(), 'Batch jobs preserve catalog discovery order')
  assert.deepEqual(nativeCounts, [0, 0], 'No native controller is allocated while the batch port is running')
  assert.deepEqual(view.natives.map(record => record.snapshots.at(-1)?.title).sort(), ['Saved Batch One', 'Saved Batch Two'])
  assert.deepEqual(microtaskTitles, ['Saved Batch One', 'Saved Batch Two'], 'The queued microtask observes the complete published batch')
  const expectedReads = [receipt, ...memberReceipts.flatMap(member => [member, receipt])]
  assert.deepEqual(admissionReads, expectedReads, 'Final admission shares the opening receipt and reopens it after each member')
  assert.deepEqual(namespaceReads, expectedReads, 'Final namespace checks open a fresh receipt after native reads and after each member')
  assert.deepEqual(view.natives.map(record => record.closes), [0, 0])
  assert.deepEqual(view.opens, [])
  assert.deepEqual(view.sends, [])
  assert.deepEqual(view.errors, [])
  view.menus.close()
  assert.deepEqual(view.natives.map(record => record.closes), [1, 1])
})

test('readSavedMenuBatch parses each authenticated final restore manifest once per installation', async t => {
  const first = await installed(t, { buttonTitle: 'Saved Batch One' })
  const second = await addInstalled(first.catalog, first.root, 'menu-fixture-second', 'Batch Two')
  const bundles = [first, second]
  const manifestOwners = new Map<string, string>()
  const parseCounts = new Map<string, number>(bundles.map(bundle => [bundle.id, 0]))
  for (const bundle of bundles) {
    const runtime = bundle.install.runtimeDir()
    assert.ok(runtime)
    manifestOwners.set(readFileSync(join(runtime, 'package.json'), 'utf8'), bundle.id)
  }

  let finalSnapshotPhase = false
  const originalParse = JSON.parse
  const parseSpy = t.mock.method(JSON, 'parse', ((...args: Parameters<typeof JSON.parse>) => {
    const text = args[0]
    if (finalSnapshotPhase && typeof text === 'string') {
      const owner = manifestOwners.get(text)
      if (owner !== undefined) parseCounts.set(owner, parseCounts.get(owner)! + 1)
    }
    return Reflect.apply(originalParse, JSON, args)
  }) as typeof JSON.parse)

  let view!: ReturnType<typeof roster>
  const port: SavedMenuBatchPort = { readSavedMenuBatch(jobs) {
    assert.equal(jobs.length, 2)
    const outputs = jobs.map(job => batchOutput(job, bundles))
    finalSnapshotPhase = true
    return outputs
  } }
  view = roster(first.catalog, port as unknown as Partial<Parameters<typeof createUserRaycastDesktopMenus>[0]>)
  t.after(() => view.menus.close())

  try {
    assert.equal(await view.menus.restore(), true)
    const published = view.natives.map(record => record.snapshots.at(-1))
    assert.deepEqual(published.map(snapshot => snapshot?.title).sort(), ['Saved Batch One', 'Saved Batch Two'])
    assert.deepEqual(published.map(snapshot => snapshot?.placeholder), [true, true])
    assert.deepEqual([...parseCounts.values()], [1, 1], 'The final authenticated snapshot parses each installation manifest once')
  } finally {
    finalSnapshotPhase = false
    parseSpy.mock.restore()
  }
})

test('readSavedMenuBatch rejects the whole restore when one entry fails', async t => {
  const first = await installed(t, { buttonTitle: 'Saved Batch One' })
  const second = await addInstalled(first.catalog, first.root, 'menu-fixture-second', 'Batch Two')
  const bundles = [first, second]
  let view!: ReturnType<typeof roster>
  let calls = 0
  const port: SavedMenuBatchPort = { readSavedMenuBatch(jobs) {
    calls++
    const outputs = jobs.map(job => batchOutput(job, bundles)) as Array<readonly [string, Buffer, Buffer] | undefined>
    assert.equal(outputs.length, 2)
    outputs[1] = undefined
    assert.equal(view.natives.length, 0)
    return outputs
  } }
  view = roster(first.catalog, port as unknown as Partial<Parameters<typeof createUserRaycastDesktopMenus>[0]>)
  t.after(() => view.menus.close())

  assert.equal(await view.menus.restore(), false, 'A failed authenticated batch entry refuses all native publication')
  assert.equal(calls, 1)
  assert.equal(view.natives.length, 0)
  assert.deepEqual(view.opens, [])
  assert.deepEqual(view.sends, [])
  assert.deepEqual(view.errors, [])
})

function replaceCatalogToken(root: string) {
  const path = join(root, 'catalog', 'catalog.v1.json')
  const receipt = JSON.parse(readFileSync(path, 'utf8'))
  writeFileSync(path, JSON.stringify({ ...receipt, token: randomUUID() }), { flag: 'r+' })
}

test('readSavedMenuBatch opens the current catalog after the native read', async t => {
  const first = await installed(t, { buttonTitle: 'Saved Batch One' })
  const second = await addInstalled(first.catalog, first.root, 'menu-fixture-second', 'Batch Two')
  const port: SavedMenuBatchPort = { readSavedMenuBatch(jobs) {
    const outputs = jobs.map(job => batchOutput(job, [first, second]))
    replaceCatalogToken(first.root)
    return outputs
  } }
  const view = roster(first.catalog, port as unknown as Partial<Parameters<typeof createUserRaycastDesktopMenus>[0]>)
  t.after(() => view.menus.close())

  await assert.rejects(view.menus.restore(), /Installation folder is not owned by this catalog/)
  assert.deepEqual(view.natives, [], 'A changed catalog refuses the entire roster')
})

test('saved menu restore refuses a new catalog generation even when all member receipts agree', async t => {
  const first = await installed(t, { buttonTitle: 'Saved Batch One' })
  const second = await addInstalled(first.catalog, first.root, 'menu-fixture-second', 'Batch Two')
  const catalogRoot = join(first.root, 'catalog')
  const receipts = [join(catalogRoot, 'catalog.v1.json'),
    ...[first.id, second.id].map(id => join(catalogRoot, id, 'member.v1.json'))]
  const token = randomUUID()
  let replaced = false
  const view = roster(first.catalog, { readSavedMenuBatch(jobs) {
    assert.equal(jobs.length, 2)
    const outputs = jobs.map(job => batchOutput(job, [first, second]))
    for (const path of receipts) {
      const receipt = JSON.parse(readFileSync(path, 'utf8'))
      writeFileSync(path, JSON.stringify({ ...receipt, token }), { flag: 'r+' })
    }
    replaced = true
    return outputs
  } })
  t.after(() => view.menus.close())

  await assert.rejects(view.menus.restore(), /Installation catalog changed/)
  assert.equal(replaced, true)
  assert.deepEqual(view.natives, [], 'The roster from the former catalog generation must not publish')

  const fresh = roster(first.catalog)
  t.after(() => fresh.menus.close())
  assert.equal(await fresh.menus.restore(), true)
  assert.deepEqual(fresh.natives.map(record => record.snapshots.at(-1)?.title).sort(), ['Saved Batch One', 'Saved Batch Two'])
})

test('saved menu restore refuses a replaced installation even when its namespace and catalog agree', async t => {
  const first = await installed(t, { buttonTitle: 'Saved Batch One' })
  const second = await addInstalled(first.catalog, first.root, 'menu-fixture-second', 'Batch Two')
  const replacement = await installed(t, { buttonTitle: 'Saved Replacement' })
  assert.equal(replacement.id, first.id)
  const catalogRoot = join(first.root, 'catalog'), catalogReceipt = join(catalogRoot, 'catalog.v1.json')
  const destination = join(catalogRoot, first.id), incoming = join(replacement.root, 'catalog', replacement.id)
  const incomingReceipt = join(incoming, 'member.v1.json')
  const { token } = JSON.parse(readFileSync(catalogReceipt, 'utf8'))
  const receipt = JSON.parse(readFileSync(incomingReceipt, 'utf8'))
  writeFileSync(incomingReceipt, JSON.stringify({ ...receipt, token }), { flag: 'r+' })

  let batchRead = false, replaced = false
  const openSync = fs.openSync
  const open = t.mock.method(fs, 'openSync', ((file: fs.PathLike, ...args: unknown[]) => {
    // Swap after bundle and saved-state validation, as the final catalog scan begins.
    if (batchRead && file === catalogReceipt && !replaced) {
      fs.renameSync(destination, join(first.root, 'retired-installation'))
      fs.renameSync(incoming, destination)
      replaced = true
    }
    return (openSync as (...args: unknown[]) => number)(file, ...args)
  }) as typeof fs.openSync)
  syncBuiltinESMExports()
  const view = roster(first.catalog, { readSavedMenuBatch(jobs) {
    assert.equal(jobs.length, 2)
    const outputs = jobs.map(job => batchOutput(job, [first, second]))
    batchRead = true
    return outputs
  } })
  t.after(() => view.menus.close())

  try {
    await assert.rejects(view.menus.restore(), /Installation folder changed/)
    assert.equal(replaced, true)
    assert.deepEqual(view.natives, [], 'No menu from the replaced installation may publish')
  } finally {
    open.mock.restore()
    syncBuiltinESMExports()
  }
  const fresh = roster(first.catalog)
  t.after(() => fresh.menus.close())
  assert.equal(await fresh.menus.restore(), true)
  assert.deepEqual(fresh.natives.map(record => record.snapshots.at(-1)?.title).sort(), ['Saved Batch Two', 'Saved Replacement'])
})

for (const phase of ['after bundle reads', 'during the last member read'] as const) {
  test(`saved menu restore refuses a different catalog directory with the same token ${phase}`, async t => {
    const first = await installed(t, { buttonTitle: 'Saved Batch One' })
    const second = await addInstalled(first.catalog, first.root, 'menu-fixture-second', 'Batch Two')
    const ids = [first.id, second.id].sort()
    const catalogRoot = join(first.root, 'catalog'), incoming = join(first.root, 'incoming-catalog')
    const retired = join(first.root, 'retired-catalog'), name = 'catalog.v1.json'
    const receipt = JSON.parse(readFileSync(join(catalogRoot, name), 'utf8'))
    mkdirSync(incoming, { mode: 0o700 })
    const { dev, ino } = fs.lstatSync(incoming)
    assert.notEqual(ino, receipt.ino)
    writeFileSync(join(incoming, name), JSON.stringify({ ...receipt, dev, ino }), { mode: 0o600 })
    let replaced = false
    const replace = () => {
      if (replaced) return
      fs.renameSync(catalogRoot, retired)
      fs.renameSync(incoming, catalogRoot)
      for (const id of ids) fs.renameSync(join(retired, id), join(catalogRoot, id))
      replaced = true
    }
    const watch = phase === 'during the last member read'
      ? watchCurrentRun(t, join(catalogRoot, ids.at(-1)!, 'member.v1.json'), replace) : undefined
    const view = roster(first.catalog, { readSavedMenuBatch(jobs) {
      assert.equal(jobs.length, 2)
      const outputs = jobs.map(job => batchOutput(job, [first, second]))
      if (watch) watch.start()
      else replace()
      return outputs
    } })
    t.after(() => view.menus.close())

    try {
      await assert.rejects(view.menus.restore(), /Installation catalog changed/)
      assert.equal(replaced, true)
      assert.deepEqual(view.natives, [])
    } finally { watch?.stop() }
  })
}

test('readSavedMenuBatch rechecks the catalog after reading the last member receipt', async t => {
  const first = await installed(t, { buttonTitle: 'Saved Batch One' })
  const second = await addInstalled(first.catalog, first.root, 'menu-fixture-second', 'Batch Two')
  const last = [first.id, second.id].sort().at(-1)!
  let changed = false
  const watch = watchCurrentRun(t, join(first.root, 'catalog', last, 'member.v1.json'), () => {
    if (changed) return
    replaceCatalogToken(first.root)
    changed = true
  })
  const port: SavedMenuBatchPort = { readSavedMenuBatch(jobs) {
    const outputs = jobs.map(job => batchOutput(job, [first, second]))
    watch.start()
    return outputs
  } }
  const view = roster(first.catalog, port as unknown as Partial<Parameters<typeof createUserRaycastDesktopMenus>[0]>)
  t.after(() => view.menus.close())

  try {
    await assert.rejects(view.menus.restore(), /Installation catalog changed/)
    assert.equal(changed, true)
    assert.deepEqual(view.natives, [], 'Even a change after the last member opened refuses the entire roster')
  } finally {
    watch.stop()
  }
})

test('saved menu restore withholds the roster when an enabled decision is edited in place during its final read', async t => {
  const first = await installed(t, { buttonTitle: 'Saved Batch One' })
  const second = await addInstalled(first.catalog, first.root, 'menu-fixture-second', 'Batch Two')
  const receipt = join(first.root, 'catalog', first.id, 'trust.json')
  const decision = JSON.parse(readFileSync(receipt, 'utf8'))
  const enabled = JSON.stringify({ ...decision, enabled: true }) + '\n'
  const disabled = JSON.stringify({ ...decision, enabled: false })
  assert.equal(Buffer.byteLength(enabled), Buffer.byteLength(disabled))
  writeFileSync(receipt, enabled)
  const fixedTime = new Date('2024-01-02T03:04:05Z')
  fs.utimesSync(receipt, fixedTime, fixedTime)
  const lstatSync = fs.lstatSync, before = lstatSync(receipt, { bigint: true })
  let finalRead = false, observations = 0
  const probe = t.mock.method(fs, 'lstatSync', ((path: fs.PathLike, ...args: unknown[]) => {
    if (finalRead && path === receipt && ++observations === 2) {
      writeFileSync(receipt, disabled, { flag: 'r+' })
      fs.utimesSync(receipt, fixedTime, fixedTime)
    }
    return (lstatSync as (...values: unknown[]) => unknown)(path, ...args)
  }) as typeof fs.lstatSync)
  syncBuiltinESMExports()
  const view = roster(first.catalog, { readSavedMenuBatch(jobs) {
    const outputs = jobs.map(job => batchOutput(job, [first, second]))
    finalRead = true
    return outputs
  } })
  t.after(() => view.menus.close())

  let restored: boolean
  try { restored = await view.menus.restore() }
  finally { probe.mock.restore(); syncBuiltinESMExports() }
  const after = lstatSync(receipt, { bigint: true })
  assert.equal(observations, 2, 'The edit landed after the final read and before its closing pathname check')
  assert.deepEqual([after.dev, after.ino, after.mode, after.size, after.mtimeNs], [before.dev, before.ino, before.mode, before.size, before.mtimeNs])
  assert.notEqual(after.ctimeNs, before.ctimeNs)
  assert.equal(first.install.status().enabled, false)
  assert.equal(restored, false, 'An outdated enabled decision must refuse the complete cold roster')
  assert.deepEqual([view.natives, view.opens, view.sends, view.errors], [[], [], [], []])
})

test('readSavedMenuBatch ignores an inherited verifier and rechecks an earlier file revision', async t => {
  const first = await installed(t, { buttonTitle: 'Saved Batch One' })
  const second = await addInstalled(first.catalog, first.root, 'menu-fixture-second', 'Batch Two')
  const bundles = [first, second]
  let changed = false
  let inheritedCalls = 0
  const port: SavedMenuBatchPort = { readSavedMenuBatch(jobs) {
    const results = jobs.map(job => batchOutput(job, bundles))
    Object.setPrototypeOf(results, Object.create(Array.prototype, {
      verifyRevisions: { value: () => { inheritedCalls++; return jobs.map(() => true) } },
    }))
    const path = jobs[0]?.[1].find(([file]) => file.endsWith('/run.js'))?.[0]
    assert.ok(path)
    const directory = join(path, '..'), before = fs.lstatSync(directory, { bigint: true })
    const body = readFileSync(path)
    body[0] = body[0]! ^ 1
    writeFileSync(path, body, { flag: 'r+' })
    const after = fs.lstatSync(directory, { bigint: true })
    assert.equal(before.mtimeNs, after.mtimeNs, 'The in-place file edit leaves the directory revision intact')
    assert.equal(before.ctimeNs, after.ctimeNs)
    changed = true
    return results
  } }
  const view = roster(first.catalog, port as unknown as Partial<Parameters<typeof createUserRaycastDesktopMenus>[0]>)
  t.after(() => view.menus.close())

  assert.equal(await view.menus.restore(), false, 'A late same-size file edit refuses the authenticated batch')
  assert.equal(changed, true)
  assert.equal(inheritedCalls, 0)
  assert.deepEqual(view.natives, [])
  assert.deepEqual(view.errors, [])
})

test('readSavedMenuBatch rechecks the first group after later groups join', async t => {
  const first = await installed(t, { buttonTitle: 'Saved Batch One' }), bundles = [first]
  for (let index = 1; index < 10; index++) {
    bundles.push({ ...first, ...await addInstalled(first.catalog, first.root, `menu-fixture-${index}`, `Batch ${index}`) })
  }
  const groupSizes: number[] = []
  let earlierPath: string | undefined
  const port: SavedMenuBatchPort = { readSavedMenuBatch(jobs) {
    const results = jobs.map(job => batchOutput(job, bundles))
    groupSizes.push(jobs.length)
    if (groupSizes.length === 1) {
      earlierPath = jobs[0]?.[1].find(([file]) => file.endsWith('/run.js'))?.[0]
      assert.ok(earlierPath)
    } else {
      assert.ok(earlierPath)
      const body = readFileSync(earlierPath)
      body[0] = body[0]! ^ 1
      writeFileSync(earlierPath, body, { flag: 'r+' })
    }
    return results
  } }
  const view = roster(first.catalog, port as unknown as Partial<Parameters<typeof createUserRaycastDesktopMenus>[0]>)
  t.after(() => view.menus.close())

  assert.equal(await view.menus.restore(), false, 'An edit during a later group invalidates an earlier group')
  assert.deepEqual(groupSizes, [8, 2])
  assert.deepEqual(view.natives, [])
  assert.deepEqual(view.errors, [])
})

type SavedMenuBatchFile = readonly [path: string, frame: string, dev: bigint, ino: bigint, mode: bigint, size: bigint, mtimeNs: bigint, ctimeNs: bigint, retain: 0 | 1 | 2]
type SavedMenuBatchJob = readonly [executable: boolean, files: readonly SavedMenuBatchFile[]]
type SavedMenuBatchOutputs = readonly (readonly [digest: string, manifest: Buffer, icon: Buffer] | undefined)[] & Readonly<{
  verifyRevisions?: () => readonly boolean[]
}>
type SavedMenuBatchFinish = (() => SavedMenuBatchOutputs) & Readonly<{ ready?: () => boolean }>
type SavedMenuBatchResult = SavedMenuBatchOutputs | SavedMenuBatchFinish | undefined
type SavedMenuBatchPort = Readonly<{ readSavedMenuBatch(jobs: readonly SavedMenuBatchJob[]): SavedMenuBatchResult }>

function batchOutput(job: SavedMenuBatchJob, bundles: readonly Awaited<ReturnType<typeof addInstalled>>[]) {
  const bundle = bundles.find(entry => job[1].some(file => file[0] === join(entry.install.runtimeDir()!, 'package.json')))
  assert.ok(bundle, 'Each batch job must identify one approved current install')
  const runtime = bundle.install.runtimeDir()
  assert.ok(runtime)
  const manifest = job[1].find(file => file[0] === join(runtime, 'package.json'))
  const icon = job[1].find(file => file[0] === join(runtime, 'icon.png'))
  assert.ok(manifest && icon, 'The batch input must bind manifest and icon paths')
  assert.equal(manifest[8], 1)
  assert.equal(icon[8], 2)
  assert.ok(job[1].some(file => file[0] === join(runtime, 'run.js') && file[8] === 0))
  return [bundle.candidate.digest, readFileSync(manifest[0]), readFileSync(icon[0])] as const
}

function verifiedBatchOutputs(jobs: readonly SavedMenuBatchJob[], bundles: readonly Awaited<ReturnType<typeof addInstalled>>[], verifyRevisions: () => readonly boolean[]): SavedMenuBatchOutputs {
  return Object.assign(jobs.map(job => batchOutput(job, bundles)), { verifyRevisions })
}

function waitingBatch(outputs: SavedMenuBatchOutputs, onJoin: () => void = () => {}) {
  let ready = false
  const finish: SavedMenuBatchFinish = Object.assign(() => { onJoin(); return outputs }, { ready: () => ready })
  return { finish, release: () => { ready = true } }
}

test('cooperative discovery lets Desktop work before a separate fresh, same-turn publication', async t => {
  const first = await installed(t, { buttonTitle: 'Saved First' })
  const second = await addInstalled(first.catalog, first.root, 'menu-discovery-second', 'Second')
  const events: string[] = []
  const bundles = [first, second]
  let published: number | undefined
  const view = roster(first.catalog, {
    readDiscoveryBatch(jobs) {
      const pending = waitingBatch(verifiedBatchOutputs(jobs, bundles, () => {
        events.push('Discovery Rechecked')
        return jobs.map(() => true)
      }))
      setImmediate(() => {
        events.push('Desktop Heartbeat')
        assert.equal(view.natives.length, 0)
        pending.release()
      })
      return pending.finish
    },
    readSavedMenuBatch(jobs) {
      events.push('Fresh Read')
      first.install.updateMenuButton('menu-fixture', 'run', first.candidate.digest,
        { arguments: { query: 'Saved query 李' } }, button('Latest Button'))
      return verifiedBatchOutputs(jobs, bundles, () => {
        events.push('Final Recheck')
        queueMicrotask(() => { published = view.natives.length })
        return jobs.map(() => true)
      })
    },
  })
  t.after(() => view.menus.close())
  assert.equal(await view.menus.restore(), true)
  assert.deepEqual(events, ['Desktop Heartbeat', 'Discovery Rechecked', 'Fresh Read', 'Final Recheck'])
  assert.equal(published, 2)
  assert.deepEqual(view.natives.map(item => item.snapshots.at(-1)?.title).sort(), ['Latest Button', 'Saved Second'])
  assert.deepEqual([view.errors, view.opens, view.sends], [[], [], []])
})

test('cooperative discovery drains a cancelled group before a replacement can publish', async t => {
  const first = await installed(t, { buttonTitle: 'Saved First' })
  const second = await addInstalled(first.catalog, first.root, 'menu-discovery-drain', 'Second')
  const events: string[] = []
  const started = Promise.withResolvers<void>()
  let release!: () => void
  const view = roster(first.catalog, {
    readDiscoveryBatch(jobs) {
      const outputs = jobs.map(job => batchOutput(job, [first, second]))
      if (events.length) { events.push('Replacement'); return outputs }
      const pending = waitingBatch(outputs, () => events.push('Joined'))
      release = pending.release
      events.push('Started')
      started.resolve()
      return pending.finish
    },
    readSavedMenuBatch(jobs) {
      events.push('Final Read')
      return jobs.map(job => batchOutput(job, [first, second]))
    },
  })
  t.after(() => { release?.(); view.menus.close() })
  const retired = view.menus.restore()
  await started.promise
  view.menus.close()
  const replacement = view.menus.restore()
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.deepEqual(events, ['Started'])
  assert.equal(view.natives.length, 0)
  release()
  assert.deepEqual(await Promise.all([retired, replacement]), [false, true])
  assert.deepEqual(events, ['Started', 'Joined', 'Replacement', 'Final Read'])
  assert.equal(view.natives.length, 2)
  assert.deepEqual(view.errors, [])
})

test('cooperative discovery rechecks ownership and skips a disabled installation', async t => {
  const first = await installed(t, { buttonTitle: 'Saved First' })
  const second = await addInstalled(first.catalog, first.root, 'menu-discovery-disable', 'Second')
  const view = roster(first.catalog, { readDiscoveryBatch(jobs) {
    const pending = waitingBatch(jobs.map(job => batchOutput(job, [first, second])))
    setImmediate(() => { first.install.disable(); pending.release() })
    return pending.finish
  } })
  t.after(() => view.menus.close())
  assert.equal(await view.menus.restore(), true)
  assert.deepEqual(view.natives.map(item => item.snapshots.at(-1)?.title), ['Saved Second'])
  assert.deepEqual(view.errors, [])
})

test('cooperative discovery bounds each group and publishes nothing on a late refusal', async t => {
  const first = await installed(t, { buttonTitle: 'Saved First' })
  const bundles: Awaited<ReturnType<typeof addInstalled>>[] = [first]
  for (let i = 1; i < 10; i++) bundles.push(await addInstalled(first.catalog, first.root, 'scan-' + i, 'Menu ' + i))
  const groups: number[] = [], final: number[] = []
  const view = roster(first.catalog, {
    readDiscoveryBatch(jobs) {
      groups.push(jobs.length)
      return jobs.map(job => batchOutput(job, bundles))
    },
    readSavedMenuBatch(jobs) {
      final.push(jobs.length)
      const valid = final.length === 1
      return verifiedBatchOutputs(jobs, bundles, () => jobs.map(() => valid))
    },
  })
  t.after(() => view.menus.close())
  assert.equal(await view.menus.restore(), false)
  assert.deepEqual(groups, [8, 2])
  assert.deepEqual(final, [8, 2])
  assert.deepEqual([view.natives, view.errors, view.opens, view.sends], [[], [], [], []])
})

test('saved menu restoration keeps Desktop responsive while native file reads are pending', async t => {
  const first = await installed(t, { buttonTitle: 'Saved Pending One' })
  const second = await addInstalled(first.catalog, first.root, 'menu-pending-second', 'Pending Two')
  const events: string[] = []
  let complete = false, privateDuringRead: number | undefined, publishedAfterCheck: number | undefined
  let view!: ReturnType<typeof roster>
  view = roster(first.catalog, { readSavedMenuBatch(jobs) {
    const outputs = verifiedBatchOutputs(jobs, [first, second], () => {
      events.push('Check Fresh Revisions')
      assert.equal(view.natives.length, 0)
      queueMicrotask(() => { publishedAfterCheck = view.natives.length })
      return jobs.map(() => true)
    })
    setImmediate(() => {
      events.push('Desktop Heartbeat')
      privateDuringRead = view.natives.length
      complete = true
    })
    return Object.assign(() => {
      assert.equal(complete, true, 'Main must wait cooperatively for the native file reads')
      events.push('Join Completed Reads')
      return outputs
    }, { ready: () => complete })
  } })
  t.after(() => view.menus.close())

  const restored = await view.menus.restore()
  // The old synchronous path may finish before its heartbeat; retire that tick too.
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(restored, true)
  assert.equal(privateDuringRead, 0, 'Pending file bytes grant no authority to publish a button')
  assert.equal(publishedAfterCheck, 2, 'Fresh revision checks and the whole roster publish in one turn')
  assert.deepEqual(events, ['Desktop Heartbeat', 'Join Completed Reads', 'Check Fresh Revisions'])
  assert.deepEqual(view.natives.map(record => record.snapshots.at(-1)?.title).sort(), ['Saved Pending One', 'Saved Pending Two'])
  assert.deepEqual(view.errors, [])
})

test('cooperative restore rechecks a same-size script edit after joining pending native reads', async t => {
  const first = await installed(t, { buttonTitle: 'Saved Pending' })
  const second = await addInstalled(first.catalog, first.root, 'pending-script-second', 'Second')
  const bundles = [first, second]
  const events: string[] = []
  let changed = false, checks: readonly boolean[] | undefined, changedJob = -1
  let view!: ReturnType<typeof roster>
  view = roster(first.catalog, { readSavedMenuBatch(jobs) {
    const outputs = verifiedBatchOutputs(jobs, bundles, () => {
      events.push('Late Verify')
      checks = jobs.map(([, files]) => files.every(([path, , dev, ino, mode, size, mtimeNs, ctimeNs]) => {
        const current = fs.lstatSync(path, { bigint: true })
        return current.dev === dev && current.ino === ino && current.mode === mode && current.size === size
          && current.mtimeNs === mtimeNs && current.ctimeNs === ctimeNs
      }))
      return checks
    })
    const runPath = join(first.install.runtimeDir()!, 'run.js')
    changedJob = jobs.findIndex(([, files]) => files.some(([path]) => path === runPath))
    assert.notEqual(changedJob, -1)
    const pending = waitingBatch(outputs, () => events.push('Join'))
    setImmediate(() => {
      const bytes = readFileSync(runPath)
      bytes[0] = bytes[0]! ^ 1
      writeFileSync(runPath, bytes, { flag: 'r+' })
      changed = true
      events.push('Edit While Pending')
      pending.release()
    })
    return pending.finish
  } })
  t.after(() => view.menus.close())

  assert.equal(await view.menus.restore(), false)
  assert.equal(changed, true)
  assert.deepEqual(events, ['Edit While Pending', 'Join', 'Late Verify'])
  assert.equal(checks?.filter(Boolean).length, 1, 'Fresh revision checks must reject the edited install and accept its peer')
  assert.equal(checks?.[changedJob], false)
  assert.equal(view.natives.length, 0, 'Stale native bytes cannot publish any button')
  assert.deepEqual([view.opens, view.sends, view.errors], [[], [], []])
})

test('cooperative restore joins pending reads before refusing replaced catalog and member receipts', async t => {
  const first = await installed(t, { buttonTitle: 'Saved Pending' })
  const second = await addInstalled(first.catalog, first.root, 'pending-receipt-second', 'Second')
  const bundles = [first, second]
  let joined = 0, changed = false
  let view!: ReturnType<typeof roster>
  view = roster(first.catalog, { readSavedMenuBatch(jobs) {
    const pending = waitingBatch(jobs.map(job => batchOutput(job, bundles)), () => { joined++ })
    setImmediate(() => {
      const token = randomUUID()
      const paths = [join(first.root, 'catalog', 'catalog.v1.json'), ...bundles.map(bundle => join(first.root, 'catalog', bundle.id, 'member.v1.json'))]
      for (const path of paths) {
        const receipt = JSON.parse(readFileSync(path, 'utf8'))
        writeFileSync(path, JSON.stringify({ ...receipt, token }), { flag: 'r+' })
      }
      changed = true
      pending.release()
    })
    return pending.finish
  } })
  t.after(() => view.menus.close())

  await assert.rejects(view.menus.restore(), /catalog|owned|installation/i)
  assert.equal(changed, true)
  assert.equal(joined, 1, 'The pending native result must be joined so it can be disposed')
  assert.equal(view.natives.length, 0)
  assert.deepEqual([view.opens, view.sends, view.errors], [[], [], []])
})

test('cooperative restore withholds publication when installation is disabled while native reads wait', async t => {
  const first = await installed(t, { buttonTitle: 'Saved Pending' })
  const second = await addInstalled(first.catalog, first.root, 'pending-disable-second', 'Second')
  const bundles = [first, second]
  let joined = 0
  let view!: ReturnType<typeof roster>
  view = roster(first.catalog, { readSavedMenuBatch(jobs) {
    const pending = waitingBatch(jobs.map(job => batchOutput(job, bundles)), () => { joined++ })
    setImmediate(() => { first.install.disable(); pending.release() })
    return pending.finish
  } })
  t.after(() => view.menus.close())

  assert.equal(await view.menus.restore(), false)
  assert.equal(joined, 1)
  assert.equal(view.natives.length, 0)
  assert.deepEqual([view.opens, view.sends, view.errors], [[], [], []])
})

test('cooperative restore publishes the latest saved button after native reads finish', async t => {
  const first = await installed(t, { buttonTitle: 'Old Button' })
  const second = await addInstalled(first.catalog, first.root, 'pending-button-second', 'Second')
  const bundles = [first, second]
  let view!: ReturnType<typeof roster>
  view = roster(first.catalog, { readSavedMenuBatch(jobs) {
    const pending = waitingBatch(jobs.map(job => batchOutput(job, bundles)))
    setImmediate(() => {
      first.install.updateMenuButton('menu-fixture', 'run', first.candidate.digest,
        { arguments: { query: 'Saved query 李' } }, button('Latest Button'))
      pending.release()
    })
    return pending.finish
  } })
  t.after(() => view.menus.close())

  assert.equal(await view.menus.restore(), true)
  assert.deepEqual(view.natives.map(record => record.snapshots.at(-1)!.title).sort(), ['Latest Button', 'Saved Second'])
  assert.deepEqual([view.opens, view.sends, view.errors], [[], [], []])
})

for (const action of ['close', 'supersede'] as const) test(`cooperative ${action} drains its pending native group before a newer restore begins`, async t => {
  const first = await installed(t, { buttonTitle: 'Old Button' })
  const second = await addInstalled(first.catalog, first.root, 'pending-drain-second', 'Second')
  const bundles = [first, second]
  let calls = 0, active = 0, maxActive = 0, releaseFirst!: () => void
  const started = Promise.withResolvers<void>()
  const secondDiscovery = Promise.withResolvers<void>()
  const discover = first.catalog.iterateSavedMenuSnapshots.bind(first.catalog)
  let discoveries = 0
  t.mock.method(first.catalog, 'iterateSavedMenuSnapshots', function* () {
    yield* discover()
    if (++discoveries === 2) secondDiscovery.resolve()
  })
  const events: string[] = []
  let view!: ReturnType<typeof roster>
  view = roster(first.catalog, { readSavedMenuBatch(jobs) {
    const group = ++calls
    active++
    maxActive = Math.max(maxActive, active)
    events.push(`Start ${group}`)
    const outputs = jobs.map(job => batchOutput(job, bundles))
    const pending = waitingBatch(outputs, () => { active--; events.push(`Join ${group}`) })
    if (group === 1) { releaseFirst = pending.release; started.resolve() }
    else pending.release()
    return pending.finish
  } })
  const attempts: Promise<boolean>[] = []
  t.after(async () => {
    releaseFirst?.()
    view.menus.close()
    await Promise.allSettled(attempts)
  })

  const old = view.menus.restore()
  attempts.push(old)
  await started.promise
  assert.equal(calls, 1)
  if (action === 'close') view.menus.close()
  first.install.updateMenuButton('menu-fixture', 'run', first.candidate.digest,
    { arguments: { query: 'Saved query 李' } }, button('New Button'))
  const newer = view.menus.restore()
  attempts.push(newer)
  await secondDiscovery.promise
  assert.equal(calls, 1, 'A second native group cannot start before the first has been joined')
  releaseFirst()

  assert.deepEqual(await Promise.all([old, newer]), [false, true])
  assert.equal(maxActive, 1)
  assert.deepEqual(events, ['Start 1', 'Join 1', 'Start 2', 'Join 2'])
  assert.deepEqual(view.natives.map(record => record.snapshots.at(-1)!.title).sort(), ['New Button', 'Saved Second'], 'The retired restore must publish no old button')
  assert.deepEqual([view.opens, view.sends, view.errors], [[], [], []])
})

test('cooperative restore refuses an accessor ready descriptor without invoking it and still joins', async t => {
  const first = await installed(t, { buttonTitle: 'Saved Pending' })
  const second = await addInstalled(first.catalog, first.root, 'pending-ready-second', 'Second')
  const bundles = [first, second]
  let getterCalls = 0, joined = 0
  const view = roster(first.catalog, { readSavedMenuBatch(jobs) {
    const outputs = jobs.map(job => batchOutput(job, bundles))
    const finish = (() => { joined++; return outputs }) as SavedMenuBatchFinish
    Object.defineProperty(finish, 'ready', { get() { getterCalls++; throw new Error('ready getter must not run') } })
    return finish
  } })
  t.after(() => view.menus.close())

  assert.equal(await view.menus.restore(), false)
  assert.equal(getterCalls, 0, 'Readiness must be inspected as an own data property descriptor')
  assert.equal(joined, 1, 'The malformed readiness result must still join its native work for disposal')
  assert.equal(view.natives.length, 0)
  assert.deepEqual([view.opens, view.sends, view.errors], [[], [], []])
})

async function tenInstalledMenus(t: TestContext) {
  const first = await installed(t, { buttonTitle: 'Saved Batch One' })
  const bundles = [first]
  for (let index = 1; index < 10; index++) {
    bundles.push({ ...first, ...await addInstalled(first.catalog, first.root, `menu-fixture-${index}`, `Batch ${index}`) })
  }
  return { first, bundles }
}

async function pausedRestore(t: TestContext, batch = false) {
  const { first, bundles } = await tenInstalledMenus(t)
  const firstGroup = Promise.withResolvers<void>()
  const view = roster(first.catalog, batch ? {
    readSavedMenuBatch: jobs => jobs.map(job => batchOutput(job, bundles)),
  } : {}, count => { if (count === 8) firstGroup.resolve() })
  t.after(() => view.menus.close())
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let current = true
  const restoring = view.menus.restore(() => current)
  await Promise.race([firstGroup.promise, restoring])
  const updates = () => view.natives.map(record => record.snapshots.length)
  assert.deepEqual(updates(), [...Array(8).fill(1), 0, 0], 'Only the first eight native buttons may be visible before the break')
  const ordered = [...bundles].sort((a, b) => a.id.localeCompare(b.id))
  return { ...view, ordered, updates, restoring, retire: () => { current = false } }
}

test('cold restore gives Desktop eight milliseconds between groups of eight native updates', async t => {
  const view = await pausedRestore(t)
  view.natives[8]!.tracking(true)
  assert.deepEqual(view.opens, [], 'An unpublished button cannot start a command')
  t.mock.timers.tick(7)
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.deepEqual(view.updates(), [...Array(8).fill(1), 0, 0])
  t.mock.timers.tick(1)
  assert.equal(await view.restoring, true)
  assert.deepEqual(view.updates(), Array(10).fill(1))
  assert.deepEqual(view.natives.map(n => n.snapshots[0]!.title), view.ordered.map(b => b.install.menuRecords()[0]!.button!.title))
  assert.deepEqual(view.errors, [])
})

for (const reason of ['close', 'session close', 'quit', 'supersede'] as const) test(`cold restore discards an unfinished group on ${reason}`, async t => {
  const view = await pausedRestore(t)
  let next: Promise<boolean> | undefined
  if (reason === 'quit') view.retire()
  else if (reason === 'supersede') next = view.menus.restore()
  else view.menus.close(reason === 'session close' ? 'retired' : undefined)
  if (reason === 'quit') t.mock.timers.tick(8)
  // Explicit closure and replacement must wake a sleeping restore even if the timer never fires.
  assert.equal(await view.restoring, false)
  assert.deepEqual(view.updates(), [...Array(8).fill(1), 0, 0])
  assert.deepEqual(view.natives.map(n => n.closes), Array(10).fill(1))
  for (const native of view.natives) native.tracking(true)
  assert.deepEqual(view.opens, [])
  if (next) {
    t.mock.timers.reset()
    assert.equal(await next, true)
    assert.deepEqual(view.updates().slice(10), Array(10).fill(1))
  }
  view.menus.close()
  assert.ok(view.natives.every(n => n.closes === 1))
  assert.deepEqual(view.errors, [])
})

test('a replacement started by the last native update in a group can restore every button', async t => {
  const { first } = await tenInstalledMenus(t)
  const started = Promise.withResolvers<void>()
  let replacement: Promise<boolean> | undefined
  const view = roster(first.catalog, {}, count => {
    if (count !== 8) return
    replacement = view.menus.restore()
    started.resolve()
  })
  t.after(() => view.menus.close())
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const original = view.menus.restore()
  await Promise.race([started.promise, original])
  assert.ok(replacement)
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.ok(view.natives.slice(0, 10).every(n => n.closes === 1), 'Retire old handles before the replacement scans the roster')
  assert.equal(await original, false)
  t.mock.timers.reset()
  assert.equal(await replacement, true)
  assert.deepEqual(view.natives.slice(10).map(n => n.snapshots.length), Array(10).fill(1))
  assert.deepEqual(view.errors, [])
})

test('cold restore preserves live menu changes when cancelled between updates', async t => {
  const view = await pausedRestore(t)
  for (const i of [0, 8]) {
    const { install, candidate } = view.ordered[i]!, saved = install.menuRecords()[0]!
    view.menus.accept({ webContentsId: 31 }, { type: 'ready', extensionId: candidate.extensionId,
      sessionId: 'active-' + i, revision: 1, root: liveTree('Live ' + i, 'action-1') },
      { install, command: saved.command, digest: saved.digest, launch: saved.launch })
  }
  view.retire()
  t.mock.timers.tick(8)
  assert.equal(await view.restoring, false)
  assert.deepEqual(view.natives.filter(n => !n.closes).map(n => n.snapshots.at(-1)?.title), ['Live 0', 'Live 8'])
  view.menus.close()
  assert.ok(view.natives.every(n => n.closes === 1))
})

for (const batch of [true, false]) test(`cold restore uses fresh buttons and omits removed activations after yielding (${batch ? 'batch' : 'single'})`, async t => {
  const view = await pausedRestore(t, batch)
  const edited = view.ordered[8]!, removed = view.ordered[9]!
  const saved = edited.install.menuRecords()[0]!
  edited.install.updateMenuButton(edited.candidate.extensionId, saved.command, saved.digest, saved.launch, button('Edited While Waiting'))
  removed.install.deactivateMenu('run', removed.candidate.digest)
  t.mock.timers.tick(8)
  assert.equal(await view.restoring, true)
  assert.deepEqual(view.natives[8]!.snapshots.map(s => s.title), ['Edited While Waiting'])
  assert.deepEqual(view.natives[9]!.snapshots, [])
  assert.equal(view.natives[9]!.closes, 1)
  view.natives[9]!.tracking(true)
  view.natives[8]!.tracking(true)
  assert.deepEqual(view.opens.map(o => o.saved), edited.install.menuRecords())
  assert.deepEqual(view.errors, [])
})

for (const change of ['disabled installation', 'changed launch', 'edited script', 'replaced catalog'] as const) test(`cold restore refuses the next group after detecting a change (${change})`, async t => {
  const view = await pausedRestore(t, true)
  const { root, install, candidate } = view.ordered[8]!
  if (change === 'disabled installation') install.disable()
  if (change === 'changed launch') {
    const launch = { arguments: { query: 'Replacement' } }
    install.activateMenu('run', launch, candidate.digest)
    install.updateMenuButton(candidate.extensionId, 'run', candidate.digest, launch, button('Other Launch'))
  }
  if (change === 'edited script') {
    const path = join(install.runtimeDir()!, 'run.js')
    const body = readFileSync(path)
    body[0] = body[0]! ^ 1
    writeFileSync(path, body, { flag: 'r+' })
  }
  if (change === 'replaced catalog') {
    const token = randomUUID()
    for (const name of ['catalog.v1.json', ...view.ordered.map(b => join(b.id, 'member.v1.json'))]) {
      const path = join(root, 'catalog', name)
      writeFileSync(path, JSON.stringify({ ...JSON.parse(readFileSync(path, 'utf8')), token }))
    }
  }
  t.mock.timers.tick(8)
  if (change === 'replaced catalog') await assert.rejects(view.restoring, /catalog changed/)
  else assert.equal(await view.restoring, false)
  assert.deepEqual(view.updates(), [...Array(8).fill(1), 0, 0])
  assert.ok(view.natives.every(n => n.closes === 1))
})

test('cold restore checks the whole next group before drawing any of its buttons', async t => {
  const view = await pausedRestore(t)
  view.ordered[9]!.install.disable()
  t.mock.timers.tick(8)
  assert.equal(await view.restoring, false)
  assert.deepEqual(view.updates(), [...Array(8).fill(1), 0, 0])
  assert.ok(view.natives.every(n => n.closes === 1))
})

test('cold restore keeps a live replacement and retries incomplete cleanup after a cancelled group', async t => {
  const view = await pausedRestore(t)
  const { install, candidate } = view.ordered[8]!, saved = install.menuRecords()[0]!
  const target = { install, command: saved.command, digest: saved.digest, launch: saved.launch }
  view.menus.accept({ webContentsId: 31 }, { type: 'ready', extensionId: candidate.extensionId,
    sessionId: 'active', revision: 1, root: liveTree('Replaced', 'action-1') }, target)
  view.natives[9]!.failClose = true
  view.retire()
  t.mock.timers.tick(8)
  await assert.rejects(view.restoring, /close failed/)
  assert.deepEqual(view.natives[8]!.snapshots.map(s => s.title), ['Replaced'])
  assert.equal(view.natives[8]!.closes, 0)
  assert.equal(view.natives[9]!.closes, 1)
  view.menus.close()
  assert.deepEqual(view.natives.map(n => n.closes), [...Array(9).fill(1), 2])
})

test('readSavedMenuBatch verifies every group after all reads and before restore publication', async t => {
  const { first, bundles } = await tenInstalledMenus(t)
  const groupSizes: number[] = []
  const verificationCalls: Array<{ group: number; readGroups: number; jobCount: number; nativeCount: number }> = []
  let view!: ReturnType<typeof roster>
  const port: SavedMenuBatchPort = { readSavedMenuBatch(jobs) {
    groupSizes.push(jobs.length)
    const group = groupSizes.length
    return verifiedBatchOutputs(jobs, bundles, () => {
      verificationCalls.push({ group, readGroups: groupSizes.length, jobCount: jobs.length, nativeCount: view.natives.length })
      return jobs.map(() => true)
    })
  } }
  view = roster(first.catalog, port as unknown as Partial<Parameters<typeof createUserRaycastDesktopMenus>[0]>)
  t.after(() => view.menus.close())

  assert.equal(await view.menus.restore(), true)
  assert.deepEqual(groupSizes, [8, 2])
  assert.deepEqual(verificationCalls, [
    { group: 1, readGroups: 2, jobCount: 8, nativeCount: 0 },
    { group: 2, readGroups: 2, jobCount: 2, nativeCount: 0 },
  ], 'Each result array is checked once after both native reads and before any button is created')
  assert.deepEqual(view.natives.map(record => record.snapshots.at(-1)?.title).sort(),
    ['Saved Batch One', ...Array.from({ length: 9 }, (_, index) => `Saved Batch ${index + 1}`)].sort())
  assert.deepEqual(view.natives.map(record => record.closes), Array(10).fill(0))
  assert.deepEqual(view.opens, [])
  assert.deepEqual(view.sends, [])
  assert.deepEqual(view.errors, [])
  view.menus.close()
  assert.deepEqual(view.natives.map(record => record.closes), Array(10).fill(1))
})

for (const changed of [false, true]) test(`a pending native batch joins before restore publication${changed ? ' and rejects a late edit' : ''}`, async t => {
  const { first, bundles } = await tenInstalledMenus(t)
  const secondId = bundles.map(bundle => bundle.id).sort()[8]!
  const secondDirectory = join(first.root, 'catalog', secondId, 'current')
  const events: string[] = []
  let active = false, sawSecondPlan = false, group = 0
  let earlierFile: string | undefined, publishedInMicrotask: number | undefined
  const lstatSync = fs.lstatSync
  const inspect = t.mock.method(fs, 'lstatSync', ((path: fs.PathLike, ...args: unknown[]) => {
    if (active && path === secondDirectory && !sawSecondPlan) {
      sawSecondPlan = true
      events.push('Plan Second Group')
    }
    return (lstatSync as (...args: unknown[]) => unknown)(path, ...args)
  }) as typeof fs.lstatSync)
  syncBuiltinESMExports()

  const readSavedMenuBatch = (jobs: readonly SavedMenuBatchJob[]) => {
    assert.equal(active, false)
    const index = ++group
    events.push(`Start ${index}`)
    if (index === 1) {
      earlierFile = jobs[0]![1].find(([path]) => path.endsWith('/run.js'))?.[0]
      assert.ok(earlierFile)
      queueMicrotask(() => { publishedInMicrotask = view.natives.length })
    }
    const result = verifiedBatchOutputs(jobs, bundles, () => {
      events.push(`Check ${index}`)
      assert.equal(view.natives.length, 0)
      return jobs.map(([, files]) => files.every(([path, , dev, ino, mode, size, mtime, ctime]) => {
        const actual = lstatSync(path, { bigint: true })
        return actual.dev === dev && actual.ino === ino && actual.mode === mode && actual.size === size
          && actual.mtimeNs === mtime && actual.ctimeNs === ctime
      }))
    })
    active = true
    return () => {
      assert.equal(active, true)
      active = false
      events.push(`Join ${index}`)
      if (index === 2 && changed) {
        const bytes = readFileSync(earlierFile!)
        bytes[0] = bytes[0]! ^ 1
        writeFileSync(earlierFile!, bytes, { flag: 'r+' })
      }
      return result
    }
  }
  const view = roster(first.catalog, { readSavedMenuBatch })
  t.after(() => view.menus.close())
  try {
    assert.equal(await view.menus.restore(), !changed)
  } finally {
    inspect.mock.restore()
    syncBuiltinESMExports()
  }
  assert.deepEqual(events, ['Start 1', 'Plan Second Group', 'Join 1', 'Start 2', 'Join 2', 'Check 1', 'Check 2'])
  assert.equal(active, false)
  assert.equal(publishedInMicrotask, changed ? 0 : 10)
  assert.equal(view.natives.length, changed ? 0 : 10)
  assert.deepEqual([view.opens, view.sends, view.errors], [[], [], []])
})

test('readSavedMenuBatch refuses a sparse revision vector with an inherited verdict', async t => {
  const { first, bundles } = await tenInstalledMenus(t)
  const groupSizes: number[] = []
  const verificationCalls: Array<{ group: number; readGroups: number; jobCount: number; nativeCount: number }> = []
  let view!: ReturnType<typeof roster>
  const port: SavedMenuBatchPort = { readSavedMenuBatch(jobs) {
    groupSizes.push(jobs.length)
    const group = groupSizes.length
    return verifiedBatchOutputs(jobs, bundles, () => {
      verificationCalls.push({ group, readGroups: groupSizes.length, jobCount: jobs.length, nativeCount: view.natives.length })
      if (group !== 1) return jobs.map(() => true)
      const sparse = new Array<boolean>(jobs.length)
      for (let index = 1; index < sparse.length; index++) sparse[index] = true
      Object.setPrototypeOf(sparse, Object.create(Array.prototype, { 0: { value: true } }))
      return sparse
    })
  } }
  view = roster(first.catalog, port as unknown as Partial<Parameters<typeof createUserRaycastDesktopMenus>[0]>)
  t.after(() => view.menus.close())

  assert.equal(await view.menus.restore(), false, 'A missing verdict fails closed for the full restored roster')
  assert.deepEqual(groupSizes, [8, 2])
  assert.deepEqual(verificationCalls, [
    { group: 1, readGroups: 2, jobCount: 8, nativeCount: 0 },
    { group: 2, readGroups: 2, jobCount: 2, nativeCount: 0 },
  ], 'Each examined result array is checked exactly once after both native reads')
  assert.deepEqual(view.natives, [])
  assert.deepEqual(view.opens, [])
  assert.deepEqual(view.sends, [])
  assert.deepEqual(view.errors, [])
})

type CurrentRead = { generation: number; requestedLength: number; viewBytes: number; backingBytes: number; bytesRead: number }
function watchCurrentRun(t: TestContext, targetPath: string, beforeRead?: (generation: number) => void) {
  const opened = new Map<number, { path: string; generation: number }>(), reads: CurrentRead[] = []
  let targetOpens = 0, active = false
  const originalOpenSync = fs.openSync, originalReadSync = fs.readSync, originalCloseSync = fs.closeSync
  const openMock = t.mock.method(fs, 'openSync', ((file: fs.PathLike, ...args: unknown[]) => {
    const fd = (originalOpenSync as (...values: unknown[]) => number).apply(fs, [file, ...args])
    const path = String(file), generation = path === targetPath ? ++targetOpens : 0
    opened.set(fd, { path, generation })
    return fd
  }) as typeof fs.openSync)
  const closeMock = t.mock.method(fs, 'closeSync', ((fd: number) => {
    const result = originalCloseSync.call(fs, fd)
    opened.delete(fd)
    return result
  }) as typeof fs.closeSync)
  const readMock = t.mock.method(fs, 'readSync', ((fd: number, buffer: NodeJS.ArrayBufferView, ...args: unknown[]) => {
    const selected = opened.get(fd)
    if (active && selected?.path === targetPath) beforeRead?.(selected.generation)
    const bytesRead = (originalReadSync as (...values: unknown[]) => number).apply(fs, [fd, buffer, ...args])
    if (active && selected?.path === targetPath) {
      const requestedLength = typeof args[1] === 'number' ? args[1] : buffer.byteLength
      reads.push({ generation: selected.generation, requestedLength, viewBytes: buffer.byteLength,
        backingBytes: buffer.buffer.byteLength, bytesRead })
    }
    return bytesRead
  }) as typeof fs.readSync)
  syncBuiltinESMExports()
  return {
    reads,
    targetOpens: () => targetOpens,
    start() { active = true },
    stop() {
      active = false
      readMock.mock.restore(); closeMock.mock.restore(); openMock.mock.restore()
      syncBuiltinESMExports()
    },
  }
}

test('saved menu restoration brackets each saved-state read with two directory admissions', async t => {
  const first = await installed(t, { buttonTitle: 'Saved Batch One' })
  const second = await addInstalled(first.catalog, first.root, 'menu-fixture-second', 'Batch Two')
  const bundles = [first, second]
  const stateFiles = bundles.map(bundle => bundle.install.statePath(bundle.candidate.extensionId) + '.menu-commands.v1.json')
  const directoriesByFile = new Map(stateFiles.map(path => [path, dirname(path)] as const))
  const watchedDirectories = new Set(directoriesByFile.values())
  const events: Array<{ kind: 'directory' | 'file'; path: string }> = []
  let observing = false
  const originalOpenSync = fs.openSync
  const openMock = t.mock.method(fs, 'openSync', ((file: fs.PathLike, ...args: unknown[]) => {
    const path = String(file)
    if (observing && watchedDirectories.has(path)) events.push({ kind: 'directory', path })
    else if (observing && stateFiles.includes(path)) events.push({ kind: 'file', path })
    return (originalOpenSync as (...values: unknown[]) => number).apply(fs, [file, ...args])
  }) as typeof fs.openSync)
  syncBuiltinESMExports()

  let view!: ReturnType<typeof roster>
  const port: SavedMenuBatchPort = { readSavedMenuBatch(jobs) {
    const outputs = jobs.map(job => batchOutput(job, bundles))
    observing = true
    return outputs
  } }
  view = roster(first.catalog, port as unknown as Partial<Parameters<typeof createUserRaycastDesktopMenus>[0]>)
  t.after(() => view.menus.close())

  let restored: boolean
  try {
    restored = await view.menus.restore()
  } finally {
    observing = false
    openMock.mock.restore()
    syncBuiltinESMExports()
  }

  assert.equal(restored, true)
  assert.deepEqual(view.natives.map(record => record.snapshots.at(-1)?.title).sort(), ['Saved Batch One', 'Saved Batch Two'])
  for (const path of stateFiles) {
    const fileIndex = events.findIndex(event => event.kind === 'file' && event.path === path)
    assert.notEqual(fileIndex, -1, `The final saved-state bytes must be opened for ${path}`)
    assert.equal(events.filter(event => event.kind === 'file' && event.path === path).length, 1)
    const directory = directoriesByFile.get(path)!
    const before = events.slice(0, fileIndex).filter(event => event.kind === 'directory' && event.path === directory).length
    const after = events.slice(fileIndex + 1).filter(event => event.kind === 'directory' && event.path === directory).length
    assert.ok(before > 0, 'The state directory is admitted before reading saved bytes')
    assert.ok(after > 0, 'The state directory ancestry is checked again after reading saved bytes')
    const admissionOpenLimit = directory === fs.realpathSync(directory) ? 4 : 2
    assert.ok(before + after <= admissionOpenLimit,
      `Each saved-state read uses two bracketing admissions; observed ${before} opens before and ${after} after (limit ${admissionOpenLimit})`)
  }
  assert.deepEqual(view.natives.map(record => record.closes), [0, 0])
  assert.deepEqual(view.opens, [])
  assert.deepEqual(view.sends, [])
  assert.deepEqual(view.errors, [])
  view.menus.close()
  assert.deepEqual(view.natives.map(record => record.closes), [1, 1])
})

test('saved menu restoration rejects a state directory replacement before reading its bytes', async t => {
  const first = await installed(t, { buttonTitle: 'Saved Batch One' })
  const second = await addInstalled(first.catalog, first.root, 'menu-fixture-second', 'Batch Two')
  const stateFile = first.install.statePath(first.candidate.extensionId) + '.menu-commands.v1.json'
  const stateDir = dirname(stateFile), stateName = basename(stateFile)
  const canonicalStateDir = fs.realpathSync(stateDir)
  const original = readFileSync(stateFile)
  const heldOriginal = stateDir + '.observed-original'
  const preparedReplacement = stateDir + '.prepared-replacement'
  const changed = JSON.parse(original.toString('utf8')) as { records: Array<{ button: { title: string } }> }
  changed.records[0]!.button.title = 'Replacement State'
  const replacement = Buffer.from(JSON.stringify(changed))
  mkdirSync(preparedReplacement, { mode: 0o700 })
  writeFileSync(join(preparedReplacement, stateName), replacement, { flag: 'wx', mode: 0o600 })

  const watch = watchCurrentRun(t, stateFile)
  const originalRealpathSync = fs.realpathSync
  let armed = false, replaced = false, oldObservation: string | undefined
  const realpathMock = t.mock.method(fs, 'realpathSync', ((path: fs.PathLike, ...args: unknown[]) => {
    const observed = (originalRealpathSync as (...values: unknown[]) => string).apply(fs, [path, ...args])
    if (armed && String(path) === stateDir && !replaced) {
      oldObservation = observed
      fs.renameSync(stateDir, heldOriginal)
      fs.renameSync(preparedReplacement, stateDir)
      replaced = true
    }
    return observed
  }) as typeof fs.realpathSync)
  syncBuiltinESMExports()

  const bundles = [first, second]
  const port: SavedMenuBatchPort = { readSavedMenuBatch(jobs) {
    const outputs = jobs.map(job => batchOutput(job, bundles))
    armed = true
    watch.start()
    return outputs
  } }
  const view = roster(first.catalog, port as unknown as Partial<Parameters<typeof createUserRaycastDesktopMenus>[0]>)
  t.after(() => view.menus.close())

  try {
    await assert.rejects(view.menus.restore(), /state/i)
  } finally {
    armed = false
    realpathMock.mock.restore()
    syncBuiltinESMExports()
    watch.stop()
  }

  assert.equal(replaced, true, 'The original state directory is replaced after realpath returns its original observation')
  assert.equal(oldObservation, canonicalStateDir)
  assert.equal(watch.reads.reduce((total, read) => total + read.bytesRead, 0), 0,
    'No saved-state bytes may be read from the replacement directory')
  assert.deepEqual(view.natives, [], 'A replaced saved-state directory refuses publication before any native button')
  assert.deepEqual(readFileSync(stateFile), replacement, 'The valid replacement state remains in place')
  assert.deepEqual(readFileSync(join(heldOriginal, stateName)), original, 'The observed original state remains preserved')
  assert.deepEqual(view.opens, [])
  assert.deepEqual(view.sends, [])
  assert.deepEqual(view.errors, [])
})

test('saved menu restoration rejects an inode replacement before reading its bytes', async t => {
  const f = await installed(t, { buttonTitle: 'Saved Run' })
  const second = await addInstalled(f.catalog, f.root, 'menu-fixture-second', 'Batch Two')
  const stateFile = f.install.statePath(f.candidate.extensionId) + '.menu-commands.v1.json'
  const original = readFileSync(stateFile)
  const heldOriginal = stateFile + '.observed-original'
  const changed = JSON.parse(original.toString('utf8')) as { records: Array<{ button: { title: string } }> }
  changed.records[0]!.button.title = 'Replacement State'
  const replacement = Buffer.from(JSON.stringify(changed))
  const watch = watchCurrentRun(t, stateFile)
  let observing = false, replaced = false
  const originalLstatSync = fs.lstatSync
  const lstatMock = t.mock.method(fs, 'lstatSync', ((path: fs.PathLike, ...args: unknown[]) => {
    const stat = (originalLstatSync as (...values: unknown[]) => fs.Stats).apply(fs, [path, ...args])
    if (observing && String(path) === stateFile && !replaced) {
      fs.renameSync(stateFile, heldOriginal)
      writeFileSync(stateFile, replacement, { flag: 'wx', mode: 0o600 })
      replaced = true
    }
    return stat
  }) as typeof fs.lstatSync)
  syncBuiltinESMExports()

  const port: SavedMenuBatchPort = { readSavedMenuBatch(jobs) {
    const outputs = jobs.map(job => batchOutput(job, [f, second]))
    observing = true
    watch.start()
    return outputs
  } }
  const view = roster(f.catalog, port as unknown as Partial<Parameters<typeof createUserRaycastDesktopMenus>[0]>)
  t.after(() => view.menus.close())

  try {
    await assert.rejects(view.menus.restore(), /state/i)
  } finally {
    observing = false
    lstatMock.mock.restore()
    syncBuiltinESMExports()
    watch.stop()
  }

  assert.equal(replaced, true, 'The original inode is replaced after its first final-read lstat')
  assert.equal(watch.reads.reduce((total, read) => total + read.bytesRead, 0), 0, 'No bytes may be read from the replacement inode')
  assert.deepEqual(view.natives, [], 'A replaced saved-state inode refuses publication before any native button')
  assert.deepEqual(readFileSync(stateFile), replacement, 'The replacement contents remain in place')
  assert.deepEqual(readFileSync(heldOriginal), original, 'The observed original remains preserved beside the replacement')
  assert.deepEqual(view.opens, [])
  assert.deepEqual(view.sends, [])
  assert.deepEqual(view.errors, [])
})

test('saved menu restoration yields before publishing its authenticated batch', async t => {
  const f = await installed(t, { buttonTitle: 'Saved Run' }), view = roster(f.catalog)
  t.after(() => view.menus.close())
  const restoring = view.menus.restore()
  assert.equal(view.natives.length, 0, 'Restoration must return control before publishing native buttons')
  await restoring
  assert.equal(view.natives.length, 1)
  assert.equal(view.natives[0]!.snapshots.at(-1)!.title, 'Saved Run')
  assert.deepEqual(view.opens, [])
  assert.deepEqual(view.errors, [])
})

test('saved menu restoration authenticates one bundle per discovery and reads no unrelated subtitles', async t => {
  const f = await installed(t, { buttonTitle: 'Saved Run' }), view = roster(f.catalog)
  t.after(() => view.menus.close())
  for (const command of ['run', 'other']) f.install.updateCommandMetadata(f.candidate.extensionId, command, f.candidate.digest, { subtitle: `Private ${command} subtitle` })

  const opened: string[] = [], originalOpenSync = fs.openSync
  const injected = t.mock.method(fs, 'openSync', ((file: fs.PathLike, ...args: unknown[]) => {
    const path = String(file)
    if (path.endsWith('/current/run.js')) opened.push(path)
    if (path.endsWith('.command-metadata.v1.json')) opened.push(path)
    return (originalOpenSync as (...args: unknown[]) => number)(file, ...args)
  }) as typeof fs.openSync)
  syncBuiltinESMExports()
  try {
    await view.menus.restore()
  } finally {
    injected.mock.restore()
    syncBuiltinESMExports()
  }

  assert.deepEqual({
    installedBundleReads: opened.filter(path => path.endsWith('/current/run.js')).length,
    subtitleStoreReads: opened.filter(path => path.endsWith('.command-metadata.v1.json')).length,
  }, { installedBundleReads: 2, subtitleStoreReads: 0 }, 'Discovery and final authorization authenticate once each without reading unrelated command subtitles')
  assert.equal(view.natives.length, 1)
  assert.equal(view.natives[0]!.snapshots.at(-1)!.title, 'Saved Run')
  assert.equal(view.natives[0]!.closes, 0)
  assert.deepEqual(view.opens, [])
  assert.deepEqual(view.sends, [])
  assert.deepEqual(view.errors, [])
  view.menus.close()
  assert.equal(view.natives[0]!.closes, 1)
})

test('saved menu restoration reads a large installed command in bounded scratch windows twice', async t => {
  const size = 4 * 1024 * 1024, prefix = "throw Error('Restore must keep command code cold')\n//"
  const script = prefix + 'x'.repeat(size - Buffer.byteLength(prefix))
  assert.equal(Buffer.byteLength(script), size)
  const f = await installed(t, { buttonTitle: 'Large Saved Run', script }), view = roster(f.catalog)
  t.after(() => view.menus.close())
  const runtime = f.install.runtimeDir()
  assert.ok(runtime)
  const watch = watchCurrentRun(t, join(runtime, 'run.js'))
  let restored: boolean
  try {
    watch.start()
    restored = await view.menus.restore()
  } finally { watch.stop() }

  assert.equal(restored, true)
  assert.equal(watch.targetOpens(), 2, 'Discovery and final authorization must each read the installed command')
  assert.deepEqual([...new Set(watch.reads.map(read => read.generation))].sort(), [1, 2])
  for (const generation of [1, 2]) {
    const selected = watch.reads.filter(read => read.generation === generation)
    assert.ok(selected.length > 0)
    assert.equal(selected.reduce((total, read) => total + read.bytesRead, 0), size)
    for (const read of selected) {
      assert.ok(read.requestedLength <= 256 * 1024)
      assert.ok(read.viewBytes <= 256 * 1024)
      assert.ok(read.backingBytes <= 256 * 1024)
    }
  }
  assert.equal(view.natives.length, 1)
  assert.equal(view.natives[0]!.snapshots.at(-1)!.title, 'Large Saved Run')
  assert.equal(view.natives[0]!.closes, 0)
  assert.deepEqual(view.opens, [])
  assert.deepEqual(view.sends, [])
  assert.deepEqual(view.errors, [])
  view.menus.close()
  assert.equal(view.natives[0]!.closes, 1)
})

test('a new current-bundle leaf during final command authentication withholds the restored button', async t => {
  const f = await installed(t, { buttonTitle: 'Saved Run' }), view = roster(f.catalog)
  t.after(() => view.menus.close())
  const runtime = f.install.runtimeDir()
  assert.ok(runtime)
  const targetPath = join(runtime, 'run.js'), addedPath = join(runtime, 'unreviewed.js')
  let inserted = false
  const watch = watchCurrentRun(t, targetPath, generation => {
    if (generation === 2 && !inserted) {
      writeFileSync(addedPath, "throw Error('Unreviewed current-bundle leaf')\n", { flag: 'wx', mode: 0o600 })
      inserted = true
    }
  })
  let restored: boolean
  try {
    watch.start()
    restored = await view.menus.restore()
  } finally { watch.stop() }

  assert.equal(watch.targetOpens(), 2, 'The second command read is final authentication after directory enumeration')
  assert.equal(inserted, true)
  assert.equal(readFileSync(addedPath, 'utf8'), "throw Error('Unreviewed current-bundle leaf')\n")
  assert.equal(restored, false)
  assert.equal(view.natives.length, 0)
  assert.deepEqual(view.opens, [])
  assert.deepEqual(view.sends, [])
  assert.deepEqual(view.errors, [])
})

test('malformed saved menu state is reported once and skips cold button restoration', async t => {
  const f = await installed(t, { buttonTitle: 'Saved Run' }), view = roster(f.catalog)
  t.after(() => view.menus.close())
  const sidecar = f.install.statePath(f.candidate.extensionId) + '.menu-commands.v1.json', malformed = Buffer.from('{malformed saved menu state')
  writeFileSync(sidecar, malformed)

  assert.equal(await view.menus.restore(), true)
  assert.equal(view.natives.length, 0)
  assert.equal(view.errors.length, 1)
  assert.match(view.errors[0]!.message, /state/i)
  assert.deepEqual(readFileSync(sidecar), malformed)
  assert.deepEqual(view.opens, [])
  assert.deepEqual(view.sends, [])
})

test('malformed saved menu state at final authorization rejects before any button publication', async t => {
  const f = await installed(t, { buttonTitle: 'Saved Run' }), view = roster(f.catalog)
  t.after(() => view.menus.close())
  const sidecar = f.install.statePath(f.candidate.extensionId) + '.menu-commands.v1.json', malformed = Buffer.from('{malformed final saved menu state')
  const restoring = view.menus.restore()
  await new Promise<void>(resolve => setImmediate(resolve))
  writeFileSync(sidecar, malformed)

  await assert.rejects(restoring, /state/i)
  assert.equal(view.natives.length, 0)
  assert.deepEqual(view.errors, [])
  assert.deepEqual(readFileSync(sidecar), malformed)
  assert.deepEqual(view.opens, [])
  assert.deepEqual(view.sends, [])
})

test('disabled installs keep malformed saved menu state inert during restoration', async t => {
  const f = await installed(t, { buttonTitle: 'Saved Run' }), view = roster(f.catalog)
  t.after(() => view.menus.close())
  f.install.disable()
  const sidecar = f.install.statePath(f.candidate.extensionId) + '.menu-commands.v1.json', malformed = Buffer.from('{disabled malformed state')
  writeFileSync(sidecar, malformed)

  assert.equal(await view.menus.restore(), true)
  assert.equal(view.natives.length, 0)
  assert.deepEqual(view.errors, [])
  assert.deepEqual(readFileSync(sidecar), malformed)
  assert.deepEqual(view.opens, [])
  assert.deepEqual(view.sends, [])
})

test('a foreign approved namespace still rejects malformed saved state before button or error publication', async t => {
  const f = await installed(t, { buttonTitle: 'Saved Run' }), view = roster(f.catalog)
  t.after(() => view.menus.close())
  const manifestPath = join(f.source, 'package.json'), manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  manifest.name = 'foreign-fixture'; manifest.author = 'Foreign Author'
  writeFileSync(manifestPath, JSON.stringify(manifest))
  const replacement = f.install.prepare(f.source, 'run')
  f.install.approve(replacement.digest); f.install.enable()
  const sidecar = f.install.statePath(replacement.extensionId) + '.menu-commands.v1.json', malformed = Buffer.from('{foreign malformed state')
  writeFileSync(sidecar, malformed)

  await assert.rejects(view.menus.restore(), /namespace/i)
  assert.equal(view.natives.length, 0)
  assert.deepEqual(view.errors, [])
  assert.deepEqual(readFileSync(sidecar), malformed)
  assert.deepEqual(view.opens, [])
  assert.deepEqual(view.sends, [])
})

for (const reason of ['close', 'session close', 'caller retirement'] as const) test(`pending saved menu restoration stops after ${reason}`, async t => {
  const f = await installed(t, { buttonTitle: 'Saved Run' }), view = roster(f.catalog)
  t.after(() => view.menus.close())
  let current = true
  const restoring = view.menus.restore(() => current)
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(view.natives.length, 0)
  if (reason === 'caller retirement') current = false
  else view.menus.close(reason === 'session close' ? 'retired-session' : undefined)
  assert.equal(await restoring, false)
  assert.equal(view.natives.length, 0)
  assert.deepEqual(view.errors, [])
  assert.equal(await view.menus.restore(), true, 'A later explicit restore remains available')
  assert.equal(view.natives.length, 1)
})

test('a newer restoration supersedes its pending saved button batch', async t => {
  const f = await installed(t, { buttonTitle: 'Old Button' }), view = roster(f.catalog)
  t.after(() => view.menus.close())
  const old = view.menus.restore()
  await new Promise<void>(resolve => setImmediate(resolve))
  f.install.updateMenuButton('menu-fixture', 'run', f.candidate.digest, { arguments: { query: 'Saved query 李' } }, button('New Button'))
  const latest = view.menus.restore()
  assert.deepEqual(await Promise.all([old, latest]), [false, true])
  assert.equal(view.natives.length, 1)
  assert.equal(view.natives[0]!.snapshots.at(-1)!.title, 'New Button')
})

test('a live menu accepted during restoration keeps its current rows', async t => {
  const f = await installed(t, { buttonTitle: 'Saved Run' }), view = roster(f.catalog)
  t.after(() => view.menus.close())
  const restoring = view.menus.restore()
  await new Promise<void>(resolve => setImmediate(resolve))
  const saved = f.install.menuRecords()[0]!, target = { install: f.install, command: saved.command, digest: saved.digest, launch: saved.launch }
  view.menus.accept({ webContentsId: 31 }, { type: 'ready', extensionId: 'menu-fixture', sessionId: 'live-session', revision: 1, root: liveTree('Live Rows', 'action-1') }, target)
  assert.equal(await restoring, true)
  assert.equal(view.natives.length, 1)
  assert.equal(view.natives[0]!.snapshots.at(-1)!.title, 'Live Rows')
  assert.deepEqual(view.opens, [])
})

test('removing a saved activation during a yielded restore cannot resurrect its button', async t => {
  const f = await installed(t, { buttonTitle: 'Saved Run' }), view = roster(f.catalog)
  t.after(() => view.menus.close())
  const restoring = view.menus.restore()
  await new Promise<void>(resolve => setImmediate(resolve))
  f.install.deactivateMenu('run', f.candidate.digest)
  assert.equal(await restoring, true)
  assert.equal(view.natives.length, 0)
})

test('the final publication uses a freshly read saved button', async t => {
  const f = await installed(t, { buttonTitle: 'Old Button' }), view = roster(f.catalog)
  t.after(() => view.menus.close())
  const restoring = view.menus.restore()
  await new Promise<void>(resolve => setImmediate(resolve))
  f.install.updateMenuButton('menu-fixture', 'run', f.candidate.digest, { arguments: { query: 'Saved query 李' } }, button('Current Button'))
  assert.equal(await restoring, true)
  assert.equal(view.natives.length, 1)
  assert.equal(view.natives[0]!.snapshots.at(-1)!.title, 'Current Button')
})

for (const reason of ['disable', 'digest', 'launch'] as const) test(`staged buttons are withheld after a ${reason} change`, async t => {
  const f = await installed(t, { buttonTitle: 'Saved Run' }), view = roster(f.catalog)
  t.after(() => view.menus.close())
  const restoring = view.menus.restore()
  await new Promise<void>(resolve => setImmediate(resolve))
  if (reason === 'disable') f.install.disable()
  else if (reason === 'digest') {
    writeFileSync(join(f.source, 'run.js'), "throw Error('Changed inert menu fixture')")
    const candidate = f.install.prepare(f.source, 'run'); f.install.approve(candidate.digest); f.install.enable()
  } else {
    f.install.activateMenu('run', { arguments: { query: 'Changed query' } }, f.candidate.digest)
    f.install.updateMenuButton('menu-fixture', 'run', f.candidate.digest, { arguments: { query: 'Changed query' } }, button('Changed Button'))
  }
  assert.equal(await restoring, false)
  assert.equal(view.natives.length, 0)
})

test('a staged installation is namespace-checked again before any button is published', async t => {
  const f = await installed(t, { buttonTitle: 'Saved Run' }), view = roster(f.catalog)
  t.after(() => view.menus.close())
  const restoring = view.menus.restore()
  await new Promise<void>(resolve => setImmediate(resolve))
  const path = join(f.source, 'package.json'), manifest = JSON.parse(readFileSync(path, 'utf8'))
  manifest.name = 'replaced-namespace'; manifest.author = 'Replaced Author'
  writeFileSync(path, JSON.stringify(manifest))
  const replacement = f.install.prepare(f.source, 'run'); f.install.approve(replacement.digest); f.install.enable()
  await assert.rejects(restoring, /namespace/i)
  assert.equal(view.natives.length, 0)
})

test('a later namespace change aborts the whole yielded batch before native publication', async t => {
  const f = await installed(t, { buttonTitle: 'First Button' })
  const manifestPath = join(f.source, 'package.json'), manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  manifest.name = 'second-fixture'; manifest.author = 'Second Author'
  writeFileSync(manifestPath, JSON.stringify(manifest))
  const candidate = await f.catalog.prepare(f.source, 'run'), second = await f.catalog.approve(candidate.digest)
  second.install.enable(); second.install.activateMenu('run', { arguments: { query: 'Second' } }, candidate.digest)
  second.install.updateMenuButton('second-fixture', 'run', candidate.digest, { arguments: { query: 'Second' } }, button('Second Button'))
  const later = f.catalog.installation([...f.catalog.iterateMenuEntries()].at(-1)!.id), view = roster(f.catalog)
  t.after(() => view.menus.close())
  const restoring = view.menus.restore()
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(view.natives.length, 0)
  manifest.name = 'foreign-fixture'; manifest.author = 'Foreign Author'
  writeFileSync(manifestPath, JSON.stringify(manifest))
  const replacement = later.prepare(f.source, 'run'); later.approve(replacement.digest); later.enable()
  await assert.rejects(restoring, /namespace/i)
  assert.equal(view.natives.length, 0)
  assert.deepEqual(view.opens, [])
})

test('restores only saved buttons from enabled current installs and leaves command code and launch callbacks cold', async t => {
  const saved = await installed(t, { buttonTitle: 'Saved Run' }), disabled = await installed(t, { buttonTitle: 'Disabled' }), inactive = await installed(t), nullButton = await installed(t, { buttonTitle: 'Removed' })
  disabled.install.disable()
  nullButton.install.activateMenu('run', { arguments: { query: 'Saved query 李' } }, nullButton.candidate.digest)
  nullButton.install.updateMenuButton('menu-fixture', 'run', nullButton.candidate.digest, { arguments: { query: 'Saved query 李' } }, { type: 'root', props: {}, children: [] })
  const f = roster(saved.catalog); await f.menus.restore()
  assert.equal(f.natives.length, 1); assert.equal(f.natives[0]!.snapshots.at(-1)!.title, 'Saved Run')
  assert.deepEqual(f.opens, []); assert.deepEqual(f.sends, []); assert.deepEqual(f.errors, [])
  for (const inert of [disabled, inactive, nullButton]) {
    const view = roster(inert.catalog); await view.menus.restore()
    assert.equal(view.natives.length, 0)
  }
  assert.equal(inactive.install.menuRecords().length, 0)
})

test('restored tracking launches the saved install, command, digest, and exact launch once while pending', async t => {
  const f = await installed(t, { buttonTitle: 'Saved Run' }), pending = Promise.withResolvers<void>(), opened: unknown[] = []
  let openCount = 0
  const view = roster(f.catalog, { open: (target, saved) => { openCount++; opened.push({ install: target.install, command: target.command, digest: target.digest, saved }); return pending.promise } })
  await view.menus.restore(); const native = view.natives[0]!
  native.tracking(true); native.tracking(true)
  await Promise.resolve()
  assert.equal(openCount, 1)
  const captured = opened[0] as { install: UserRaycastInstall; command: string; digest: string; saved: unknown }
  assert.equal(captured.install.sameInstallation(f.install), true)
  assert.equal(captured.command, 'run'); assert.equal(captured.digest, f.candidate.digest)
  assert.deepEqual(captured.saved, { command: 'run', digest: f.candidate.digest, launch: { launchType: 'userInitiated', arguments: { query: 'Saved query 李' } }, button: { title: 'Saved Run', tooltip: 'Saved Help', icon: 'Circle' } })
  pending.resolve(); await pending.promise
})

test('a same-command and digest target from another install cannot borrow a restored menu', async t => {
  const f = await installed(t, { buttonTitle: 'Saved Run' }), twin = new UserRaycastInstall(join(f.root, 'twin'))
  const candidate = twin.prepare(f.source, 'run'); twin.approve(candidate.digest); twin.enable()
  assert.equal(candidate.digest, f.candidate.digest)
  const view = roster(f.catalog); await view.menus.restore()
  const owner: UserRaycastOwner = { webContentsId: 7 }, message: UserRaycastMessage = { type: 'patch', extensionId: 'menu-fixture', sessionId: 'foreign', revision: 1, root: button('Borrowed') }
  view.menus.accept(owner, message, { install: twin, command: 'run', digest: candidate.digest, launch: { launchType: 'userInitiated', arguments: { query: 'Foreign' } } })
  assert.equal(view.natives.length, 2)
  assert.equal(view.natives[0]!.snapshots.at(-1)!.title, 'Saved Run')
  assert.equal(view.natives[1]!.snapshots.at(-1)!.title, 'Borrowed')
  assert.deepEqual(view.sends, [])
})

test('close revokes cold callbacks, closes every handle, and keeps failed cleanup retryable', async t => {
  const first = await installed(t, { buttonTitle: 'One' })
  first.install.activateMenu('other', {}, first.candidate.digest)
  first.install.updateMenuButton('menu-fixture', 'other', first.candidate.digest, {}, button('Two'))
  const view = roster(first.catalog)
  await view.menus.restore(); assert.equal(view.natives.length, 2)
  const openedBeforeClose = view.opens.length
  const coldTracking = view.natives[0]!.tracking
  view.natives[0]!.failClose = true
  assert.throws(() => view.menus.close(), /close failed/)
  assert.equal(view.natives[0]!.closes, 1); assert.equal(view.natives[1]!.closes, 1)
  coldTracking(true); await Promise.resolve(); assert.equal(view.opens.length, openedBeforeClose)
  view.menus.close()
  assert.equal(view.natives[0]!.closes, 2); assert.equal(view.natives[1]!.closes, 1)
})

test('unsupported restored artwork reports an error without allocating native custody', async t => {
  const f = await installed(t, { buttonTitle: 'Saved Run' }), view = roster(f.catalog, { icon: () => Buffer.from('unsupported') })
  await view.menus.restore()
  assert.equal(view.natives.length, 0)
  assert.match(view.errors[0]?.message ?? '', /icon|artwork/i)
  // The color-picker keeps its existing dedicated adapter and is outside this roster contract.
})

test('suspension revokes old actions, admits the exact reopen immediately to the Host queue, and forgets late closes after a fresh session', async t => {
  const f = await installed(t, { buttonTitle: 'Saved Run' }), released = Promise.withResolvers<void>(), opened: unknown[] = []
  const view = roster(f.catalog, { open: async (target, saved) => { opened.push({ target, saved }); await released.promise } })
  await view.menus.restore()
  const native = view.natives[0]!, owner: UserRaycastOwner = { webContentsId: 23 }
  const saved = f.install.menuRecords()[0]!
  const target = { install: f.install, command: saved.command, digest: saved.digest, launch: saved.launch }
  view.menus.accept(owner, { type: 'ready', extensionId: 'menu-fixture', sessionId: 'session-A', revision: 1, root: liveTree('Live A', 'action-1') }, target)
  const live = native.snapshots.at(-1)!
  view.menus.suspend('session-A')
  const prepared = native.snapshots.at(-1)!
  assert.notEqual(prepared.generation, live.generation)
  assert.equal(prepared.placeholder, false)
  assert.deepEqual(prepared.rows.map((row: { title: string }) => row.title), live.rows.map((row: { title: string }) => row.title))
  native.click(live.generation, 'action-1', 'left-click')
  assert.deepEqual(view.sends, [])
  native.tracking(true); await Promise.resolve(); await Promise.resolve()
  assert.equal(opened.length, 1)
  assert.deepEqual(opened[0], { target, saved })
  released.resolve(); await Promise.resolve(); await Promise.resolve()
  view.menus.accept(owner, { type: 'ready', extensionId: 'menu-fixture', sessionId: 'session-B', revision: 1, root: liveTree('Live B', 'action-2') }, target)
  view.menus.close('session-A')
  assert.equal(native.closes, 0)
  assert.equal(native.snapshots.at(-1)!.title, 'Live B', 'The Host publishes fresh data while open; only the native status button waits for closure')
  assert.notEqual(native.snapshots.at(-1)!.generation, prepared.generation)
  view.menus.close()
})

test('closing a suspended opening aborts its pending Host request and leaves another menu in custody', async t => {
  const f = await installed(t, { buttonTitle: 'Saved Run' })
  f.install.activateMenu('other', {}, f.candidate.digest)
  f.install.updateMenuButton('menu-fixture', 'other', f.candidate.digest, {}, button('Saved Other'))
  const released = Promise.withResolvers<void>(), opened: unknown[] = [], signals: AbortSignal[] = []
  const view = roster(f.catalog, { open: async (target, saved, opening) => { signals.push(opening.signal); await released.promise; if (!opening.signal.aborted) opened.push({ target, saved }) } })
  await view.menus.restore(); assert.equal(view.natives.length, 2)
  const owner: UserRaycastOwner = { webContentsId: 29 }, first = view.natives[0]!
  const saved = f.install.menuRecords().find(entry => entry.command === 'run')!
  const target = { install: f.install, command: saved.command, digest: saved.digest, launch: saved.launch }
  view.menus.accept(owner, { type: 'ready', extensionId: 'menu-fixture', sessionId: 'session-A', revision: 1, root: liveTree('Live A', 'action-1') }, target)
  view.menus.suspend('session-A')
  first.tracking(true); await Promise.resolve(); await Promise.resolve()
  assert.equal(signals.length, 1); assert.equal(signals[0]!.aborted, false)
  view.menus.close('session-A')
  assert.equal(signals[0]!.aborted, true)
  assert.equal(first.closes, 1); assert.equal(view.natives[1]!.closes, 0)
  released.resolve(); await Promise.resolve(); await Promise.resolve(); await Promise.resolve()
  assert.deepEqual(opened, [])
  assert.equal(view.natives[1]!.snapshots.at(-1)!.title, 'Saved Other')
  view.menus.close()
  assert.equal(view.natives[1]!.closes, 1)
})
