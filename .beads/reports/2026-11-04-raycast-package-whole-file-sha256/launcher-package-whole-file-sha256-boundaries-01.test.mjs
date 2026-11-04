import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { createSmallAsarFixture } from './launcher-package-small-asar-fixture-01.mjs'
import { createEmptyOwnedFileFixture } from './launcher-package-empty-file-fixture-01.mjs'
import { verifyPinnedWholeFileSha256 } from './launcher-package-whole-file-sha256-01.mjs'

const vector={"name":"main","memberBytes":131073,"integrity":{"algorithm":"SHA256","hash":"dd84db969f4ff2abb79c8c2fbc06e8d8e02c46d6481c958e057f7ad7a24c58a7","blockSize":65537,"blocks":["237356e18b503616912abb8ffaed3a72591e397d4ac294c4637917d48a3f529d","eaf3729a93fb40e52c94b043de65c0f206b5ea63600ed750241340967bd2ceb7"]}}
const EMPTY='e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
const fixtures=[]
let asarCreated=0
function recordFixture(fixture){
  fixtures.push(fixture)
  console.log(JSON.stringify({fixtureBeforeWholeFileCheck:fixture.manifest(),fixtureRetained:true}))
  return fixture
}
function freshAsar(large=false){
  assert.ok(asarCreated<7);asarCreated++
  return recordFixture(large?createSmallAsarFixture({jsonBytes:Buffer.from(JSON.stringify({files:{'main.js':{size:vector.memberBytes,offset:'0',integrity:vector.integrity}}})),payloadBytes:vector.memberBytes}):createSmallAsarFixture())
}
function inputFor(fixture){return{sourcePin:fixture.sourcePin,byteBudget:fixture.sourcePin.bytes,guardSource:fixture.guardSource}}
after(()=>{for(const fixture of fixtures){const m=fixture.manifest();console.log(JSON.stringify({fixtureFinal:{root:m.root,currentOwnedIdentity:m.currentOwnedIdentity,mutations:m.mutations},fixtureRetained:true}))}})

test('rejects exact-shape, digest and complete-file budgets before callbacks',()=>{
  let calls=0
  const marker=new Error('Preflight source guard must not run')
  const sourcePin={path:'/Users/taowang/Documents/Codex/2026-10-31/read/work/whole-file-preflight-never-opened.bin',bytes:0,sha256:EMPTY,identity:{dev:'16777234',ino:'1',uid:'501',mode:'33152',size:'0',mtimeNs:'0',ctimeNs:'0'}}
  const base={sourcePin,byteBudget:0,guardSource:()=>{calls++;throw marker}}
  for(const input of [undefined,null,[],{}, {...base,extra:true}])assert.throws(()=>verifyPinnedWholeFileSha256(input),/Invalid whole-file SHA256 check/)
  for(const key of ['sourcePin','byteBudget','guardSource']){const bad={...base};delete bad[key];assert.throws(()=>verifyPinnedWholeFileSha256(bad),/request fields/)}
  for(const byteBudget of [-0,-1,1.5,NaN,Infinity,'0',8388609])assert.throws(()=>verifyPinnedWholeFileSha256({...base,byteBudget}),/byte budget/)
  for(const sha256 of [undefined,null,1,'A'.repeat(64),'g'.repeat(64),'a'.repeat(63),'a'.repeat(64)+String.fromCharCode(10)])assert.throws(()=>verifyPinnedWholeFileSha256({...base,sourcePin:{...sourcePin,sha256}}),/source pin/)
  const missing={...sourcePin};delete missing.sha256
  assert.throws(()=>verifyPinnedWholeFileSha256({...base,sourcePin:missing}),/source pin/)
  assert.throws(()=>verifyPinnedWholeFileSha256({...base,sourcePin:{...sourcePin,bytes:-0}}),/source pin/)
  assert.throws(()=>verifyPinnedWholeFileSha256({...base,sourcePin:{...sourcePin,bytes:Number.MAX_SAFE_INTEGER+1}}),/source pin/)
  const bytes=8388609
  assert.throws(()=>verifyPinnedWholeFileSha256({...base,sourcePin:{...sourcePin,bytes,identity:{...sourcePin.identity,size:String(bytes)}},byteBudget:8388608}),/complete file byte budget/)
  assert.throws(()=>verifyPinnedWholeFileSha256({...base,sourcePin:{...sourcePin,path:sourcePin.path+String.fromCharCode(0)}}),error=>error.code==='ERR_PINNED_SPAN_INPUT')
  assert.equal(calls,0)
})

test('matches an actual newly created empty owned file and closes its zero-byte read',()=>{
  const fixture=recordFixture(createEmptyOwnedFileFixture())
  let guardCalls=0
  const result=verifyPinnedWholeFileSha256({...inputFor(fixture),guardSource:()=>{guardCalls++;fixture.guardSource()}})
  assert.deepEqual(result.range,{start:0,endExclusive:0,bytes:0})
  assert.equal(result.bytes,0);assert.equal(result.sha256,EMPTY);assert.equal(result.content,null);assert.equal(result.readCalls,0)
  assert.equal(guardCalls,4);assert.equal(result.sourceReadsClosed,true);assert.equal(result.sourceIdentityMatched,true)
  assert.equal(result.wholeFileSha256MatchedExpectedPin,true)
  assert.equal(result.sourceProvenanceVerified,false);assert.equal(result.atomicSnapshotAttested,false);assert.equal(result.completeInspectorAdmitted,false)
  assert.equal(Object.isFrozen(result),true);assert.equal(Object.isFrozen(result.range),true)
  assert.throws(()=>{result.range.bytes=1},TypeError)
  console.log(JSON.stringify({emptyWholeFileCheck:result,guardCalls}))
})

test('rejects a validly shaped expected SHA that does not match complete file bytes',()=>{
  const fixture=freshAsar(),input=inputFor(fixture)
  input.sourcePin={...input.sourcePin,sha256:'0'.repeat(64)}
  assert.throws(()=>verifyPinnedWholeFileSha256(input),error=>error.code==='ERR_PINNED_SPAN_DIGEST')
})

test('captures the expected pin, budget and guard before source callbacks',()=>{
  const fixture=freshAsar(true),input=inputFor(fixture),expected=fixture.sourcePin.sha256
  input.sourcePin={...input.sourcePin,identity:{...input.sourcePin.identity}}
  let calls=0
  input.guardSource=()=>{
    calls++;fixture.guardSource()
    if(calls===1){
      input.sourcePin.path='/mutated';input.sourcePin.bytes=0;input.sourcePin.sha256='0'.repeat(64);input.sourcePin.identity.size='0'
      input.byteBudget=0;input.guardSource=()=>{throw new Error('Replacement guard must not run')}
    }
  }
  const result=verifyPinnedWholeFileSha256(input)
  assert.equal(result.sha256,expected);assert.equal(result.bytes,131413);assert.equal(result.range.endExclusive,131413)
  assert.equal(result.wholeFileSha256MatchedExpectedPin,true);assert.equal(result.content,null)
  assert.equal(calls,result.readCalls+4)
  assert.equal(result.sourceProvenanceVerified,false);assert.equal(result.atomicSnapshotAttested,false)
})

test('preserves a trusted guard failure without issuing an acceptance receipt',()=>{
  const fixture=freshAsar(),marker=new Error('Controlled whole-file source guard failure')
  let calls=0
  assert.throws(()=>verifyPinnedWholeFileSha256({...inputFor(fixture),guardSource:()=>{calls++;throw marker}}),error=>error===marker)
  assert.equal(calls,1)
})

test('preserves identity drift after a positive streamed read and before the next read',()=>{
  const fixture=freshAsar(true),input=inputFor(fixture)
  let calls=0
  input.guardSource=()=>{
    calls++
    if(calls===4){const after=fixture.truncateOwnedByOne();console.log(JSON.stringify({ownedMutation:{root:fixture.root,kind:'truncate-by-one',after}}))}
    fixture.guardSource()
  }
  assert.throws(()=>verifyPinnedWholeFileSha256(input),error=>error.code==='ERR_PINNED_SPAN_IDENTITY')
  assert.equal(calls,4)
})

test('keeps the full-file range at the file size when the caller supplies spare budget',()=>{
  const fixture=freshAsar(),result=verifyPinnedWholeFileSha256({...inputFor(fixture),byteBudget:8388608})
  assert.deepEqual(result.range,{start:0,endExclusive:68,bytes:68})
  assert.equal(result.bytes,68);assert.equal(result.sha256,fixture.sourcePin.sha256);assert.equal(result.content,null)
  assert.equal(result.wholeFileSha256MatchedExpectedPin,true);assert.equal(result.sourceProvenanceVerified,false)
})
