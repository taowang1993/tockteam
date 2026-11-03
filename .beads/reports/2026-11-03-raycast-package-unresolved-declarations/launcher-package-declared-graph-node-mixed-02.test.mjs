import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collectDeclaredSiblingGraph } from './launcher-package-declared-graph-02.mjs'
import { createDeclaredGraphNodeFixture } from './launcher-package-declared-graph-node-fixture-02.mjs'

test('captures mixed missing and present real sibling aliases as unresolved graph data', () => {
  const fixture = createDeclaredGraphNodeFixture('mixed')
  try {
    const result = collectDeclaredSiblingGraph(fixture.ports, {
      rootPrefix: fixture.rootPrefix,
      roots: [fixture.parentRoot],
      maxNodes: 2,
      maxEdges: 2,
    })
    assert.deepEqual(result.nodes.map(node => node.path), [fixture.parentRoot, fixture.leafRoot])
    assert.equal(result.nodes.length, 2)
    assert.equal(result.edges.length, 2)
    assert.deepEqual(result.edges.map(edge => edge.dependency), ['a-missing', 'leaf'])
    assert.deepEqual(result.edges.map(edge => edge.status), ['missing', 'present'])
    assert.deepEqual(result.edges[0].declarations, [{ kind: 'dependencies', specifier: '1' }])
    assert.equal(result.edges[0].alias.path, fixture.parentModules + '/a-missing')
    assert.equal(result.edges[0].alias.absent, true)
    assert.equal(Object.hasOwn(result.edges[0], 'target'), false)
    assert.equal(result.edges[1].declarations[0].specifier, '1.0.0')
    assert.equal(result.edges[1].target.path, fixture.leafRoot)
    assert.equal(result.sourceSeal.complete, true)
    const absent = result.sourceSeal.witnesses.filter(witness => witness.kind === 'absent-alias')
    const unresolvedAliasPaths = result.edges.filter(edge => edge.status === 'missing').map(edge => edge.alias.path)
    assert.equal(absent.length, 1)
    assert.deepEqual(absent.map(witness => witness.path), unresolvedAliasPaths)
    assert.equal(result.sourceSeal.witnesses.filter(witness => witness.kind === 'manifest').length, 2)
    assert.equal(result.declarationWalkComplete, true)
    assert.equal(result.unresolvedEdges, 1)
    assert.equal(result.allDeclaredAliasesPresent, false)
    assert.equal(result.traversalComplete, false)
    assert.equal(result.actualDependencyResolution, false)
    assert.equal(result.dependencyGraphAdmitted, false)
    assert.equal(result.toolExecutionAdmitted, false)
    const bytes = Buffer.byteLength(JSON.stringify({ nodes: result.nodes, edges: result.edges }))
    assert.equal(result.retainedGraphJsonBytes, bytes)
    assert.ok(bytes <= result.maxEncodedBytes)
  } finally {
    fixture.cleanup()
  }
})
