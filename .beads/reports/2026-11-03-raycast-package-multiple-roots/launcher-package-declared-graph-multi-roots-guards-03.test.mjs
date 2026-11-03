import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collectDeclaredSiblingGraph } from './launcher-package-declared-graph-03.mjs'

const rootPrefix = '/snapshot/.pnpm'
const seed = rootPrefix + '/seed@1.0.0/node_modules/seed'
const other = rootPrefix + '/other@1.0.0/node_modules/other'
const outside = '/snapshot/outside/pkg'
const node = path => ({ path, declarations: {} })
function countedPorts(nodes) {
  const calls = []
  return {
    calls,
    ports: {
      readNode(path) { calls.push('readNode:' + path); return nodes.get(path) },
      readEdge() { calls.push('readEdge'); assert.fail('no edges expected') },
      finish() { calls.push('finish'); return { complete: true } },
    },
  }
}

 test('rejects invalid seed collections and paths before any port call', () => {
  const eleven = Array.from({ length: 11 }, (_, i) => rootPrefix + '/pkg' + i)
  const holey = [seed]
  holey.length = 2
  const cases = [
    { roots: null, pattern: /Invalid seed root count/ },
    { roots: [], pattern: /Invalid seed root count/ },
    { roots: eleven, pattern: /Invalid seed root count/ },
    { roots: [seed, seed], pattern: /Duplicate seed root/ },
    { roots: [seed, other], maxNodes: 1, pattern: /Seed count exceeds its node bound/ },
    { roots: [outside], pattern: /Seed is outside selected prefix/ },
    { roots: [rootPrefix + '/pkg/../other'], pattern: /Invalid normalized seed path/ },
    { roots: [rootPrefix + '/bad\0path'], pattern: /Invalid normalized seed path/ },
    { roots: holey, pattern: /Invalid normalized seed path/ },
  ]
  for (const item of cases) {
    const { calls, ports } = countedPorts(new Map([[seed, node(seed)], [other, node(other)], [outside, node(outside)]]))
    assert.throws(() => collectDeclaredSiblingGraph(ports, {
      rootPrefix,
      roots: item.roots,
      ...(item.maxNodes === undefined ? {} : { maxNodes: item.maxNodes }),
    }), item.pattern)
    assert.deepEqual(calls, [])
  }
})

test('accepts ten distinct dependency-free roots in input order', () => {
  const roots = Array.from({ length: 10 }, (_, i) => rootPrefix + '/pkg' + i + '@1.0.0/node_modules/pkg' + i)
  const source = new Map(roots.map(path => [path, node(path)]))
  const { calls, ports } = countedPorts(source)
  const result = collectDeclaredSiblingGraph(ports, { rootPrefix, roots, maxNodes: 10, maxEdges: 0 })
  assert.deepEqual(calls, [...roots.map(path => 'readNode:' + path), 'finish'])
  assert.deepEqual(result.nodes.map(row => row.path), roots)
  assert.deepEqual(result.edges, [])
  assert.equal(result.sourceSeal.complete, true)
  assert.equal(result.declarationWalkComplete, true)
  assert.equal(result.allDeclaredAliasesPresent, true)
  assert.equal(result.traversalComplete, true)
  assert.equal(result.actualDependencyResolution, false)
  assert.equal(result.dependencyGraphAdmitted, false)
  assert.equal(result.toolExecutionAdmitted, false)
})

test('snapshots the original roots before a port can mutate the caller array', () => {
  const roots = [seed, other]
  const source = new Map([[seed, node(seed)], [other, node(other)]])
  const calls = []
  const ports = {
    readNode(path) {
      calls.push('readNode:' + path)
      if (path === seed) { roots[1] = outside; roots.push(outside) }
      return source.get(path)
    },
    readEdge() { calls.push('readEdge'); assert.fail('no edges expected') },
    finish() { calls.push('finish'); return { complete: true } },
  }
  const result = collectDeclaredSiblingGraph(ports, { rootPrefix, roots, maxNodes: 2, maxEdges: 0 })
  assert.deepEqual(roots, [seed, outside, outside])
  assert.deepEqual(calls, ['readNode:' + seed, 'readNode:' + other, 'finish'])
  assert.deepEqual(result.nodes.map(row => row.path), [seed, other])
  assert.equal(result.sourceSeal.complete, true)
  assert.equal(result.actualDependencyResolution, false)
  assert.equal(result.dependencyGraphAdmitted, false)
  assert.equal(result.toolExecutionAdmitted, false)
})
