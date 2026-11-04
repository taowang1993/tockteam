import assert from 'node:assert/strict'
import test from 'node:test'
import { planPackedAsarIntegrity } from './launcher-package-asar-packed-integrity-plan-01.mjs'

const hash=char=>char.repeat(64)
const EMPTY='e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
const declaration=(bytes=1,blockSize=1,char='a')=>({algorithm:'SHA256',hash:bytes===0?EMPTY:hash(char),blockSize,blocks:Array(Math.max(1,Math.ceil(bytes/blockSize))).fill(bytes===0?EMPTY:hash(char))})
const file=(size=1,offset='0',integrity=declaration(size,size||1))=>({size,offset,integrity})
const request=(files,overrides={})=>({header:{files},archiveBytes:1048576,headerSize:12,...overrides})
const rejects=(input,pattern=/Invalid ASAR/)=>assert.throws(()=>planPackedAsarIntegrity(input),pattern)

test('requires exact request, header and safe geometry fields',()=>{
  const good=request({main:file()},{archiveBytes:21})
  for(const input of [undefined,null,[],{}, {...good,extra:true}])rejects(input,/Invalid ASAR packed integrity plan/)
  for(const key of ['header','archiveBytes','headerSize']){const bad={...good};delete bad[key];rejects(bad,/request fields/)}
  for(const bad of [
    {...good,header:{files:good.header.files,extra:true}},
    {...good,header:{files:[]}},
    {...good,headerSize:11},
    {...good,headerSize:-0},
    {...good,archiveBytes:Number.MAX_SAFE_INTEGER+1},
    {...good,archiveBytes:20},
    {...good,header:{files:{main:{...file(),offset:'00'}}}},
  ])rejects(bad)
  const empty=planPackedAsarIntegrity(request({}))
  assert.deepEqual(empty.plans,[]);assert.equal(empty.serializedPlanBytes,2)
})

test('requires own declarations for planned leaves while counting skipped content once',()=>{
  rejects(request({planned:{size:1,offset:'0'}}),/required own integrity declaration/)
  rejects(request({planned:file(1,'0',{...declaration(),algorithm:'sha256'})}),/Invalid ASAR integrity declaration/)
  const input=request({
    local:{size:1,unpacked:true,integrity:{algorithm:1}},
    outer:{unpacked:true,files:{nested:{unpacked:false,files:{leaf:{size:1,offset:'0',unpacked:false,integrity:{algorithm:1}}}}}},
    alias:{link:'outer/nested/leaf'},
  })
  const result=planPackedAsarIntegrity(input)
  assert.deepEqual(result.plans,[]);assert.equal(result.serializedPlanBytes,2)
  assert.deepEqual(result.counts,{directories:2,files:2,links:1,packedFiles:1,unpackedFiles:1})
  assert.deepEqual(result.unverifiedCounts,{links:1,unpackedFiles:1,packedFilesUnderUnpackedDirectories:1})
  assert.equal(result.memberContentsVerified,false)
})

test('traverses own special property names and sorts paths by code units',()=>{
  const entry=JSON.stringify(file())
  const files=JSON.parse('{"__proto__":'+entry+',"constructor":'+entry+',"A":'+entry+',"a":'+entry+',"火":'+entry+'}')
  const before=structuredClone(files),result=planPackedAsarIntegrity(request(files))
  assert.deepEqual(result.plans.map(plan=>plan.path),['A','__proto__','a','constructor','火'])
  assert.equal(Object.hasOwn(files,'__proto__'),true)
  assert.equal(Object.getPrototypeOf(files),Object.prototype)
  assert.deepEqual(files,before)
  assert.deepEqual(result.unverifiedCounts,{links:0,unpackedFiles:0,packedFilesUnderUnpackedDirectories:0})
})

test('represents a hypothetical member above8MiB solely as geometry',()=>{
  const bytes=8388609
  const result=planPackedAsarIntegrity(request({large:file(bytes,'0',declaration(bytes,bytes,'c'))},{archiveBytes:8388629}))
  assert.deepEqual(result.plans[0].range,{start:20,endExclusive:8388629,bytes})
  assert.equal(result.plans[0].integrity.blocks.length,1)
  assert.equal(result.memberContentsVerified,false);assert.equal(result.sourceProvenanceVerified,false);assert.equal(result.completeInspectorAdmitted,false)
})

test('bounds the exact UTF8 plan array before append and accounts for all plans',()=>{
  const bytes=974,integrity={algorithm:'SHA256',hash:hash('a'),blockSize:1,blocks:Array(974).fill(hash('b'))}
  const exact=planPackedAsarIntegrity(request({['x'.repeat(79)]:file(bytes,'0',structuredClone(integrity))}))
  assert.equal(exact.plans.length,1);assert.equal(exact.serializedPlanBytes,65536)
  assert.equal(Buffer.byteLength(JSON.stringify(exact.plans)),65536)
  rejects(request({['x'.repeat(77)+'火']:file(bytes,'0',structuredClone(integrity))}),/serialized plan array limit/)
  rejects(request({a:file(512,'0',declaration(512,1)),b:file(512,'0',declaration(512,1))}),/serialized plan array limit/)
  const sameSpan=planPackedAsarIntegrity(request({a:file(),b:file()}))
  assert.deepEqual(sameSpan.plans[0].range,sameSpan.plans[1].range)
  assert.equal(sameSpan.memberContentsVerified,false)
})

test('returns detached frozen plans that remain stable after caller mutation',()=>{
  const input=request({file:file(2,'0',declaration(2,1))},{archiveBytes:22})
  const entry=input.header.files.file,before=structuredClone(input),result=planPackedAsarIntegrity(input)
  assert.deepEqual(input,before)
  for(const value of [input,input.header,input.header.files,entry,entry.integrity,entry.integrity.blocks])assert.equal(Object.isFrozen(value),false)
  for(const value of [result,result.plans,result.counts,result.unverifiedCounts,result.plans[0],result.plans[0].range,result.plans[0].integrity,result.plans[0].integrity.blocks])assert.equal(Object.isFrozen(value),true)
  assert.notEqual(result.plans[0].integrity,entry.integrity);assert.notEqual(result.plans[0].integrity.blocks,entry.integrity.blocks)
  assert.throws(()=>{result.counts.files=0},TypeError)
  assert.throws(()=>result.plans[0].integrity.blocks.push(hash('f')),TypeError)
  entry.size=0;entry.offset='9';entry.integrity.hash=hash('f');entry.integrity.blocks[0]=hash('e')
  input.header.files.extra=file()
  assert.deepEqual(result.plans[0].range,{start:20,endExclusive:22,bytes:2})
  assert.equal(result.plans[0].integrity.hash,hash('a'));assert.equal(result.plans[0].integrity.blocks[0],hash('a'))
  assert.equal(result.plans.length,1);assert.equal(result.counts.files,1)
})
