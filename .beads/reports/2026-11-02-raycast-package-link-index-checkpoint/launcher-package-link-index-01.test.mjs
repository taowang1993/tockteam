import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createCompactLinkIndex } from './launcher-package-link-index-01.mjs'
import { resolveLiteralLink } from './launcher-package-link-resolver-01.mjs'

test('rejects a partial namespace lookup and latches the failure',()=>{
 const rows=[{path:'tree/a',target:'b'},{path:'tree/b',target:'leaf'}]
 const expectedRowsSha256=createHash('sha256').update(rows.map(row=>JSON.stringify(row)+'\n').join('')).digest('hex')
 const index=createCompactLinkIndex({root:'tree',expectedCount:2,expectedRowsSha256})
 index.add(rows[0])
 let first
 assert.throws(()=>index.lookup('tree/a'),error=>{first=error;return /not sealed/.test(error.message)})
 assert.throws(()=>index.seal(),error=>error===first)
 assert.throws(()=>index.add(rows[1]),error=>error===first)
})

test('seals the complete expected namespace and resolves through its compact lookup',()=>{
 const rows=[{path:'tree/a',target:'b'},{path:'tree/b',target:'leaf'}]
 const expectedRowsSha256=createHash('sha256').update(rows.map(row=>JSON.stringify(row)+'\n').join('')).digest('hex')
 const index=createCompactLinkIndex({root:'tree',expectedCount:2,expectedRowsSha256})
 for(const row of rows)index.add(row)
 const sealed=index.seal()
 assert.ok(sealed&&sealed.complete===true,'Complete index metadata must be available after seal')
 assert.equal(sealed.count,2)
 assert.equal(sealed.rowsSha256,expectedRowsSha256)
 assert.ok(sealed.retainedEncodedBytes+sealed.resolverReserveBytes<=sealed.capBytes)
 assert.strictEqual(index.seal(),sealed)
 assert.deepEqual(index.lookup('tree/a'),{target:'b'})
 assert.deepEqual(index.lookup('tree/b'),{target:'leaf'})
 assert.equal(index.lookup('tree/ordinary'),null)
 const result=resolveLiteralLink({root:'tree',path:'tree/source',target:'a',lookup:index.lookup})
 assert.equal(result.status,'resolved')
 assert.equal(result.path,'tree/leaf')
 assert.equal(result.expansions,2)
})
