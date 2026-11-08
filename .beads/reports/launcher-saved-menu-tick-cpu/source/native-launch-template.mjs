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



function checkedBytes(path,limit){
  const f=checkedFile(path,limit,false)
  const buffer=Buffer.alloc(f.bytes)
  const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
  try {
    assert.deepEqual(full(fstatSync(fd,{bigint:true})),f.identity)
    let offset=0
    while(offset<buffer.length){
      const count=readSync(fd,buffer,offset,buffer.length-offset,offset)
      assert.ok(count>0,'Pinned proof file truncated')
      offset+=count
    }
    assert.equal(readSync(fd,Buffer.alloc(1),0,1,offset),0,'Pinned proof file grew')
    assert.deepEqual(full(fstatSync(fd,{bigint:true})),f.identity)
    assert.equal(hash(buffer),f.sha256)
  } finally { closeSync(fd) }
  assert.deepEqual(full(lstatSync(path,{bigint:true})),f.identity)
  return{...f,content:buffer}
}

import { mkdirSync, mkdtempSync } from 'node:fs'
const cfg=__TICK_CPU_CONFIG__
const pin=(path,limit=65536)=>({path,...checkedFile(path,limit,false)})
const bare=p=>({path:p.path,bytes:p.bytes,sha256:p.sha256,identity:p.identity})
const bound=p=>{const f=pin(p.path,Math.max(65536,p.bytes));assert.deepEqual(f,bare(p));return f}
const read=(p,limit=Math.max(65536,p.bytes))=>{bound(p);return JSON.parse(checkedBytes(p.path,limit).content)}
const head=()=>{
 assert.equal(git(['rev-parse','HEAD']).toString().trim(),cfg.head)
 assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'')
}
head()
const oldPath=join(repo,'.beads/reports/launcher-saved-menu-catalog-admission/signed/scope.json')
const old=JSON.parse(checkedBytes(oldPath,65536).content)
assert.equal(old.schema,'raycast-packaged-app-launch/v1')
assert.equal(old.consumerRootKind,'uninstalled-private-copy')
assert.equal(old.signedProduct,'151a39e32139e97ea4c98c9a6509500cb04d10a7')
assert.ok(old.authority.ownInactiveApp&&old.authority.mockKeychainFirst&&old.authority.preEntryPlacement&&old.authority.stopOnNewSecurityAgent)
assert.equal(old.authority.maxShortLivedAppOwnedStatusItems,64)
assert.deepEqual(old.expected.nativeBatchSizes,[8,8,8,8,8,8,8,8])
assert.equal(old.resources.freeMin,512*1024*1024)
const control=read(cfg.controlApp,256*1024)
const priorExit=read(cfg.controlSupervisor,256*1024)
assert.equal(control.sourceRevision,cfg.controlHead)
assert.equal(control.checksPassed,true)
assert.equal(control.cleanupPassed,true)
assert.equal(control.sessions.length,1)
assert.deepEqual(control.sessions[0].normalExit,{code:0,signal:null})
assert.equal(control.packageProof.nativeSha256,cfg.controlNativeSha256)
assert.ok(priorExit.stopped&&priorExit.verificationProcessComplete)
assert.deepEqual(priorExit.closeResult,{code:0,signal:null})
const matching=read(cfg.runtimeMatch)
assert.equal(matching.head,cfg.product.sourceHead)
assert.equal(matching.package,cfg.product.app)
assert.deepEqual(matching.matchedRoots.map(row=>row.path),['dsh-runtime','node-runtime','bin','lib'])
const plan=read(cfg.module.record)
assert.equal(plan.head,cfg.head)
assert.deepEqual(plan.comparisonBaselinePackageProof,cfg.controlProof)
assert.equal(plan.restoreCalled,false)
assert.ok(cfg.role==='inert'||cfg.role==='native')
assert.equal(plan.arm,cfg.role)
assert.deepEqual(directoryPin(plan.roster,true),plan.rosterIdentity)
const setup=bound(cfg.setup)
const seeded=read(setup)
assert.equal(seeded.root,plan.roster);assert.deepEqual(seeded.owner,plan.rosterIdentity)
assert.deepEqual(seeded.modulePins,cfg.modulePins)
assert.ok(seeded.modulePins.some(pin=>pin.sha256===cfg.module.record.sha256))
assert.equal(seeded.appStarted,false)
assert.deepEqual(seeded.allowedSequentialArms,['inert','native'])
assert.equal(seeded.exactInventoryBetweenArms,true)
const parity=read(cfg.moduleParity)
assert.equal(parity.head,cfg.head)
assert.equal(parity.roster,plan.roster)
assert.equal(parity.commonInputs,123)
assert.deepEqual(parity.normalizedOnly,['moduleRoot','arm'])
assert.deepEqual(parity.arms[cfg.role],{record:cfg.module.record,module:cfg.module.module})
const priorArmPins=[]
if(cfg.role==='inert'){
 assert.equal(cfg.previous,null)
}else{
 assert.ok(cfg.previous)
 const first=read(cfg.previous)
 assert.equal(first.role,'inert')
 assert.equal(first.head,cfg.head)
 assert.equal(first.signedProduct,cfg.product.sourceHead)
 assert.equal(first.appAndSupervisorStopped,true)
 assert.equal(first.fixtureIntegrityAfter,true)
 assert.equal(first.inventorySha256,seeded.inventoryEntrySha256)
 assert.deepEqual(first.roots.roster,plan.rosterIdentity)
 const firstApp=read(first.consumer,256*1024)
 assert.ok(firstApp.checksPassed&&firstApp.cleanupPassed)
 assert.equal(firstApp.packageProof.asarSha256,cfg.static.archive.sha256)
 assert.equal(firstApp.packageProof.nativeSha256,cfg.static.native.sha256)
 assert.deepEqual(firstApp.packageProof.bundle,cfg.product.bundle)
 assert.equal(firstApp.savedMenuRestore.result.arm,'inert')
 assert.equal(firstApp.savedMenuRestore.result.nativeOwners,0)
 priorArmPins.push(bare(first.consumer),bare(first.terminal))
 const terminal=read(first.terminal)
 assert.ok(terminal.stopped&&terminal.verificationProcessComplete)
 assert.deepEqual(terminal.closeResult,{code:0,signal:null})
}
assert.deepEqual(seeded.totals,{files:25415,directories:329,bytes:3292041188,symlinks:0})
const inventory=bound(seeded.inventory)
const inventoryReceipt=read(inventory,16*1024*1024)
assert.equal(inventoryReceipt.sha256,seeded.inventoryEntrySha256)
assert.equal(seeded.resources.freeMin>=old.resources.freeMin,true)
assert.equal(seeded.resources.availableMin>=old.resources.availableMin,true)
const proof=read(cfg.product.packageProof)
assert.equal(proof.signatureVerified,true)
assert.equal(proof.installed,false)
assert.deepEqual(proof.bundle,cfg.product.bundle)
assert.equal(proof.inspection.archive.sha256,cfg.static.archive.sha256)
assert.equal(proof.inspection.native.sha256,cfg.static.native.sha256)
assert.equal(proof.inspection.appPath,cfg.static.archive.path)
assert.equal(proof.inspection.native.path,cfg.static.native.path)
const signedArchive=pin(proof.inspection.appPath,128*1024*1024)
const signedNative=pin(proof.inspection.native.path,8*1024*1024)
assert.deepEqual([signedArchive.sha256,signedNative.sha256],[cfg.static.archive.sha256,cfg.static.native.sha256])
const sharedPins=[old.controller,old.worker,old.lifecycleModule,old.cleanupModule,old.fixtureCustody,old.resourceBoundary,old.resourceSampler]
for(const p of sharedPins)bound(p)
const fixturePath=join(repo,'scripts/user-raycast-roster-saved-state.mjs')
assert.equal(old.fixtureCustody.path,fixturePath)
const {captureRosterFixture}=await import(pathToFileURL(fixturePath).href)
const checkFixture=()=>assert.deepEqual(captureRosterFixture(plan.roster),inventoryReceipt)
checkFixture()
const resource=await import(pathToFileURL(old.resourceBoundary.path).href)
const sampler=await import(pathToFileURL(old.resourceSampler.path).href)
const resourceGuard=resource.createSnapshotResourceBoundary({readResources(){
  const sample=sampler.readSnapshotSystemResources(plan.roster)
  assert.deepEqual(sample.failures,[])
  return sample.values
}})
const sample=resourceGuard.check('before-tick-cpu-'+cfg.role+'-launch')
const oldClosure=read(old.launchClosure)
assert.equal(oldClosure.head,old.sourceRevision)
const changed=new Set(git(['diff','--name-only',oldClosure.head+'..'+cfg.head]).toString().trim().split('\n'))
function tracked(path,maximum=128*1024){
 assert.ok(path.startsWith(repo+'/'))
 const f=pin(path,maximum)
 assert.equal(f.sha256,hash(git(['show',cfg.head+':'+path.slice(repo.length+1)],Math.max(maximum,1048576))))
 return f
}
const closurePaths=oldClosure.paths.map(p=>changed.has(p.path.slice(repo.length+1))?tracked(p.path,Math.max(128*1024,p.bytes)):bound(p))
const extra=tracked(join(repo,'scripts/raycast-reviewed-installed-notion-default.mjs'))
assert.ok(!closurePaths.some(p=>p.path===extra.path))
closurePaths.push(extra)
const launchClosure=saveNew('launcher-saved-menu-tick-cpu-'+cfg.role+'-closure-01.json',JSON.stringify({head:cfg.head,paths:closurePaths})+'\n')
const nodePin=bound(old.codePins.find(p=>p.path===old.node))
const proofModule=tracked(old.proofModule.path), testModule=tracked(join(repo,'tests/raycast-packaged-desktop-proof.test.ts'))
const scene=tracked(join(repo,'scripts/raycast-saved-menu-restore-proof-scene.mjs'))
const codePins=[...sharedPins,nodePin,proofModule,scene,testModule,extra,bare(cfg.module.record),setup,inventory,
  bare(cfg.module.moduleTree),bare(cfg.module.compileInputs),cfg.module.metafile,cfg.module.module,
  bare(cfg.moduleDriver),bare(cfg.fixtureDriver),bare(launchClosure),bare(cfg.controlApp),bare(cfg.controlSupervisor),bare(cfg.runtimeMatch),bare(cfg.inertControls),bare(cfg.moduleParity),...(cfg.previous?[bare(cfg.previous)]:[]),...priorArmPins,
  cfg.product.packageProof,signedArchive,signedNative,pin(proof.executable,128*1024*1024)]
const checkInputs=()=>{
 head()
 for(const p of [...closurePaths,...codePins])bound(p)
}
checkInputs()
const beforeSecurity=execFileSync('/bin/ps',['-axo','comm='],{encoding:'utf8',timeout:5000,maxBuffer:2*1024*1024})
const names=beforeSecurity.split('\n').map(row=>row.trim())
assert.ok(!names.some(row=>row.split('/').at(-1)==='SecurityAgent'))
assert.ok(!names.some(row=>row.startsWith(cfg.product.app+'/')||row.startsWith(cfg.otherApp+'/')||row.includes('/raycast-packaged-desktop.noindex-')))
const parent=join(repo,'.cache'),root=mkdtempSync(join(parent,'raycast-tick-cpu-'+cfg.role+'-supervision.noindex-')),temporary=join(root,'tmp')
directoryPin(root,true);mkdirSync(temporary,{mode:0o700})
const scope={...old,root,rootIdentity:full(lstatSync(root,{bigint:true})),parent,parentIdentity:full(lstatSync(parent,{bigint:true})),
 sourceRevision:cfg.head,signedProduct:cfg.product.sourceHead,role:'tick-cpu-'+cfg.role,proofModule,codePins,launchClosure,
 moduleRecord:cfg.module.record,setup,inventory,moduleReceipt:cfg.module.moduleTree,compileInputs:cfg.module.compileInputs,
 metafile:cfg.module.metafile,setupDriver:cfg.fixtureDriver,packageProof:cfg.product.packageProof,sample,
 environment:{...process.env,TMPDIR:temporary},
 appArgs:['--main-display-authorized','--package-proof='+cfg.product.packageProof.path,'--package-proof-sha256='+cfg.product.packageProof.sha256,
  '--saved-menu-restore-only','--saved-menu-restore-module='+cfg.module.module.path,'--saved-menu-restore-module-sha256='+cfg.module.module.sha256],
 expected:{...old.expected,addonSha256:cfg.static.native.sha256,asarSha256:cfg.static.archive.sha256,bundleSha256:proof.bundle.sha256,
  appPath:proof.privateApp,appExecutable:proof.executable},
 authority:{...old.authority,oneSealedSharedRoster:true,oneMeasurementPerArm:true,packagedProductionAddon:true,closeAfterFirstRestoreTick:true}
}
assert.equal(scope.limits.starts,1)
assert.equal(scope.limits.oneMeasurement,true)
const scopePin=saveNew('launcher-saved-menu-tick-cpu-'+cfg.role+'-scope-01.json',JSON.stringify(scope,null,2)+'\n')
const {runPackagedAppProof}=await import(pathToFileURL(old.controller.path).href)
bound(old.controller)
console.log(JSON.stringify({phase:'owned-tick-cpu-measurement-starting',role:cfg.role,root,scopePin,fixture:plan.roster,sample}))
const priorTmp=process.env.TMPDIR
let terminal
try {
 process.env.TMPDIR=temporary
 terminal=await runPackagedAppProof(scopePin)
} finally {
 if(priorTmp===undefined)delete process.env.TMPDIR
 else process.env.TMPDIR=priorTmp
 checkInputs()
}
const sup=read(terminal)
assert.ok(sup.verificationProcessComplete&&sup.stopped&&sup.lastPhase.checksPassed&&sup.lastPhase.cleanupPassed)
assert.deepEqual(sup.closeResult,{code:0,signal:null})
const consumerPath=join(sup.consumerRoot,'result.json')
assert.equal(consumerPath,sup.lastPhase.result)
const consumer=pin(consumerPath,256*1024), app=read(consumer)
for(const key of ['checksPassed','cleanupPassed','asarUnchanged','nativeUnchanged','sourceAsarUnchanged','sourceNativeUnchanged','sourceBundleMatches'])assert.equal(app[key],true)
for(const key of ['changedProtectedFiles','remainingOwned','unownedMarkerMatches','captures','errors','failedRequests'])assert.deepEqual(app[key],[])
assert.equal(app.sourceRevision,cfg.head)
assert.equal(app.securityAgentAppeared,false)
assert.equal(app.packageProof.asarSha256,cfg.static.archive.sha256)
assert.equal(app.packageProof.nativeSha256,cfg.static.native.sha256)
assert.deepEqual(app.packageProof.bundle,cfg.product.bundle)
assert.equal(app.sessions.length,1)
const [session]=app.sessions
assert.equal(session.args[0],'--use-mock-keychain')
assert.equal(session.focus.focusedWindowCount,0)
assert.equal(session.afterSavedMenuRestore.focusedWindowCount,0)
assert.equal(session.placement.armedBeforeWindows,true)
assert.deepEqual(session.normalExit,{code:0,signal:null})
assert.equal(app.savedMenuRestore.abiVersion,6)
assert.equal(app.savedMenuRestore.sha256,cfg.static.native.sha256)
assert.equal(app.savedMenuRestore.executable,proof.executable)
assert.equal(app.savedMenuRestore.moduleSha256,cfg.module.module.sha256)
assert.equal(app.savedMenuRestore.appProfileHadNoInstallationMarkers,true)
const measurement=app.savedMenuRestore.result
assert.equal(measurement.restored,true)
assert.deepEqual(measurement.callbacks,{clicks:0,tracking:0,open:0,send:0})
assert.deepEqual(measurement.timing.nativeBatches.map(row=>row.jobs),scope.expected.nativeBatchSizes)
assert.equal(measurement.buttons.length,64)
assert.ok(measurement.buttons.every(row=>row.closeAttempts===1))
for(const value of [measurement.maxEventLoopGapThroughFirstTickMs,measurement.wallMs,measurement.closeLoopMs,measurement.timing.finalMs,measurement.timing.publicationMs])assert.ok(Number.isFinite(value)&&value>=0)
const prior=control.savedMenuRestore.result
assert.equal(measurement.arm,cfg.role)
assert.equal(measurement.nativeOwners,cfg.role==='native'?64:0)
assert.equal(measurement.revisionGroups,8)
assert.equal(measurement.ticks.liveItems,64)
assert.ok(measurement.timing.timeline.finalEnded<=measurement.ticks.restoreResolved)
assert.ok(measurement.ticks.restoreResolved<=measurement.ticks.firstLiveTick)
assert.ok(measurement.ticks.firstLiveTick<=measurement.timing.timeline.teardownStarted)
assert.ok(measurement.timing.timeline.teardownEnded<=measurement.ticks.firstAfterCloseTick)
assert.equal(measurement.timing.timeline.gc.truncated,false)
const cpu=measurement.ticks.publicationToLiveTickCpu
for(const source of [cpu.thread,cpu.process]){
 assert.ok([source.userUs,source.systemUs,source.totalUs].every(n=>Number.isSafeInteger(n)&&n>=0))
 assert.equal(source.userUs+source.systemUs,source.totalUs)
}
assert.ok(cpu.thread.totalUs<=1000*measurement.ticks.publicationToLiveTickMs+1000)
assert.equal(prior.buttons.length,64)
const wires=rows=>rows.map(row=>[row.title,row.wireSha256]).sort(([a],[b])=>a.localeCompare(b))
assert.deepEqual(wires(measurement.buttons),wires(prior.buttons))
checkFixture()
const verified=saveNew('launcher-saved-menu-tick-cpu-'+cfg.role+'-verification-01.json',JSON.stringify({
 head:cfg.head,signedProduct:cfg.product.sourceHead,role:cfg.role,scope:scopePin,terminal,consumer,
 roots:{supervisor:directoryPin(root,true),consumer:directoryPin(sup.consumerRoot,true),roster:plan.rosterIdentity,
   module:directoryPin(plan.root,true)},
 protectedFileCount:JSON.parse(checkedBytes(join(sup.consumerRoot,'protected-files.json'),8*1024*1024).content).length,
 identicalWires:64,observedBeforeTeardown:true,appAndSupervisorStopped:true,inventorySha256:inventoryReceipt.sha256,fixtureIntegrityAfter:true,wholeGoalComplete:false
},null,2)+'\n')
console.log(JSON.stringify({phase:'owned-tick-cpu-measurement-complete',role:cfg.role,verified,terminal,consumer,root,consumerRoot:sup.consumerRoot,
 longestGap:measurement.maxEventLoopGapThroughFirstTickMs,wallMs:measurement.wallMs,closeLoopMs:measurement.closeLoopMs,ticks:measurement.ticks,timing:measurement.timing
}))
