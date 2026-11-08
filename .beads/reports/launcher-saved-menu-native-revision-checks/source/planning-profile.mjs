import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import fs, { lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { createRequire, registerHooks, syncBuiltinESMExports } from 'node:module'
import { freemem, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { pathToFileURL } from 'node:url'
import { captureRosterFixture, removeRosterFixture } from 'file:///Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const [candidate, nativePath] = process.argv.slice(2)
assert.equal(process.argv.length, 4)
assert.match(candidate, /^[a-f0-9]{40}$/u)
assert.equal(process.version, 'v24.20.0')
const repo = realpathSync(process.cwd())
const git = args => execFileSync('/usr/bin/git', ['-C', repo, ...args], { maxBuffer: 128 * 1024 })
const checkCheckout = () => {
  assert.equal(git(['rev-parse', 'HEAD']).toString().trim(), candidate)
  assert.equal(git(['status', '--porcelain=v1', '--untracked-files=all']).toString(), '')
}
checkCheckout()
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const pinNative = () => {
  assert.equal(realpathSync(nativePath), nativePath)
  const before = lstatSync(nativePath, { bigint: true })
  assert.ok(before.isFile() && before.size === 1329744n)
  const sha256 = hash(readFileSync(nativePath))
  assert.equal(sha256, '387ed1bedaf7b0fd49688f7729807b27e058ddd3d1fb01a2e1ac02ad0588be21')
  const after = lstatSync(nativePath, { bigint: true })
  const pin = stat => [stat.dev, stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].map(String)
  assert.deepEqual(pin(before), pin(after))
  return { path: nativePath, sha256, identity: pin(before) }
}
const native = pinNative()
const addon = createRequire(join(repo, 'package.json'))(nativePath)
assert.equal(addon.abiVersion, 6)
assert.equal(typeof addon.readSavedMenuBatch, 'function')

const sourceRoot = pathToFileURL(join(repo, 'src') + '/').href

const variantUrl = (path, name) => pathToFileURL(join(repo, path)).href + '?validation-proof=' + name
const edits = {
  "src/user-raycast-bundle-files.ts": [
    [
      "const plan = planSavedMenuBundle(directory), job = nativeJob(plan)",
      "const plan = $trace.span(\"bundle-plan\", () => planSavedMenuBundle(directory)), job = $trace.span(\"native-job\", () => nativeJob(plan))"
    ],
    [
      "walkBundleFiles(directory, limits.entries, path => lstatSync(path, { bigint: true }),",
      "walkBundleFiles(directory, limits.entries, path => $trace.span(\"plan-lstat\", () => lstatSync(path, { bigint: true })),"
    ],
    [
      "    const names: string[] = [], folder = opendirSync(path)\n    try {\n      for (let entry = folder.readSync(); entry !== null; entry = folder.readSync()) {\n        if (++entries > maximumEntries) throw new Error('Extension folder exceeds its directory-entry bound')\n        names.push(entry.name)\n      }\n    } finally { folder.closeSync() }\n    for (const name of names.sort())",
      "    const names = $trace.span('plan-directory-enumeration', () => {\n      const names: string[] = [], folder = opendirSync(path)\n      try {\n        for (let entry = folder.readSync(); entry !== null; entry = folder.readSync()) {\n          if (++entries > maximumEntries) throw new Error('Extension folder exceeds its directory-entry bound')\n          names.push(entry.name)\n        }\n      } finally { folder.closeSync() }\n      return names.sort()\n    })\n    for (const name of names)"
    ],
    [
      "  const executable = [...plan.values()].some(({ stat }) => ownsExecute(stat))",
      "  const executable = $trace.span(\"plan-executable\", () => [...plan.values()].some(({ stat }) => ownsExecute(stat)))"
    ],
    [
      "  const frames = [...plan].sort(([left], [right]) => comparePaths(left, right)).map(([name, { path, stat }]) => ({\n    path, stat, frame: frameBundleFile(name, Number(stat.size), executable, ownsExecute(stat)), retain: retainedFile(name, stat),\n  }))",
      "  const frames = $trace.span('plan-frames', () => [...plan].sort(([left], [right]) => comparePaths(left, right)).map(([name, { path, stat }]) => ({\n    path, stat, frame: frameBundleFile(name, Number(stat.size), executable, ownsExecute(stat)), retain: retainedFile(name, stat),\n  })))"
    ]
  ]
}
const sourcePins = [], declarations = new Map()
for (const [path, changes] of Object.entries(edits)) {
  const live = readFileSync(join(repo, path))
  assert.deepEqual(live, git(['show', candidate + ':' + path]))
  let instrumented = live.toString('utf8')
  for (const [before, after] of changes) {
    assert.equal(instrumented.split(before).length, 2, before)
    instrumented = instrumented.replace(before, () => after)
  }
  instrumented = 'const $trace = globalThis[Symbol.for("tockteam.saved-menu.planning-profile")]' + '\n' + instrumented
  sourcePins.push({ path, original: hash(live), instrumented: hash(instrumented) })
  declarations.set(variantUrl(path, 'profile'), instrumented)
}
const variants = [{ name: 'control', commit: candidate }, { name: 'profile', commit: candidate }]
const traceKey = Symbol.for('tockteam.saved-menu.planning-profile')
assert.equal(globalThis[traceKey], undefined)
let active
globalThis[traceKey] = Object.freeze({
  span(name, operation) {
    const sample = active
    if (sample?.name !== 'profile') return operation()
    const parent = sample.frame
    const frame = { children: 0, started: performance.now() }
    sample.frame = frame
    try {
      return operation()
    } finally {
      const elapsed = performance.now() - frame.started
      const row = sample.spans[name] ??= { calls: 0, inclusiveMs: 0, selfMs: 0 }
      row.calls++
      row.inclusiveMs += elapsed
      row.selfMs += elapsed - frame.children
      if (parent) parent.children += elapsed
      else sample.rootSpanMs += elapsed
      sample.frame = parent
    }
  },
})
const loaded = new Set()
const hook = registerHooks({
  resolve(specifier, context, nextResolve) {
    const resolved = nextResolve(specifier, context)
    const variant = context.parentURL && new URL(context.parentURL).searchParams.get('validation-proof')
    if (!variant || !resolved.url.startsWith(sourceRoot) || resolved.url.includes('?')) return resolved
    assert.ok(variant === 'control' || variant === 'profile')
    return { ...resolved, url: resolved.url + '?validation-proof=' + variant }
  },
  load(url, context, nextLoad) {
    const source = declarations.get(url)
    if (!source) return nextLoad(url, context)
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
} finally {
  hook.deregister()
}
assert.deepEqual([...loaded].sort(), [...declarations.keys()].sort())

assert.ok(process.availableMemory() >= 4 * 1024 ** 3 && freemem() >= 512 * 1024 ** 2)
const count = 64
const root = join(realpathSync(tmpdir()), 'tockteam-user-raycast-roster-' + randomUUID() + '.noindex')
const space = fs.statfsSync(dirname(root))
assert.ok(space.bavail * space.bsize >= 12 * 1024 ** 3)
mkdirSync(root, { mode: 0o700 })
const owner = lstatSync(root, { bigint: true })
const source = join(root, 'source-000')
const catalogRoot = join(root, 'catalog')
const legacyRoot = join(root, 'legacy')
const catalogReceipt = join(catalogRoot, 'catalog.v1.json')
const expectedTitles = []
const memberReceipts = new Set()
const originalOpen = fs.openSync
const originalLstat = fs.lstatSync
let fixture, cleanup, wireSha256
const rows = []
try {
  const seed = new variants[0].Catalog({ root: catalogRoot, legacyRoot })
  mkdirSync(source, { mode: 0o700 })
  const icon = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+Xq9sAAAAASUVORK5CYII=', 'base64')
  writeFileSync(join(source, 'icon.png'), icon)
  const commands = Array.from({ length: 125 }, (_, index) => ({
    name: 'bench' + String(index).padStart(3, '0'), title: 'Benchmark Command ' + index, mode: index === 0 ? 'menu-bar' : 'view',
    ...(index === 0 ? { arguments: [{ name: 'query', type: 'text', required: true }] } : {}),
  }))
  for (const command of commands) writeFileSync(join(source, command.name + '.js'), 'throw Error("Fixture must never run")')
  for (let i = 0; i < count; i++) {
    const name = 'benchmark-' + String(i).padStart(3, '0'), title = 'Saved ' + name
    writeFileSync(join(source, 'package.json'), JSON.stringify({ name, title, author: 'Fixture Author', commands }))
    const candidate = await seed.prepare(source, commands[0].name)
    const { id, install } = await seed.approve(candidate.digest)
    install.enable()
    const launch = { arguments: { query: 'Synthetic query 李 ' + name } }
    install.activateMenu(commands[0].name, launch, candidate.digest)
    install.updateMenuButton(candidate.extensionId, commands[0].name, candidate.digest, launch, {
      type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props: { title, icon: 'Circle' }, children: [] }],
    })
    memberReceipts.add(join(catalogRoot, id, 'member.v1.json'))
    expectedTitles.push(title)
  }
  fixture = captureRosterFixture(root)
  assert.ok(fixture.totals.files < 9000 && fixture.totals.bytes < 2 * 1024 ** 2)
  assert.equal(memberReceipts.size, count)
  fs.openSync = function (path, ...args) {
    if (active) {
      if (path === catalogReceipt) active.opens[active.phase].catalog++
      else if (memberReceipts.has(path)) active.opens[active.phase].member++
    }
    return originalOpen(path, ...args)
  }
  syncBuiltinESMExports()

  async function measure({ name, Catalog, createMenus }, round) {
    const sample = { name, round, spans: {}, rootSpanMs: 0, opens: { admission: { catalog: 0, member: 0 }, namespace: { catalog: 0, member: 0 } }, phase: 'admission', batches: [], ...(round === 0 ? { ls: { total: 0, catalogRoot: 0 } } : {}) }
    const catalog = new Catalog({ root: catalogRoot, legacyRoot })
    const begin = () => { assert.equal(active, undefined); active = sample; sample.start = performance.now() }
    const end = () => { sample.finalEnd = performance.now(); active = undefined }
    const read = catalog.visitFinalSavedMenuSnapshots.bind(catalog)
    catalog.visitFinalSavedMenuSnapshots = function (...args) {
      begin()
      try { return read(...args) } finally { end() }
    }
    const handles = []
    const menus = createMenus({
      catalog, icon: bytes => bytes,
      readSavedMenuBatch(jobs) {
        assert.equal(active, sample)
        assert.equal(jobs.length, 8)
        assert.ok(jobs.every(([, files]) => files.length === 127))
        const start = performance.now()
        const output = addon.readSavedMenuBatch(jobs)
        const end = performance.now()
        assert.ok(output?.length === 8 && output.every(Boolean))
        sample.batches.push([start, end])
        if (sample.batches.length === 8) sample.phase = 'namespace'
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
      try { assert.equal(await menus.restore(), true) }
      finally { menus.close() }
      await new Promise(resolve => setImmediate(resolve))
    } finally {
      clearImmediate(immediate)
    }
    assert.equal(sample.batches.length, 8)
    assert.deepEqual(handles.map(handle => handle.wire.title).sort(), expectedTitles)
    assert.ok(handles.every(handle => handle.closes === 1 && handle.wire.placeholder && handle.wire.rows.length === 1 && handle.wire.rows[0].title === 'Loading…'))
    const normalizedWires = handles.map(({ wire: { generation, ...wire } }) => wire)
    const wire = hash(JSON.stringify(normalizedWires))
    wireSha256 ??= wire
    assert.equal(wire, wireSha256)
    const receipts = { catalog: count + 1, member: count }
    if (name === 'profile') {
      const expected = {'bundle-plan':64,'native-job':64,'plan-lstat':64*129,'plan-directory-enumeration':64,'plan-executable':64,'plan-frames':64}
      assert.deepEqual(Object.fromEntries(Object.entries(sample.spans).map(([key,value])=>[key,value.calls])),expected)
      const exclusive = Object.values(sample.spans).reduce((sum, row) => sum + row.selfMs, 0)
      assert.ok(Math.abs(exclusive - sample.rootSpanMs) < 1e-6)
    } else assert.deepEqual(sample.spans,{})
    const nativeMs = sample.batches.reduce((sum, [start, end]) => sum + end - start, 0)
    const outsidePlanningAndNativeMs = sample.finalEnd - sample.start - sample.rootSpanMs - nativeMs
    if (name === 'profile') assert.ok(outsidePlanningAndNativeMs >= 0, 'Root spans overlap the native call')
    assert.deepEqual(sample.opens, { admission: receipts, namespace: receipts })
    rows.push({
      name, round, spans: sample.spans, rootSpanMs: sample.rootSpanMs, outsidePlanningAndNativeMs, opens: sample.opens, ...(sample.ls ? { finalLstats: sample.ls } : {}), nativeBatches: sample.batches.length, wires: handles.length,
      finalMs: sample.finalEnd - sample.start, throughFirstNativeMs: sample.batches[0][0] - sample.start,
      nativeMs,
      postNativeMs: sample.finalEnd - sample.batches.at(-1)[1],
      maxGapMs, observedWallMs: performance.now() - wallStart,
    })
  }

  fs.lstatSync = function (path, ...args) {
    if (active?.ls) {
      active.ls.total++
      if (path === catalogRoot) active.ls.catalogRoot++
    }
    return originalLstat(path, ...args)
  }
  syncBuiltinESMExports()
  for (const variant of variants) await measure(variant, 0)
  fs.lstatSync = originalLstat
  syncBuiltinESMExports()
  for (let round = 1; round <= 5; round++) {
    for (const variant of (round % 2 ? [...variants].reverse() : variants)) await measure(variant, round)
  }
  const [baseCount, candidateCount] = rows.slice(0, 2).map(row => row.finalLstats)
  assert.deepEqual(candidateCount, baseCount)
  for (const pin of sourcePins) assert.equal(hash(readFileSync(join(repo, pin.path))), pin.original)
  checkCheckout()
  assert.deepEqual(pinNative(), native)
} finally {
  delete globalThis[traceKey]
  fs.openSync = originalOpen
  fs.lstatSync = originalLstat
  syncBuiltinESMExports()
  const current = lstatSync(root, { bigint: true })
  assert.deepEqual([current.dev, current.ino], [owner.dev, owner.ino])
  assert.ok(fixture, 'Fixture setup did not complete; preserved owned root at ' + root)
  cleanup = removeRosterFixture(root, fixture)
}

const medians = Object.fromEntries(variants.map(({ name }) => {
  const measured = rows.filter(row => row.name === name && row.round > 0)
  assert.equal(measured.length, 5)
  const median = key => measured.map(row => row[key]).sort((a, b) => a - b)[2]
  return [name, Object.fromEntries(['finalMs', 'throughFirstNativeMs', 'nativeMs', 'postNativeMs', 'maxGapMs', 'observedWallMs'].map(key => [key, median(key)]))]
}))
console.log(JSON.stringify({
  node: process.version, variants: variants.map(({ name, commit }) => ({ name, commit })), sourcePins,
  native, fixture: cleanup, normalizedWireSha256: wireSha256, rows, medians,
}))
