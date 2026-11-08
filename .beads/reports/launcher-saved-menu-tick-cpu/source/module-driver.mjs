import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync, fsyncSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
assert.equal(process.argv.length, 1)
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.deepEqual(process.execArgv, ['--input-type=module'])
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const full = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const helperName = 'saved-menu-snapshot-custody-prepare.mjs'
const helperPath = join(work, helperName)
const helperSha = 'ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b'
const folderIdentity = () => {
  assert.equal(realpathSync(work), work)
  const stat = lstatSync(work, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (Number(stat.mode) & 0o022) === 0)
  return Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(stat[key])]))
}
const bootstrapFolder = folderIdentity()
function bootstrapHelper() {
  assert.deepEqual(folderIdentity(), bootstrapFolder)
  assert.equal(realpathSync(helperPath), helperPath)
  const before = lstatSync(helperPath, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === BigInt(process.getuid()) && (Number(before.mode) & 0o022) === 0)
  assert.equal(before.size, 12476n)
  const identity = full(before), fd = openSync(helperPath, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  const errors = []
  try {
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    const buffer = Buffer.alloc(12477)
    let total = 0
    while (total < buffer.length) {
      const count = readSync(fd, buffer, total, buffer.length - total, null)
      if (count === 0) break
      total += count
    }
    assert.equal(total, 12476); assert.equal(hash(buffer.subarray(0, total)), helperSha)
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    assert.deepEqual(full(lstatSync(helperPath, { bigint: true })), identity)
    assert.deepEqual(folderIdentity(), bootstrapFolder)
  } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Helper preflight and close failed', { cause: errors[0] })
  return identity
}
const helperIdentity = bootstrapHelper()
const { checkedFile, directoryPin } = await import(pathToFileURL(helperPath).href)
assert.deepEqual(bootstrapHelper(), helperIdentity)


function saveNew(name, content) {
 assert.ok(typeof name==='string'&&!name.includes('/')&&!name.includes('\n'))
 const bytes=Buffer.from(content),path=join(work,name)
 assert.ok(bytes.length<=65536);assert.throws(()=>lstatSync(path),{code:'ENOENT'})
 const pin=directoryPin(work),fd=openSync(path,'wx',0o600),errors=[]
 let identity
 try {writeFileSync(fd,bytes);fsyncSync(fd);identity=full(fstatSync(fd,{bigint:true}))}catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length===1)throw errors[0];if(errors.length>1)throw new AggregateError(errors,'Create and close failed',{cause:errors[0]})
 const saved=checkedFile(path,65536);assert.ok(saved.content.equals(bytes));assert.deepEqual(saved.identity,identity)
 assert.deepEqual(directoryPin(work),pin);assert.equal(Number(saved.identity.mode)&0o777,0o600)
 return {name,path,bytes:saved.bytes,sha256:saved.sha256,identity:saved.identity}
}

const gitConfig={"path":"/Users/taowang/projects/tockteam/.git/config","bytes":1257,"sha256":"75738af72510098712bfa54c54e130401f02debccc91842f05ee0b0e08ca27ab","identity":{"dev":"16777234","ino":"330292769","uid":"501","mode":"33188","size":"1257","mtimeNs":"1790957222709405896","ctimeNs":"1790957222709473146"}};
const gitEnvironment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_SYSTEM:'/dev/null',GIT_ATTR_NOSYSTEM:'1',GIT_TERMINAL_PROMPT:'0',GIT_NO_REPLACE_OBJECTS:'1',GIT_NO_LAZY_FETCH:'1',GIT_OPTIONAL_LOCKS:'0'};
const gitBase=['--no-pager','--no-optional-locks','--literal-pathspecs','--git-dir='+join(repo,'.git'),'--work-tree='+repo,'-c','core.fsmonitor=false','-c','core.untrackedCache=false','-c','core.hooksPath=/dev/null','-c','core.attributesFile=/dev/null','-c','core.pager=cat','-c','color.ui=false'];
function checkGitConfig(){const f=checkedFile(gitConfig.path,65536);assert.equal(f.bytes,gitConfig.bytes);assert.equal(f.sha256,gitConfig.sha256);assert.deepEqual(f.identity,gitConfig.identity)}
function git(args,maxBuffer=65536,extraEnv={}){checkGitConfig();const result=execFileSync('/usr/bin/git',[...gitBase,...args],{cwd:repo,env:{...gitEnvironment,...extraEnv},maxBuffer,timeout:30000});checkGitConfig();return result}




import {randomUUID} from 'node:crypto'
import {mkdirSync} from 'node:fs'
import {isBuiltin} from 'node:module'
import {isAbsolute,resolve} from 'node:path'
const head="f96b962b504e9f87a1f911e60e2b4d8df2ccb0e5", packageProof={"path":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-B6DrfB/result.json","bytes":3188,"sha256":"582fd6a7fcb11d8d7c38904fdf1406ca4f718940fedc743b2d5a6c566d208dc5","identity":{"dev":"16777234","ino":"536009344","uid":"501","mode":"33152","size":"3188","mtimeNs":"1794124535642147426","ctimeNs":"1794124535642147426"}}, known={"scripts/user-raycast-roster-saved-state.mjs":"0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0",".beads/reports/launcher-saved-menu-electron-roster/source/measure.mjs":"22fa034a9b5b0f80afd397857b95bcbbc1f50e4a3144cdbffda02d2cc9ace9e2","saved-menu-comparison-observer.mjs":"7d607fa60f572871829e54cec38e772864dde187e89cb122fa38078ff58bb65f","saved-menu-snapshot-resources.mjs":"c759518647650f56ae9c4b13ce83b891f4b638848a6d9391e481eda0ed244f28","saved-menu-snapshot-system-sampler.mjs":"57bdccd26cb6b3ec37e1dbaaffd32b1b29c728f3d26686a3e21005587478e4ed"}
const pin=(path,max=65536,retain=false)=>{const f=checkedFile(path,max,retain);return {path,bytes:f.bytes,sha256:f.sha256,identity:f.identity,...(retain?{content:f.content}:{})}}
const bound=(expected)=>{const f=pin(expected.path,Math.max(65536,expected.bytes));assert.deepEqual(f,expected)}
assert.equal(git(['rev-parse','HEAD']).toString().trim(),head)
assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'')
bound(packageProof)
for(const [name,digest] of Object.entries(known)) assert.equal(pin(join(name.includes('/')?repo:work,name)).sha256,digest)
const resourcePath=join(work,'saved-menu-snapshot-resources.mjs'), samplerPath=join(work,'saved-menu-snapshot-system-sampler.mjs')
const {createSnapshotResourceBoundary}=await import(pathToFileURL(resourcePath).href)
const {readSnapshotSystemResources}=await import(pathToFileURL(samplerPath).href)
const resources=createSnapshotResourceBoundary({readResources(){
  const row=readSnapshotSystemResources(work);assert.deepEqual(row.failures,[]);return row.values
}})
const sample=resources.check('before-product-proof-module')
const helper=join(repo,'scripts/user-raycast-roster-saved-state.mjs'), {captureRosterFixture}=await import(pathToFileURL(helper).href)
const createName=()=> 'tockteam-user-raycast-roster-'+randomUUID()+'.noindex'
const roster=join(repo,'.cache',createName())
mkdirSync(roster,{mode:0o700})
const rosterEmpty=captureRosterFixture(roster), rosterIdentity=directoryPin(roster,true)
assert.deepEqual(rosterEmpty.totals,{files:0,directories:1,bytes:0,symlinks:0})
for (const arm of ['inert','native']) {
const root=join(work,createName())
mkdirSync(root,{mode:0o700})
console.log(JSON.stringify({phase:'product-proof-owned-roots',arm,root,roster,rosterIdentity}))
const sources=join(root,'bundle-inputs')
mkdirSync(sources,{mode:0o700})
const write=(name,body)=>{const path=join(sources,name);writeFileSync(path,body,{mode:0o600,flag:'wx'});return path}
const exactly=(source,before,after)=>{
 assert.equal(source.split(before).length,2,'Require a unique product timing boundary')
 return source.replace(before,after)
}
const timelineSource=pin("/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-timeline-timing-01.mjs",65536,true)
assert.equal(timelineSource.sha256,"5669a7e678913d18b5fec3104ad56da5f46626cb1ac7aecd9501268d60743a1e")
const timelineObserver=pin("/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-timeline-observer-01.mjs",65536)
assert.equal(timelineObserver.sha256,"c2df8c70814c466b991b71f9f9f21081e44be58d9213383ac8d8e9f3ecb7f6e2")
write('product-restore-timing.mjs',exactly(timelineSource.content.toString(),"export function end() {\n  assert.equal(ended,undefined)\n  ended=now()\n}","let publicationCpu\nfunction sampleCpu() {\n  assert.equal(typeof process.threadCpuUsage,'function')\n  return { thread: process.threadCpuUsage(), process: process.cpuUsage() }\n}\nexport function end() {\n  assert.equal(ended,undefined)\n  ended=now()\n  publicationCpu=sampleCpu()\n}\nexport function firstTickCpu() {\n  assert.ok(publicationCpu)\n  const current=sampleCpu()\n  const delta=(before,after)=>{\n    const userUs=after.user-before.user, systemUs=after.system-before.system\n    assert.ok(Number.isSafeInteger(userUs)&&Number.isSafeInteger(systemUs)&&userUs>=0&&systemUs>=0)\n    return {userUs,systemUs,totalUs:userUs+systemUs}\n  }\n  return {thread:delta(publicationCpu.thread,current.thread),process:delta(publicationCpu.process,current.process)}\n}"))
const rawPath=join(repo,'src/user-raycast-desktop-menus.ts'), raw=pin(rawPath,65536,true)
let instrumented=raw.content.toString().replace(/from '\.\/([^'\n]+\.ts)'/g,(_all,leaf)=>'from '+JSON.stringify(join(repo,'src',leaf)))
instrumented="import * as productRestoreTiming from './product-restore-timing.mjs'\n"+instrumented
instrumented=exactly(instrumented,'      const byInstallation = new Map','      productRestoreTiming.begin()\n      try {\n      const byInstallation = new Map')
instrumented=exactly(instrumented,'      for (const item of verified) {','      productRestoreTiming.beginPublication()\n      for (const item of verified) {')
instrumented=exactly(instrumented,'      return current()\n    },','      return current()\n      } finally { productRestoreTiming.end() }\n    },')

instrumented=exactly(instrumented,'      for (const item of options.catalog.iterateSavedMenuSnapshots()) {',
 '      productRestoreTiming.startDiscovery()\n      for (const item of options.catalog.iterateSavedMenuSnapshots()) {')
instrumented=exactly(instrumented,'        await new Promise<void>(resolve => setImmediate(resolve))\n        if (!current()) return false',
 '        productRestoreTiming.finishDiscovery()\n        await new Promise<void>(resolve => setImmediate(resolve))\n        if (!current()) return false\n        productRestoreTiming.startDiscovery()')

write('user-raycast-desktop-menus.ts',instrumented)
const measurePath=join(repo,'.beads/reports/launcher-saved-menu-electron-roster/source/measure.mjs')
let measure=pin(measurePath,65536,true).content.toString().replace("import { gzipSync } from 'node:zlib'\n",'')
measure=exactly(measure,"from './saved-menu-comparison-observer.mjs'",'from '+JSON.stringify(timelineObserver.path))
measure=exactly(measure, '  const observer = createSavedMenuComparisonObserver({', "  let firstLiveTick\n  const schedule = callback => setImmediate(() => {\n    if (restoreResolved !== undefined && firstLiveTick === undefined) {\n      firstLiveTick = { at: now(), cpu: probe.firstTickCpu(), liveItems: handles.filter(handle => handle.wire !== undefined && handle.closeAttempts === 0).length }\n    }\n    callback()\n  })\n  const observer = createSavedMenuComparisonObserver({")
measure=exactly(measure,'    performance, setImmediate, clearImmediate,','    performance, setImmediate: schedule, clearImmediate,')

measure=exactly(measure,'probe, createNative, nativeImage','probe, createNative, readSavedMenuBatch, nativeImage')
measure=exactly(measure,'    catalog,\n    icon(bytes)', '    catalog, readSavedMenuBatch,\n    icon(bytes)')

measure="import { PerformanceObserver } from 'node:perf_hooks'\n"+measure
measure=exactly(measure,"      if (handles.length === 0) resourceCheck('before-native-create')",
  "      if (handles.length === 0) {\n        const guardStarted=now()\n        resourceCheck('before-native-create')\n        probe.noteNativeGuard(guardStarted,now())\n      }")
const measurementStart=measure.indexOf('  let wallMs, closeLoopMs\n')
const measurementEnd=measure.indexOf("  resourceCheck('after-teardown')",measurementStart)
assert.ok(measurementStart>0&&measurementEnd>measurementStart)
measure=measure.slice(0,measurementStart)+"\n  let wallMs, closeLoopMs, restoreStarted, restoreResolved, teardownStarted, teardownEnded, firstAfterCloseTick, observation\n  const gcEvents = []\n  let gcTruncated = false\n  const collectGc = entries => {\n    for (const entry of entries) {\n      if (gcEvents.length >= 128) { gcTruncated = true; break }\n      const { startTime, duration } = entry\n      if (Number.isFinite(startTime) && Number.isFinite(duration) && duration >= 0) {\n        gcEvents.push({ startMs: startTime, endMs: startTime + duration, kind: entry.detail?.kind ?? null })\n      }\n    }\n  }\n  const gcObserver = new PerformanceObserver(list => collectGc(list.getEntries()))\n  gcObserver.observe({ entryTypes: ['gc'] })\n  try {\n    try {\n      observation = await observer.measure(async () => {\n        restoreStarted = now()\n        const restored = await menus.restore(current)\n        restoreResolved = now()\n        wallMs = restoreResolved - restoreStarted\n        return restored\n      })\n    } finally {\n      teardownStarted = now()\n      menus.close()\n      teardownEnded = now()\n      closeLoopMs = teardownEnded - teardownStarted\n    }\n    firstAfterCloseTick = await new Promise(resolve => setImmediate(() => resolve(now())))\n  } finally {\n    collectGc(gcObserver.takeRecords())\n    gcObserver.disconnect()\n  }\n"+measure.slice(measurementEnd)

const tail=measure.indexOf('  const { status, fault, catalogCalls, publicationStarted, timings, spans }')
assert.ok(tail>0)
measure=measure.slice(0,tail)+`  const timing=probe.report({gap:observation.maximumGap,restoreStarted,teardownStarted,teardownEnded,gcEvents,gcTruncated})
  assert.ok(Math.abs(timing.timeline.maximumGap.durationMs-observation.maxEventLoopGapMs)<1e-6)
  assert.ok(timing.finalMs<=wallMs)
  assert.equal(firstLiveTick?.liveItems,count)
  assert.ok(timing.timeline.finalEnded <= restoreResolved && restoreResolved <= firstLiveTick.at &&
    firstLiveTick.at <= teardownStarted && teardownEnded <= firstAfterCloseTick)
  assert.ok(timing.timeline.maximumGap.endMs <= teardownStarted)
  const overlap = (start, end) => gcEvents.reduce((sum, event) => sum + Math.max(0, Math.min(end, event.endMs) - Math.max(start, event.startMs)), 0)
  const ticks = {
    liveItems: firstLiveTick.liveItems,
    restoreResolved, firstLiveTick: firstLiveTick.at, firstAfterCloseTick,
    publicationToLiveTickMs: firstLiveTick.at - timing.timeline.finalEnded,
    publicationToLiveTickCpu: firstLiveTick.cpu,
    restoreResolutionToLiveTickMs: firstLiveTick.at - restoreResolved,
    teardownToNextTickMs: firstAfterCloseTick - teardownEnded,
    publicationToLiveTickGcMs: overlap(timing.timeline.finalEnded, firstLiveTick.at),
    teardownToNextTickGcMs: overlap(teardownEnded, firstAfterCloseTick),
  }
  return { restored:true,wallMs,closeLoopMs,iconMs,buttons,callbacks,ticks,
    maxEventLoopGapThroughFirstTickMs:observation.maxEventLoopGapMs,initialTimerLatenessMs:observation.initialTimerLatenessMs,timing }
}
`
write('measure.mjs',measure)
const input=write('entry.mjs',[
 "import assert from 'node:assert/strict'",
 "import { lstatSync, realpathSync } from 'node:fs'",
 "import { join } from 'node:path'",
 "import * as probe from './product-restore-timing.mjs'",
 "import { createUserRaycastDesktopMenus } from './user-raycast-desktop-menus.ts'",
 "import { measureElectronSavedMenus } from './measure.mjs'",
 'import { UserRaycastInstallCatalog } from '+JSON.stringify(join(repo,'src/user-raycast-catalog.ts')),
 'import { createUserRaycastMacMenu, readUserRaycastMacMenuBatch } from '+JSON.stringify(join(repo,'src/user-raycast-mac-menu.ts')),
 'import { createSnapshotResourceBoundary } from '+JSON.stringify(resourcePath),
 'import { readSnapshotSystemResources } from '+JSON.stringify(samplerPath),
 'const roster = '+JSON.stringify(rosterIdentity),
 'const moduleDirectory = '+JSON.stringify(root),
 'const arm = '+JSON.stringify(arm),
 'function checkRoster(){const stat=lstatSync(roster.path);assert.ok(stat.isDirectory());assert.equal(realpathSync(roster.path),roster.path);for(const key of ["dev","ino","uid","mode"])assert.equal(stat[key],roster[key])}',
 'export async function runSavedMenuRestore(moduleRoot,nativePath,nativeImage,current){',
 ' assert.equal(moduleRoot,moduleDirectory);checkRoster();assert.equal(process.type,"browser")',
 ' const resources=createSnapshotResourceBoundary({readResources(){const sample=readSnapshotSystemResources(roster.path);assert.deepEqual(sample.failures,[]);return sample.values}})',
 ' const catalog=new UserRaycastInstallCatalog({root:join(roster.path,"catalog"),legacyRoot:join(roster.path,"legacy")})',
 ' let nativeGroups=0, revisionGroups=0, nativeOwners=0',
 ' const measurement=await measureElectronSavedMenus({createMenus:createUserRaycastDesktopMenus,catalog,probe,nativeImage,current,',
 '   readSavedMenuBatch:jobs=>{',
 '     const result=probe.readNative(jobs,jobs=>readUserRaycastMacMenuBatch(nativePath,jobs))',
 '     nativeGroups++',
 '     assert.equal(typeof result?.verifyRevisions,"function")',
 '     const verify=result.verifyRevisions',
 '     result.verifyRevisions=()=>{ assert.equal(nativeGroups,8); revisionGroups++; return verify() }',
 '     return result',
 '   },',
 '   createNative(click,tracking){',
 '     if(arm==="inert") return {update(){},close(){}}',
 '     const owner=createUserRaycastMacMenu(nativePath,click,tracking)',
 '     nativeOwners++',
 '     return owner',
 '   },',
 '   resourceCheck(stage){checkRoster();resources.check(stage)}',
 ' })',
 ' assert.equal(nativeGroups,8);assert.equal(revisionGroups,8)',
 ' assert.equal(nativeOwners,arm==="native"?64:0)',
 ' return {...measurement,arm,nativeOwners,revisionGroups,resources:resources.snapshots()}',
 '}',
].join('\n')+'\n')
const compiler=pin(join(repo,'node_modules/.pnpm/@esbuild+darwin-arm64@0.25.12/node_modules/@esbuild/darwin-arm64/bin/esbuild'),10*1024*1024)
assert.equal(compiler.sha256,'3e030ee2aa86ad3c33e5e95ae0e53bb03de40e0da35c9b1180a67de4a497cae5')
const modulePath=join(root,'restore.mjs'), meta=join(root,'bundle-metafile.json'), env={HOME:process.env.HOME,PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',TMPDIR:root}
const args=[input,'--bundle','--platform=node','--target=node24','--format=esm','--log-level=warning',
 "--banner:js=import { createRequire as requireForProof } from 'node:module'; const require = requireForProof(import.meta.url);",
 '--metafile='+meta,'--outfile='+modulePath]
execFileSync(compiler.path,args,{cwd:root,env,timeout:20000,maxBuffer:16384,stdio:['ignore','pipe','pipe']})
bound(compiler)
const graphPin=pin(meta,512*1024)
const metaBuffer=Buffer.alloc(graphPin.bytes), fd=openSync(meta,constants.O_RDONLY|constants.O_NOFOLLOW)
try{
 assert.deepEqual(full(fstatSync(fd,{bigint:true})),graphPin.identity)
 let offset=0
 while(offset<metaBuffer.length){const size=readSync(fd,metaBuffer,offset,metaBuffer.length-offset,null);assert.ok(size>0);offset+=size}
 assert.deepEqual(full(fstatSync(fd,{bigint:true})),graphPin.identity)
}finally{closeSync(fd)}
assert.equal(hash(metaBuffer),graphPin.sha256)
const graph=JSON.parse(metaBuffer), outputs=Object.values(graph.outputs)
assert.equal(outputs.length,1)
assert.ok(outputs[0].imports.every(x=>x.external&&isBuiltin(x.path)))
const allowedSkins=new Set([join(repo,'plugins/skins/src/skin-ids.ts'),join(repo,'plugins/skins/src/skins.ts')])
for(const path of allowedSkins)assert.equal(pin(path).sha256,hash(git(['show',head+':'+path.slice(repo.length+1)])))
const inputPins=Object.keys(graph.inputs).map(relative=>{
 const path=resolve(root,relative), actual=realpathSync(path)
 assert.equal(actual,path)
 assert.ok(path.startsWith(repo+'/src/')||path.startsWith(repo+'/node_modules/.pnpm/')||path.startsWith(work+'/')||allowedSkins.has(path),'Unrecognized proof input '+path)
 return pin(path,2*1024*1024)
})
assert.equal(inputPins.length,124)
const compileInputs=saveNew('saved-menu-tick-cpu-'+arm+'-compile-inputs-01.json',JSON.stringify(inputPins,null,2)+'\n')
const module=pin(modulePath,1024*1024)
assert.equal(Number(module.identity.mode)&0o7777,0o644)
const chmod = (await import('node:fs')).chmodSync
chmod(modulePath,0o600)
const approved=pin(modulePath,1024*1024)
assert.equal(approved.sha256,module.sha256)
assert.equal(Number(approved.identity.mode)&0o7777,0o600)
assert.equal(pin(rawPath).sha256,raw.sha256)
assert.equal(git(['rev-parse','HEAD']).toString().trim(),head)
assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'')
const record=saveNew('saved-menu-tick-cpu-'+arm+'-module-01.json',JSON.stringify({
  schema:'saved-menu-product-electron-module/v1',head,arm,root,roster,rosterIdentity,rosterEmpty,module:approved,
  compileInputs,metafile:graphPin,compiler,args,sample,sourceCount:inputPins.length,comparisonBaselinePackageProof:packageProof,restoreCalled:false,wholeGoalComplete:false,
},null,2)+'\n')
const moduleTree=saveNew('saved-menu-tick-cpu-'+arm+'-module-tree-01.json',JSON.stringify(captureRosterFixture(root),null,2)+'\n')
console.log(JSON.stringify({arm,record,module:approved,compileInputs,moduleTree,metafile:graphPin,root,roster,rosterIdentity,sourceCount:inputPins.length}))
}
