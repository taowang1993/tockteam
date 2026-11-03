import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collectDeclaredSiblingGraph } from './launcher-package-declared-graph-02.mjs'

const defaultPrefix = '/snapshot/node_modules/.pnpm'
const identity = ({ ino, mode, size = 0 }) => ({
  dev: '1', ino: String(ino), uid: '501', mode: String(mode), size: String(size),
  mtimeNs: '1', ctimeNs: '1',
})
const sourceSeal = { complete: true, nodeCount: 1, aliasCount: 0 }
function isolatedNode(path) {
  return {
    path,
    rootIdentity: identity({ ino: 10, mode: 0o40755 }),
    manifest: {
      path: path + '/package.json', bytes: 80, sha256: 'a'.repeat(64),
      identity: identity({ ino: 11, mode: 0o100644, size: 80 }),
    },
    declarations: { name: 'island', version: '1.0.0', dependencies: {} },
  }
}
function exercise(rootPrefix, path) {
  const node = isolatedNode(path)
  let readCount = 0
  let finished = false
  const ports = {
    readNode(candidate) { readCount++; assert.equal(candidate, path); return node },
    readEdge() { throw new Error('Unexpected edge lookup') },
    finish() { finished = true; return sourceSeal },
  }
  return { node, ports, get readCount() { return readCount }, get finished() { return finished }, rootPrefix, path }
}
function rejectBeforeRead(name, rootPrefix, path) {
  test(name, () => {
    const f = exercise(rootPrefix, path)
    assert.throws(() => collectDeclaredSiblingGraph(f.ports, { rootPrefix, roots: [path] }))
    assert.equal(f.readCount, 0)
    assert.equal(f.finished, false)
  })
}

rejectBeforeRead('rejects a relative matching root prefix', 'relative', 'relative/island@1.0.0/node_modules/island')
rejectBeforeRead('rejects an empty prefix with an absolute seed', '', '/island@1.0.0/node_modules/island')
rejectBeforeRead('rejects NUL in a matching prefix and seed', '/snapshot/\0/node_modules/.pnpm', '/snapshot/\0/node_modules/.pnpm/island@1.0.0/node_modules/island')
const unpaired = String.fromCharCode(0xd800)
rejectBeforeRead('rejects an unpaired surrogate in a matching prefix and seed', '/snapshot/' + unpaired + '/node_modules/.pnpm', '/snapshot/' + unpaired + '/node_modules/.pnpm/island@1.0.0/node_modules/island')
const longPrefix = '/snapshot/' + 'x'.repeat(4096)
rejectBeforeRead('rejects a prefix longer than 4,096 UTF-8 bytes', longPrefix, longPrefix + '/island@1.0.0/node_modules/island')
const deepPrefix = '/' + Array(65).fill('x').join('/')
rejectBeforeRead('rejects a prefix with 65 path components', deepPrefix, deepPrefix + '/island@1.0.0/node_modules/island')
rejectBeforeRead('rejects NUL in the seed suffix', defaultPrefix, defaultPrefix + '/island@1.0.0/node_modules/island\0')
rejectBeforeRead('rejects an unpaired surrogate in the seed suffix', defaultPrefix, defaultPrefix + '/island@1.0.0/node_modules/' + unpaired)
const exactLeading = defaultPrefix + '/'
const exactLengthRoot = exactLeading + 'x'.repeat(4097 - Buffer.byteLength(exactLeading))
rejectBeforeRead('rejects a seed path exactly 4,097 UTF-8 bytes long', defaultPrefix, exactLengthRoot)
const prefixComponents = defaultPrefix.split('/').filter(Boolean).length
const sixtyFiveComponentSeed = defaultPrefix + '/' + Array(65 - prefixComponents).fill('x').join('/')
rejectBeforeRead('rejects a seed path with 65 components', defaultPrefix, sixtyFiveComponentSeed)

test('accepts a normalized package path under a valid Unicode prefix', () => {
  const rootPrefix = '/snapshot/项目/node_modules/.pnpm'
  const path = rootPrefix + '/island@1.0.0/node_modules/island'
  const f = exercise(rootPrefix, path)
  const result = collectDeclaredSiblingGraph(f.ports, { rootPrefix, roots: [path] })
  assert.deepEqual(result.nodes, [f.node])
  assert.deepEqual(result.edges, [])
  assert.deepEqual(result.sourceSeal, sourceSeal)
  assert.equal(result.traversalComplete, true)
  assert.equal(result.actualDependencyResolution, false)
  assert.equal(result.dependencyGraphAdmitted, false)
  assert.equal(result.toolExecutionAdmitted, false)
  assert.equal(f.readCount, 1)
  assert.equal(f.finished, true)
})
