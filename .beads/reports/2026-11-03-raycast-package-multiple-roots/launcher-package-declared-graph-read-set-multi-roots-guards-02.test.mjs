import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { reconcileDeclaredGraphReadSet } from './launcher-package-declared-graph-read-set-02.mjs'
import { createMultiRootReadSetFixture } from './launcher-package-multi-root-read-set-fixture-01.mjs'

const rootPrefix = '/fixture/.pnpm'
const pathFor = name => rootPrefix + '/' + name + '@1.0.0/node_modules/' + name
const a = pathFor('a')
const b = pathFor('b')
const outside = pathFor('unknown')
const reconcile = (fixture, seeds, overrides = {}) => reconcileDeclaredGraphReadSet({ ...fixture, seeds, ...overrides })

test('rejects invalid seed counts, duplicates and node-count overflow', () => {
  const fixture = createMultiRootReadSetFixture()
  const eleven = Array.from({ length: 11 }, (_, i) => pathFor('pkg' + i))
  for (const seeds of [null, 'not an array', { length: 2, 0: a, 1: b }, [], eleven]) {
    assert.throws(() => reconcile(fixture, seeds), /Invalid seed count/)
  }
  assert.throws(() => reconcile(fixture, [a, a]), /Duplicate seed/)
  assert.throws(() => reconcile(fixture, [a, b], { nodes: fixture.nodes.slice(0, 1) }), /Seed count exceeds graph node count/)
})

test('requires graph nodes to begin with all seeds in the supplied order', () => {
  const fixture = createMultiRootReadSetFixture()
  assert.throws(() => reconcile(fixture, [b, a]), /Graph must begin with its fixed seeds/)
  assert.throws(() => reconcile(fixture, [outside]), /Graph must begin with its fixed seeds/)
})

test('rejects nodes unreachable from the supplied seed set', () => {
  const fixture = createMultiRootReadSetFixture()
  assert.throws(() => reconcile(fixture, [a]), /Graph contains unreachable nodes/)
})

test('accepts foreign-realm seed arrays for the shared multi-root cycle', () => {
  const fixture = createMultiRootReadSetFixture()
  const seeds = runInNewContext('JSON.parse(text)', { text: JSON.stringify(fixture.seeds) }, { timeout: 1000 })
  assert.notEqual(Object.getPrototypeOf(seeds), Array.prototype)
  const result = reconcile(fixture, seeds)
  assert.equal(result.seedCount, 2)
  assert.equal(result.nodeCount, 3)
  assert.equal(result.edgeCount, 3)
  assert.equal(result.witnessRows, 16)
  assert.equal(result.unresolvedEdges, 0)
  assert.deepEqual(result.missingAliasPaths, [])
  assert.equal(result.declarationWalkComplete, true)
  assert.equal(result.allDeclaredAliasesPresent, true)
  assert.equal(result.traversalComplete, true)
  assert.equal(result.actualDependencyResolution, false)
  assert.equal(result.dependencyGraphAdmitted, false)
  assert.equal(result.toolExecutionAdmitted, false)
})

function tenRootFixture() {
  const prefix = '/fixture/.pnpm'
  let ino = 1
  const identity = ({ mode, size = 0 }) => ({
    dev: '1', ino: String(ino++), uid: '501', mode: String(mode), size: String(size),
    mtimeNs: '1', ctimeNs: '1',
  })
  const seeds = Array.from({ length: 10 }, (_, i) => prefix + '/pkg' + i + '@1.0.0/node_modules/pkg' + i)
  const dirs = new Set([prefix])
  for (const path of seeds) {
    let current = prefix
    for (const part of path.slice(prefix.length + 1).split('/')) { current += '/' + part; dirs.add(current) }
  }
  const dirIds = new Map([...dirs].map(path => [path, identity({ mode: 0o40755 })]))
  const nodes = seeds.map((path, i) => {
    const manifestPath = path + '/package.json'
    return {
      path, rootIdentity: { ...dirIds.get(path) },
      manifest: { path: manifestPath, bytes: 80, sha256: 'b'.repeat(64), identity: identity({ mode: 0o100644, size: 80 }) },
      declarations: { name: 'pkg' + i, version: '1.0.0' },
    }
  })
  const records = [
    ...[...dirIds].map(([path, rowIdentity]) => ({ kind: 'directory', path, identity: { ...rowIdentity } })),
    ...nodes.map(node => ({ kind: 'manifest', path: node.manifest.path, identity: { ...node.manifest.identity }, bytes: node.manifest.bytes, sha256: node.manifest.sha256 })),
  ]
  return { rootPrefix: prefix, seeds, nodes, edges: [], records }
}

test('reconciles ten independent roots with a complete strict directory and manifest read set', () => {
  const fixture = tenRootFixture()
  const result = reconcileDeclaredGraphReadSet(fixture)
  assert.equal(result.seedCount, 10)
  assert.equal(result.nodeCount, 10)
  assert.equal(result.edgeCount, 0)
  assert.equal(result.witnessRows, 41)
  assert.deepEqual(result.witnessCounts, { directory: 31, manifest: 10, alias: 0, 'absent-alias': 0 })
  assert.equal(result.retainedGraphJsonBytes, Buffer.byteLength(JSON.stringify({ nodes: fixture.nodes, edges: fixture.edges })))
  assert.equal(result.retainedWitnessJsonBytes, Buffer.byteLength(JSON.stringify(fixture.records)))
  assert.equal(result.unresolvedEdges, 0)
  assert.deepEqual(result.missingAliasPaths, [])
  assert.equal(result.declarationWalkComplete, true)
  assert.equal(result.allDeclaredAliasesPresent, true)
  assert.equal(result.traversalComplete, true)
  assert.equal(result.actualDependencyResolution, false)
  assert.equal(result.dependencyGraphAdmitted, false)
  assert.equal(result.toolExecutionAdmitted, false)
})
