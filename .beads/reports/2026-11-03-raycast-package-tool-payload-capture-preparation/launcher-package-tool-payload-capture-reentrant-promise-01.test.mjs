import assert from 'node:assert/strict'
import { test } from 'node:test'
import { makeToolPayloadFixture } from './launcher-package-tool-payload-capture-fixture-01.mjs'

for(const variant of ['port','clock']){
 test('drains a rejected Promise after a caught nested '+variant+' failure',async()=>{
  const item=makeToolPayloadFixture().cases[0]
  const {createToolPayloadCaptureSession}=await import('./launcher-package-tool-payload-capture-01.mjs')
  let session,attempted=false,nested,portCalls=0
  const rejection=new Error('Synthetic rejected Promise after caught nested '+variant+' failure')
  function attempt(){
   attempted=true
   try{session.capture(item.request,ports)}catch(error){nested=error}
   assert.ok(nested instanceof Error)
   return Promise.reject(rejection)
  }
  const ports=Object.fromEntries(['stat','names','readLink','hashFile'].map(key=>[key,(...args)=>{
   portCalls++
   if(variant==='port'&&key==='stat'&&!attempted)return attempt()
   return item.ports[key](...args)
  }]))
  session=createToolPayloadCaptureSession({uid:501,maxPortCalls:4000000,maxHashBytes:137954692,deadlineMs:180000,now:()=>{
   if(session&&variant==='clock'&&!attempted)return attempt()
   return 0
  }})
  let thrown=false,received
  try{session.capture(item.request,ports)}catch(error){thrown=true;received=error}
  assert.equal(thrown,true);assert.equal(received,nested)
  assert.equal(portCalls,variant==='clock'?0:1)
  assert.equal(session.summary().completedRoots,0)
  assert.equal(session.summary().failed,true)
  await new Promise(resolve=>setImmediate(resolve))
 })
}
