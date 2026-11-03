import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collectDeclaredSiblingGraph } from './launcher-package-declared-graph-02.mjs'
import { createDeclaredGraphNodeFixture } from './launcher-package-declared-graph-node-fixture-02.mjs'
import { reconcileDeclaredGraphReadSet } from './launcher-package-declared-graph-read-set-01.mjs'

function withGraph(check,variant='mixed') {
 const fixture=createDeclaredGraphNodeFixture(variant)
 try {
  const graph=collectDeclaredSiblingGraph(fixture.ports,{rootPrefix:fixture.rootPrefix,roots:[fixture.parentRoot],maxNodes:2,maxEdges:2})
  const input=JSON.parse(JSON.stringify({rootPrefix:fixture.rootPrefix,seed:fixture.parentRoot,nodes:graph.nodes,edges:graph.edges,records:graph.sourceSeal.witnesses}))
  check(input,fixture)
 } finally {fixture.cleanup()}
}
const cases=[
 ['an omitted missing declaration',input=>input.edges.shift()],
 ['a changed declaration specifier',input=>input.edges[0].declarations[0].specifier='changed'],
 ['a present target omitted from nodes',input=>input.nodes.pop()],
 ['a node manifest digest differing from its witness',input=>input.nodes[0].manifest.sha256='0'.repeat(64)],
 ['a node identity differing from its witness',input=>input.nodes[0].rootIdentity.ino='0'],
 ['a target identity differing from its witness',input=>input.edges[1].target.identity.ino='0'],
 ['an unrelated absence witness',input=>input.records.push({kind:'absent-alias',path:input.rootPrefix+'/unrelated'})],
 ['a duplicate witness path',input=>input.records.push({...input.records[0]})],
 ['a duplicate declared edge',input=>input.edges[1]=JSON.parse(JSON.stringify(input.edges[0]))],
 ['an omitted ancestor directory witness',input=>input.records=input.records.filter(row=>row.path!==input.rootPrefix)],
 ['an unrelated directory witness',input=>input.records.push({...input.records.find(row=>row.kind==='directory'),path:input.rootPrefix+'/unrelated'})],
 ['a false missing status for a captured present alias',input=>{const edge=input.edges[1];edge.status='missing';edge.alias={path:edge.alias.path,absent:true};delete edge.target}],
 ['an alias target outside the selected prefix',input=>input.edges[1].target.path='/outside/node_modules/leaf'],
 ['an unexpected alias field',input=>input.edges[1].alias.extra=true],
 ['an unexpected node declaration field',input=>input.nodes[0].declarations.scripts={}],
 ['an unreferenced reached node',input=>{input.nodes[0].declarations={};input.edges=[]}],
]
for(const [name,mutate]of cases)test('rejects '+name,()=>withGraph(input=>{
 mutate(input);assert.throws(()=>reconcileDeclaredGraphReadSet(input),{code:'ERR_ASSERTION'})
}))
test('accepts a fully present tiny graph while keeping execution admission false',()=>withGraph(input=>{
 const result=reconcileDeclaredGraphReadSet(input)
 assert.equal(result.declarationWalkComplete,true);assert.equal(result.unresolvedEdges,0)
 assert.deepEqual(result.missingAliasPaths,[]);assert.equal(result.allDeclaredAliasesPresent,true);assert.equal(result.traversalComplete,true)
 assert.equal(result.actualDependencyResolution,false);assert.equal(result.dependencyGraphAdmitted,false);assert.equal(result.toolExecutionAdmitted,false)
},'ordinary'))
test('enforces count limits before processing oversized metadata arrays',()=>withGraph(input=>{
 for(const [key,count]of [['nodes',513],['edges',4097],['records',8193]]){
  const changed={...input,[key]:Array(count).fill(input[key][0])}
  assert.throws(()=>reconcileDeclaredGraphReadSet(changed),/Metadata count exceeds its bound/)
 }
}))
test('enforces per-record and cumulative encoded witness budgets',()=>withGraph(input=>{
 assert.throws(()=>reconcileDeclaredGraphReadSet({...input,records:[{padding:'x'.repeat(65536)}]}),/record exceeds its byte bound/)
 const records=Array.from({length:26},()=>({padding:'x'.repeat(65000)}))
 assert.throws(()=>reconcileDeclaredGraphReadSet({...input,records}),/encoded budget exceeded/)
}))
test('counts shared unresolved alias metadata once while retaining both declaration edges',()=>withGraph(input=>{
 // Synthetic metadata projection tests path de-duplication only; no filesystem or manifest-content admission.
 const [parent,oldLeaf]=input.nodes,leafPath=parent.path.slice(0,parent.path.lastIndexOf('/'))+'/actual-leaf'
 const leaf={...oldLeaf,path:leafPath,manifest:{...oldLeaf.manifest,path:leafPath+'/package.json'},declarations:{dependencies:{'a-missing':'1'}}}
 const missing=input.edges[0],present={...input.edges[1],alias:{...input.edges[1].alias,literalTarget:'./actual-leaf'},target:{path:leafPath,identity:leaf.rootIdentity}}
 const edges=[missing,present,{...missing,parent:leafPath}],directoryId=input.records.find(row=>row.kind==='directory').identity
 const paths=[input.rootPrefix,parent.path.slice(0,parent.path.indexOf('/node_modules/',input.rootPrefix.length)),parent.path.slice(0,parent.path.lastIndexOf('/')),parent.path,leafPath]
 const records=[...new Set(paths)].map(path=>({kind:'directory',path,identity:path===parent.path?parent.rootIdentity:path===leafPath?leaf.rootIdentity:directoryId}))
 records.push(...[parent,leaf].map(node=>({kind:'manifest',...node.manifest})),{kind:'alias',...present.alias},{kind:'absent-alias',path:missing.alias.path})
 const result=reconcileDeclaredGraphReadSet({...input,nodes:[parent,leaf],edges,records})
 assert.equal(result.unresolvedEdges,2);assert.equal(result.witnessCounts['absent-alias'],1)
 assert.deepEqual(result.missingAliasPaths,[missing.alias.path]);assert.equal(result.traversalComplete,false)
}))
