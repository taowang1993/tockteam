import assert from 'node:assert/strict'
import test from 'node:test'
import { createSmallAsarFixture } from './launcher-package-small-asar-fixture-01.mjs'
import { inspectPinnedSmallAsarHeader } from './launcher-package-small-asar-header-01.mjs'

test('inspects a fresh pinned ASAR header within its aggregate byte budget',()=>{
  const fixture=createSmallAsarFixture()
  console.log(JSON.stringify({fixtureBeforeInspection:fixture.manifest(),fixtureRetained:true}))
  const result=inspectPinnedSmallAsarHeader({sourcePin:fixture.sourcePin,byteBudget:fixture.expected.headerEnd,guardSource:fixture.guardSource})
  assert.ok(result,'The composed inspector must return its validated header receipt')
  assert.deepEqual(result.header,{files:{'main.js':{size:4,offset:'0'}}})
  assert.deepEqual(result.headerRange,{start:0,endExclusive:fixture.expected.headerEnd})
  assert.equal(result.headerSha256,fixture.expected.headerSha256)
  assert.equal(result.headerJsonSha256,fixture.expected.headerJsonSha256)
  assert.equal(result.consumedBytes,fixture.expected.headerEnd)
  assert.equal(result.sourceSpanReads,3+(fixture.expected.paddingBytes?1:0))
  assert.equal(result.sourceReadsClosed,true);assert.equal(result.sourceIdentityMatched,true)
  assert.equal(result.sourcePinDigestVerifiedByThisInspection,false)
  assert.deepEqual(result.counts,{directories:0,files:1,links:0,packedFiles:1,unpackedFiles:0})
  assert.equal(result.entries[0].span.start,fixture.expected.headerEnd)
  assert.equal(result.entries[0].span.endExclusive,fixture.expected.headerEnd+4)
  assert.equal(Object.isFrozen(result),true)
  for(const value of [result.header,result.header.files,result.header.files['main.js'],result.frame,result.entries,result.counts,result.headerRange])assert.equal(Object.isFrozen(value),true)
  assert.throws(()=>{result.header.files['main.js'].size=9},TypeError)
  assert.equal(result.header.files['main.js'].size,4)
  console.log(JSON.stringify({inspection:{consumedBytes:result.consumedBytes,headerSha256:result.headerSha256,counts:result.counts,sourceReadsClosed:result.sourceReadsClosed,sourcePinDigestVerifiedByThisInspection:result.sourcePinDigestVerifiedByThisInspection}}))
})
