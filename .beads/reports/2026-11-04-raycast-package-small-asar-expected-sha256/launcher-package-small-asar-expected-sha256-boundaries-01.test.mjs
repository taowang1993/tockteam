import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { inspectPinnedSmallAsarWithExpectedSha256 } from './launcher-package-small-asar-expected-sha256-01.mjs'
import { createSmallAsarFixture } from './launcher-package-small-asar-fixture-01.mjs'

const SHORT={"algorithm":"SHA256","hash":"3e5718fea51a8f3f5baca61c77afab473c1810f8b9db330273b4011ce92c787e","blockSize":7,"blocks":["57355ac3303c148f11aef7cb179456b9232cde33a818dfda2c2fcb9325749a6b","068fe3f4798870ac810f810cfc57b64bef5f72ffbf8a99e7129cc302b588d622","76581baee0fcad96d08bfc0cdd2d3e269ee9161f2fedaf078ce5212a1f6ce981"]}
const fixtures=[]
const urls=Object.fromEntries([
  ['reader','launcher-package-pinned-span-reader-01.mjs'],
  ['member','launcher-package-asar-member-verifier-01.mjs'],
  ['members','launcher-package-small-asar-members-01.mjs'],
  ['whole','launcher-package-whole-file-sha256-01.mjs'],
].map(([key,name])=>[key,new URL('./'+name,import.meta.url).href]))
after(()=>{for(const fixture of fixtures){const m=fixture.manifest();console.log(JSON.stringify({fixtureFinal:{root:m.root,currentOwnedIdentity:m.currentOwnedIdentity,mutations:m.mutations},fixtureRetained:true}))}})
function fresh(empty=false,payloadBytes=17){
  const header=empty?{files:{}}:{files:{'main.bin':{size:17,offset:'0',integrity:structuredClone(SHORT)}}}
  const fixture=createSmallAsarFixture({jsonBytes:Buffer.from(JSON.stringify(header)),payloadBytes})
  fixtures.push(fixture);console.log(JSON.stringify({fixtureBeforeCombinedBoundary:fixture.manifest(),fixtureRetained:true}))
  return fixture
}
function request(fixture){return{sourcePin:fixture.sourcePin,byteBudget:fixture.expected.headerEnd+(fixture.expected.payloadBytes===17?17:0)+fixture.sourcePin.bytes,guardSource:()=>fixture.guardSource()}}
function trace(){
  const stack=new Error().stack;assert.equal(typeof stack,'string')
  const frames=stack.split('\n')
  const match=(name,url)=>frames.filter(line=>line.includes('at '+name+' (')&&line.includes(url+':'))
  const reader=match('readPinnedFileSpan',urls.reader),member=match('verifyPinnedAsarMember',urls.member)
  const members=match('inspectPinnedSmallAsarMembers',urls.members),whole=match('verifyPinnedWholeFileSha256',urls.whole)
  assert.equal(reader.length,1,'One exact owned reader frame is required')
  for(const matches of[member,members,whole])assert.ok(matches.length<=1,'Ambiguous owned phase frame')
  return{whole:whole.length===1,memberActive:member.length===1,membersActive:members.length===1,
    memberPostClose:member.length===1&&reader[0].includes(urls.reader+':108:'),
    readerBeforeOpen:reader[0].includes(urls.reader+':86:')}
}
function falseClaims(result){
  for(const key of['sourceProvenanceVerified','atomicSnapshotAttested','completeInspectorAdmitted'])assert.equal(result[key],false)
  assert.equal(result.membersInspection.sourcePinDigestVerifiedByThisInspection,false)
}

test('rejects malformed inputs and an impossible complete-file reservation before callbacks',()=>{
  const identity={dev:'1',ino:'2',uid:String(process.getuid()),mode:'33152',size:'28',mtimeNs:'4',ctimeNs:'5'}
  const sourcePin={path:new URL('./not-an-existing-combined-fixture.asar',import.meta.url).pathname,bytes:28,sha256:'a'.repeat(64),identity}
  let calls=0
  const good={sourcePin,byteBudget:56,guardSource:()=>{calls++}}
  const withoutSha={...sourcePin};delete withoutSha.sha256
  const missingId={...identity};delete missingId.ino
  const invalid=[
    null,{...good,extra:true},{sourcePin,byteBudget:56},{...good,[Symbol('extra')]:true},
    {...good,sourcePin:withoutSha},{...good,sourcePin:{...sourcePin,sha256:'A'.repeat(64)}},
    {...good,sourcePin:{...sourcePin,sha256:123}},
    {...good,sourcePin:{...sourcePin,identity:missingId}},
    ...[27,-0,Number.MAX_SAFE_INTEGER+1].map(bytes=>({...good,sourcePin:{...sourcePin,bytes}})),
    ...[55,-0,56.5,8388609,NaN].map(byteBudget=>({...good,byteBudget})),
    {...good,sourcePin:{...sourcePin,bytes:29}},
    {...good,sourcePin:{...sourcePin,bytes:Number.MAX_SAFE_INTEGER},byteBudget:8388608},
  ]
  for(const value of invalid)assert.throws(()=>inspectPinnedSmallAsarWithExpectedSha256(value),/Invalid small ASAR expected-SHA inspection/)
  assert.equal(calls,0)
})

test('reserves the whole-file pass and rejects a one-byte member budget shortfall before member data',()=>{
  const fixture=fresh(),input=request(fixture)
  input.byteBudget--
  let guards=0,memberCallbacks=0,wholeCallbacks=0
  input.guardSource=()=>{guards++;const t=trace();memberCallbacks+=Number(t.memberActive);wholeCallbacks+=Number(t.whole);fixture.guardSource()}
  assert.throws(()=>inspectPinnedSmallAsarWithExpectedSha256(input),/aggregate planned member budget/)
  assert.ok(guards>0);assert.equal(memberCallbacks,0);assert.equal(wholeCallbacks,0)
  console.log(JSON.stringify({budgetRejectedBeforeMemberAndWhole:true,guards,memberCallbacks,wholeCallbacks}))
})

test('rejects a wrong expected whole-file SHA after the declared member view closes',()=>{
  const fixture=fresh(),input=request(fixture)
  input.sourcePin={...fixture.sourcePin,sha256:fixture.sourcePin.sha256==='0'.repeat(64)?'1'.repeat(64):'0'.repeat(64)}
  let memberPostCloseWitnesses=0,wholeCallbacks=0
  input.guardSource=()=>{const t=trace();memberPostCloseWitnesses+=Number(t.memberPostClose);wholeCallbacks+=Number(t.whole);fixture.guardSource()}
  assert.throws(()=>inspectPinnedSmallAsarWithExpectedSha256(input),error=>error.code==='ERR_PINNED_SPAN_DIGEST')
  assert.equal(memberPostCloseWitnesses,1);assert.ok(wholeCallbacks>0)
  console.log(JSON.stringify({wrongExpectedShaRejected:true,memberPostCloseWitnesses,wholeCallbacks}))
})

test('captures source identity, expected SHA, budget and guard across both passes',()=>{
  const fixture=fresh(),input=request(fixture)
  input.sourcePin=structuredClone(fixture.sourcePin)
  const original=structuredClone(input.sourcePin),expectedBytes=input.byteBudget
  let calls=0
  const originalGuard=()=>{calls++;fixture.guardSource();if(calls===1){
    input.sourcePin.path='/mutated/path';input.sourcePin.bytes=0;input.sourcePin.sha256='f'.repeat(64)
    for(const key of Object.keys(input.sourcePin.identity))input.sourcePin.identity[key]='0'
    input.byteBudget=0;input.guardSource=()=>{throw new Error('Replacement guard must not be used')}
  }}
  input.guardSource=originalGuard
  const result=inspectPinnedSmallAsarWithExpectedSha256(input)
  assert.equal(result.wholeFileSha256MatchedExpectedPin,true);assert.equal(result.plannedMemberContentsVerified,true)
  assert.equal(result.wholeFileCheck.sha256,original.sha256);assert.equal(result.wholeFileCheck.range.endExclusive,original.bytes)
  assert.equal(result.membersInspection.members[0].sha256,SHORT.hash)
  assert.equal(result.consumedBytes,expectedBytes);assert.ok(calls>1)
  assert.equal(Object.isFrozen(input),false);assert.equal(Object.isFrozen(input.sourcePin),false)
  assert.equal(Object.isFrozen(input.sourcePin.identity),false);assert.equal(Object.isFrozen(originalGuard),false)
  assert.equal(input.sourcePin.bytes,0);assert.equal(input.sourcePin.identity.ino,'0');assert.equal(input.byteBudget,0)
  falseClaims(result)
})

test('preserves the exact trusted guard error',()=>{
  const fixture=fresh(),input=request(fixture),marker=new Error('Unique trusted guard marker')
  let calls=0;input.guardSource=()=>{calls++;throw marker}
  assert.throws(()=>inspectPinnedSmallAsarWithExpectedSha256(input),error=>error===marker);assert.equal(calls,1)
})

test('rejects owned drift after the member descriptor closes and before the whole-file descriptor opens',()=>{
  const fixture=fresh(),input=request(fixture)
  let memberPostCloseWitnesses=0,wholeCallbacks=0,mutated=false
  input.guardSource=()=>{
    const t=trace();memberPostCloseWitnesses+=Number(t.memberPostClose)
    if(t.whole){
      wholeCallbacks++
      assert.equal(wholeCallbacks,1);assert.equal(memberPostCloseWitnesses,1)
      assert.equal(t.memberActive,false);assert.equal(t.membersActive,false);assert.equal(t.readerBeforeOpen,true)
      assert.equal(mutated,false);fixture.truncateOwnedByOne();mutated=true
    }
    fixture.guardSource()
  }
  assert.throws(()=>inspectPinnedSmallAsarWithExpectedSha256(input),error=>error.code==='ERR_PINNED_SPAN_IDENTITY')
  const manifest=fixture.manifest()
  assert.equal(wholeCallbacks,1);assert.equal(memberPostCloseWitnesses,1);assert.equal(mutated,true)
  assert.equal(manifest.mutations.length,1);assert.equal(manifest.mutations[0].kind,'truncate-by-one')
  assert.equal(manifest.mutations[0].before.size,String(fixture.sourcePin.bytes))
  assert.equal(manifest.currentOwnedIdentity.size,String(fixture.sourcePin.bytes-1))
  console.log(JSON.stringify({ownedDriftRejectedBetweenClosedMemberAndWholeOpen:true,memberPostCloseWitnesses,wholeCallbacks,mutations:manifest.mutations}))
})

test('accepts a header-only empty ASAR under the exact minimum two-pass budget',()=>{
  const fixture=fresh(true,0),input=request(fixture)
  assert.equal(fixture.sourcePin.bytes,28);assert.equal(input.byteBudget,56)
  const result=inspectPinnedSmallAsarWithExpectedSha256(input)
  assert.equal(result.membersInspection.members.length,0);assert.equal(result.membersInspection.headerBytes,28)
  assert.equal(result.membersInspection.memberBytes,0);assert.equal(result.wholeFileCheck.bytes,28)
  assert.equal(result.consumedBytes,56);assert.equal(result.wholeFileCheck.sha256,fixture.sourcePin.sha256)
  assert.deepEqual(result.membersInspection.unverifiedCounts,{links:0,unpackedFiles:0,packedFilesUnderUnpackedDirectories:0})
  falseClaims(result)
})

test('limits the whole-file range to actual source bytes despite the maximum spare budget',()=>{
  const fixture=fresh(true,40),input=request(fixture)
  input.byteBudget=8388608
  const result=inspectPinnedSmallAsarWithExpectedSha256(input)
  assert.equal(fixture.sourcePin.bytes,68);assert.equal(result.membersInspection.members.length,0)
  assert.equal(result.membersInspection.consumedBytes,28)
  assert.deepEqual(result.wholeFileCheck.range,{start:0,endExclusive:68,bytes:68})
  assert.equal(result.wholeFileCheck.bytes,68);assert.equal(result.consumedBytes,96)
  assert.equal(result.wholeFileCheck.sha256,fixture.sourcePin.sha256)
  falseClaims(result)
})
