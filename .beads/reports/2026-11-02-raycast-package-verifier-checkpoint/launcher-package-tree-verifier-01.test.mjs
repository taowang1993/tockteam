import test from 'node:test'
import assert from 'node:assert/strict'
import { createInventoryTreeVerifier } from './launcher-package-tree-verifier-01.mjs'
import { registerTreeVerifierTests } from './launcher-build-tree-verifier-tests-accepted-02.mjs'
assert.equal(process.execPath, '/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node')
assert.equal(process.version, 'v24.20.0')
assert.equal(process.versions.modules, '137')
registerTreeVerifierTests({ test, assert, createInventoryTreeVerifier })

test('supplies the hash port with a frozen detached expected file description', () => {
  const goodHash = 'a'.repeat(64)
  const rootId = { dev:'9', ino:'1', uid:'501', mode:String(0o40700), size:'0', mtimeNs:'1', ctimeNs:'1' }
  const fileId = { dev:'9', ino:'2', uid:'501', mode:String(0o100600), size:'1', mtimeNs:'2', ctimeNs:'2' }
  const input = { path:'tree/item', bytes:1, sha256:goodHash, mode:0o100600 }
  let description
  const ports = {
    stat(path) {
      assert.ok(path === 'tree' || path === 'tree/item')
      return { ...(path === 'tree' ? rootId : fileId) }
    },
    names(path) { assert.equal(path, 'tree'); return { names:['item'], complete:true } },
    readLink() { throw new Error('No link is part of this fixture') },
    hashFile(path, bytes, identity, expectedFile) {
      assert.equal(path, 'tree/item'); assert.equal(bytes, 1); assert.deepEqual(identity, fileId)
      description = expectedFile
      input.path = 'outside/item'; input.bytes = 99; input.sha256 = 'b'.repeat(64); input.mode = 0o100644
      return { sha256:goodHash, identity:{ ...fileId } }
    },
  }
  const verifier = createInventoryTreeVerifier(ports, {
    root:'tree', uid:501, expectedEntries:2, expectedFiles:1, expectedDirectories:1,
    expectedSymlinks:0, expectedFileBytes:1,
  })
  assert.equal(verifier.consume({ path:'tree', directory:true, mode:0o40700 }), undefined)
  assert.equal(verifier.consume(input), undefined)
  assert.deepEqual(description, { path:'tree/item', bytes:1, sha256:goodHash, mode:0o100600 })
  assert.ok(Object.isFrozen(description))
  assert.notEqual(description, input)
  assert.throws(() => { description.bytes = 2 }, TypeError)
  assert.equal(verifier.finish().files, 1)
  assert.equal(verifier.verifyPostRead().postReadVerified, true)
})
