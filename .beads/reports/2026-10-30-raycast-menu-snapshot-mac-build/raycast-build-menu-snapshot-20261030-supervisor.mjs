import assert from 'node:assert/strict'
import fs from 'node:fs'
import {execFileSync,spawn}from'node:child_process'
import {join}from'node:path'
import {collectMainDisplayProcesses,superviseMainDisplayCapture}from'/Users/taowang/projects/tockteam/scripts/tocktutor-main-display-proof.mjs'
import {stopChildProcess}from'/Users/taowang/projects/tockteam/scripts/process-cleanup.mjs'
const repo='/Users/taowang/projects/tockteam',work=join(repo,'.cache/raycast-build-menu-snapshot-20261030.noindex'),node=join(repo,'.stage/node-runtime/bin/node'),phase=process.argv[2]
assert.ok(['before','build1','stage','after','package'].includes(phase));const owner=JSON.parse(fs.readFileSync(join(work,'owner.json'))),stat=fs.lstatSync(work);for(const k of['dev','ino','uid'])assert.equal(stat[k],owner[k]);
const home=process.env.HOME
assert.equal(home,'/Users/taowang')
const args=['/Users/taowang/Documents/Codex/2026-10-29/r/work/raycast-build-menu-snapshot-20261030.mjs',phase,...(phase==='stage'?['--quick']:[])]
const census=()=>execFileSync('/bin/ps',['-axo','pid=,ppid=,pgid=,lstart=,command='],{encoding:'utf8',timeout:5000,env:{...process.env,LC_ALL:'C'}}).split('\n').flatMap(line=>{const m=line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u);return m?[{pid:+m[1],parent:+m[2],group:+m[3],birth:m[4],command:m[5]}]:[]})
const identity=r=>`${r.pid}:${r.birth}`,securityBefore=new Set(census().filter(r=>/\/SecurityAgent(?:\s|$)/u.test(r.command)).map(identity)),observed=new Map(),startedAt=new Date().toISOString(),deadline=Date.now()+600000
let tmp,tmpIdentity,child,closed,childClosed=false,logFd,cleanup,interrupted=false,spawnError
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const save=(name,value)=>fs.writeFileSync(join(work,name+'.json'),JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600})
const receipt={phase,startedAt,node,args,tmp:null,tmpIdentity:null,homePreserved:process.env.HOME===home}
const signalHandlers=[]
const closeLogFd=()=>{if(logFd===undefined)return;const current=logFd;logFd=undefined;fs.closeSync(current)}
const cleanupTemporaryRoot=processCleanupPassed=>{
  const result={removed:false}
  if(!tmp){result.failure='Temporary root was not created';return result}
  if(!tmpIdentity){result.failure='Temporary root identity was not captured; preserved the root';return result}
  if(!processCleanupPassed){result.failure='Process cleanup incomplete; preserved the temporary root';return result}
  let identityVerified=false
  try{
    const current=fs.lstatSync(tmp)
    identityVerified=current.isDirectory()&&!current.isSymbolicLink()&&current.dev===tmpIdentity.dev&&current.ino===tmpIdentity.ino&&current.uid===tmpIdentity.uid&&current.uid===process.getuid()&&fs.realpathSync(tmp)===tmpIdentity.path
    assert.ok(identityVerified,'Temporary root identity or ownership changed')
    fs.rmdirSync(tmp)
    assert.equal(fs.existsSync(tmp),false,'Temporary root must be absent after empty-directory removal')
    result.removed=true
  }catch(error){
    result.failure=String(error)
    if(identityVerified)try{
      const current=fs.lstatSync(tmp)
      const stillOwned=current.isDirectory()&&!current.isSymbolicLink()&&current.dev===tmpIdentity.dev&&current.ino===tmpIdentity.ino&&current.uid===tmpIdentity.uid&&current.uid===process.getuid()&&fs.realpathSync(tmp)===tmpIdentity.path
      if(stillOwned)result.retainedEntries=fs.readdirSync(tmp).sort()
    }catch{}
  }
  return result
}
const stop=()=>cleanup??=(async()=>{
  if(!child)return
  let failure
  try{await stopChildProcess(child,1000,1000)}catch(error){failure=error}
  if(closed){
    const terminal=await Promise.race([closed,delay(5000).then(()=>undefined)])
    if(terminal){childClosed=true;receipt.childTerminal=terminal}else failure??=new Error('Child close event timed out')
  }else failure??=new Error('Child close observer was not installed')
  try{
    for(let phaseIndex=0;phaseIndex<3;phaseIndex++){
      const remaining=collectMainDisplayProcesses(census(),observed)
      if(!remaining.length)break
      for(const row of remaining)try{process.kill(row.pid,phaseIndex<2?'SIGTERM':'SIGKILL')}catch(error){if(error.code!=='ESRCH')throw error}
      await delay(phaseIndex<2?500:250)
    }
    assert.equal(collectMainDisplayProcesses(census(),observed).length,0,'Owned actors must stop')
  }catch(error){failure??=error}
  if(failure)throw failure
})()
const inspect=()=>{const rows=census();collectMainDisplayProcesses(rows,observed);assert.ok(!rows.some(row=>/\/SecurityAgent(?:\s|$)/u.test(row.command)&&!securityBefore.has(identity(row))),'SecurityAgent appeared');assert.ok(Date.now()<deadline&&!interrupted,'Test deadline/interrupt')}
for(const signal of['SIGINT','SIGTERM']){
  const handler=()=>{interrupted=true;if(child)try{child.kill('SIGTERM')}catch(error){if(error.code!=='ESRCH')receipt.signalFailure=String(error)}}
  signalHandlers.push([signal,handler]);process.once(signal,handler)
}
try{
  tmp=fs.mkdtempSync('/private/var/tmp/tt-build-menu-snapshot-20261030.noindex-')
  fs.chmodSync(tmp,0o700);fs.chownSync(tmp,process.getuid(),process.getgid())
  const tmpRealPath=fs.realpathSync(tmp),tmpStat=fs.lstatSync(tmp)
  assert.equal(tmpRealPath,tmp);assert.ok(tmpStat.isDirectory()&&!tmpStat.isSymbolicLink());assert.equal(tmpStat.uid,process.getuid())
  tmpIdentity={path:tmpRealPath,dev:tmpStat.dev,ino:tmpStat.ino,uid:tmpStat.uid};receipt.tmp=tmp;receipt.tmpIdentity=tmpIdentity
  const env={...process.env,HOME:'/Users/taowang',TMPDIR:tmp,TMP:tmp,TEMP:tmp,NODE_DISABLE_COMPILE_CACHE:'1',PNPM_CONFIG_IGNORE_SCRIPTS:'true',PNPM_CONFIG_MANAGE_PACKAGE_MANAGER_VERSIONS:'false',PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN:'false',pnpm_config_verify_deps_before_run:'false',PNPM_CONFIG_IGNORE_PNPMFILE:'true',PNPM_CONFIG_UPDATE_NOTIFIER:'false'}
  assert.equal(process.env.HOME,env.HOME)
  logFd=fs.openSync(join(work,phase+'.log'),'wx',0o600)
  child=spawn(node,args,{cwd:repo,env,detached:true,shell:false,stdio:['ignore',logFd,logFd]})
  receipt.rootPid=child.pid
  let resolveClosed
  closed=new Promise(resolve=>{resolveClosed=resolve})
  child.once('error',error=>{spawnError=String(error)})
  child.once('close',(code,signal)=>{childClosed=true;resolveClosed({code,signal,...(spawnError?{spawnError}:{})})})
  closeLogFd()
  let first
  for(let attempt=0;attempt<40&&!first&&!childClosed;attempt++){
    first=census().find(row=>row.pid===child.pid&&row.parent===process.pid&&row.group===child.pid)
    if(!first)await delay(50)
  }
  assert.ok(first,'Require a fresh child census row');observed.set(identity(first),first)
  save(phase+'-launched',{node,args,pid:child.pid,group:child.pid,startedAt,tmp,tmpIdentity,homePreserved:process.env.HOME===home,sourceCheckpoint:execFileSync('git',['rev-parse','HEAD'],{cwd:repo,encoding:'utf8'}).trim()})
  console.log(JSON.stringify({phase:'started',test:phase,work,pid:child.pid,tmp}))
  receipt.terminal=await superviseMainDisplayCapture({inspect,stop,capture:()=>closed,intervalMs:500})
}catch(error){receipt.failure=error?.stack??String(error)}finally{
  for(const [signal,handler]of signalHandlers)process.removeListener(signal,handler)
  try{closeLogFd()}catch(error){receipt.logCloseFailure=String(error)}
  try{await stop()}catch(error){receipt.stopFailure=String(error)}
  receipt.childClosed=child?childClosed:true;receipt.observed=[...observed.values()]
  let finalCensusPassed=false
  try{
    const rows=census();receipt.remainingOwned=collectMainDisplayProcesses(rows,observed);receipt.unownedMarkerMatches=tmp?rows.filter(row=>!observed.has(identity(row))&&row.command.includes(tmp)):[];finalCensusPassed=true
  }catch(error){receipt.finalCensusFailure=String(error);receipt.remainingOwned=[];receipt.unownedMarkerMatches=[]}
  receipt.finalCensusPassed=finalCensusPassed
  receipt.processCleanupPassed=(!child||childClosed)&&!receipt.stopFailure&&!receipt.logCloseFailure&&finalCensusPassed&&!receipt.remainingOwned.length&&!receipt.unownedMarkerMatches.length
  receipt.tmpCleanup=cleanupTemporaryRoot(receipt.processCleanupPassed);receipt.cleanupPassed=receipt.processCleanupPassed&&receipt.tmpCleanup.removed
  receipt.homePreserved=process.env.HOME===home;receipt.endedAt=new Date().toISOString()
  try{save(phase+'-result',receipt)}catch(error){receipt.resultSaveFailure=String(error);process.exitCode=1}
  console.log(JSON.stringify({phase:'terminal',test:phase,terminal:receipt.terminal,failure:receipt.failure,actorsStopped:receipt.observed.length,processCleanupPassed:receipt.processCleanupPassed,tmpCleanup:receipt.tmpCleanup,cleanupPassed:receipt.cleanupPassed,receipt:join(work,phase+'-result.json')}))
}
if(receipt.failure||receipt.resultSaveFailure||!receipt.cleanupPassed||receipt.terminal?.code!==0)process.exitCode=1
