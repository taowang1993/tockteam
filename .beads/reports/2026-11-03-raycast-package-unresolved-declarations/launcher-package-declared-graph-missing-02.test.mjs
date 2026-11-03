import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collectDeclaredSiblingGraph } from './launcher-package-declared-graph-02.mjs'

const rootPrefix = '/snapshot/node_modules/.pnpm'
const parentRoot = rootPrefix + '/parent@1.0.0/node_modules/parent'
const aliasBase = rootPrefix + '/parent@1.0.0/node_modules'
const identity = ({ ino, mode, size = 0 }) => ({
  dev: '1', ino: String(ino), uid: '501', mode: String(mode), size: String(size),
  mtimeNs: '1', ctimeNs: '1',
})
const parent = {
  path: parentRoot,
  rootIdentity: identity({ ino: 10, mode: 0o40755 }),
  manifest: {
    path: parentRoot + '/package.json', bytes: 80, sha256: 'a'.repeat(64),
    identity: identity({ ino: 11, mode: 0o100644, size: 80 }),
  },
  declarations: { name: 'parent', version: '1.0.0', optionalDependencies: { leaf: '^1.0.0' } },
}
const declarations = [{ kind: 'optionalDependencies', specifier: '^1.0.0' }]
const edge = {
  parent: parentRoot,
  dependency: 'leaf',
  declarations,
  status: 'missing',
  alias: { path: aliasBase + '/leaf', absent: true },
}
const sourceSeal = { complete: true, nodeCount: 1, aliasCount: 1 }

test('retains an unresolved optional declaration without reading a target or admitting execution', () => {
  const calls = []
  const ports = {
    readNode(path) {
      calls.push('readNode')
      assert.equal(path, parentRoot)
      return parent
    },
    readEdge(parentNode, name, rawDeclarations) {
      calls.push('readEdge')
      assert.equal(parentNode.path, parentRoot)
      assert.equal(name, 'leaf')
      assert.deepEqual(rawDeclarations, declarations)
      return edge
    },
    finish() { calls.push('finish'); return sourceSeal },
  }
  const result = collectDeclaredSiblingGraph(ports, { rootPrefix, roots: [parentRoot], maxNodes: 1, maxEdges: 1 })
  assert.deepEqual(calls, ['readNode', 'readEdge', 'finish'])
  assert.deepEqual(result.nodes, [parent])
  assert.deepEqual(result.edges, [edge])
  assert.deepEqual(result.edges[0].declarations, declarations)
  assert.equal(result.edges[0].status, 'missing')
  assert.equal(result.edges[0].alias.absent, true)
  assert.equal(result.declarationWalkComplete, true)
  assert.equal(result.unresolvedEdges, 1)
  assert.equal(result.allDeclaredAliasesPresent, false)
  assert.equal(result.traversalComplete, false)
  assert.deepEqual(result.sourceSeal, sourceSeal)
  assert.equal(result.sourceSeal.complete, true)
  assert.equal(result.actualDependencyResolution, false)
  assert.equal(result.dependencyGraphAdmitted, false)
  assert.equal(result.toolExecutionAdmitted, false)
  const encodedBytes = Buffer.byteLength(JSON.stringify({ nodes: result.nodes, edges: result.edges }))
  assert.equal(result.retainedGraphJsonBytes, encodedBytes)
  assert.ok(encodedBytes <= result.maxEncodedBytes)
})
