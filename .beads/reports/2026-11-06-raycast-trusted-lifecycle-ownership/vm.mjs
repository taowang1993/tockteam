import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {stripTypeScriptTypes} from 'node:module'
import {Script} from 'node:vm'

// Evaluate the actual first lifecycle test callback with inert process ports.
// No generated worker, OS census, process signal, compiler or app is executed.
export async function verifyTrustedLifecycleFixture(source) {
  const marker="test('Translate group cleanup"
  const start=source.indexOf(marker),end=source.indexOf("\ntest('intentional owner close",start)
  assert.ok(start>=0&&end>start);assert.equal(source.indexOf(marker,start+1),-1)
  const text=stripTypeScriptTypes(source.slice(start,end),{mode:'strip'})
  const signals=[],stops=[],retired=new WeakSet(),children=[]
  let callback,retirementChecks=0
  function spawn(file,args,options){
    assert.equal(file,'/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node')
    assert.equal(options.detached,true);assert.ok(Array.isArray(args))
    const child=new EventEmitter()
    Object.assign(child,{pid:7300001,exitCode:null,signalCode:null,stdout:new EventEmitter(),stderr:new EventEmitter(),stdin:{end(){}}})
    child.kill=signal=>{throw new Error('The fixture must route stopping through the retained helper')}
    children.push(child)
    queueMicrotask(()=>{
      child.emit('message','ready')
      child.stdout.emit('data',Buffer.from('7300002\n'))
      queueMicrotask(()=>{if(child.exitCode===null){child.exitCode=0;child.emit('close',0,null)}})
    })
    return child
  }
  async function stopOwnedChild(child,grace,group){
    assert.equal(children.includes(child),true);assert.equal(group,true)
    stops.push({pid:child.pid,grace,group})
    if(child.exitCode===null){child.exitCode=0;child.emit('close',0,null)}
    retired.add(child)
  }
  function hasOwnedChildRetired(child,options){
    retirementChecks++
    return retired.has(child)&&options?.group===true
  }
  const processPort=Object.freeze({
    execPath:'/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node',platform:'darwin',
    kill(pid,signal){signals.push({pid,signal});if(signal===0)throw Object.assign(new Error('No fake process exists'),{code:'ESRCH'});return true}
  })
  new Script(text,{filename:'trusted-lifecycle-first-callback.ts'}).runInNewContext({
    assert,Buffer,spawn,stopOwnedChild,hasOwnedChildRetired,process:processPort,setTimeout,clearTimeout,
    test(name,options,fn){assert.ok(name.startsWith('Translate group cleanup'));callback=fn}
  },{timeout:1000})
  assert.equal(typeof callback,'function')
  let timer,callbackFailure=null
  try{await Promise.race([callback(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Inert callback deadline')),1000)})])}
  catch(error){callbackFailure=String(error)}
  finally{clearTimeout(timer)}
  let failure
  try{assert.equal(callbackFailure,null);assert.deepEqual(signals,[],'Lifecycle fixture must not probe or signal numeric process identities');assert.ok(retirementChecks>0,'Lifecycle fixture must check the retained public retirement proof')}
  catch(error){failure=String(error)}
  return {passed:failure===undefined,numericSignals:signals,stopCalls:stops,retirementChecks,callbackFailure,failure:failure??null,inert:true,actualOSProcessOperations:0,generatedWorkerExecuted:false}
}
