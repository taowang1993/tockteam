import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeAsarIntegrity } from './launcher-package-asar-integrity-declaration-01.mjs'

test('normalizes a bounded two-block declaration and rejects inconsistent single-block metadata',()=>{
  const integrity={algorithm:'SHA256',hash:'a'.repeat(64),blockSize:4194304,blocks:['b'.repeat(64),'c'.repeat(64)]}
  const result=normalizeAsarIntegrity({memberBytes:4194305,integrity})
  assert.ok(result,'The integrity normalizer must return a detached declaration')
  assert.deepEqual(result,integrity);assert.notEqual(result,integrity);assert.notEqual(result.blocks,integrity.blocks)
  assert.equal(Object.isFrozen(result),true);assert.equal(Object.isFrozen(result.blocks),true)
  assert.throws(()=>normalizeAsarIntegrity({memberBytes:1,integrity:{...integrity,blocks:['b'.repeat(64)]}}),/Invalid ASAR integrity declaration/)
})
