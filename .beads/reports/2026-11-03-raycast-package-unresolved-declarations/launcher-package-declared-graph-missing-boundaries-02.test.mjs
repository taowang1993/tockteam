import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collectDeclaredSiblingGraph } from './launcher-package-declared-graph-02.mjs'

const rootPrefix = '/snapshot/node_modules/.pnpm'
const parentRoot = rootPrefix + '/parent@1.0.0/node_modules/parent'
const aliasBase = rootPrefix + '/parent@1.0.0/node_modules'
const leafRoot = rootPrefix + '/leaf@1.0.0/node_modules/leaf'
const identity = ({ ino, mode, size = 0 }) => ({
  dev: '1', ino: String(ino), uid: '501', mode: String(mode), size: String(size),
  mtimeNs: '1', ctimeNs: '1',
})
const node = (path, name, ino) => ({
  path,
  rootIdentity: identity({ ino, mode: 0o40755 }),
  manifest: {
    path: path + '/package.json', bytes: 80, sha256: 'a'.repeat(64),
    identity: identity({ ino: ino + 1, mode: 0o100644, size: 80 }),
  },
  declarations: { name, version: '1.0.0' },
})
const leaf = node(leafRoot, 'leaf', 20)
const seal = { complete: true, nodeCount: 2, aliasCount: 2 }

function oneMissingFixture(aliasOverrides = {}) {
  const parent = node(parentRoot, 'parent', 10)
  parent.declarations.dependencies = { leaf: '1' }
  const declaration = [{ kind: 'dependencies', specifier: '1' }]
  const edge = {
    parent: parentRoot,
    dependency: 'leaf',
    declarations: declaration,
    status: 'missing',
    alias: { path: aliasBase + '/leaf', absent: true, ...aliasOverrides },
  }
  const calls = []
  const ports = {
    readNode(path) {
      calls.push('readNode:' + path)
      assert.equal(path, parentRoot)
      return parent
    },
    readEdge(parentNode, name, rawDeclarations) {
      calls.push('readEdge:' + name)
      assert.equal(parentNode.path, parentRoot)
      assert.equal(name, 'leaf')
      assert.deepEqual(rawDeclarations, declaration)
      return edge
    },
    finish() { calls.push('finish'); return { complete: true, nodeCount: 1, aliasCount: 1 } },
  }
  return { edge, calls, ports }
}

test('keeps missing and present declarations distinct while walking the present target', () => {
  const root = node(parentRoot, 'parent', 30)
  root.declarations.dependencies = { 'a-missing': '1', 'z-present': '1' }
  const target = node(leafRoot, 'leaf', 40)
  const missing = {
    parent: parentRoot, dependency: 'a-missing',
    declarations: [{ kind: 'dependencies', specifier: '1' }], status: 'missing',
    alias: { path: aliasBase + '/a-missing', absent: true },
  }
  const present = {
    parent: parentRoot, dependency: 'z-present',
    declarations: [{ kind: 'dependencies', specifier: '1' }], status: 'present',
    alias: { path: aliasBase + '/z-present', identity: identity({ ino: 51, mode: 0o120777, size: Buffer.byteLength('../../leaf@1.0.0/node_modules/leaf') }), literalTarget: '../../leaf@1.0.0/node_modules/leaf' },
    target: { path: leafRoot, identity: target.rootIdentity },
  }
  const calls = []
  const ports = {
    readNode(path) {
      calls.push('readNode:' + path)
      if (path === parentRoot) return root
      if (path === leafRoot) return target
      assert.fail('unexpected target read: ' + path)
    },
    readEdge(parentNode, name, rawDeclarations) {
      calls.push('readEdge:' + name)
      assert.equal(parentNode.path, parentRoot)
      assert.deepEqual(rawDeclarations, [{ kind: 'dependencies', specifier: '1' }])
      if (name === 'a-missing') return missing
      if (name === 'z-present') return present
      assert.fail('unexpected dependency: ' + name)
    },
    finish() { calls.push('finish'); return seal },
  }
  const result = collectDeclaredSiblingGraph(ports, { rootPrefix, roots: [parentRoot], maxNodes: 2, maxEdges: 2 })
  assert.deepEqual(calls, ['readNode:' + parentRoot, 'readEdge:a-missing', 'readEdge:z-present', 'readNode:' + leafRoot, 'finish'])
  assert.deepEqual(result.nodes, [root, target])
  assert.deepEqual(result.edges, [missing, present])
  assert.equal(result.declarationWalkComplete, true)
  assert.equal(result.unresolvedEdges, 1)
  assert.equal(result.allDeclaredAliasesPresent, false)
  assert.equal(result.traversalComplete, false)
  assert.equal(result.sourceSeal.complete, true)
  assert.equal(result.actualDependencyResolution, false)
  assert.equal(result.dependencyGraphAdmitted, false)
  assert.equal(result.toolExecutionAdmitted, false)
  const bytes = Buffer.byteLength(JSON.stringify({ nodes: result.nodes, edges: result.edges }))
  assert.equal(result.retainedGraphJsonBytes, bytes)
  assert.ok(bytes <= result.maxEncodedBytes)
})

test('rejects a missing edge whose alias is not explicitly recorded absent', () => {
  const { calls, ports } = oneMissingFixture({ absent: false })
  assert.throws(() => collectDeclaredSiblingGraph(ports, { rootPrefix, roots: [parentRoot], maxNodes: 1, maxEdges: 1 }), /absence record/i)
  assert.deepEqual(calls, ['readNode:' + parentRoot, 'readEdge:leaf'])
})

test('rejects a missing edge whose alias path is outside the pinned prefix', () => {
  const { calls, ports } = oneMissingFixture({ path: '/outside/leaf' })
  assert.throws(() => collectDeclaredSiblingGraph(ports, { rootPrefix, roots: [parentRoot], maxNodes: 1, maxEdges: 1 }), /outside.*prefix/i)
  assert.deepEqual(calls, ['readNode:' + parentRoot, 'readEdge:leaf'])
})

test('rejects a missing edge that names a target', () => {
  const { edge, calls, ports } = oneMissingFixture()
  edge.target = { path: leafRoot, identity: leaf.rootIdentity }
  assert.throws(() => collectDeclaredSiblingGraph(ports, { rootPrefix, roots: [parentRoot], maxNodes: 1, maxEdges: 1 }), /cannot name a target/i)
  assert.deepEqual(calls, ['readNode:' + parentRoot, 'readEdge:leaf'])
})
