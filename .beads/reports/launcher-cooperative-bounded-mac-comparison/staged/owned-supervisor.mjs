import assert from 'node:assert/strict'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { fingerprintMacBundleFile } from '/Users/taowang/projects/tockteam/scripts/raycast-private-bundle.mjs'
const full=s=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(k=>[k,String(s[k])]))
const fixed=s=>Object.fromEntries(['dev','ino','uid','mode'].map(k=>[k,s[k]]))
const hash=b=>createHash('sha256').update(b).digest('hex')
export async function runPackagedAppProof(scopePin){
 function checkPin(pin){assert.equal(fs.realpathSync(pin.path),pin.path);assert.deepEqual(full(fs.lstatSync(pin.path,{bigint:true})),pin.identity);const f=fingerprintMacBundleFile(pin.path);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(full(fs.lstatSync(pin.path,{bigint:true})),pin.identity)}
 function readPin(pin){assert.ok(pin.bytes<=65536);checkPin(pin);const b=fs.readFileSync(pin.path);assert.equal(b.length,pin.bytes);assert.equal(hash(b),pin.sha256);assert.deepEqual(full(fs.lstatSync(pin.path,{bigint:true})),pin.identity);return b}
 const scope=JSON.parse(readPin(scopePin));assert.deepEqual({...process.env},scope.environment)
 for(const pin of scope.codePins)checkPin(pin)
 const {supervisePackagedProof}=await import(pathToFileURL(scope.proofModule.path).href)
 const {collectInstalledProcesses}=await import(pathToFileURL(scope.lifecycleModule.path).href)
 assert.equal(scope.cleanupModule.path, '/Users/taowang/projects/tockteam/scripts/trusted-raycast-process.mjs')
 checkPin(scope.cleanupModule)
 const {observeOwnedChild,spawnOwnedChild,stopTrackedChild}=await import(pathToFileURL(scope.cleanupModule.path).href)
 const identity=row=>row.pid+':'+row.birth
 const census=()=>execFileSync('/bin/ps',['-axo','pid=,ppid=,pgid=,lstart=,command='],{env:scope.environment,encoding:'utf8',timeout:5000,maxBuffer:4194304}).split('\n').flatMap(line=>{const m=line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u);return m?[{pid:+m[1],parent:+m[2],group:+m[3],birth:m[4],command:m[5]}]:[]})
 const baseline=census(),observed=new Map(),startedAt=new Date().toISOString(),deadline=Date.now()+scope.limits.deadlineMs
 let consumerRoot,consumerRootIdentity
 let workerObservation, observationError
 function guard(){for(const[path,id]of[[scope.root,scope.rootIdentity],[scope.parent,scope.parentIdentity]]){assert.equal(fs.realpathSync(path),path);assert.deepEqual(fixed(full(fs.lstatSync(path,{bigint:true}))),fixed(id))}}
 function save(name,value){guard();const p=join(scope.root,name),b=Buffer.from(JSON.stringify(value,null,2)+'\n');assert.ok(b.length<=65536);const fd=fs.openSync(p,'wx',0o600);try{fs.writeFileSync(fd,b);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}guard();return{path:p,bytes:b.length,sha256:hash(b),identity:full(fs.lstatSync(p,{bigint:true}))}}
 let child,closeResult,closed,lastPhase={phase:'not-started'},failure,stopped=false,stdoutBytes=0,stderrBytes=0,carry=''
 const logs=['stdout','stderr'].map(name=>({name,path:join(scope.root,'worker-'+name+'.log'),fd:fs.openSync(join(scope.root,'worker-'+name+'.log'),'wx',0o600)}))
 function sink(log,b){const n=log.name==='stdout'?(stdoutBytes+=b.length):(stderrBytes+=b.length);if(n>65536)throw Error(log.name+' exceeded 64KiB');fs.writeFileSync(log.fd,b);if(log.name==='stdout'){carry+=b.toString();assert.ok(carry.length<=65536);let i;while((i=carry.indexOf('\n'))>=0){const line=carry.slice(0,i);carry=carry.slice(i+1);try{lastPhase=JSON.parse(line);if(lastPhase.phase==='starting-composed-private-app'){assert.match(lastPhase.root,/^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+$/u);assert.equal(fs.realpathSync(lastPhase.root),lastPhase.root);const st=fs.lstatSync(lastPhase.root,{bigint:true});assert.ok(st.isDirectory()&&!st.isSymbolicLink()&&st.uid===501n&&(Number(st.mode)&0o777)===0o700);assert.equal(lastPhase.disposableInstalled,false);assert.equal(lastPhase.isolatedProfileRoot,undefined);assert.equal(consumerRoot,undefined);consumerRoot=lastPhase.root;consumerRootIdentity=fixed(full(st))}console.log(line)}catch(error){if(!(error instanceof SyntaxError))throw error}}}}
 const inspect = () => {
   if (streamError) throw streamError
   if (observationError) throw observationError
   assert.ok(Date.now() < deadline, 'Direct window-options proof deadline exceeded')
   guard()
   const rows = census()
   collectInstalledProcesses(rows, observed)
   if (child && !workerObservation) {
     workerObservation = observeOwnedChild(child)
       .catch(error => { observationError ??= error })
       .finally(() => { workerObservation = undefined })
   }
   return rows
 }
 const stop = async () => {
   await workerObservation
   if (child) await stopTrackedChild(child)
   const rows = census()
   const live = collectInstalledProcesses(rows, observed)
   const groups = new Set([...observed.values()].map(row => row.group))
   const roots = [scope.root, consumerRoot].filter(Boolean)
   const unresolved = rows.filter(row => !observed.has(identity(row))
     && (groups.has(row.group) || roots.some(root => row.command.includes(root))))
   assert.equal(live.length, 0, 'Owned direct proof processes remain')
   assert.equal(unresolved.length, 0, 'Direct proof process ownership remains unresolved')
   stopped = true
 }
 const readConsumerPhase=()=>{if(!consumerRoot)return lastPhase;assert.equal(fs.realpathSync(consumerRoot),consumerRoot);assert.deepEqual(fixed(full(fs.lstatSync(consumerRoot,{bigint:true}))),consumerRootIdentity);const files=fs.readdirSync(consumerRoot).filter(n=>/^proof-phase-\d{4}\.json$/u.test(n)).sort();assert.ok(files.length<=128);if(!files.length)return lastPhase;const path=join(consumerRoot,files.at(-1)),st=fs.lstatSync(path);assert.ok(st.isFile()&&!st.isSymbolicLink()&&st.uid===501&&st.size<=65536);assert.equal(fs.realpathSync(path),path);return{root:consumerRoot,lastOutput:lastPhase,phaseReceipt:JSON.parse(fs.readFileSync(path))}}
 let streamError
 try{
  await supervisePackagedProof({root:scope.root,baseline,readConsumerPhase,inspect,stop,intervalMs:500,
   capture:async signal=>{
    signal.throwIfAborted();guard();readPin(scope.worker)
    child=spawnOwnedChild(scope.node,[scope.worker.path,scopePin.path,scopePin.sha256],{cwd:scope.root,env:scope.environment,detached:true,stdio:['ignore','pipe','pipe']})
    closed=new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',(code,signal)=>resolve({code,signal}))})
    closed.catch(()=>{})
    const row=census().find(r=>r.pid===child.pid&&r.parent===process.pid&&r.group===child.pid);assert.ok(row,'Missing fresh worker identity');observed.set(identity(row),row)
    save('app-proof-started.json',{scope:scopePin,startedAt,worker:row,appLaunchAuthorized:true,inactiveOnly:true,systemInstallAuthorized:false})
    child.stdout.on('data',b=>{try{sink(logs[0],b)}catch(e){streamError??=e}})
    child.stderr.on('data',b=>{try{sink(logs[1],b)}catch(e){streamError??=e}})
    console.log(JSON.stringify({phase:'owned-window-options-direct-worker-started',pid:child.pid,root:scope.root}))
    await observeOwnedChild(child)
    closeResult=await closed
    signal.throwIfAborted();if(streamError)throw streamError
    assert.deepEqual(closeResult,{code:0,signal:null},'Direct window-options proof worker failed; inspect preserved logs')
   },
   cleanup:stop
  })
 }catch(error){failure={message:String(error),stack:String(error.stack),interruption:error.proofInterruption??null}}
 finally{for(const log of logs){try{fs.fsyncSync(log.fd)}finally{fs.closeSync(log.fd)}}}
 const logPins=logs.map(log=>{const b=fs.readFileSync(log.path);return{path:log.path,bytes:b.length,sha256:hash(b),observedBytes:log.name==='stdout'?stdoutBytes:stderrBytes}})
 for(const pin of scope.codePins){try{checkPin(pin)}catch(error){failure??={message:String(error),kind:'changed-proof-input'}}}
 let consumerState;try{consumerState={consumerPhase:readConsumerPhase()}}catch(error){consumerState={consumerPhase:null,consumerPhaseFailure:String(error)};failure??={message:String(error),kind:'consumer-phase-unreadable'}}
 const terminal=save('supervisor-result.json',{startedAt,endedAt:new Date().toISOString(),scope:scopePin,workerPid:child?.pid??null,closeResult,stopped,observedProcesses:[...observed.values()],lastPhase,logs:logPins,failure,verificationProcessComplete:!failure&&stopped,consumerRoot,consumerRootIdentity,...consumerState,appLaunchScope:'own inactive Electron only',systemInstallation:false,disposableInstallationRequested:false,wholeGoalComplete:false})
 console.log(JSON.stringify({phase:'owned-window-options-direct-supervisor-terminal',terminal,success:!failure&&stopped}))
 if(failure)throw Object.assign(new Error('Direct window-options proof supervision failed'),{terminal})
 return terminal
}
