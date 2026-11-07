import assert from 'node:assert/strict'
import fs, * as fsNamespace from 'node:fs'
import promises, * as promiseNamespace from 'node:fs/promises'
import { createHash, randomUUID } from 'node:crypto'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { freemem, totalmem } from 'node:os'
import { types } from 'node:util'
import { syncBuiltinESMExports } from 'node:module'
import { test } from 'node:test'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const repo='/Users/taowang/projects/tockteam',work=dirname(fileURLToPath(import.meta.url))
assert.equal(process.execPath,join(repo,'.stage/node-runtime/bin/node'))
assert.equal(process.version,'v24.20.0')
assert.equal(process.versions.modules,'137')
assert.equal(process.env.NODE_OPTIONS,undefined)
assert.equal(process.env.TOCKTEAM_BULK_WITNESS_TARGET,'prototype')
const modulePath=join(work,'saved-menu-fixture-mutation-witness-bulk-policy.mjs')
const syncNames=['mkdirSync','chmodSync','openSync','fchmodSync','writeFileSync','fsyncSync','closeSync','renameSync','unlinkSync','rmdirSync','rmSync']
const promiseNames=['mkdir','open','rename','chmod','rm']
const originalSyncDescriptors=Object.fromEntries(syncNames.map(name=>[name,Object.getOwnPropertyDescriptor(fs,name)]))
const originalPromiseDescriptors=Object.fromEntries(promiseNames.map(name=>[name,Object.getOwnPropertyDescriptor(promises,name)]))
const native=Object.freeze({mkdir:fs.mkdirSync,lstat:fs.lstatSync,realpath:fs.realpathSync,readFile:fs.readFileSync,statfs:fs.statfsSync})
const originalOpen=originalPromiseDescriptors.open.value
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
function resource(phase){
 const disk=native.statfs(work,{bigint:true}),r={phase,total:totalmem(),free:freemem(),available:process.availableMemory(),constraint:process.constrainedMemory(),rss:process.memoryUsage.rss(),disk:Number(disk.bavail*disk.bsize)}
 r.pass=r.total>=8*1024**3&&r.free>=512*1024**2&&r.available>=4*1024**3&&(r.constraint===0||r.constraint>=4*1024**3)&&r.rss<=2*1024**3&&r.disk>=12*1024**3
 assert.ok(r.pass,'Unchanged resource floor refused '+phase);return r
}
function rootPin(root){
 const s=native.lstat(root);assert.ok(s.isDirectory()&&!s.isSymbolicLink());assert.equal(s.uid,process.getuid());assert.equal(s.mode&0o777,0o700);assert.equal(native.realpath(root),root)
 return{path:root,dev:s.dev,ino:s.ino,uid:s.uid,mode:s.mode}
}
function globalsRestored(){
 for(const name of syncNames){const d=originalSyncDescriptors[name];assert.deepEqual(Object.getOwnPropertyDescriptor(fs,name),d);assert.strictEqual(fsNamespace[name],d.value)}
 for(const name of promiseNames){const d=originalPromiseDescriptors[name];assert.deepEqual(Object.getOwnPropertyDescriptor(promises,name),d);assert.strictEqual(promiseNamespace[name],d.value)}
}
function nativePromiseShape(value){return types.isPromise(value)&&Object.getPrototypeOf(value)===Promise.prototype}

test('Small FileHandle Promises Preserve Ordinary Metadata Operations',async t=>{
 const samples=[resource('before-fixture')],root=join(work,'tockteam-user-raycast-roster-'+randomUUID()+'.noindex'),path=join(root,'payload.json'),text='{"fixture":true}\n',payload=Buffer.from(text),openCalls=[]
 let created=false,owner=null,witness=null,handle=null,writeHandle=null,readHandle=null,initialReceipt=null,receipt=null,sealed=null,primary,spyInstallAttempted=false,spyInstalled=false,removed=false
 let wxPromise,readPromise,writePromise,syncPromise,closePromise,writeResult,syncResult,writeCloseResult,readCloseResult,restoredHash
 let wxPromiseNative=false,readPromiseNative=false,writePromiseNative=false,syncPromiseNative=false,writeClosePromiseNative=false,readClosePromiseNative=false,wxPromiseMatched=false,readPromiseMatched=false
 let writeHandleFd,readHandleFd,writeHandleClosed=false,readHandleClosed=false,writeHandleRetired=false,readHandleRetired=false,readOnlyBefore,readOnlyAfter
 let preSealSnapshot,postReadSnapshot,prePolicySnapshot,postReadPolicySnapshot,cleanupSnapshot,drained=false,restored=false
 let readResultLength=-1,ordinaryReadCallbackCountBefore,ordinaryReadCallbackCountAfter
 const samplesLifecycle={rootCreated:false,spyInstallAttempted:false,spyInstalled:false,witnessInstalled:false,writeOpenReturned:false,writeCompleted:false,writeSyncCompleted:false,writeHandleClosed:false,readOpenReturned:false,readHandleClosed:false,receiptCaptured:false,sealed:false,restoredReadCompleted:false,drained:false,hooksRestored:false,spyRestored:false,removed:false}
 const cleanupErrors=[],policyCalls=[]
 const applyBulkNoCache=(fd,dev,ino)=>{if(policyCalls.length<32)policyCalls.push({fd,dev:String(dev),ino:String(ino)});return undefined}
 const openSpy=function(...args){
  const promise=Reflect.apply(originalOpen,this,args)
  if(args[0]===path&&openCalls.length<8)openCalls.push({promise,arity:args.length,flags:args[1],modeWasUndefined:args[2]===undefined,modeValue:args[2]===undefined?null:args[2]})
  return promise
 }

 try{
  assert.equal(payload.length,17)
  assert.throws(()=>native.lstat(root),{code:'ENOENT'});native.mkdir(root,{mode:0o700});created=true;owner=rootPin(root);samplesLifecycle.rootCreated=true
  initialReceipt=captureRosterFixture(root);assert.deepEqual(initialReceipt.totals,{files:0,directories:1,bytes:0,symlinks:0})
  const openOriginal=originalPromiseDescriptors.open
  assert.deepEqual(Object.getOwnPropertyDescriptor(promises,'open'),openOriginal);assert.strictEqual(promiseNamespace.open,openOriginal.value)
  spyInstallAttempted=true;samplesLifecycle.spyInstallAttempted=true
  Object.defineProperty(promises,'open',{...openOriginal,value:openSpy});spyInstalled=true;samplesLifecycle.spyInstalled=true;syncBuiltinESMExports()
  const {installFixtureMutationWitness}=await import(pathToFileURL(modulePath).href)
  witness=installFixtureMutationWitness({root,rootIdentity:owner,ensureCurrent:()=>undefined,applyBulkNoCache});samplesLifecycle.witnessInstalled=true

  wxPromise=promises.open(path,'wx',0o600);samplesLifecycle.writeOpenReturned=true
  wxPromiseNative=nativePromiseShape(wxPromise);wxPromiseMatched=openCalls.length===1&&wxPromise===openCalls[0].promise
  if(!wxPromiseNative||!wxPromiseMatched)throw new TypeError('Writable open did not preserve its ordinary native Promise')
  handle=await wxPromise;writeHandle=handle;writeHandleFd=handle.fd;await witness.drain()
  writePromise=handle.writeFile(text);writePromiseNative=nativePromiseShape(writePromise)
  if(!writePromiseNative)throw new TypeError('FileHandle writeFile did not return an ordinary native Promise')
  writeResult=await writePromise;samplesLifecycle.writeCompleted=true;await witness.drain()
  syncPromise=handle.sync();syncPromiseNative=nativePromiseShape(syncPromise)
  if(!syncPromiseNative)throw new TypeError('FileHandle sync did not return an ordinary native Promise')
  syncResult=await syncPromise;samplesLifecycle.writeSyncCompleted=true;await witness.drain()
  closePromise=handle.close();writeClosePromiseNative=nativePromiseShape(closePromise)
  if(!writeClosePromiseNative)throw new TypeError('Writable FileHandle close did not return an ordinary native Promise')
  writeCloseResult=await closePromise
  writeHandleClosed=true;samplesLifecycle.writeHandleClosed=true;writeHandleRetired=handle.fd===-1;await witness.drain()

  preSealSnapshot=witness.snapshot();prePolicySnapshot=witness.policySnapshot()
  readOnlyBefore={mutationEvents:preSealSnapshot.mutationEvents,eventSha256:preSealSnapshot.eventSha256,openDescriptors:preSealSnapshot.openDescriptors,openFileHandles:preSealSnapshot.openFileHandles,pendingOperations:preSealSnapshot.pendingOperations}
  readPromise=promises.open(path,'r');samplesLifecycle.readOpenReturned=true
  readPromiseNative=nativePromiseShape(readPromise);readPromiseMatched=openCalls.length===2&&readPromise===openCalls[1].promise
  if(!readPromiseNative||!readPromiseMatched)throw new TypeError('Readonly open did not preserve its ordinary native Promise')
  handle=await readPromise;readHandle=handle;readHandleFd=handle.fd;await witness.drain()
  closePromise=handle.close();readClosePromiseNative=nativePromiseShape(closePromise)
  if(!readClosePromiseNative)throw new TypeError('Readonly FileHandle close did not return an ordinary native Promise')
  readCloseResult=await closePromise
  readHandleClosed=true;samplesLifecycle.readHandleClosed=true;readHandleRetired=handle.fd===-1;await witness.drain()
  const afterReadonlyClose=witness.snapshot();readOnlyAfter={mutationEvents:afterReadonlyClose.mutationEvents,eventSha256:afterReadonlyClose.eventSha256,openDescriptors:afterReadonlyClose.openDescriptors,openFileHandles:afterReadonlyClose.openFileHandles,pendingOperations:afterReadonlyClose.pendingOperations}
  postReadSnapshot=witness.snapshot();postReadPolicySnapshot=witness.policySnapshot()
  receipt=witness.fixtureIO.captureRosterFixture(root);samplesLifecycle.receiptCaptured=true
  const file=receipt.entries.find(row=>row.path==='payload.json')
  assert.deepEqual(receipt.totals,{files:1,directories:1,bytes:payload.length,symlinks:0})
  assert.equal(file?.sha256,hash(payload));assert.equal(Number(file?.mode)&0o777,0o600)
  sealed=witness.sealAndRestore(receipt);assert.strictEqual(sealed.fixtureSnapshot,receipt);assert.equal(sealed.witness.failed,false);samplesLifecycle.sealed=true
  ordinaryReadCallbackCountBefore=policyCalls.length;const restoredBytes=native.readFile(path);restoredHash=hash(restoredBytes);readResultLength=restoredBytes.length;ordinaryReadCallbackCountAfter=policyCalls.length;samplesLifecycle.restoredReadCompleted=true
 }catch(error){primary=error}
 finally{
  if(handle&&handle.fd!==-1){
   try{const isWriteHandle=handle===writeHandle,promise=handle.close();const shape=nativePromiseShape(promise);if(isWriteHandle)writeClosePromiseNative=shape;else readClosePromiseNative=shape;assert.ok(shape,'Require an ordinary native cleanup-close Promise');const result=await promise;if(isWriteHandle){writeCloseResult=result;writeHandleClosed=true;writeHandleRetired=handle.fd===-1}else{readCloseResult=result;readHandleClosed=true;readHandleRetired=handle.fd===-1}}catch(error){cleanupErrors.push(error)}
  }
  if(witness){
   try{await witness.drain();drained=true;samplesLifecycle.drained=true}catch(error){cleanupErrors.push(error)}
   try{
    const state=witness.snapshot();cleanupSnapshot=state
    if(!state.failed&&!receipt){receipt=witness.fixtureIO.captureRosterFixture(root);samplesLifecycle.receiptCaptured=true}
    const settled=witness.snapshot()
    if(settled.openDescriptors===0&&settled.openFileHandles===0&&settled.pendingOperations===0){assert.equal(witness.restore(),true);restored=true;samplesLifecycle.hooksRestored=true;cleanupSnapshot=witness.snapshot()}
   }catch(error){cleanupErrors.push(error)}
  }
  if(spyInstallAttempted){
   try{
    const installed={...originalPromiseDescriptors.open,value:openSpy},current=Object.getOwnPropertyDescriptor(promises,'open'),binding=promiseNamespace.open
    const currentIsInstalled=current?.value===openSpy&&current.writable===installed.writable&&current.enumerable===installed.enumerable&&current.configurable===installed.configurable
    const currentIsOriginal=current?.value===originalPromiseDescriptors.open.value&&current.writable===originalPromiseDescriptors.open.writable&&current.enumerable===originalPromiseDescriptors.open.enumerable&&current.configurable===originalPromiseDescriptors.open.configurable
    if(currentIsInstalled&&(binding===openSpy||binding===originalPromiseDescriptors.open.value)){Object.defineProperty(promises,'open',originalPromiseDescriptors.open);syncBuiltinESMExports()}
    else if(!currentIsOriginal||binding!==originalPromiseDescriptors.open.value)throw new Error('Owned promise-open spy state is uncertain')
    globalsRestored();spyInstalled=false;samplesLifecycle.spyRestored=true
   }catch(error){cleanupErrors.push(error)}
  }
  const cleanupReceipt=receipt??initialReceipt
  if(created&&owner&&cleanupReceipt&&cleanupErrors.length===0&&drained&&restored&&samplesLifecycle.spyRestored&&cleanupSnapshot&&cleanupSnapshot.openDescriptors===0&&cleanupSnapshot.openFileHandles===0&&cleanupSnapshot.pendingOperations===0){
   try{assert.deepEqual(rootPin(root),owner);const result=removeRosterFixture(root,cleanupReceipt);assert.equal(result.removed,true);assert.throws(()=>native.lstat(root),{code:'ENOENT'});removed=true;samplesLifecycle.removed=true}catch(error){cleanupErrors.push(error)}
  }
  t.diagnostic(JSON.stringify({event:'small-promises-cleanup',root,payloadBytes:payload.length,openCalls:openCalls.map(row=>({arity:row.arity,flags:row.flags,modeWasUndefined:row.modeWasUndefined,modeValue:row.modeValue})),wxPromiseNative,readPromiseNative,wxPromiseMatched,readPromiseMatched,writePromiseNative,syncPromiseNative,writeClosePromiseNative,readClosePromiseNative,writeResultIsUndefined:writeResult===undefined,syncResultIsUndefined:syncResult===undefined,writeCloseResultIsUndefined:writeCloseResult===undefined,readCloseResultIsUndefined:readCloseResult===undefined,writeHandleFd,readHandleFd,writeHandleClosed,readHandleClosed,writeHandleRetired,readHandleRetired,readOnlyBefore,readOnlyAfter,postReadSnapshot,prePolicySnapshot,postReadPolicySnapshot,policyCalls,receipt:receipt&&{totals:receipt.totals,sha256:receipt.sha256},restoredHash,readResultLength,ordinaryReadCallbackCountBefore,ordinaryReadCallbackCountAfter,cleanupSnapshot,drained,restored,removed,lifecycle:samplesLifecycle,primaryError:primary?String(primary.message).slice(0,512):null,cleanupErrors:cleanupErrors.map(error=>String(error.message).slice(0,512))}))
  if(removed)samples.push(resource('after-cleanup'));t.diagnostic(JSON.stringify({event:'small-promises-resources',samples}))
 }
 if(primary&&cleanupErrors.length)throw new AggregateError([primary,...cleanupErrors],'Small Promise setup and cleanup failed',{cause:primary})
 if(primary)throw primary
 if(cleanupErrors.length)throw new AggregateError(cleanupErrors,'Small Promise cleanup failed')
 assert.equal(removed,true)
 assert.equal(openCalls.length,2)
 assert.deepEqual(openCalls.map(row=>({arity:row.arity,flags:row.flags,modeWasUndefined:row.modeWasUndefined,modeValue:row.modeValue})),[{arity:3,flags:'wx',modeWasUndefined:false,modeValue:0o600},{arity:3,flags:'r',modeWasUndefined:true,modeValue:null}])
 assert.equal(wxPromiseNative,true);assert.equal(readPromiseNative,true);assert.equal(wxPromiseMatched,true);assert.equal(readPromiseMatched,true)
 assert.equal(writePromiseNative,true);assert.equal(syncPromiseNative,true);assert.equal(writeClosePromiseNative,true);assert.equal(readClosePromiseNative,true)
 assert.equal(writeResult,undefined);assert.equal(syncResult,undefined);assert.equal(writeCloseResult,undefined);assert.equal(readCloseResult,undefined)
 assert.equal(writeHandleClosed,true);assert.equal(readHandleClosed,true);assert.equal(writeHandleRetired,true);assert.equal(readHandleRetired,true)
 assert.deepEqual(readOnlyAfter,readOnlyBefore)
 assert.equal(postReadSnapshot?.failed,false);assert.equal(postReadSnapshot?.openDescriptors,0);assert.equal(postReadSnapshot?.openFileHandles,0);assert.equal(postReadSnapshot?.pendingOperations,0)
 assert.deepEqual(postReadPolicySnapshot,prePolicySnapshot)
 assert.deepEqual(postReadPolicySnapshot,{enabled:true,thresholdBytes:1024**2,attempts:0,returnedUndefined:0,errors:0,unknownOutcomes:0,eventSha256:postReadPolicySnapshot?.eventSha256})
 assert.equal(policyCalls.length,0)
 assert.equal(restoredHash,hash(payload));assert.equal(readResultLength,payload.length)
 assert.equal(ordinaryReadCallbackCountAfter,ordinaryReadCallbackCountBefore)
 assert.equal(samplesLifecycle.hooksRestored,true);assert.equal(samplesLifecycle.spyRestored,true)
})
