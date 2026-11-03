import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collectDeclaredSiblingGraph } from './launcher-package-declared-graph-01.mjs'
import { createDeclaredGraphNodeFixture } from './launcher-package-declared-graph-node-fixture-01.mjs'

function collect(fixture, ports = fixture.ports) {
  return collectDeclaredSiblingGraph(ports, { rootPrefix:fixture.rootPrefix, roots:[fixture.parentRoot] })
}

test('captures a two-node dependency cycle without duplicating nodes', () => {
  const fixture = createDeclaredGraphNodeFixture('cycle')
  try {
    const result = collect(fixture)
    assert.equal(result.nodes.length, 2)
    assert.deepEqual(result.nodes.map(node => node.path).sort(), [fixture.parentRoot, fixture.leafRoot].sort())
    assert.equal(result.edges.length, 2)
    assert.deepEqual(result.edges.map(edge => edge.dependency).sort(), ['leaf', 'parent'])
    assert.equal(result.sourceSeal.complete, true)
    assert.equal(result.traversalComplete, true)
    assert.equal(result.actualDependencyResolution, false)
    assert.equal(result.dependencyGraphAdmitted, false)
    assert.equal(result.toolExecutionAdmitted, false)
  } finally { fixture.cleanup() }
})

test('rejects a missing sibling alias', () => {
  const fixture = createDeclaredGraphNodeFixture('missing')
  try { assert.throws(() => collect(fixture), /Missing aliases/i) }
  finally { fixture.cleanup() }
})

test('rejects a sibling alias target outside the selected prefix before target access', () => {
  const fixture = createDeclaredGraphNodeFixture('outside')
  try { assert.throws(() => collect(fixture), /outside.*prefix/i) }
  finally { fixture.cleanup() }
})

test('rejects an oversized manifest before parsing it', () => {
  const fixture = createDeclaredGraphNodeFixture('oversize')
  try { assert.throws(() => collect(fixture), /input byte bound/i) }
  finally { fixture.cleanup() }
})

test('rejects a symlink where a regular manifest is required', () => {
  const fixture = createDeclaredGraphNodeFixture('symlink-manifest')
  try { assert.throws(() => collect(fixture), /regular manifest/i) }
  finally { fixture.cleanup() }
})

function rejectsMutationAtFinish(fixture, mutate) {
  let finishCalled = false, finishThrew = false
  const ports = {
    readNode: fixture.ports.readNode,
    readEdge(...args) {
      const edge = fixture.ports.readEdge(...args)
      mutate()
      return edge
    },
    finish(...args) {
      finishCalled = true
      try { return fixture.ports.finish(...args) }
      catch (error) { finishThrew = true; throw error }
    },
  }
  assert.throws(() => collect(fixture, ports))
  assert.equal(finishCalled, true)
  assert.equal(finishThrew, true)
}

test('finish rejects a parent manifest changed after its node and edge were read', () => {
  const fixture = createDeclaredGraphNodeFixture()
  try { rejectsMutationAtFinish(fixture, fixture.mutateParentManifest) }
  finally { fixture.cleanup() }
})

test('finish rejects an alias literal replaced after its edge was read', () => {
  const fixture = createDeclaredGraphNodeFixture()
  try { rejectsMutationAtFinish(fixture, fixture.mutateParentAliasLiteral) }
  finally { fixture.cleanup() }
})

test('finish rejects a parent directory mode changed after its node and edge were read', () => {
  const fixture = createDeclaredGraphNodeFixture()
  try { rejectsMutationAtFinish(fixture, fixture.mutateParentDirectoryMode) }
  finally { fixture.cleanup() }
})

test('a repeated finish rechecks manifests after an earlier complete seal', () => {
  const fixture = createDeclaredGraphNodeFixture()
  try {
    assert.equal(collect(fixture).sourceSeal.complete, true)
    fixture.mutateParentManifest()
    assert.throws(() => fixture.ports.finish(), /Recorded manifest/)
  } finally { fixture.cleanup() }
})
