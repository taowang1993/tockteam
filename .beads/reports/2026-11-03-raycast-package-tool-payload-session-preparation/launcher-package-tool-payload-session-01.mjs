import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { constants, closeSync, fstatSync, lstatSync, openSync, readSync, realpathSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { pathToFileURL } from 'node:url'
import { types } from 'node:util'

const WORK='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const REPO='/Users/taowang/projects/tockteam'
const PREFIX=REPO+'/node_modules/.pnpm'
const FIELDS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const PORTS=['stat','names','readLink','hashFile']
const PARSER_DIRECTORY=REPO+'/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse'
const MAXIMA={"maxTotalPortCalls":2000000,"maxHashBytes":137954692,"deadlineMs":60000,"maxOriginalGuardCalls":20000,"maxCapturedIdentityPostcheckCalls":20000,"maxRecordsJsonBytes":4194304}
const COMPONENTS={"inputs":["launcher-package-tool-payload-root-inputs-candidate-01.json",8805,"da858e545bdfe99f5520c3ee907fc758c1ecbb4c1a96892b2d168036cc3458ec"],"inputRootCheck":["launcher-package-tool-payload-root-inputs-root-check-01.json",14929,"5cb8e663e0cb05336b52e01c68d39da1c43f7ad216387c7d33fc68620261443d"],"namespaceObservation":["launcher-package-tool-namespace-candidate-01.json",91997,"ad2e8d08df9866521060ce4f03ae6017e1eb613349711ab4ea321178bad47674"],"namespaceBinding":["launcher-package-tool-namespace-terminal-binding-01.json",7511,"2d88be5aadffb9e003a7c6abd6441acfefabad37caed7e747c4414e4e90b2287"],"plan":["launcher-package-tool-payload-plan-01.mjs",8231,"9e95bb0478c5e2a30ed774a4a3cab1072b40e5f8d38f600a977ed2883c77ee0d"],"namespacePlan":["launcher-package-tool-namespace-plan-01.mjs",13869,"50d815b7dd92465a7ee95456ec6d076d5e0cd09ae23f3d70596b931e17acafb7"],"capture":["launcher-package-tool-payload-capture-01.mjs",9623,"081bf4a95ca85006fabf8584beac9e485292cebe8c9c6be286aa1d3d479b9f5f"],"tree":["launcher-package-capture-tree-01.mjs",7180,"ff65833d3970e2cef03147e05c0aefa493000da937e637c84f060100ed34ab0d"],"verifier":["launcher-package-tree-verifier-01.mjs",14360,"8cf7c7982d63b2bb766073691fe100750282cd1c689d5ddb8b9f177b4e99b4c2"],"ports":["launcher-build-tree-node-ports-01.mjs",7904,"1897c4bea813bfeb389de720cad2d87a9211d2e6192490b405f859258c02a206"],"parserLoader":["launcher-build-json-parser-loader-01.mjs",2672,"f6b2a7ee885a343d26f8adef36fec379e18f3a78575af2303cde3bcdef8f37df"],"projector":["launcher-build-inventory-projector-01.mjs",11023,"3ee6a4c6ba4aa8d401e2a0055513097ad487c101d7175cb7364c01390f6a13b8"],"sealed":["launcher-build-sealed-json-array-01.mjs",4997,"36f38faab34e9933f8d2d2cc0ddc1741ff6f8c463e248ba2883c051ef3e2917b"]}
const PARSER_COMPONENTS=[["package.json","/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/package.json",551,"fd84a394475582d3aca1da89b9d2dbb193ba7952da9f8c01a5a5474505185a29"],["jsonparse.js","/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/jsonparse.js",15570,"8fee0da896c802ccc73d8f0db740625ad0dd6b403a7bc5c86f4afdd17ba8941e"]]
const full=s=>Object.fromEntries(FIELDS.map(k=>[k,String(s[k])]))
const hash=b=>createHash('sha256').update(b).digest('hex')
function keys(value,wanted,label){
 assert.ok(value!==null&&typeof value==='object'&&!Array.isArray(value)&&!types.isProxy(value),'Invalid '+label)
 assert.ok([Object.prototype,null].includes(Object.getPrototypeOf(value)),'Invalid '+label+' prototype')
 const ds=Object.getOwnPropertyDescriptors(value),ks=Reflect.ownKeys(ds)
 assert.deepEqual(ks.slice().sort(),wanted.slice().sort(),'Unexpected '+label+' keys')
 for(const key of ks)assert.ok(Object.hasOwn(ds[key],'value'),'Accessors are not accepted')
 return Object.fromEntries(ks.map(k=>[k,ds[k].value]))
}
function data(value,depth=0){
 assert.ok(depth<=32,'Data nesting exceeds its cap')
 if(value===null||typeof value==='string'||typeof value==='boolean')return value
 if(typeof value==='number'){assert.ok(Number.isFinite(value));return value}
 assert.ok(value!==null&&typeof value==='object'&&!types.isProxy(value),'Expected native data')
 const ds=Object.getOwnPropertyDescriptors(value),ks=Reflect.ownKeys(ds)
 assert.ok(ks.every(k=>typeof k==='string'),'Symbol data keys are not accepted')
 if(Array.isArray(value)){
  assert.equal(Object.getPrototypeOf(value),Array.prototype)
  const n=ds.length.value;assert.ok(Number.isSafeInteger(n)&&n>=0&&n<=10000)
  assert.equal(ks.length,n+1,'Sparse or extended array')
  return Array.from({length:n},(_,i)=>{const d=ds[String(i)];assert.ok(d&&Object.hasOwn(d,'value'),'Array accessor or hole');return data(d.value,depth+1)})
 }
 assert.ok([Object.prototype,null].includes(Object.getPrototypeOf(value)),'Expected plain data')
 const out={}
 for(const k of ks){const d=ds[k];assert.ok(Object.hasOwn(d,'value'),'Data accessor');Object.defineProperty(out,k,{value:data(d.value,depth+1),enumerable:true,writable:true,configurable:true})}
 return out
}
function freeze(value){
 if(value&&typeof value==='object'){for(const child of Object.values(value))freeze(child);Object.freeze(value)}
 return value
}
function integer(value,min,max,label){assert.ok(Number.isSafeInteger(value)&&value>=min&&value<=max,'Invalid '+label);return value}
function pinShape(value,large=false,parser=false){
 const p=keys(value,['name','path','bytes','sha256','identity'],'source pin')
 assert.equal(typeof p.path,'string');assert.equal(dirname(p.path),parser?PARSER_DIRECTORY:WORK);assert.equal(basename(p.path),p.name)
 integer(p.bytes,1,large?4194304:65536,'source pin byte cap');assert.match(p.sha256,/^[a-f0-9]{64}$/)
 p.identity=keys(p.identity,FIELDS,'source pin identity')
 for(const k of FIELDS)assert.ok(typeof p.identity[k]==='string'&&/^-?(0|[1-9][0-9]*)$/.test(p.identity[k]))
 assert.equal(p.identity.size,String(p.bytes));return p
}
function workIdentity(){
 assert.equal(realpathSync(WORK),WORK)
 const s=lstatSync(WORK,{bigint:true})
 assert.ok(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===501n&&(Number(s.mode)&0o022)===0)
 return Object.fromEntries(['dev','ino','uid','mode'].map(k=>[k,String(s[k])]))
}
function checkPin(p,retain=true){
 const folder=workIdentity()
 if(p.bytes>65536){assert.equal(p.name,'launcher-package-tool-namespace-candidate-01.json');assert.equal(p.bytes,91997);assert.equal(retain,false)}
 assert.equal(realpathSync(p.path),p.path)
 const stat=lstatSync(p.path,{bigint:true})
 assert.ok(stat.isFile()&&!stat.isSymbolicLink()&&stat.uid===501n&&(Number(stat.mode)&0o022)===0)
 assert.deepEqual(full(stat),p.identity,'Source pin identity changed')
 const fd=openSync(p.path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK),errors=[]
 let body
 try{
  assert.deepEqual(full(fstatSync(fd,{bigint:true})),p.identity)
  const bytes=Buffer.alloc(retain?p.bytes+1:65536),digest=createHash('sha256');let used=0
  while(true){
   const offset=retain?used:0,available=Math.min(bytes.length-offset,p.bytes+1-used)
   assert.ok(available>0)
   const n=readSync(fd,bytes,offset,available,null)
   if(n===0)break
   used+=n;assert.ok(used<=p.bytes,'Source exceeds its pinned byte count')
   digest.update(bytes.subarray(offset,offset+n))
  }
  assert.equal(used,p.bytes);assert.equal(digest.digest('hex'),p.sha256,'Source pin digest changed')
  if(retain)body=bytes.subarray(0,used)
  assert.deepEqual(full(fstatSync(fd,{bigint:true})),p.identity);assert.deepEqual(full(lstatSync(p.path,{bigint:true})),p.identity)
 }catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length===1)throw errors[0]
 if(errors.length>1)throw new AggregateError(errors,'Source authentication and close failed',{cause:errors[0]})
 assert.deepEqual(workIdentity(),folder)
 return body
}
function synchronous(value){
 if(types.isPromise(value)){Promise.prototype.then.call(value,undefined,()=>{});throw Error('Tool namespace callbacks must be synchronous')}
 if(value!==null&&(typeof value==='object'||typeof value==='function'))assert.ok(!types.isProxy(value)&&!('then' in value),'Tool namespace callbacks must be synchronous')
 return value
}
function functionRef(value){assert.equal(typeof value,'function');assert.ok(!types.isAsyncFunction(value),'Tool namespace callbacks must be synchronous');return value}
function originalIdentity(path){
 assert.ok(path===PREFIX||path.startsWith(PREFIX+'/'))
 assert.equal(realpathSync(path),path)
 const s=lstatSync(path,{bigint:true}),mode=Number(s.mode)
 assert.ok(!s.isSymbolicLink()&&s.uid===501n&&(mode&0o022)===0&&(s.isDirectory()||s.isFile()))
 return full(s)
}


// One production argument uses the fixed real providers. The second argument
// is reserved for private trusted fixtures; saved-file authentication stays real.
// A fresh complete first-party caller/entry review is required before real I/O.
export async function runPinnedToolPayloadCapture(configuration,fixture){
 assert.ok(arguments.length===1||arguments.length===2,'Expected one production argument or two private fixture arguments')
 const fixtureMode=arguments.length===2
 const config=data(configuration)
 keys(config,[...Object.keys(COMPONENTS),'parserPins','limits'],'configuration')
 const limits=keys(config.limits,Object.keys(MAXIMA),'limits')
 for(const key of Object.keys(MAXIMA))integer(limits[key],key==='maxHashBytes'?0:1,MAXIMA[key],key)
 const pins=[],bodies=new Map()
 for(const [key,[name,bytes,sha256]]of Object.entries(COMPONENTS)){
  const p=pinShape(config[key],key==='namespaceObservation')
  assert.equal(p.name,name);assert.equal(p.bytes,bytes);assert.equal(p.sha256,sha256,'Unreviewed component pin')
  pins.push(p);bodies.set(key,checkPin(p,key!=='namespaceObservation'))
 }
 assert.ok(Array.isArray(config.parserPins)&&config.parserPins.length===2)
 for(const [i,[name,path,bytes,sha256]]of PARSER_COMPONENTS.entries()){
  const p=pinShape(config.parserPins[i],false,true)
  assert.equal(p.name,name);assert.equal(p.path,path);assert.equal(p.bytes,bytes);assert.equal(p.sha256,sha256)
  pins.push(p);checkPin(p)
 }
 const index=JSON.parse(bodies.get('inputs').toString()),rootCheck=JSON.parse(bodies.get('inputRootCheck').toString()),binding=JSON.parse(bodies.get('namespaceBinding').toString())
 assert.equal(rootCheck.schema,'launcher-package-tool-payload-root-inputs-root-check/v1')
 assert.deepEqual(rootCheck.index,config.inputs);assert.equal(rootCheck.confirmedCurrentBindingFindings,0)
 for(const key of ['all18ExtraDirectoriesMatchedActualSavedAliasParents','allRootChainIdentitiesMatchedSealedOriginalRecords','allOverlapRootManifestTuplesMatched','toolOnlyIndicesExactComplement'])assert.equal(rootCheck[key],true)
 for(const key of ['actualTargetFilesystemQueried','actualNamespaceOrPayloadQueried','sourceProjectionAdmitted','actualDependencyResolution','sourcePayloadProvenanceAttested','productionClosureAdmitted','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(rootCheck[key],false)
 const productionPin=pinShape(index.productionSource),shardPins=index.shards.map(d=>pinShape(d.pin))
 assert.equal(shardPins.length,9);pins.push(productionPin,...shardPins)
 assert.equal(pins.length,new Set(pins.map(p=>p.path)).size)
 const productionRoots=JSON.parse(checkPin(productionPin).toString()),shards=shardPins.map(p=>JSON.parse(checkPin(p).toString()))
 assert.equal(binding.schema,'launcher-package-tool-namespace-terminal-binding/v1')
 for(const key of ['finiteNamespaceObservationAccepted','metadataOnly','allThreeActorTerminalsObserved','all245SavedRowsAndCountsDigestBound','callerIndependentAll245RowsMatched','rawTerminalSavedBeforeAssertions','spentDoNotReplay'])assert.equal(binding[key],true)
 for(const key of ['targetPayloadOpenedOrHashed','allInternalCapturedIdentitiesRestatted','atomicSnapshot','sourcePayloadProvenanceAttested','sourceProjectionAdmitted','actualDependencyResolution','productionClosureAdmitted','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(binding[key],false)
 assert.equal(binding.actualToolTerminalStatus,0)
 assert.deepEqual(binding.outputs.find(p=>p.name===config.namespaceObservation.name),config.namespaceObservation)
 const {loadPinnedJsonParser}=await import(pathToFileURL(config.parserLoader.path).href)
 const {readPinnedJsonArray}=await import(pathToFileURL(config.sealed.path).href)
 const {prepareToolPayloadPlan}=await import(pathToFileURL(config.plan.path).href)
 const {createToolPayloadCaptureSession}=await import(pathToFileURL(config.capture.path).href)
 const {createNodeInventoryPorts}=await import(pathToFileURL(config.ports.path).href)
 for(const p of pins)checkPin(p,p.bytes<=65536)
 const Parser=loadPinnedJsonParser(),namespaceRows=[];let control
 function native(value){const encoded=JSON.stringify(value);assert.ok(Buffer.byteLength(encoded)<=65536,'Complete saved metadata row exceeds its bound');const row=JSON.parse(encoded);assert.ok(row&&typeof row==='object'&&!Array.isArray(row));return row}
 const rowSeal=await readPinnedJsonArray({source:config.namespaceObservation,Parser,arrayKey:'rows',expectedCount:245,onRow(v){namespaceRows.push(native(v))}})
 const controlSeal=await readPinnedJsonArray({source:config.namespaceObservation,Parser,arrayKey:'controls',expectedCount:1,onRow(v){assert.equal(control,undefined);control=native(v)}})
 assert.deepEqual(rowSeal,binding.rowSeal);assert.deepEqual(controlSeal,binding.controlSeal)
 assert.equal(control.schema,'launcher-package-tool-namespace-control/v1')
 assert.deepEqual(control.sourceSelection,config.inputs);assert.deepEqual(control.sourceSelectionRootCheck,config.inputRootCheck)
 assert.equal(control.actualWorkerPid,binding.actualWorkerPid)
 for(const [key,value]of Object.entries({captureComplete:true,perRootPasses:2,originalDirectoriesVerified:762,originalParentDirectoriesVerified:517,originalRootAndManifestIdentitiesVerified:245,atomicSnapshot:false,contentHashed:false,manifestPayloadRehashed:false,sourcePayloadProvenanceAttested:false,sourceProjectionAdmitted:false,actualDependencyResolution:false,productionClosureAdmitted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}))assert.equal(control[key],value)
 const plan=prepareToolPayloadPlan({index,shards,productionRoots,namespaceRows})
 assert.equal(plan.namespaceRowsSha256,binding.rowsSha256);assert.equal(plan.namespaceRowsJsonBytes,binding.encodedRowsBytes)
 for(const p of pins)checkPin(p,p.bytes<=65536)
 let io
 if(fixtureMode){io=keys(fixture,['identity','createCaptureSession','ports','clock'],'private fixture');for(const method of Object.values(io))functionRef(method)}
 else{
  assert.equal(process.execPath,REPO+'/.stage/node-runtime/bin/node');assert.equal(process.version,'v24.20.0');assert.equal(process.versions.modules,'137');assert.equal(process.versions.v8,'13.6.233.17-node.53')
  assert.equal(process.platform,'darwin');assert.equal(process.arch,'arm64');assert.equal(process.getuid(),501);assert.equal(process.cwd(),REPO)
  assert.equal(process.argv.length,1);assert.deepEqual(process.execArgv,['--input-type=module'])
  const expected={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'}
  for(const [key,value]of Object.entries(expected))assert.equal(process.env[key],value)
  for(const [key,value]of Object.entries(process.env)){if(key==='__CF_USER_TEXT_ENCODING')assert.equal(value,'0x1F5:0x0:0x52');else assert.ok(Object.hasOwn(expected,key),'Unexpected payload environment field')}
  io={identity:originalIdentity,createCaptureSession:createToolPayloadCaptureSession,ports:createNodeInventoryPorts,clock:()=>performance.now()}
 }
 let failed=false,failure,busy=false,clockActive=false,last,started,elapsedMs=0,portCalls=0,originalGuardCalls=0,capturedIdentityPostcheckCalls=0,encodedRecordsBytes=2
 let captureStats={completedRoots:0,portCalls:0,hashCalls:0,hashBytes:0,failed:false}
 const records=[],rootSummaries=[],portsByIndex=new Map()
 function stop(error){if(!failed){failed=true;failure=error}throw failure}
 function checkFailed(){if(failed)throw failure}
 function gate(fn){checkFailed();try{const value=synchronous(fn());checkFailed();return value}catch(error){return stop(error)}}
 function time(){return gate(()=>{
  let acquired=false
  try{
   assert.equal(clockActive,false,'Tool payload clock is already active');clockActive=true;acquired=true
   const value=synchronous(Reflect.apply(io.clock,io,[]));checkFailed()
   assert.ok(typeof value==='number'&&Number.isFinite(value)&&value>=0,'Invalid tool payload clock')
   if(last!==undefined)assert.ok(value>=last,'Tool payload clock moved backwards')
   last=value;if(started===undefined)started=value;elapsedMs=value-started
   assert.ok(elapsedMs<=limits.deadlineMs,'Tool payload deadline exceeded')
   return value
  }finally{if(acquired)clockActive=false}
 })}
 function call(fn,receiver,args){time();const value=gate(()=>Reflect.apply(fn,receiver,args));time();return value}
 function operate(fn){
  checkFailed();let acquired=false
  try{assert.equal(busy,false,'Tool payload operation is already active');busy=true;acquired=true;const value=fn();checkFailed();return value}
  catch(error){return stop(error)}
  finally{if(acquired)busy=false}
 }
 function sources(){time();for(const p of pins)checkPin(p,p.bytes<=65536);time()}
 function guard(path,expected){
  time();assert.ok(originalGuardCalls<limits.maxOriginalGuardCalls,'Original identity guard calls exceed their cap');originalGuardCalls++
  assert.deepEqual(data(call(io.identity,io,[path])),expected,'Original source identity changed: '+path)
 }
 function guardAll(){
  for(const d of plan.originalDirectories)guard(d.path,d.identity)
  for(const p of plan.plans)guard(p.manifest.path,p.manifest.identity)
  sources()
 }
 function guardPlan(p){
  for(const d of p.parentDirectories)guard(d.path,d.identity)
  guard(p.sourcePackageRoot,p.identity);guard(p.manifest.path,p.manifest.identity)
 }
 function wrapPorts(original){
  const selected=keys(original,PORTS,'target ports'),wrapped={}
  for(const key of PORTS){
   const fn=functionRef(selected[key])
   wrapped[key]=(...args)=>gate(()=>{
    assert.equal(busy,true,'Target port called outside a payload operation')
    time();assert.ok(portCalls<limits.maxTotalPortCalls,'Aggregate payload port calls exceed their cap');portCalls++
    return call(fn,original,args)
   })
  }
  return Object.freeze(wrapped)
 }
 function summary(session,method){
  const value=data(call(method,session,[]));keys(value,['completedRoots','portCalls','hashCalls','hashBytes','failed'],'capture summary')
  for(const key of ['completedRoots','portCalls','hashCalls','hashBytes'])integer(value[key],0,Number.MAX_SAFE_INTEGER,'capture '+key)
  assert.equal(value.failed,false);assert.ok(value.completedRoots<=245&&value.portCalls<=limits.maxTotalPortCalls&&value.hashCalls<=plan.totals.hashCallsPerActor&&value.hashBytes<=limits.maxHashBytes)
  return value
 }
 function recordIdentity(value){
  const id=keys(value,FIELDS,'captured identity')
  for(const key of FIELDS)assert.ok(typeof id[key]==='string'&&id[key].length<=64&&(key.endsWith('Ns')?/^-?(?:0|[1-9][0-9]*)$/:/^(?:0|[1-9][0-9]*)$/).test(id[key]),'Invalid captured identity')
  assert.equal(id.uid,'501');integer(Number(id.mode),0,0xffffffff,'captured mode');integer(Number(id.size),0,Number.MAX_SAFE_INTEGER,'captured size')
  return id
 }
 operate(()=>{
  time();guardAll()
  const session=call(io.createCaptureSession,io,[{uid:501,maxPortCalls:limits.maxTotalPortCalls,maxHashBytes:limits.maxHashBytes,deadlineMs:limits.deadlineMs,now:time}])
  const methods=keys(session,['capture','summary'],'capture session');functionRef(methods.capture);functionRef(methods.summary)
  captureStats=summary(session,methods.summary)
  assert.deepEqual(captureStats,{completedRoots:0,portCalls:0,hashCalls:0,hashBytes:0,failed:false})
  for(const p of plan.plans){
   guardPlan(p)
   const ports=wrapPorts(call(io.ports,io,[p.sourceBase]));portsByIndex.set(p.sourceNodeIndex,ports)
   const before=captureStats,targetBefore=portCalls,captured=data(call(methods.capture,session,[p.request,ports]))
   captureStats=summary(session,methods.summary)
   assert.equal(captured.sourceRootIndex,p.sourceNodeIndex);assert.equal(captured.captureComplete,true)
   for(const key of ['atomicSnapshot','sourcePayloadProvenanceAttested','packageExecutionAdmitted'])assert.equal(captured[key],false)
   assert.deepEqual(captured.namespace,p.request.namespace);assert.match(captured.treeMetadataSha256,/^[a-f0-9]{64}$/)
   assert.ok(Array.isArray(captured.records));assert.equal(captured.records.length,p.request.namespace.entries)
   const seen=new Set();let files=0,directories=0,fileBytes=0,maxFileBytes=0,manifestCount=0
   for(const [index,item]of captured.records.entries()){
    keys(item,['row','identity'],'captured record');const row=item.row,id=recordIdentity(item.identity)
    assert.ok(typeof row.path==='string'&&row.path.length>0&&Buffer.byteLength(row.path)<=4096&&!row.path.includes('\0')&&Buffer.from(row.path).toString()===row.path)
    assert.ok((row.path===p.root||row.path.startsWith(p.root+'/'))&&row.path.split('/').every(c=>c&&c!=='.'&&c!=='..'),'Captured path differs from its root')
    assert.ok(!seen.has(row.path),'Duplicate captured payload path');seen.add(row.path)
    integer(row.mode,0,0xffffffff,'captured row mode');assert.equal(String(row.mode),id.mode);assert.equal(row.mode&0o022,0)
    if(Object.hasOwn(row,'directory')){
     keys(row,['path','directory','mode'],'captured directory row');assert.equal(row.directory,true);assert.equal(row.mode&0o170000,0o040000);directories++
    }else{
     keys(row,['path','bytes','sha256','mode'],'captured file row');assert.equal(row.mode&0o170000,0o100000);integer(row.bytes,0,p.request.namespace.maxFileBytes,'captured file bytes');assert.equal(id.size,String(row.bytes));assert.match(row.sha256,/^[a-f0-9]{64}$/)
     files++;fileBytes+=row.bytes;maxFileBytes=Math.max(maxFileBytes,row.bytes)
    }
    if(index===0){assert.equal(row.path,p.root);assert.equal(row.directory,true);assert.deepEqual(id,p.identity)}
    if(row.path===p.root+'/package.json'){manifestCount++;assert.deepEqual(id,p.manifest.identity);assert.equal(row.bytes,p.manifest.bytes);assert.equal(row.sha256,p.manifest.sha256)}
    const tagged=freeze({sourceRootIndex:p.sourceNodeIndex,row,identity:id}),bytes=Buffer.byteLength(JSON.stringify(tagged));assert.ok(bytes<=65536,'Captured payload record exceeds its row bound')
    encodedRecordsBytes+=bytes+(records.length?1:0);assert.ok(encodedRecordsBytes<=limits.maxRecordsJsonBytes,'Flat payload records exceed their encoded bound');records.push(tagged)
   }
   assert.equal(manifestCount,1);assert.deepEqual({files,directories,fileBytes,maxFileBytes},{files:p.request.namespace.files,directories:p.request.namespace.directories,fileBytes:p.request.namespace.logicalFileBytes,maxFileBytes:p.request.namespace.maxFileBytes})
   assert.equal(captureStats.completedRoots,before.completedRoots+1)
   assert.equal(captureStats.hashCalls-before.hashCalls,2*files);assert.equal(captureStats.hashBytes-before.hashBytes,2*fileBytes)
   assert.equal(captureStats.portCalls-before.portCalls,portCalls-targetBefore);assert.equal(captureStats.portCalls,portCalls)
   const rootSummary={sourceRootIndex:p.sourceNodeIndex,namespace:captured.namespace,treeMetadataSha256:captured.treeMetadataSha256,hashCalls:captureStats.hashCalls-before.hashCalls,hashBytes:captureStats.hashBytes-before.hashBytes,portCalls:captureStats.portCalls-before.portCalls}
   assert.ok(Buffer.byteLength(JSON.stringify(rootSummary))<=65536);rootSummaries.push(freeze(rootSummary))
   guardPlan(p)
  }
  assert.equal(records.length,7529);assert.equal(rootSummaries.length,245);assert.equal(captureStats.completedRoots,245);assert.equal(captureStats.hashCalls,13254);assert.equal(captureStats.hashBytes,137954692)
  guardAll()
 })
 function snapshot(){return Object.freeze({failed:failed||captureStats.failed,elapsedMs,portCalls,capturePortCalls:captureStats.portCalls,hashCalls:captureStats.hashCalls,hashBytes:captureStats.hashBytes,completedRoots:captureStats.completedRoots,originalGuardCalls,capturedIdentityPostcheckCalls,encodedRecordsBytes})}
 function guardOriginals(){return operate(()=>{guardAll();return snapshot()})}
 function guardCapturedIdentities(){return operate(()=>{
  guardAll()
  for(const record of records){
   time();assert.ok(capturedIdentityPostcheckCalls<limits.maxCapturedIdentityPostcheckCalls,'Captured identity postchecks exceed their cap');capturedIdentityPostcheckCalls++
   const ports=portsByIndex.get(record.sourceRootIndex);assert.ok(ports)
   assert.deepEqual(data(ports.stat(record.row.path)),record.identity,'Captured payload identity changed after hashing')
  }
  guardAll();return snapshot()
 })}
 return Object.freeze({records:Object.freeze(records),rootSummaries:Object.freeze(rootSummaries),totals:plan.totals,snapshot,guardOriginals,guardCapturedIdentities,captureComplete:true,fixtureMode,perRootPayloadHashPasses:2,originalDirectoriesVerified:762,originalParentDirectoriesVerified:517,originalRootAndManifestIdentitiesVerified:245,noTotalHeapBoundClaim:true,atomicSnapshot:false,sourcePayloadProvenanceAttested:false,sourceProjectionAdmitted:false,actualDependencyResolution:false,productionClosureAdmitted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false})
}
