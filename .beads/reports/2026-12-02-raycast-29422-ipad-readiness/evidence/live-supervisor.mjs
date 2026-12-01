import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {hash} from 'node:crypto'
import {closeSync,existsSync,lstatSync,mkdirSync,mkdtempSync,openSync,readFileSync,realpathSync,rmSync,writeFileSync} from 'node:fs'
import {basename,dirname,join,relative,sep} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {pathToFileURL} from 'node:url'
import {createInterface} from 'node:readline'
import {spawnOwnedChild,watchTrackedChild,stopOwnedChild,hasOwnedChildRetired} from '/private/var/tmp/tockteam-release-ed10.noindex-zyWbfLP1/source/scripts/trusted-raycast-process.mjs'

const here=import.meta.dirname,repo='/Users/taowang/projects/tockteam',node=repo+'/.stage/node-runtime/bin/node',sha=b=>hash('sha256',b)
const [configPath,configDigest,mode,...approvalArgs]=process.argv.slice(2)
assert.ok(mode==='--file-only'||mode==='--run-approved','Choose file-only or the freshly approved iPad check')
assert.equal(approvalArgs.length,mode==='--file-only'?0:2,'Run mode requires a fresh scoped approval receipt and digest')
assert.equal(realpathSync(process.execPath),realpathSync(node))
assert.equal(configPath,join(here,'keyboard-live-config-extended-display.json'))
assert.equal(configDigest,'d75375fde95fe5271b81470b8663b2162568622cc2b68838667189a23ec4705c','Require the current prepared keyboard configuration')
const readPinned=ref=>{
  assert.equal(realpathSync(ref.path),ref.path)
  const bytes=readFileSync(ref.path)
  assert.equal(sha(bytes),ref.sha256,ref.path)
  if(ref.bytes!==undefined)assert.equal(bytes.length,ref.bytes,ref.path)
  return bytes
}
const cfg=JSON.parse(readPinned({path:configPath,sha256:configDigest}))
assert.equal(cfg.schema,'tockteam-keyboard-operator-current-config/v1')
assert.equal(cfg.phase,'operator-ipad-date-confirmation')
assert.equal(cfg.product,'29422c838435575bbc2dabfad1957a5f5e38bcc4')
assert.equal(cfg.display,'Sidecar Display')
assert.equal(cfg.cwd,repo)
assert.equal(cfg.helperBinding.path,join(here,'bind-macos-process-and-package.mjs'))
readPinned(cfg.helperBinding)
assert.equal(process.env.HOME,'/Users/taowang')
const cwd=cfg.cwd
assert.equal(realpathSync(cwd),cwd)
const git=args=>execFileSync('/usr/bin/git',args,{cwd,encoding:'utf8',maxBuffer:8*1024*1024,timeout:30000})
assert.equal(git(['rev-parse','HEAD']).trim(),cfg.checkout)
assert.equal(git(['status','--porcelain','--untracked-files=all']),'')
const stage=JSON.parse(readPinned(cfg.stage))
assert.equal(stage.product,cfg.product)
assert.equal(stage.checkout,cfg.checkout)
assert.equal(stage.appSpawned,false)
assert.equal(stage.approvalAsserted,false)
assert.equal(stage.claimed,false)
assert.equal(stage.freshApprovalRequired,true)
assert.deepEqual(stage.guide,cfg.originalGuide)
assert.deepEqual(stage.runner,{path:cfg.worker,sha256:cfg.workerSha256})
assert.deepEqual(stage.nextArguments,[node,'--experimental-strip-types',cfg.worker,...cfg.args])
for(const arg of ['--disposable-installed','--single-install','--keyboard-session-only','--main-display-authorized','--keyboard-session-extended-display','--keyboard-session-stage-and-wait','--prepared-keyboard-session','--prepared-keyboard-session-sha256']){
  assert.equal(cfg.args.filter(x=>x===arg).length,1,arg)
}
assert.equal(cfg.args.includes('--keyboard-session-approved'),false)
assert.equal(cfg.args.includes('--prepare-keyboard-session'),false)
assert.equal(cfg.args[cfg.args.indexOf('--prepared-keyboard-session')+1],stage.manifest.path)
assert.equal(cfg.args[cfg.args.indexOf('--prepared-keyboard-session-sha256')+1],stage.manifest.sha256)
for(const pin of [stage.runner,stage.scene,stage.preparer,stage.focus,stage.guide,cfg.guide,cfg.handlerObserver]) readPinned(pin)
const manifest=JSON.parse(readPinned(stage.manifest))
readPinned(cfg.continuation.priorResult)
readPinned(cfg.continuation.voiceOverAcceptance)
assert.equal(cfg.continuation.requiredObservation,'date-confirmation-and-picker-keyboard-focus')
readPinned(cfg.continuation.previousTimedResult)
readPinned(cfg.continuation.keyboardObserver)
readPinned(cfg.continuation.confirmationObserver)
readPinned(cfg.continuation.pickerObserver)
readPinned(cfg.continuation.module)
const continuation=await import(pathToFileURL(cfg.continuation.module.path).href)
assert.equal(continuation.operatorWindowMs,cfg.continuation.operatorWindowMs)
const confirmationStartsUnset=continuation.assertUnsetConfirmation(manifest,stage.isolatedProfileRoot)
assert.deepEqual(manifest.installationReference,stage.installationReference)
assert.deepEqual(manifest.identity,stage.identity)
assert.deepEqual(manifest.bindings.runnerModule,stage.runner)
assert.equal(manifest.bindings.sourceRevision,cfg.checkout)
assert.equal(manifest.bindings.home,process.env.HOME)
assert.equal(manifest.bindings.node,node)
const packagePin=manifest.bindings.packageProof
assert.equal(packagePin.path,cfg.args[cfg.args.indexOf('--package-proof')+1])
assert.equal(packagePin.sha256,cfg.args[cfg.args.indexOf('--package-proof-sha256')+1])
const pkg=JSON.parse(readPinned(packagePin))
assert.equal(pkg.target,cfg.product)
assert.equal(pkg.package.signatureVerified,true)
assert.equal(pkg.package.bundle.sha256,stage.bundle)
assert.equal(pkg.package.asarSha256,stage.asar)
assert.equal(pkg.package.privateApp,stage.source)
const transition=JSON.parse(readPinned(stage.installationReference))
assert.equal(transition.installed.path,stage.app)
assert.equal(transition.asarSha256,stage.asar)
assert.equal(transition.bundle.sha256,stage.bundle)
assert.equal(transition.source,stage.source)
const statPath=path=>{
  assert.equal(realpathSync(path),path)
  const stat=lstatSync(path)
  assert.ok(stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===process.getuid())
  return {dev:stat.dev,ino:stat.ino,uid:stat.uid,mode:stat.mode}
}
assert.deepEqual(statPath(stage.app),transition.installed.identity)
for(const parent of transition.parents) assert.deepEqual(statPath(parent.path),parent.identity)
const assertUnclaimed=()=>assert.equal(existsSync(join(stage.root,'prepared-installation.claimed')),false,'The prepared keyboard copy was already claimed')
assertUnclaimed()
const approvalModule=join(here,'keyboard-operator-approval.mjs')
readPinned({path:approvalModule,sha256:'4e0705dccb6182009c630444f5c076554a70c89aac11686f3af8a518d6d33f55'})
assert.equal(cfg.hardwareReadiness.path,join(here,'keyboard-sidecar-readiness.mjs'))
const displayGuard=readPinned(cfg.hardwareReadiness)
const {readExtendedSidecar,screenIsLocked,sidecarNames}=await import('data:text/javascript;base64,'+displayGuard.toString('base64'))
function verifySidecarDisplay() {
  const output = execFileSync('/usr/sbin/system_profiler', ['-json', 'SPDisplaysDataType'], {
    encoding: 'utf8',
    timeout: 5000,
    maxBuffer: 1024 * 1024,
  })
  return readExtendedSidecar(JSON.parse(output))
}
function readKeyboardHardwareReadiness() {
  const registry=execFileSync('/usr/sbin/ioreg',['-n','Root','-d1'],{encoding:'utf8',timeout:8000,maxBuffer:1024*1024})
  return {macUnlocked:!screenIsLocked(registry),sidecarExtended:verifySidecarDisplay()!==undefined}
}
if(mode==='--file-only'){
  let sidecar = null
  try { sidecar = verifySidecarDisplay() } catch { /* Required again before a live launch. */ }
  const {packagedProofFiles}=await import(pathToFileURL(stage.runner.path).href)
  const {readOwnedKeyboardSessionPreparation}=await import(pathToFileURL(stage.preparer.path).href)
  const scene=await import(pathToFileURL(stage.scene.path).href)
  const fixture=readPinned({path:join(stage.root,'first-party-command/session.js'),sha256:manifest.stagedFiles['session.js'].sha256,bytes:manifest.stagedFiles['session.js'].bytes})
  for (const label of ['Pick Action Date', 'Date Callbacks', 'Date and Time']) assert.ok(fixture.toString().includes(label), label)
  const operatorGuide=readPinned(cfg.guide).toString()
  for (const text of ['Pick Action Date', '**Calendar**', '**Esc**', '**Cancel**', 'highlighted day', 'Open Session Confirmation', 'Do Not Show This Message Again', 'Dismiss Choice', '**Color**', '**Tags**', 'remove **Green**']) assert.ok(operatorGuide.includes(text), text)
  const tracked=git(['ls-files','-z']).split('\0').filter(Boolean)
  const outputs=packagedProofFiles(join(repo,'dist')).map(path=>relative(repo,path))
  const paths=[...new Set([...tracked,...outputs])].filter(path=>lstatSync(join(repo,path)).isFile()).map(path=>join(repo,path))
  const checked=readOwnedKeyboardSessionPreparation({...stage.manifest,bindings:manifest.bindings,protectedPaths:paths})
  assert.equal(checked.protectedFiles.length,stage.protectedFileCount)
  const adopted=scene.adoptPreparedKeyboardSessionProof(join(stage.root,'first-party-command'),join(stage.isolatedProfileRoot,'user-data'),checked)
  assert.deepEqual(adopted.identity,manifest.identity)
  const result=scene.verifyPreparedKeyboardSessionProof(adopted)
  assert.equal(result.digest,stage.identity.digest)
  assertUnclaimed()
  console.log(JSON.stringify({phase:'keyboard-current-file-only',config:configDigest,product:cfg.product,stage:cfg.stage,
    manifest:stage.manifest,guide:cfg.guide,originalGuide:stage.guide,guideMatchesDateKeyboardFocus:true,pickerWitnessReady:true,carriedForward:cfg.continuation.carriedForward,requiredObservation:cfg.continuation.requiredObservation,display:cfg.display,originalStageSignatureVerified:stage.codesign.deepStrictSignature,
    protectedFiles:checked.protectedFiles.length,fixtureIdentityPreserved:true,appSpawned:false,copyClaimed:false,voiceOverRequired:false,
    foregroundApprovalClaimed:false,physicalKeyboardObserved:false,spokenVoiceOverObserved:false,sidecar,sidecarNames,helperBinding:cfg.helperBinding,confirmationStartsUnset,operatorWindowMs:continuation.operatorWindowMs}))
  process.exit(0)
}
const [approvalPath,approvalDigest]=approvalArgs
const readiness=readKeyboardHardwareReadiness()
const {assertTimedDateReadiness,readKeyboardApproval}=await import(pathToFileURL(approvalModule).href)
assertTimedDateReadiness(readiness)

assert.ok(approvalPath?.startsWith(here+sep),'Use a private approval receipt for this session')
assert.ok(process.stdin.isTTY&&process.stdout.isTTY,'The app challenge requires the owned terminal')
readKeyboardApproval(approvalPath,approvalDigest,{answer:cfg.approvedAnswer,configSha256:configDigest,stageSha256:cfg.stage.sha256})
assertUnclaimed()
function observeHandlers(){
  const text=execFileSync(cfg.handlerObserver.path,[],{cwd,encoding:'utf8',timeout:10000,maxBuffer:4096})
  const parsed=JSON.parse(text)
  const values={}
  assert.deepEqual(Object.keys(parsed).sort(),['tockteam','tocktutor'])
  for(const key of ['tockteam','tocktutor']){
    const entry=parsed[key]
    assert.equal(typeof entry.registered,'boolean')
    if(entry.registered){
      assert.match(entry.identityDigest,/^[a-f0-9]{64}$/u)
      values[key]={registered:true,identityDigest:entry.identityDigest}
    } else {
      assert.equal(entry.identityDigest,undefined)
      values[key]={registered:false}
    }
  }
  return values
}
const handlerBaseline=observeHandlers()
const sidecar=verifySidecarDisplay()
const persist=(path,obj)=>writeFileSync(path,JSON.stringify(obj,null,2)+'\n',{flag:'wx',mode:0o600})
const folder=mkdtempSync(join(here,'run-'+cfg.phase+'-'))
const priv=mkdtempSync('/private/tmp/tt-keyboard-stage-');const t=lstatSync(priv)
assert.equal(realpathSync(priv),priv);assert.equal(t.mode & 0o777,0o700)
persist(join(folder,'owned-temp.json'),{path:priv,dev:t.dev,ino:t.ino,uid:t.uid})
const ps=()=>execFileSync('/bin/ps',['-A','-o','pid=,ppid=,pgid=,lstart=,comm='],{encoding:'utf8',timeout:3000,maxBuffer:8*1024*1024}).trimEnd().split('\n').map(line=>{
 const match=line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\d+\s+\d+:\d+:\d+\s+\d+)\s+(.+)$/u)
 assert.ok(match,'Unexpected process table row')
 return {pid:Number(match[1]),ppid:Number(match[2]),pgid:Number(match[3]),start:match[4],program:match[5]}
})
const hasSecurity=rows=>rows.some(r=>basename(r.program.trim())==='SecurityAgent')
const initial=ps();assert.equal(hasSecurity(initial),false,'A system authorization prompt is present')
const out=openSync(join(folder,'stdout.log'),'wx',0o600),err=openSync(join(folder,'stderr.log'),'wx',0o600)
const env={...process.env,TOCKTEAM_VERBOSE_PACKAGED_SMOKE:'1',HOME:'/Users/taowang',TMPDIR:priv,DSH_DESKTOP_SIGN_IDENTITY:'-',CSC_IDENTITY_AUTO_DISCOVERY:'false',COPYFILE_DISABLE:'1',PNPM_CONFIG_IGNORE_SCRIPTS:'true',PNPM_CONFIG_MANAGE_PACKAGE_MANAGER_VERSIONS:'false',PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN:'false',pnpm_config_verify_deps_before_run:'false',PNPM_CONFIG_IGNORE_PNPMFILE:'true',PNPM_CONFIG_UPDATE_NOTIFIER:'false'}
const started=Date.now(),args=['--import',cfg.helperBinding.path,'--experimental-strip-types',cfg.worker,...cfg.args]
const child=spawnOwnedChild(node,args,{cwd,env,stdio:['pipe',out,err],detached:true})
const input=createInterface({input:process.stdin,terminal:false,crlfDelay:Infinity})
input.once('line',line=>{
  input.close()
  if(!/^APPROVE KEYBOARD SESSION [0-9a-f]{32}$/u.test(line)){
    child.stdin.end()
    return
  }
  child.stdin.end(line+'\n')
})
child.stdin.on('error',()=>{})
child.once('close',()=>{input.close();process.stdin.pause()})
closeSync(out);closeSync(err)
let terminal,launchError,stopReason=null,cleanupError=null,finalRows
child.once('close',(code,signal)=>{terminal={code,signal}})
child.once('error',e=>{launchError=e.message})
const retire=watchTrackedChild(child), actors=new Map(),id=row=>row.pid+'@'+row.start
const observe=rows=>{
 const selected=new Set(rows.filter(row=>row.pgid===child.pid||actors.has(id(row))).map(row=>row.pid))
 let count=-1
 while(count!==selected.size){count=selected.size;for(const r of rows)if(selected.has(r.ppid))selected.add(r.pid)}
 for(const r of rows)if(selected.has(r.pid))actors.set(id(r),r)
 return rows.filter(r=>selected.has(r.pid))
}
try{
 while(!terminal&&!launchError){
   const rows=ps();observe(rows)
   if(hasSecurity(rows)){stopReason='System authorization prompt appeared';break}
   if(Date.now()-started>=cfg.timeoutMs){stopReason='Phase deadline';break}
   await delay(200)
 }
}catch(e){stopReason=String(e.message)}
if(stopReason&&!terminal&&!launchError){
 try{child.kill('SIGTERM');const until=Date.now()+120000;while(!terminal&&!launchError&&Date.now()<until)await delay(250)}catch(e){cleanupError=String(e)}
}
try{await retire(5000)}catch(e){cleanupError=e.message;try{await stopOwnedChild(child,700,true)}catch(other){cleanupError+=' / '+other.message}}
let remaining=[],securityAtEnd
try{finalRows=ps();securityAtEnd=hasSecurity(finalRows);remaining=observe(finalRows)}catch(e){cleanupError=cleanupError??e.message}
const retired=hasOwnedChildRetired(child,{group:true})
let privateTmpRemoved=false
if(retired&&remaining.length===0&&!cleanupError&&terminal?.code===0&&!stopReason){
 try{const current=lstatSync(priv);assert.equal(current.ino,t.ino);assert.equal(current.dev,t.dev);assert.ok(current.isDirectory()&&!current.isSymbolicLink());assert.equal(realpathSync(priv),priv);rmSync(priv,{recursive:true,force:false});privateTmpRemoved=!existsSync(priv)}catch(e){cleanupError=e.message}
}
let handlerComparison
try {
  const after=observeHandlers()
  handlerComparison={before:handlerBaseline,after,baselineMatched:JSON.stringify(after)===JSON.stringify(handlerBaseline)}
} catch {
  handlerComparison={before:handlerBaseline,after:null,baselineMatched:false}
}
const result={phase:cfg.phase,configDigest,approvalDigest,handlerComparison,sidecar,worker:cfg.worker,workerSha256:cfg.workerSha256,arguments:cfg.args,started:new Date(started).toISOString(),ended:new Date().toISOString(),folder,homePreserved:true,privateTmp:priv,privateTmpRemoved,terminal,launchError:launchError??null,stopReason,cleanupError,securityAtStart:false,securityAtEnd,ownedGroupRetired:retired,observedActors:actors.size,actors:[...actors.values()],remaining,stdout:join(folder,'stdout.log'),stderr:join(folder,'stderr.log')}
persist(join(folder,'session.json'),result)
console.log(JSON.stringify({phase:cfg.phase,receipt:join(folder,'session.json'),terminal,launchError,stopReason,cleanupError,actors:actors.size,remaining:remaining.length,securityAtEnd,privateTmpRemoved,handlersMatched:handlerComparison.baselineMatched}))
if(terminal?.code!==0||terminal?.signal!==null||stopReason||launchError||cleanupError||securityAtEnd||!retired||remaining.length||!privateTmpRemoved||!handlerComparison.baselineMatched)process.exitCode=1
