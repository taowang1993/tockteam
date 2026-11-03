import assert from 'node:assert/strict'
import { posix } from 'node:path'

// Initial ordinary-dependency slice only. A filesystem adapter, port/identity
// validation, encoding caps and execution admission are not implemented.
function normalizedPath(value,label) {
 const reason='Invalid normalized '+label
 assert.ok(typeof value==='string'&&value.length>0&&Buffer.byteLength(value)<=4096&&!value.includes('\0')&&Buffer.from(value).toString()===value,reason)
 assert.ok(posix.isAbsolute(value)&&posix.resolve(value)===value&&value.split('/').filter(Boolean).length<=64,reason)
 return value
}

export function collectDeclaredSiblingGraph(ports, options) {
 const rootPrefix=normalizedPath(options.rootPrefix,'root prefix')
 assert.ok(rootPrefix.length>1&&!rootPrefix.endsWith('/'),'Invalid normalized root prefix')
 assert.equal(options.roots.length,1,'Only one seed is implemented')
 const maxNodes=options.maxNodes??512
 assert.ok(Number.isSafeInteger(maxNodes)&&maxNodes>=1&&maxNodes<=512,'Invalid node count bound')
 const maxEdges=options.maxEdges??4096
 assert.ok(Number.isSafeInteger(maxEdges)&&maxEdges>=0&&maxEdges<=4096,'Invalid edge count bound')
 const queue=[options.roots[0]],queued=new Set(queue),nodes=[],edges=[]
 for(let at=0;at<queue.length;at++) {
  const path=normalizedPath(queue[at],'package path')
  assert.ok(path.startsWith(rootPrefix+'/'),'Package is outside the selected prefix')
  const node=ports.readNode(path)
  assert.equal(node.path,path)
  for(const kind of ['optionalDependencies','peerDependencies'])assert.equal(Object.keys(node.declarations[kind]??{}).length,0,'This declaration kind is not implemented')
  nodes.push(node)
  for(const [name,specifier]of Object.entries(node.declarations.dependencies??{}).sort(([a],[b])=>a.localeCompare(b,'en'))) {
   assert.ok(edges.length<maxEdges,'Edge count exceeds its bound')
   const declarations=[{kind:'dependencies',specifier}],edge=ports.readEdge(node,name,declarations)
   assert.equal(edge.parent,path);assert.equal(edge.dependency,name);assert.deepEqual(edge.declarations,declarations)
   assert.equal(edge.status,'present','Missing aliases are not implemented')
   const target=normalizedPath(edge.target.path,'target path')
   assert.ok(target.startsWith(rootPrefix+'/'),'Target is outside the selected prefix')
   edges.push(edge)
   if(!queued.has(target)){assert.ok(queued.size<maxNodes,'Node count exceeds its bound');queued.add(target);queue.push(target)}
  }
 }
 const sourceSeal=ports.finish()
 assert.equal(sourceSeal.complete,true,'Source postread is incomplete')
 return {nodes,edges,sourceSeal,traversalComplete:true,actualDependencyResolution:false,dependencyGraphAdmitted:false,toolExecutionAdmitted:false}
}
