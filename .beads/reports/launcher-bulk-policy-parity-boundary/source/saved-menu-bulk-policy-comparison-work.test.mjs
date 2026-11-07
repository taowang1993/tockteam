import assert from 'node:assert/strict'
import test from 'node:test'
import { runBulkPolicyComparisonWork } from './saved-menu-bulk-policy-comparison-work.mjs'

const repo='/Users/taowang/projects/tockteam',work='/Users/taowang/Documents/Codex/2026-10-31/read/work'
assert.equal(process.execPath,`${repo}/.stage/node-runtime/bin/node`)
assert.equal(process.version,'v24.20.0')
assert.equal(process.versions.modules,'137')
assert.equal(process.platform,'darwin')
assert.equal(process.arch,'arm64')
assert.equal(process.env.NODE_OPTIONS,undefined)
assert.equal(process.env.TOCKTEAM_BULK_WITNESS_TARGET,'prototype')
assert.ok(work.startsWith('/'))

const policy=(attempts,digest)=>Object.freeze({enabled:true,thresholdBytes:1024**2,attempts,returnedUndefined:attempts,errors:0,unknownOutcomes:0,eventSha256:digest})
const resources=()=>({availableMemory:8*1024**3,constrainedMemory:0,freeMemory:1024**3,totalMemory:16*1024**3,rss:256*1024**2,heapTotal:64*1024**2,heapUsed:32*1024**2,external:8*1024**2,arrayBuffers:4*1024**2,diskFreeBytes:16*1024**3})

// This control should be red until work rechecks the sealed setup policy after preparation.
test('Changed Setup Policy Refuses Before Parity',async()=>{
 const initialPolicy=policy(1,'a'.repeat(64)),changedPolicy=policy(2,'b'.repeat(64))
 const events=[],setupNote=[],parityError=new Error('Parity must not run after setup policy changes'),notificationError=new Error('Settled notification failed')
 let parityCalls=0,caseCalls=0,contractCalls=0,requestCalls=0,disposed=false,ownerState
 const owner={
  setup:async()=>{events.push('setup')},
  snapshot(){return{ready:true,sealed:true,restored:true,completePriorReceipt:true,workActive:false,witness:{failed:false,restored:true,installed:false,openDescriptors:0,openFileHandles:0,pendingOperations:0},setupPolicy:ownerState.setupPolicy,setupPolicySealed:ownerState.setupPolicySealed}},
  runParity(){events.push('parity');parityCalls++;throw parityError},
  runCase(){events.push('case');caseCalls++;throw new Error('runCase must not run')},
  dispose:async()=>{events.push('dispose');disposed=true;return{disposed:true}},
  contract(){contractCalls++;throw new Error('contract must not run')},
 }
 ownerState={setupPolicy:initialPolicy,setupPolicySealed:initialPolicy}
 let ownerCreations=0,prepareCalls=0,settledCalls=0,resourceCalls=0,clock=1000
 const outcome=await runBulkPolicyComparisonWork({
  createOwner(){ownerCreations++;events.push('owner');return owner},
  readResources(){resourceCalls++;return resources()},
  now(){clock+=1;return clock},
  ensureCurrent(){return undefined},
  async prepareComparisons(){events.push('prepare');prepareCalls++;ownerState.setupPolicy=changedPolicy;ownerState.setupPolicySealed=changedPolicy},
  async request(){requestCalls++;throw new Error('worker request must not run')},
  onWorkSettled(note){events.push('settled');settledCalls++;setupNote.push(note);throw notificationError},
 })
 assert.equal(parityCalls,0,'Changed setup policy must refuse before parity')
 assert.deepEqual(events,['owner','setup','prepare','settled','dispose'])
 assert.deepEqual(setupNote,[{setupReady:true,matrixFinished:false,completedCases:0,workActive:false,cleanupStarted:false}])
 assert.equal(ownerCreations,1);assert.equal(prepareCalls,1);assert.equal(settledCalls,1);assert.equal(requestCalls,0)
 assert.equal(caseCalls,0);assert.equal(contractCalls,0);assert.ok(resourceCalls>=1)
 assert.equal(outcome.failed,true);assert.ok(outcome.firstFailure instanceof assert.AssertionError)
 assert.match(outcome.firstFailure.message,/Setup policy changed before parity/u)
 assert.deepEqual(outcome.cleanupFailures,[]);assert.equal(disposed,true);assert.equal(outcome.guard.disposed,true)
 assert.equal(outcome.workerResult,null);assert.equal(outcome.contract,null)
})

test('Synthetic Initial Resource Refusal Settles and Disposes Without an Owner',async()=>{
 const lowMemory=512*1024**2-1,synthetic={...resources(),freeMemory:lowMemory}
 const events=[],settledNotes=[]
 let ownerCalls=0,ownerSetupCalls=0,prepareCalls=0,requestCalls=0,settledCalls=0,resourceCalls=0,currentnessCalls=0,clock=2000
 const outcome=await runBulkPolicyComparisonWork({
  createOwner(){ownerCalls++;events.push('owner');return{setup(){ownerSetupCalls++;throw new Error('owner setup must not run')}}},
  readResources(){resourceCalls++;return synthetic},
  now(){clock+=1;return clock},
  ensureCurrent(){currentnessCalls++;return undefined},
  prepareComparisons(){prepareCalls++;throw new Error('comparison preparation must not run')},
  request(){requestCalls++;throw new Error('request must not run')},
  onWorkSettled(note){events.push('settled');settledCalls++;settledNotes.push(note)},
 })
 assert.equal(outcome.failed,true);assert.equal(outcome.firstFailure.code,'SNAPSHOT_RESOURCE_REFUSED')
 assert.equal(outcome.guard.disposed,true);assert.deepEqual(outcome.cleanupFailures,[])
 assert.equal(outcome.workerResult,null);assert.equal(outcome.contract,null);assert.equal(outcome.cleanup,undefined)
 assert.equal(ownerCalls,0);assert.equal(ownerSetupCalls,0);assert.equal(prepareCalls,0);assert.equal(requestCalls,0);assert.equal(settledCalls,1)
 assert.equal(resourceCalls,1);assert.equal(currentnessCalls,1);assert.equal(outcome.firstFailure.record.freeMemory,lowMemory)
 assert.deepEqual(outcome.guard.resources,[outcome.firstFailure.record])
 assert.deepEqual(events,['settled'])
 assert.deepEqual(settledNotes,[{setupReady:false,matrixFinished:false,completedCases:0,workActive:false,cleanupStarted:false}])
})
