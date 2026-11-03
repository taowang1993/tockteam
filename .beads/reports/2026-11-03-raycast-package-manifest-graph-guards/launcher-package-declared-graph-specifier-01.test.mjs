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
function fixture(name, specifier) {
  const parent = {
    path: parentRoot,
    rootIdentity: fullIdentity({ ino: 10, mode: 0o40755 }),
    manifest: {
      path: parentRoot + '/package.json', bytes: 80, sha256: 'a'.repeat(64),
      identity: fullIdentity({ ino: 11, mode: 0o100644, size: 80 }),
    },
    declarations: { name: 'parent', version: '1.0.0', dependencies: { [name]: specifier } },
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
  const literalTarget = name === '@scope/pkg'
    ? '../../../leaf@1.0.0/node_modules/leaf'
    : '../../leaf@1.0.0/node_modules/leaf'
  const aliasPath = rootPrefix + '/parent@1.0.0/node_modules/' + name
  const edge = {
    parent: parentRoot,
    dependency: name,
    declarations: [{ kind: 'dependencies', specifier }],
    status: 'present',
    alias: {
      path: aliasPath,
      identity: fullIdentity({ ino: 30, mode: 0o120755, size: Buffer.byteLength(literalTarget) }),
      literalTarget,
    },
    target: { path: leafRoot, identity: leaf.rootIdentity },
  }
  const sourceSeal = { complete: true, nodeCount: 2, aliasCount: 1 }
  const readPaths = []
  let edgeReads = 0, finished = false
  const ports = {
    readNode(path) {
      readPaths.push(path)
      if (path === parentRoot) return parent
      if (path === leafRoot) return leaf
      throw new Error('Unexpected fixture node: ' + path)
    },
    readEdge(parentNode, dependency, declarations) {
      edgeReads++
      return { ...edge, parent: parentNode.path, dependency, declarations }
    },
    finish() { finished = true; return sourceSeal },
  }
  return { parent, leaf, edge, sourceSeal, ports, readPaths, get edgeReads() { return edgeReads }, get finished() { return finished } }
}
function rejectsSpecifier(label, specifier) {
  test(label, () => {
    const f = fixture('leaf', specifier)
    assert.throws(() => collectDeclaredSiblingGraph(f.ports, { rootPrefix, roots: [parentRoot] }), /Invalid dependency specifier/i)
    assert.deepEqual(f.readPaths, [parentRoot])
    assert.equal(f.edgeReads, 0)
    assert.equal(f.finished, false)
  })
}

rejectsSpecifier('rejects an object dependency specifier before edge access', { unexpected: true })
rejectsSpecifier('rejects a null dependency specifier before edge access', null)
rejectsSpecifier('rejects a numeric dependency specifier before edge access', 42)
rejectsSpecifier('rejects an array dependency specifier before edge access', [])
rejectsSpecifier('rejects an empty dependency specifier before edge access', '')
rejectsSpecifier('rejects NUL in a dependency specifier before edge access', String.fromCharCode(0))
rejectsSpecifier('rejects an unpaired surrogate dependency specifier before edge access', String.fromCharCode(0xd800))
rejectsSpecifier('rejects a dependency specifier longer than 4,096 bytes before edge access', 'x'.repeat(4097))

test('preserves an opaque specifier and scoped dependency name without semver admission', () => {
  const name = '@scope/pkg', specifier = 'npm:leaf@1.0.0'
  const f = fixture(name, specifier)
  const result = collectDeclaredSiblingGraph(f.ports, { rootPrefix, roots: [parentRoot] })
  assert.deepEqual(result.nodes, [f.parent, f.leaf])
  assert.equal(result.edges.length, 1)
  assert.deepEqual(result.edges[0], f.edge)
  assert.deepEqual(result.edges[0].declarations, [{ kind: 'dependencies', specifier }])
  assert.equal(result.edges[0].alias.path, rootPrefix + '/parent@1.0.0/node_modules/@scope/pkg')
  assert.equal(result.edges[0].alias.literalTarget, '../../../leaf@1.0.0/node_modules/leaf')
  assert.deepEqual(result.sourceSeal, f.sourceSeal)
  assert.equal(result.traversalComplete, true)
  assert.equal(result.actualDependencyResolution, false)
  assert.equal(result.dependencyGraphAdmitted, false)
  assert.equal(result.toolExecutionAdmitted, false)
})
