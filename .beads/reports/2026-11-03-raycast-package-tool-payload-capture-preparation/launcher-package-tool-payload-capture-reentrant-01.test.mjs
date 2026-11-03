import assert from 'node:assert/strict'
import { test } from 'node:test'
import { makeToolPayloadFixture } from './launcher-package-tool-payload-capture-fixture-01.mjs'

function outcome(fn) {
 try { return {threw:false,value:fn()} } catch(value) { return {threw:true,value} }
}
for(const variant of ['port return','port throw','clock return']) {
 test('keeps the first nested capture failure when the '+variant+' callback catches it', async()=>{
  const item=makeToolPayloadFixture().cases[0]
  const {createToolPayloadCaptureSession}=await import('./launcher-package-tool-payload-capture-01.mjs')
  let session,attempted=false,nested,portCalls=0
  const later=new Error('Callback failure after nested capture refusal')
  function reenter(){
   attempted=true
   const result=outcome(()=>session.capture(item.request,ports))
   assert.equal(result.threw,true,'The active nested call must fail')
   nested=result.value
  }
  const ports=Object.fromEntries(['stat','names','readLink','hashFile'].map(key=>[key,(...args)=>{
   portCalls++
   if(variant.startsWith('port')&&key==='stat'&&!attempted){
    reenter()
    if(variant==='port throw')throw later
   }
   return item.ports[key](...args)
  }]))
  session=createToolPayloadCaptureSession({uid:501,maxPortCalls:4000000,maxHashBytes:137954692,deadlineMs:180000,now:()=>{
   if(session&&variant==='clock return'&&!attempted)reenter()
   return 0
  }})
  const result=outcome(()=>session.capture(item.request,ports))
  assert.ok(nested instanceof Error)
  assert.equal(result.threw,true,'Outer capture must refuse after a caught nested failure')
  assert.equal(result.value,nested,'The original nested failure must remain the first failure')
  assert.equal(portCalls,variant==='clock return'?0:1,'No later port may run after the failure')
  assert.equal(session.summary().completedRoots,0)
  assert.equal(session.summary().failed,true)
  const again=outcome(()=>session.capture(item.request,ports))
  assert.equal(again.threw,true);assert.equal(again.value,nested)
  assert.equal(portCalls,variant==='clock return'?0:1)
 })
}
