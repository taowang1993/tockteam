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
  assert.ok(before.isFile() && before.size === 1331456n)
  const sha256 = hash(readFileSync(nativePath))
  assert.equal(sha256, 'd1029e2eab3fce28770d88a53be8b8dc63289caaaa31436496ceb5b69ad4fc2f')
  const after = lstatSync(nativePath, { bigint: true })
  const pin = stat => [stat.dev, stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].map(String)
  assert.deepEqual(pin(before), pin(after))
  return { path: nativePath, sha256, identity: pin(before) }
}
const native = pinNative()
const addon = createRequire(join(repo, 'package.json'))(nativePath)
assert.equal(addon.abiVersion, 6)
assert.equal(typeof addon.readSavedMenuBatchWithRevisionCheck, 'function')

const sourceRoot = pathToFileURL(join(repo, 'src') + '/').href

const variantUrl = (path, name) => pathToFileURL(join(repo, path)).href + '?validation-proof=' + name
const edits = {
  "src/user-raycast-catalog.ts": [
    [
      "install: this.readInstallation(id, readBase)",
      "install: $trace.span(\"catalog-admission\", () => this.readInstallation(id, readBase))"
    ],
    [
      "if (snapshot) this.assertNamespace(member.id, snapshot, readBase)",
      "if (snapshot) $trace.span(\"catalog-namespace\", () => this.assertNamespace(member.id, snapshot, readBase))"
    ],
    [
      "if (!visit(member.id, snapshot)) return false",
      "if (!$trace.span(\"catalog-visitor\", () => visit(member.id, snapshot))) return false"
    ],
    [
      "    canonicalSupportRoot(this.root)\n    const value = record(json(this.path('catalog.v1.json')))",
      "    $trace.span(\"catalog-base-ancestry\", () => canonicalSupportRoot(this.root))\n    const value = $trace.span(\"catalog-base-receipt\", () => record(json(this.path('catalog.v1.json'))))"
    ],
    [
      "const directory = this.path(id); canonicalSupportRoot(directory)",
      "const directory = this.path(id); $trace.span(\"catalog-member-ancestry\", () => canonicalSupportRoot(directory))"
    ],
    [
      "const value = record(json(join(directory, 'member.v1.json'))), review = id === 'review'",
      "const value = $trace.span(\"catalog-member-receipt\", () => record(json(join(directory, 'member.v1.json')))), review = id === 'review'"
    ]
  ],
  "src/user-raycast-bundle-files.ts": [
    [
      "const plan = planSavedMenuBundle(directory), job = nativeJob(plan)",
      "const plan = $trace.span(\"bundle-plan\", () => planSavedMenuBundle(directory)), job = $trace.span(\"native-job\", () => nativeJob(plan))"
    ],
    [
      "const result = verify()",
      "const result = $trace.span(\"native-revision-groups\", verify)"
    ],
    [
      "return completeBundle(entry.plan, entry.bytes)",
      "return $trace.span(\"bundle-selection-and-directories\", () => completeBundle(entry.plan, entry.bytes))"
    ]
  ],
  "src/user-raycast-install.ts": [
    [
      "return installs.map((install, index) => install?.snapshotSavedMenu(() => bundles[index]))",
      "return installs.map((install, index) => $trace.span(\"installation-snapshot\", () => install?.snapshotSavedMenu(() => bundles[index])))"
    ],
    [
      "const snapshot = this.inspectSavedMenuSnapshot(readBundle), decision = this.readDecision()",
      "const snapshot = $trace.span(\"installation-manifest\", () => this.inspectSavedMenuSnapshot(readBundle)), decision = $trace.span(\"installation-trust\", () => this.readDecision())"
    ],
    [
      "      const records = this.snapshotMenuRecords(snapshot)",
      "      const records = $trace.span(\"installation-records\", () => this.snapshotMenuRecords(snapshot))"
    ],
    [
      "const records = path === undefined ? [] : readUserRaycastMenuState(path, candidate.extensionId)",
      "const records = path === undefined ? [] : $trace.span(\"state-store\", () => readUserRaycastMenuState(path, candidate.extensionId))"
    ]
  ],
  "src/user-raycast-command-state.ts": [
    [
      "try { root = canonicalSupportRoot(dirname(path)) }",
      "try { root = $trace.span(\"state-creation-ancestry\", () => canonicalSupportRoot(dirname(path))) }"
    ],
    [
      "    if (recheckOpening) check()",
      "    if (recheckOpening) $trace.span('state-pre-read-ancestry', check)"
    ],
    [
      "const { bytes } = readTrustedRaycastFileSnapshot(path, byteLimit, identity)",
      "const { bytes } = $trace.span(\"state-file\", () => readTrustedRaycastFileSnapshot(path, byteLimit, identity))"
    ],
    [
      "check(); if (!sameFile(identity, fileIdentity()))",
      "$trace.span('state-post-read-ancestry', check); if (!sameFile(identity, fileIdentity()))"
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
  instrumented = 'const $trace = globalThis[Symbol.for("tockteam.saved-menu.validation-profile")]' + '\n' + instrumented
  sourcePins.push({ path, original: hash(live), instrumented: hash(instrumented) })
  declarations.set(variantUrl(path, 'profile'), instrumented)
}
const variants = [{ name: 'control', commit: candidate }, { name: 'profile', commit: candidate }]
const traceKey = Symbol.for('tockteam.saved-menu.validation-profile')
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
      else {
        sample.rootSpanMs += elapsed
        if (sample.batches.length === 8) sample.postRootSpanMs += elapsed
      }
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
    const sample = { name, round, spans: {}, rootSpanMs: 0, revisionGroups: 0, postRootSpanMs:0, opens: { admission: { catalog: 0, member: 0 }, namespace: { catalog: 0, member: 0 } }, phase: 'admission', batches: [], ...(round === 0 ? { ls: { total: 0, catalogRoot: 0 } } : {}) }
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
        const output = addon.readSavedMenuBatchWithRevisionCheck(jobs)
        const end = performance.now()
        assert.ok(output?.length === 8 && output.every(Boolean))
        const verify = Object.getOwnPropertyDescriptor(output, 'verifyRevisions')?.value
        assert.equal(typeof verify,'function')
        output.verifyRevisions = () => {
          assert.equal(sample.batches.length,8)
          sample.revisionGroups++
          return verify()
        }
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
    assert.equal(sample.revisionGroups,8)
    assert.deepEqual(handles.map(handle => handle.wire.title).sort(), expectedTitles)
    assert.ok(handles.every(handle => handle.closes === 1 && handle.wire.placeholder && handle.wire.rows.length === 1 && handle.wire.rows[0].title === 'Loading…'))
    const normalizedWires = handles.map(({ wire: { generation, ...wire } }) => wire)
    const wire = hash(JSON.stringify(normalizedWires))
    wireSha256 ??= wire
    assert.equal(wire, wireSha256)
    const receipts = { catalog: count + 1, member: count }
    if (name === 'profile') {
      const names = ['catalog-admission','catalog-namespace','catalog-visitor','catalog-member-ancestry','catalog-member-receipt',
        'bundle-plan','native-job','native-revision-groups','bundle-selection-and-directories',
        'installation-snapshot','installation-manifest','installation-trust','installation-records',
        'state-store','state-creation-ancestry','state-post-read-ancestry','state-file']
      assert.deepEqual(Object.keys(sample.spans).sort(), [...names,'catalog-base-ancestry','catalog-base-receipt'].sort())
      for (const label of names) assert.equal(sample.spans[label].calls, label.startsWith('catalog-member-') ? 128 : label === 'native-revision-groups' ? 8 : 64, label)
      assert.equal(sample.spans['catalog-base-ancestry'].calls, 130)
      assert.equal(sample.spans['catalog-base-receipt'].calls, 130)
      const exclusive = Object.values(sample.spans).reduce((sum, row) => sum + row.selfMs, 0)
      assert.ok(Math.abs(exclusive - sample.rootSpanMs) < 1e-6)
    } else assert.deepEqual(sample.spans,{})
    const nativeMs = sample.batches.reduce((sum, [start, end]) => sum + end - start, 0)
    const unclassifiedFinalMs = sample.finalEnd - sample.start - sample.rootSpanMs - nativeMs
    const unclassifiedPostMs = sample.finalEnd - sample.batches.at(-1)[1] - sample.postRootSpanMs
    if (name === 'profile') assert.ok(unclassifiedFinalMs >= 0 && unclassifiedPostMs >= 0, 'Root spans overlap another phase')
    assert.deepEqual(sample.opens, { admission: receipts, namespace: receipts })
    rows.push({
      name, round, spans: sample.spans, rootSpanMs: sample.rootSpanMs, postRootSpanMs: sample.postRootSpanMs, unclassifiedPostMs, unclassifiedFinalMs, opens: sample.opens, ...(sample.ls ? { finalLstats: sample.ls } : {}), nativeBatches: sample.batches.length, wires: handles.length,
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
  schema:'saved-menu-current-post-native-profile/v1', node: process.version, variants: variants.map(({ name, commit }) => ({ name, commit })), sourcePins,
  native, fixture: cleanup, normalizedWireSha256: wireSha256, rows, medians,
}))
