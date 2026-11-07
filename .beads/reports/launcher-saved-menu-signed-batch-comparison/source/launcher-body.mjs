
import {readFileSync} from 'node:fs'
const cfg=PRODUCT_ELECTRON_LAUNCH
const readPin=(pin,limit=65536)=>{
  const file=checkedFile(pin.path,limit,false)
  assert.equal(file.sha256,pin.sha256)
  assert.equal(file.bytes,pin.bytes)
  if(pin.identity)assert.deepEqual(file.identity,pin.identity)
  const bytes=readFileSync(pin.path)
  assert.equal(bytes.length,pin.bytes);assert.equal(hash(bytes),pin.sha256)
  assert.deepEqual(full(lstatSync(pin.path,{bigint:true})),file.identity)
  return bytes
}
const bound=pin=>{
  const f=checkedFile(pin.path,Math.max(65536,pin.bytes),false)
  assert.deepEqual([f.bytes,f.sha256],[pin.bytes,pin.sha256])
  if(pin.identity)assert.deepEqual(f.identity,pin.identity)
}
const load=pin=>JSON.parse(readPin(pin))
const review=load(cfg.review), scope=load(cfg.scope)
assert.deepEqual(review.scope,cfg.scope)
assert.equal(review.launchGo,true)
assert.equal(review.materialFindings,0)
assert.equal(review.singleUse,true)
assert.deepEqual({...process.env},scope.environment)
assert.equal(scope.limits.starts,1)
assert.equal(scope.limits.controllerCount,64)
const plan=load(scope.moduleRecord), setup=load(scope.setup), moduleTree=load(scope.moduleReceipt)
assert.equal(scope.setupToolExit,0)
assert.deepEqual(setup.inventory,scope.inventory)
assert.deepEqual(setup.modulePin,scope.moduleRecord)
assert.deepEqual(setup.totals,{files:25415,directories:329,bytes:3292041188,symlinks:0})
const compile=load(scope.compileInputs), closure=load(scope.launchClosure)
assert.equal(compile.length,124);assert.equal(closure.paths.length,86)
function checkInputs(){
  assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.sourceRevision)
  assert.equal(git(['status','--porcelain=v1','--untracked-files=all','-z']).length,0)
  for(const pin of [...scope.codePins,...compile,...closure.paths,cfg.scope,cfg.review,scope.moduleRecord,scope.setup,scope.moduleReceipt,
    scope.inventory,scope.compileInputs,scope.metafile,scope.preparer,scope.setupDriver])bound(pin)
}
checkInputs()
assert.equal(realpathSync(scope.root),scope.root)
assert.deepEqual(full(lstatSync(scope.root,{bigint:true})),scope.rootIdentity)
assert.deepEqual(readdirSync(scope.root),['tmp'])
assert.deepEqual(readdirSync(join(scope.root,'tmp')),[])
const {captureRosterFixture,removeRosterFixture}=await import(pathToFileURL(scope.fixtureCustody.path).href)
const {createSnapshotResourceBoundary}=await import(pathToFileURL(scope.resourceBoundary.path).href)
const {readSnapshotSystemResources}=await import(pathToFileURL(scope.resourceSampler.path).href)
const resources=createSnapshotResourceBoundary({readResources(){
  const data=readSnapshotSystemResources(plan.roster);assert.deepEqual(data.failures,[]);return data.values
}})
resources.check('before-inventory-admission')
const inventory=JSON.parse(readPin(scope.inventory,16*1024*1024))
assert.equal(inventory.root,plan.roster)
assert.equal(inventory.sha256,setup.inventoryEntrySha256)
assert.deepEqual(captureRosterFixture(plan.roster),inventory)
assert.deepEqual(captureRosterFixture(plan.root),moduleTree)
const budget=resources.check('before-electron-launch')
const baselinePath=join(repo,'.beads/reports/launcher-saved-menu-electron-roster/evidence/terminal.json')
const baselineFile=checkedFile(baselinePath,65536)
assert.equal(baselineFile.sha256,'181d3c9a58d00c26bce09b83494d801e64511573ad4d3a165c187a26553bd8d6')
const baseline=JSON.parse(baselineFile.content).result.measurement
const claim=saveNew('saved-menu-product-electron-launch-claim-01.json',JSON.stringify({
 scope:cfg.scope,review:cfg.review,root:scope.root,claimedAt:new Date().toISOString(),oneShot:true,resourceBeforeLaunch:budget
},null,2)+'\n')
console.log(JSON.stringify({phase:'product-electron-owned-scope-claimed',claim,roster:plan.roster}))
let supervisor,sup,consumer,result,error
const removals=[],cleanupErrors=[]
try{
  const {runPackagedAppProof}=await import(pathToFileURL(scope.controller.path).href)
  supervisor=await runPackagedAppProof(cfg.scope)
  sup=load(supervisor)
  assert.equal(sup.verificationProcessComplete,true)
  assert.equal(sup.stopped,true)
  assert.deepEqual(sup.closeResult,{code:0,signal:null})
  assert.equal(sup.lastPhase.phase,'terminal')
  assert.match(sup.consumerRoot,/^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+$/u)
  const path=join(sup.consumerRoot,'result.json'), record=checkedFile(path,128*1024,false)
  assert.equal(sup.lastPhase.result,path)
  consumer={path,bytes:record.bytes,sha256:record.sha256,identity:record.identity}
  const app=JSON.parse(readPin(consumer,128*1024)), expected=scope.expected
  for(const key of ['checksPassed','cleanupPassed','asarUnchanged','nativeUnchanged','sourceAsarUnchanged','sourceNativeUnchanged','sourceBundleMatches'])assert.equal(app[key],true)
  for(const key of ['changedProtectedFiles','remainingOwned','unownedMarkerMatches','captures'])assert.deepEqual(app[key],[])
  assert.equal(app.securityAgentAppeared,false)
  assert.equal(app.packageProof.asarSha256,expected.asarSha256)
  assert.equal(app.packageProof.nativeSha256,expected.addonSha256)
  assert.equal(app.packageProof.bundle.sha256,expected.bundleSha256)
  assert.equal(app.sourceRevision,scope.sourceRevision)
  assert.equal(app.sessions.length,1)
  const [session]=app.sessions
  assert.equal(session.cleanQuit,true)
  assert.deepEqual(session.normalExit,{code:0,signal:null})
  assert.equal(session.args[0],'--use-mock-keychain')
  assert.equal(session.args.includes('--toggle'),false)
  assert.equal(session.nativeLoad.performed,false)
  assert.equal(session.placement.armedBeforeWindows,true)
  assert.ok(session.placement.windows.length>0&&session.placement.windows.every(w=>w.focusable===false&&w.primaryDisplayId===w.displayId))
  const main=app.savedMenuRestore, m=main.result
  assert.equal(main.succeeded,true);assert.equal(main.pid,session.rootPid)
  assert.equal(main.executable,expected.appExecutable)
  assert.equal(main.moduleSha256,plan.module.sha256)
  assert.equal(main.sha256,expected.addonSha256)
  assert.equal(main.abiVersion,expected.nativeAbi)
  assert.equal(main.appProfileHadNoInstallationMarkers,true)
  assert.equal(main.arch,expected.arch);assert.equal(main.platform,expected.platform);assert.equal(main.type,expected.type)
  for(const key of ['electron','node','v8','modules','napi'])assert.equal(main.versions[key],expected.versions[key])
  assert.equal(m.restored,true)
  assert.equal(m.buttons.length,64)
  assert.ok(m.buttons.every(row=>row.closeAttempts===1))
  assert.deepEqual(m.callbacks,{clicks:0,tracking:0,open:0,send:0})
  const project=rows=>rows.map(row=>[row.title,row.wireSha256]).sort(([left],[right])=>left.localeCompare(right))
  assert.deepEqual(project(m.buttons),project(baseline.buttons))
  assert.deepEqual(m.timing.nativeBatches.map(row=>row.jobs),expected.nativeBatchSizes)
  assert.ok(m.timing.nativeBatches.every(row=>Number.isFinite(row.ms)&&row.ms>=0))
  assert.ok(m.timing.nativeBatchMs<=m.timing.checkedBeforePublicationMs)
  assert.ok(Math.abs(m.timing.checkedBeforePublicationMs+m.timing.publicationMs-m.timing.finalMs)<0.01)
  assert.deepEqual(m.resources.map(row=>row.stage),['before-restore','before-native-create','after-teardown'])
  assert.ok(m.resources.every(row=>row.passed&&row.availableMemory>=4*1024**3&&row.freeMemory>=512*1024**2&&row.rss<=2*1024**3&&row.diskFreeBytes>=12*1024**3))
  assert.equal(app.processTree.some(row=>/tockteam-user-raycast-[^/]+\/child\.mjs/u.test(row.command)),false)
  for(const log of sup.logs)assert.equal(checkedFile(log.path,65536,false).bytes,log.observedBytes)
  checkInputs()
  const before={restoreMs:baseline.wallMs,finalMs:baseline.timing.timings.final.inclusiveMs,
    eventLoopGapMs:baseline.maxEventLoopGapThroughTeardownMs,closeMs:baseline.closeLoopMs,
    checkedReadAndDigestMs:baseline.timing.timings.files.inclusiveMs+baseline.timing.timings.digest.inclusiveMs,
    publicationMs:baseline.timing.timings.publication.inclusiveMs}
  const after={restoreMs:m.wallMs,finalMs:m.timing.finalMs,eventLoopGapMs:m.maxEventLoopGapThroughTeardownMs,
    closeMs:m.closeLoopMs,nativeBatchMs:m.timing.nativeBatchMs,publicationMs:m.timing.publicationMs}
  result={comparison:{before,after,identical64PlaceholderWires:true,finalImproved:after.finalMs<before.finalMs,
    gapImproved:after.eventLoopGapMs<before.eventLoopGapMs},
    appStartedAt:app.startedAt,appEndedAt:app.endedAt,versions:main.versions,abiVersion:main.abiVersion,arch:main.arch,
    appClosed:session.normalExit,workerClosed:sup.closeResult,appOwnedObservations:app.processTree.length,
    supervisorObservations:sup.observedProcesses.length,profileHadNoInstallationMarkers:true,coldPlaceholderOnly:true,
    handledDesktopIpcRejectionObserved:session.output.includes('Desktop IPC sender is unavailable'),measurement:m}
}catch(cause){
  error=String(cause.stack??cause).slice(0,6000)
  if(!supervisor&&cause.terminal)supervisor=cause.terminal
  if(supervisor&&!sup)try{sup=load(supervisor)}catch(e){cleanupErrors.push(String(e).slice(0,600))}
}finally{
  if(sup?.stopped===true)for(const [role,root,receipt] of [['roster',plan.roster,inventory],['module',plan.root,moduleTree]])try{
    const removed=removeRosterFixture(root,receipt)
    assert.equal(removed.removed,true)
    assert.throws(()=>lstatSync(root),{code:'ENOENT'})
    removals.push({role,root,...removed})
  }catch(e){cleanupErrors.push(String(e).slice(0,600))}
}
const passed=!!result&&!error&&!cleanupErrors.length&&removals.length===2
const terminal=saveNew('saved-menu-product-electron-terminal-01.json',JSON.stringify({
 schema:'saved-menu-product-electron-terminal/v1',scope:cfg.scope,claim,supervisor,consumer,result,removals,error,cleanupErrors,passed,endedAt:new Date().toISOString(),
 wholeGoalComplete:false,
},null,2)+'\n')
console.log(JSON.stringify({phase:'product-electron-terminal',terminal,passed,comparison:result?.comparison,error,cleanupErrors}))
if(!passed)process.exitCode=1
