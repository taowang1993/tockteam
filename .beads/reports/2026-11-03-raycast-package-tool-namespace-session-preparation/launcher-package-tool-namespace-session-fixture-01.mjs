import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { syncBuiltinESMExports } from 'node:module'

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
let basePromise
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
async function loadBase(){
 rawPinnedFile(helperPin)
 const {checkedFile}=await import('./saved-menu-snapshot-custody-prepare.mjs')
 const config=readPinned(configPin,checkedFile,true),contract=readPinned(contractPin,checkedFile,true)
 assert.equal(contract.export,'runPinnedToolNamespaceCensus')
 assert.deepEqual(contract.privateFixtureSeam.exactCallbacks,['identity','capture','ports','clock'])
 const index=readPinned(config.inputs,checkedFile,true)
 const rootCheck=readPinned(config.inputRootCheck,checkedFile,true)
 const production=readPinned(index.productionSource,checkedFile,true)
 const shards=index.shards.map(d=>readPinned(d.pin,checkedFile,true))
 for(const component of [config.plan,config.namespace,config.ports])readPinned(component,checkedFile,false)
 const {prepareToolNamespacePlan}=await import(config.plan.path)
 const {captureNamespaceSummary}=await import(config.namespace.path)
 const plan=prepareToolNamespacePlan({index,shards,productionRoots:production})
 assert.equal(plan.plans.length,245);assert.equal(plan.originalDirectories.length,762)
 const sourceIdentities=new Map()
 for(const row of plan.originalDirectories)sourceIdentities.set(row.path,{...row.identity})
 for(const row of plan.plans)sourceIdentities.set(row.manifest.path,{...row.manifest.identity})
 assert.equal(sourceIdentities.size,1007)
 const byRoot=new Map(plan.plans.map(row=>[row.sourcePackageRoot,row]))
 const byIdentity=new Map(plan.plans.map(row=>[FIELDS.map(k=>row.identity[k]).join(':'),row]))
 const bases=new Set(plan.plans.map(row=>row.sourceBase))
 function makePorts(identities,base,counter){
  assert.ok(bases.has(base))
  return {
   stat(relative){
    counter.calls++
    assert.equal(typeof relative,'string')
    const absolute=relative.startsWith('/')?relative:base+'/'+relative
    const id=identities.get(absolute)
    assert.ok(id,'Synthetic stat requested an unknown path: '+absolute)
    return {...id}
   },
   names(relative,maxCount,maxBytes){
    counter.calls++
    const absolute=relative.startsWith('/')?relative:base+'/'+relative
    assert.ok(byRoot.has(absolute),'Synthetic names requested an unplanned directory: '+absolute)
    assert.ok(identities.has(absolute+'/package.json'),'Synthetic package manifest is absent')
    assert.ok(maxCount>=1&&maxBytes>=1)
    return {names:['package.json'],complete:true}
   },
   readLink(relative){counter.calls++;throw Error('Synthetic package namespaces contain no symlinks: '+relative)},
  }
 }
 const limits={maxEntries:config.limits.maxEntriesPerRoot,maxMetadataBytes:config.limits.maxMetadataBytesPerRoot,maxPortCalls:config.limits.maxPortCallsPerRoot}
 const expectedByRoot=new Map();let expectedPortCalls=0,logicalFileBytes=0,maxFileBytes=0
 for(const row of plan.plans){
  const counter={calls:0}
  const summary=captureNamespaceSummary(makePorts(sourceIdentities,row.sourceBase,counter),{root:row.root,uid:501,expectedRootIdentity:row.identity,...limits})
  assert.equal(summary.passes,2);assert.equal(summary.counts.entries,2);assert.equal(summary.counts.files,1);assert.equal(summary.counts.directories,1);assert.equal(summary.counts.symlinks,0)
  assert.equal(summary.counts.fileBytes,row.manifest.bytes);assert.equal(summary.counts.maxFileBytes,row.manifest.bytes);assert.equal(summary.portCalls,counter.calls)
  expectedByRoot.set(row.sourcePackageRoot,namespaceRow(row.sourceNodeIndex,summary))
  expectedPortCalls+=summary.portCalls;logicalFileBytes+=row.manifest.bytes;maxFileBytes=Math.max(maxFileBytes,row.manifest.bytes)
 }
 const expectedRows=plan.plans.map(row=>expectedByRoot.get(row.sourcePackageRoot))
 const expectedRowsJsonBytes=Buffer.byteLength(JSON.stringify(expectedRows))
 assert.ok(expectedRowsJsonBytes<=config.limits.maxRowsJsonBytes)
 return {config,contract,rootCheck,plan,expectedRows,expectedRowsJsonBytes,expectedPortCalls,logicalFileBytes,maxFileBytes,sourceIdentities,bases,byRoot,byIdentity,makePorts,limits,captureNamespaceSummary}
}
async function getBase(){if(!basePromise)basePromise=loadBase();return basePromise}
export async function createToolNamespaceSessionFixture(options={}){
 const base=await getBase(),config=structuredClone(base.config)
 Object.assign(config.limits,options.limits??{})
 const sourceIdentities=new Map([...base.sourceIdentities].map(([p,id])=>[p,{...id}]))
 const state={identityCalls:0,portsFactories:0,captureCalls:0,portCalls:0,readLinkCalls:0,clockCalls:0,forbiddenHits:0,asyncInvocations:0,identityFault:options.identityFault??null,identityThrowAt:options.identityThrowAt??0,identityThrowValue:options.identityThrowValue,portFault:options.portFault??null,clockBehavior:options.clockBehavior??(()=>0)}
 const portBase=new WeakMap()
 function identity(absolutePath){
  state.identityCalls++
  if(state.identityThrowAt===state.identityCalls)throw state.identityThrowValue
  const id=sourceIdentities.get(absolutePath)
  assert.ok(id,'Synthetic identity requested an unknown original path: '+absolutePath)
  const changed={...id}
  if(state.identityFault?.path===absolutePath){
   if(state.identityFault.kind==='ino')changed.ino=String(BigInt(changed.ino)+1n)
   else if(state.identityFault.kind==='size')changed.size=String(BigInt(changed.size)+1n)
  }
  return changed
 }
 function ports(basePath){
  state.portsFactories++
  const counter={calls:0},basePorts=base.makePorts(sourceIdentities,basePath,counter)
  const io={
   stat(relative){state.portCalls++;if(state.portFault?.method==='stat')return state.portFault.value(relative);return basePorts.stat(relative)},
   names(relative,maxCount,maxBytes){state.portCalls++;if(state.portFault?.method==='names')return state.portFault.value(relative,maxCount,maxBytes);return basePorts.names(relative,maxCount,maxBytes)},
   readLink(relative){state.portCalls++;state.readLinkCalls++;if(state.portFault?.method==='readLink')return state.portFault.value(relative);return basePorts.readLink(relative)},
  }
  portBase.set(io,basePath)
  return io
 }
 function capture(io,options){
  state.captureCalls++
  assert.equal(arguments.length,2,'Capture must use exactly (ports, options)')
  assert.ok(io&&typeof io.stat==='function'&&typeof io.names==='function'&&typeof io.readLink==='function')
  const planned=base.byIdentity.get(FIELDS.map(k=>options.expectedRootIdentity?.[k]).join(':'))
  assert.ok(planned,'Capture received an unplanned synthetic root')
  assert.equal(options.root,planned.root)
  const portParent=portBase.get(io)
  if(portParent!==undefined)assert.equal(portParent,planned.sourceBase)
  const result=base.captureNamespaceSummary(io,options)
  assert.deepEqual(namespaceRow(planned.sourceNodeIndex,result),base.expectedRows[planned.sourceNodeIndex===undefined?0:base.plan.plans.findIndex(x=>x.sourceNodeIndex===planned.sourceNodeIndex)])
  return result
 }
 function clock(){state.clockCalls++;return state.clockBehavior(state.clockCalls)}
 const fixture={identity,capture,ports,clock}
 return {...base,config,fixture,state,sourceIdentities}
}
const FS_METHODS=['lstatSync','statSync','realpathSync','opendirSync','readdirSync','readlinkSync','openSync','readFileSync']
function forbiddenPath(value){
 let text
 if(typeof value==='string')text=value
 else if(Buffer.isBuffer(value))text=value.toString()
 else if(value instanceof URL)text=value.pathname
 else return false
 const resolved=path.resolve(text)
 return [text,resolved].some(p=>p===PREFIX||p.startsWith(PREFIX+'/')||p===OLD_GRAPH)
}
export async function withPinnedToolNamespaceSession(fixture,after){
 const originals=new Map(FS_METHODS.map(name=>[name,fs[name]]))
 let hasThrown=false,thrown,result,afterResult
 try{
  for(const name of FS_METHODS){
   const original=originals.get(name)
   fs[name]=function(...args){
    if(forbiddenPath(args[0])){fixture.state.forbiddenHits++;throw Error('Forbidden synthetic test filesystem path: '+String(args[0]))}
    return Reflect.apply(original,this,args)
   }
   if(name==='realpathSync'){
    fs[name].native=function(...args){
     if(forbiddenPath(args[0])){fixture.state.forbiddenHits++;throw Error('Forbidden synthetic native realpath: '+String(args[0]))}
     return Reflect.apply(original.native,this,args)
    }
   }
  }
  syncBuiltinESMExports()
  const {runPinnedToolNamespaceCensus}=await import('./launcher-package-tool-namespace-session-01.mjs')
  result=await runPinnedToolNamespaceCensus(fixture.config,fixture.fixture)
  if(after)afterResult=await after(result,fixture)
 }catch(error){hasThrown=true;thrown=error}
 finally{
  for(const name of FS_METHODS)fs[name]=originals.get(name)
  syncBuiltinESMExports()
 }
 if(fixture.state.forbiddenHits!==0)throw Error('Session touched a forbidden target or retired graph path')
 if(hasThrown)throw thrown
 return after?afterResult:result
}
