import assert from 'node:assert/strict'
import test from 'node:test'
import { runPinnedProductionPayloadCapture } from './launcher-package-production-payload-session-01.mjs'
import { createRunnerFixture } from './launcher-package-production-payload-runner-fixtures-01.mjs'

const nextTurn=()=>new Promise(resolve=>setImmediate(resolve))
const noCallbacks=f=>{
 assert.equal(f.state.originalGuardCalls,0)
 assert.equal(f.state.createSessionCalls,0)
 assert.equal(f.state.createdPorts,0)
}
async function complete(f,providers=f.providers,config=f.config) {
 return runPinnedProductionPayloadCapture(config,providers)
}

test('bad authenticated input digest and full7 identity fail before source callbacks',async()=>{
 for(const edit of [
  pin=>({...pin,sha256:'0'.repeat(64)}),
  pin=>({...pin,identity:{...pin.identity,ino:String(BigInt(pin.identity.ino)+1n)}})
 ]) {
  const f=createRunnerFixture(),config={...f.config,inputs:edit(f.config.inputs)}
  await assert.rejects(complete(f,f.providers,config))
  noCallbacks(f)
 }
})

test('extra fixture provider keys are rejected before any callback',async()=>{
 const f=createRunnerFixture()
 await assert.rejects(complete(f,{...f.providers,unexpected(){}}))
 noCallbacks(f)
})

test('native async providers are refused without invoking them',async()=>{
 const f=createRunnerFixture();let called=0
 const providers={...f.providers,sourceIdentity:async(...args)=>{called++;return f.providers.sourceIdentity(...args)}}
 await assert.rejects(complete(f,providers),/synchronous/i)
 assert.equal(called,0);noCallbacks(f)
})

test('thenable source identity results are rejected and their rejection is drained',async()=>{
 const f=createRunnerFixture();let thenCalls=0
 const providers={...f.providers,sourceIdentity(...args){
  f.providers.sourceIdentity(...args)
  return {then(_resolve,reject){thenCalls++;reject(new Error('synthetic thenable rejection'))}}
 }}
 await assert.rejects(complete(f,providers),/synchronous/i)
 await nextTurn()
 assert.equal(thenCalls,1)
 assert.equal(f.state.createSessionCalls,0)
 assert.equal(f.state.createdPorts,0)
})

test('an original source drift after return stops guards without further hashing',async()=>{
 const f=createRunnerFixture();let drift=false
 const target=f.plan.plans[0].path
 const providers={...f.providers,sourceIdentity(path,id,kind){
  if(drift&&path===target)throw new Error('synthetic original source drift')
  return f.providers.sourceIdentity(path,id,kind)
 }}
 const result=await complete(f,providers),hashCalls=f.state.hashCalls,guardCalls=f.state.originalGuardCalls
 drift=true
 assert.throws(()=>result.guardOriginals(),/synthetic original source drift/)
 assert.equal(f.state.hashCalls,hashCalls)
 assert.equal(f.state.originalGuardCalls,guardCalls)
})

test('a changed captured identity fails its first postcheck without more hashing',async()=>{
 const f=createRunnerFixture(),result=await complete(f),first=f.plan.plans[0]
 const records=f.state.recordsByIndex.get(first.index),changed=records.map(record=>record.row.path===first.root
  ?Object.freeze({...record,identity:Object.freeze({...record.identity,ino:String(BigInt(record.identity.ino)+1n)})})
  :record)
 f.state.recordsByIndex.set(first.index,Object.freeze(changed))
 const hashCalls=f.state.hashCalls
 assert.throws(()=>result.guardCapturedIdentities(),/Captured payload identity changed/)
 assert.equal(f.state.poststats,1)
 assert.equal(f.state.hashCalls,hashCalls)
})

test('captured identity postcheck cap stops at 20000 calls',async()=>{
 const f=createRunnerFixture(),result=await complete(f),hashCalls=f.state.hashCalls
 for(let i=0;i<4;i++)result.guardCapturedIdentities()
 assert.equal(f.state.poststats,18056)
 assert.throws(()=>result.guardCapturedIdentities(),/Captured identity postcheck call limit exceeded/)
 assert.equal(f.state.poststats,20000)
 assert.equal(f.state.hashCalls,hashCalls)
})

test('original identity guard cap refuses callbacks beyond 20000',async()=>{
 const f=createRunnerFixture(),result=await complete(f),hashCalls=f.state.hashCalls
 let stopped=false,calls=0
 while(calls<100) {
  try{result.guardOriginals();calls++}
  catch(error){assert.match(String(error?.message),/Original identity guard call limit exceeded/);stopped=true;break}
 }
 assert.equal(stopped,true)
 assert.equal(f.state.originalGuardCalls,20000)
 assert.equal(f.state.hashCalls,hashCalls)
})

test('deadline reached after return blocks the next original callback',async()=>{
 const f=createRunnerFixture(),result=await complete(f),before=f.state.originalGuardCalls,hashCalls=f.state.hashCalls
 f.state.clock=60001
 assert.throws(()=>result.guardOriginals(),/Payload stage deadline exceeded/)
 assert.equal(f.state.originalGuardCalls,before)
 assert.equal(f.state.hashCalls,hashCalls)
})

test('a nonfinite initial clock fails before source callbacks',async()=>{
 const f=createRunnerFixture();f.state.clock=Number.NaN
 await assert.rejects(complete(f))
 noCallbacks(f)
})

test('thenable capture factories are drained and refused before port creation',async()=>{
 const f=createRunnerFixture();let factoryCalls=0,thenCalls=0
 const providers={...f.providers,createCaptureSession(){
  factoryCalls++
  return {then(_resolve,reject){thenCalls++;reject(new Error('synthetic factory rejection'))}}
 }}
 await assert.rejects(complete(f,providers),/synchronous/i)
 await nextTurn()
 assert.equal(factoryCalls,1)
 assert.equal(thenCalls,1)
 assert.ok(f.state.originalGuardCalls>=345)
 assert.equal(f.state.createdPorts,0)
})
