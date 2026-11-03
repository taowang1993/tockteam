import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collectDeclaredSiblingGraph } from './launcher-package-declared-graph-02.mjs'

const rootPrefix = '/snapshot/node_modules/.pnpm'
const root = rootPrefix + '/island@1.0.0/node_modules/island'
const identity = ({ ino, mode, size = 0 }) => ({
  dev: '1', ino: String(ino), uid: '501', mode: String(mode), size: String(size),
  mtimeNs: '1', ctimeNs: '1',
})
const sourceSeal = { complete: true, nodeCount: 1, aliasCount: 0 }
function fixture(declarations) {
  const node = {
    path: root,
    rootIdentity: identity({ ino: 10, mode: 0o40755 }),
    manifest: {
      path: root + '/package.json', bytes: 80, sha256: 'a'.repeat(64),
      identity: identity({ ino: 11, mode: 0o100644, size: 80 }),
    },
    declarations,
  }
  const readPaths = []
  let edgeReads = 0, finished = false
  const ports = {
    readNode(path) { readPaths.push(path); return node },
    readEdge() { edgeReads++; return {} },
    finish() { finished = true; return sourceSeal },
  }
  return { node, ports, readPaths, get edgeReads() { return edgeReads }, get finished() { return finished } }
}

const kinds = ['dependencies', 'optionalDependencies', 'peerDependencies']
const badValues = [
  ['null', null],
  ['number', 0],
  ['boolean', false],
  ['array', []],
  ['string', ''],
]
for (const kind of kinds) {
  for (const [label, value] of badValues) {
    test(`rejects ${label} ${kind} declaration map before edge access`, () => {
      const declarations = { name: 'island', version: '1.0.0', [kind]: value }
      const f = fixture(declarations)
      assert.throws(() => collectDeclaredSiblingGraph(f.ports, { rootPrefix, roots: [root] }), /Invalid declaration map/i)
      assert.deepEqual(f.readPaths, [root])
      assert.equal(f.edgeReads, 0)
      assert.equal(f.finished, false)
    })
  }
}

test('accepts absent dependency declaration maps for an isolated node', () => {
  const f = fixture({ name: 'island', version: '1.0.0' })
  const result = collectDeclaredSiblingGraph(f.ports, { rootPrefix, roots: [root] })
  assert.deepEqual(result.nodes, [f.node])
  assert.deepEqual(result.edges, [])
  assert.deepEqual(result.sourceSeal, sourceSeal)
  assert.equal(result.traversalComplete, true)
  assert.equal(result.actualDependencyResolution, false)
  assert.equal(result.dependencyGraphAdmitted, false)
  assert.equal(result.toolExecutionAdmitted, false)
  assert.deepEqual(f.readPaths, [root])
  assert.equal(f.edgeReads, 0)
  assert.equal(f.finished, true)
})
