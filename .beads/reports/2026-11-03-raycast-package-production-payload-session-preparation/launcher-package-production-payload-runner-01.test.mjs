import assert from 'node:assert/strict'
import test from 'node:test'
import { runPinnedProductionPayloadCapture } from './launcher-package-production-payload-session-01.mjs'
import { createRunnerFixture } from './launcher-package-production-payload-runner-fixtures-01.mjs'

test('runs the fixed 84-root plan through synthetic private ports and guards every captured identity',async()=>{
 const f=createRunnerFixture()
 const result=await runPinnedProductionPayloadCapture(f.config,f.providers)
 assert.equal(result.records.length,4514)
 assert.equal(result.rootSummaries.length,84)
 assert.deepEqual(result.totals,{roots:84,entries:4514,files:4126,directories:388,symlinks:0,logicalFileBytes:16092368,legacyCaptureRecordsJsonBytesSum:1431392,maxFileBytes:3099728})
 assert.equal(result.originalParentDirectoriesVerified,177)
 assert.equal(result.originalRootAndManifestIdentitiesVerified,84)
 assert.equal(f.state.createSessionCalls,1)
 assert.equal(f.state.captureCalls,84)
 assert.equal(f.state.createdPorts,84)
 assert.equal(f.state.originalGuardCalls>=345,true)
 assert.equal(f.state.completedRoots,84)
 assert.equal(f.state.hashCalls,8252)
 assert.equal(f.state.hashBytes,32184736)
 assert.equal(f.state.forbiddenPortCalls,0)
 assert.equal(result.snapshot().capturedIdentityPostcheckCalls,0)
 result.guardCapturedIdentities()
 assert.equal(result.snapshot().capturedIdentityPostcheckCalls,4514)
 assert.equal(f.state.poststats,4514)
 assert.equal(result.snapshot().failed,false)
})
