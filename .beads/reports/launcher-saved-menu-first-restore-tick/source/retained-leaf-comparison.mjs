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

const [baseline, nativePath] = process.argv.slice(2)
assert.equal(process.argv.length, 4)
assert.match(baseline, /^[a-f0-9]{40}$/u)
assert.equal(process.version, 'v24.20.0')
const repo = realpathSync(process.cwd())
const git = args => execFileSync('/usr/bin/git', ['-C', repo, ...args], { maxBuffer: 128 * 1024 })
const paths = ['src/user-raycast-owned-directory.ts']
const checkCheckout = () => {
  assert.equal(git(['rev-parse','HEAD']).toString().trim(), baseline)
  assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(), '')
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
  const pin = stat => [stat.dev, stat.ino, stat.mode, stat.size, stat.mtimeNs, stat.ctimeNs].map(String)
  assert.deepEqual(pin(before), pin(after))
  return { path: nativePath, sha256, identity: pin(before) }
}
const native = pinNative()
const trial = createRequire(join(repo, 'package.json'))(nativePath)
assert.equal(trial.abiVersion, 6)
assert.equal(typeof trial.readSavedMenuBatchWithRevisionCheck, 'function')
const candidateSource = "import { closeSync, constants, fstatSync, lstatSync, openSync, realpathSync, type Stats } from 'node:fs'\nimport { join, parse, resolve, sep } from 'node:path'\n\ntype DirectoryIdentity = Readonly<{ dev: number; ino: number }>\nexport const sameDirectory = (left: DirectoryIdentity, right: DirectoryIdentity): boolean => left.dev === right.dev && left.ino === right.ino\nfunction openDirectoryIdentity(path: string, expected?: DirectoryIdentity, observed?: Stats, resolvePath?: () => void): DirectoryIdentity {\n  if (!Number.isInteger(constants.O_DIRECTORY) || !Number.isInteger(constants.O_NOFOLLOW)) throw new Error('No-follow directories are unsupported')\n  const before = observed ?? lstatSync(path)\n  if (!before.isDirectory() || expected && !sameDirectory(before, expected)) throw new Error('Support path must be an unchanged real directory')\n  const fd = openSync(path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW)\n  try {\n    const opened = fstatSync(fd)\n    resolvePath?.()\n    const after = lstatSync(path)\n    if (!opened.isDirectory() || !after.isDirectory() || !sameDirectory(before, opened) || !sameDirectory(opened, after)) throw new Error('Support directory changed during admission')\n    return Object.freeze({ dev: opened.dev, ino: opened.ino })\n  } finally { closeSync(fd) }\n}\nexport function directoryIdentity(path: string, expected?: DirectoryIdentity): DirectoryIdentity {\n  return openDirectoryIdentity(path, expected)\n}\nexport function canonicalSupportRoot(root: string): Readonly<{ path: string; identity: DirectoryIdentity; ancestors: ReadonlyArray<Readonly<DirectoryIdentity & { path: string }>> }> {\n  const absolute = resolve(root), base = parse(absolute).root, parts = absolute.slice(base.length).split(sep).filter(Boolean)\n  if (Buffer.byteLength(absolute) > 4096 || parts.length > 64) throw new Error('Support root exceeds its path bound')\n  const ancestors: Array<Readonly<DirectoryIdentity & { path: string }>> = []\n  const retain = (path: string, identity: DirectoryIdentity): void => { ancestors.push(Object.freeze({ path, dev: identity.dev, ino: identity.ino })) }\n  let ancestor = base, canonical: string | undefined, leaf: DirectoryIdentity | undefined\n  const resolvePath = () => { canonical = realpathSync(absolute) }\n  retain(ancestor, directoryIdentity(ancestor))\n  for (const part of parts) {\n    ancestor = join(ancestor, part)\n    const entry = lstatSync(ancestor)\n    if (entry.isSymbolicLink()) {\n      // macOS exposes its private temporary roots through these system aliases only.\n      if (process.platform !== 'darwin' || !['/var', '/tmp'].includes(ancestor) || realpathSync(ancestor) !== `/private${ancestor}`) throw new Error('Support root contains an ancestor link')\n      retain(ancestor, entry)\n      const target = realpathSync(ancestor); retain(target, directoryIdentity(target))\n    } else {\n      // Bind the opened directory to the same observation that established its type.\n      const final = ancestor === absolute\n      const opened = openDirectoryIdentity(ancestor, undefined, entry, final ? resolvePath : undefined)\n      retain(ancestor, opened)\n      if (final) leaf = opened\n    }\n  }\n  const path = canonical ?? realpathSync(absolute)\n  if (path !== absolute) {\n    const canonicalBase = parse(path).root, canonicalParts = path.slice(canonicalBase.length).split(sep).filter(Boolean)\n    if (Buffer.byteLength(path) > 4096 || canonicalParts.length > 64) throw new Error('Support root exceeds its path bound')\n    let physical = canonicalBase\n    retain(physical, directoryIdentity(physical))\n    for (const part of canonicalParts) { physical = join(physical, part); retain(physical, directoryIdentity(physical)) }\n  }\n  return Object.freeze({ path, identity: path === absolute && leaf ? leaf : directoryIdentity(path), ancestors: Object.freeze(ancestors) })\n}\n"

const sourceRoot = pathToFileURL(join(repo, 'src') + '/').href

const variantUrl = (path, name) => pathToFileURL(join(repo,path)).href + '?revision-proof=' + name
const declarations = new Map()
const variants = ['baseline','candidate'].map(name => {
  const urls = paths.map(path => {
    const original=git(['show',baseline+':'+path])
    assert.equal(hash(original),'220d622023048a80b23b4d32a85f4867296d9afdddec16df11b07ef6ef6fc176')
    assert.deepEqual(original, readFileSync(join(repo,path)))
    const source = name === 'candidate' ? candidateSource : original
    const url = variantUrl(path,name)
    declarations.set(url,source)
    return {url,path,sha256:hash(source)}
  })
  return {name, commit:baseline, urls}
})
const loaded = new Set()
const hook = registerHooks({
  resolve(specifier, context, nextResolve) {
    const resolved = nextResolve(specifier, context)
    const variant = context.parentURL && new URL(context.parentURL).searchParams.get('revision-proof')
    if (!variant || !resolved.url.startsWith(sourceRoot) || resolved.url.includes('?')) return resolved
    assert.ok(variant === 'baseline' || variant === 'candidate')
    return { ...resolved, url: resolved.url + '?revision-proof=' + variant }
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
    const [catalog, controller, directories] = await Promise.all([
      import(variantUrl('src/user-raycast-catalog.ts', variant.name)),
      import(variantUrl('src/user-raycast-desktop-menus.ts', variant.name)),
      import(variantUrl('src/user-raycast-owned-directory.ts', variant.name)),
    ])
    variant.Catalog = catalog.UserRaycastInstallCatalog
    variant.createMenus = controller.createUserRaycastDesktopMenus
    variant.canonicalSupportRoot = directories.canonicalSupportRoot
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
const memberReceipts = new Set(), stateDirectories = new Set()
const originalOpen = fs.openSync
const originalLstat = fs.lstatSync
let fixture, cleanup, active, wireSha256
const rows = []
function verifyFaultControls(parent) {
  const result = {}
  for (const variant of variants) {
    const directory = join(parent, 'canonical-leaf-' + variant.name)
    const child = join(directory,'child'), parked = join(directory,'parked')
    mkdirSync(directory, { mode: 0o700 })
    mkdirSync(child, { mode: 0o700 })
    const owner = lstatSync(directory, { bigint:true }), original = fs.realpathSync
    try {
      const initial = variant.canonicalSupportRoot(child)
      assert.equal(initial.path,child)
      assert.deepEqual(initial.identity,{dev:initial.ancestors.at(-1).dev,ino:initial.ancestors.at(-1).ino})
      let replaced = false
      fs.realpathSync = function (path, ...args) {
        const resolved = original(path, ...args)
        if (path === child && !replaced) {
          replaced = true
          fs.renameSync(child, parked)
          mkdirSync(child, { mode: 0o700 })
        }
        return resolved
      }
      syncBuiltinESMExports()
      if (variant.name === 'candidate') {
        assert.throws(() => variant.canonicalSupportRoot(child), /changed during admission/u)
        result.candidateRefused = true
      } else {
        const observed = variant.canonicalSupportRoot(child)
        assert.notEqual(observed.identity.ino, observed.ancestors.at(-1).ino)
        assert.equal(observed.identity.ino, lstatSync(child).ino)
        result.baselineAcceptedSplitIdentity = true
      }
      assert.equal(replaced,true)
    } finally {
      fs.realpathSync = original
      syncBuiltinESMExports()
      const current = lstatSync(directory, { bigint:true })
      assert.deepEqual([current.dev,current.ino], [owner.dev,owner.ino])
      fs.rmSync(directory,{recursive:true})
    }
  }
  return result
}

let faultControls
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
    stateDirectories.add(join(catalogRoot, id, 'state'))
    expectedTitles.push(title)
  }
  faultControls = verifyFaultControls(root)
  fixture = captureRosterFixture(root)
  assert.ok(fixture.totals.files < 9000 && fixture.totals.bytes < 2 * 1024 ** 2)
  assert.equal(memberReceipts.size, count)
  assert.equal(stateDirectories.size, count)
  fs.openSync = function (path, ...args) {
    if (active) {
      if (path === catalogReceipt) active.opens[active.phase].catalog++
      else if (memberReceipts.has(path)) active.opens[active.phase].member++
      if (active.round === 0 && stateDirectories.has(path)) active.stateDirectoryOpens++
    }
    return originalOpen(path, ...args)
  }
  syncBuiltinESMExports()

  async function measure({ name, Catalog, createMenus }, round) {
    const sample = { name, round, nativeRechecks:0, groupRechecks:0, nativeRevisionMs:0, stateDirectoryOpens:0, opens: { admission: { catalog: 0, member: 0 }, namespace: { catalog: 0, member: 0 } }, phase: 'admission', batches: [], ...(round === 0 ? { ls: { total: 0, catalogRoot: 0 } } : {}) }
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
        const output = trial.readSavedMenuBatchWithRevisionCheck(jobs)
        const end = performance.now()
        assert.ok(output?.length === 8 && output.every(Boolean))
        sample.batches.push([start, end])
        if (sample.batches.length === 8) sample.phase = 'namespace'
        assert.equal(typeof output.verifyRevisions,'function')
        const verify = output.verifyRevisions
        output.verifyRevisions = () => {
          assert.equal(sample.batches.length,8,'The late checks must run after all batches return')
          const started=performance.now()
          const checked=verify()
          sample.nativeRevisionMs+=performance.now()-started
          sample.groupRechecks++
          assert.equal(checked.length,output.length)
          assert.ok(checked.every(value=>typeof value==='boolean'))
          sample.nativeRechecks+=checked.length
          return checked
        }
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
    assert.equal(sample.nativeRechecks, 64)
    assert.equal(sample.groupRechecks, 8)
    assert.deepEqual(handles.map(handle => handle.wire.title).sort(), expectedTitles)
    assert.ok(handles.every(handle => handle.closes === 1 && handle.wire.placeholder && handle.wire.rows.length === 1 && handle.wire.rows[0].title === 'Loading…'))
    const normalizedWires = handles.map(({ wire: { generation, ...wire } }) => wire)
    const wire = hash(JSON.stringify(normalizedWires))
    wireSha256 ??= wire
    assert.equal(wire, wireSha256)
    const receipts = { catalog: count + 1, member: count }
    assert.deepEqual(sample.opens, { admission: receipts, namespace: receipts })
    rows.push({
      name, round, nativeRechecks:sample.nativeRechecks, groupRechecks:sample.groupRechecks, nativeRevisionMs:sample.nativeRevisionMs, ...(round===0?{stateDirectoryOpens:sample.stateDirectoryOpens}:{}), opens: sample.opens, ...(sample.ls ? { finalLstats: sample.ls } : {}), nativeBatches: sample.batches.length, wires: handles.length,
      finalMs: sample.finalEnd - sample.start, throughFirstNativeMs: sample.batches[0][0] - sample.start,
      nativeMs: sample.batches.reduce((sum, [start, end]) => sum + end - start, 0),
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
  for (let round = 1; round <= 7; round++) {
    for (const variant of (round % 2 ? [...variants].reverse() : variants)) await measure(variant, round)
  }
  const [before,after] = rows.slice(0,2)
  assert.deepEqual([before.stateDirectoryOpens,after.stateDirectoryOpens],[64*4,64*2])
  assert.ok(after.finalLstats.catalogRoot<before.finalLstats.catalogRoot)
  assert.ok(before.finalLstats.total-after.finalLstats.total>=2*(128+128+130))
  checkCheckout()
  for (const {path,sha256} of variants[0].urls) assert.equal(hash(readFileSync(join(repo,path))),sha256)
  assert.deepEqual(pinNative(), native)
} finally {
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
  assert.equal(measured.length, 7)
  const median = key => measured.map(row => row[key]).sort((a, b) => a - b)[3]
  return [name, Object.fromEntries(['finalMs', 'throughFirstNativeMs', 'nativeMs', 'postNativeMs', 'maxGapMs', 'observedWallMs'].map(key => [key, median(key)]))]
}))
const pairs = Array.from({length:7},(_,i)=>{
  const [a,b]=['baseline','candidate'].map(name=>rows.find(row=>row.name===name&&row.round===i+1))
  return {round:i+1,postNativeSavedMs:a.postNativeMs-b.postNativeMs,finalSavedMs:a.finalMs-b.finalMs,gapSavedMs:a.maxGapMs-b.maxGapMs}
})
const median = key=>pairs.map(row=>row[key]).sort((a,b)=>a-b)[3]
const timingGate={medianPairedPostNativeSavedMs:median('postNativeSavedMs'),medianPairedFinalSavedMs:median('finalSavedMs'),finalFasterPairs:pairs.filter(row=>row.finalSavedMs>0).length}
timingGate.passed=timingGate.medianPairedPostNativeSavedMs>=3&&timingGate.medianPairedFinalSavedMs>=5&&timingGate.finalFasterPairs>=5
console.log(JSON.stringify({
  schema:'saved-menu-retained-leaf-comparison/v1',pairs,timingGate,node: process.version, variants: variants.map(({ name, commit, urls }) => ({ name, commit, sources: urls })),
  loadedNative: native, loadedAddonCount: 1, faultControls, fixture: cleanup, normalizedWireSha256: wireSha256, rows, medians,
}))
