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

const [baseline, nativePath, trialPath] = process.argv.slice(2)
assert.equal(process.argv.length, 5)
assert.match(baseline, /^[a-f0-9]{40}$/u)
assert.equal(process.version, 'v24.20.0')
const repo = realpathSync(process.cwd())
const git = args => execFileSync('/usr/bin/git', ['-C', repo, ...args], { maxBuffer: 128 * 1024 })


const paths = ['src/user-raycast-bundle-files.ts']
const checkCheckout = () => {
  assert.equal(git(['rev-parse','HEAD']).toString().trim(),baseline)
  assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(), [
    ' M src/user-raycast-bundle-files.ts',
    ' M src/user-raycast-mac-menu.ts',
    ' M src/user-raycast-menu-bundle-native.h',
    ' M tests/user-raycast-desktop-menus.test.ts',
    '',
  ].join('\n'))
  assert.equal(git(['diff','--cached','--name-only']).toString(),'')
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
const trialPin = () => {
  assert.equal(realpathSync(trialPath),trialPath)
  const before = lstatSync(trialPath,{bigint:true})
  assert.ok(before.isFile()&&before.uid===BigInt(process.getuid())&&before.size===1331456n)
  const digest=hash(readFileSync(trialPath))
  assert.equal(digest,'d1029e2eab3fce28770d88a53be8b8dc63289caaaa31436496ceb5b69ad4fc2f')
  const pin=stat=>[stat.dev,stat.ino,stat.mode,stat.size,stat.mtimeNs,stat.ctimeNs].map(String)
  assert.deepEqual(pin(lstatSync(trialPath,{bigint:true})),pin(before))
  return {path:trialPath,sha256:digest,identity:pin(before)}
}
const privateTrial=trialPin()
const trial=createRequire(join(repo,'package.json'))(trialPath)
assert.equal(trial.abiVersion,6)
assert.equal(typeof trial.create,'function')
assert.equal(typeof trial.readSavedMenuBatch,'function')
assert.equal(typeof trial.readSavedMenuBatchWithRevisionCheck,'function')

const sourceRoot = pathToFileURL(join(repo, 'src') + '/').href

const variantUrl = (path, name) => pathToFileURL(join(repo,path)).href + '?revision-proof=' + name
const declarations = new Map()
const variants = ['baseline','candidate'].map(name => {
  const urls = paths.map(path => {
    const original=git(['show',baseline+':'+path])
    const source=name==='candidate'?readFileSync(join(repo,path)):original
    assert.equal(hash(source),name==='candidate'?'e596df2d68c60e582f7b0ea3700c74529cf76082997972e4e7c0ac813907f674':'4d1cec044ea368a294b640d3729b657f3c54d2a930406bcd7d0a144418cde40a')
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
const memberReceipts = new Set(), stateDirectories = new Set()
const originalOpen = fs.openSync
const originalLstat = fs.lstatSync
let fixture, cleanup, active, wireSha256
const rows = []
function verifyFaultControls(parent) {
  const dir=join(parent,'late-revision-controls')
  mkdirSync(dir,{mode:0o700})
  const dirOwner=lstatSync(dir,{bigint:true}), file=join(dir,'run.js')
  const write=()=>writeFileSync(file,'ABCD',{mode:0o600})
  const assertOwner=()=>{const s=lstatSync(dir,{bigint:true});assert.ok(s.isDirectory());assert.deepEqual([s.dev,s.ino,s.uid],[dirOwner.dev,dirOwner.ino,dirOwner.uid]);assert.equal(realpathSync(dir),dir)}
  try{
    writeFileSync(join(dir,'package.json'),'{}',{mode:0o600})
    writeFileSync(join(dir,'icon.png'),'icon',{mode:0o600})
    const plan=(name)=>[false,[['package.json',1],['icon.png',2],[name,0]].map(([leaf,retain])=>{
      const path=join(dir,leaf), stat=lstatSync(path,{bigint:true})
      return [path,Buffer.byteLength(leaf)+':'+leaf+':'+stat.size+':',stat.dev,stat.ino,stat.mode,stat.size,stat.mtimeNs,stat.ctimeNs,retain]
    })]
    const readCheck=()=>{
      const jobs=[plan('run.js')], rows=trial.readSavedMenuBatchWithRevisionCheck(jobs)
      assert.equal(rows.length,1)
      assert.equal(typeof rows.verifyRevisions,'function')
      assert.deepEqual(rows.slice(),trial.readSavedMenuBatch(jobs))
      return ()=>rows.verifyRevisions()[0]===true
    }
    write()
    const fresh=readCheck()
    assert.equal(fresh(),true);assert.equal(fresh(),false)
    const edit=readCheck(), before=lstatSync(file,{bigint:true})
    writeFileSync(file,'WXYZ')
    const after=lstatSync(file,{bigint:true})
    assert.deepEqual([after.dev,after.ino,after.size],[before.dev,before.ino,before.size])
    assert.ok(after.mtimeNs!==before.mtimeNs||after.ctimeNs!==before.ctimeNs)
    assert.equal(edit(),false)
    const swapped=readCheck()
    const parked=join(dir,'parked.js')
    fs.renameSync(file,parked);write()
    assert.equal(swapped(),false)
    const linked=readCheck()
    fs.unlinkSync(file);fs.symlinkSync(parked,file)
    assert.equal(linked(),false)
    fs.unlinkSync(file);write()
    const chmod=readCheck()
    fs.chmodSync(file,0o700)
    assert.equal(chmod(),false)
    fs.chmodSync(file,0o600)
    const removed=readCheck()
    fs.unlinkSync(file)
    assert.equal(removed(),false)
    write()
    writeFileSync(join(dir,'second.js'),'ABCD',{mode:0o600})
    const two=trial.readSavedMenuBatchWithRevisionCheck([plan('run.js'),plan('second.js')])
    assert.deepEqual(two.slice(),trial.readSavedMenuBatch([plan('run.js'),plan('second.js')]))
    writeFileSync(file,'WXYZ')
    assert.deepEqual(two.verifyRevisions(),[false,true])
    assert.deepEqual(two.verifyRevisions(),[])
    return {fresh:true,consumed:true,sameSizeEditRefused:true,inodeReplacementRefused:true,linkRefused:true,modeChangeRefused:true,missingRefused:true,independentGroupSlots:true}
  } finally {
    assertOwner();fs.rmSync(dir,{recursive:true})
    assert.throws(()=>lstatSync(dir),{code:'ENOENT'})
  }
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
        const output = name==='candidate' ? trial.readSavedMenuBatchWithRevisionCheck(jobs) : trial.readSavedMenuBatch(jobs)
        const end = performance.now()
        assert.ok(output?.length === 8 && output.every(Boolean))
        sample.batches.push([start, end])
        if (sample.batches.length === 8) sample.phase = 'namespace'
        if (round === 0) assert.deepEqual(output.map(row=>row.slice(0,3)),trial.readSavedMenuBatch(jobs))
        if (name==='baseline') return output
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
    assert.equal(sample.nativeRechecks, name==='candidate'?64:0)
    assert.equal(sample.groupRechecks, name==='candidate'?8:0)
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
  assert.deepEqual([before.stateDirectoryOpens,after.stateDirectoryOpens],[64*4,64*4])
  assert.equal(after.finalLstats.catalogRoot,before.finalLstats.catalogRoot)
  assert.equal(before.finalLstats.total-after.finalLstats.total,64*127)
  assert.deepEqual(trialPin(),privateTrial)
  checkCheckout()
  for (const {path,sha256} of variants[1].urls) assert.equal(hash(readFileSync(join(repo,path))),sha256)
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
timingGate.passed=timingGate.medianPairedPostNativeSavedMs>=4&&timingGate.medianPairedFinalSavedMs>=3&&timingGate.finalFasterPairs>=5
console.log(JSON.stringify({
  schema:'saved-menu-production-revision-comparison/v1',pairs,timingGate,node: process.version, variants: variants.map(({ name, commit, urls }) => ({ name, commit, sources: urls })),
  archivedReference: native, loadedNative: privateTrial, loadedAddonCount: 1, faultControls, fixture: cleanup, normalizedWireSha256: wireSha256, rows, medians,
}))
