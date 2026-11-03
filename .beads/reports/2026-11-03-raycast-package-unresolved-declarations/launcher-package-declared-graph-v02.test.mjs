import test from 'node:test'
import assert from 'node:assert/strict'
import { collectDeclaredSiblingGraph } from './launcher-package-declared-graph-02.mjs'

const root='/snapshot/node_modules/.pnpm/island@1.0.0/node_modules/island'
const identity={dev:'1',ino:'2',uid:'501',mode:'33188',size:'80',mtimeNs:'1',ctimeNs:'1'}
const node={path:root,rootIdentity:{...identity,ino:'3',mode:'16877',size:'96'},manifest:{path:root+'/package.json',bytes:80,sha256:'a'.repeat(64),identity},declarations:{name:'island',version:'1.0.0',dependencies:{}}}

test('records an isolated seed as a sealed read-only declaration candidate',()=>{
 const result=collectDeclaredSiblingGraph({
  readNode(path){assert.equal(path,root);return node},
  readEdge(){throw new Error('An isolated package has no declared aliases')},
  finish(){return {complete:true,nodesStable:true,aliasesStable:true}},
 },{rootPrefix:'/snapshot/node_modules/.pnpm',roots:[root]})
 assert.deepEqual(result.nodes,[node])
 assert.deepEqual(result.edges,[])
 assert.equal(result.sourceSeal.complete,true)
 assert.equal(result.traversalComplete,true)
 assert.equal(result.actualDependencyResolution,false)
 assert.equal(result.dependencyGraphAdmitted,false)
 assert.equal(result.toolExecutionAdmitted,false)
})
