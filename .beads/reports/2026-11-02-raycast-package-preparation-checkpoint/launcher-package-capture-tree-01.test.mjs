import test from 'node:test'
import assert from 'node:assert/strict'
import { captureTreeInventory } from './launcher-package-capture-tree-01.mjs'
import { captureFixture } from './launcher-package-capture-tree-fixture-01.mjs'

test('captures a bounded candidate tree and independently verifies every file before returning a complete snapshot',()=>{
 const f=captureFixture(),result=captureTreeInventory(f.ports,f.options)
 assert.equal(result.snapshotComplete,true)
 assert.equal(result.toolExecutionAdmitted,false)
 assert.deepEqual(result.counts,{entries:2,files:1,directories:1,symlinks:0,fileBytes:3})
 assert.deepEqual(result.records.map(r=>r.row),[
  {path:'tool',directory:true,mode:0o40755},
  {path:'tool/item',bytes:3,sha256:f.digest(Buffer.from('abc')),mode:0o100644}
 ])
 assert.match(result.metadataSha256,/^[a-f0-9]{64}$/)
 assert.ok(result.retainedRecordsJsonBytes<=4194304)
 assert.ok(Object.isFrozen(result)&&Object.isFrozen(result.records)&&result.records.every(r=>Object.isFrozen(r)&&Object.isFrozen(r.row)&&Object.isFrozen(r.identity)))
})
