import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { spawn, execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createOwnedBuildProcessCustody } from './launcher-build-process-custody-01.mjs'
import { assertOwnedBuildProcessState } from './launcher-build-process-inspection-01.mjs'
const work='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const node='/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node'
assert.equal(process.execPath,node);assert.equal(process.version,'v24.20.0')
const root={pid:100,parent:90,group:100,uid:43,birth:'fixture-root',session:'fixture-session',command:'fixture root'}
const child={pid:101,parent:100,group:100,uid:43,birth:'fixture-child',session:'fixture-session',command:'fixture child'}
const create=()=>{const c=createOwnedBuildProcessCustody({ownerPid:90,uid:43});c.pinRoot(root);return c}
const inspect=(s,extra={})=>assertOwnedBuildProcessState(s,{rootPid:100,rootLive:true,cleanupFinished:false,...extra})
test('an unseen orphan can drain while the live root remains valid, without signal eligibility',()=>{
 const c=create(),s=c.observe([root,{...child,parent:1}],{rootLive:true,rootPid:100})
 assert.equal(s.eligible.length,0);assert.equal(s.unknownGroup.length,1);assert.equal(c.observed().length,1)
 assert.doesNotThrow(()=>inspect(s))
 assert.throws(()=>inspect(s,{cleanupFinished:true}),/remain after cleanup/)
})
test('a captured orphan is monitored rather than reauthorized',()=>{
 const c=create();c.observe([root,child],{rootLive:true,rootPid:100})
 const s=c.observe([root,{...child,parent:1}],{rootLive:true,rootPid:100})
 assert.equal(s.eligible.length,0);assert.equal(s.unresolved.length,1);assert.equal(s.remaining.length,2)
 assert.doesNotThrow(()=>inspect(s))
})
test('changed or unavailable live-root identity still fails immediately',()=>{
 for(const change of [{birth:'reused-root'},{birth:undefined},{uid:44},{parent:1},{group:99},{session:'different-session'}]){
  const c=create(),s=c.observe([{...root,...change}],{rootLive:true,rootPid:100})
  assert.equal(s.eligible.length,0)
  assert.throws(()=>inspect(s),/root.*identity|ownership/i)
 }
})
test('reused, foreign, and unidentified descendants never become signal eligible',()=>{
 for(const change of [{birth:'reused-child'},{birth:undefined},{uid:44},{session:'different-session'}]){
  const c=create();c.observe([root,child],{rootLive:true,rootPid:100})
  const s=c.observe([root,{...child,...change}],{rootLive:true,rootPid:100})
  assert.equal(s.eligible.length,0);assert.ok(s.unresolved.length>0)
  assert.doesNotThrow(()=>inspect(s))
  assert.throws(()=>inspect(s,{cleanupFinished:true}))
 }
})
test('closed roots cannot authorize actors, and terminal acceptance requires empty metadata',()=>{
 const c=create();c.observe([root,child],{rootLive:true,rootPid:100})
 const pending=c.observe([{...child,parent:1}],{rootLive:false,rootPid:100})
 assert.equal(pending.eligible.length,0)
 assert.doesNotThrow(()=>inspect(pending,{rootLive:false}))
 assert.throws(()=>inspect(pending,{rootLive:false,cleanupFinished:true}),/remain after cleanup/)
 const empty=c.observe([],{rootLive:false,rootPid:100})
 assert.doesNotThrow(()=>inspect(empty,{rootLive:false,cleanupFinished:true}))
})
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const full=s=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(k=>[k,String(s[k])]))
const sha=b=>createHash('sha256').update(b).digest('hex')
const env={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'}
function census(){
 const raw=execFileSync('/bin/ps',['-A','-o','pid=,ppid=,pgid=,uid=,lstart=,sess=,command='],{env,maxBuffer:2*1024*1024,timeout:5000}).toString()
 return raw.trimEnd().split('\n').filter(Boolean).map(line=>{
  const m=line.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(.{24})\s+(\S+)\s+(.+)$/);assert.ok(m,'Malformed process census')
  return {pid:+m[1],parent:+m[2],group:+m[3],uid:+m[4],birth:m[5].trim().replace(/\s+/g,' '),session:m[6],command:m[7]}
 })
}
function save(path,body){
 const bytes=Buffer.from(body);assert.ok(bytes.length<65536);assert.throws(()=>lstatSync(path),{code:'ENOENT'})
 const fd=openSync(path,constants.O_CREAT|constants.O_EXCL|constants.O_WRONLY|constants.O_NOFOLLOW,0o600)
 try{writeFileSync(fd,bytes);fsyncSync(fd)}finally{closeSync(fd)}
 const id=full(lstatSync(path,{bigint:true}));assert.equal(realpathSync(path),path);assert.equal(lstatSync(path,{bigint:true}).nlink,1n)
 assert.ok(readFileSync(path).equals(bytes));return {path,bytes:bytes.length,sha256:sha(bytes),identity:id}
}
test('actual first-party transient parent leaves an unsignaled orphan that drains before acceptance',{timeout:20000},async()=>{
 const privateRoot=join(work,'launcher-compiler-custody-fixture.noindex-'+randomUUID())
 assert.throws(()=>lstatSync(privateRoot),{code:'ENOENT'});mkdirSync(privateRoot,{mode:0o700});mkdirSync(join(privateRoot,'tmp'),{mode:0o700})
 const leafBody="process.on('disconnect',()=>{}); process.send({kind:'leaf-ready'},()=>{}); setTimeout(()=>{process.exitCode=0},1800)\n"
 const middleBody="import {spawn} from 'node:child_process'; const child=spawn(process.execPath,[new URL('./leaf.mjs',import.meta.url).pathname],{shell:false,detached:false,stdio:['ignore','ignore','ignore','ipc'],env:process.env}); child.once('message',()=>process.send({kind:'middle-ready',leafPid:child.pid},()=>process.exit(0))); setTimeout(()=>process.exit(2),4000).unref()\n"
 const rootBody="import {spawn} from 'node:child_process'; process.on('message',m=>{if(m.kind==='start'){const middle=spawn(process.execPath,[new URL('./middle.mjs',import.meta.url).pathname],{shell:false,detached:false,stdio:['ignore','ignore','ignore','ipc'],env:process.env}); let leafPid; middle.once('message',m=>{leafPid=m.leafPid}); middle.once('exit',(code,signal)=>process.send({kind:'orphan-ready',leafPid,middleCode:code,middleSignal:signal},()=>{}))}else if(m.kind==='finish'){process.disconnect()}}); process.send({kind:'root-ready'},()=>{}); setTimeout(()=>process.exit(3),8000).unref()\n"
 const pins=[save(join(privateRoot,'leaf.mjs'),leafBody),save(join(privateRoot,'middle.mjs'),middleBody),save(join(privateRoot,'root.mjs'),rootBody)]
 const initial=census(),securityKeys=new Set(initial.filter(r=>/\/SecurityAgent(?:\s|$)/.test(r.command)).map(r=>JSON.stringify(r)))
 let childHandle,closed=false,terminal,ready,orphanReady,rootRow,state,policyError,cleanupError
 const events=[],messageQueue=[];let closePromise
 const observed=rows=>{
  assert.equal(rows.filter(r=>/\/SecurityAgent(?:\s|$)/.test(r.command)&&!securityKeys.has(JSON.stringify(r))).length,0,'New SecurityAgent observed')
  return rows
 }
 const custody=createOwnedBuildProcessCustody({ownerPid:process.pid,uid:process.getuid()})
 try{
  childHandle=spawn(node,[join(privateRoot,'root.mjs')],{env:{...env,TMPDIR:join(privateRoot,'tmp')},cwd:privateRoot,shell:false,detached:true,stdio:['ignore','ignore','ignore','ipc']})
  closePromise=new Promise((resolve,reject)=>{childHandle.once('error',reject);childHandle.once('close',(code,signal)=>{closed=true;terminal={code,signal};resolve(terminal)})});closePromise.catch(()=>{})
  childHandle.on('message',m=>messageQueue.push(m))
  for(let i=0;i<80&&!rootRow;i++){const rows=observed(census());rootRow=rows.find(r=>r.pid===childHandle.pid&&r.parent===process.pid&&r.group===childHandle.pid&&r.uid===process.getuid()&&r.birth);if(!rootRow)await delay(25)}
  assert.ok(rootRow,'Fresh retained root identity required');custody.pinRoot(rootRow)
  for(let i=0;i<80&&!ready;i++){ready=messageQueue.find(m=>m.kind==='root-ready');if(!ready)await delay(25)}assert.ok(ready)
  await new Promise((resolve,reject)=>childHandle.send({kind:'start'},e=>e?reject(e):resolve()))
  for(let i=0;i<80&&!orphanReady;i++){orphanReady=messageQueue.find(m=>m.kind==='orphan-ready');if(!orphanReady)await delay(25)}
  assert.ok(orphanReady);assert.equal(orphanReady.middleCode,0);assert.equal(orphanReady.middleSignal,null)
  let orphan
  for(let i=0;i<20&&!orphan;i++){const rows=observed(census());orphan=rows.find(r=>r.command===node+' '+join(privateRoot,'leaf.mjs')&&r.parent===1&&r.group===rootRow.group);if(orphan){state=custody.observe(rows,{rootLive:!closed&&childHandle.exitCode===null&&childHandle.signalCode===null,rootPid:childHandle.pid});break}await delay(25)}
  assert.ok(orphan,'A real orphan in the fresh group must be observed')
  assert.equal(state.eligible.some(r=>r.pid===orphan.pid),false)
  assert.equal(custody.observed().some(r=>r.pid===orphan.pid),false)
  events.push({kind:'orphan-observed',row:orphan,unknownGroup:state.unknownGroup.length,eligible:state.eligible.length})
  try{assertOwnedBuildProcessState(state,{rootPid:rootRow.pid,rootLive:true,cleanupFinished:false})}catch(e){policyError=e}
  assert.throws(()=>assertOwnedBuildProcessState(state,{rootPid:rootRow.pid,rootLive:true,cleanupFinished:true}))
  let pending=true
  for(let i=0;i<80&&pending;i++){
   const rows=observed(census());state=custody.observe(rows,{rootLive:!closed&&childHandle.exitCode===null&&childHandle.signalCode===null,rootPid:childHandle.pid})
   pending=state.unknownGroup.length>0||state.unresolved.length>0
   if(pending)await delay(50)
  }
  assert.equal(pending,false,'Unsignaled first-party orphan must naturally drain')
  events.push({kind:'orphan-drained',unresolved:state.unresolved.length,unknownGroup:state.unknownGroup.length})
 }finally{
  if(childHandle?.connected)await new Promise(resolve=>childHandle.send({kind:'finish'},()=>resolve()))
  if(closePromise){await Promise.race([closePromise,delay(3000)]);if(!closed){childHandle.kill('SIGTERM');await Promise.race([closePromise,delay(3000)])}}
  try{
   assert.ok(closed,'Retained root must close')
   const rows=observed(census());state=custody.observe(rows,{rootLive:false,rootPid:childHandle?.pid})
   assertOwnedBuildProcessState(state,{rootPid:childHandle?.pid,rootLive:false,cleanupFinished:true})
   assert.equal(rows.filter(r=>r.command.includes(privateRoot)).length,0,'Fresh fixture markers must be absent')
   for(const pin of pins){const s=lstatSync(pin.path,{bigint:true});assert.deepEqual(full(s),pin.identity);assert.equal(sha(readFileSync(pin.path)),pin.sha256)}
  }catch(e){cleanupError=e}
  const detail={schema:'first-party-transient-parent-build-custody/v1',privateRoot,root:rootRow,terminal,events,policyError:policyError?.stack,cleanupError:cleanupError?.stack,cleanupPassed:!cleanupError,signalsToOrphan:0,historyOnlySignals:0,sourcePins:pins,wholeGoalComplete:false}
  const receipt=save(join(privateRoot,'result.json'),JSON.stringify(detail,null,2)+'\n');console.log('fixture-receipt '+JSON.stringify(receipt))
 }
 if(cleanupError)throw cleanupError
 assert.equal(terminal.code,0);assert.equal(terminal.signal,null)
 assert.equal(policyError,undefined,'A naturally draining orphan must not abort a live valid build root')
})
