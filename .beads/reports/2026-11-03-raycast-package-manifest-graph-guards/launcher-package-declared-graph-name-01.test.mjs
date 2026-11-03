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
  declarations: { name: 'parent', version: '1.0.0', dependencies: Object.fromEntries([['../outside', '1.0.0']]) },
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

test('rejects a traversal-shaped dependency name before edge access or finishing', () => {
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
      return {
        parent: parentNode.path,
        dependency: name,
        declarations,
        status: 'present',
        target: { path: leafRoot, identity: leaf.rootIdentity },
        alias: {
          path: rootPrefix + '/parent@1.0.0/node_modules/../outside',
          identity: fullIdentity({ ino: 30, mode: 0o120755, size: Buffer.byteLength(literalTarget) }),
          literalTarget,
        },
      }
    },
    finish() { finished = true; return { complete: true } },
  }
  assert.throws(() => collectDeclaredSiblingGraph(ports, { rootPrefix, roots: [parentRoot] }), /Invalid dependency name/i)
  assert.deepEqual(readPaths, [parentRoot])
  assert.equal(edgeReads, 0)
  assert.equal(finished, false)
})
