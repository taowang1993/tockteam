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

test('rejects an exhausted edge budget before reading an edge or finishing', () => {
  const readPaths = []
  let edgeReads = 0
  let finished = false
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
    finish() { finished = true; return { complete: true } },
  }
  assert.throws(() => collectDeclaredSiblingGraph(ports, { rootPrefix, roots: [parentRoot], maxEdges: 0 }), /edge count exceeds/i)
  assert.deepEqual(readPaths, [parentRoot])
  assert.equal(edgeReads, 0)
  assert.equal(finished, false)
})
