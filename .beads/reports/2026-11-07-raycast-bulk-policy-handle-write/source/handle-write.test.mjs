import assert from 'node:assert/strict'
import fs, * as fsNamespace from 'node:fs'
import promises, * as promiseNamespace from 'node:fs/promises'
import { createHash, randomUUID } from 'node:crypto'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { freemem, totalmem } from 'node:os'
import { test } from 'node:test'
import { types } from 'node:util'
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
const ordinaryPromise=value=>types.isPromise(value)&&Object.getPrototypeOf(value)===Promise.prototype
const originalSyncDescriptors=Object.fromEntries(syncNames.map(name=>[name,Object.getOwnPropertyDescriptor(fs,name)]))
const originalPromiseDescriptors=Object.fromEntries(promiseNames.map(name=>[name,Object.getOwnPropertyDescriptor(promises,name)]))
const native=Object.freeze({mkdir:fs.mkdirSync,lstat:fs.lstatSync,realpath:fs.realpathSync,open:fs.openSync,fstat:fs.fstatSync,readFile:fs.readFileSync,statfs:fs.statfsSync})
const identity=stat=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(key=>[key,String(stat[key])]))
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

test('Bulk FileHandle Writes Are Refused Before Native Promise I/O',async t=>{
 const samples=[resource('before-fixture')],root=join(work,'tockteam-user-raycast-roster-'+randomUUID()+'.noindex'),path=join(root,'payload.bin'),payload=Buffer.alloc(1024**2,0x5a),policyCalls=[]
 let created=false,owner=null,witness=null,handle=null,callerFd,preReceipt,receipt,receiptBinding
 let writePromise,writePromiseReturned=false,writePromiseNativeShape=false,writePromiseFulfilled=false,syncError,asyncError,postWriteFstat,preWriteSnapshot,postWriteSnapshot,preWritePolicySnapshot,postWritePolicySnapshot,cleanupSnapshot
 let handleCloseCompleted=false,handleFdRetired=false,drained=false,restored=false,removed=false,primary
 const cleanupErrors=[],lifecycle={rootCreated:false,handleOpened:false,preReceiptCaptured:false,preReceiptBound:false,writeAttempted:false,writePromiseReturned:false,writePromiseFulfilled:false,synchronousRefusal:false,postAttemptFdProbed:false,handleCloseCompleted:false,handleFdRetired:false,drained:false,hooksRestored:false,removed:false}

 const applyBulkNoCache=(fd,dev,ino)=>{
  if(policyCalls.length<64){
   let stat
   try{stat=native.fstat(fd,{bigint:true})}catch(error){policyCalls.push({fd,dev:String(dev),ino:String(ino),fdOpen:false,errorCode:error.code});return undefined}
   policyCalls.push({fd,dev:String(dev),ino:String(ino),actualDev:String(stat.dev),actualIno:String(stat.ino),uid:String(stat.uid),expectedUid:String(process.getuid()),permissionBits:Number(stat.mode)&0o7777,nlink:String(stat.nlink),regular:stat.isFile(),size:String(stat.size)})
  }
  return undefined
 }

 try{
  assert.throws(()=>native.lstat(root),{code:'ENOENT'});native.mkdir(root,{mode:0o700});created=true;owner=rootPin(root);lifecycle.rootCreated=true
  assert.deepEqual(captureRosterFixture(root).totals,{files:0,directories:1,bytes:0,symlinks:0})
  const {installFixtureMutationWitness}=await import(pathToFileURL(modulePath).href)
  witness=installFixtureMutationWitness({root,rootIdentity:owner,ensureCurrent:()=>undefined,applyBulkNoCache})
  const openPromise=promises.open(path,'wx',0o600)
  assert.ok(ordinaryPromise(openPromise),'Require an ordinary native FileHandle-open Promise')
  handle=await openPromise;lifecycle.handleOpened=true
  await witness.drain()
  callerFd=handle.fd
  const before=native.fstat(callerFd,{bigint:true}),beforeIdentity=identity(before),beforeValid=before.isFile()&&before.uid===BigInt(process.getuid())&&(Number(before.mode)&0o7777)===0o600&&before.nlink===1n&&before.size===0n
  const candidateReceipt=captureRosterFixture(root)
  const after=native.fstat(callerFd,{bigint:true}),afterIdentity=identity(after),entry=candidateReceipt.entries.find(row=>row.path==='payload.bin')
  receiptBinding={entryPath:entry?.path??null,entryKind:entry?.kind??null,entryDev:entry?.dev??null,entryIno:entry?.ino??null,entryUid:entry?.uid??null,entryMode:entry?.mode??null,entryCtimeNs:entry?.ctimeNs??null,entryBytes:entry?.bytes??null,entrySha256:entry?.sha256??null,receiptOwner:candidateReceipt.owner,fd:callerFd,fdBefore:beforeIdentity,fdAfter:afterIdentity,entryMatchesFd:!!entry&&entry.kind==='file'&&entry.path==='payload.bin'&&entry.dev===beforeIdentity.dev&&entry.ino===beforeIdentity.ino&&entry.uid===beforeIdentity.uid&&String(entry.mode)===beforeIdentity.mode&&entry.ctimeNs===beforeIdentity.ctimeNs&&entry.bytes===0&&entry.sha256===hash(Buffer.alloc(0)),receiptMatchesRoot:candidateReceipt.root===root&&candidateReceipt.canonical===root&&candidateReceipt.owner.path===root&&candidateReceipt.owner.canonical===root&&candidateReceipt.owner.dev===String(owner.dev)&&candidateReceipt.owner.ino===String(owner.ino)&&candidateReceipt.owner.uid===String(owner.uid)&&Number(candidateReceipt.owner.mode)===owner.mode}
  assert.equal(beforeValid,true);assert.deepEqual(afterIdentity,beforeIdentity);assert.equal(receiptBinding.entryMatchesFd,true);assert.equal(receiptBinding.receiptMatchesRoot,true)
  assert.deepEqual(candidateReceipt.totals,{files:1,directories:1,bytes:0,symlinks:0})
  preReceipt=candidateReceipt;receipt=preReceipt;lifecycle.preReceiptCaptured=true;lifecycle.preReceiptBound=true
  preWriteSnapshot=witness.snapshot();preWritePolicySnapshot=witness.policySnapshot();lifecycle.writeAttempted=true
  try{
   writePromise=handle.writeFile(payload);writePromiseReturned=true;lifecycle.writePromiseReturned=true
   writePromiseNativeShape=ordinaryPromise(writePromise)
   assert.equal(writePromiseNativeShape,true,'Require an ordinary native FileHandle-write Promise')
   await writePromise;writePromiseFulfilled=true;lifecycle.writePromiseFulfilled=true
   await witness.drain()
  }catch(error){if(writePromiseReturned)asyncError=error;else{syncError=error;lifecycle.synchronousRefusal=true}}
  const afterAttempt=native.fstat(callerFd,{bigint:true})
  postWriteFstat={fd:callerFd,...identity(afterAttempt),open:true,nlink:String(afterAttempt.nlink),regular:afterAttempt.isFile(),handleFd:handle.fd}
  postWriteSnapshot=witness.snapshot();postWritePolicySnapshot=witness.policySnapshot();lifecycle.postAttemptFdProbed=true
 }catch(error){primary=error}
 finally{
  if(handle&&!handleCloseCompleted){
   try{const closePromise=handle.close();assert.ok(ordinaryPromise(closePromise),'Require an ordinary native FileHandle-close Promise');await closePromise;handleCloseCompleted=true;lifecycle.handleCloseCompleted=true;handleFdRetired=handle.fd===-1;lifecycle.handleFdRetired=handleFdRetired}catch(error){cleanupErrors.push(error)}
  }
  if(witness){
   try{await witness.drain();drained=true;lifecycle.drained=true}catch(error){cleanupErrors.push(error)}
   try{
    const state=witness.snapshot();cleanupSnapshot=state
    if(!state.failed&&writePromiseFulfilled){
     assert.equal(state.openDescriptors,0);assert.equal(state.openFileHandles,0);assert.equal(state.pendingOperations,0)
     receipt=witness.fixtureIO.captureRosterFixture(root)
     const entry=receipt.entries.find(row=>row.path==='payload.bin')
     receiptBinding={...(receiptBinding??{}),postWriteReceipt:{totals:receipt.totals,entryBytes:entry?.bytes??null,entrySha256:entry?.sha256??null,entryMode:entry?.mode??null}}
     assert.deepEqual(receipt.totals,{files:1,directories:1,bytes:payload.length,symlinks:0})
     assert.equal(entry?.sha256,hash(payload));assert.equal(Number(entry?.mode)&0o777,0o600)
     const sealed=witness.sealAndRestore(receipt);assert.strictEqual(sealed.fixtureSnapshot,receipt);assert.equal(sealed.witness.failed,false)
    }
    const settled=witness.snapshot()
    if(settled.openDescriptors===0&&settled.openFileHandles===0&&settled.pendingOperations===0){restored=witness.restore()===true;if(restored){globalsRestored();lifecycle.hooksRestored=true;cleanupSnapshot=witness.snapshot()}}
   }catch(error){cleanupErrors.push(error)}
  }
  if(created&&owner&&receipt&&cleanupErrors.length===0&&handleCloseCompleted&&handleFdRetired&&drained&&restored&&cleanupSnapshot&&cleanupSnapshot.openDescriptors===0&&cleanupSnapshot.openFileHandles===0&&cleanupSnapshot.pendingOperations===0){
   try{assert.deepEqual(rootPin(root),owner);const result=removeRosterFixture(root,receipt);assert.equal(result.removed,true);assert.throws(()=>native.lstat(root),{code:'ENOENT'});removed=true;lifecycle.removed=true}catch(error){cleanupErrors.push(error)}
  }
  t.diagnostic(JSON.stringify({event:'bulk-filehandle-write-cleanup',root,callerFd:callerFd??null,receiptBinding,usedPreOperationReceipt:!!preReceipt&&receipt===preReceipt,primaryError:primary?String(primary.message).slice(0,512):null,writePromiseReturned,writePromiseNativeShape,writePromiseFulfilled,syncError:syncError?String(syncError.message).slice(0,512):null,asyncError:asyncError?String(asyncError.message).slice(0,512):null,postWriteFstat,preWriteSnapshot,postWriteSnapshot,preWritePolicySnapshot,postWritePolicySnapshot,cleanupSnapshot,policyCalls,handleCloseCompleted,handleFdRetired,drained,restored,removed,lifecycle,cleanupErrors:cleanupErrors.map(error=>String(error.message).slice(0,512))}))
  if(removed)samples.push(resource('after-cleanup'));t.diagnostic(JSON.stringify({event:'bulk-filehandle-write-resources',samples}))
 }
 if(primary&&cleanupErrors.length)throw new AggregateError([primary,...cleanupErrors],'FileHandle write setup and cleanup failed',{cause:primary})
 if(primary)throw primary
 if(cleanupErrors.length)throw new AggregateError(cleanupErrors,'FileHandle write cleanup failed')
 assert.equal(removed,true)
 assert.equal(writePromiseReturned,false,'Bulk FileHandle writes must be refused before native Promise I/O')
 assert.equal(syncError?.message,'Bulk FileHandle writes are unsupported before native I/O')
 assert.equal(writePromiseFulfilled,false)
 assert.equal(postWriteSnapshot?.failed,true)
 assert.equal(postWriteSnapshot?.pendingOperations,0);assert.equal(postWriteSnapshot?.openFileHandles,1)
 assert.equal(postWriteFstat?.open,true);assert.equal(postWriteFstat?.size,'0');assert.equal(postWriteFstat?.fd,receiptBinding?.fd);assert.equal(postWriteFstat?.handleFd,receiptBinding?.fd)
 assert.deepEqual(Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(key=>[key,postWriteFstat?.[key]])),receiptBinding?.fdBefore)
 assert.deepEqual(postWritePolicySnapshot,preWritePolicySnapshot)
 assert.equal(handleCloseCompleted,true);assert.equal(handleFdRetired,true)
 assert.strictEqual(receipt,preReceipt,'The failed witness must use the pre-operation creator receipt')
 assert.equal(cleanupSnapshot?.failed,true);assert.equal(cleanupSnapshot?.openDescriptors,0);assert.equal(cleanupSnapshot?.openFileHandles,0);assert.equal(cleanupSnapshot?.pendingOperations,0)
 assert.equal(postWriteSnapshot?.mutationEvents,preWriteSnapshot?.mutationEvents);assert.equal(postWriteSnapshot?.eventSha256,preWriteSnapshot?.eventSha256)
})
