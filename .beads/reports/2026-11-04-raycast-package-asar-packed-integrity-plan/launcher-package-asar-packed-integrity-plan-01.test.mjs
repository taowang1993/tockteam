import assert from 'node:assert/strict'
import test from 'node:test'
import { planPackedAsarIntegrity } from './launcher-package-asar-packed-integrity-plan-01.mjs'

const hash=char=>char.repeat(64)
test('binds packed declarations to the same header and explicitly counts unverified entries',()=>{
  const multi={algorithm:'SHA256',hash:hash('a'),blockSize:2,blocks:[hash('c'),hash('b')]}
  const single={algorithm:'SHA256',hash:hash('d'),blockSize:7,blocks:[hash('d')]}
  const input={header:{files:{
    'z.js':{size:3,offset:'0',integrity:multi},
    dir:{files:{'火🙂.js':{size:1,offset:'3',integrity:single}}},
    'external.bin':{size:2,unpacked:true},
    link:{link:'z.js'},
    maybe:{unpacked:true,files:{'looks-packed.bin':{size:1,offset:'4',unpacked:false}}},
  }},archiveBytes:1000,headerSize:12}
  const before=structuredClone(input),sourceObjects=[input,input.header,input.header.files,multi,multi.blocks,single,single.blocks]
  const result=planPackedAsarIntegrity(input)
  assert.ok(result,'The packed-integrity planner must return header-bound verification plans')
  assert.deepEqual(Object.keys(result),['plans','counts','serializedPlanBytes','unverifiedCounts','memberContentsVerified','sourceProvenanceVerified','completeInspectorAdmitted'])
  assert.deepEqual(result.plans,[
    {path:'dir/火🙂.js',range:{start:23,endExclusive:24,bytes:1},integrity:{algorithm:'SHA256',hash:hash('d'),blockSize:7,blocks:[hash('d')]}},
    {path:'z.js',range:{start:20,endExclusive:23,bytes:3},integrity:{algorithm:'SHA256',hash:hash('a'),blockSize:2,blocks:[hash('c'),hash('b')]}},
  ])
  assert.deepEqual(result.counts,{directories:2,files:4,links:1,packedFiles:3,unpackedFiles:1})
  assert.deepEqual(result.unverifiedCounts,{links:1,unpackedFiles:1,packedFilesUnderUnpackedDirectories:1})
  assert.equal(result.serializedPlanBytes,Buffer.byteLength(JSON.stringify(result.plans)))
  assert.equal(result.memberContentsVerified,false);assert.equal(result.sourceProvenanceVerified,false);assert.equal(result.completeInspectorAdmitted,false)
  for(const value of [result,result.plans,result.counts,result.unverifiedCounts,...result.plans.flatMap(plan=>[plan,plan.range,plan.integrity,plan.integrity.blocks])])assert.equal(Object.isFrozen(value),true)
  assert.notEqual(result.plans[0].integrity,single);assert.notEqual(result.plans[0].integrity.blocks,single.blocks)
  assert.notEqual(result.plans[1].integrity,multi);assert.notEqual(result.plans[1].integrity.blocks,multi.blocks)
  assert.throws(()=>{result.plans[0].range.bytes=0},TypeError)
  assert.throws(()=>result.plans[1].integrity.blocks.push(hash('e')),TypeError)
  assert.deepEqual(input,before)
  for(const value of sourceObjects)assert.equal(Object.isFrozen(value),false)
})
