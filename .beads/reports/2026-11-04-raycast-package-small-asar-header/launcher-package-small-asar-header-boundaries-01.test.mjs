import assert from 'node:assert/strict'
import test,{after} from 'node:test'
import { createSmallAsarFixture } from './launcher-package-small-asar-fixture-01.mjs'
import { inspectPinnedSmallAsarHeader } from './launcher-package-small-asar-header-01.mjs'

const fixtures=[]
let common
function fresh(options){const fixture=createSmallAsarFixture(options);fixtures.push(fixture);console.log(JSON.stringify({fixtureBeforeInspection:fixture.manifest(),fixtureRetained:true}));return fixture}
function sizedJson(length){const skeleton='{"files":{"a":{"size":0,"offset":"0","integrity":{"note":""}}}}';return Buffer.from(skeleton.replace('""','"'+'x'.repeat(length-skeleton.length)+'"'))}
function base(){return common??=fresh({jsonBytes:sizedJson(65520),payloadBytes:0})}
function request(fixture,changes={}){return{sourcePin:fixture.sourcePin,byteBudget:fixture.expected.headerEnd,guardSource:fixture.guardSource,...changes}}
after(()=>{for(const fixture of fixtures){const m=fixture.manifest();console.log(JSON.stringify({fixtureFinal:{root:m.root,currentOwnedIdentity:m.currentOwnedIdentity,mutations:m.mutations,fileCount:m.fileCount,totalSyntheticBytes:m.totalSyntheticBytes},fixtureRetained:true}))}})

test('rejects invalid inputs before callbacks and stops an undersized budget before JSON reads',()=>{
  const f=base()
  for(const byteBudget of [-0,-1,0,27,65537,1.5,NaN,Infinity,'64']){
    let calls=0
    assert.throws(()=>inspectPinnedSmallAsarHeader(request(f,{byteBudget,guardSource(){calls++;f.guardSource()}})),/Invalid/)
    assert.equal(calls,0)
  }
  for(const sourcePin of [
    {...f.sourcePin,bytes:27},{...f.sourcePin,sha256:'bad'},
    {...f.sourcePin,path:f.sourcePin.path+String.fromCharCode(0)},
    {...f.sourcePin,identity:{...f.sourcePin.identity,uid:'-1'}},
  ]){
    let calls=0
    assert.throws(()=>inspectPinnedSmallAsarHeader(request(f,{sourcePin,guardSource(){calls++;f.guardSource()}})),/Invalid/)
    assert.equal(calls,0)
  }
  let calls=0
  assert.throws(()=>inspectPinnedSmallAsarHeader(request(f,{byteBudget:f.expected.headerEnd-1,guardSource(){
    f.guardSource();calls++;if(calls>10)throw new Error('JSON consumption started after an insufficient budget')
  }})),/aggregate framed header budget/)
  assert.equal(calls,10)
})

test('binds source, budget and guard snapshots and leaves whole-source SHA unverified',()=>{
  const f=base(),pin=JSON.parse(JSON.stringify(f.sourcePin))
  const input={sourcePin:pin,byteBudget:f.expected.headerEnd,guardSource(){
    f.guardSource();pin.path=f.root+'/never-created.asar';pin.bytes=0;pin.identity.ino='0'
    input.byteBudget=28;input.guardSource=()=>{throw new Error('Replaced guard must not run')}
  }}
  const result=inspectPinnedSmallAsarHeader(input)
  assert.equal(result.headerSha256,f.expected.headerSha256);assert.equal(result.consumedBytes,f.expected.headerEnd)
  const wrongMetadata=inspectPinnedSmallAsarHeader(request(f,{sourcePin:{...f.sourcePin,sha256:'0'.repeat(64)}}))
  assert.equal(wrongMetadata.headerSha256,f.expected.headerSha256);assert.equal(wrongMetadata.sourcePinDigestVerifiedByThisInspection,false)
  const marker=new Error('Owned guard stopped the composed inspection');let calls=0
  assert.throws(()=>inspectPinnedSmallAsarHeader(request(f,{guardSource(){f.guardSource();if(++calls===6)throw marker}})),error=>error===marker)
  assert.equal(calls,6)
})

test('accepts exactly65536 total framed bytes and rejects a larger header after prefixes',()=>{
  const exact=base()
  assert.equal(exact.expected.headerEnd,65536)
  const result=inspectPinnedSmallAsarHeader(request(exact))
  assert.equal(result.consumedBytes,65536);assert.equal(result.sourceSpanReads,3)
  assert.equal(result.headerSha256,exact.expected.headerSha256);assert.equal(result.sourcePinDigestVerifiedByThisInspection,false)
  const over=fresh({jsonBytes:sizedJson(65521),payloadBytes:0})
  assert.equal(over.expected.headerEnd,65540);let calls=0
  assert.throws(()=>inspectPinnedSmallAsarHeader(request(over,{byteBudget:65536,guardSource(){
    over.guardSource();calls++;if(calls>10)throw new Error('Oversized header body was consumed')
  }})),/total framed header retention limit/)
  assert.equal(calls,10)
})

test('rejects malformed framing, malformed UTF8 and a canonical invalid root',()=>{
  const prefix=Buffer.from([0,0,0,0,56,0,0,0]),badFrame=fresh({prefix})
  assert.throws(()=>inspectPinnedSmallAsarHeader(request(badFrame)),/Invalid ASAR header frame/)
  const bytes=Buffer.from('{"files":{"a":{"size":0,"offset":"0","integrity":{"note":"x"}}}}')
  const index=bytes.indexOf('"x"');assert.ok(index>=0);bytes[index+1]=0xff
  const badUtf8=fresh({jsonBytes:bytes,payloadBytes:0})
  assert.throws(()=>inspectPinnedSmallAsarHeader(request(badUtf8)),/UTF8 encoding/)
  const badRoot=fresh({jsonBytes:Buffer.from('{"files":[]}'),payloadBytes:0})
  assert.equal(badRoot.expected.headerEnd,28)
  assert.throws(()=>inspectPinnedSmallAsarHeader(request(badRoot)),/files root/)
})

test('rejects nonzero padding after the closed JSON and padding reads',()=>{
  const fixture=fresh({paddingByte:1})
  assert.equal(fixture.expected.paddingBytes,3)
  assert.throws(()=>inspectPinnedSmallAsarHeader(request(fixture)),/nonzero string padding/)
})

test('propagates downstream row limits without returning partial inventory',()=>{
  const header={files:Object.fromEntries(Array.from({length:500},(_,i)=>['f'+i,{size:0,offset:'0'}]))}
  const fixture=fresh({jsonBytes:Buffer.from(JSON.stringify(header)),payloadBytes:0})
  assert.throws(()=>inspectPinnedSmallAsarHeader(request(fixture)),/serialized row array limit/)
})

test('detects an intentional owned source change between closed span reads',()=>{
  const fixture=fresh();let calls=0
  assert.throws(()=>inspectPinnedSmallAsarHeader(request(fixture,{guardSource(){
    fixture.guardSource();if(++calls===6)fixture.truncateOwnedByOne()
  }})),error=>error?.code==='ERR_PINNED_SPAN_IDENTITY')
  assert.equal(calls,6);assert.equal(fixture.manifest().currentOwnedIdentity.size,'67')
})
