import assert from 'node:assert/strict'
import { posix } from 'node:path'

const identityKeys=['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].sort()
const declarationKinds=['dependencies','optionalDependencies','peerDependencies']
const declarationKeys=['name','version',...declarationKinds,'peerDependenciesMeta']
const dependencyName=/^(?:@[A-Za-z0-9][A-Za-z0-9._-]*\/)?[A-Za-z0-9][A-Za-z0-9._-]*$/
function object(value) {assert.ok(value&&typeof value==='object'&&!Array.isArray(value))}
function keys(value,expected) {object(value);assert.deepEqual(Object.keys(value).sort(),[...expected].sort())}
function identity(value) {
 keys(value,identityKeys)
 for(const field of identityKeys)assert.ok(typeof value[field]==='string'&&/^(?:0|[1-9][0-9]{0,29})$/.test(value[field]),'Invalid captured identity field')
 return {...value}
}
function sameIdentity(a,b) {assert.deepEqual(identity(a),identity(b),'Graph identity differs from its witness')}
function encodedArray(rows,initial,maximum) {
 let bytes=initial
 for(let i=0;i<rows.length;i++){
  const text=JSON.stringify(rows[i]);assert.equal(typeof text,'string')
  const size=Buffer.byteLength(text);assert.ok(size<=65536,'Graph/read-set record exceeds its byte bound')
  bytes+=size+(i?1:0);assert.ok(bytes<=maximum,'Graph/read-set encoded budget exceeded')
 }
 return bytes
}

// Pure metadata reconciliation after callers have physically checked every row
// and matched each node's declarations to its authenticated manifest bytes.
// Declaration closure does not establish Node resolution or tool execution safety.
export function reconcileDeclaredGraphReadSet({rootPrefix,seeds,nodes,edges,records}) {
 function path(value,allowPrefix=false) {
  assert.ok(typeof value==='string'&&value.length>0&&Buffer.byteLength(value)<=4096&&!value.includes('\0')&&Buffer.from(value).toString()===value,'Invalid metadata path')
  assert.ok(posix.isAbsolute(value)&&posix.resolve(value)===value&&value.split('/').filter(Boolean).length<=64,'Invalid normalized metadata path')
  assert.ok((allowPrefix&&value===rootPrefix)||value.startsWith(rootPrefix+'/'),'Metadata path is outside selected prefix')
  return value
 }
 path(rootPrefix,true);assert.ok(rootPrefix.length>1&&!rootPrefix.endsWith('/'),'Invalid source prefix')
 function packageBase(value) {
  path(value);const parts=value.slice(rootPrefix.length+1).split('/')
  assert.ok((parts.length===3&&!parts[2].startsWith('@'))||(parts.length===4&&parts[2].startsWith('@')),'Unsupported package-root layout')
  assert.equal(parts[1],'node_modules');return posix.join(rootPrefix,parts[0],'node_modules')
 }
 assert.ok(Array.isArray(seeds),'Invalid seed count')
 const seedCount=seeds.length
 assert.ok(Number.isSafeInteger(seedCount)&&seedCount>=1&&seedCount<=10,'Invalid seed count')
 const roots=Array.from({length:seedCount},(_,index)=>{const value=seeds[index];packageBase(value);return value})
 assert.equal(new Set(roots).size,roots.length,'Duplicate seed')
 for(const value of [nodes,edges,records])assert.ok(Array.isArray(value),'Expected metadata arrays')
 assert.ok(nodes.length>=1&&nodes.length<=512&&edges.length<=4096&&records.length>=1&&records.length<=8192,'Metadata count exceeds its bound')
 assert.ok(roots.length<=nodes.length,'Seed count exceeds graph node count')
 const retainedGraphJsonBytes=encodedArray(edges,encodedArray(nodes,Buffer.byteLength('{"nodes":[],"edges":[]}'),1572864),1572864)
 const retainedWitnessJsonBytes=encodedArray(records,2,1572864)
 const witnesses=new Map(),witnessCounts={directory:0,manifest:0,alias:0,'absent-alias':0}
 function manifest(value,withKind=false) {
  keys(value,withKind?['kind','path','identity','bytes','sha256']:['path','identity','bytes','sha256'])
  path(value.path);assert.ok(value.path.endsWith('/package.json')&&Number.isSafeInteger(value.bytes)&&value.bytes>=0&&value.bytes<=65536)
  assert.match(value.sha256,/^[a-f0-9]{64}$/);identity(value.identity)
 }
 function aliasLiteral(value) {
  assert.ok(typeof value==='string'&&value.length>0&&Buffer.byteLength(value)<=4096&&Buffer.from(value).toString()===value&&!value.includes('\0')&&!value.includes('\\')&&!posix.isAbsolute(value),'Invalid alias literal')
  const parts=value.split('/');assert.ok(parts.every(Boolean));let ordinary=false
  for(const part of parts){if(part==='.'||part==='..')assert.equal(ordinary,false);else ordinary=true}
 }
 for(const row of records){
  object(row);assert.ok(Object.hasOwn(witnessCounts,row.kind),'Invalid witness kind');path(row.path,row.kind==='directory')
  assert.ok(!witnesses.has(row.path),'Duplicate witness path')
  if(row.kind==='directory'){keys(row,['kind','path','identity']);identity(row.identity)}
  else if(row.kind==='manifest')manifest(row,true)
  else if(row.kind==='alias'){keys(row,['kind','path','identity','literalTarget']);identity(row.identity);aliasLiteral(row.literalTarget)}
  else keys(row,['kind','path'])
  witnesses.set(row.path,row);witnessCounts[row.kind]++
 }
 function witness(value,kind) {const row=witnesses.get(value);assert.ok(row&&row.kind===kind,'Missing or wrong-kind graph witness');return row}
 const directories=new Set(),nodeByPath=new Map(),expectedEdges=new Map(),adjacency=new Map()
 function directoryChain(value) {
  path(value,true);directories.add(rootPrefix);let current=rootPrefix
  for(const part of value.slice(rootPrefix.length).split('/').filter(Boolean)){current=posix.join(current,part);directories.add(current)}
 }
 for(const node of nodes){
  keys(node,['path','rootIdentity','manifest','declarations']);packageBase(node.path)
  assert.ok(!nodeByPath.has(node.path),'Duplicate graph node');nodeByPath.set(node.path,node);adjacency.set(node.path,[])
  directoryChain(node.path);sameIdentity(node.rootIdentity,witness(node.path,'directory').identity)
  manifest(node.manifest);assert.equal(node.manifest.path,posix.join(node.path,'package.json'))
  const captured=witness(node.manifest.path,'manifest');sameIdentity(node.manifest.identity,captured.identity)
  assert.equal(node.manifest.bytes,captured.bytes);assert.equal(node.manifest.sha256,captured.sha256)
  object(node.declarations);assert.ok(Object.keys(node.declarations).every(key=>declarationKeys.includes(key)),'Unexpected declaration field')
  const byName=new Map()
  for(const kind of declarationKinds){
   const map=node.declarations[kind];if(map===undefined)continue;object(map)
   for(const [name,specifier]of Object.entries(map)){
    assert.ok(Buffer.byteLength(name)<=1024&&dependencyName.test(name),'Invalid dependency name')
    assert.ok(typeof specifier==='string'&&specifier.length>0&&Buffer.byteLength(specifier)<=4096&&!specifier.includes('\0')&&Buffer.from(specifier).toString()===specifier,'Invalid dependency specifier')
    const descriptors=byName.get(name)??[];descriptors.push({kind,specifier});byName.set(name,descriptors)
   }
  }
  for(const [name,descriptors]of byName)expectedEdges.set(JSON.stringify([node.path,name]),descriptors)
 }
 for(let i=0;i<roots.length;i++)assert.equal(nodes[i].path,roots[i],'Graph must begin with its fixed seeds')
 assert.equal(expectedEdges.size,edges.length,'Declared edge count differs from graph')
 const seenEdges=new Set(),aliases=new Map(),missing=new Set();let unresolvedEdges=0
 for(const edge of edges){
  object(edge);keys(edge,edge.status==='present'?['parent','dependency','declarations','status','alias','target']:['parent','dependency','declarations','status','alias'])
  assert.ok(nodeByPath.has(edge.parent),'Unknown edge parent')
  const key=JSON.stringify([edge.parent,edge.dependency]),expected=expectedEdges.get(key)
  assert.ok(expected&&!seenEdges.has(key),'Missing declaration or duplicate edge');seenEdges.add(key)
  assert.ok(Array.isArray(edge.declarations))
  const declarations=Array.from(edge.declarations,value=>{keys(value,['kind','specifier']);return{kind:value.kind,specifier:value.specifier}})
  assert.deepEqual(declarations,expected,'Edge declarations differ from its parent manifest')
  const aliasPath=posix.join(packageBase(edge.parent),edge.dependency)
  object(edge.alias);assert.equal(edge.alias.path,aliasPath);path(aliasPath);directoryChain(posix.dirname(aliasPath))
  if(edge.status==='missing'){
   keys(edge.alias,['path','absent']);assert.equal(edge.alias.absent,true);witness(aliasPath,'absent-alias')
   unresolvedEdges++;missing.add(aliasPath);aliases.set(aliasPath,'absent-alias')
  }else{
   assert.equal(edge.status,'present');keys(edge.alias,['path','identity','literalTarget']);aliasLiteral(edge.alias.literalTarget)
   const captured=witness(aliasPath,'alias');sameIdentity(edge.alias.identity,captured.identity);assert.equal(edge.alias.literalTarget,captured.literalTarget)
   keys(edge.target,['path','identity']);packageBase(edge.target.path)
   assert.equal(edge.target.path,posix.resolve(posix.dirname(aliasPath),edge.alias.literalTarget),'Alias target differs from graph target')
   assert.ok(nodeByPath.has(edge.target.path),'Present edge target was not traversed')
   sameIdentity(edge.target.identity,witness(edge.target.path,'directory').identity)
   adjacency.get(edge.parent).push(edge.target.path);aliases.set(aliasPath,'alias')
  }
 }
 assert.equal(seenEdges.size,expectedEdges.size)
 const reachable=new Set(roots),queue=[...roots]
 for(let at=0;at<queue.length;at++)for(const target of adjacency.get(queue[at]))if(!reachable.has(target)){reachable.add(target);queue.push(target)}
 assert.equal(reachable.size,nodeByPath.size,'Graph contains unreachable nodes')
 for(const directory of directories)witness(directory,'directory')
 assert.equal(witnessCounts.directory,directories.size,'Unrelated directory witness')
 assert.equal(witnessCounts.manifest,nodes.length,'Unrelated manifest witness')
 assert.equal(witnessCounts.alias+witnessCounts['absent-alias'],aliases.size,'Unrelated alias witness')
 assert.equal(witnessCounts['absent-alias'],missing.size,'Unique unresolved paths differ from absence witnesses')
 return {seedCount:roots.length,nodeCount:nodes.length,edgeCount:edges.length,witnessRows:records.length,witnessCounts,unresolvedEdges,missingAliasPaths:[...missing].sort(),retainedGraphJsonBytes,retainedWitnessJsonBytes,declarationWalkComplete:true,allDeclaredAliasesPresent:unresolvedEdges===0,traversalComplete:unresolvedEdges===0,actualDependencyResolution:false,dependencyGraphAdmitted:false,toolExecutionAdmitted:false}
}
