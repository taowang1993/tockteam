import assert from 'node:assert/strict'
import test from 'node:test'
import crypto from 'node:crypto'
import fs from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import path from 'node:path'

const WORK='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const PREFIX='/Users/taowang/projects/tockteam/node_modules/.pnpm'
const OLD_GRAPH=WORK+'/launcher-package-builder-declared-graph-candidate-02.json'
const FIELDS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const full=s=>Object.fromEntries(FIELDS.map(k=>[k,String(s[k])]))
const sha=b=>crypto.createHash('sha256').update(b).digest('hex')
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const helperPin={path:WORK+'/saved-menu-snapshot-custody-prepare.mjs',bytes:12476,sha256:'ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b',identity:{dev:'16777234',ino:'521498467',uid:'501',mode:'33188',size:'12476',mtimeNs:'1793488642937336115',ctimeNs:'1793488642937336115'}}
const configPin={path:WORK+'/launcher-package-tool-namespace-session-config-01.json',bytes:2325,sha256:'1c46c69f8366ff65aa31c84ce3a6f3c42f902468f6bc3b4f6db34b3b4ecd9d7d',identity:{dev:'16777234',ino:'521921475',uid:'501',mode:'33152',size:'2325',mtimeNs:'1793709050058319008',ctimeNs:'1793709050058319008'}}
const contractPin={path:WORK+'/launcher-package-tool-namespace-session-contract-01.json',bytes:7802,sha256:'68091438a9c25191cc625de1be1a09262835f4928568b967b5b5c4f2c4c694be',identity:{dev:'16777234',ino:'521921192',uid:'501',mode:'33152',size:'7802',mtimeNs:'1793708747302452215',ctimeNs:'1793708747302452215'}}
const sessionPin={path:WORK+'/launcher-package-tool-namespace-session-01.mjs',bytes:93,sha256:'85a829e0bd98e86a75c60bccafe659c39f523cdd4dcfdd4fdcc7873ba8328fd6',identity:{dev:'16777234',ino:'521921476',uid:'501',mode:'33152',size:'93',mtimeNs:'1793709050062193589',ctimeNs:'1793709050062193589'}}
function rawPinnedFile(pin){
 let fd
 try{
  const before=fs.lstatSync(pin.path,{bigint:true})
  assert.ok(before.isFile()&&!before.isSymbolicLink()&&before.uid===501n&&(Number(before.mode)&0o022)===0)
  assert.deepEqual(full(before),pin.identity)
  fd=fs.openSync(pin.path,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK)
  assert.deepEqual(full(fs.fstatSync(fd,{bigint:true})),pin.identity)
  const b=Buffer.alloc(pin.bytes+1);let used=0,n
  while(used<b.length&&(n=fs.readSync(fd,b,used,b.length-used,null))>0)used+=n
  assert.equal(used,pin.bytes);const content=b.subarray(0,used)
  assert.equal(sha(content),pin.sha256)
  assert.deepEqual(full(fs.fstatSync(fd,{bigint:true})),pin.identity)
  assert.deepEqual(full(fs.lstatSync(pin.path,{bigint:true})),pin.identity)
  return content
 }finally{if(fd!==undefined)fs.closeSync(fd)}
}
function readPinned(pin,checkedFile,parse=false){
 assert.equal(path.dirname(pin.path),WORK)
 assert.ok(Number.isSafeInteger(pin.bytes)&&pin.bytes>0&&pin.bytes<=65536)
 const got=checkedFile(pin.path,65536)
 assert.equal(got.bytes,pin.bytes);assert.equal(got.sha256,pin.sha256);assert.deepEqual(got.identity,pin.identity)
 return parse?JSON.parse(got.content.toString('utf8')):got.content
}
function deepFrozen(value,seen=new Set()){
 if(value===null||typeof value!=='object'||seen.has(value))return
 seen.add(value);assert.equal(Object.isFrozen(value),true)
 for(const child of Object.values(value))deepFrozen(child,seen)
}
function namespaceRow(sourceNodeIndex,summary){
 return {sourceNodeIndex,namespace:{
  metadataSha256:summary.metadataSha256,
  metadataBytesPerPass:summary.metadataBytes,
  legacyCaptureRecordsJsonBytes:summary.legacyCaptureRecordsJsonBytes,
  entries:summary.counts.entries,
  files:summary.counts.files,
  directories:summary.counts.directories,
  symlinks:summary.counts.symlinks,
  logicalFileBytes:summary.counts.fileBytes,
  maxFileBytes:summary.counts.maxFileBytes,
  perPassPortCalls:summary.perPassPortCalls,
  totalPortCalls:summary.portCalls,
 }}
}

test('runs a synthetic census for all 245 tool-only roots through pinned namespace capture',async()=>{
 rawPinnedFile(helperPin)
 const {checkedFile}=await import('./saved-menu-snapshot-custody-prepare.mjs')
 const config=readPinned(configPin,checkedFile,true)
 const contract=readPinned(contractPin,checkedFile,true)
 const sessionBytes=rawPinnedFile(sessionPin)
 assert.equal(contract.export,'runPinnedToolNamespaceCensus')
 assert.deepEqual(contract.configurationKeys,['inputs','inputRootCheck','plan','namespace','ports','limits'])
 assert.deepEqual(contract.privateFixtureSeam.exactCallbacks,['identity','capture','ports','clock'])
 assert.equal(contract.actualNamespaceOrPayloadCaptured,false)
 assert.equal(contract.packageExecutionAdmitted,false)
 assert.equal(config.inputs.path,WORK+'/launcher-package-tool-payload-root-inputs-candidate-01.json')
 assert.equal(config.limits.maxRowsJsonBytes,4194304)
 const index=readPinned(config.inputs,checkedFile,true)
 const rootCheck=readPinned(config.inputRootCheck,checkedFile,true)
 const production=readPinned(index.productionSource,checkedFile,true)
 const shards=index.shards.map(d=>readPinned(d.pin,checkedFile,true))
 for(const component of [config.plan,config.namespace,config.ports]){
  assert.ok(component.path.startsWith(WORK+'/'))
  const code=readPinned(component,checkedFile,false)
  assert.equal(code.length,component.bytes)
 }
 assert.equal(sessionBytes.length,sessionPin.bytes)
 const {prepareToolNamespacePlan}=await import(config.plan.path)
 const {captureNamespaceSummary}=await import(config.namespace.path)
 const plan=prepareToolNamespacePlan({index,shards,productionRoots:production})
 assert.equal(plan.plans.length,245)
 assert.equal(plan.originalDirectories.length,762)
 assert.equal(plan.totals.originalDirectories,762)
 const identityMap=new Map()
 for(const row of plan.originalDirectories)identityMap.set(row.path,{...row.identity})
 for(const row of plan.plans){
  assert.ok(!identityMap.has(row.manifest.path))
  identityMap.set(row.manifest.path,{...row.manifest.identity})
 }
 assert.equal(identityMap.size,1007)
 const byRoot=new Map(plan.plans.map(row=>[row.sourcePackageRoot,row]))
 const byIdentity=new Map(plan.plans.map(row=>[FIELDS.map(k=>row.identity[k]).join(':'),row]))
 const baseSet=new Set(plan.plans.map(row=>row.sourceBase))
 const expectedByRoot=new Map()
 let expectedPortCalls=0,logicalFileBytes=0,maxFileBytes=0
 function fakePorts(base,counter){
  assert.ok(baseSet.has(base),'Synthetic ports received an unplanned base')
  return {
   stat(relative){
    counter.calls++
    assert.equal(typeof relative,'string')
    const absolute=relative.startsWith('/')?relative:base+'/'+relative
    const id=identityMap.get(absolute)
    assert.ok(id,'Synthetic stat requested an unknown path: '+absolute)
    return {...id}
   },
   names(relative,maxCount,maxBytes){
    counter.calls++
    const absolute=relative.startsWith('/')?relative:base+'/'+relative
    assert.ok(byRoot.has(absolute),'Synthetic names requested an unplanned directory: '+absolute)
    assert.ok(identityMap.has(absolute+'/package.json'),'Synthetic package manifest is absent')
    assert.ok(maxCount>=1&&maxBytes>=1)
    return {names:['package.json'],complete:true}
   },
   readLink(relative){
    counter.calls++
    throw Error('Synthetic package namespaces contain no symlinks: '+relative)
   },
  }
 }
 const limits={
  maxEntries:config.limits.maxEntriesPerRoot,
  maxMetadataBytes:config.limits.maxMetadataBytesPerRoot,
  maxPortCalls:config.limits.maxPortCallsPerRoot,
 }
 for(const row of plan.plans){
  const counter={calls:0}
  const summary=captureNamespaceSummary(fakePorts(row.sourceBase,counter),{
   root:row.root,uid:501,expectedRootIdentity:row.identity,...limits,
  })
  assert.equal(summary.snapshotComplete,true)
  assert.equal(summary.contentHashed,false)
  assert.equal(summary.toolExecutionAdmitted,false)
  assert.equal(summary.passes,2)
  assert.equal(summary.counts.entries,2)
  assert.equal(summary.counts.directories,1)
  assert.equal(summary.counts.files,1)
  assert.equal(summary.counts.symlinks,0)
  assert.equal(summary.counts.fileBytes,row.manifest.bytes)
  assert.equal(summary.counts.maxFileBytes,row.manifest.bytes)
  assert.equal(summary.portCalls,counter.calls)
  expectedPortCalls+=summary.portCalls
  logicalFileBytes+=row.manifest.bytes
  maxFileBytes=Math.max(maxFileBytes,row.manifest.bytes)
  expectedByRoot.set(row.sourcePackageRoot,namespaceRow(row.sourceNodeIndex,summary))
 }
 const expectedRows=plan.plans.map(row=>expectedByRoot.get(row.sourcePackageRoot))
 const expectedRowsJsonBytes=Buffer.byteLength(JSON.stringify(expectedRows))
 assert.ok(expectedRowsJsonBytes<=config.limits.maxRowsJsonBytes)
 assert.equal(expectedRows.length,245)
 const state={identityCalls:0,portsFactories:0,captureCalls:0,portCalls:0,readLinkCalls:0}
 function identity(absolutePath){
  state.identityCalls++
  assert.equal(typeof absolutePath,'string')
  const id=identityMap.get(absolutePath)
  assert.ok(id,'Synthetic identity requested an unknown original path: '+absolutePath)
  return {...id}
 }
 function ports(base){
  state.portsFactories++
  const counter={calls:0}
  const io=fakePorts(base,counter)
  return {
   stat(relative){state.portCalls++;return io.stat(relative)},
   names(relative,count,bytes){state.portCalls++;return io.names(relative,count,bytes)},
   readLink(relative){state.portCalls++;state.readLinkCalls++;return io.readLink(relative)},
  }
 }
 const portBase=new WeakMap()
 const originalPorts=ports
 function trackedPorts(base){const io=originalPorts(base);portBase.set(io,base);return io}
 function capture(first,second){
  state.captureCalls++
  let io,options
  if(first&&typeof first.stat==='function'){io=first;options=second}
  else if(second&&typeof second.stat==='function'){options=first;io=second}
  else if(first&&first.ports&&typeof first.ports.stat==='function'){io=first.ports;options=first.options??first}
  assert.ok(io&&typeof io.stat==='function'&&typeof io.names==='function'&&typeof io.readLink==='function')
  assert.ok(options&&typeof options==='object')
  const planned=byIdentity.get(FIELDS.map(k=>options.expectedRootIdentity?.[k]).join(':'))
  assert.ok(planned,'Capture received an unplanned synthetic root')
  assert.equal(options.root,planned.root)
  const base=portBase.get(io)
  if(base!==undefined)assert.equal(base,planned.sourceBase)
  assert.deepEqual(options.expectedRootIdentity,planned.identity)
  const result=captureNamespaceSummary(io,options)
  assert.deepEqual(namespaceRow(planned.sourceNodeIndex,result),expectedByRoot.get(planned.sourcePackageRoot))
  return result
 }
 const fixture={identity,capture,ports:trackedPorts,clock(){return 0}}
 const fsMethods=['lstatSync','statSync','realpathSync','opendirSync','readlinkSync','openSync','readFileSync']
 const originals=new Map(fsMethods.map(name=>[name,fs[name]]))
 let forbiddenHits=0
 const isForbidden=value=>{
  let text
  if(typeof value==='string')text=value
  else if(Buffer.isBuffer(value))text=value.toString()
  else if(value instanceof URL)text=value.pathname
  else return false
  return text===PREFIX||text.startsWith(PREFIX+'/')||text===OLD_GRAPH
 }
 try{
  for(const name of fsMethods){
   const original=originals.get(name)
   fs[name]=function(...args){
    if(isForbidden(args[0])){forbiddenHits++;throw Error('Forbidden synthetic test filesystem path: '+String(args[0]))}
    return Reflect.apply(original,this,args)
   }
  }
  syncBuiltinESMExports()
  const {runPinnedToolNamespaceCensus}=await import('./launcher-package-tool-namespace-session-01.mjs')
  const result=await runPinnedToolNamespaceCensus(config,fixture)
  assert.ok(result&&typeof result==='object','Tool namespace session is not implemented')
  assert.ok(Array.isArray(result.rows))
  assert.deepEqual(result.rows,expectedRows)
  assert.equal(result.perRootPasses,2)
  const totals=result.totals
  assert.ok(totals&&typeof totals==='object')
  assert.equal(totals.roots,245)
  assert.equal(totals.entries,490)
  assert.equal(totals.files,245)
  assert.equal(totals.directories,245)
  assert.equal(totals.symlinks,0)
  assert.equal(totals.logicalFileBytes,logicalFileBytes)
  assert.equal(totals.maxFileBytes,maxFileBytes)
  assert.equal(totals.originalDirectories,762)
  assert.equal(totals.rootManifests,245)
  const encodedRows=Buffer.byteLength(JSON.stringify(result.rows))
  assert.equal(encodedRows,expectedRowsJsonBytes)
  assert.ok(encodedRows<=config.limits.maxRowsJsonBytes)
  assert.equal(state.identityCalls,4516)
  assert.equal(state.portsFactories,245)
  assert.equal(state.captureCalls,245)
  assert.equal(state.portCalls,expectedPortCalls)
  assert.equal(state.readLinkCalls,0)
  const beforeRows=JSON.stringify(result.rows)
  const snapshotBefore=result.snapshot()
  assert.equal(snapshotBefore.failed,false)
  assert.equal(snapshotBefore.elapsedMs,0)
  const beforePostcheck=state.identityCalls
  const postcheck=result.guardOriginals()
  assert.ok(!postcheck||typeof postcheck==='object')
  assert.equal(state.identityCalls-beforePostcheck,1007)
  const snapshotAfter=result.snapshot()
  assert.equal(snapshotAfter.failed,false)
  assert.equal(snapshotAfter.elapsedMs,0)
  assert.equal(JSON.stringify(result.rows),beforeRows)
  deepFrozen(result.rows)
  deepFrozen(result.totals)
  const firstManifest=plan.plans[0].manifest.path
  identityMap.get(firstManifest).ino='999999999999999'
  assert.equal(JSON.stringify(result.rows),beforeRows,'Returned rows retained a synthetic identity reference')
  assert.equal(forbiddenHits,0)
 }finally{
  for(const name of fsMethods)fs[name]=originals.get(name)
  syncBuiltinESMExports()
 }
 assert.equal(forbiddenHits,0)
 assert.ok(rootCheck&&typeof rootCheck==='object')
})
