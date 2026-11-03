import assert from 'node:assert/strict'
import { test } from 'node:test'
import { reconcileDeclaredGraphReadSet } from './launcher-package-declared-graph-read-set-02.mjs'
import { createMultiRootReadSetFixture } from './launcher-package-multi-root-read-set-fixture-01.mjs'

test('reconciles a multi-root shared cycle with a complete read set', () => {
  const fixture = createMultiRootReadSetFixture()
  const result = reconcileDeclaredGraphReadSet(fixture)
  assert.equal(result.seedCount, 2)
  assert.equal(result.nodeCount, 3)
  assert.equal(result.edgeCount, 3)
  assert.equal(result.witnessRows, 16)
  assert.deepEqual(result.witnessCounts, { directory: 10, manifest: 3, alias: 3, 'absent-alias': 0 })
  assert.equal(result.retainedGraphJsonBytes, Buffer.byteLength(JSON.stringify({ nodes: fixture.nodes, edges: fixture.edges })))
  assert.equal(result.retainedWitnessJsonBytes, Buffer.byteLength(JSON.stringify(fixture.records)))
  assert.equal(result.unresolvedEdges, 0)
  assert.deepEqual(result.missingAliasPaths, [])
  assert.equal(result.declarationWalkComplete, true)
  assert.equal(result.allDeclaredAliasesPresent, true)
  assert.equal(result.traversalComplete, true)
  assert.equal(result.actualDependencyResolution, false)
  assert.equal(result.dependencyGraphAdmitted, false)
  assert.equal(result.toolExecutionAdmitted, false)
})
