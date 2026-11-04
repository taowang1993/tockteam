import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { createSmallAsarFixture } from './launcher-package-small-asar-fixture-01.mjs'
import { inspectPinnedSmallAsarWithExpectedSha256 } from './launcher-package-small-asar-expected-sha256-01.mjs'

const vector={"name":"main","memberBytes":131073,"integrity":{"algorithm":"SHA256","hash":"dd84db969f4ff2abb79c8c2fbc06e8d8e02c46d6481c958e057f7ad7a24c58a7","blockSize":65537,"blocks":["237356e18b503616912abb8ffaed3a72591e397d4ac294c4637917d48a3f529d","eaf3729a93fb40e52c94b043de65c0f206b5ea63600ed750241340967bd2ceb7"]}}
const fixtures=[]
after(()=>{for(const fixture of fixtures){const m=fixture.manifest();console.log(JSON.stringify({fixtureFinal:{root:m.root,currentOwnedIdentity:m.currentOwnedIdentity,mutations:m.mutations},fixtureRetained:true}))}})
function deepFrozen(value){const stack=[value],seen=new Set();while(stack.length){const item=stack.pop();if(item===null||typeof item!=='object'||seen.has(item))continue;seen.add(item);assert.equal(Object.isFrozen(item),true);stack.push(...Object.values(item))}}

test('combines inspected members and a complete expected-SHA pass under one reserved budget',()=>{
  const bytes=vector.memberBytes,path='dir/主🙂.js'
  const header={files:{
    dir:{files:{'主🙂.js':{size:bytes,offset:'0',integrity:structuredClone(vector.integrity)}}},
    outside:{size:1,unpacked:true},alias:{link:path},
    maybe:{unpacked:true,files:{'looks-packed.bin':{size:0,offset:String(bytes),unpacked:false}}},
  }}
  const fixture=createSmallAsarFixture({jsonBytes:Buffer.from(JSON.stringify(header)),payloadBytes:bytes})
  fixtures.push(fixture)
  console.log(JSON.stringify({fixtureBeforeCombinedCheck:fixture.manifest(),fixtureRetained:true}))
  let guardCalls=0
  const input={sourcePin:fixture.sourcePin,byteBudget:fixture.sourcePin.bytes*2,guardSource:()=>{guardCalls++;fixture.guardSource()}}
  const before=structuredClone({sourcePin:input.sourcePin,byteBudget:input.byteBudget})
  const result=inspectPinnedSmallAsarWithExpectedSha256(input)
  assert.ok(result,'The combined inspector must validate both the member view and complete-file expected SHA')
  assert.deepEqual(Object.keys(result),['membersInspection','wholeFileCheck','consumedBytes','readCalls','sourceSpanReads','wholeFileSha256MatchedExpectedPin','plannedMemberContentsVerified','sourceReadsClosed','sourceIdentityMatched','sourceProvenanceVerified','atomicSnapshotAttested','completeInspectorAdmitted'])
  const members=result.membersInspection,whole=result.wholeFileCheck
  assert.equal(fixture.sourcePin.bytes,131605)
  assert.equal(members.headerInspection.headerSha256,fixture.expected.headerSha256)
  assert.equal(members.headerBytes,532);assert.equal(members.memberBytes,131073);assert.equal(members.consumedBytes,131605)
  assert.equal(members.members.length,1);assert.equal(members.members[0].path,path)
  assert.equal(members.members[0].sha256,vector.integrity.hash);assert.equal(members.members[0].verifiedBlocks,2)
  assert.equal(members.sourcePinDigestVerifiedByThisInspection,false)
  assert.deepEqual(members.unverifiedCounts,{links:1,unpackedFiles:1,packedFilesUnderUnpackedDirectories:1})
  assert.deepEqual(whole.range,{start:0,endExclusive:131605,bytes:131605})
  assert.equal(whole.sha256,'edfa2d6867d384856fc403af168b2bff6d06c884ea6dcc4113e3fdf621c52c68')
  assert.equal(whole.sha256,fixture.sourcePin.sha256);assert.equal(whole.content,null)
  assert.equal(whole.wholeFileSha256MatchedExpectedPin,true)
  assert.equal(result.consumedBytes,263210)
  assert.equal(result.readCalls,members.readCalls+whole.readCalls)
  assert.equal(result.sourceSpanReads,members.sourceSpanReads+1)
  assert.equal(guardCalls,members.readCalls+4*members.sourceSpanReads+whole.readCalls+4)
  for(const key of ['wholeFileSha256MatchedExpectedPin','plannedMemberContentsVerified','sourceReadsClosed','sourceIdentityMatched'])assert.equal(result[key],true)
  for(const key of ['sourceProvenanceVerified','atomicSnapshotAttested','completeInspectorAdmitted'])assert.equal(result[key],false)
  deepFrozen(result)
  assert.equal(Object.isFrozen(input),false);assert.equal(Object.isFrozen(input.guardSource),false)
  assert.deepEqual({sourcePin:input.sourcePin,byteBudget:input.byteBudget},before)
  console.log(JSON.stringify({combinedCheck:{headerBytes:members.headerBytes,memberBytes:members.memberBytes,completeFileBytes:whole.bytes,consumedBytes:result.consumedBytes,memberSha256:members.members[0].sha256,wholeSha256:whole.sha256,unverifiedCounts:members.unverifiedCounts,matchExpectedPin:result.wholeFileSha256MatchedExpectedPin,sourceProvenanceVerified:false,atomicSnapshotAttested:false,completeInspectorAdmitted:false},guardCalls}))
})
