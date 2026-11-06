import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync, fsyncSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
assert.equal(process.argv.length, 2)
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.deepEqual(process.execArgv, [])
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


const selfPath=join(work,'launcher-refresh-grid-cpu-supervisor-03.mjs'),expectedHead='0d7fa867c4d41db8055d5fa60e7e314a98204558';
assert.equal(new URL(import.meta.url).pathname,selfPath);
const driver={"name":"launcher-refresh-grid-cpu-driver-03.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-refresh-grid-cpu-driver-03.mjs","bytes":29971,"sha256":"bfad858072990d67a9e69cec7e15c7d11641323092325a5501da6b191bbb6344","identity":{"dev":"16777234","ino":"524992104","uid":"501","mode":"33152","size":"29971","mtimeNs":"1793979270815972383","ctimeNs":"1793979270815972383"}},moduleSpecs=[{"name":"launcher-build-cpu-loop-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-cpu-loop-01.mjs","bytes":1717,"sha256":"bc212f459ca07f3bb0e6099f73811da08f6448d552e526d9a1158eb0d0808f28","identity":{"dev":"16777234","ino":"521791284","uid":"501","mode":"33152","size":"1717","mtimeNs":"1793595369630736118","ctimeNs":"1793595369630736118"}},{"name":"launcher-build-process-custody-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-process-custody-01.mjs","bytes":3905,"sha256":"0bbfa58a44d160f305938784a7567827c095bb8da874db41ec3f9022dcb3da41","identity":{"dev":"16777234","ino":"521791338","uid":"501","mode":"33152","size":"3905","mtimeNs":"1793595400144201472","ctimeNs":"1793595400144201472"}},{"name":"launcher-build-tree-node-ports-01.mjs","bytes":7904,"sha256":"1897c4bea813bfeb389de720cad2d87a9211d2e6192490b405f859258c02a206","identity":{"dev":"16777234","ino":"521778917","uid":"501","mode":"33152","size":"7904","mtimeNs":"1793590588486366197","ctimeNs":"1793590588486366197"}},{"name":"launcher-build-bounded-log-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-bounded-log-01.mjs","bytes":1454,"sha256":"cec8eb01b3dd30b76bc4ba8a7c39efaa2c1f5507ca110fce8f3df16bb4200e83","identity":{"dev":"16777234","ino":"521793035","uid":"501","mode":"33152","size":"1454","mtimeNs":"1793596787255088063","ctimeNs":"1793596787255088063"}},{"name":"launcher-build-process-inspection-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-process-inspection-01.mjs","bytes":515,"sha256":"88b24f4184af240cbcd7d4a130eb805c28e9a44ab49384e239a4cd7d43c9f4b5","identity":{"dev":"16777234","ino":"524991792","uid":"501","mode":"33152","size":"515","mtimeNs":"1793978259912878331","ctimeNs":"1793978259912878331"}},{"name":"launcher-build-process-drain-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-process-drain-01.mjs","bytes":571,"sha256":"ff78405f082907b33ef26bea120ab05946a3c58d1e90daa5b88023e1b46b1bc5","identity":{"dev":"16777234","ino":"524991866","uid":"501","mode":"33152","size":"571","mtimeNs":"1793978386605049757","ctimeNs":"1793978386605049757"}}],nodePath=join(repo,'.stage/node-runtime/bin/node');
function check(spec,retain=false){const x=checkedFile(spec.path??join(work,spec.name),spec.bytes>65536?spec.bytes:65536,retain);assert.equal(x.bytes,spec.bytes);assert.equal(x.sha256,spec.sha256);assert.deepEqual(x.identity,spec.identity);return x}
const selfFile=checkedFile(selfPath,65536),self={path:selfPath,bytes:selfFile.bytes,sha256:selfFile.sha256,identity:selfFile.identity};
const runtimeBefore=checkedFile(nodePath,121911744,false);assert.equal(runtimeBefore.bytes,121911744);assert.equal(runtimeBefore.sha256,'9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a');
const allowedEnvironment=new Set(['HOME','PATH','LANG','LC_ALL','NODE_DISABLE_COMPILE_CACHE','__CF_USER_TEXT_ENCODING','TOCKTEAM_CPU_BUILD_OWNER_PIN']);
assert.ok(Object.keys(process.env).every(key=>allowedEnvironment.has(key)));
for(const [key,value]of Object.entries({HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'}))assert.equal(process.env[key],value);
const pinText=process.env.TOCKTEAM_CPU_BUILD_OWNER_PIN;assert.ok(typeof pinText==='string'&&Buffer.byteLength(pinText)<=4096);const marker=JSON.parse(pinText);
assert.deepEqual(Object.keys(marker).sort(),['bytes','identity','path','sha256']);assert.match(marker.sha256,/^[a-f0-9]{64}$/);assert.ok(Number.isSafeInteger(marker.bytes)&&marker.bytes>0&&marker.bytes<=65536);
const ownedRoot=dirname(marker.path);assert.equal(basename(marker.path),'owner.json');assert.equal(dirname(ownedRoot),join(repo,'.cache'));assert.match(basename(ownedRoot),/^launcher-reviewed-cpu-build\.noindex-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/);
const owner=JSON.parse(check(marker,true).content.toString('utf8'));
assert.deepEqual(Object.keys(owner).sort(),['driver','head','nonce','phaseTmp','root','schema','scope']);assert.equal(owner.schema,'launcher-reviewed-cpu-build-owner/v1');assert.equal(owner.head,expectedHead);assert.match(owner.nonce,/^[a-f0-9]{64}$/);assert.deepEqual(owner.scope,['dist','host.d.ts']);assert.equal(owner.root.path,ownedRoot);assert.equal(owner.phaseTmp,join(ownedRoot,'tmp.noindex'));assert.deepEqual(owner.driver,driver);
function rootIdentity(){assert.equal(realpathSync(ownedRoot),ownedRoot);const s=lstatSync(ownedRoot,{bigint:true});assert.ok(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===BigInt(process.getuid())&&(Number(s.mode)&0o777)===0o700);return{path:ownedRoot,...Object.fromEntries(['dev','ino','uid','mode'].map(key=>[key,String(s[key])]))}}
function guardRoot(){assert.deepEqual(rootIdentity(),owner.root);check(marker);check(driver);check(self);for(const spec of moduleSpecs)check(spec)}
guardRoot();
const {spawn}=await import('node:child_process'),{mkdirSync,rmdirSync}=await import('node:fs');
const {superviseCpuBuild}=await import(pathToFileURL(join(work,'launcher-build-cpu-loop-01.mjs')).href),{createOwnedBuildProcessCustody}=await import(pathToFileURL(join(work,'launcher-build-process-custody-01.mjs')).href),{createNodeInventoryPorts}=await import(pathToFileURL(join(work,'launcher-build-tree-node-ports-01.mjs')).href);
const {assertOwnedBuildProcessState}=await import(pathToFileURL(join(work,'launcher-build-process-inspection-01.mjs')).href),{waitForBuildProcessDrain}=await import(pathToFileURL(join(work,'launcher-build-process-drain-01.mjs')).href);
const {createBoundedBuildLog}=await import(pathToFileURL(join(work,'launcher-build-bounded-log-01.mjs')).href);
const io=createNodeInventoryPorts(repo),rootRelative='.cache/'+basename(ownedRoot);
assert.deepEqual([...io.names(rootRelative,1,4096).names].sort(),['owner.json']);
const startedAt=new Date().toISOString(),deadline=Date.now()+600000,failures=[],signalHandlers=[];
const receipt={schema:'launcher-reviewed-cpu-build-supervisor/v1',head:expectedHead,nonce:owner.nonce,owner:owner.root,driver,self,startedAt,homePreserved:true,complete:false,limits:{observedActorsOnly:true,hostileProcessEscapeSafetyClaimed:false,dependencyTreeIntegrityClaimed:false,appGuiNativeRuntimeOrThirdPartyCommandExecuted:false,stagingPackageInstallRun:false,fullGoalComplete:false}};
let child,childClosed=false,closePromise,childTerminal,spawnError,rootRow,tmpIdentity,tmpCreated=false,tmpFd,logFd,logIdentity,logEpoch,logSink,logProblem,stdoutObserved=0,stderrObserved=0,cleanupPromise,interrupted=false,preexistingSecurity=new Set(),securityReady=false,securitySaved=false;
const custody=createOwnedBuildProcessCustody({ownerPid:process.pid,uid:process.getuid()});
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const four=s=>Object.fromEntries(['dev','ino','uid','mode'].map(key=>[key,String(s[key])]));
const errorText=e=>e?.stack??String(e);
function failure(stage,error){const entries=error instanceof AggregateError?error.errors:[error];for(const e of entries){const text=errorText(e);if(!failures.some(x=>x.stage===stage&&x.error===text)){if(failures.length>=128){receipt.failureOverflow=true;return}failures.push({stage,error:text})}}}
function census(){
 const text=execFileSync('/bin/ps',['-A','-o','pid=,ppid=,pgid=,uid=,lstart=,sess=,command='],{env:{HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C'},encoding:'utf8',timeout:5000,maxBuffer:2*1024*1024});
 assert.ok(Buffer.byteLength(text)<=2*1024*1024);const lines=text.split('\n').filter(line=>line.trim());assert.ok(lines.length<=32768);
 return lines.map(line=>{const m=/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(-|(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}\s+\d{4})\s+((?:0x)?[0-9a-f]+)\s+(.+)$/iu.exec(line);assert.ok(m,'Malformed process census row');const[pid,parent,group,uid]=m.slice(1,5).map(Number);assert.ok([pid,parent,group,uid].every(Number.isSafeInteger));const session=m[6].replace(/^0x/iu,'').replace(/^0+/u,'').toLowerCase();return{pid,parent,group,uid,birth:m[5]==='-'?undefined:m[5].replace(/\s+/gu,' '),session:session||undefined,command:m[7]}});
}
const processKey=row=>JSON.stringify([row.pid,row.parent,row.group,row.uid,row.birth,row.session]);
const rootLive=()=>!!child&&!childClosed&&child.exitCode===null&&child.signalCode===null;
function saveRecord(name,value){
 assert.ok(['launched.json','security-agent.json','supervisor-result.json'].includes(name));guardRoot();const path=join(ownedRoot,name),bytes=Buffer.from(JSON.stringify(value,null,2)+'\n');assert.ok(bytes.length<=65536);assert.throws(()=>lstatSync(path),{code:'ENOENT'});
 const fd=openSync(path,'wx',0o600),errors=[];let id;try{writeFileSync(fd,bytes);fsyncSync(fd);id=full(fstatSync(fd,{bigint:true}))}catch(e){errors.push(e)}try{closeSync(fd)}catch(e){errors.push(e)}if(errors.length)throw new AggregateError(errors,'Supervisor receipt write/close failed');
 const r=checkedFile(path,65536);assert.ok(r.content.equals(bytes));assert.deepEqual(r.identity,id);assert.equal(lstatSync(path,{bigint:true}).nlink,1n);guardRoot();return{path,bytes:r.bytes,sha256:r.sha256,identity:r.identity};
}
function noteSecurity(rows){
 const fresh=securityReady?rows.filter(row=>/\/SecurityAgent(?:\s|$)/u.test(row.command)&&!preexistingSecurity.has(processKey(row))):[];
 if(fresh.length&&!securitySaved){const value={schema:'launcher-cpu-build-security-observation/v1',detectedAt:new Date().toISOString(),phase:receipt.cleanupFinishedAt?'terminal':cleanupPromise?'cleanup':receipt.startSent?'build':'startup',matchedRows:fresh};receipt.securityAgent=value;receipt.securityAgentReceipt=saveRecord('security-agent.json',value);securitySaved=true}
 return fresh;
}
function sample(){const rows=census(),state=custody.observe(rows,{rootLive:rootLive(),rootPid:child?.pid});receipt.observed=custody.observed();return{rows,state}}
function inspect(){
 guardRoot();const {rows,state}=sample(),fresh=noteSecurity(rows);receipt.unresolved=state.unresolved;
 if(fresh.length)throw Error('A new SecurityAgent process appeared during the owned CPU build');
 const diagnostic=()=>{
  const limitRows=rows=>rows.slice(0,4).map(row=>({...row,command:row.command?.slice(0,2048),commandTruncated:typeof row.command==='string'&&row.command.length>2048}));
  return {observedAt:new Date().toISOString(),rootLive:rootLive(),capturedRoot:rootRow,actualRoot:rows.find(row=>row.pid===child?.pid),remainingCount:state.remaining.length,unresolvedCount:state.unresolved.length,unknownGroupCount:state.unknownGroup.length,unresolved:limitRows(state.unresolved),unknownGroup:limitRows(state.unknownGroup),samplesTruncated:state.unresolved.length>4||state.unknownGroup.length>4};
 };
 if(state.unresolved.length||state.unknownGroup.length)receipt.firstProcessUncertainty??=diagnostic();
 if(rootRow)try{assertOwnedBuildProcessState(state,{rootPid:child.pid,rootLive:rootLive(),cleanupFinished:!!receipt.cleanupFinishedAt})}catch(error){receipt.firstProcessFailure??={...diagnostic(),error:errorText(error)};throw error}
 if(logProblem)throw logProblem;
 if(logIdentity){const s=lstatSync(join(ownedRoot,'driver.log'),{bigint:true});assert.deepEqual(four(s),logIdentity);assert.deepEqual(full(s),logEpoch);assert.equal(s.nlink,1n);assert.ok(s.size<=8n*1024n*1024n);assert.equal(Number(s.size),logSink.snapshot().writtenBytes)}
 assert.ok(!interrupted,'Owned CPU build was interrupted');assert.ok(Date.now()<deadline,'Ten-minute CPU build deadline exceeded');
}
function closeLog(){
 if(logFd===undefined)return;const fd=logFd;logFd=undefined;const errors=[];
 try{if(!logProblem){assert.deepEqual(full(fstatSync(fd,{bigint:true})),logEpoch);assert.deepEqual(full(lstatSync(join(ownedRoot,'driver.log'),{bigint:true})),logEpoch)}fsyncSync(fd)}catch(e){errors.push(e)}
 try{closeSync(fd)}catch(e){errors.push(e)}if(errors.length)throw new AggregateError(errors,'Bounded log flush/close failed');
}
function acceptLog(chunk,stream){
 try{
  if(stream==='stdout')stdoutObserved+=chunk.length;else stderrObserved+=chunk.length;
  const state=logSink.append(chunk);receipt.logCapture={...state,stdoutObserved,stderrObserved};
  if(state.overflowed&&!logProblem){logProblem=new Error('CPU driver output exceeded the 8 MiB capture limit');failure('log-overflow',logProblem)}
 }catch(e){logProblem??=e;receipt.logCapture={...logSink.snapshot(),stdoutObserved,stderrObserved};failure('log-write',e)}
}
async function stopOwned(){
 if(!child)return;
 let problem,last;
 if(child.pid!==undefined&&!rootRow)problem=new Error('Fresh child root identity was not captured; no numerical actor authority');
 for(let attempt=0;attempt<3;attempt++){
  try{const sampleResult=sample();last=sampleResult.state;try{noteSecurity(sampleResult.rows)}catch(e){problem??=e}}catch(e){problem??=e;last=undefined}
  const signal=attempt<2?'SIGTERM':'SIGKILL';
  for(const row of last?.eligible??[]){if(!rootLive())break;try{process.kill(row.pid,signal)}catch(e){if(e.code!=='ESRCH')problem??=e}}
  if(rootLive())try{child.kill(signal)}catch(e){if(e.code!=='ESRCH')problem??=e}
  if(childClosed&&last&&last.remaining.length===0&&last.unresolved.length===0&&last.unknownGroup.length===0)break;
  await delay(attempt<2?500:250);
 }
 if(closePromise){
  let timer;try{const terminal=await Promise.race([closePromise,new Promise(resolve=>{timer=setTimeout(()=>resolve(null),5000)})]);if(terminal){childTerminal=terminal;receipt.childTerminal=terminal}else problem??=new Error('Owned driver close timed out')}finally{clearTimeout(timer)}
 }else problem??=new Error('Owned driver close observer missing');
 try{
  const drainStarted=performance.now();
  last=childClosed?await waitForBuildProcessDrain({sample(){const current=sample();if(noteSecurity(current.rows).length)throw Error('A new SecurityAgent process appeared during passive process drain');return current.state},delay,timeoutMs:65000,pollMs:100}):sample().state;
  receipt.passiveProcessDrain={timeoutMs:65000,pollMs:100,elapsedMs:performance.now()-drainStarted,rootClosedBeforeDrain:childClosed,signalsFromHistory:0};
  receipt.remaining=last.remaining;receipt.unresolved=last.unresolved;receipt.unknownGroup=last.unknownGroup;
  assert.equal(last.remaining.length+last.unresolved.length+last.unknownGroup.length,0,'Observed actors remain or lack live custody');
 }catch(e){problem??=e}
 if(problem)throw problem;
}
function removeTemporary(processesStopped){
 if(!tmpCreated){guardRoot();assert.throws(()=>lstatSync(owner.phaseTmp),{code:'ENOENT'});return{removed:true,notCreated:true}}
 if(!tmpIdentity)return{removed:false,reason:'Created temporary root identity unavailable; preserved'};
 if(!processesStopped)return{removed:false,reason:'Process cleanup incomplete; preserved temporary contents'};
 guardRoot();assert.equal(realpathSync(owner.phaseTmp),owner.phaseTmp);assert.deepEqual(four(lstatSync(owner.phaseTmp,{bigint:true})),tmpIdentity);if(tmpFd!==undefined)assert.deepEqual(four(fstatSync(tmpFd,{bigint:true})),tmpIdentity);
 const rel=rootRelative+'/tmp.noindex';let found=io.names(rel,2,4096);assert.equal(found.complete,true);let names=[...found.names].sort();
 if(names.length===1&&names[0]==='jiti'){
  const path=owner.phaseTmp+'/jiti',s=lstatSync(path,{bigint:true});assert.ok(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===BigInt(process.getuid())&&(Number(s.mode)&0o022)===0);assert.equal(realpathSync(path),path);const id=full(s),empty=io.names(rel+'/jiti',0,4096);assert.equal(empty.complete,true);assert.equal(empty.names.length,0);
  assert.deepEqual(full(lstatSync(path,{bigint:true})),id);assert.deepEqual(four(lstatSync(owner.phaseTmp,{bigint:true})),tmpIdentity);guardRoot();rmdirSync(path);
  found=io.names(rel,0,4096);assert.equal(found.complete,true);names=[...found.names];
 }
 assert.equal(names.length,0,'Unknown temporary contents are preserved');assert.deepEqual(four(lstatSync(owner.phaseTmp,{bigint:true})),tmpIdentity);guardRoot();rmdirSync(owner.phaseTmp);assert.throws(()=>lstatSync(owner.phaseTmp),{code:'ENOENT'});return{removed:true,onlyExactEmptyJitiAllowed:true};
}
async function cleanup(){
 cleanupPromise??=(async()=>{
  const errors=[];try{await stopOwned()}catch(e){errors.push(e);failure('stop-owned',e)}
  try{closeLog()}catch(e){errors.push(e);failure('log-close',e)}
  let final;
  try{final=sample();noteSecurity(final.rows);receipt.remaining=final.state.remaining;receipt.unresolved=final.state.unresolved;receipt.unknownGroup=final.state.unknownGroup;receipt.unownedTmpMarkers=final.rows.filter(row=>!custody.matchesCaptured(row)&&row.command.includes(owner.phaseTmp));receipt.finalCensusPassed=true}catch(e){errors.push(e);failure('final-census',e);receipt.finalCensusPassed=false}
  receipt.childClosed=child?childClosed:true;receipt.observed=custody.observed();
  receipt.processCleanupPassed=receipt.childClosed&&errors.length===0&&receipt.finalCensusPassed&&receipt.remaining.length===0&&receipt.unresolved.length===0&&receipt.unknownGroup.length===0&&receipt.unownedTmpMarkers.length===0;
  try{receipt.tmpCleanup=removeTemporary(receipt.processCleanupPassed);if(!receipt.tmpCleanup.removed)throw Error(receipt.tmpCleanup.reason??'Temporary root not removed')}catch(e){errors.push(e);failure('temporary-cleanup',e);receipt.tmpCleanup??={removed:false,error:errorText(e)}}
  if(tmpFd!==undefined){try{closeSync(tmpFd)}catch(e){errors.push(e);failure('temporary-fd-close',e)}tmpFd=undefined}
  receipt.cleanupPassed=receipt.processCleanupPassed&&receipt.tmpCleanup.removed&&errors.length===0;receipt.cleanupFinishedAt=new Date().toISOString();
  if(errors.length)throw new AggregateError(errors,'Owned CPU build cleanup failed');return receipt;
 })();return cleanupPromise;
}
for(const signal of ['SIGINT','SIGTERM']){const handler=()=>{interrupted=true;failure('signal',new Error('Received '+signal))};signalHandlers.push([signal,handler]);process.on(signal,handler)}
try{
 const initial=census();preexistingSecurity=new Set(initial.filter(row=>/\/SecurityAgent(?:\s|$)/u.test(row.command)).map(processKey));securityReady=true;receipt.securityBaselineRecorded=true;
 guardRoot();assert.ok(!interrupted);assert.throws(()=>lstatSync(owner.phaseTmp),{code:'ENOENT'});mkdirSync(owner.phaseTmp,{mode:0o700});tmpCreated=true;
 const tmp=lstatSync(owner.phaseTmp,{bigint:true});assert.ok(tmp.isDirectory()&&!tmp.isSymbolicLink()&&tmp.uid===BigInt(process.getuid())&&(Number(tmp.mode)&0o777)===0o700);assert.equal(realpathSync(owner.phaseTmp),owner.phaseTmp);tmpIdentity=four(tmp);receipt.tmp={path:owner.phaseTmp,identity:tmpIdentity};tmpFd=openSync(owner.phaseTmp,constants.O_RDONLY|constants.O_DIRECTORY|constants.O_NOFOLLOW);assert.deepEqual(four(fstatSync(tmpFd,{bigint:true})),tmpIdentity);
 logFd=openSync(join(ownedRoot,'driver.log'),'wx',0o600);logIdentity=four(fstatSync(logFd,{bigint:true}));assert.equal(Number(logIdentity.mode)&0o777,0o600);
 logEpoch=full(fstatSync(logFd,{bigint:true}));
 logSink=createBoundedBuildLog({maxBytes:8*1024*1024,write(prefix){
  assert.ok(logFd!==undefined,'Log closed before stream drain');guardRoot();assert.deepEqual(full(fstatSync(logFd,{bigint:true})),logEpoch);assert.deepEqual(full(lstatSync(join(ownedRoot,'driver.log'),{bigint:true})),logEpoch);assert.equal(lstatSync(join(ownedRoot,'driver.log'),{bigint:true}).nlink,1n);
  writeFileSync(logFd,prefix);logEpoch=full(fstatSync(logFd,{bigint:true}));assert.deepEqual(full(lstatSync(join(ownedRoot,'driver.log'),{bigint:true})),logEpoch);
 }});

 const env={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',TOCKTEAM_CPU_BUILD_OWNER_PIN:pinText,TMPDIR:owner.phaseTmp,TMP:owner.phaseTmp,TEMP:owner.phaseTmp};
 assert.ok(!interrupted);
 child=spawn(nodePath,[driver.path],{cwd:repo,env,detached:true,shell:false,stdio:['ignore','pipe','pipe','ipc']});
 let closeResolve,readyResolve,readyReject,readyTimer;
 closePromise=new Promise(resolve=>{closeResolve=resolve});
 const readyPromise=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject});readyPromise.catch(()=>{});
 child.once('error',e=>{spawnError=e;readyReject(e)});child.once('close',(code,signal)=>{childClosed=true;childTerminal={code,signal};closeResolve(childTerminal);readyReject(new Error('Driver closed before start acknowledgement'))});
 child.once('message',value=>{try{assert.deepEqual(Object.keys(value).sort(),['kind','nonce','pid']);assert.equal(value.kind,'cpu-build-ready');assert.equal(value.nonce,owner.nonce);assert.equal(value.pid,child.pid);readyResolve(value)}catch(e){readyReject(e)}});
 child.stdout.on('data',chunk=>acceptLog(chunk,'stdout'));child.stderr.on('data',chunk=>acceptLog(chunk,'stderr'));
 child.stdout.on('error',e=>{logProblem??=e;failure('stdout-read',e)});child.stderr.on('error',e=>{logProblem??=e;failure('stderr-read',e)});
 for(let attempt=0;attempt<80&&!rootRow&&!childClosed;attempt++){
  const rows=census();noteSecurity(rows);rootRow=rows.find(row=>row.pid===child.pid&&row.parent===process.pid&&row.group===child.pid&&row.uid===process.getuid()&&row.birth);
  if(!rootRow)await delay(50);
 }
 assert.ok(rootRow,'Fresh owned driver PID/birth/group required before start');custody.pinRoot(rootRow);receipt.root=rootRow;receipt.launched=saveRecord('launched.json',{head:expectedHead,nonce:owner.nonce,root:rootRow,driver,tmp:receipt.tmp,startedAt});
 receipt.terminal=await superviseCpuBuild({inspect,stop:cleanup,cleanup,intervalMs:200,async run(){
  try{await Promise.race([readyPromise,new Promise((_,reject)=>{readyTimer=setTimeout(()=>reject(new Error('Driver ready acknowledgement timed out')),5000)})])}finally{clearTimeout(readyTimer)}
  inspect();assert.ok(rootLive());await new Promise((resolve,reject)=>child.send({kind:'start-cpu-build',nonce:owner.nonce,parentPid:process.pid,pid:child.pid},e=>e?reject(e):resolve()));receipt.startSent=true;
  return await closePromise;
 }});
 assert.equal(receipt.terminal.code,0);assert.equal(receipt.terminal.signal,null);assert.equal(spawnError,undefined);
}catch(e){failure('phase',e);receipt.error=errorText(e)}
finally{
 try{await cleanup()}catch(e){failure('cleanup',e)}
 try{inspect();receipt.terminalInspectionPassed=true}catch(e){failure('terminal-inspection',e);receipt.terminalInspectionPassed=false}
 for(const [signal,handler]of signalHandlers)process.removeListener(signal,handler);
 try{
  const current=checkedFile(nodePath,121911744,false);assert.equal(current.sha256,runtimeBefore.sha256);assert.deepEqual(current.identity,runtimeBefore.identity);guardRoot();receipt.runtimeStable=true;
  if(receipt.childTerminal?.code===0&&!receipt.childTerminal.signal&&receipt.cleanupPassed&&receipt.terminalInspectionPassed&&failures.length===0){
   const path=join(ownedRoot,'driver-result.json'),raw=checkedFile(path,65536),record=JSON.parse(raw.content.toString('utf8'));assert.equal(record.schema,'launcher-reviewed-cpu-build-driver/v1');assert.equal(record.head,expectedHead);assert.equal(record.nonce,owner.nonce);assert.equal(record.complete,true);assert.equal(record.builderReturned,true);assert.equal(record.stageBefore.tree.postReadVerified,true);assert.equal(record.stageAfter.tree.postReadVerified,true);assert.equal(record.inputsBefore.files,3117);
   for(const name of ['beforeReceipt','outputManifest']){const pin=record[name];assert.equal(pin.path,join(ownedRoot,name==='beforeReceipt'?'before.json':'outputs.json'));check(pin)}
   receipt.driverResult={path,bytes:raw.bytes,sha256:raw.sha256,identity:raw.identity};receipt.driverComplete=true;receipt.outputManifest=record.outputManifest;
  }
  const logPath=join(ownedRoot,'driver.log');if(logIdentity){const log=checkedFile(logPath,8*1024*1024,false);assert.deepEqual(four(lstatSync(logPath,{bigint:true})),logIdentity);receipt.log={path:logPath,bytes:log.bytes,sha256:log.sha256,identity:log.identity};receipt.logCapture={...logSink.snapshot(),stdoutObserved,stderrObserved};assert.ok(log.bytes<=receipt.logCapture.reservedBytes);if(!logProblem)assert.equal(log.bytes,receipt.logCapture.writtenBytes)}
 }catch(e){failure('result-binding',e)}
 try{inspect();receipt.finalBindingInspectionPassed=true}catch(e){failure('binding-terminal-inspection',e);receipt.finalBindingInspectionPassed=false}
 receipt.publication='Provisional Until Root Observes Tool Exit 0 and Binds SHA and Full7';
 receipt.failures=failures;receipt.complete=receipt.driverComplete===true&&receipt.cleanupPassed===true&&receipt.terminalInspectionPassed===true&&receipt.runtimeStable===true&&receipt.finalBindingInspectionPassed===true&&!receipt.failureOverflow&&!logProblem&&failures.length===0;receipt.finishedAt=new Date().toISOString();
 let resultPin;
 try{resultPin=saveRecord('supervisor-result.json',receipt)}catch(e){failure('result-save',e);console.log(JSON.stringify({event:'cpu-supervisor-result-save-failed',complete:false,error:errorText(e)}))}
 if(resultPin){
  try{inspect()}catch(e){failure('post-publication-inspection',e);console.log(JSON.stringify({event:'cpu-supervisor-post-publication-inspection-failed',complete:false,publishedProvisionalResult:resultPin,error:errorText(e)}))}
  console.log(JSON.stringify({event:'cpu-supervisor-terminal',complete:receipt.complete&&failures.length===0,result:resultPin,failures,cleanupPassed:receipt.cleanupPassed??false,root:ownedRoot}));
 }
}
if(!receipt.complete||failures.length)process.exitCode=1;
