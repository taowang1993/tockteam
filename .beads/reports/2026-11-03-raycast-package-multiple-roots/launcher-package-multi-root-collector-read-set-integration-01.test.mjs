import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collectDeclaredSiblingGraph } from './launcher-package-declared-graph-03.mjs'
import { reconcileDeclaredGraphReadSet } from './launcher-package-declared-graph-read-set-02.mjs'
import { createMultiRootReadSetFixture } from './launcher-package-multi-root-read-set-fixture-01.mjs'

test('reconciles a collected multi-root graph with its complete synthetic witnesses', () => {
 const fixture=createMultiRootReadSetFixture(),byPath=new Map(fixture.nodes.map(node=>[node.path,node])),byEdge=new Map(fixture.edges.map(edge=>[JSON.stringify([edge.parent,edge.dependency]),edge])),calls=[]
 const ports={
  readNode(path){calls.push(['node',path]);assert.ok(byPath.has(path));return byPath.get(path)},
  readEdge(node,name,declarations){const edge=byEdge.get(JSON.stringify([node.path,name]));assert.ok(edge);assert.deepEqual(edge.declarations,declarations);return edge},
  finish(){calls.push(['finish']);return{complete:true}}
 }
 const graph=collectDeclaredSiblingGraph(ports,{rootPrefix:fixture.rootPrefix,roots:fixture.seeds,maxNodes:3,maxEdges:3})
 const result=reconcileDeclaredGraphReadSet({...fixture,nodes:graph.nodes,edges:graph.edges})
 assert.deepEqual(calls,[...fixture.nodes.map(node=>['node',node.path]),['finish']])
 assert.equal(result.seedCount,2);assert.equal(result.nodeCount,3);assert.equal(result.edgeCount,3);assert.equal(result.witnessRows,16)
 assert.equal(result.retainedGraphJsonBytes,graph.retainedGraphJsonBytes)
 assert.equal(result.declarationWalkComplete,true);assert.equal(result.unresolvedEdges,0)
 assert.equal(result.actualDependencyResolution,false);assert.equal(result.dependencyGraphAdmitted,false);assert.equal(result.toolExecutionAdmitted,false)
})
