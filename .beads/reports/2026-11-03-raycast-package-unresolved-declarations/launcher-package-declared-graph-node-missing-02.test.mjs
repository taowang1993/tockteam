import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collectDeclaredSiblingGraph } from './launcher-package-declared-graph-02.mjs'
import { createDeclaredGraphNodeFixture } from './launcher-package-declared-graph-node-fixture-01.mjs'

test('seals a missing ordinary alias as unresolved data in a private filesystem fixture',()=>{
 const fixture=createDeclaredGraphNodeFixture('missing')
 try {
  const result=collectDeclaredSiblingGraph(fixture.ports,{rootPrefix:fixture.rootPrefix,roots:[fixture.parentRoot],maxNodes:1,maxEdges:1})
  assert.deepEqual(result.nodes.map(node=>node.path),[fixture.parentRoot])
  assert.equal(result.edges.length,1)
  assert.equal(result.edges[0].status,'missing')
  assert.deepEqual(result.edges[0].declarations,[{kind:'dependencies',specifier:'1.0.0'}])
  assert.deepEqual(result.edges[0].alias,{path:fixture.parentAliasPath,absent:true})
  assert.equal(result.sourceSeal.complete,true)
  assert.ok(result.sourceSeal.witnesses.some(row=>row.kind==='absent-alias'&&row.path===fixture.parentAliasPath))
  assert.equal(result.sourceSeal.witnesses.filter(row=>row.kind==='manifest').length,1)
  assert.ok(!result.sourceSeal.witnesses.some(row=>row.path===fixture.leafManifest))
  assert.equal(result.declarationWalkComplete,true)
  assert.equal(result.unresolvedEdges,1)
  assert.equal(result.allDeclaredAliasesPresent,false)
  assert.equal(result.traversalComplete,false)
  assert.equal(result.actualDependencyResolution,false)
  assert.equal(result.dependencyGraphAdmitted,false)
  assert.equal(result.toolExecutionAdmitted,false)
  assert.equal(result.retainedGraphJsonBytes,Buffer.byteLength(JSON.stringify({nodes:result.nodes,edges:result.edges})))
 } finally {fixture.cleanup()}
})
