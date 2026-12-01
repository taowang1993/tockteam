import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {hash} from 'node:crypto'
import {closeSync,existsSync,lstatSync,mkdirSync,mkdtempSync,openSync,readFileSync,realpathSync,rmSync,writeFileSync} from 'node:fs'
import {basename,dirname,join,resolve,sep} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {assertWarmColdResult, coldPrerequisite as bindColdPrerequisite, readMacScreenLocked, warmOnlyApprovalAnswer, warmStartRefusal} from './command-link-admission-resumable.mjs'
import {spawnOwnedChild,watchTrackedChild,stopOwnedChild,hasOwnedChildRetired} from '/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/trusted-raycast-process.mjs'
const here=import.meta.dirname,repo='/Users/taowang/projects/tockteam',node=repo+'/.stage/node-runtime/bin/node',sha=b=>hash('sha256',b)
const [configPath,configDigest]=process.argv.slice(2)
assert.equal(realpathSync(process.execPath),realpathSync(node))
assert.ok(configPath.startsWith(here+sep)&&realpathSync(configPath)===configPath)
const bytes=readFileSync(configPath);assert.equal(sha(bytes),configDigest)
const cfg=JSON.parse(bytes)
assert.match(cfg.phase,/^[a-z]+(?:-[a-z0-9]+)*$/)
assert.ok(cfg.worker.startsWith(here+sep)&&realpathSync(cfg.worker)===cfg.worker)
assert.equal(sha(readFileSync(cfg.worker)),cfg.workerSha256)
assert.ok(Array.isArray(cfg.args)&&cfg.args.length<=16&&cfg.args.every(v=>typeof v==='string'&&v.length<1024))
assert.ok(cfg.timeoutMs>=10000&&cfg.timeoutMs<=35*60*1000)
assert.equal(process.env.HOME,'/Users/taowang')
const cwd=cfg.cwd??here
assert.equal(realpathSync(cwd),cwd)
const persist=(path,obj)=>writeFileSync(path,JSON.stringify(obj,null,2)+'\n',{flag:'wx',mode:0o600})
assert.deepEqual(cfg,{"phase":"warm-command-link","worker":"/private/var/tmp/tockteam-command-links-c6-verified.noindex-A3vCkCi1/warm-command-link.mjs","workerSha256":"0174fa00fb2fe34ee066bf74b57ccd82afbe95d0608e6be9bf499b3b20187aff","args":["--main-display-authorized","--disposable-installed","--single-install","--open-url-command-link-only","--package-proof","/private/var/tmp/tockteam-action-icon-package.noindex-OvepUN/package/signed-package.json","--package-proof-sha256","ee001a51254322f014307de85518a3c4367ac14419fc449529bd0945f08256fe","--playwright-module","/Users/taowang/Library/pnpm/store/v11/links/@/playwright/1.65.0-alpha-2026-10-30/d72ee6213a63470f46c4b5cf1e0abb5d4273cb09518e01a1947899b872644db3/node_modules/playwright/package.json","--system-url-helper-proof","/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/preference-picker-capability.noindex-EighV0/remaining-compatibility.noindex-MOmGTR/forms-compatibility.noindex-Xno1L6/launchservices-integration.noindex-20261122/warm-isolated-fallback.noindex-HF5gJV/native-helper.noindex/helper-proof.json","--system-url-helper-proof-sha256","f4bac7176419e848df52d9d9296b501ef37b383b5124b899d8b0afe9ce2806fc","--system-url-delivery-approved"],"cwd":"/Users/taowang/projects/tockteam","timeoutMs":1500000})
const normalizedWarmBindings=readFileSync("/Users/taowang/Documents/Codex/2026-10-31/read/work/current-macos-command-link-readiness.noindex-5xkQw1/warm-binding.json")
assert.equal(sha(normalizedWarmBindings),"4f2ae06dbff604d939f611e3c9987d86eaf29dbd1355d5b6f4f2ce2ff8b169b3")
for(const member of JSON.parse(normalizedWarmBindings).importBindings) assert.equal(sha(readFileSync(member.path)),member.sha256)
assert.equal(sha(readFileSync("/Users/taowang/Documents/Codex/2026-10-31/read/work/current-macos-command-link-readiness.noindex-5xkQw1/warm-delivery-host-current.mjs")),"8fae65c5e8fb95472b1b4f6e678af4c98d1c09afdc54c23c528bdd8e6aa4f4a8")
assert.equal(sha(readFileSync("/private/var/tmp/tockteam-action-icon-package.noindex-OvepUN/package/signed-package.json")),"ee001a51254322f014307de85518a3c4367ac14419fc449529bd0945f08256fe")
const check=execFileSync('/usr/bin/git',['rev-parse','HEAD'],{cwd,encoding:'utf8'}).trim()
assert.equal(check,'e1d769e2272787424498f895c0530846eecdad81')
assert.equal(execFileSync('/usr/bin/git',['status','--porcelain'],{cwd,encoding:'utf8'}),'')
const runner=await import(cfg.worker)
const helperHost=await import("/Users/taowang/Documents/Codex/2026-10-31/read/work/current-macos-command-link-readiness.noindex-5xkQw1/warm-delivery-host-current.mjs")
const helper=helperHost.readSystemUrlDeliveryHelper("/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/preference-picker-capability.noindex-EighV0/remaining-compatibility.noindex-MOmGTR/forms-compatibility.noindex-Xno1L6/launchservices-integration.noindex-20261122/warm-isolated-fallback.noindex-HF5gJV/native-helper.noindex/helper-proof.json","f4bac7176419e848df52d9d9296b501ef37b383b5124b899d8b0afe9ce2806fc")
const mode = process.argv[4]
const [preparedPath, preparedSha256] = mode === '--file-check' ? [] : process.argv.slice(5, 7)
const coldPrerequisite = preparedPath ? bindColdPrerequisite({ path: preparedPath, sha256: preparedSha256 }, 'c6c4b2d30f6f2b1e49de1e35a432516306ce0dfe') : null
if (coldPrerequisite) {
  const parent = dirname(preparedPath)
  assert.equal(dirname(parent), join(here, 'cold-current/runs'))
  assert.equal(realpathSync(preparedPath), preparedPath)
  const stat = lstatSync(preparedPath)
  assert.ok(stat.isFile() && stat.uid === process.getuid() && stat.nlink === 1 && (stat.mode & 0o777) === 0o600 && stat.size <= 16384)
  const raw = readFileSync(preparedPath)
  assert.equal(sha(raw), preparedSha256)
  const prepared = JSON.parse(raw)
  assert.equal(prepared.sourceHead, coldPrerequisite.product)
  assert.equal(prepared.runDirectory, parent)
  assert.equal(prepared.appLaunched, false)
  assert.equal(prepared.urlDelivered, false)
}
if(mode==='--file-check'){
  assert.equal(process.argv.length, 5)
  const pkg=runner.readPrivateMacProof("/private/var/tmp/tockteam-action-icon-package.noindex-OvepUN/package/signed-package.json","ee001a51254322f014307de85518a3c4367ac14419fc449529bd0945f08256fe",{requireSigned:true,requireBundleSeal:true})
  assert.equal(pkg.bundle.sha256,'a6768d76245910c9d2ceb7d38381c21b810362e6164f8392a92535573054accc')
  assert.equal(cfg.args.includes('--main-display-authorized'),true)
  console.log(JSON.stringify({phase:'warm-command-link-file-verified',checkout:check,source:'c6c4b2d30f6f2b1e49de1e35a432516306ce0dfe',bundle:pkg.bundle.sha256,
    helper:helper.proof.executable.sha256,worker:cfg.workerSha256,config:configDigest,coldPrerequisite,appLaunched:false,linkSent:false}))
  process.exit(0)
}
assert.equal(mode,'--run-approved')
assert.equal(process.argv.length,9)
assert.ok(coldPrerequisite)
const [approvalPath,approvalSHA]=process.argv.slice(7)
assert.ok(approvalPath?.startsWith(here+sep)&&realpathSync(approvalPath)===approvalPath)
const aStat=lstatSync(approvalPath)
assert.ok(aStat.isFile()&&!aStat.isSymbolicLink()&&(aStat.mode&0o777)===0o600&&aStat.uid===process.getuid()&&aStat.nlink===1&&aStat.size<=4096)
const aBytes=readFileSync(approvalPath)
assert.equal(sha(aBytes),approvalSHA)
const approval=JSON.parse(aBytes)
assert.equal(approval.kind,'tockteam-warm-command-link-human-approval/v1')
assert.equal(approval.config,configDigest)
assert.equal(approval.foreground,true)
assert.equal(approval.linkDelivery,true)
assert.equal(approval.normalQuit,true)
assert.ok(typeof approval.userReply==='string'&&approval.userReply.trim().length>0&&approval.userReply.length<=256)
const coldReceipt=coldPrerequisite.resultPath
assert.ok(approval.coldResult?.path===coldReceipt)
assert.equal(realpathSync(coldReceipt),coldReceipt)
const coldStat=lstatSync(coldReceipt)
assert.ok(coldStat.isFile()&&coldStat.uid===process.getuid()&&coldStat.nlink===1&&(coldStat.mode&0o777)===0o600&&coldStat.size<=8*1024*1024)
const coldBytes=readFileSync(coldReceipt)
assert.equal(sha(coldBytes),approval.coldResult.sha256)
const cold=JSON.parse(coldBytes)
assertWarmColdResult(coldPrerequisite, cold)
const launchMarker=join(dirname(coldReceipt),'warm-launch.started.json')
assert.equal(existsSync(launchMarker),false,'This closed-app receipt already admitted a running-app launch')
let scopedApproval=approval
if(approval.userReply===warmOnlyApprovalAnswer){
  assert.equal(approval.ready?.path,join(dirname(approvalPath),'ready-for-warm-approval.json'))
  assert.equal(realpathSync(approval.ready.path),approval.ready.path)
  const stat=lstatSync(approval.ready.path)
  assert.ok(stat.isFile()&&stat.uid===process.getuid()&&stat.nlink===1&&(stat.mode&0o777)===0o600&&stat.size<=16384)
  const bytes=readFileSync(approval.ready.path)
  assert.equal(sha(bytes),approval.ready.sha256)
  const ready=JSON.parse(bytes)
  assert.equal(ready.schema,'tockteam-command-link-warm-only-ready/v1')
  assert.equal(ready.product,coldPrerequisite.product)
  assert.deepEqual(ready.warmConfig,{path:configPath,sha256:configDigest})
  assert.deepEqual(ready.coldPrepared,coldPrerequisite.prepared)
  assert.deepEqual(ready.coldResult,approval.coldResult)
  assert.equal(ready.answer,warmOnlyApprovalAnswer)
  scopedApproval={...approval,readyAt:ready.readyAt}
}
const refuse=warmStartRefusal(scopedApproval,readMacScreenLocked())
if(refuse){
  console.log(JSON.stringify({phase:'warm-command-link-prelaunch-refused',reason:refuse,config:configDigest,
    approval:approvalSHA,appLaunched:false,linkSent:false}))
  process.exit(4)
}
const folder=mkdtempSync(join(here,'run-'+cfg.phase+'-'))
const priv=mkdtempSync('/private/tmp/tt-command-link-');const t=lstatSync(priv)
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
const env={...process.env,HOME:'/Users/taowang',TMPDIR:priv,DSH_DESKTOP_SIGN_IDENTITY:'-',CSC_IDENTITY_AUTO_DISCOVERY:'false',COPYFILE_DISABLE:'1',PNPM_CONFIG_IGNORE_SCRIPTS:'true',PNPM_CONFIG_MANAGE_PACKAGE_MANAGER_VERSIONS:'false',PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN:'false',pnpm_config_verify_deps_before_run:'false',PNPM_CONFIG_IGNORE_PNPMFILE:'true',PNPM_CONFIG_UPDATE_NOTIFIER:'false'}
const started=Date.now(),args=['--experimental-strip-types',cfg.worker,...cfg.args]
persist(launchMarker,{schema:'tockteam-warm-command-link-launch/v1',config:configDigest,coldResult:approval.coldResult,approval:approvalSHA,started})
const child=spawnOwnedChild(node,args,{cwd,env,stdio:['ignore',out,err],detached:true})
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
const result={phase:cfg.phase,configDigest,worker:cfg.worker,workerSha256:cfg.workerSha256,arguments:cfg.args,started:new Date(started).toISOString(),ended:new Date().toISOString(),folder,homePreserved:true,privateTmp:priv,privateTmpRemoved,terminal,launchError:launchError??null,stopReason,cleanupError,securityAtStart:false,securityAtEnd,ownedGroupRetired:retired,observedActors:actors.size,actors:[...actors.values()],remaining,stdout:join(folder,'stdout.log'),stderr:join(folder,'stderr.log')}
persist(join(folder,'session.json'),result)
console.log(JSON.stringify({phase:cfg.phase,receipt:join(folder,'session.json'),terminal,launchError,stopReason,cleanupError,actors:actors.size,remaining:remaining.length,securityAtEnd,privateTmpRemoved}))
if(terminal?.code!==0||terminal?.signal!==null||stopReason||launchError||cleanupError||securityAtEnd||!retired||remaining.length||!privateTmpRemoved)process.exitCode=1
