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



const {freemem,totalmem}=await import('node:os')
const scopePin={"name":"saved-menu-electron-two-launch-scope-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-electron-two-launch-scope-02.json","bytes":20833,"sha256":"8b07cceb24efc752afcc54d295c5bda654c69d244178ef953d393e5a80e7e46c","identity":{"dev":"16777234","ino":"525802892","uid":"501","mode":"33152","size":"20833","mtimeNs":"1794057038268316337","ctimeNs":"1794057038268316337"}}
function bound(p,retain=false){
  const f=checkedFile(p.path,Math.max(65536,p.bytes),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256)
  if(p.identity)assert.deepEqual(f.identity,p.identity)
  return f
}
const loadPin=p=>JSON.parse(bound(p,true).content)
const scope=loadPin(scopePin)
const goPath=join(work,'saved-menu-electron-two-launch-review-02.json'),goFile=checkedFile(goPath,65536),go=JSON.parse(goFile.content)
assert.equal(go.schema,'saved-menu-electron-two-launch-review/v1')
assert.equal(go.launchGo,true);assert.equal(go.materialFindings,0);assert.equal(go.singleUse,true)
assert.deepEqual(go.scopePin,scopePin);assert.equal(go.wholeGoalComplete,false);bound(go.launcher)
const fixture=loadPin(scope.fixture),compile=loadPin(scope.compileInputs),closure=loadPin(scope.launchClosure)
assert.deepEqual(fixture.compiledPin,scope.compileInputs);assert.deepEqual(fixture.metafile,scope.metafile)
const checkInputs=()=>{
  bound(scope.compileInputs);bound(scope.signedAdmission)
  bound(scope.priorWorker.failed);bound(scope.priorWorker.supervisor);bound(scope.priorWorker.diagnostic)
  assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.sourceRevision)
  assert.equal(git(['status','--porcelain=v1','--untracked-files=all','-z']).length,0)
  for(const p of [...scope.codePins,...compile,...closure.paths,scope.preparer,scope.measurement,scope.modelPreflight,scope.metafile,scope.statics,scope.sourceProof,scope.sourceReceipt])bound(p)
  bound(scopePin);bound(go.launcher)
  assert.equal(checkedFile(goPath,65536).sha256,goFile.sha256)
}
assert.deepEqual({...process.env},scope.environment)
assert.equal(scope.schema,'raycast-packaged-app-launch/v1')
assert.equal(scope.limits.starts,1);assert.equal(scope.limits.controllerCount,2)
checkInputs()
assert.equal(realpathSync(scope.root),scope.root)
assert.deepEqual(full(lstatSync(scope.root,{bigint:true})),scope.rootIdentity)
assert.deepEqual(readdirSync(scope.root),['tmp']);assert.deepEqual(readdirSync(join(scope.root,'tmp')),[])
assert.ok(process.availableMemory()>=scope.resources.minimumAvailable&&freemem()>=scope.resources.minimumFree&&totalmem()>=scope.resources.minimumTotal)
const {captureRosterFixture,removeRosterFixture}=await import(pathToFileURL(join(repo,'scripts/user-raycast-roster-saved-state.mjs')).href)
assert.deepEqual(captureRosterFixture(fixture.root),fixture.receipt)
const claim=saveNew('saved-menu-electron-two-launch-claim-02.json',JSON.stringify({scopePin,reviewSha256:goFile.sha256,root:scope.root,claimedAt:new Date().toISOString(),launcherPid:process.pid,oneShot:true},null,2)+'\n')
console.log(JSON.stringify({phase:'saved-menu-electron-owned-scope-claimed',claim}))
let supervisor,consumer,removal,error,result
try {
  const {runPackagedAppProof}=await import(pathToFileURL(scope.controller.path).href)
  supervisor=await runPackagedAppProof(scopePin)
  const sup=loadPin(supervisor)
  assert.equal(sup.verificationProcessComplete,true);assert.equal(sup.stopped,true)
  assert.deepEqual(sup.closeResult,{code:0,signal:null})
  assert.equal(sup.lastPhase.phase,'terminal')
  assert.match(sup.consumerRoot,/^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+$/u)
  assert.equal(sup.lastPhase.result,join(sup.consumerRoot,'result.json'))
  const f=checkedFile(sup.lastPhase.result,65536)
  consumer={path:sup.lastPhase.result,bytes:f.bytes,sha256:f.sha256,identity:f.identity}
  const app=JSON.parse(f.content),expected=scope.expected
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
  const main=app.savedMenuRestore
  assert.equal(main.succeeded,true);assert.equal(main.pid,session.rootPid)
  assert.equal(main.executable,expected.appExecutable)
  assert.equal(main.moduleSha256,fixture.module.sha256)
  assert.equal(main.sha256,expected.addonSha256);assert.equal(main.abiVersion,expected.nativeAbi)
  assert.equal(main.appProfileHadNoInstallationMarkers,true)
  assert.equal(main.arch,expected.arch);assert.equal(main.platform,expected.platform);assert.equal(main.type,expected.type)
  assert.equal(main.versions.electron,expected.electron)
  assert.match(main.versions.node,/^24\.\d+\.\d+$/u)
  assert.match(main.versions.v8,/^\d+\.\d+\.\d+(?:\.\d+)?(?:[-.][a-z0-9.]+)?$/u)
  assert.match(main.versions.modules,/^\d+$/u);assert.match(main.versions.napi,/^\d+$/u)
  assert.equal(main.result.restored,true)
  assert.equal(main.result.buttons.length,2);assert.deepEqual(main.result.buttons.map(button=>button.title).sort(),expected.fixtureTitles)
  assert.ok(main.result.buttons.every(button=>button.closeAttempts===1&&[button.constructorMs,button.updateMs,button.closeMs].every(ms=>Number.isFinite(ms)&&ms>=0)))
  assert.deepEqual(main.result.callbacks,{clicks:0,tracking:0,open:0,send:0})
  assert.equal(main.result.iconMs.length,2)
  assert.equal(main.result.timing.status,'complete');assert.equal(main.result.timing.catalogCalls,2)
  assert.equal(main.result.timing.spans.length,21)
  checkInputs()
  removal=removeRosterFixture(fixture.root,fixture.receipt)
  assert.equal(removal.removed,true);assert.throws(()=>lstatSync(fixture.root),{code:'ENOENT'})
  result={versions:main.versions,arch:main.arch,type:main.type,abiVersion:main.abiVersion,mainPid:main.pid,appClosed:session.normalExit,appOwnedObservations:app.processTree.length,
    fixtureRemoved:true,profileHadNoInstallationMarkers:true,measuredColdPlaceholderOnly:true,measurement:main.result}
} catch(e){error=String(e.stack??e).slice(0,6000);if(!supervisor&&e.terminal)supervisor=e.terminal}
const terminal=saveNew('saved-menu-electron-two-terminal-02.json',JSON.stringify({schema:'saved-menu-electron-two-terminal/v1',scopePin,claim,supervisor,consumer,result,removal,error,
  endedAt:new Date().toISOString(),passed:!error,externalToolExitZeroStillRequired:true,wholeGoalComplete:false},null,2)+'\n')
console.log(JSON.stringify({phase:'saved-menu-electron-two-terminal',terminal,passed:!error,error}))
if(error)process.exitCode=1
