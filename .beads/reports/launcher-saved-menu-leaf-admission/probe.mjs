import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import fs, { lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { createRequire, registerHooks, syncBuiltinESMExports } from 'node:module'
import { freemem, tmpdir, totalmem } from 'node:os'
import { dirname, join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { pathToFileURL } from 'node:url'
import { captureRosterFixture, removeRosterFixture } from 'file:///Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const repo = '/Users/taowang/projects/tockteam'
const baseline = '60b985f19a43224f3e144e14d707507f4e3fc474'
const productFile = 'src/user-raycast-owned-directory.ts'
const testFile = 'tests/user-raycast-desktop-menus.test.ts'
const baselineSha = '64576c31dc806bfebdda42c38cb7aad0b9ba34e25d8365d63a13c2f98d0b5028'
const candidateSha = '8c69cb7b1722ad35c956eef4415c24ec8b5bb8d1f3c0cb0cc9d7caa10547af9c'
const testSha = '1d1d731f2632133d34ed85b5e4eb494f4a033c261304f798cb3c20d02beb9e7a'
const nativePath = join(repo, '.cache/raycast-private-mac-package.noindex-B6DrfB/output/mac-arm64/TockTeam Desktop.app/Contents/Resources/app.asar.unpacked/dist/user-raycast/menu-native.node')
const gate = Object.freeze({ medianPairedFinalSavingsMs: 4, medianPairedGapSavingsMs: 0, minFasterFinalPairs: 5 })
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const git = args => execFileSync('/usr/bin/git', ['-C', repo, ...args], { timeout: 10000, maxBuffer: 128 * 1024 })
const checkout = () => {
  assert.equal(git(['rev-parse', 'HEAD']).toString().trim(), baseline)
  assert.equal(git(['status', '--porcelain=v1', '--untracked-files=all']).toString(), ' M ' + productFile + '\n M ' + testFile + '\n')
  assert.equal(hash(readFileSync(join(repo, productFile))), candidateSha)
  assert.equal(hash(readFileSync(join(repo, testFile))), testSha)
}
assert.equal(process.cwd(), repo)
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0')
assert.equal(process.argv.length, 2)
checkout()
const old = git(['show', baseline + ':' + productFile])
assert.equal(hash(old), baselineSha)
const ownedIdentity = stat => ['dev', 'ino', 'uid', 'mode'].map(key => String(stat[key]))
const revision = stat => [...ownedIdentity(stat), ...['size', 'mtimeNs', 'ctimeNs'].map(key => String(stat[key]))]
function pinNative() {
  const first = lstatSync(nativePath, { bigint: true })
  assert.ok(first.isFile() && first.nlink === 1n && first.size === 1331456n)
  assert.equal(realpathSync(nativePath), nativePath)
  const sha256 = hash(readFileSync(nativePath))
  assert.equal(sha256, 'd1029e2eab3fce28770d88a53be8b8dc63289caaaa31436496ceb5b69ad4fc2f')
  assert.deepEqual(revision(lstatSync(nativePath, { bigint: true })), revision(first))
  return { path: nativePath, sha256, identity: revision(first) }
}
const native = pinNative()
const addon = createRequire(join(repo, 'package.json'))(nativePath)
assert.equal(addon.abiVersion, 6)
assert.equal(typeof addon.readSavedMenuBatchWithRevisionCheck, 'function')

const sourceRoot = pathToFileURL(join(repo, 'src') + '/').href
const variantUrl = (path, name) => pathToFileURL(join(repo, path)).href + '?admission-proof=' + name
const declarations = new Map([
  [variantUrl(productFile, 'baseline'), old],
  [variantUrl(productFile, 'candidate'), readFileSync(join(repo, productFile))],
])
const loaded = new Set()
const variants = ['baseline', 'candidate'].map(name => ({ name }))
const hook = registerHooks({
  resolve(specifier, context, nextResolve) {
    const resolved = nextResolve(specifier, context)
    const variant = context.parentURL && new URL(context.parentURL).searchParams.get('admission-proof')
    if (!variant || !resolved.url.startsWith(sourceRoot) || resolved.url.includes('?')) return resolved
    assert.ok(variant === 'baseline' || variant === 'candidate')
    return { ...resolved, url: resolved.url + '?admission-proof=' + variant }
  },
  load(url, context, nextLoad) {
    const source = declarations.get(url)
    if (source === undefined) return nextLoad(url, context)
    assert.ok(!loaded.has(url))
    loaded.add(url)
    return { format: 'module-typescript', source, shortCircuit: true }
  },
})
try {
  for (const variant of variants) {
    const [catalog, controller] = await Promise.all([
      import(variantUrl('src/user-raycast-catalog.ts', variant.name)),
      import(variantUrl('src/user-raycast-desktop-menus.ts', variant.name)),
    ])
    variant.Catalog = catalog.UserRaycastInstallCatalog
    variant.createMenus = controller.createUserRaycastDesktopMenus
  }
} finally { hook.deregister() }
assert.deepEqual([...loaded].sort(), [...declarations.keys()].sort())
checkout()
function checkResources(parent) {
  const values = {
    available: process.availableMemory(), free: freemem(), total: totalmem(),
    constrained: process.constrainedMemory(), rss: process.memoryUsage.rss(),
  }
  const disk = fs.statfsSync(parent)
  values.diskFree = disk.bavail * disk.bsize
  assert.ok(values.available >= 4 * 1024 ** 3 && values.free >= 512 * 1024 ** 2 && values.total >= 8 * 1024 ** 3)
  assert.ok((values.constrained === 0 || values.constrained >= 4 * 1024 ** 3) && values.rss <= 2 * 1024 ** 3)
  assert.ok(values.diskFree >= 12 * 1024 ** 3)
  return values
}
const count = 64, rounds = 7
const parent = realpathSync(tmpdir())
const resources = [checkResources(parent)]
const root = join(parent, 'tockteam-user-raycast-roster-' + randomUUID() + '.noindex')
mkdirSync(root, { mode: 0o700 })
const owner = lstatSync(root, { bigint: true })
console.log(JSON.stringify({ phase: 'leaf-admission-comparison-started', gate, root, owner: ownedIdentity(owner), resources: resources[0] }))
const source = join(root, 'source-000'), catalogRoot = join(root, 'catalog'), legacyRoot = join(root, 'legacy')
const catalogReceipt = join(catalogRoot, 'catalog.v1.json')
const expectedTitles = [], memberReceipts = new Set(), stateDirectories = new Set(), memberDirectories = new Set()
const originalOpen = fs.openSync, originalLstat = fs.lstatSync
let fixture, cleanup, active, wireSha256
const rows = []
try {
  const seed = new variants[0].Catalog({ root: catalogRoot, legacyRoot })
  mkdirSync(source, { mode: 0o700 })
  writeFileSync(join(source, 'icon.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+Xq9sAAAAASUVORK5CYII=', 'base64'))
  const commands = Array.from({ length: 125 }, (_, index) => ({
    name: 'bench' + String(index).padStart(3, '0'), title: 'Benchmark Command ' + index, mode: index === 0 ? 'menu-bar' : 'view',
    ...(index === 0 ? { arguments: [{ name: 'query', type: 'text', required: true }] } : {}),
  }))
  for (const command of commands) writeFileSync(join(source, command.name + '.js'), 'throw Error("Fixture must never run")')
  for (let i = 0; i < count; i++) {
    if (i % 8 === 0) resources.push(checkResources(parent))
    const name = 'benchmark-' + String(i).padStart(3, '0'), title = 'Saved ' + name
    writeFileSync(join(source, 'package.json'), JSON.stringify({ name, title, author: 'Fixture Author', commands }))
    const staged = await seed.prepare(source, commands[0].name)
    const { id, install } = await seed.approve(staged.digest)
    install.enable()
    const launch = { arguments: { query: 'Synthetic query 李 ' + name } }
    install.activateMenu(commands[0].name, launch, staged.digest)
    install.updateMenuButton(staged.extensionId, commands[0].name, staged.digest, launch, {
      type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props: { title, icon: 'Circle' }, children: [] }],
    })
    const member = join(catalogRoot, id)
    memberDirectories.add(member)
    stateDirectories.add(join(member, 'state'))
    memberReceipts.add(join(member, 'member.v1.json'))
    expectedTitles.push(title)
  }
  fixture = captureRosterFixture(root)
  assert.deepEqual([fixture.totals.files, memberReceipts.size, stateDirectories.size, memberDirectories.size], [8643, count, count, count])
  assert.ok(fixture.totals.bytes < 2 * 1024 ** 2)
  const receiptOrder = [catalogReceipt, ...[...memberReceipts].sort().flatMap(path => [path, catalogReceipt])]
  const expectedReceipts = [receiptOrder, receiptOrder]

  async function measure({ name, Catalog, createMenus }, round) {
    const counts = round === 0 ? { directory: 0, state: 0, catalog: 0, member: 0, lstat: 0, receipts: [[], []] } : undefined
    const sample = { counts, phase: 0, batches: [], revisionGroups: 0 }
    const catalog = new Catalog({ root: catalogRoot, legacyRoot })
    const read = catalog.visitFinalSavedMenuSnapshots.bind(catalog)
    catalog.visitFinalSavedMenuSnapshots = function (...args) {
      assert.equal(active, undefined)
      active = sample
      sample.start = performance.now()
      try { return read(...args) } finally { sample.end = performance.now(); active = undefined }
    }
    const handles = []
    const menus = createMenus({
      catalog, icon: bytes => bytes,
      readSavedMenuBatch(jobs) {
        assert.equal(active, sample)
        assert.ok(jobs.length === 8 && jobs.every(([, files]) => files.length === 127))
        const start = performance.now()
        const output = addon.readSavedMenuBatchWithRevisionCheck(jobs)
        const end = performance.now()
        assert.ok(output?.length === 8 && output.every(Boolean))
        const verify = Object.getOwnPropertyDescriptor(output, 'verifyRevisions')?.value
        assert.equal(typeof verify, 'function')
        output.verifyRevisions = () => {
          assert.equal(sample.batches.length, 8)
          sample.revisionGroups++
          const checked = verify()
          assert.ok(checked.length === jobs.length && checked.every(value => value === true))
          return checked
        }
        sample.batches.push([start, end])
        if (sample.batches.length === 8) sample.phase = 1
        return output
      },
      createNative() {
        assert.equal(active, undefined)
        const handle = { closes: 0 }
        handles.push(handle)
        return { update(wire) { assert.equal(handle.wire, undefined); handle.wire = JSON.parse(wire) }, close() { handle.closes++ } }
      },
      open() { throw Error('Cold restore opened a command') },
      send() { throw Error('Cold restore sent an event') },
      onTracking() { throw Error('Cold restore started tracking') },
      onError(error) { throw error },
    })
    const wallStart = performance.now()
    let previous = wallStart, maxGapMs = 0, immediate
    const tick = () => {
      const now = performance.now()
      maxGapMs = Math.max(maxGapMs, now - previous)
      previous = now
      immediate = setImmediate(tick)
    }
    immediate = setImmediate(tick)
    try {
      try { assert.equal(await menus.restore(), true) } finally { menus.close() }
      await new Promise(resolve => setImmediate(resolve))
    } finally { clearImmediate(immediate) }
    assert.deepEqual([sample.batches.length, sample.revisionGroups, handles.length], [8, 8, count])
    assert.deepEqual(handles.map(handle => handle.wire.title).sort(), expectedTitles)
    assert.ok(handles.every(handle => handle.closes === 1 && handle.wire.placeholder && handle.wire.rows.length === 1 && handle.wire.rows[0].title === 'Loading…'))
    const wire = hash(JSON.stringify(handles.map(({ wire: { generation, ...snapshot } }) => snapshot)))
    wireSha256 ??= wire
    assert.equal(wire, wireSha256)
    if (counts) assert.deepEqual(counts.receipts, expectedReceipts)
    const firstBatch = sample.batches[0], lastBatch = sample.batches.at(-1)
    rows.push({ name, round, counts: counts ? { ...counts, receipts: counts.receipts.map(receipts => ({ opens: receipts.length, sha256: hash(JSON.stringify(receipts.map(path => path.slice(root.length + 1)))) })) } : null,
      nativeBatches: sample.batches.length, revisionGroups: sample.revisionGroups, wires: handles.length, closes: handles.length,
      finalMs: sample.end - sample.start, preNativeMs: firstBatch[0] - sample.start,
      postNativeMs: sample.end - lastBatch[1], nativeMs: sample.batches.reduce((sum, [start, end]) => sum + end - start, 0),
      maxGapMs, wallMs: performance.now() - wallStart })
  }

  fs.openSync = function (path, flags, ...args) {
    const counts = active?.counts
    if (counts) {
      if (path === catalogReceipt || memberReceipts.has(path)) counts.receipts[active.phase].push(path)
      if (typeof flags === 'number' && (flags & fs.constants.O_DIRECTORY)) {
        counts.directory++
        if (stateDirectories.has(path)) counts.state++
        if (path === catalogRoot) counts.catalog++
        if (memberDirectories.has(path)) counts.member++
      }
    }
    return originalOpen(path, flags, ...args)
  }
  fs.lstatSync = function (path, ...args) {
    if (active?.counts) active.counts.lstat++
    return originalLstat(path, ...args)
  }
  syncBuiltinESMExports()
  for (const variant of variants) await measure(variant, 0)
  fs.openSync = originalOpen
  fs.lstatSync = originalLstat
  syncBuiltinESMExports()
  const [control, candidate] = rows.map(row => row.counts)
  assert.deepEqual([control.state, candidate.state], [256, 128])
  assert.equal(control.catalog - candidate.catalog, 130)
  assert.equal(control.member - candidate.member, 128)
  assert.equal(control.directory - candidate.directory, 386)
  assert.equal(control.lstat - candidate.lstat, 386)
  assert.deepEqual(control.receipts, candidate.receipts)
  for (let round = 1; round <= rounds; round++) {
    resources.push(checkResources(parent))
    for (const variant of (round % 2 ? [...variants].reverse() : variants)) await measure(variant, round)
  }
  checkout()
  assert.deepEqual(pinNative(), native)
} finally {
  fs.openSync = originalOpen
  fs.lstatSync = originalLstat
  syncBuiltinESMExports()
  assert.deepEqual(ownedIdentity(lstatSync(root, { bigint: true })), ownedIdentity(owner))
  assert.ok(fixture, 'Fixture setup failed. Preserving the owned root at ' + root)
  cleanup = removeRosterFixture(root, fixture)
  assert.ok(cleanup.removed && cleanup.verifiedContents)
}

const median = values => [...values].sort((a, b) => a - b)[3]
const pairs = Array.from({ length: rounds }, (_, index) => {
  const round = index + 1, pair = rows.filter(row => row.round === round)
  assert.equal(pair.length, 2)
  const [base, changed] = variants.map(({ name }) => pair.find(row => row.name === name))
  return { round, order: pair.map(row => row.name), finalSavedMs: base.finalMs - changed.finalMs,
    postNativeSavedMs: base.postNativeMs - changed.postNativeMs, gapSavedMs: base.maxGapMs - changed.maxGapMs }
})
const outcome = {
  finalSavedMs: median(pairs.map(pair => pair.finalSavedMs)),
  gapSavedMs: median(pairs.map(pair => pair.gapSavedMs)),
  postNativeSavedMs: median(pairs.map(pair => pair.postNativeSavedMs)),
  fasterFinalPairs: pairs.filter(pair => pair.finalSavedMs > 0).length,
}
const passed = outcome.finalSavedMs >= gate.medianPairedFinalSavingsMs && outcome.gapSavedMs >= gate.medianPairedGapSavingsMs && outcome.fasterFinalPairs >= gate.minFasterFinalPairs
const medians = Object.fromEntries(variants.map(({ name }) => {
  const measured = rows.filter(row => row.name === name && row.round > 0)
  assert.equal(measured.length, rounds)
  return [name, Object.fromEntries(['finalMs', 'preNativeMs', 'postNativeMs', 'nativeMs', 'maxGapMs', 'wallMs'].map(key => [key, median(measured.map(row => row[key]))]))]
}))
console.log(JSON.stringify({ schema: 'saved-menu-leaf-admission-comparison/v1', baseline, productFile, baselineSha, candidateSha, testSha, native,
  fixture: cleanup, resources, gate, passed, outcome, medians, pairs, rows, normalizedWireSha256: wireSha256, loadedAddonCount: 1, electronStarted: false }))

