import test from 'node:test'
import assert from 'node:assert/strict'
import { createCopyingTreeVerifier } from './launcher-package-copying-tree-01.mjs'
import { copyingTreeFixture } from './launcher-package-copying-tree-fixture-01.mjs'

test('stops an unexpected source name before reading or copying that file',()=>{
 const f=copyingTreeFixture()
 f.names.set('tree',['0-unexpected','data','empty','link'])
 const tree=createCopyingTreeVerifier(f.source,f.copy,{...f.options,expectedEntries:5,expectedFiles:2,expectedFileBytes:2})
 assert.equal(tree.consume(f.rows[0]),undefined)
 assert.throws(()=>tree.consume(f.rows[1]),/Current path differs from the expected inventory/)
 assert.equal(f.writes.length,1)
 assert.equal(f.writes[0].kind,'directory')
 assert.equal(f.readPaths.includes('tree/0-unexpected'),false)
 assert.equal(f.readPaths.includes('tree/data'),false)
 assert.throws(()=>tree.finish())
 assert.equal(f.finishes.length,0)
})

test('copies only verified mixed rows through the copy hash port and finishes once',()=>{
 const f=copyingTreeFixture()
 f.source.hashFile=()=>{throw new Error('File bytes must be measured by the copy port')}
 const copyFile=f.copy.file
 f.copy.file=(row,id)=>{assert.ok(Object.isFrozen(row));assert.ok(Object.isFrozen(id));return copyFile(row,id)}
 const tree=createCopyingTreeVerifier(f.source,f.copy,f.options)
 for(const row of f.rows)assert.equal(tree.consume(row),undefined)
 assert.deepEqual(f.writes.map(row=>row.kind),['directory','file','directory','symlink'])
 assert.deepEqual(f.writes.map(row=>row.row),f.rows)
 const finished=tree.finish()
 assert.equal(finished.copiesProvisional,true)
 assert.equal(finished.postReadVerified,false)
 assert.strictEqual(tree.finish(),finished)
 assert.equal(f.finishes.length,1)
 const verified=tree.verifyPostRead()
 assert.equal(verified.postReadVerified,true)
 assert.equal(verified.copiesProvisional,true)
 assert.strictEqual(tree.verifyPostRead(),verified)
})
