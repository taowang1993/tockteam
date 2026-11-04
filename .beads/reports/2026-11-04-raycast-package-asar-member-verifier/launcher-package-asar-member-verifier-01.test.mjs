import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { createSmallAsarFixture } from './launcher-package-small-asar-fixture-01.mjs'
import { verifyPinnedAsarMember } from './launcher-package-asar-member-verifier-01.mjs'

const vector={"name":"main","memberBytes":131073,"integrity":{"algorithm":"SHA256","hash":"dd84db969f4ff2abb79c8c2fbc06e8d8e02c46d6481c958e057f7ad7a24c58a7","blockSize":65537,"blocks":["237356e18b503616912abb8ffaed3a72591e397d4ac294c4637917d48a3f529d","eaf3729a93fb40e52c94b043de65c0f206b5ea63600ed750241340967bd2ceb7"]}}
const fixtures=[]
after(()=>{
  for(const fixture of fixtures){const m=fixture.manifest();console.log(JSON.stringify({fixtureFinal:{root:m.root,currentOwnedIdentity:m.currentOwnedIdentity,mutations:m.mutations},fixtureRetained:true}))}
})

test('compares a fresh pinned member with independent global and nonaligned block digests',()=>{
  const integrity=structuredClone(vector.integrity),bytes=vector.memberBytes
  const fixture=createSmallAsarFixture({jsonBytes:Buffer.from(JSON.stringify({files:{'main.js':{size:bytes,offset:'0',integrity}}})),payloadBytes:bytes})
  fixtures.push(fixture)
  console.log(JSON.stringify({fixtureBeforeVerification:fixture.manifest(),fixtureRetained:true}))
  const range={start:fixture.expected.headerEnd,endExclusive:fixture.expected.headerEnd+bytes,bytes}
  const before=structuredClone({sourcePin:fixture.sourcePin,range,integrity})
  const result=verifyPinnedAsarMember({sourcePin:fixture.sourcePin,range,integrity,byteBudget:bytes,guardSource:fixture.guardSource})
  assert.ok(result,'The member verifier must return its actual digest comparison receipt')
  assert.deepEqual(Object.keys(result),['memberRange','sha256','verifiedBlocks','consumedBytes','sourceSpanReads','readCalls','sourceReadsClosed','sourceIdentityMatched','memberDigestMatchesDeclaration','sourcePinDigestVerifiedByThisInspection'])
  assert.deepEqual(result.memberRange,before.range);assert.notEqual(result.memberRange,range)
  assert.equal(result.sha256,vector.integrity.hash);assert.equal(result.verifiedBlocks,2)
  assert.equal(result.consumedBytes,131073);assert.equal(result.sourceSpanReads,3)
  assert.equal(Number.isSafeInteger(result.readCalls),true);assert.ok(result.readCalls>=3&&result.readCalls<=131073)
  assert.equal(result.sourceReadsClosed,true);assert.equal(result.sourceIdentityMatched,true)
  assert.equal(result.memberDigestMatchesDeclaration,true);assert.equal(result.sourcePinDigestVerifiedByThisInspection,false)
  assert.equal(Object.isFrozen(result),true);assert.equal(Object.isFrozen(result.memberRange),true)
  assert.throws(()=>{result.memberRange.bytes=0},TypeError)
  assert.deepEqual({sourcePin:fixture.sourcePin,range,integrity},before)
  console.log(JSON.stringify({memberVerification:result,wholeArchiveDigestVerified:false}))
})
