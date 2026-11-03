import assert from 'node:assert/strict'
import { test } from 'node:test'
import { installSavedDataOnlyFsGuard,readSmallPinnedJson } from './launcher-package-tool-payload-session-fs-guard-01.mjs'
import { makeToolPayloadPlanFixture } from './launcher-package-tool-payload-plan-fixture-01.mjs'
import { createSyntheticToolPayloadSessionFixture } from './launcher-package-tool-payload-session-synthetic-01.mjs'

const CONTRACT={"name":"launcher-package-tool-payload-session-contract-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-session-contract-01.json","bytes":12495,"sha256":"1f57e0c2e3fe0daf370bfff8b3d1ebd923e7a11f5427d07a49388f79b0272f6d","identity":{"dev":"16777234","ino":"521930645","uid":"501","mode":"33152","size":"12495","mtimeNs":"1793720244690204923","ctimeNs":"1793720244690204923"}}
test('authenticates saved inputs and retains every synthetic payload identity through two postchecks',async t=>{
 const guard=installSavedDataOnlyFsGuard();t.after(()=>guard.restore())
 const contract=readSmallPinnedJson(CONTRACT)
 const fixture=await makeToolPayloadPlanFixture()
 const {prepareToolPayloadPlan}=await import('./launcher-package-tool-payload-plan-01.mjs')
 const plan=prepareToolPayloadPlan(fixture.input)
 const synthetic=createSyntheticToolPayloadSessionFixture(plan)
 const config={...contract.components,parserPins:contract.parserPins,limits:contract.maximumLimits}
 const {runPinnedToolPayloadCapture}=await import('./launcher-package-tool-payload-session-01.mjs')
 const result=await runPinnedToolPayloadCapture(config,synthetic.callbacks)
 assert.equal(result.fixtureMode,true);assert.equal(result.captureComplete,true)
 assert.equal(result.perRootPayloadHashPasses,2)
 assert.equal(result.originalDirectoriesVerified,762)
 assert.equal(result.originalParentDirectoriesVerified,517)
 assert.equal(result.originalRootAndManifestIdentitiesVerified,245)
 assert.deepEqual(result.totals,plan.totals)
 assert.equal(result.records.length,7529)
 let expectedBytes=2
 for(const [index,expected]of synthetic.expectedRecords.entries()){
  assert.deepEqual(result.records[index],expected,'Retained record '+index)
  expectedBytes+=Buffer.byteLength(JSON.stringify(expected))+(index?1:0)
  assert.equal(Object.isFrozen(result.records[index]),true)
  assert.equal(Object.isFrozen(result.records[index].row),true)
  assert.equal(Object.isFrozen(result.records[index].identity),true)
 }
 assert.equal(result.rootSummaries.length,245)
 for(const [index,summary]of result.rootSummaries.entries()){
  const request=plan.plans[index].request
  assert.equal(summary.sourceRootIndex,request.sourceRootIndex)
  assert.deepEqual(summary.namespace,request.namespace)
  assert.match(summary.treeMetadataSha256,/^[a-f0-9]{64}$/)
  assert.equal(summary.hashCalls,2*request.namespace.files)
  assert.equal(summary.hashBytes,2*request.namespace.logicalFileBytes)
  assert.equal(summary.portCalls,2*(request.namespace.entries+request.namespace.files))
 }
 assert.ok(expectedBytes<=4194304)
 assert.deepEqual(result.snapshot(),{failed:false,elapsedMs:0,portCalls:28312,capturePortCalls:28312,hashCalls:13254,hashBytes:137954692,completedRoots:245,originalGuardCalls:4516,capturedIdentityPostcheckCalls:0,encodedRecordsBytes:expectedBytes})
 result.guardCapturedIdentities()
 assert.equal(result.snapshot().capturedIdentityPostcheckCalls,7529)
 assert.equal(result.snapshot().originalGuardCalls,6530)
 result.guardCapturedIdentities()
 assert.deepEqual(result.snapshot(),{failed:false,elapsedMs:0,portCalls:43370,capturePortCalls:28312,hashCalls:13254,hashBytes:137954692,completedRoots:245,originalGuardCalls:8544,capturedIdentityPostcheckCalls:15058,encodedRecordsBytes:expectedBytes})
 result.guardOriginals()
 assert.equal(result.snapshot().originalGuardCalls,9551)
 const before={...synthetic.observations}
 result.snapshot()
 assert.deepEqual(synthetic.observations,before,'Snapshot must not call fixture providers')
 assert.equal(synthetic.observations.originalIdentityCalls,9551)
 assert.equal(synthetic.observations.capturePortCalls,28312)
 assert.equal(synthetic.observations.postCapturePortCalls,15058)
 assert.equal(synthetic.observations.hashFileCalls,13254)
 assert.equal(synthetic.observations.hashBytes,137954692)
 assert.equal(synthetic.observations.expectedSyntheticCaptureProvider,true)
 for(const key of ['atomicSnapshot','sourcePayloadProvenanceAttested','sourceProjectionAdmitted','actualDependencyResolution','productionClosureAdmitted','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(result[key],false)
 assert.equal(result.noTotalHeapBoundClaim,true)
 assert.equal(Object.isFrozen(result),true);assert.equal(Object.isFrozen(result.records),true)
 assert.equal(guard.counts.blockedReads,0);assert.equal(guard.counts.blockedWrites,0)
})
