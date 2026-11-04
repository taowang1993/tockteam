import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { createSmallAsarFixture } from './launcher-package-small-asar-fixture-01.mjs'
import { inspectPinnedSmallAsarMembers } from './launcher-package-small-asar-members-01.mjs'

const vector={"name":"main","memberBytes":131073,"integrity":{"algorithm":"SHA256","hash":"dd84db969f4ff2abb79c8c2fbc06e8d8e02c46d6481c958e057f7ad7a24c58a7","blockSize":65537,"blocks":["237356e18b503616912abb8ffaed3a72591e397d4ac294c4637917d48a3f529d","eaf3729a93fb40e52c94b043de65c0f206b5ea63600ed750241340967bd2ceb7"]}}
const fixtures=[]
after(()=>{for(const fixture of fixtures){const m=fixture.manifest();console.log(JSON.stringify({fixtureFinal:{root:m.root,currentOwnedIdentity:m.currentOwnedIdentity,mutations:m.mutations},fixtureRetained:true}))}})
function assertDeepFrozen(value){
  const stack=[value],seen=new Set()
  while(stack.length){const current=stack.pop();if(current===null||typeof current!=='object'||seen.has(current))continue;seen.add(current);assert.equal(Object.isFrozen(current),true);stack.push(...Object.values(current))}
}

test('binds actual member digests to an inspected header under one aggregate byte budget',()=>{
  const bytes=vector.memberBytes,integrity=structuredClone(vector.integrity),path='dir/主🙂.js'
  const header={files:{
    dir:{files:{'主🙂.js':{size:bytes,offset:'0',integrity}}},
    outside:{size:1,unpacked:true},
    alias:{link:path},
    maybe:{unpacked:true,files:{'looks-packed.bin':{size:0,offset:String(bytes),unpacked:false}}},
  }}
  const fixture=createSmallAsarFixture({jsonBytes:Buffer.from(JSON.stringify(header)),payloadBytes:bytes})
  fixtures.push(fixture)
  console.log(JSON.stringify({fixtureBeforeInspection:fixture.manifest(),fixtureRetained:true}))
  const input={sourcePin:fixture.sourcePin,byteBudget:fixture.sourcePin.bytes,guardSource:fixture.guardSource}
  const before=structuredClone({sourcePin:input.sourcePin,byteBudget:input.byteBudget})
  const result=inspectPinnedSmallAsarMembers(input)
  assert.ok(result,'The member composition must bind inspected header entries to verified member digests')
  assert.deepEqual(Object.keys(result),['headerInspection','members','memberSerializedBytes','unverifiedCounts','consumedBytes','headerBytes','memberBytes','sourceSpanReads','readCalls','plansBuiltFromInspectedHeader','plannedMemberContentsVerified','sourceReadsClosed','sourceIdentityMatched','sourcePinDigestVerifiedByThisInspection','completeInspectorAdmitted'])
  assert.equal(result.headerInspection.headerSha256,fixture.expected.headerSha256)
  assert.equal(result.headerInspection.headerJsonSha256,fixture.expected.headerJsonSha256)
  assert.deepEqual(result.headerInspection.header,header)
  assert.deepEqual(result.headerInspection.counts,{directories:2,files:3,links:1,packedFiles:2,unpackedFiles:1})
  assert.deepEqual(result.unverifiedCounts,{links:1,unpackedFiles:1,packedFilesUnderUnpackedDirectories:1})
  assert.equal(result.headerBytes,fixture.expected.headerEnd);assert.equal(result.memberBytes,131073)
  assert.equal(result.consumedBytes,fixture.sourcePin.bytes)
  assert.equal(result.members.length,1);assert.equal(result.members[0].path,path)
  const member=result.members[0]
  assert.deepEqual(member.memberRange,{start:fixture.expected.headerEnd,endExclusive:fixture.sourcePin.bytes,bytes:131073})
  assert.equal(member.sha256,vector.integrity.hash);assert.equal(member.verifiedBlocks,2)
  assert.equal(member.consumedBytes,131073);assert.equal(member.sourceSpanReads,3)
  assert.equal(member.sourceReadsClosed,true);assert.equal(member.sourceIdentityMatched,true)
  assert.equal(member.memberDigestMatchesDeclaration,true);assert.equal(member.sourcePinDigestVerifiedByThisInspection,false)
  assert.equal(result.sourceSpanReads,result.headerInspection.sourceSpanReads+member.sourceSpanReads)
  assert.equal(result.readCalls,result.headerInspection.readCalls+member.readCalls)
  assert.equal(result.memberSerializedBytes,Buffer.byteLength(JSON.stringify(result.members)))
  assert.ok(result.memberSerializedBytes<=65536)
  for(const key of ['plansBuiltFromInspectedHeader','plannedMemberContentsVerified','sourceReadsClosed','sourceIdentityMatched'])assert.equal(result[key],true)
  assert.equal(result.sourcePinDigestVerifiedByThisInspection,false);assert.equal(result.completeInspectorAdmitted,false)
  assertDeepFrozen(result)
  assert.equal(Object.isFrozen(input),false);assert.equal(Object.isFrozen(input.guardSource),false)
  assert.deepEqual({sourcePin:input.sourcePin,byteBudget:input.byteBudget},before)
  console.log(JSON.stringify({inspection:{headerBytes:result.headerBytes,memberBytes:result.memberBytes,consumedBytes:result.consumedBytes,members:result.members,unverifiedCounts:result.unverifiedCounts,sourcePinDigestVerifiedByThisInspection:false,completeInspectorAdmitted:false}}))
})
