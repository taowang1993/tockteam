import assert from 'node:assert/strict'
import { basename, dirname } from 'node:path'
import { types } from 'node:util'

const PREFIX='/Users/taowang/projects/tockteam/node_modules/.pnpm'
const WORK='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const FIELDS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const SMALL=65536,TOTAL=4194304
function integer(value,min,max,label){
 assert.ok(Number.isSafeInteger(value)&&value>=min&&value<=max,'Invalid '+label)
 return value
}
function textValue(value,max,label,empty=false){
 assert.ok(typeof value==='string'&&(empty||value.length>0)&&!value.includes('\0')&&Buffer.byteLength(value)<=max&&Buffer.from(value).toString()===value,'Invalid '+label)
 return value
}
function nativeSnapshot(value){
 let nodes=0,stringBytes=0
 const active=new Set()
 function copy(v,depth){
  assert.ok(++nodes<=200000&&depth<=64,'Input structure exceeds its cap')
  if(v===null||typeof v==='boolean')return v
  if(typeof v==='number'){assert.ok(Number.isFinite(v),'Non-JSON number');return v}
  if(typeof v==='string'){textValue(v,SMALL,'JSON string',true);stringBytes+=Buffer.byteLength(v);assert.ok(stringBytes<=TOTAL,'Input strings exceed their cap');return v}
  assert.ok(v&&typeof v==='object'&&!types.isProxy(v),'Inputs must be native JSON data')
  assert.ok(!active.has(v),'Cyclic input');active.add(v)
  const array=Array.isArray(v)
  assert.equal(Object.getPrototypeOf(v),array?Array.prototype:Object.prototype,'Inputs must be native JSON data')
  const descriptors=Object.getOwnPropertyDescriptors(v),keys=Reflect.ownKeys(descriptors)
  assert.ok(keys.every(k=>typeof k==='string'),'JSON data has symbol fields')
  const out=array?[]:{}
  if(array){
   const length=integer(descriptors.length?.value,0,20000,'array length')
   assert.equal(keys.length,length+1,'Sparse or augmented array')
   for(let i=0;i<length;i++){
    const d=descriptors[String(i)];assert.ok(d&&Object.hasOwn(d,'value'),'Array entries must be own data')
    out.push(copy(d.value,depth+1))
   }
  }else{
   for(const key of keys){
    textValue(key,1024,'object key',true)
    const d=descriptors[key];assert.ok(Object.hasOwn(d,'value'),'JSON fields must be own data')
    Object.defineProperty(out,key,{value:copy(d.value,depth+1),enumerable:true,writable:true,configurable:true})
   }
  }
  active.delete(v);return out
 }
 const result=copy(value,0);assert.ok(Buffer.byteLength(JSON.stringify(result))<=TOTAL,'Encoded inputs exceed their cap')
 return result
}
function array(value,length,label){
 assert.ok(Array.isArray(value),'Invalid '+label)
 if(length!==undefined)assert.equal(value.length,length,'Wrong '+label+' length')
 return value
}
function bounded(value,label){
 assert.ok(Buffer.byteLength(JSON.stringify(value))<=SMALL,label+' exceeds the small-file or row cap')
 return value
}
function relative(value,empty=false){
 textValue(value,4096,'relative path',empty)
 if(value===''){assert.equal(empty,true);return value}
 assert.ok(!value.startsWith('/')&&value.split('/').every(part=>part!==''&&part!=='.'&&part!=='..'),'Noncanonical relative path')
 return value
}
function fullIdentity(value,kind){
 assert.ok(value&&typeof value==='object'&&!Array.isArray(value),'Missing identity')
 assert.deepEqual(Object.keys(value).sort(),[...FIELDS].sort(),'Identity must contain seven fields')
 const out={}
 for(const key of FIELDS){
  const v=value[key];assert.ok(typeof v==='string'&&v.length<=64&&(key.endsWith('Ns')?/^-?(?:0|[1-9][0-9]*)$/:/^(?:0|[1-9][0-9]*)$/).test(v),'Invalid identity '+key)
  out[key]=v
 }
 assert.equal(out.uid,'501','Source owner differs')
 const mode=integer(Number(out.mode),0,0xffffffff,'identity mode')
 integer(Number(out.size),0,Number.MAX_SAFE_INTEGER,'identity size')
 assert.equal(mode&0o170000,kind,'Identity kind differs')
 assert.equal(mode,kind|(mode&0o777),'Unsupported source mode')
 assert.equal(mode&0o022,0,'Source is writable by another owner')
 return out
}
function tupleIdentity(value,kind){
 array(value,7,'identity tuple')
 return fullIdentity(Object.fromEntries(FIELDS.map((k,i)=>[k,value[i]])),kind)
}
function pin(value,maximum){
 assert.ok(value&&typeof value==='object'&&!Array.isArray(value),'Missing pin')
 textValue(value.path,4096,'pin path');assert.equal(dirname(value.path),WORK,'Pin is outside the saved work folder')
 if(value.name!==undefined)assert.equal(value.name,basename(value.path),'Pin name differs')
 integer(value.bytes,1,maximum,'pinned byte count');assert.match(value.sha256,/^[a-f0-9]{64}$/)
 const id=fullIdentity(value.identity,0o100000);assert.equal(id.size,String(value.bytes),'Pin size differs')
 return value
}
function falseAdmissions(value){
 for(const key of ['sourcePayloadProvenanceAttested','productionClosureAdmitted','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(value[key],false,'Admission flag differs: '+key)
}
function freeze(value){
 if(value&&typeof value==='object'&&!Object.isFrozen(value)){
  for(const child of Object.values(value))freeze(child)
  Object.freeze(value)
 }
 return value
}

// Callers authenticate exact saved files before this pure native-JSON planner.
// No path named by these records is opened here. The returned data grants no GO.
export function prepareToolNamespacePlan(input){
 const data=nativeSnapshot(input)
 assert.deepEqual(Object.keys(data).sort(),['index','productionRoots','shards'])
 const {index,shards,productionRoots:production}=data
 bounded(index,'Index');bounded(production,'Production roots')
 assert.equal(index.schema,'launcher-package-tool-payload-root-inputs-index/v1')
 assert.equal(index.sourcePrefix,PREFIX);assert.equal(index.candidateOnly,true);assert.equal(index.savedMetadataOnly,true)
 assert.equal(index.actualTargetFilesystemRevisited,false);assert.equal(index.actualNamespaceOrPayloadQueried,false)
 assert.equal(index.sourceProjectionAdmitted,false,'Source projection admission differs')
 assert.equal(index.actualDependencyResolution,false,'Dependency resolution admission differs')
 falseAdmissions(index)
 pin(index.source,TOTAL);pin(index.productionSource,SMALL)
 assert.deepEqual(index.counts,{builderNodes:262,builderEdges:402,originalWitnesses:1497,originalDirectories:833,originalManifests:262,productionRows:85,exactSharedRoots:17,toolRootsNotInProduction:245,shards:9})
 array(index.shards,9,'shard descriptors');array(shards,9,'shards')
 assert.equal(production.schema,'launcher-package-production-source-roots-candidate/v1')
 assert.equal(production.sourcePrefix,PREFIX);assert.equal(production.candidateOnly,true)
 for(const key of ['sourceProjectionAdmitted','sourcePayloadProvenanceAttested','productionClosureAdmitted','packageExecutionAdmitted','wholeGoalComplete'])assert.equal(production[key],false,'Production source admission differs')
 assert.deepEqual(production.identityFields,FIELDS)
 const productionByPath=new Map()
 for(const r of array(production.rows,85,'production root rows')){
  bounded(r,'Production row');array(r,10,'production root row')
  textValue(r[0],1024,'snapshot key');textValue(r[1],1024,'declared name');textValue(r[2],1024,'declared version');textValue(r[3],1024,'source dataset');integer(r[4],0,10000,'source row index')
  const path=PREFIX+'/'+relative(r[5]),identity=tupleIdentity(r[6],0o040000),manifestIdentity=tupleIdentity(r[9],0o100000)
  integer(r[7],1,SMALL,'manifest bytes');assert.equal(manifestIdentity.size,String(r[7]));assert.match(r[8],/^[a-f0-9]{64}$/)
  assert.ok(!productionByPath.has(path),'Duplicate production root')
  productionByPath.set(path,{name:r[1],version:r[2],identity,manifestBytes:r[7],manifestSha256:r[8],manifestIdentity,index:productionByPath.size})
 }
 const allDirectories=new Map(),roots=[],declaredOverlap=[]
 for(let si=0;si<shards.length;si++){
  const s=bounded(shards[si],'Shard'),descriptor=index.shards[si],expectedCount=si===8?6:32
  pin(descriptor.pin,SMALL);assert.equal(descriptor.rootCount,expectedCount);assert.equal(descriptor.firstSourceNodeIndex,si*32);assert.equal(descriptor.lastSourceNodeIndex,si*32+expectedCount-1)
  assert.equal(s.schema,'launcher-package-tool-payload-root-inputs-shard/v1');assert.equal(s.sourcePrefix,PREFIX)
  assert.equal(s.candidateOnly,true);assert.equal(s.savedMetadataOnly,true);assert.equal(s.actualNamespaceOrPayloadQueried,false);falseAdmissions(s)
  assert.deepEqual(s.source,index.source);assert.deepEqual(s.productionSource,index.productionSource);assert.deepEqual(s.identityFields,FIELDS)
  assert.deepEqual(s.rootFields,['sourceNodeIndex','relativeRoot','name','version','rootIdentity','manifestBytes','manifestSha256','manifestIdentity']);assert.deepEqual(s.directoryFields,['relativePath','identity'])
  array(s.roots,expectedCount,'shard roots');array(s.directories,descriptor.originalDirectoryCount,'shard directories');array(s.originalDirectoryChains,expectedCount,'original chains');array(s.productionOverlap,descriptor.overlapCount,'shard overlap')
  const directories=[],localPaths=new Set()
  let previousPath
  for(const row of s.directories){
   bounded(row,'Directory row');array(row,2,'directory row')
   const rel=relative(row[0],true),path=rel?PREFIX+'/'+rel:PREFIX,identity=tupleIdentity(row[1],0o040000)
   assert.ok(!localPaths.has(path),'Duplicate shard directory');localPaths.add(path)
   if(previousPath!==undefined)assert.ok(previousPath<path,'Directory rows are not canonical');previousPath=path
   if(allDirectories.has(path))assert.deepEqual(identity,allDirectories.get(path).identity,'Conflicting original directory identity')
   else allDirectories.set(path,{path,identity})
   directories.push({path,identity})
  }
  const chains=new Map()
  for(const row of s.originalDirectoryChains){
   bounded(row,'Chain row');array(row,2,'chain row');integer(row[0],si*32,si*32+expectedCount-1,'chain node index');assert.ok(!chains.has(row[0]),'Duplicate original chain')
   const refs=array(row[1],undefined,'chain references');assert.ok(refs.length>=2&&refs.length<=64,'Chain length differs')
   chains.set(row[0],refs.map(ref=>directories[integer(ref,0,directories.length-1,'directory reference')]))
  }
  for(const row of s.roots){
   bounded(row,'Root row');array(row,8,'root row');assert.equal(row[0],roots.length,'Builder node indices are not dense')
   const sourcePackageRoot=PREFIX+'/'+relative(row[1]),identity=tupleIdentity(row[4],0o040000),manifestIdentity=tupleIdentity(row[7],0o100000)
   textValue(row[2],1024,'declared name');textValue(row[3],1024,'declared version')
   integer(row[5],1,SMALL,'manifest bytes');assert.equal(manifestIdentity.size,String(row[5]));assert.match(row[6],/^[a-f0-9]{64}$/)
   const chain=chains.get(row[0]);assert.ok(chain,'Missing root chain')
   const expected=[];let p=sourcePackageRoot
   while(true){expected.unshift(p);if(p===PREFIX)break;p=dirname(p);assert.ok(p===PREFIX||p.startsWith(PREFIX+'/'),'Root escaped the source prefix')}
   assert.deepEqual(chain.map(d=>d.path),expected,'Original chain has a gap or wrong path')
   assert.deepEqual(chain.at(-1).identity,identity,'Root and chain identities differ')
   textValue(basename(sourcePackageRoot),1024,'namespace root')
   roots.push({sourceNodeIndex:row[0],name:row[2],version:row[3],sourcePackageRoot,sourceBase:dirname(sourcePackageRoot),root:basename(sourcePackageRoot),identity,manifest:{path:sourcePackageRoot+'/package.json',bytes:row[5],sha256:row[6],identity:manifestIdentity},chain})
  }
  for(const pair of s.productionOverlap){array(pair,2,'overlap pair');integer(pair[0],si*32,si*32+expectedCount-1,'overlap node');integer(pair[1],0,84,'production row');declaredOverlap.push(pair)}
 }
 assert.equal(roots.length,262);assert.equal(new Set(roots.map(r=>r.sourcePackageRoot)).size,262,'Duplicate tool roots');assert.equal(allDirectories.size,815,'Original root-chain union differs')
 const overlap=[]
 for(const root of roots){
  const match=productionByPath.get(root.sourcePackageRoot)
  if(match){
   assert.equal(root.name,match.name);assert.equal(root.version,match.version);assert.deepEqual(root.identity,match.identity)
   assert.equal(root.manifest.bytes,match.manifestBytes);assert.equal(root.manifest.sha256,match.manifestSha256);assert.deepEqual(root.manifest.identity,match.manifestIdentity)
   overlap.push([root.sourceNodeIndex,match.index])
  }
 }
 assert.equal(overlap.length,17);assert.deepEqual(index.overlap,overlap);assert.deepEqual(declaredOverlap,overlap)
 const shared=new Set(overlap.map(pair=>pair[0])),selected=roots.filter(r=>!shared.has(r.sourceNodeIndex))
 assert.equal(selected.length,245);assert.deepEqual(index.toolOnlySourceNodeIndices,selected.map(r=>r.sourceNodeIndex),'Tool-only indices differ')
 const unresolved=array(index.knownUnresolvedDeclarationEdges,1,'unresolved edges')[0]
 assert.equal(unresolved.dependency,'@electron/windows-sign');assert.equal(unresolved.status,'missing');assert.equal(unresolved.alias?.absent,true)
 assert.ok(roots.some(r=>r.sourcePackageRoot===unresolved.parent),'Unresolved parent is not a captured root')
 assert.equal(unresolved.alias.path,dirname(unresolved.parent)+'/@electron/windows-sign')
 const selectedDirectories=new Map(),plans=[]
 for(const r of selected){
  for(const d of r.chain)selectedDirectories.set(d.path,{path:d.path,identity:{...d.identity}})
  const {chain,...plan}=r
  plan.parentDirectories=chain.slice(0,-1).map(d=>({path:d.path,identity:{...d.identity}}))
  bounded(plan,'Returned root plan');plans.push(plan)
 }
 const originalDirectories=[...selectedDirectories.values()].sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0)
 assert.equal(originalDirectories.length,762,'Selected original directory union differs')
 const result={plans,originalDirectories,totals:{builderRoots:262,productionOverlapRoots:17,roots:245,originalDirectories:762}}
 assert.ok(Buffer.byteLength(JSON.stringify(result))<=TOTAL,'Returned plan metadata exceeds its cap')
 return freeze(result)
}
