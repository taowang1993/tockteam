import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collectDeclaredSiblingGraph } from './launcher-package-declared-graph-01.mjs'

const rootPrefix = '/snapshot/node_modules/.pnpm'
const parentRoot = rootPrefix + '/parent@1.0.0/node_modules/parent'
const leafRoot = rootPrefix + '/leaf@1.0.0/node_modules/leaf'
const fullIdentity = ({ ino, mode, size = 0 }) => ({
  dev: '1', ino: String(ino), uid: '501', mode: String(mode), size: String(size),
  mtimeNs: '1', ctimeNs: '1',
})
const parentTemplate = {
  path: parentRoot,
  rootIdentity: fullIdentity({ ino: 10, mode: 0o40755 }),
  manifest: {
    path: parentRoot + '/package.json', bytes: 80, sha256: 'a'.repeat(64),
    identity: fullIdentity({ ino: 11, mode: 0o100644, size: 80 }),
  },
  declarations: { name: 'parent', version: '1.0.0', dependencies: { leaf: '1.0.0' } },
}
const leafTemplate = {
  path: leafRoot,
  rootIdentity: fullIdentity({ ino: 20, mode: 0o40755 }),
  manifest: {
    path: leafRoot + '/package.json', bytes: 80, sha256: 'a'.repeat(64),
    identity: fullIdentity({ ino: 21, mode: 0o100644, size: 80 }),
  },
  declarations: { name: 'leaf', version: '1.0.0', dependencies: {} },
}
const literalTarget = '../../leaf@1.0.0/node_modules/leaf'
const edgeTemplate = {
  parent: parentRoot,
  dependency: 'leaf',
  declarations: [{ kind: 'dependencies', specifier: '1.0.0' }],
  status: 'present',
  alias: {
    path: rootPrefix + '/parent@1.0.0/node_modules/leaf',
    identity: fullIdentity({ ino: 30, mode: 0o120755, size: Buffer.byteLength(literalTarget) }),
    literalTarget,
  },
  target: { path: leafRoot, identity: leafTemplate.rootIdentity },
}
const sourceSeal = { complete: true, nodeCount: 2, aliasCount: 1 }
function freshRun(mutation) {
  const parent = structuredClone(parentTemplate)
  const leaf = structuredClone(leafTemplate)
  const edge = structuredClone(edgeTemplate)
  const expectedNodes = structuredClone([parent, leaf])
  const expectedEdge = structuredClone(edge)
  const bound = Buffer.byteLength(JSON.stringify({ nodes: expectedNodes, edges: [expectedEdge] }))
  const ports = {
    readNode(path) {
      if (path === parentRoot) return parent
      if (path === leafRoot) return leaf
      throw new Error('Unexpected fixture node: ' + path)
    },
    readEdge(parentNode, name, declarations) {
      assert.equal(parentNode.path, parentRoot)
      assert.equal(name, 'leaf')
      assert.deepEqual(declarations, [{ kind: 'dependencies', specifier: '1.0.0' }])
      if (mutation === 'readEdge') parentNode.transientNote = 'x'.repeat(1024)
      return edge
    },
    finish() {
      if (mutation === 'finish') edge.alias.literalTarget = 'x'.repeat(1024)
      return sourceSeal
    },
  }
  return { parent, leaf, edge, expectedNodes, expectedEdge, bound, ports }
}
function assertSnapshotResult(result, fixture) {
  assert.deepEqual(result.nodes, fixture.expectedNodes)
  assert.deepEqual(result.edges, [fixture.expectedEdge])
  assert.deepEqual(result.sourceSeal, sourceSeal)
  assert.equal(result.retainedGraphJsonBytes, fixture.bound)
  assert.equal(Buffer.byteLength(JSON.stringify({ nodes: result.nodes, edges: result.edges })), fixture.bound)
  assert.equal(result.traversalComplete, true)
  assert.equal(result.actualDependencyResolution, false)
  assert.equal(result.dependencyGraphAdmitted, false)
  assert.equal(result.toolExecutionAdmitted, false)
}

test('retains original node and edge snapshots when readEdge mutates its raw parent node', () => {
  const fixture = freshRun('readEdge')
  const result = collectDeclaredSiblingGraph(fixture.ports, { rootPrefix, roots: [parentRoot], maxEncodedBytes: fixture.bound })
  assertSnapshotResult(result, fixture)
})

test('retains original snapshots and exact byte metric when finish mutates its raw edge', () => {
  const fixture = freshRun('finish')
  const result = collectDeclaredSiblingGraph(fixture.ports, { rootPrefix, roots: [parentRoot], maxEncodedBytes: fixture.bound })
  assertSnapshotResult(result, fixture)
})
