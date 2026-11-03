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
const PORTS=['stat','names','readLink']
const MAXIMA={maxTotalPortCalls:2000000,deadlineMs:60000,maxOriginalGuardCalls:20000,maxRowsJsonBytes:4194304,maxEntriesPerRoot:300000,maxMetadataBytesPerRoot:4194304,maxPortCallsPerRoot:1000000}
const COMPONENTS={
 inputs:['launcher-package-tool-payload-root-inputs-candidate-01.json',8805,'da858e545bdfe99f5520c3ee907fc758c1ecbb4c1a96892b2d168036cc3458ec'],
 inputRootCheck:['launcher-package-tool-payload-root-inputs-root-check-01.json',14929,'5cb8e663e0cb05336b52e01c68d39da1c43f7ad216387c7d33fc68620261443d'],
 plan:['launcher-package-tool-namespace-plan-01.mjs',13869,'50d815b7dd92465a7ee95456ec6d076d5e0cd09ae23f3d70596b931e17acafb7'],
 namespace:['launcher-package-namespace-summary-01.mjs',9268,'2e1ea1f53f45c1ae37ed0eea73fb3ca84d86b05680998c429e875a83740e6964'],
 ports:['launcher-build-tree-node-ports-01.mjs',7904,'1897c4bea813bfeb389de720cad2d87a9211d2e6192490b405f859258c02a206'],
}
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
function pinShape(value){
 const p=keys(value,['name','path','bytes','sha256','identity'],'source pin')
 assert.equal(typeof p.path,'string');assert.equal(dirname(p.path),WORK);assert.equal(basename(p.path),p.name)
 integer(p.bytes,1,65536,'source pin byte cap');assert.match(p.sha256,/^[a-f0-9]{64}$/)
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
function checkPin(p){
 const folder=workIdentity()
 assert.equal(realpathSync(p.path),p.path)
 const s=lstatSync(p.path,{bigint:true})
 assert.ok(s.isFile()&&!s.isSymbolicLink()&&s.uid===501n&&(Number(s.mode)&0o022)===0)
 assert.deepEqual(full(s),p.identity,'Source pin identity changed')
 const fd=openSync(p.path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK),errors=[]
 let body
 try{
  assert.deepEqual(full(fstatSync(fd,{bigint:true})),p.identity)
  const bytes=Buffer.alloc(p.bytes+1);let used=0
  while(used<bytes.length){const n=readSync(fd,bytes,used,bytes.length-used,null);if(n===0)break;used+=n}
  assert.equal(used,p.bytes);body=bytes.subarray(0,used);assert.equal(hash(body),p.sha256,'Source pin digest changed')
  assert.deepEqual(full(fstatSync(fd,{bigint:true})),p.identity);assert.deepEqual(full(lstatSync(p.path,{bigint:true})),p.identity)
 }catch(e){errors.push(e)}
 try{closeSync(fd)}catch(e){errors.push(e)}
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

// Only this new, explicitly invoked session can inspect targets. Private fixture
// callbacks substitute target metadata only; work-file authentication stays real.
// A production call still requires a separate frozen reader/caller/launch scope.
export async function runPinnedToolNamespaceCensus(configuration,fixture){
 assert.ok(arguments.length===1||arguments.length===2,'Expected one production argument or two private fixture arguments')
 const fixtureMode=arguments.length===2
 const config=data(configuration)
 keys(config,['inputs','inputRootCheck','plan','namespace','ports','limits'],'configuration')
 const limits=keys(config.limits,Object.keys(MAXIMA),'limits')
 for(const key of Object.keys(MAXIMA))integer(limits[key],1,MAXIMA[key],key)
 const pins=[]
 for(const [key,[name,bytes,sha256]] of Object.entries(COMPONENTS)){
  const p=pinShape(config[key]);assert.equal(p.name,name);assert.equal(p.bytes,bytes);assert.equal(p.sha256,sha256,'Unreviewed component pin')
  pins.push(p)
 }
 // All code is authenticated before any import. The large historical graph is
 // referenced by saved seals only; it is never opened by this session.
 const bodies=pins.map(checkPin),index=JSON.parse(bodies[0].toString()),rootCheck=JSON.parse(bodies[1].toString())
 assert.equal(rootCheck.schema,'launcher-package-tool-payload-root-inputs-root-check/v1')
 assert.deepEqual(rootCheck.index,pins[0]);assert.equal(rootCheck.confirmedCurrentBindingFindings,0)
 for(const key of ['all18ExtraDirectoriesMatchedActualSavedAliasParents','allRootChainIdentitiesMatchedSealedOriginalRecords','allOverlapRootManifestTuplesMatched','toolOnlyIndicesExactComplement'])assert.equal(rootCheck[key],true)
 for(const key of ['actualTargetFilesystemQueried','actualNamespaceOrPayloadQueried','sourceProjectionAdmitted','actualDependencyResolution','sourcePayloadProvenanceAttested','productionClosureAdmitted','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(rootCheck[key],false)
 const productionPin=pinShape(index.productionSource);pins.push(productionPin)
 assert.ok(Array.isArray(index.shards)&&index.shards.length===9)
 const shardPins=index.shards.map(d=>pinShape(d.pin));pins.push(...shardPins)
 assert.equal(new Set(pins.map(p=>p.path)).size,pins.length)
 const productionRoots=JSON.parse(checkPin(productionPin).toString()),shards=shardPins.map(p=>JSON.parse(checkPin(p).toString()))
 const {prepareToolNamespacePlan}=await import(pathToFileURL(config.plan.path).href)
 const {captureNamespaceSummary}=await import(pathToFileURL(config.namespace.path).href)
 const {createNodeInventoryPorts}=await import(pathToFileURL(config.ports.path).href)
 for(const p of pins)checkPin(p)
 const plan=prepareToolNamespacePlan({index,shards,productionRoots})
 assert.deepEqual(plan.totals,{builderRoots:262,productionOverlapRoots:17,roots:245,originalDirectories:762})
 const originalDirectories=plan.originalDirectories,plans=plan.plans
 const parentPaths=new Set(plans.flatMap(p=>p.parentDirectories.map(d=>d.path)))
 assert.equal(parentPaths.size,517)
 let io
 if(fixtureMode){
  io=keys(fixture,['identity','capture','ports','clock'],'private fixture')
  for(const key of Object.keys(io))functionRef(io[key])
 }else{
  assert.equal(process.execPath,REPO+'/.stage/node-runtime/bin/node');assert.equal(process.version,'v24.20.0')
  assert.equal(process.versions.modules,'137');assert.equal(process.versions.v8,'13.6.233.17-node.53')
  assert.equal(process.platform,'darwin');assert.equal(process.arch,'arm64');assert.equal(process.getuid(),501);assert.equal(process.cwd(),REPO)
  assert.equal(process.env.NODE_OPTIONS,undefined);assert.equal(process.env.NODE_PATH,undefined)
  io={identity:originalIdentity,capture:captureNamespaceSummary,ports:createNodeInventoryPorts,clock:()=>performance.now()}
 }
 let failed=false,failure,portCalls=0,originalGuardCalls=0,rowsJsonBytes=2,last,started,elapsedMs=0
 function sticky(fn){
  if(failed)throw failure
  try{return fn()}catch(e){if(!failed){failed=true;failure=e}throw failure}
 }
 function time(){
  const now=synchronous(Reflect.apply(io.clock,io,[]))
  assert.ok(typeof now==='number'&&Number.isFinite(now)&&now>=0,'Invalid namespace clock')
  if(last!==undefined)assert.ok(now>=last,'Namespace clock moved backwards')
  last=now
  if(started===undefined)started=now
  elapsedMs=now-started
  assert.ok(elapsedMs<=limits.deadlineMs,'Tool namespace deadline exceeded')
 }
 function call(fn,receiver,args){time();const v=synchronous(Reflect.apply(fn,receiver,args));time();return v}
 function guard(path,expected){
  time();assert.ok(originalGuardCalls<limits.maxOriginalGuardCalls,'Original identity guard calls exceed their cap');originalGuardCalls++
  const seen=call(io.identity,io,[path]);assert.deepEqual(data(seen),expected,'Original source identity changed: '+path)
 }
 function checkSources(){time();for(const p of pins)checkPin(p);time()}
 function guardAll(){
  for(const d of originalDirectories)guard(d.path,d.identity)
  for(const p of plans)guard(p.manifest.path,p.manifest.identity)
  checkSources()
 }
 function guardPlan(p){
  for(const d of p.parentDirectories)guard(d.path,d.identity)
  guard(p.sourcePackageRoot,p.identity);guard(p.manifest.path,p.manifest.identity)
 }
 const rows=[],rowDigest=createHash('sha256');rowDigest.update('[')
 const totals={roots:245,entries:0,files:0,directories:0,symlinks:0,logicalFileBytes:0,maxFileBytes:0,metadataBytesPerPassSum:0,legacyCaptureRecordsJsonBytesSum:0,maxLegacyCaptureRecordsJsonBytes:0,portCalls:0,originalDirectories:762,rootManifests:245}
 sticky(()=>{
  time();guardAll()
  for(const p of plans){
   guardPlan(p)
   const original=call(io.ports,io,[p.sourceBase]);assert.ok(original&&typeof original==='object'&&!types.isProxy(original))
   const wrapped={},before=portCalls
   for(const key of PORTS){
    const fn=functionRef(original[key])
    wrapped[key]=(...args)=>sticky(()=>{
     time();assert.ok(portCalls<limits.maxTotalPortCalls,'Aggregate namespace port calls exceed their cap');portCalls++
     return call(fn,original,args)
    })
   }
   Object.freeze(wrapped)
   const options={root:p.root,uid:501,expectedRootIdentity:p.identity,maxEntries:limits.maxEntriesPerRoot,maxMetadataBytes:limits.maxMetadataBytesPerRoot,maxPortCalls:limits.maxPortCallsPerRoot}
   const observed=data(call(io.capture,io,[wrapped,options]))
   for(const key of ['snapshotComplete','rawLiteralLinksOnly','noTotalHeapBoundClaim'])assert.equal(observed[key],true)
   for(const key of ['atomicSnapshot','contentHashed','toolExecutionAdmitted'])assert.equal(observed[key],false)
   assert.equal(observed.passes,2);assert.deepEqual(observed.rootIdentity,p.identity)
   assert.match(observed.metadataSha256,/^[a-f0-9]{64}$/)
   integer(observed.metadataBytes,1,limits.maxMetadataBytesPerRoot,'metadata bytes per pass')
   integer(observed.legacyCaptureRecordsJsonBytes,2,Number.MAX_SAFE_INTEGER,'legacy encoded width')
   integer(observed.portCalls,1,limits.maxPortCallsPerRoot,'root port calls')
   integer(observed.perPassPortCalls,1,limits.maxPortCallsPerRoot,'per-pass port calls')
   assert.equal(observed.portCalls,observed.perPassPortCalls*2);assert.equal(observed.portCalls,portCalls-before)
   const c=observed.counts
   for(const key of ['entries','files','directories','symlinks','fileBytes','maxFileBytes'])integer(c[key],0,Number.MAX_SAFE_INTEGER,'namespace '+key)
   assert.ok(c.entries>=1&&c.entries<=limits.maxEntriesPerRoot&&c.directories>=1)
   assert.equal(c.entries,c.files+c.directories+c.symlinks);assert.ok(c.maxFileBytes<=c.fileBytes&&c.fileBytes<=1024**4)
   const row={sourceNodeIndex:p.sourceNodeIndex,namespace:{metadataSha256:observed.metadataSha256,metadataBytesPerPass:observed.metadataBytes,legacyCaptureRecordsJsonBytes:observed.legacyCaptureRecordsJsonBytes,entries:c.entries,files:c.files,directories:c.directories,symlinks:c.symlinks,logicalFileBytes:c.fileBytes,maxFileBytes:c.maxFileBytes,perPassPortCalls:observed.perPassPortCalls,totalPortCalls:observed.portCalls}}
   const encoded=JSON.stringify(row),bytes=Buffer.byteLength(encoded)
   assert.ok(bytes<=65536,'Namespace row exceeds its cap')
   rowsJsonBytes+=bytes+(rows.length?1:0);assert.ok(rowsJsonBytes<=limits.maxRowsJsonBytes,'Namespace rows exceed their encoded byte cap')
   if(rows.length)rowDigest.update(',');rowDigest.update(encoded);rows.push(freeze(row))
   totals.entries+=c.entries;totals.files+=c.files;totals.directories+=c.directories;totals.symlinks+=c.symlinks;totals.logicalFileBytes+=c.fileBytes;totals.maxFileBytes=Math.max(totals.maxFileBytes,c.maxFileBytes)
   totals.metadataBytesPerPassSum+=observed.metadataBytes;totals.legacyCaptureRecordsJsonBytesSum+=observed.legacyCaptureRecordsJsonBytes;totals.maxLegacyCaptureRecordsJsonBytes=Math.max(totals.maxLegacyCaptureRecordsJsonBytes,observed.legacyCaptureRecordsJsonBytes)
   guardPlan(p)
  }
  guardAll();assert.equal(rows.length,245)
  totals.portCalls=portCalls
  for(const value of Object.values(totals))integer(value,0,Number.MAX_SAFE_INTEGER,'aggregate count')
 })
 rowDigest.update(']')
 const rowsSha256=rowDigest.digest('hex')
 freeze(rows);freeze(totals)
 function snapshot(){return Object.freeze({failed,elapsedMs,portCalls,originalGuardCalls,rowsJsonBytes})}
 function guardOriginals(){return sticky(()=>{guardAll();return snapshot()})}
 return Object.freeze({rows,totals,rowsSha256,perRootPasses:2,originalDirectoriesVerified:762,originalParentDirectoriesVerified:517,originalRootAndManifestIdentitiesVerified:245,fixtureMode,atomicSnapshot:false,contentHashed:false,manifestPayloadRehashed:false,rawLiteralLinksOnly:true,noTotalHeapBoundClaim:true,sourcePayloadProvenanceAttested:false,sourceProjectionAdmitted:false,actualDependencyResolution:false,productionClosureAdmitted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false,snapshot,guardOriginals})
}
