import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collectDeclaredSiblingGraph } from './launcher-package-declared-graph-02.mjs'

const rootPrefix = '/snapshot/node_modules/.pnpm'
const parentRoot = rootPrefix + '/parent@1.0.0/node_modules/parent'
const leafRoot = rootPrefix + '/leaf@1.0.0/node_modules/leaf'
const aliasBase = rootPrefix + '/parent@1.0.0/node_modules'
const fullIdentity = ({ ino, mode, size = 0 }) => ({
  dev: '1', ino: String(ino), uid: '501', mode: String(mode), size: String(size),
  mtimeNs: '1', ctimeNs: '1',
})
function fixture(asyncPort) {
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
  const descriptors = [{ kind: 'dependencies', specifier: '1.0.0' }]
  const literalTarget = '../../leaf@1.0.0/node_modules/leaf'
  const edge = {
    parent: parentRoot,
    dependency: 'leaf',
    declarations: descriptors,
    status: 'present',
    alias: {
      path: aliasBase + '/leaf',
      identity: fullIdentity({ ino: 30, mode: 0o120755, size: Buffer.byteLength(literalTarget) }),
      literalTarget,
    },
    target: { path: leafRoot, identity: leaf.rootIdentity },
  }
  const seal = { complete: true, nodeCount: 2, aliasCount: 1 }
  const calls = []
  const ports = {
    readNode(path) {
      calls.push('readNode')
      if (path === parentRoot) return parent
      if (path === leafRoot) return leaf
      throw new Error('Unexpected fixture node: ' + path)
    },
    readEdge() { calls.push('readEdge'); return edge },
    finish() { calls.push('finish'); return seal },
  }
  if (asyncPort === 'readNode') {
    ports.readNode = async function (path) {
      calls.push('readNode')
      return path === parentRoot ? parent : leaf
    }
  } else if (asyncPort === 'readEdge') {
    ports.readEdge = async function () { calls.push('readEdge'); return edge }
  } else {
    ports.finish = async function () { calls.push('finish'); return seal }
  }
  return { calls, ports }
}
function rejectsBeforeCalls(asyncPort) {
  const f = fixture(asyncPort)
  assert.throws(() => collectDeclaredSiblingGraph(f.ports, { rootPrefix, roots: [parentRoot] }), /synchronous/i)
  assert.deepEqual(f.calls, [])
}

test('preflights native async readNode before invoking any ports', () => rejectsBeforeCalls('readNode'))
test('preflights native async readEdge before invoking any ports', () => rejectsBeforeCalls('readEdge'))
test('preflights native async finish before invoking any ports', () => rejectsBeforeCalls('finish'))
