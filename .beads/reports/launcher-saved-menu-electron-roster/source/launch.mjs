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



const {readFileSync}=await import('node:fs'),{gunzipSync}=await import('node:zlib')
const reviewPath=join(work,'saved-menu-electron-roster-launch-review-01.json'),reviewFile=checkedFile(reviewPath,65536)
const review=JSON.parse(reviewFile.content)
assert.equal(review.schema,'saved-menu-electron-roster-launch-review/v1')
assert.equal(review.launchGo,true);assert.equal(review.materialFindings,0);assert.equal(review.singleUse,true)
function bound(p,retain=false){
  const f=checkedFile(p.path,Math.max(65536,p.bytes),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256)
  if(p.identity)assert.deepEqual(f.identity,p.identity)
  return f
}
const loadPin=p=>JSON.parse(bound(p,true).content)
const scopePin=review.scopePin,scope=loadPin(scopePin)
assert.deepEqual({...process.env},scope.environment)
assert.equal(scope.schema,'raycast-packaged-app-launch/v1')
assert.equal(scope.limits.starts,1);assert.equal(scope.limits.controllerCount,64)
const plan=loadPin(scope.moduleRecord), setup=loadPin(scope.setup), compile=loadPin(scope.compileInputs),closure=loadPin(scope.launchClosure)
assert.deepEqual(plan.compileInputs,scope.compileInputs);assert.deepEqual(plan.metafile,scope.metafile)
assert.deepEqual(setup.modulePin,scope.moduleRecord);assert.deepEqual(setup.inventory,scope.inventory)
assert.equal(setup.root,plan.roster);assert.deepEqual(setup.owner,plan.rosterIdentity)
assert.equal(setup.retainedForOneElectronRun,true);assert.equal(setup.ordinaryBindings,true)
assert.deepEqual(setup.totals,{files:25415,directories:329,bytes:3292041188,symlinks:0})
assert.equal(compile.length,124);assert.equal(closure.paths.length,85)
function checkInputs(){
  assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.sourceRevision)
  assert.equal(git(['status','--porcelain=v1','--untracked-files=all','-z']).length,0)
  for(const p of [...scope.codePins,...compile,...closure.paths,scopePin,review.launcher,scope.moduleRecord,scope.setup,scope.inventory,
    scope.compileInputs,scope.metafile,scope.preparer,scope.setupDriver,scope.measurement,scope.measurementTest,scope.timingAssessor,
    scope.statics,scope.sourceProof,scope.signedAdmission])bound(p)
  assert.equal(checkedFile(reviewPath,65536).sha256,reviewFile.sha256)
}
checkInputs()
assert.equal(realpathSync(scope.root),scope.root)
assert.deepEqual(full(lstatSync(scope.root,{bigint:true})),scope.rootIdentity)
assert.deepEqual(readdirSync(scope.root),['tmp']);assert.deepEqual(readdirSync(join(scope.root,'tmp')),[])
const {captureRosterFixture,removeRosterFixture}=await import(pathToFileURL(scope.fixtureCustody.path).href)
const {createSnapshotResourceBoundary}=await import(pathToFileURL(scope.resourceBoundary.path).href)
const {readSnapshotSystemResources}=await import(pathToFileURL(scope.resourceSampler.path).href)
const resources=createSnapshotResourceBoundary({readResources(){const s=readSnapshotSystemResources(plan.roster);assert.deepEqual(s.failures,[]);return s.values}})
resources.check('before-inventory-admission')
assert.ok(scope.inventory.bytes<=16*1024*1024)
const inv=readFileSync(scope.inventory.path)
assert.equal(inv.length,scope.inventory.bytes);assert.equal(hash(inv),scope.inventory.sha256);bound(scope.inventory)
const inventory=JSON.parse(inv)
assert.equal(inventory.root,plan.roster);assert.equal(inventory.sha256,setup.inventoryEntrySha256)
assert.deepEqual(inventory.totals,setup.totals)
assert.deepEqual(captureRosterFixture(plan.roster),inventory)
assert.deepEqual(captureRosterFixture(plan.root),plan.receipt)
const resourceBeforeLaunch=resources.check('before-electron-launch')
const timingSource=bound(scope.timingAssessor,true).content
const {validateTiming}=await import('data:text/javascript;base64,'+Buffer.concat([timingSource,Buffer.from('\nexport { validateTiming }\n')]).toString('base64'))
const claim=saveNew('saved-menu-electron-roster-launch-claim-01.json',JSON.stringify({scopePin,reviewSha256:reviewFile.sha256,root:scope.root,
  claimedAt:new Date().toISOString(),launcherPid:process.pid,oneShot:true,resourceBeforeLaunch},null,2)+'\n')
console.log(JSON.stringify({phase:'saved-menu-electron-roster-owned-scope-claimed',claim}))
let supervisor,sup,consumer,result,error,cleanupErrors=[]
const removals=[]
try {
  const {runPackagedAppProof}=await import(pathToFileURL(scope.controller.path).href)
  supervisor=await runPackagedAppProof(scopePin)
  sup=loadPin(supervisor)
  assert.equal(sup.verificationProcessComplete,true);assert.equal(sup.stopped,true)
  assert.deepEqual(sup.closeResult,{code:0,signal:null})
  assert.equal(sup.lastPhase.phase,'terminal')
  assert.match(sup.consumerRoot,/^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+$/u)
  const path=join(sup.consumerRoot,'result.json')
  assert.equal(sup.lastPhase.result,path)
  const fingerprint=checkedFile(path,128*1024,false)
  consumer={path,bytes:fingerprint.bytes,sha256:fingerprint.sha256,identity:fingerprint.identity}
  const raw=readFileSync(path)
  assert.equal(raw.length,consumer.bytes);assert.equal(hash(raw),consumer.sha256);bound(consumer)
  const app=JSON.parse(raw),expected=scope.expected
  for(const key of ['checksPassed','cleanupPassed','asarUnchanged','nativeUnchanged','sourceAsarUnchanged','sourceNativeUnchanged','sourceBundleMatches'])assert.equal(app[key],true)
  for(const key of ['changedProtectedFiles','remainingOwned','unownedMarkerMatches','captures'])assert.deepEqual(app[key],[])
  assert.equal(app.securityAgentAppeared,false)
  assert.equal(app.packageProof.asarSha256,expected.asarSha256)
  assert.equal(app.packageProof.nativeSha256,expected.addonSha256)
  assert.equal(app.packageProof.bundle.sha256,expected.bundleSha256)
  assert.equal(app.sourceRevision,scope.sourceRevision)
  assert.equal(app.sessions.length,1)
  const [session]=app.sessions
  assert.equal(session.cleanQuit,true);assert.deepEqual(session.normalExit,{code:0,signal:null})
  assert.equal(session.args[0],'--use-mock-keychain');assert.equal(session.args.includes('--toggle'),false)
  assert.equal(session.nativeLoad.performed,false)
  assert.equal(session.placement.armedBeforeWindows,true)
  assert.ok(session.placement.windows.length>0&&session.placement.windows.every(w=>w.focusable===false&&w.primaryDisplayId===w.displayId))
  const main=app.savedMenuRestore,m=main.result
  assert.equal(main.succeeded,true);assert.equal(main.pid,session.rootPid)
  assert.equal(main.executable,expected.appExecutable)
  assert.equal(main.moduleSha256,plan.module.sha256)
  assert.equal(main.sha256,expected.addonSha256);assert.equal(main.abiVersion,expected.nativeAbi)
  assert.equal(main.appProfileHadNoInstallationMarkers,true)
  assert.equal(main.arch,expected.arch);assert.equal(main.platform,expected.platform);assert.equal(main.type,expected.type)
  for(const key of ['electron','node','v8','modules','napi'])assert.equal(main.versions[key],expected.versions[key])
  assert.equal(m.restored,true)
  assert.equal(m.buttons.length,64)
  const names=Array.from({length:64},(_,i)=>'Saved benchmark-'+String(i).padStart(3,'0'))
  assert.deepEqual(m.buttons.map(b=>b.title).sort(),names)
  for(const b of m.buttons){
    assert.match(b.wireSha256,/^[0-9a-f]{64}$/u)
    assert.equal(b.closeAttempts,1);assert.ok([b.constructorMs,b.updateMs,b.closeMs].every(v=>Number.isFinite(v)&&v>=0))
  }
  assert.equal(new Set(m.buttons.map(b=>b.wireSha256)).size,64)
  assert.deepEqual(m.callbacks,{clicks:0,tracking:0,open:0,send:0})
  assert.equal(m.iconMs.length,64);assert.ok(m.iconMs.every(ms=>Number.isFinite(ms)&&ms>=0))
  for(const ms of [m.wallMs,m.closeLoopMs,m.maxEventLoopGapThroughTeardownMs,m.initialTimerLatenessMs])assert.ok(Number.isFinite(ms)&&ms>=0)
  const {spanCount,spanBytes,spansSha256,spansGzipBase64,...timing}=m.timing
  assert.equal(spanCount,579);assert.ok(spanBytes<=128*1024);assert.ok(spansGzipBase64.length<=24*1024)
  const compressed=Buffer.from(spansGzipBase64,'base64');assert.equal(compressed.toString('base64'),spansGzipBase64)
  const spanData=gunzipSync(compressed,{maxOutputLength:128*1024})
  assert.equal(spanData.length,spanBytes);assert.equal(hash(spanData),spansSha256)
  validateTiming({...timing,spans:JSON.parse(spanData)},m.wallMs,m.maxEventLoopGapThroughTeardownMs)
  const sums=Object.fromEntries(['constructorMs','updateMs','closeMs'].map(key=>[key,m.buttons.reduce((sum,row)=>sum+row[key],0)]))
  assert.ok(sums.constructorMs+sums.updateMs<=timing.timings.publication.inclusiveMs)
  assert.ok(sums.closeMs<=m.closeLoopMs)
  assert.deepEqual(m.resources.map(row=>row.stage),['before-restore','before-native-create','after-teardown'])
  assert.ok(m.resources.every(row=>row.passed&&row.availableMemory>=4*1024**3&&row.freeMemory>=512*1024**2&&row.rss<=2*1024**3&&row.diskFreeBytes>=12*1024**3))
  assert.equal(app.processTree.some(row=>/tockteam-user-raycast-[^/]+\/child\.mjs/u.test(row.command)),false)
  for(const log of sup.logs)assert.equal(bound(log).bytes,log.observedBytes)
  checkInputs()
  result={appStartedAt:app.startedAt,appEndedAt:app.endedAt,versions:main.versions,abiVersion:main.abiVersion,arch:main.arch,
    appClosed:session.normalExit,workerClosed:sup.closeResult,appOwnedObservations:app.processTree.length,supervisorObservations:sup.observedProcesses.length,
    profileHadNoInstallationMarkers:true,physicalFidelityVerified:false,coldPlaceholderOnly:true,sums,
    handledDesktopIpcRejectionObserved:session.output.includes('Desktop IPC sender is unavailable'),measurement:m}
} catch(cause) {
  error=String(cause.stack??cause).slice(0,6000)
  if(!supervisor&&cause.terminal)supervisor=cause.terminal
  if(supervisor&&!sup)try{sup=loadPin(supervisor)}catch(e){cleanupErrors.push(String(e).slice(0,600))}
} finally {
  if(sup?.stopped===true)for(const [role,root,receipt] of [['roster',plan.roster,inventory],['module',plan.root,plan.receipt]])try{
    const removed=removeRosterFixture(root,receipt)
    assert.equal(removed.removed,true);assert.throws(()=>lstatSync(root),{code:'ENOENT'})
    removals.push({role,root,...removed})
  }catch(e){cleanupErrors.push(String(e).slice(0,600))}
}
const passed=!!result&&!error&&!cleanupErrors.length&&removals.length===2
const terminal=saveNew('saved-menu-electron-roster-terminal-01.json',JSON.stringify({schema:'saved-menu-electron-roster-terminal/v1',scopePin,claim,supervisor,consumer,
  result,removals,error,cleanupErrors,passed,endedAt:new Date().toISOString(),externalToolExitZeroStillRequired:true,wholeGoalComplete:false},null,2)+'\n')
console.log(JSON.stringify({phase:'saved-menu-electron-roster-terminal',terminal,passed,error,cleanupErrors}))
if(!passed)process.exitCode=1
