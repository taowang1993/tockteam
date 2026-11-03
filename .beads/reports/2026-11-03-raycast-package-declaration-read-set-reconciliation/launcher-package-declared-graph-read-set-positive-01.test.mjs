import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { collectDeclaredSiblingGraph } from './launcher-package-declared-graph-02.mjs'
import { createDeclaredGraphNodeFixture } from './launcher-package-declared-graph-node-fixture-02.mjs'
import { reconcileDeclaredGraphReadSet } from './launcher-package-declared-graph-read-set-01.mjs'

test('reconciles a mixed graph and its captured read set across JSON realms', () => {
  const fixture = createDeclaredGraphNodeFixture('mixed')
  try {
    const graph = collectDeclaredSiblingGraph(fixture.ports, {
      rootPrefix: fixture.rootPrefix,
      roots: [fixture.parentRoot],
      maxNodes: 2,
      maxEdges: 2,
    })
    assert.equal(graph.sourceSeal.complete, true)
    const input = runInNewContext('JSON.parse(text)', {
      text: JSON.stringify({ nodes: graph.nodes, edges: graph.edges, records: graph.sourceSeal.witnesses }),
    }, { timeout: 1000 })
    assert.notEqual(Object.getPrototypeOf(input), Object.prototype)
    const result = reconcileDeclaredGraphReadSet({
      rootPrefix: fixture.rootPrefix,
      seed: fixture.parentRoot,
      nodes: input.nodes,
      edges: input.edges,
      records: input.records,
    })
    assert.equal(result.nodeCount, 2)
    assert.equal(result.edgeCount, 2)
    assert.equal(result.witnessRows, graph.sourceSeal.witnesses.length)
    assert.equal(result.witnessCounts.manifest, 2)
    assert.equal(result.witnessCounts.alias, 1)
    assert.equal(result.witnessCounts['absent-alias'], 1)
    assert.ok(result.witnessCounts.directory > 0)
    assert.equal(result.unresolvedEdges, 1)
    assert.deepEqual(result.missingAliasPaths, [fixture.parentModules + '/a-missing'])
    assert.equal(result.retainedGraphJsonBytes, graph.retainedGraphJsonBytes)
    assert.equal(result.retainedWitnessJsonBytes, graph.sourceSeal.retainedWitnessJsonBytes)
    assert.equal(result.declarationWalkComplete, true)
    assert.equal(result.allDeclaredAliasesPresent, false)
    assert.equal(result.traversalComplete, false)
    assert.equal(result.actualDependencyResolution, false)
    assert.equal(result.dependencyGraphAdmitted, false)
    assert.equal(result.toolExecutionAdmitted, false)
  } finally {
    fixture.cleanup()
  }
})
