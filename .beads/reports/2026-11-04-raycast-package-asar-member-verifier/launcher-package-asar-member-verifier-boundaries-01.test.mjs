import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { createSmallAsarFixture } from './launcher-package-small-asar-fixture-01.mjs'
import { verifyPinnedAsarMember } from './launcher-package-asar-member-verifier-01.mjs'

const vectors={"main":{"name":"main","memberBytes":131073,"integrity":{"algorithm":"SHA256","hash":"dd84db969f4ff2abb79c8c2fbc06e8d8e02c46d6481c958e057f7ad7a24c58a7","blockSize":65537,"blocks":["237356e18b503616912abb8ffaed3a72591e397d4ac294c4637917d48a3f529d","eaf3729a93fb40e52c94b043de65c0f206b5ea63600ed750241340967bd2ceb7"]}},"short":{"name":"short","memberBytes":17,"integrity":{"algorithm":"SHA256","hash":"3e5718fea51a8f3f5baca61c77afab473c1810f8b9db330273b4011ce92c787e","blockSize":7,"blocks":["57355ac3303c148f11aef7cb179456b9232cde33a818dfda2c2fcb9325749a6b","068fe3f4798870ac810f810cfc57b64bef5f72ffbf8a99e7129cc302b588d622","76581baee0fcad96d08bfc0cdd2d3e269ee9161f2fedaf078ce5212a1f6ce981"]}},"empty":{"name":"empty","memberBytes":0,"integrity":{"algorithm":"SHA256","hash":"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855","blockSize":7,"blocks":["e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"]}}}
const fixtures=[]
function fresh(name){
  const vector=vectors[name],integrity=structuredClone(vector.integrity),bytes=vector.memberBytes
  const fixture=createSmallAsarFixture({jsonBytes:Buffer.from(JSON.stringify({files:{'main.js':{size:bytes,offset:'0',integrity}}})),payloadBytes:bytes})
  fixtures.push(fixture)
  console.log(JSON.stringify({fixtureBeforeVerification:fixture.manifest(),fixtureRetained:true}))
  return {fixture,input:{sourcePin:fixture.sourcePin,range:{start:fixture.expected.headerEnd,endExclusive:fixture.expected.headerEnd+bytes,bytes},integrity,byteBudget:bytes,guardSource:fixture.guardSource}}
}
after(()=>{for(const fixture of fixtures){const m=fixture.manifest();console.log(JSON.stringify({fixtureFinal:{root:m.root,currentOwnedIdentity:m.currentOwnedIdentity,mutations:m.mutations},fixtureRetained:true}))}})
function accepted(result,range,vector,spans){
  assert.deepEqual(result.memberRange,range);assert.notEqual(result.memberRange,range)
  assert.equal(result.sha256,vector.integrity.hash);assert.equal(result.verifiedBlocks,vector.integrity.blocks.length)
  assert.equal(result.consumedBytes,vector.memberBytes);assert.equal(result.sourceSpanReads,spans)
  assert.equal(result.sourceReadsClosed,true);assert.equal(result.sourceIdentityMatched,true)
  assert.equal(result.memberDigestMatchesDeclaration,true);assert.equal(result.sourcePinDigestVerifiedByThisInspection,false)
  assert.equal(Object.isFrozen(result),true);assert.equal(Object.isFrozen(result.memberRange),true)
  assert.throws(()=>{result.memberRange.bytes=1},TypeError)
}

test('rejects malformed input and aggregate budgets before any source callback',()=>{
  const {input}=fresh('short')
  let calls=0
  const guard=()=>{calls++;throw new Error('Preflight must not call the source guard')}
  const base={...input,guardSource:guard},reject=(bad,pattern=/Invalid ASAR member verification/)=>assert.throws(()=>verifyPinnedAsarMember(bad),pattern)
  for(const bad of [undefined,null,[],{}, {...base,extra:true},{...base,range:{...base.range,extra:true}}])reject(bad)
  for(const key of ['sourcePin','range','integrity','byteBudget','guardSource']){const bad={...base};delete bad[key];reject(bad)}
  for(const byteBudget of [-1,1.5,NaN,Infinity,'17',8388609])reject({...base,byteBudget})
  reject({...base,byteBudget:16},/aggregate member byte budget/)
  reject({...base,range:{...base.range,endExclusive:base.range.endExclusive-1}})
  reject({...base,range:{start:base.sourcePin.bytes-16,endExclusive:base.sourcePin.bytes+1,bytes:17}},/range outside source/)
  reject({...base,range:{...base.range,start:Number.MAX_SAFE_INTEGER+1}})
  const zero={...base,range:{start:0,endExclusive:0,bytes:0},integrity:structuredClone(vectors.empty.integrity),byteBudget:0}
  for(const key of ['start','endExclusive','bytes'])reject({...zero,range:{...zero.range,[key]:-0}})
  reject({...zero,byteBudget:-0})
  reject({...base,integrity:{...base.integrity,algorithm:'sha256'}},/Invalid ASAR integrity declaration/)
  reject({...base,sourcePin:{...base.sourcePin,path:base.sourcePin.path+String.fromCharCode(0)}},error=>error.code==='ERR_PINNED_SPAN_INPUT')
  const bytes=8388609
  reject({...base,sourcePin:{...base.sourcePin,bytes,identity:{...base.sourcePin.identity,size:String(bytes)}},range:{start:0,endExclusive:bytes,bytes},integrity:{algorithm:'SHA256',hash:'a'.repeat(64),blockSize:bytes,blocks:['a'.repeat(64)]},byteBudget:bytes},/aggregate member byte budget/)
  assert.equal(calls,0)
})

test('verifies empty and short custom-block members with frozen detached receipts',()=>{
  for(const name of ['empty','short']){
    const {input}=fresh(name),before=structuredClone({sourcePin:input.sourcePin,range:input.range,integrity:input.integrity})
    const result=verifyPinnedAsarMember(input)
    accepted(result,input.range,vectors[name],1)
    if(name==='empty')assert.equal(result.readCalls,0)
    else assert.ok(result.readCalls>=1)
    assert.deepEqual({sourcePin:input.sourcePin,range:input.range,integrity:input.integrity},before)
  }
})

test('compares actual global bytes independently of valid multi-block digests',()=>{
  const {input}=fresh('main')
  input.integrity.hash='a'.repeat(64)
  assert.throws(()=>verifyPinnedAsarMember(input),error=>error.code==='ERR_ASAR_MEMBER_DIGEST')
})

test('stops after the first block mismatch before the third span can open',()=>{
  const {fixture,input}=fresh('main'),nextSpan=new Error('Unexpected third-span guard')
  input.integrity.blocks[0]='a'.repeat(64)
  let calls=0
  input.guardSource=()=>{calls++;fixture.guardSource();if(calls===11)throw nextSpan}
  assert.throws(()=>verifyPinnedAsarMember(input),error=>error.code==='ERR_ASAR_MEMBER_BLOCK_DIGEST')
  assert.equal(calls,10)
})

test('captures source, range, declaration, budget and guard before callbacks',()=>{
  const {fixture,input}=fresh('main'),range=structuredClone(input.range)
  input.sourcePin={...input.sourcePin,sha256:'0'.repeat(64),identity:{...input.sourcePin.identity}}
  let calls=0
  input.guardSource=()=>{
    calls++;fixture.guardSource()
    if(calls===1){
      input.sourcePin.path='/mutated';input.sourcePin.bytes=0;input.sourcePin.identity.size='0'
      input.range.start=0;input.range.endExclusive=0;input.range.bytes=0
      input.integrity.hash='f'.repeat(64);input.integrity.blocks[0]='e'.repeat(64)
      input.byteBudget=0;input.guardSource=()=>{throw new Error('Replacement guard must not run')}
    }
  }
  const result=verifyPinnedAsarMember(input)
  accepted(result,range,vectors.main,3)
  assert.ok(calls>=15)
})

test('preserves the pinned identity failure after an owned source changes between closed reads',()=>{
  const {fixture,input}=fresh('main')
  let calls=0
  input.guardSource=()=>{
    calls++
    if(calls===6){const after=fixture.truncateOwnedByOne();console.log(JSON.stringify({ownedMutation:{root:fixture.root,kind:'truncate-by-one',after}}))}
    fixture.guardSource()
  }
  assert.throws(()=>verifyPinnedAsarMember(input),error=>error.code==='ERR_PINNED_SPAN_IDENTITY')
  assert.equal(calls,6)
})
