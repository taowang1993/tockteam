import assert from 'node:assert/strict'
import fs, * as fsNamespace from 'node:fs'
import promises, * as promiseNamespace from 'node:fs/promises'
import { createHash, randomUUID } from 'node:crypto'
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
function errorDataFlags(error){
 const attempted=Object.getOwnPropertyDescriptor(error,'policyAttempted'),accepted=Object.getOwnPropertyDescriptor(error,'policyCallAccepted')
 return{policyAttempted:attempted?.value,policyCallAccepted:accepted?.value,policyAttemptedOwnData:!!attempted&&Object.hasOwn(attempted,'value'),policyCallAcceptedOwnData:!!accepted&&Object.hasOwn(accepted,'value')}
}

test('Bulk Policy Failure Leaves a Borrowed Descriptor with Its Caller',async t=>{
 const samples=[resource('before-fixture')],root=join(work,'tockteam-user-raycast-roster-'+randomUUID()+'.noindex'),path=join(root,'payload.bin'),payload=Buffer.alloc(1024**2,0x5a)
 const injectedError=new Error('injected borrowed-descriptor policy refusal')
 Object.defineProperty(injectedError,'policyAttempted',{value:true,enumerable:true,writable:true,configurable:true})
 Object.defineProperty(injectedError,'policyCallAccepted',{value:false,enumerable:true,writable:true,configurable:true})
 let created=false,owner=null,witness=null,callerFd,candidateReceiptBinding,cleanupReceipt,callbackRecord,callbackCount=0
 let writeError,writeReturned=false,writeReturn,postAttemptFstat,preAttemptSnapshot,postAttemptSnapshot,preAttemptPolicySnapshot,postAttemptPolicySnapshot,cleanupSnapshot
 let postCallerCloseProbe,restoredSnapshot,callerCloseCompleted=false,drained=false,restored=false,removed=false,primary
 const cleanupErrors=[],samplesLifecycle={rootCreated:false,callerOpened:false,preReceiptCaptured:false,preReceiptBound:false,writeAttempted:false,callbackEntered:false,injectedErrorThrown:false,fdImmediatelyProbed:false,callerCloseCompleted:false,drained:false,hooksRestored:false,removed:false}

 const applyBulkNoCache=(fd,dev,ino)=>{
  callbackCount++;samplesLifecycle.callbackEntered=true
  let stat
  try{stat=native.fstat(fd,{bigint:true})}catch(error){callbackRecord={fd,dev:String(dev),ino:String(ino),fstatErrorCode:error.code};samplesLifecycle.injectedErrorThrown=true;throw injectedError}
  callbackRecord={fd,devType:typeof dev,inoType:typeof ino,dev:String(dev),ino:String(ino),actualDev:String(stat.dev),actualIno:String(stat.ino),uid:String(stat.uid),expectedUid:String(process.getuid()),permissionBits:Number(stat.mode)&0o7777,nlink:String(stat.nlink),regular:stat.isFile(),size:String(stat.size)}
  samplesLifecycle.injectedErrorThrown=true
  throw injectedError
 }

 try{
  assert.throws(()=>native.lstat(root),{code:'ENOENT'});native.mkdir(root,{mode:0o700});created=true;owner=rootPin(root);samplesLifecycle.rootCreated=true
  assert.deepEqual(captureRosterFixture(root).totals,{files:0,directories:1,bytes:0,symlinks:0})
  const {installFixtureMutationWitness}=await import(pathToFileURL(modulePath).href)
  witness=installFixtureMutationWitness({root,rootIdentity:owner,ensureCurrent:()=>undefined,applyBulkNoCache})
  callerFd=fs.openSync(path,'wx',0o600);samplesLifecycle.callerOpened=true
  const before=native.fstat(callerFd,{bigint:true}),beforeIdentity=identity(before),beforeValid=before.isFile()&&before.uid===BigInt(process.getuid())&&(Number(before.mode)&0o7777)===0o600&&before.nlink===1n&&before.size===0n
  const candidateReceipt=captureRosterFixture(root)
  const after=native.fstat(callerFd,{bigint:true}),afterIdentity=identity(after),entry=candidateReceipt.entries.find(row=>row.path==='payload.bin')
  candidateReceiptBinding={entryPath:entry?.path??null,entryKind:entry?.kind??null,entryDev:entry?.dev??null,entryIno:entry?.ino??null,entryUid:entry?.uid??null,entryMode:entry?.mode??null,entryCtimeNs:entry?.ctimeNs??null,entryBytes:entry?.bytes??null,entrySha256:entry?.sha256??null,receiptOwner:candidateReceipt.owner,fdBefore:beforeIdentity,fdAfter:afterIdentity,entryMatchesFd:!!entry&&entry.dev===beforeIdentity.dev&&entry.ino===beforeIdentity.ino&&entry.uid===beforeIdentity.uid&&String(entry.mode)===beforeIdentity.mode&&entry.ctimeNs===beforeIdentity.ctimeNs&&entry.bytes===0&&entry.kind==='file',receiptMatchesRoot:candidateReceipt.root===root&&candidateReceipt.canonical===root&&candidateReceipt.owner.path===root&&candidateReceipt.owner.canonical===root&&candidateReceipt.owner.dev===String(owner.dev)&&candidateReceipt.owner.ino===String(owner.ino)&&candidateReceipt.owner.uid===String(owner.uid)&&Number(candidateReceipt.owner.mode)===owner.mode}
  assert.equal(beforeValid,true);assert.deepEqual(afterIdentity,beforeIdentity);assert.equal(candidateReceiptBinding.entryMatchesFd,true);assert.equal(candidateReceiptBinding.receiptMatchesRoot,true)
  assert.deepEqual(candidateReceipt.totals,{files:1,directories:1,bytes:0,symlinks:0});assert.equal(entry.sha256,hash(Buffer.alloc(0)))
  cleanupReceipt=candidateReceipt;samplesLifecycle.preReceiptCaptured=true;samplesLifecycle.preReceiptBound=true
  preAttemptSnapshot=witness.snapshot();preAttemptPolicySnapshot=witness.policySnapshot();samplesLifecycle.writeAttempted=true
  try{writeReturn=fs.writeFileSync(callerFd,payload);writeReturned=true}
  catch(error){writeError=error}
  const afterAttempt=native.fstat(callerFd,{bigint:true})
  postAttemptFstat={fd:callerFd,...identity(afterAttempt),open:true,nlink:String(afterAttempt.nlink),regular:afterAttempt.isFile()}
  postAttemptSnapshot=witness.snapshot();postAttemptPolicySnapshot=witness.policySnapshot();samplesLifecycle.fdImmediatelyProbed=true
 }catch(error){primary=error}
 finally{
  if(callerFd!==undefined&&!callerCloseCompleted){
   try{
    fs.closeSync(callerFd);callerCloseCompleted=true;samplesLifecycle.callerCloseCompleted=true
    try{native.fstat(callerFd,{bigint:true});postCallerCloseProbe={open:true}}catch(error){postCallerCloseProbe={open:false,code:error.code}}
    assert.deepEqual(postCallerCloseProbe,{open:false,code:'EBADF'})
   }catch(error){cleanupErrors.push(error)}
  }
  if(witness){
   try{await witness.drain();drained=true;samplesLifecycle.drained=true}catch(error){cleanupErrors.push(error)}
   try{
    const state=witness.snapshot();cleanupSnapshot=state
    if(state.openDescriptors===0&&state.openFileHandles===0&&state.pendingOperations===0){restored=witness.restore()===true;if(restored){globalsRestored();restoredSnapshot=witness.snapshot();samplesLifecycle.hooksRestored=true}}
   }catch(error){cleanupErrors.push(error)}
  }
  if(created&&owner&&cleanupReceipt&&callerCloseCompleted&&postCallerCloseProbe?.code==='EBADF'&&cleanupErrors.length===0&&drained&&restored&&cleanupSnapshot&&cleanupSnapshot.openDescriptors===0&&cleanupSnapshot.openFileHandles===0&&cleanupSnapshot.pendingOperations===0){
   try{assert.deepEqual(rootPin(root),owner);const result=removeRosterFixture(root,cleanupReceipt);assert.equal(result.removed,true);assert.throws(()=>native.lstat(root),{code:'ENOENT'});removed=true;samplesLifecycle.removed=true}catch(error){cleanupErrors.push(error)}
  }
  t.diagnostic(JSON.stringify({event:'bulk-borrowed-descriptor-failure-cleanup',root,callerFd:callerFd??null,callbackCount,callbackRecord,writeReturned,writeReturnWasUndefined:writeReturn===undefined,writeError:writeError?String(writeError.message).slice(0,512):null,writeErrorIsInjected:writeError===injectedError,injectedErrorDataFlags:errorDataFlags(injectedError),candidateReceiptBinding,postAttemptFstat,preAttemptSnapshot,postAttemptSnapshot,preAttemptPolicySnapshot,postAttemptPolicySnapshot,cleanupSnapshot,restoredSnapshot,postCallerCloseProbe,primaryError:primary?String(primary.message).slice(0,512):null,callerCloseCompleted,drained,restored,removed,lifecycle:samplesLifecycle,cleanupErrors:cleanupErrors.map(error=>String(error.message).slice(0,512))}))
  if(removed)samples.push(resource('after-cleanup'));t.diagnostic(JSON.stringify({event:'bulk-borrowed-descriptor-resources',samples}))
 }
 if(primary&&cleanupErrors.length)throw new AggregateError([primary,...cleanupErrors],'Borrowed-descriptor setup and cleanup failed',{cause:primary})
 if(primary)throw primary
 if(cleanupErrors.length)throw new AggregateError(cleanupErrors,'Borrowed-descriptor cleanup failed')
 assert.equal(removed,true)
 assert.strictEqual(writeError,injectedError,'The policy Error must retain its identity')
 assert.equal(writeReturned,false)
 assert.equal(callbackCount,1)
 assert.equal(callbackRecord?.fd,callerFd)
 assert.equal(callbackRecord?.size,'0');assert.equal(callbackRecord?.devType,'bigint');assert.equal(callbackRecord?.inoType,'bigint')
 assert.equal(callbackRecord?.dev,callbackRecord?.actualDev);assert.equal(callbackRecord?.ino,callbackRecord?.actualIno)
 assert.equal(callbackRecord?.uid,String(process.getuid()))
 assert.equal(callbackRecord?.permissionBits,0o600);assert.equal(callbackRecord?.nlink,'1');assert.equal(callbackRecord?.regular,true)
 assert.equal(postAttemptFstat?.open,true);assert.equal(postAttemptFstat?.size,'0');assert.equal(postAttemptFstat?.dev,candidateReceiptBinding?.fdBefore.dev);assert.equal(postAttemptFstat?.ino,candidateReceiptBinding?.fdBefore.ino)
 assert.deepEqual(Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(key=>[key,postAttemptFstat?.[key]])),candidateReceiptBinding?.fdBefore)
 assert.equal(postAttemptFstat?.uid,String(process.getuid()));assert.equal(Number(postAttemptFstat?.mode)&0o7777,0o600);assert.equal(postAttemptFstat?.nlink,'1');assert.equal(postAttemptFstat?.regular,true)
 assert.equal(postAttemptSnapshot?.failed,true)
 assert.equal(postAttemptSnapshot?.openDescriptors,1);assert.equal(postAttemptSnapshot?.openFileHandles,0);assert.equal(postAttemptSnapshot?.pendingOperations,0)
 assert.equal(cleanupSnapshot?.failed,true);assert.equal(cleanupSnapshot?.openDescriptors,0);assert.equal(cleanupSnapshot?.openFileHandles,0);assert.equal(cleanupSnapshot?.pendingOperations,0)
 assert.deepEqual(Object.keys(postAttemptSnapshot).sort(),['createdDirectories','createdFiles','eventSha256','failed','installed','liveBytes','liveDirectories','liveFiles','mutationEvents','openDescriptors','openFileHandles','pendingOperations','removedDirectories','removedFiles','restored','trackedEntries'].sort())
 assert.equal(postAttemptSnapshot?.mutationEvents,preAttemptSnapshot?.mutationEvents)
 assert.equal(postAttemptSnapshot?.eventSha256,preAttemptSnapshot?.eventSha256)
 assert.deepEqual(postAttemptPolicySnapshot,{enabled:true,thresholdBytes:1024**2,attempts:1,returnedUndefined:0,errors:1,unknownOutcomes:0,eventSha256:postAttemptPolicySnapshot?.eventSha256})
 assert.notEqual(postAttemptPolicySnapshot?.eventSha256,preAttemptPolicySnapshot?.eventSha256)
 assert.deepEqual(candidateReceiptBinding&&{entryKind:candidateReceiptBinding.entryKind,entryBytes:candidateReceiptBinding.entryBytes,entrySha256:candidateReceiptBinding.entrySha256,entryMatchesFd:candidateReceiptBinding.entryMatchesFd,receiptMatchesRoot:candidateReceiptBinding.receiptMatchesRoot},{entryKind:'file',entryBytes:0,entrySha256:hash(Buffer.alloc(0)),entryMatchesFd:true,receiptMatchesRoot:true})
 assert.equal(callerCloseCompleted,true);assert.equal(drained,true);assert.equal(restored,true)
 assert.deepEqual(postCallerCloseProbe,{open:false,code:'EBADF'})
 assert.equal(restoredSnapshot?.failed,true);assert.equal(restoredSnapshot?.restored,true);assert.equal(restoredSnapshot?.openDescriptors,0);assert.equal(restoredSnapshot?.openFileHandles,0);assert.equal(restoredSnapshot?.pendingOperations,0)
 for(const snapshot of [cleanupSnapshot,restoredSnapshot]){assert.equal(snapshot.mutationEvents,preAttemptSnapshot.mutationEvents);assert.equal(snapshot.eventSha256,preAttemptSnapshot.eventSha256)}
 assert.deepEqual(errorDataFlags(injectedError),{policyAttempted:true,policyCallAccepted:false,policyAttemptedOwnData:true,policyCallAcceptedOwnData:true})
})
