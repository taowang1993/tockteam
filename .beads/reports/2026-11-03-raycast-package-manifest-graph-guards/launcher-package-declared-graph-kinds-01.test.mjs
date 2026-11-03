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
const declarations = {
  name: 'parent',
  version: '1.0.0',
  dependencies: { leaf: '1.0.0' },
  optionalDependencies: { leaf: '~1.0.0' },
  peerDependencies: { leaf: '^1.0.0' },
  peerDependenciesMeta: { leaf: { optional: true } },
}
const parent = {
  path: parentRoot,
  rootIdentity: fullIdentity({ ino: 10, mode: 0o40755 }),
  manifest: {
    path: parentRoot + '/package.json', bytes: 80, sha256: 'a'.repeat(64),
    identity: fullIdentity({ ino: 11, mode: 0o100644, size: 80 }),
  },
  declarations,
}
const leaf = {
  path: leafRoot,
  rootIdentity: fullIdentity({ ino: 20, mode: 0o40755 }),
  manifest: {
    path: leafRoot + '/package.json', bytes: 80, sha256: 'a'.repeat(64),
    identity: fullIdentity({ ino: 21, mode: 0o100644, size: 80 }),
  },
  declarations: { name: 'leaf', version: '1.0.0' },
}
const requestedDescriptors = [
  { kind: 'dependencies', specifier: '1.0.0' },
  { kind: 'optionalDependencies', specifier: '~1.0.0' },
  { kind: 'peerDependencies', specifier: '^1.0.0' },
]
const literalTarget = '../../leaf@1.0.0/node_modules/leaf'
const edge = {
  parent: parentRoot,
  dependency: 'leaf',
  declarations: requestedDescriptors,
  status: 'present',
  alias: {
    path: rootPrefix + '/parent@1.0.0/node_modules/leaf',
    identity: fullIdentity({ ino: 30, mode: 0o120755, size: Buffer.byteLength(literalTarget) }),
    literalTarget,
  },
  target: { path: leafRoot, identity: leaf.rootIdentity },
}
const sourceSeal = { complete: true, nodeCount: 2, aliasCount: 1 }

test('merges three declaration kinds for one package into one raw alias lookup', () => {
  const readEdgeNames = []
  const ports = {
    readNode(path) {
      if (path === parentRoot) return parent
      if (path === leafRoot) return leaf
      throw new Error('Unexpected fixture node: ' + path)
    },
    readEdge(parentNode, name, requested) {
      readEdgeNames.push(name)
      assert.equal(parentNode.path, parentRoot)
      assert.equal(name, 'leaf')
      assert.deepEqual(requested, requestedDescriptors)
      return edge
    },
    finish() { return sourceSeal },
  }
  const result = collectDeclaredSiblingGraph(ports, { rootPrefix, roots: [parentRoot] })
  assert.deepEqual(result.nodes, [parent, leaf])
  assert.deepEqual(result.edges, [edge])
  assert.deepEqual(readEdgeNames, ['leaf'])
  assert.deepEqual(result.edges[0].declarations, requestedDescriptors)
  assert.deepEqual(result.sourceSeal, sourceSeal)
  assert.equal(result.traversalComplete, true)
  assert.equal(result.actualDependencyResolution, false)
  assert.equal(result.dependencyGraphAdmitted, false)
  assert.equal(result.toolExecutionAdmitted, false)
})
