import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collectDeclaredSiblingGraph } from './launcher-package-declared-graph-03.mjs'

const rootPrefix = '/fixture/.pnpm'
const a = rootPrefix + '/a@1.0.0/node_modules/a'
const b = rootPrefix + '/b@1.0.0/node_modules/b'
const shared = rootPrefix + '/shared@1.0.0/node_modules/shared'
const identity = ({ ino, mode, size = 0 }) => ({
  dev: '1', ino: String(ino), uid: '501', mode: String(mode), size: String(size),
  mtimeNs: '1', ctimeNs: '1',
})
const node = (path, name, ino, dependencies) => ({
  path,
  rootIdentity: identity({ ino, mode: 0o40755 }),
  manifest: {
    path: path + '/package.json', bytes: 80, sha256: 'a'.repeat(64),
    identity: identity({ ino: ino + 1, mode: 0o100644, size: 80 }),
  },
  declarations: { name, version: '1.0.0', dependencies },
})
const nodes = new Map([
  [a, node(a, 'a', 10, { shared: '^1' })],
  [b, node(b, 'b', 20, { shared: '^1' })],
  [shared, node(shared, 'shared', 30, { a: '^1' })],
])
function presentEdge(parent, name, target, ino) {
  const aliasPath = parent.slice(0, parent.lastIndexOf('/')) + '/' + name
  const literalTarget = '../../' + target.slice(rootPrefix.length + 1)
  return {
    parent, dependency: name,
    declarations: [{ kind: 'dependencies', specifier: nodes.get(parent).declarations.dependencies[name] }],
    status: 'present',
    alias: { path: aliasPath, identity: identity({ ino, mode: 0o120777, size: Buffer.byteLength(literalTarget) }), literalTarget },
    target: { path: target, identity: nodes.get(target).rootIdentity },
  }
}
const edges = new Map([
  [a + '\0shared', presentEdge(a, 'shared', shared, 41)],
  [b + '\0shared', presentEdge(b, 'shared', shared, 42)],
  [shared + '\0a', presentEdge(shared, 'a', a, 43)],
])

test('walks multiple roots in deterministic order and deduplicates a shared cycle', () => {
  const roots = [a, b]
  const calls = []
  let finishCalls = 0
  const ports = {
    readNode(path) {
      calls.push('readNode:' + path)
      assert.ok(nodes.has(path), 'unexpected node read: ' + path)
      return nodes.get(path)
    },
    readEdge(parentNode, name, declarations) {
      calls.push('readEdge:' + parentNode.path + ':' + name)
      assert.deepEqual(declarations, [{ kind: 'dependencies', specifier: parentNode.declarations.dependencies[name] }])
      const edge = edges.get(parentNode.path + '\0' + name)
      assert.ok(edge, 'unexpected edge read: ' + name)
      return edge
    },
    finish() {
      calls.push('finish')
      finishCalls += 1
      return { complete: true }
    },
  }
  const result = collectDeclaredSiblingGraph(ports, { rootPrefix, roots })
  assert.deepEqual(calls.filter(call => call.startsWith('readNode:')), ['readNode:' + a, 'readNode:' + b, 'readNode:' + shared])
  assert.equal(calls.at(-1), 'finish')
  assert.equal(finishCalls, 1)
  assert.deepEqual(result.nodes.map(row => row.path), [a, b, shared])
  assert.equal(new Set(result.nodes.map(row => row.path)).size, 3)
  assert.equal(result.edges.length, 3)
  assert.deepEqual(result.edges.map(edge => [edge.parent, edge.dependency]), [[a, 'shared'], [b, 'shared'], [shared, 'a']])
  assert.ok(result.edges.every(edge => edge.status === 'present'))
  assert.equal(result.sourceSeal.complete, true)
  assert.equal(result.declarationWalkComplete, true)
  assert.equal(result.allDeclaredAliasesPresent, true)
  assert.equal(result.traversalComplete, true)
  assert.equal(result.actualDependencyResolution, false)
  assert.equal(result.dependencyGraphAdmitted, false)
  assert.equal(result.toolExecutionAdmitted, false)
  assert.deepEqual(roots, [a, b])
  const encodedBytes = Buffer.byteLength(JSON.stringify({ nodes: result.nodes, edges: result.edges }))
  assert.equal(result.retainedGraphJsonBytes, encodedBytes)
})
