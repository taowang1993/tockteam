import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
const work='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const modulePath=process.env.TOCKTEAM_TUPLE_PROJECTOR_MODULE,expectedSha=process.env.TOCKTEAM_TUPLE_PROJECTOR_SHA256
assert.ok(modulePath.startsWith(work+'/launcher-build-inventory-projector-'))
const bytes=readFileSync(modulePath);assert.ok(bytes.length<=65536);assert.equal(createHash('sha256').update(bytes).digest('hex'),expectedSha)
const {createInventoryArrayProjector}=await import(pathToFileURL(modulePath).href)
const loader=work+'/launcher-build-json-parser-loader-01.mjs',loaderBytes=readFileSync(loader)
assert.equal(createHash('sha256').update(loaderBytes).digest('hex'),'f6b2a7ee885a343d26f8adef36fec379e18f3a78575af2303cde3bcdef8f37df')
const {loadPinnedJsonParser}=await import(pathToFileURL(loader).href),Parser=loadPinnedJsonParser()
function read(value,expectedCount=1,maxRowBytes=65536){
 const input=Buffer.from(typeof value==='string'?value:JSON.stringify(value)),p=createInventoryArrayProjector(Parser,{arrayKey:'records',expectedCount,maxExpandedBytes:input.length,maxRowBytes,maxDepth:16}),out=[]
 for(let i=0;i<input.length;i++)out.push(...p.write(input.subarray(i,i+1)))
 assert.equal(p.finish().rowCount,expectedCount);return JSON.parse(JSON.stringify(out))
}
test('emits compact inventory tuples across UTF-8 chunk boundaries',()=>{
 const rows=[[0,'café/∑','f',['1','2','501','33188','3','4','5'],'a'.repeat(64)]]
 assert.deepEqual(read({records:rows}),rows)
})
test('rejects an object where a tuple is required',()=>assert.throws(()=>read({records:[{path:'x'}]}),/rows must be arrays/))
test('rejects truncated input and excess rows',()=>{
 assert.throws(()=>read('{"records":[[1]]'))
 assert.throws(()=>read({records:[[1],[2]]},1),/too many rows/)
})
test('enforces row byte limits and sensitive nested keys',()=>{
 assert.throws(()=>read({records:[['x'.repeat(64)]]},1,32),/bound/)
 assert.throws(()=>read('{"records":[[{"__proto__":1}]]}'),/Prototype-sensitive/)
})
