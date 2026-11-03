import {posix} from 'node:path'

// Accept caller-authenticated plain JSON descriptors only. This creates path
// requirements, never source inventory rows, filesystem identities or copy GO.
const PREFIX='node_modules/.pnpm/'
const MAX_ROOTS=512,MAX_ALIASES=1024,MAX_PATH_BYTES=4096,MAX_ENCODED_BYTES=1048576
const order=(a,b)=>a.destination<b.destination?-1:a.destination>b.destination?1:0
const fail=message=>{throw new Error('Invalid private layout: '+message)}

function record(value,keys) {
 if(!value||Array.isArray(value)||Object.getPrototypeOf(value)!==Object.prototype)fail('expected a plain JSON record')
 const descriptors=Object.getOwnPropertyDescriptors(value),actual=Reflect.ownKeys(descriptors)
 if(actual.length!==keys.length||keys.some(key=>!Object.hasOwn(descriptors,key)||!Object.hasOwn(descriptors[key],'value')))fail('unexpected fields or accessors')
 return value
}
function array(value,maximum,minimum=0) {
 if(!Array.isArray(value)||value.length<minimum||value.length>maximum||Object.keys(value).length!==value.length)fail('invalid array size or sparse entries')
 for(let index=0;index<value.length;index++)if(!Object.hasOwn(Object.getOwnPropertyDescriptor(value,String(index))??{},'value'))fail('array accessors are not JSON rows')
 return value
}
function index(value,maximum) {
 if(!Number.isSafeInteger(value)||value<0||value>=maximum)fail('invalid index')
 return value
}
function text(value,maximum=MAX_PATH_BYTES) {
 if(typeof value!=='string'||value.length===0||Buffer.byteLength(value)>maximum||!/^[\x21-\x7e]+$/.test(value)||value.includes('\\'))fail('invalid bounded text')
 return value
}
function path(value) {
 text(value)
 if(posix.isAbsolute(value)||posix.normalize(value)!==value||value.split('/').some(part=>part==='.'||part==='..'||part==='')||/^[A-Za-z]:/.test(value))fail('unsafe relative path')
 return value
}
function packageName(value) {
 text(value)
 if(!/^(?:@[A-Za-z0-9][A-Za-z0-9._-]*\/)?[A-Za-z0-9][A-Za-z0-9._-]*$/.test(value))fail('invalid package name')
 return value
}
function provenance(value) {
 array(value,2,1)
 const kinds=new Set()
 return value.map(pair=>{
  array(pair,2,2)
  if(!['builder','production'].includes(pair[0])||kinds.has(pair[0])||!Number.isSafeInteger(pair[1])||pair[1]<0)fail('invalid provenance')
  kinds.add(pair[0]);return[pair[0],pair[1]]
 })
}

export function createPrivateNodeModulesLayoutSkeleton(input) {
 record(input,['roots','aliases'])
 const roots=array(input.roots,MAX_ROOTS,1),aliases=array(input.aliases,MAX_ALIASES),byIndex=new Map(),mounts=[],links=[],unresolvedAliases=[],aliasIds=new Set(),reserved=new Map()
 function reserve(destination,kind) {
  const parts=destination.split('/')
  for(let n=1;n<=parts.length;n++) {
   const path=parts.slice(0,n).join('/'),key=path.toLowerCase(),entryKind=n===parts.length?kind:'structural',previous=reserved.get(key)
   if(previous&&(previous.path!==path||previous.kind!=='structural'||entryKind!=='structural'))fail('path collision')
   if(!previous)reserved.set(key,{path,kind:entryKind})
  }
 }
 for(const root of roots) {
  record(root,['index','relativeRoot','name','version','provenance'])
  index(root.index,roots.length)
  if(byIndex.has(root.index))fail('duplicate root index')
  const relativeRoot=path(root.relativeRoot),name=packageName(root.name),parts=relativeRoot.split('/')
  if(parts[1]!=='node_modules'||parts.slice(2).join('/')!==name||parts.length!==(name.startsWith('@')?4:3))fail('package root layout disagrees with name')
  const mount={index:root.index,name,version:text(root.version,256),destination:PREFIX+relativeRoot,provenance:provenance(root.provenance)}
  reserve(mount.destination,'mount');byIndex.set(root.index,{root,mount});mounts.push(mount)
 }
 for(const alias of aliases) {
  record(alias,['id','parentIndex','dependency','status','relativeAliasPath','literalTarget','targetIndex','relativeTargetRoot','provenance'])
  index(alias.id,aliases.length)
  if(aliasIds.has(alias.id))fail('duplicate alias id')
  aliasIds.add(alias.id)
  const parent=byIndex.get(alias.parentIndex),dependency=packageName(alias.dependency)
  if(!parent)fail('unmapped alias parent')
  const aliasPath=path(alias.relativeAliasPath),expectedPath=parent.root.relativeRoot.split('/')[0]+'/node_modules/'+dependency
  if(aliasPath!==expectedPath)fail('alias path disagrees with parent and dependency')
  const destination=PREFIX+aliasPath,evidence=provenance(alias.provenance)
  if(alias.status==='present') {
   const target=byIndex.get(alias.targetIndex)
   if(!target||path(alias.relativeTargetRoot)!==target.root.relativeRoot)fail('unmapped or inconsistent alias target')
   const literal=text(alias.literalTarget)
   if(posix.isAbsolute(literal))fail('absolute literal target')
   let ordinary=false
   for(const part of literal.split('/')) {
    if(!part||(ordinary&&(part==='.'||part==='..')))fail('non-normalized literal target')
    if(part!=='.'&&part!=='..')ordinary=true
   }
   if(posix.resolve('/'+posix.dirname(destination),literal)!=='/'+target.mount.destination)fail('literal target escapes or disagrees with target root')
   reserve(destination,'link');links.push({id:alias.id,destination,literalTarget:literal,targetDestination:target.mount.destination,provenance:evidence})
  } else if(alias.status==='missing') {
   if(alias.literalTarget!==null||alias.targetIndex!==null||alias.relativeTargetRoot!==null)fail('missing alias has an invented target')
   reserve(destination,'missing');unresolvedAliases.push({id:alias.id,dependency,destination,literalTarget:null,provenance:evidence})
  } else fail('unknown alias status')
 }
 const structuralPaths=[...reserved.values()].map(entry=>entry.path).sort()
 const missingPrerequisites=['outer-source-root-identity','structural-directory-identities','complete-selected-payload-seals','reviewed-source-selection-policy','direct-selector-evidence','complete-destination-inventory']
 if(unresolvedAliases.length)missingPrerequisites.push('unresolved-declaration-aliases')
 let encodedBytes=0
 for(const rows of [mounts,links,unresolvedAliases,structuralPaths])for(const row of rows) {
  encodedBytes+=Buffer.byteLength(JSON.stringify(row))+1
  if(encodedBytes>MAX_ENCODED_BYTES)fail('encoded descriptor budget exceeded')
 }
 return {schema:'private-node-modules-layout-skeleton/v1',mounts:mounts.sort(order),links:links.sort(order),unresolvedAliases:unresolvedAliases.sort(order),structuralPaths,missingPrerequisites,flags:{authenticatedInventory:false,sourceIdentitiesAssigned:false,copyEligible:false,actualPackageOwnerGo:false,wholeGoalComplete:false},counts:{roots:mounts.length,presentAliases:links.length,unresolvedAliases:unresolvedAliases.length,sharedRoots:mounts.filter(row=>row.provenance.length===2).length,sharedAliases:[...links,...unresolvedAliases].filter(row=>row.provenance.length===2).length},limits:{maxRoots:MAX_ROOTS,maxAliasDescriptors:MAX_ALIASES,maxInputPathBytes:MAX_PATH_BYTES,maxEncodedDescriptorBytes:MAX_ENCODED_BYTES,encodedDescriptorBytes:encodedBytes,noTotalHeapBoundClaim:true}}
}
