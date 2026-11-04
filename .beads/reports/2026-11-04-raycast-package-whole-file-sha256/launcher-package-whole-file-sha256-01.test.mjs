import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { createSmallAsarFixture } from './launcher-package-small-asar-fixture-01.mjs'
import { verifyPinnedWholeFileSha256 } from './launcher-package-whole-file-sha256-01.mjs'

const vector={"name":"main","memberBytes":131073,"integrity":{"algorithm":"SHA256","hash":"dd84db969f4ff2abb79c8c2fbc06e8d8e02c46d6481c958e057f7ad7a24c58a7","blockSize":65537,"blocks":["237356e18b503616912abb8ffaed3a72591e397d4ac294c4637917d48a3f529d","eaf3729a93fb40e52c94b043de65c0f206b5ea63600ed750241340967bd2ceb7"]}}
const EXPECTED='17127dbb9c700922f8d825669a1c76a872ff23008f267e53a13ba005f8251b70'
const fixtures=[]
after(()=>{for(const fixture of fixtures){const m=fixture.manifest();console.log(JSON.stringify({fixtureFinal:{root:m.root,currentOwnedIdentity:m.currentOwnedIdentity,mutations:m.mutations},fixtureRetained:true}))}})

test('compares the complete pinned file read with the captured expected SHA256 and returns no content',()=>{
  const bytes=vector.memberBytes,fixture=createSmallAsarFixture({jsonBytes:Buffer.from(JSON.stringify({files:{'main.js':{size:bytes,offset:'0',integrity:vector.integrity}}})),payloadBytes:bytes})
  fixtures.push(fixture)
  console.log(JSON.stringify({fixtureBeforeWholeFileCheck:fixture.manifest(),fixtureRetained:true}))
  let guardCalls=0
  const input={sourcePin:fixture.sourcePin,byteBudget:fixture.sourcePin.bytes,guardSource:()=>{guardCalls++;fixture.guardSource()}}
  const before=structuredClone({sourcePin:input.sourcePin,byteBudget:input.byteBudget})
  const result=verifyPinnedWholeFileSha256(input)
  assert.ok(result,'The whole-file checker must return its complete-file SHA256 comparison receipt')
  assert.deepEqual(Object.keys(result),['range','bytes','sha256','content','readCalls','sourceReadsClosed','sourceIdentityMatched','wholeFileSha256MatchedExpectedPin','sourceProvenanceVerified','atomicSnapshotAttested','completeInspectorAdmitted'])
  assert.deepEqual(result.range,{start:0,endExclusive:131413,bytes:131413})
  assert.equal(fixture.sourcePin.bytes,131413);assert.equal(fixture.sourcePin.sha256,EXPECTED)
  assert.equal(result.bytes,131413);assert.equal(result.sha256,EXPECTED);assert.equal(result.content,null)
  assert.equal(Number.isSafeInteger(result.readCalls),true)
  assert.ok(result.readCalls>=Math.ceil(131413/65536)&&result.readCalls<=131413)
  assert.equal(guardCalls,result.readCalls+4)
  assert.equal(result.sourceReadsClosed,true);assert.equal(result.sourceIdentityMatched,true)
  assert.equal(result.wholeFileSha256MatchedExpectedPin,true)
  assert.equal(result.sourceProvenanceVerified,false);assert.equal(result.atomicSnapshotAttested,false);assert.equal(result.completeInspectorAdmitted,false)
  assert.equal(Object.isFrozen(result),true);assert.equal(Object.isFrozen(result.range),true)
  assert.throws(()=>{result.range.endExclusive=0},TypeError)
  assert.equal(Object.isFrozen(input),false);assert.equal(Object.isFrozen(input.guardSource),false)
  assert.deepEqual({sourcePin:input.sourcePin,byteBudget:input.byteBudget},before)
  console.log(JSON.stringify({wholeFileCheck:result,guardCalls}))
})
