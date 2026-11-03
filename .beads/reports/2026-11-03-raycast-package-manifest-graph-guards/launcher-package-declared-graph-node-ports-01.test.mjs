import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { collectDeclaredSiblingGraph } from './launcher-package-declared-graph-01.mjs'
import { createDeclaredGraphNodeFixture } from './launcher-package-declared-graph-node-fixture-01.mjs'

const hash = bytes => createHash('sha256').update(bytes).digest('hex')

test('reads one declared dependency from a private sibling-package fixture', () => {
  const fixture = createDeclaredGraphNodeFixture()
  const { parentRoot, leafRoot, parentManifest, leafManifest, parentBytes, leafBytes, parentAliasPath, parentLiteral } = fixture
  const parentRootIdentity = fixture.identity(parentRoot)
  const leafRootIdentity = fixture.identity(leafRoot)
  const parentManifestIdentity = fixture.identity(parentManifest)
  const leafManifestIdentity = fixture.identity(leafManifest)
  const aliasIdentity = fixture.identity(parentAliasPath)
  try {
    const result = collectDeclaredSiblingGraph(fixture.ports, { rootPrefix:fixture.rootPrefix, roots:[parentRoot] })

    assert.equal(result.nodes.length, 2)
    assert.deepEqual(result.nodes.map(node => node.path), [parentRoot, leafRoot])
    assert.deepEqual(result.nodes.map(node => node.rootIdentity), [parentRootIdentity, leafRootIdentity])
    assert.deepEqual(result.nodes.map(node => node.manifest.path), [parentManifest, leafManifest])
    assert.deepEqual(result.nodes.map(node => node.manifest.bytes), [parentBytes.length, leafBytes.length])
    assert.deepEqual(result.nodes.map(node => node.manifest.sha256), [hash(parentBytes), hash(leafBytes)])
    assert.deepEqual(result.nodes.map(node => node.manifest.identity), [parentManifestIdentity, leafManifestIdentity])
    assert.deepEqual(result.nodes[0].declarations, { name:'parent', version:'1.0.0', dependencies:{leaf:'1.0.0'} })
    assert.deepEqual(result.nodes[1].declarations, { name:'leaf', version:'1.0.0' })
    assert.equal(result.edges.length, 1)
    assert.equal(result.edges[0].parent, parentRoot)
    assert.equal(result.edges[0].dependency, 'leaf')
    assert.deepEqual(result.edges[0].declarations, [{ kind:'dependencies', specifier:'1.0.0' }])
    assert.equal(result.edges[0].status, 'present')
    assert.equal(result.edges[0].alias.path, parentAliasPath)
    assert.deepEqual(result.edges[0].alias.identity, aliasIdentity)
    assert.equal(result.edges[0].alias.literalTarget, parentLiteral)
    assert.deepEqual(result.edges[0].target, { path:leafRoot, identity:leafRootIdentity })
    assert.equal(result.sourceSeal.complete, true)
    assert.equal(result.traversalComplete, true)
    assert.equal(result.actualDependencyResolution, false)
    assert.equal(result.dependencyGraphAdmitted, false)
    assert.equal(result.toolExecutionAdmitted, false)
  } finally {
    fixture.cleanup()
  }
})
