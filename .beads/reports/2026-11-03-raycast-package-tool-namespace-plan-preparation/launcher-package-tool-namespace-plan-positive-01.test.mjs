import assert from 'node:assert/strict'
import test from 'node:test'
import crypto from 'node:crypto'
import path from 'node:path'
import { constants, closeSync, fstatSync, lstatSync, openSync, readSync, realpathSync } from 'node:fs'

const WORK='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const FIELDS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const full=s=>Object.fromEntries(FIELDS.map(k=>[k,String(s[k])]))
const sha=b=>crypto.createHash('sha256').update(b).digest('hex')
const helperPin={path:WORK+'/saved-menu-snapshot-custody-prepare.mjs',bytes:12476,sha256:'ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b',identity:{dev:'16777234',ino:'521498467',uid:'501',mode:'33188',size:'12476',mtimeNs:'1793488642937336115',ctimeNs:'1793488642937336115'}}
function rawPinnedFile(pin) {
 assert.ok(pin.bytes>0&&pin.bytes<=65536)
 assert.equal(realpathSync(pin.path),pin.path)
 const before=lstatSync(pin.path,{bigint:true})
 assert.ok(before.isFile()&&!before.isSymbolicLink()&&before.uid===501n&&(Number(before.mode)&0o022)===0)
 assert.deepEqual(full(before),pin.identity)
 const fd=openSync(pin.path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK),errors=[]
 let content
 try {
  assert.deepEqual(full(fstatSync(fd,{bigint:true})),pin.identity)
  const buffer=Buffer.alloc(pin.bytes+1);let used=0
  while(used<buffer.length){const n=readSync(fd,buffer,used,buffer.length-used,null);if(!n)break;used+=n}
  assert.equal(used,pin.bytes);content=buffer.subarray(0,used)
  assert.equal(sha(content),pin.sha256)
  assert.deepEqual(full(fstatSync(fd,{bigint:true})),pin.identity)
  assert.deepEqual(full(lstatSync(pin.path,{bigint:true})),pin.identity)
 } catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length)throw new AggregateError(errors,'Pinned fixture read and close failed')
 assert.deepEqual(full(lstatSync(pin.path,{bigint:true})),pin.identity)
 assert.equal(realpathSync(pin.path),pin.path)
 return content
}
function readSmall(pin,checkedFile) {
 assert.equal(path.dirname(pin.path),WORK)
 const f=checkedFile(pin.path,65536)
 assert.equal(f.bytes,pin.bytes)
 assert.equal(f.sha256,pin.sha256)
 assert.deepEqual(f.identity,pin.identity)
 return JSON.parse(f.content.toString('utf8'))
}
function identity(values) {
 assert.ok(Array.isArray(values)&&values.length===7)
 const out=Object.fromEntries(FIELDS.map((key,i)=>[key,values[i]]))
 assert.equal(out.uid,'501')
 return out
}
function sameTuple(node,production,indexPrefix,productionPrefix) {
 const row=production.rows[node.productionRowIndex]
 return path.join(productionPrefix,row[5])===path.join(indexPrefix,node.relativeRoot)
  &&row[1]===node.name&&row[2]===node.version
  &&JSON.stringify(identity(row[6]))===JSON.stringify(node.rootIdentity)
  &&row[7]===node.manifestBytes&&row[8]===node.manifestSha256
  &&JSON.stringify(identity(row[9]))===JSON.stringify(node.manifestIdentity)
}
function deepFrozen(value,seen=new Set()) {
 if(value===null||typeof value!=='object'||seen.has(value))return
 seen.add(value);assert.equal(Object.isFrozen(value),true)
 for(const child of Object.values(value))deepFrozen(child,seen)
}

test('builds detached namespace plans for the 245 builder roots outside the production source set',async()=>{
 const helperBytes=rawPinnedFile(helperPin)
 const {checkedFile}=await import('./saved-menu-snapshot-custody-prepare.mjs')
 const indexPin={name:'launcher-package-tool-payload-root-inputs-candidate-01.json',path:WORK+'/launcher-package-tool-payload-root-inputs-candidate-01.json',bytes:8805,sha256:'da858e545bdfe99f5520c3ee907fc758c1ecbb4c1a96892b2d168036cc3458ec',identity:{dev:'16777234',ino:'521918530',uid:'501',mode:'33152',size:'8805',mtimeNs:'1793705675935122923',ctimeNs:'1793705675935122923'}}
 const productionPin={name:'launcher-package-production-source-roots-candidate-01.json',path:WORK+'/launcher-package-production-source-roots-candidate-01.json',bytes:39861,sha256:'68b75709f853fc38717f781bd3dd25ac1b4c3ae8c1afa5331201916648c63d8e',identity:{dev:'16777234',ino:'521901820',uid:'501',mode:'33152',size:'39861',mtimeNs:'1793686059040193061',ctimeNs:'1793686059040193061'}}
 assert.equal(helperBytes.length,helperPin.bytes)
 const index=readSmall(indexPin,checkedFile),production=readSmall(productionPin,checkedFile)
 assert.equal(index.schema,'launcher-package-tool-payload-root-inputs-index/v1')
 assert.equal(index.candidateOnly,true);assert.equal(index.savedMetadataOnly,true)
 assert.equal(index.actualTargetFilesystemRevisited,false);assert.equal(index.actualNamespaceOrPayloadQueried,false)
 assert.equal(index.sourcePayloadProvenanceAttested,false);assert.equal(index.productionClosureAdmitted,false)
 assert.equal(index.packageExecutionAdmitted,false);assert.equal(index.actualPackageOwnerGo,false);assert.equal(index.wholeGoalComplete,false)
 assert.equal(production.schema,'launcher-package-production-source-roots-candidate/v1')
 assert.equal(production.rows.length,85)
 assert.equal(index.shards.length,9)
 const shards=index.shards.map(descriptor=>{
  const shard=readSmall(descriptor.pin,checkedFile)
  assert.equal(shard.schema,'launcher-package-tool-payload-root-inputs-shard/v1')
  assert.deepEqual(shard.source,index.source)
  assert.deepEqual(shard.productionSource,index.productionSource)
  assert.equal(shard.roots.length,descriptor.rootCount)
  assert.equal(shard.directories.length,descriptor.originalDirectoryCount)
  return shard
 })
 const byNode=new Map(),overlapPairs=[]
 for(let si=0;si<shards.length;si++){
  const shard=shards[si],dirs=shard.directories.map(([relativePath,id])=>({path:relativePath?path.join(index.sourcePrefix,relativePath):index.sourcePrefix,identity:identity(id)}))
  const chains=new Map(shard.originalDirectoryChains.map(([nodeIndex,refs])=>[nodeIndex,refs]))
  for(let ri=0;ri<shard.roots.length;ri++){
   const [sourceNodeIndex,relativeRoot,name,version,rootIdentity,manifestBytes,manifestSha256,manifestIdentityValues]=shard.roots[ri]
   assert.equal(byNode.has(sourceNodeIndex),false)
   const chainRefs=chains.get(sourceNodeIndex);assert.ok(chainRefs)
   const chain=chainRefs.map(ref=>dirs[ref]);assert.ok(chain.every(Boolean))
   const sourcePackageRoot=path.join(index.sourcePrefix,relativeRoot)
   assert.equal(path.resolve(sourcePackageRoot),sourcePackageRoot)
   assert.equal(chain[0].path,index.sourcePrefix);assert.equal(chain.at(-1).path,sourcePackageRoot)
   for(let i=1;i<chain.length;i++)assert.equal(path.dirname(chain[i].path),chain[i-1].path)
   assert.deepEqual(chain.at(-1).identity,identity(rootIdentity))
   const manifestIdentity=identity(manifestIdentityValues)
   assert.equal(Number(manifestIdentity.size),manifestBytes)
   assert.equal(typeof manifestSha256,'string');assert.match(manifestSha256,/^[a-f0-9]{64}$/)
   byNode.set(sourceNodeIndex,{sourceNodeIndex,relativeRoot,name,version,rootIdentity:identity(rootIdentity),manifestBytes,manifestSha256,manifestIdentity,sourcePackageRoot,chain,shardIndex:si,rootRowIndex:ri})
  }
  overlapPairs.push(...shard.productionOverlap)
 }
 assert.equal(byNode.size,262)
 assert.deepEqual([...byNode.keys()].sort((a,b)=>a-b),Array.from({length:262},(_,i)=>i))
 const overlapNodeIndices=new Set(),overlapProductionRows=new Set()
 for(const [nodeIndex,productionRowIndex] of overlapPairs){
  assert.equal(overlapNodeIndices.has(nodeIndex),false)
  assert.equal(overlapProductionRows.has(productionRowIndex),false)
  const node=byNode.get(nodeIndex);assert.ok(node)
  node.productionRowIndex=productionRowIndex
  assert.equal(sameTuple(node,production,index.sourcePrefix,production.sourcePrefix),true)
  overlapNodeIndices.add(nodeIndex);overlapProductionRows.add(productionRowIndex)
 }
 assert.equal(overlapNodeIndices.size,17)
 const selected=[...byNode.values()].filter(node=>!overlapNodeIndices.has(node.sourceNodeIndex)).sort((a,b)=>a.sourceNodeIndex-b.sourceNodeIndex)
 assert.equal(selected.length,245)
 assert.deepEqual(selected.map(n=>n.sourceNodeIndex),index.toolOnlySourceNodeIndices)
 const expectedDirectories=new Map()
 for(const node of selected)for(const directory of node.chain){
  const old=expectedDirectories.get(directory.path)
  if(old)assert.deepEqual(old,directory.identity)
  else expectedDirectories.set(directory.path,directory.identity)
 }
 const originalDirectories=[...expectedDirectories].map(([path,id])=>({path,identity:{...id}})).sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0)
 assert.equal(originalDirectories.length,762)
 const expectedPlans=selected.map(node=>({
  sourceNodeIndex:node.sourceNodeIndex,
  name:node.name,
  version:node.version,
  sourcePackageRoot:node.sourcePackageRoot,
  sourceBase:path.dirname(node.sourcePackageRoot),
  root:path.basename(node.sourcePackageRoot),
  identity:{...node.rootIdentity},
  manifest:{path:node.sourcePackageRoot+'/package.json',bytes:node.manifestBytes,sha256:node.manifestSha256,identity:{...node.manifestIdentity}},
  parentDirectories:node.chain.slice(0,-1).map(d=>({path:d.path,identity:{...d.identity}}))
 }))
 const {prepareToolNamespacePlan}=await import('./launcher-package-tool-namespace-plan-01.mjs')
 const result=prepareToolNamespacePlan({index,shards,productionRoots:production})
 assert.ok(result&&typeof result==='object','Tool namespace plan is not implemented')
 assert.deepEqual(Object.keys(result).sort(),['originalDirectories','plans','totals'])
 assert.deepEqual(result.plans,expectedPlans)
 assert.deepEqual(result.originalDirectories,originalDirectories)
 assert.deepEqual(result.totals,{builderRoots:262,productionOverlapRoots:17,roots:245,originalDirectories:762})
 deepFrozen(result)
 const retained=JSON.stringify(result)
 const firstSelected=selected[0],sourceRow=shards[firstSelected.shardIndex].roots[firstSelected.rootRowIndex]
 assert.equal(Object.isFrozen(sourceRow),false)
 const before=[sourceRow[2],sourceRow[4][1],sourceRow[5],sourceRow[7][4]]
 sourceRow[2]='mutation-only';sourceRow[4][1]='999999999';sourceRow[5]=sourceRow[5]+1;sourceRow[7][4]=String(Number(sourceRow[7][4])+1)
 assert.equal(JSON.stringify(result),retained,'Returned plan retained a mutable input reference')
 assert.notDeepEqual([sourceRow[2],sourceRow[4][1],sourceRow[5],sourceRow[7][4]],before)
})
