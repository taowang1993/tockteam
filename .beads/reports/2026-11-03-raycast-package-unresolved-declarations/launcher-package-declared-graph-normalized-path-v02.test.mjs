import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collectDeclaredSiblingGraph } from './launcher-package-declared-graph-02.mjs'

const rootPrefix = '/snapshot/node_modules/.pnpm'
const badRoot = rootPrefix + '/island@1.0.0/node_modules/island/../../../../outside'
const identity = ({ ino, mode, size = 0 }) => ({
  dev: '1', ino: String(ino), uid: '501', mode: String(mode), size: String(size),
  mtimeNs: '1', ctimeNs: '1',
})
const node = {
  path: badRoot,
  rootIdentity: identity({ ino: 1, mode: 0o40755 }),
  manifest: {
    path: badRoot + '/package.json', bytes: 80, sha256: 'a'.repeat(64),
    identity: identity({ ino: 2, mode: 0o100644, size: 80 }),
  },
  declarations: { name: 'island', version: '1.0.0', dependencies: {} },
}

test('rejects a prefix-matching traversal seed before reading or finishing', () => {
  let readCount = 0
  let finished = false
  const ports = {
    readNode(path) { readCount++; assert.equal(path, badRoot); return node },
    readEdge() { throw new Error('Unexpected edge lookup') },
    finish() { finished = true; return { complete: true } },
  }
  assert.throws(() => collectDeclaredSiblingGraph(ports, { rootPrefix, roots: [badRoot] }), /normalized package path/i)
  assert.equal(readCount, 0)
  assert.equal(finished, false)
})
