import assert from 'node:assert/strict'
import fs, * as fsNamespace from 'node:fs'
import promises, * as promiseNamespace from 'node:fs/promises'
import { createHash, randomUUID } from 'node:crypto'
import { syncBuiltinESMExports } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { freemem, totalmem } from 'node:os'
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
const native=Object.freeze({mkdir:fs.mkdirSync,lstat:fs.lstatSync,realpath:fs.realpathSync,open:fs.openSync,fstat:fs.fstatSync,readFile:fs.readFileSync,statfs:fs.statfsSync})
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

test('Bulk Readonly Opens Are Refused Before Native Promise I/O',async t=>{
 const samples=[resource('before-fixture')],root=join(work,'tockteam-user-raycast-roster-'+randomUUID()+'.noindex'),path=join(root,'payload.bin'),payload=Buffer.alloc(1024**2,0x5a),nativeOpenCalls=[]
 let created=false,owner=null,seedReceipt=null,receipt=null,witness=null,sealed=null,primary=null,spyInstalled=false,removed=false
 let seedWriteReturn,operationPromise,operationPromiseReturned=false,operationPromiseIdentity=false,handle=null,handleClosed=false,syncError,asyncError
 let preOperationSnapshot,preOperationPolicySnapshot,postOperationSnapshot,postOperationPolicySnapshot,cleanupSnapshot,resourceStateBeforeRestore
let restoredReadHash,callbacksBeforeRestoredRead,callbacksAfterRestoredRead
 const cleanupErrors=[],callbackRows=[],lifecycle={rootCreated:false,seedWritten:false,seedReceiptCaptured:false,operationAttempted:false,nativePromiseCalled:false,promiseReturned:false,promiseIdentityConfirmed:false,handleOpened:false,handleClosed:false,drained:false,hooksRestored:false,removed:false}
 const openSpy=function(...args){
  const promise=Reflect.apply(originalOpen,this,args)
  if(args[0]===path&&args[1]==='r'){nativeOpenCalls.push({promise,args:[...args]});lifecycle.nativePromiseCalled=true}
  return promise
 }
 try{
  assert.throws(()=>native.lstat(root),{code:'ENOENT'});native.mkdir(root,{mode:0o700});created=true;owner=rootPin(root);lifecycle.rootCreated=true
  assert.deepEqual(captureRosterFixture(root).totals,{files:0,directories:1,bytes:0,symlinks:0})
  assert.deepEqual(Object.getOwnPropertyDescriptor(promises,'open'),originalPromiseDescriptors.open);assert.strictEqual(promiseNamespace.open,originalOpen)
  Object.defineProperty(promises,'open',{...originalPromiseDescriptors.open,value:openSpy});spyInstalled=true;syncBuiltinESMExports()
  const {installFixtureMutationWitness}=await import(pathToFileURL(modulePath).href)
  const applyBulkNoCache=(fd,dev,ino)=>{
   let stat
   try{stat=native.fstat(fd,{bigint:true})}catch(error){if(callbackRows.length<64)callbackRows.push({fd,dev:String(dev),ino:String(ino),fdOpen:false,errorCode:error.code});return undefined}
   if(callbackRows.length<64)callbackRows.push({fd,dev:String(dev),ino:String(ino),actualDev:String(stat.dev),actualIno:String(stat.ino),uid:String(stat.uid),expectedUid:String(process.getuid()),permissionBits:Number(stat.mode)&0o7777,nlink:String(stat.nlink),regular:stat.isFile(),size:String(stat.size)})
   return undefined
  }
  witness=installFixtureMutationWitness({root,rootIdentity:owner,ensureCurrent:()=>undefined,applyBulkNoCache})
  seedWriteReturn=witness.fixtureIO.writeFileSync(path,payload,{flag:'wx',mode:0o600});lifecycle.seedWritten=true
  seedReceipt=witness.fixtureIO.captureRosterFixture(root);receipt=seedReceipt;lifecycle.seedReceiptCaptured=true
  const seedEntry=seedReceipt.entries.find(row=>row.path==='payload.bin')
  assert.deepEqual(seedReceipt.totals,{files:1,directories:1,bytes:payload.length,symlinks:0})
  assert.equal(seedEntry.sha256,hash(payload));assert.equal(seedEntry.mode&0o777,0o600)
  preOperationSnapshot=witness.snapshot();preOperationPolicySnapshot=witness.policySnapshot()
  lifecycle.operationAttempted=true
  try{
   operationPromise=promises.open(path,'r');operationPromiseReturned=true;lifecycle.promiseReturned=true
   operationPromiseIdentity=nativeOpenCalls.length>0&&operationPromise===nativeOpenCalls[0].promise;lifecycle.promiseIdentityConfirmed=operationPromiseIdentity
   handle=await operationPromise;lifecycle.handleOpened=true
  }catch(error){if(operationPromiseReturned)asyncError=error;else syncError=error}
  if(handle){
   await witness.drain()
   try{await handle.close();handleClosed=true;lifecycle.handleClosed=true}
   catch(error){if(!primary)primary=error;else cleanupErrors.push(error)}
  }
  await witness.drain();lifecycle.drained=true
  postOperationSnapshot=witness.snapshot();postOperationPolicySnapshot=witness.policySnapshot()
  if(!postOperationSnapshot.failed&&handleClosed){
   sealed=witness.sealAndRestore(receipt)
   assert.strictEqual(sealed.fixtureSnapshot,receipt);assert.equal(sealed.witness.failed,false)
  }
 }catch(error){primary=primary??error}
 finally{
  let drained=!witness,restored=!witness
  if(witness){
   try{await witness.drain();drained=true;lifecycle.drained=true}catch(error){cleanupErrors.push(error)}
   if(handle&&!handleClosed){try{await handle.close();handleClosed=true;lifecycle.handleClosed=true}catch(error){cleanupErrors.push(error)}}
   if(handleClosed){try{await witness.drain();drained=true;lifecycle.drained=true}catch(error){cleanupErrors.push(error)}}
   try{
    const state=witness.snapshot()
    resourceStateBeforeRestore={openDescriptors:state.openDescriptors,openFileHandles:state.openFileHandles,pendingOperations:state.pendingOperations,failed:state.failed,restored:state.restored}
    if(!state.failed&&!sealed){sealed=witness.sealAndRestore(receipt)}
    if(state.openDescriptors===0&&state.openFileHandles===0&&state.pendingOperations===0){restored=witness.restore()===true;if(restored)cleanupSnapshot=witness.snapshot()}
    lifecycle.hooksRestored=restored
   }catch(error){cleanupErrors.push(error);restored=false}
  }
  if(spyInstalled){
   try{
    const current=Object.getOwnPropertyDescriptor(promises,'open'),installed={...originalPromiseDescriptors.open,value:openSpy}
    assert.deepEqual(current,installed);assert.strictEqual(promiseNamespace.open,openSpy)
    Object.defineProperty(promises,'open',originalPromiseDescriptors.open);syncBuiltinESMExports();globalsRestored();spyInstalled=false
   }catch(error){cleanupErrors.push(error);restored=false}
  }
  if(created&&owner&&receipt&&drained&&restored){
   try{assert.deepEqual(rootPin(root),owner);callbacksBeforeRestoredRead=callbackRows.length;restoredReadHash=hash(native.readFile(path));callbacksAfterRestoredRead=callbackRows.length}catch(error){cleanupErrors.push(error)}
  }
  if(created&&owner&&receipt&&drained&&restored&&resourceStateBeforeRestore&&resourceStateBeforeRestore.openDescriptors===0&&resourceStateBeforeRestore.openFileHandles===0&&resourceStateBeforeRestore.pendingOperations===0){
   try{assert.deepEqual(rootPin(root),owner);const result=removeRosterFixture(root,receipt);assert.equal(result.removed,true);assert.throws(()=>native.lstat(root),{code:'ENOENT'});removed=true;lifecycle.removed=true}catch(error){cleanupErrors.push(error)}
  }
  t.diagnostic(JSON.stringify({event:'bulk-promise-read-cleanup',root,removed,seedWriteReturnWasUndefined:seedWriteReturn===undefined,seedReceipt:seedReceipt&&{totals:seedReceipt.totals,sha256:seedReceipt.sha256},primaryError:primary?String(primary.message).slice(0,512):null,nativeOpenCount:nativeOpenCalls.length,nativeOpenArgs:nativeOpenCalls.map(row=>row.args),operationPromiseReturned,operationPromiseIdentity,handleOpened:!!handle,handleClosed,syncError:syncError?String(syncError.message).slice(0,512):null,asyncError:asyncError?String(asyncError.message).slice(0,512):null,lifecycle,preOperationSnapshot,postOperationSnapshot,preOperationPolicySnapshot,postOperationPolicySnapshot,cleanupSnapshot,resourceStateBeforeRestore,restoredReadHash,callbacksBeforeRestoredRead,callbacksAfterRestoredRead,policyCallbacks:callbackRows,cleanupErrors:cleanupErrors.map(error=>String(error.message).slice(0,512))}))
  if(removed)samples.push(resource('after-cleanup'));t.diagnostic(JSON.stringify({event:'bulk-promise-read-resources',samples}))
 }
 if(primary&&cleanupErrors.length)throw new AggregateError([primary,...cleanupErrors],'Bulk readonly-open operation and cleanup failed',{cause:primary})
 if(primary)throw primary
 if(cleanupErrors.length)throw new AggregateError(cleanupErrors,'Bulk readonly-open cleanup failed')
 assert.equal(removed,true)
 assert.equal(nativeOpenCalls.length,0,'Bulk readonly opens must be refused before the native Promise operation')
 assert.equal(operationPromiseReturned,false,'The refused readonly open must not return a Promise')
 assert.equal(handle,null,'A refused readonly open must not create a FileHandle')
 assert.equal(syncError?.message,'Bulk readonly promise opens are unsupported before native I/O')
 assert.equal(postOperationSnapshot?.failed,true)
 assert.equal(postOperationSnapshot?.openDescriptors,0);assert.equal(postOperationSnapshot?.openFileHandles,0);assert.equal(postOperationSnapshot?.pendingOperations,0)
 assert.equal(postOperationSnapshot?.mutationEvents,preOperationSnapshot?.mutationEvents)
 assert.equal(postOperationSnapshot?.eventSha256,preOperationSnapshot?.eventSha256)
 assert.deepEqual(postOperationPolicySnapshot,preOperationPolicySnapshot)
 assert.equal(restoredReadHash,hash(payload),'Restored ordinary read still sees the creator-owned payload')
 assert.equal(callbacksAfterRestoredRead,callbacksBeforeRestoredRead,'Restored ordinary reads must not invoke setup policy')
})
