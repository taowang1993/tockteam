import assert from 'node:assert/strict'
import test from 'node:test'
import { createToolNamespaceSessionFixture, withPinnedToolNamespaceSession } from './launcher-package-tool-namespace-session-fixture-01.mjs'

async function fails(action){
 let caught=false,reason
 try{await action()}catch(error){caught=true;reason=error}
 assert.equal(caught,true,'Expected the namespace session to refuse this case')
 return reason
}
function failedClockSequence(values){
 let i=0
 return ()=>values[Math.min(i++,values.length-1)]
}
async function noUnhandledRejections(action){
 const seen=[]
 const listener=reason=>seen.push(reason)
 process.on('unhandledRejection',listener)
 try{
  await fails(action)
  await new Promise(resolve=>setImmediate(resolve))
  assert.deepEqual(seen,[])
 }finally{process.off('unhandledRejection',listener)}
}

test('rejects a real saved-input pin mismatch before any synthetic target callback',async()=>{
 const fixture=await createToolNamespaceSessionFixture()
 fixture.config.inputs.sha256='0'.repeat(64)
 await fails(()=>withPinnedToolNamespaceSession(fixture))
 assert.equal(fixture.state.identityCalls,0)
 assert.equal(fixture.state.portsFactories,0)
 assert.equal(fixture.state.captureCalls,0)
 assert.equal(fixture.state.portCalls,0)
})

for(const [label,select] of [
 ['original directory',fixture=>fixture.plan.originalDirectories[0].path],
 ['package root',fixture=>fixture.plan.plans[0].sourcePackageRoot],
 ['root manifest',fixture=>fixture.plan.plans[0].manifest.path],
])test('refuses drift in a pinned '+label,async()=>{
 const fixture=await createToolNamespaceSessionFixture()
 fixture.state.identityFault={path:select(fixture),kind:'ino'}
 await fails(()=>withPinnedToolNamespaceSession(fixture))
 assert.ok(fixture.state.identityCalls>0)
 assert.equal(fixture.state.portsFactories,0)
 assert.equal(fixture.state.portCalls,0)
})

test('enforces the cumulative namespace port-call cap',async()=>{
 const fixture=await createToolNamespaceSessionFixture({limits:{maxTotalPortCalls:1}})
 await fails(()=>withPinnedToolNamespaceSession(fixture))
 assert.ok(fixture.state.portCalls<=1)
})

test('enforces the original identity guard-call cap',async()=>{
 const fixture=await createToolNamespaceSessionFixture({limits:{maxOriginalGuardCalls:1}})
 await fails(()=>withPinnedToolNamespaceSession(fixture))
 assert.ok(fixture.state.identityCalls<=1)
 assert.equal(fixture.state.portsFactories,0)
})

test('refuses rows that cannot fit the configured encoded metadata budget',async()=>{
 const fixture=await createToolNamespaceSessionFixture({limits:{maxRowsJsonBytes:1}})
 await fails(()=>withPinnedToolNamespaceSession(fixture))
 assert.ok(fixture.state.portCalls<fixture.expectedPortCalls)
})

test('refuses an over-deadline clock before it can complete a census',async()=>{
 const fixture=await createToolNamespaceSessionFixture({clockBehavior:failedClockSequence([0,60001])})
 await fails(()=>withPinnedToolNamespaceSession(fixture))
 assert.ok(fixture.state.portCalls<fixture.expectedPortCalls)
})

test('refuses a negative clock value',async()=>{
 const fixture=await createToolNamespaceSessionFixture({clockBehavior:()=>-1})
 await fails(()=>withPinnedToolNamespaceSession(fixture))
 assert.equal(fixture.state.portsFactories,0)
})

test('refuses a clock that moves backwards',async()=>{
 const fixture=await createToolNamespaceSessionFixture({clockBehavior:failedClockSequence([2,1,3])})
 await fails(()=>withPinnedToolNamespaceSession(fixture))
 assert.equal(fixture.state.portsFactories,0)
})

for(const name of ['identity','capture','ports','clock'])test('preflights async '+name+' callbacks without invoking them',async()=>{
 const fixture=await createToolNamespaceSessionFixture()
 const original=fixture.fixture[name]
 fixture.fixture[name]=async function(...args){
  fixture.state.asyncInvocations++
  return Reflect.apply(original,this,args)
 }
 await fails(()=>withPinnedToolNamespaceSession(fixture))
 assert.equal(fixture.state.asyncInvocations,0)
 assert.equal(fixture.state.identityCalls,0)
 assert.equal(fixture.state.portsFactories,0)
 assert.equal(fixture.state.captureCalls,0)
 assert.equal(fixture.state.portCalls,0)
})

test('drains and refuses an ordinary rejected Promise from the clock',async()=>{
 const fixture=await createToolNamespaceSessionFixture({clockBehavior:()=>Promise.reject(Error('synthetic clock rejection'))})
 await noUnhandledRejections(()=>withPinnedToolNamespaceSession(fixture))
 assert.equal(fixture.state.identityCalls,0)
 assert.equal(fixture.state.portsFactories,0)
})

test('rejects an arbitrary clock thenable without invoking its then method',async()=>{
 let thenCalls=0
 const fixture=await createToolNamespaceSessionFixture({clockBehavior:()=>({then(){thenCalls++}})})
 await fails(()=>withPinnedToolNamespaceSession(fixture))
 assert.equal(thenCalls,0)
 assert.equal(fixture.state.identityCalls,0)
})

test('drains and refuses a Promise returned by a namespace port',async()=>{
 const fixture=await createToolNamespaceSessionFixture({
  portFault:{method:'stat',value:()=>Promise.reject(Error('synthetic stat rejection'))},
 })
 await noUnhandledRejections(()=>withPinnedToolNamespaceSession(fixture))
 assert.ok(fixture.state.portCalls>0)
})

for(const [label,value] of [['zero',0],['false',false],['undefined',undefined]])test('keeps a falsy postcheck failure sticky: '+label,async()=>{
 const fixture=await createToolNamespaceSessionFixture()
 await withPinnedToolNamespaceSession(fixture,async result=>{
  assert.ok(result&&typeof result==='object')
  fixture.state.identityThrowAt=fixture.state.identityCalls+1
  fixture.state.identityThrowValue=value
  let caught=false,first
  try{result.guardOriginals()}catch(error){caught=true;first=error}
  assert.equal(caught,true)
  assert.equal(first,value)
  const calls={identity:fixture.state.identityCalls,clock:fixture.state.clockCalls,ports:fixture.state.portCalls}
  const snapshot=result.snapshot()
  assert.equal(snapshot.failed,true)
  assert.equal(snapshot.elapsedMs,0)
  assert.equal(snapshot.portCalls,calls.ports)
  assert.equal(snapshot.originalGuardCalls,calls.identity)
  assert.ok(snapshot.rowsJsonBytes>0)
  assert.deepEqual({identity:fixture.state.identityCalls,clock:fixture.state.clockCalls,ports:fixture.state.portCalls},calls)
  let caughtAgain=false,second
  try{result.guardOriginals()}catch(error){caughtAgain=true;second=error}
  assert.equal(caughtAgain,true)
  assert.equal(second,value)
  assert.deepEqual({identity:fixture.state.identityCalls,clock:fixture.state.clockCalls,ports:fixture.state.portCalls},calls)
 })
})
