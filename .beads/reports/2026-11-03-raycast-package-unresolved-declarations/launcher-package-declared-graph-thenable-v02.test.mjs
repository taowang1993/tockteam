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
function fixture(thenablePort) {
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
  let thenCalls = 0
  const asThenable = value => ({ ...value, then() { thenCalls++; throw new Error('then must not be invoked') } })
  const ports = {
    readNode(path) {
      calls.push('readNode')
      const value = path === parentRoot ? parent : leaf
      return thenablePort === 'readNode' ? asThenable(value) : value
    },
    readEdge() {
      calls.push('readEdge')
      return thenablePort === 'readEdge' ? asThenable(edge) : edge
    },
    finish() {
      calls.push('finish')
      return thenablePort === 'finish' ? asThenable(seal) : seal
    },
  }
  return { calls, ports, get thenCalls() { return thenCalls } }
}
function rejectsThenable(portName, expectedCalls) {
  const f = fixture(portName)
  assert.throws(() => collectDeclaredSiblingGraph(f.ports, { rootPrefix, roots: [parentRoot] }), /synchronous/i)
  assert.deepEqual(f.calls, expectedCalls)
  assert.equal(f.thenCalls, 0)
}

test('rejects a thenable readNode result without invoking then or later ports', () => rejectsThenable('readNode', ['readNode']))
test('rejects a thenable readEdge result without invoking then or later ports', () => rejectsThenable('readEdge', ['readNode', 'readEdge']))
test('rejects a thenable finish result without invoking then', () => rejectsThenable('finish', ['readNode', 'readEdge', 'readNode', 'finish']))
