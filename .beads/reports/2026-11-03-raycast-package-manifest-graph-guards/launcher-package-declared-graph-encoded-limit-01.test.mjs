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
const parent = {
  path: parentRoot,
  rootIdentity: fullIdentity({ ino: 10, mode: 0o40755 }),
  manifest: {
    path: parentRoot + '/package.json', bytes: 80, sha256: 'a'.repeat(64),
    identity: fullIdentity({ ino: 11, mode: 0o100644, size: 80 }),
  },
  declarations: { name: 'parent', version: '1.0.0', dependencies: { leaf: '1.0.0' } },
}
const leaf = {
  path: leafRoot,
  rootIdentity: fullIdentity({ ino: 20, mode: 0o40755 }),
  manifest: {
    path: leafRoot + '/package.json', bytes: 80, sha256: 'a'.repeat(64),
    identity: fullIdentity({ ino: 21, mode: 0o100644, size: 80 }),
  },
  declarations: { name: 'leaf', version: '1.0.0', dependencies: {} },
}
const literalTarget = '../../leaf@1.0.0/node_modules/leaf'
const edge = {
  parent: parentRoot,
  dependency: 'leaf',
  declarations: [{ kind: 'dependencies', specifier: '1.0.0' }],
  status: 'present',
  alias: {
    path: rootPrefix + '/parent@1.0.0/node_modules/leaf',
    identity: fullIdentity({ ino: 30, mode: 0o120755, size: Buffer.byteLength(literalTarget) }),
    literalTarget,
  },
  target: { path: leafRoot, identity: leaf.rootIdentity },
}
const sourceSeal = { complete: true, nodeCount: 2, aliasCount: 1 }
function fakePorts() {
  const readPaths = []
  let edgeReads = 0, finished = false
  const ports = {
    readNode(path) {
      readPaths.push(path)
      if (path === parentRoot) return parent
      if (path === leafRoot) return leaf
      throw new Error('Unexpected fixture node: ' + path)
    },
    readEdge(parentNode, name, declarations) {
      edgeReads++
      assert.equal(parentNode.path, parentRoot)
      assert.equal(name, 'leaf')
      assert.deepEqual(declarations, [{ kind: 'dependencies', specifier: '1.0.0' }])
      return edge
    },
    finish() { finished = true; return sourceSeal },
  }
  return { ports, readPaths, get edgeReads() { return edgeReads }, get finished() { return finished } }
}

test('rejects an edge that exceeds the encoded graph budget before reading the leaf', () => {
  const f = fakePorts()
  const bound = Buffer.byteLength(JSON.stringify({ nodes: [], edges: [] })) + Buffer.byteLength(JSON.stringify(parent))
  assert.throws(() => collectDeclaredSiblingGraph(f.ports, { rootPrefix, roots: [parentRoot], maxEncodedBytes: bound }), /encoded graph budget/i)
  assert.deepEqual(f.readPaths, [parentRoot])
  assert.equal(f.edgeReads, 1)
  assert.equal(f.finished, false)
})

test('accepts an inclusive exact encoded graph budget and reports retained JSON bytes', () => {
  const f = fakePorts()
  const bound = Buffer.byteLength(JSON.stringify({ nodes: [parent, leaf], edges: [edge] }))
  const result = collectDeclaredSiblingGraph(f.ports, { rootPrefix, roots: [parentRoot], maxEncodedBytes: bound })
  assert.deepEqual(result.nodes, [parent, leaf])
  assert.deepEqual(result.edges, [edge])
  assert.deepEqual(result.sourceSeal, sourceSeal)
  assert.equal(result.retainedGraphJsonBytes, bound)
  assert.equal(result.traversalComplete, true)
  assert.equal(result.actualDependencyResolution, false)
  assert.equal(result.dependencyGraphAdmitted, false)
  assert.equal(result.toolExecutionAdmitted, false)
})
