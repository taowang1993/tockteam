import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { createSmallAsarFixture } from './launcher-package-small-asar-fixture-01.mjs'
import { inspectPinnedSmallAsarMembers } from './launcher-package-small-asar-members-01.mjs'

const vectors={"main":{"name":"main","memberBytes":131073,"integrity":{"algorithm":"SHA256","hash":"dd84db969f4ff2abb79c8c2fbc06e8d8e02c46d6481c958e057f7ad7a24c58a7","blockSize":65537,"blocks":["237356e18b503616912abb8ffaed3a72591e397d4ac294c4637917d48a3f529d","eaf3729a93fb40e52c94b043de65c0f206b5ea63600ed750241340967bd2ceb7"]}},"short":{"name":"short","memberBytes":17,"integrity":{"algorithm":"SHA256","hash":"3e5718fea51a8f3f5baca61c77afab473c1810f8b9db330273b4011ce92c787e","blockSize":7,"blocks":["57355ac3303c148f11aef7cb179456b9232cde33a818dfda2c2fcb9325749a6b","068fe3f4798870ac810f810cfc57b64bef5f72ffbf8a99e7129cc302b588d622","76581baee0fcad96d08bfc0cdd2d3e269ee9161f2fedaf078ce5212a1f6ce981"]}},"empty":{"name":"empty","memberBytes":0,"integrity":{"algorithm":"SHA256","hash":"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855","blockSize":7,"blocks":["e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"]}}}
const fixtures=[]
function fresh(header,payloadBytes=0){
  const fixture=createSmallAsarFixture({jsonBytes:Buffer.from(JSON.stringify(header)),payloadBytes})
  fixtures.push(fixture)
  console.log(JSON.stringify({fixtureBeforeInspection:fixture.manifest(),fixtureRetained:true}))
  return fixture
}
function memberHeader(integrity=vectors.main.integrity){return{files:{'main.js':{size:vectors.main.memberBytes,offset:'0',integrity}}}}
function inputFor(fixture){return{sourcePin:fixture.sourcePin,byteBudget:fixture.sourcePin.bytes,guardSource:fixture.guardSource}}
function headerGuards(fixture){return 5*(3+(fixture.expected.paddingBytes?1:0))}
function onlyHeaderGuard(fixture){
  let calls=0
  const marker=new Error('Unexpected member source callback after preflight failure')
  return{guard(){calls++;fixture.guardSource();if(calls>headerGuards(fixture))throw marker},calls(){return calls}}
}
function emptyHeader(count,quoteRepeat=0){return{files:Object.fromEntries(Array.from({length:count},(_,index)=>[(quoteRepeat?'"'.repeat(quoteRepeat):'empty-')+String(index).padStart(3,'0'),{size:0,offset:'0',integrity:structuredClone(vectors.empty.integrity)}]))}}
after(()=>{for(const fixture of fixtures){const m=fixture.manifest();console.log(JSON.stringify({fixtureFinal:{root:m.root,currentOwnedIdentity:m.currentOwnedIdentity,mutations:m.mutations},fixtureRetained:true}))}})

test('rejects malformed requests and budgets before any source callback',()=>{
  let calls=0
  const marker=new Error('Preflight source callback must not run')
  const sourcePin={path:'/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-members-preflight-never-opened.asar',bytes:28,identity:{dev:'16777234',ino:'1',uid:'501',mode:'33152',size:'28',mtimeNs:'0',ctimeNs:'0'}}
  const base={sourcePin,byteBudget:28,guardSource:()=>{calls++;throw marker}}
  for(const input of [undefined,null,[],{}, {...base,extra:true}])assert.throws(()=>inspectPinnedSmallAsarMembers(input),/Invalid small ASAR member inspection/)
  for(const key of ['sourcePin','byteBudget','guardSource']){const bad={...base};delete bad[key];assert.throws(()=>inspectPinnedSmallAsarMembers(bad),/request fields/)}
  for(const byteBudget of [-0,0,27,-1,1.5,NaN,Infinity,'28',8388609])assert.throws(()=>inspectPinnedSmallAsarMembers({...base,byteBudget}),/aggregate byte budget/)
  assert.throws(()=>inspectPinnedSmallAsarMembers({...base,sourcePin:{...sourcePin,identity:{}}}),/source pin/)
  assert.throws(()=>inspectPinnedSmallAsarMembers({...base,sourcePin:{...sourcePin,path:sourcePin.path+String.fromCharCode(0)}}),error=>error.code==='ERR_PINNED_SPAN_INPUT')
  assert.equal(calls,0)
})

test('rejects a missing inspected-header declaration before any member callback',()=>{
  const fixture=fresh({files:{'main.js':{size:4,offset:'0'}}},4),limited=onlyHeaderGuard(fixture)
  assert.throws(()=>inspectPinnedSmallAsarMembers({...inputFor(fixture),guardSource:limited.guard}),/required own integrity declaration/)
  assert.equal(limited.calls(),headerGuards(fixture))
})

test('preflights the combined header and planned member budget before member reads',()=>{
  const fixture=fresh(memberHeader(),vectors.main.memberBytes),limited=onlyHeaderGuard(fixture)
  assert.throws(()=>inspectPinnedSmallAsarMembers({...inputFor(fixture),byteBudget:fixture.sourcePin.bytes-1,guardSource:limited.guard}),/aggregate planned member budget/)
  assert.equal(limited.calls(),headerGuards(fixture))
})

test('rejects an incorrect global digest declared in the inspected multi-block header',()=>{
  const integrity=structuredClone(vectors.main.integrity);integrity.hash='a'.repeat(64)
  const fixture=fresh(memberHeader(integrity),vectors.main.memberBytes)
  assert.throws(()=>inspectPinnedSmallAsarMembers(inputFor(fixture)),error=>error.code==='ERR_ASAR_MEMBER_DIGEST')
})

test('rejects an incorrect block digest declared in the inspected header',()=>{
  const integrity=structuredClone(vectors.main.integrity);integrity.blocks[0]='a'.repeat(64)
  const fixture=fresh(memberHeader(integrity),vectors.main.memberBytes)
  assert.throws(()=>inspectPinnedSmallAsarMembers(inputFor(fixture)),error=>error.code==='ERR_ASAR_MEMBER_BLOCK_DIGEST')
})

test('retains the captured source, total budget and guard across header and member reads',()=>{
  const fixture=fresh(memberHeader(),vectors.main.memberBytes),input=inputFor(fixture)
  input.sourcePin={...input.sourcePin,sha256:'0'.repeat(64),identity:{...input.sourcePin.identity}}
  let calls=0
  input.guardSource=()=>{
    calls++;fixture.guardSource()
    if(calls===1){
      input.sourcePin.path='/mutated';input.sourcePin.bytes=28;input.sourcePin.sha256='f'.repeat(64);input.sourcePin.identity.size='28'
      input.byteBudget=28;input.guardSource=()=>{throw new Error('Replacement guard must not run')}
    }
  }
  const result=inspectPinnedSmallAsarMembers(input)
  assert.equal(result.headerBytes,fixture.expected.headerEnd)
  assert.equal(result.memberBytes,131073);assert.equal(result.consumedBytes,fixture.sourcePin.bytes)
  assert.equal(result.members[0].sha256,vectors.main.integrity.hash)
  assert.equal(result.members[0].path,'main.js')
  assert.equal(result.members[0].sourceSpanReads,3)
  assert.equal(result.sourcePinDigestVerifiedByThisInspection,false);assert.equal(result.completeInspectorAdmitted,false)
  assert.deepEqual(result.unverifiedCounts,{links:0,unpackedFiles:0,packedFilesUnderUnpackedDirectories:0})
  assert.equal(Object.isFrozen(result.members),true);assert.equal(Object.isFrozen(result.members[0].memberRange),true)
  assert.ok(calls>headerGuards(fixture))
  console.log(JSON.stringify({snapshotInspection:{headerBytes:result.headerBytes,memberBytes:result.memberBytes,wholePinVerified:result.sourcePinDigestVerifiedByThisInspection}}))
})

test('preserves source identity failure between closed header reads and member reads',()=>{
  const fixture=fresh(memberHeader(),vectors.main.memberBytes),input=inputFor(fixture),firstMemberGuard=headerGuards(fixture)+1
  let calls=0
  input.guardSource=()=>{
    calls++
    if(calls===firstMemberGuard){const after=fixture.truncateOwnedByOne();console.log(JSON.stringify({ownedMutation:{root:fixture.root,kind:'truncate-by-one',after}}))}
    fixture.guardSource()
  }
  assert.throws(()=>inspectPinnedSmallAsarMembers(input),error=>error.code==='ERR_PINNED_SPAN_IDENTITY')
  assert.equal(calls,firstMemberGuard)
})

test('preflights the planned member count including zero-byte members',()=>{
  const fixture=fresh(emptyHeader(129)),limited=onlyHeaderGuard(fixture)
  assert.equal(fixture.expected.headerEnd,30600)
  assert.throws(()=>inspectPinnedSmallAsarMembers({...inputFor(fixture),guardSource:limited.guard}),/member count limit/)
  assert.equal(limited.calls(),headerGuards(fixture))
})

test('preflights escaped UTF8 report bytes before zero-byte member opens',()=>{
  const fixture=fresh(emptyHeader(128,75)),limited=onlyHeaderGuard(fixture)
  assert.equal(fixture.expected.jsonBytes,48779);assert.equal(fixture.expected.headerEnd,48796)
  assert.throws(()=>inspectPinnedSmallAsarMembers({...inputFor(fixture),guardSource:limited.guard}),/Invalid small ASAR member inspection: member report array limit/)
  assert.equal(limited.calls(),headerGuards(fixture))
})
