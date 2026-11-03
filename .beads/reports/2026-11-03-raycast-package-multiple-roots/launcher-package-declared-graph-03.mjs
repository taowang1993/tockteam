import assert from 'node:assert/strict'
import { posix } from 'node:path'
import { types } from 'node:util'

// Pure declaration walk. Trusted source ports own filesystem validation.
// Missing declarations remain unresolved data; execution is never admitted.
function synchronousResult(value) {
 assert.ok(typeof value?.then!=='function','Graph port results must be synchronous data')
 return value
}

function normalizedPath(value,label) {
 const reason='Invalid normalized '+label
 assert.ok(typeof value==='string'&&value.length>0&&Buffer.byteLength(value)<=4096&&!value.includes('\0')&&Buffer.from(value).toString()===value,reason)
 assert.ok(posix.isAbsolute(value)&&posix.resolve(value)===value&&value.split('/').filter(Boolean).length<=64,reason)
 return value
}

export function collectDeclaredSiblingGraph(ports, options) {
 for(const name of ['readNode','readEdge','finish']) assert.ok(typeof ports?.[name]==='function'&&!types.isAsyncFunction(ports[name]),'Graph ports must be synchronous functions')
 const rootPrefix=normalizedPath(options.rootPrefix,'root prefix')
 assert.ok(rootPrefix.length>1&&!rootPrefix.endsWith('/'),'Invalid normalized root prefix')
 const inputRoots=options.roots
 assert.ok(Array.isArray(inputRoots),'Invalid seed root count')
 const seedCount=inputRoots.length
 assert.ok(Number.isSafeInteger(seedCount)&&seedCount>=1&&seedCount<=10,'Invalid seed root count')
 const roots=Array.from({length:seedCount},(_,index)=>normalizedPath(inputRoots[index],'seed path'))
 assert.equal(new Set(roots).size,roots.length,'Duplicate seed root')
 assert.ok(roots.every(path=>path.startsWith(rootPrefix+'/')),'Seed is outside selected prefix')
 const maxNodes=options.maxNodes??512
 assert.ok(Number.isSafeInteger(maxNodes)&&maxNodes>=1&&maxNodes<=512,'Invalid node count bound')
 assert.ok(roots.length<=maxNodes,'Seed count exceeds its node bound')
 const maxEdges=options.maxEdges??4096
 assert.ok(Number.isSafeInteger(maxEdges)&&maxEdges>=0&&maxEdges<=4096,'Invalid edge count bound')
 const queue=[...roots],queued=new Set(queue),nodes=[],edges=[]
 const emptyBytes=Buffer.byteLength(JSON.stringify({nodes:[],edges:[]})),maxEncodedBytes=options.maxEncodedBytes??3932160
 assert.ok(Number.isSafeInteger(maxEncodedBytes)&&maxEncodedBytes>=emptyBytes&&maxEncodedBytes<=3932160,'Invalid encoded graph budget')
 let retainedGraphJsonBytes=emptyBytes,unresolvedEdges=0
 function retain(list,value) {
  const text=JSON.stringify(value)
  assert.equal(typeof text,'string','Graph records must be JSON data')
  const bytes=Buffer.byteLength(text),cost=bytes+(list.length?1:0)
  assert.ok(bytes<=65536,'Graph record exceeds its byte bound')
  assert.ok(retainedGraphJsonBytes+cost<=maxEncodedBytes,'Encoded graph budget exceeded')
  // Store a private JSON snapshot so later callback changes to their own input
  // records cannot change the measured retained arrays. This is not a heap cap.
  const snapshot=JSON.parse(text)
  list.push(snapshot);retainedGraphJsonBytes+=cost
  return snapshot
 }
 for(let at=0;at<queue.length;at++) {
  const path=normalizedPath(queue[at],'package path')
  assert.ok(path.startsWith(rootPrefix+'/'),'Package is outside the selected prefix')
  const rawNode=synchronousResult(ports.readNode(path)),node=retain(nodes,rawNode)
  assert.equal(node.path,path)
  assert.ok(node.declarations&&typeof node.declarations==='object'&&!Array.isArray(node.declarations),'Invalid declarations object')
  for(const kind of ['dependencies','optionalDependencies','peerDependencies']) {
   const map=node.declarations[kind]
   assert.ok(map===undefined||(map!==null&&typeof map==='object'&&!Array.isArray(map)),'Invalid declaration map')
  }
  const byName=new Map()
  for(const kind of ['dependencies','optionalDependencies','peerDependencies']) {
   for(const [name,specifier]of Object.entries(node.declarations[kind]??{})) {
    assert.ok(typeof name==='string'&&Buffer.byteLength(name)<=1024&&/^(?:@[A-Za-z0-9][A-Za-z0-9._-]*\/)?[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name),'Invalid dependency name')
    assert.ok(typeof specifier==='string'&&specifier.length>0&&Buffer.byteLength(specifier)<=4096&&!specifier.includes('\0')&&Buffer.from(specifier).toString()===specifier,'Invalid dependency specifier')
    const descriptors=byName.get(name)??[]
    descriptors.push({kind,specifier});byName.set(name,descriptors)
   }
  }
  for(const [name,declarations]of [...byName].sort(([a],[b])=>a.localeCompare(b,'en'))) {
   assert.ok(edges.length<maxEdges,'Edge count exceeds its bound')
   const edge=synchronousResult(ports.readEdge(rawNode,name,declarations))
   assert.equal(edge.parent,path);assert.equal(edge.dependency,name);assert.deepEqual(edge.declarations,declarations)
   if(edge.status==='missing') {
    assert.equal(edge.alias?.absent,true,'Missing alias requires an absence record')
    const alias=normalizedPath(edge.alias.path,'alias path')
    assert.ok(alias.startsWith(rootPrefix+'/'),'Alias is outside the selected prefix')
    assert.equal(edge.target,undefined,'Missing alias cannot name a target')
    retain(edges,edge);unresolvedEdges++;continue
   }
   assert.equal(edge.status,'present','Invalid alias status')
   const target=normalizedPath(edge.target.path,'target path')
   assert.ok(target.startsWith(rootPrefix+'/'),'Target is outside the selected prefix')
   retain(edges,edge)
   if(!queued.has(target)){assert.ok(queued.size<maxNodes,'Node count exceeds its bound');queued.add(target);queue.push(target)}
  }
 }
 const sourceSeal=synchronousResult(ports.finish())
 assert.equal(sourceSeal.complete,true,'Source postread is incomplete')
 return {nodes,edges,sourceSeal,retainedGraphJsonBytes,maxEncodedBytes,noTotalHeapBoundClaim:true,declarationWalkComplete:true,unresolvedEdges,allDeclaredAliasesPresent:unresolvedEdges===0,traversalComplete:unresolvedEdges===0,actualDependencyResolution:false,dependencyGraphAdmitted:false,toolExecutionAdmitted:false}
}
