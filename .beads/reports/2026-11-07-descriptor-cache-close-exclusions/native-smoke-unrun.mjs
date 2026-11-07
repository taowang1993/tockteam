import assert from 'node:assert/strict'
import fs, * as fsNamespace from 'node:fs'
import promises, * as promiseNamespace from 'node:fs/promises'
import { createHash, randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { freemem, totalmem } from 'node:os'
import { test } from 'node:test'
import { checkedFile, directoryPin } from './saved-menu-snapshot-custody-prepare.mjs'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const repo='/Users/taowang/projects/tockteam',work=dirname(fileURLToPath(import.meta.url))
assert.equal(process.execPath,join(repo,'.stage/node-runtime/bin/node'))
assert.equal(process.version,'v24.20.0')
assert.equal(process.versions.modules,'137')
assert.equal(process.platform,'darwin')
assert.equal(process.arch,'arm64')
assert.equal(process.env.NODE_OPTIONS,undefined)
assert.equal(process.env.TOCKTEAM_BULK_WITNESS_TARGET,'prototype')
const modulePath=join(work,'saved-menu-fixture-mutation-witness-bulk-policy.mjs')
const adapterPath=join(work,'descriptor-cache-adapter-runtime-01','adapter.node')
const adapterLength=51536,adapterSha256='ed4457ed0e82d10a511e2a751c1f8bb9aa3d25e3056de62d2c688405b0d56cc4'
const syncNames=['mkdirSync','chmodSync','openSync','fchmodSync','writeFileSync','fsyncSync','closeSync','renameSync','unlinkSync','rmdirSync','rmSync','readSync']
const promiseNames=['mkdir','open','rename','chmod','rm']
const originalSyncDescriptors=Object.fromEntries(syncNames.map(name=>[name,Object.getOwnPropertyDescriptor(fs,name)]))
const originalPromiseDescriptors=Object.fromEntries(promiseNames.map(name=>[name,Object.getOwnPropertyDescriptor(promises,name)]))
const native=Object.freeze({mkdir:fs.mkdirSync,lstat:fs.lstatSync,realpath:fs.realpathSync,open:fs.openSync,fstat:fs.fstatSync,read:fs.readSync,readFile:fs.readFileSync,close:fs.closeSync,statfs:fs.statfsSync})
const identity=stat=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(key=>[key,String(stat[key])]))
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
function resource(phase){const disk=native.statfs(work,{bigint:true}),value={phase,total:totalmem(),free:freemem(),available:process.availableMemory(),constraint:process.constrainedMemory(),rss:process.memoryUsage.rss(),disk:Number(disk.bavail*disk.bsize)};value.pass=value.total>=8*1024**3&&value.free>=512*1024**2&&value.available>=4*1024**3&&(value.constraint===0||value.constraint>=4*1024**3)&&value.rss<=2*1024**3&&value.disk>=12*1024**3;assert.ok(value.pass,'Unchanged resource floor refused '+phase);return value}
function rootPin(root){const stat=native.lstat(root);assert.ok(stat.isDirectory()&&!stat.isSymbolicLink());assert.equal(stat.uid,process.getuid());assert.equal(stat.mode&0o777,0o700);assert.equal(native.realpath(root),root);return{path:root,dev:stat.dev,ino:stat.ino,uid:stat.uid,mode:stat.mode}}
function globalsRestored(){for(const name of syncNames){const descriptor=originalSyncDescriptors[name];assert.deepEqual(Object.getOwnPropertyDescriptor(fs,name),descriptor);assert.strictEqual(fsNamespace[name],descriptor.value)}for(const name of promiseNames){const descriptor=originalPromiseDescriptors[name];assert.deepEqual(Object.getOwnPropertyDescriptor(promises,name),descriptor);assert.strictEqual(promiseNamespace[name],descriptor.value)}}
const diagnostic=value=>JSON.stringify(value,(_key,item)=>typeof item==='bigint'?item.toString():item)

// The test authenticates the existing artifact before its runtime-only require.
test('Native Bulk Policy Smoke Preserves Creator-Bound Read Lifetimes',async t=>{
 const samples=[resource('before-fixture')],root=join(work,'tockteam-user-raycast-roster-'+randomUUID()+'.noindex'),path=join(root,'payload.bin'),payload=Buffer.alloc(1024**2,0x5a)
 let created=false,owner=null,witness=null,adapter=null,receipt=null,initialReceipt=null,candidateReceipt=null,primary=null,writerError=null,writerReturned=false,writeReturn
 let callerFd,callerClosed=false,callbackCount=0,callbackRecords=[],preWriterSnapshot=null,postWriterSnapshot=null,prePolicy=null,postPolicy=null,readonlyBefore=null,readonlyAfter=null,postCaptureSnapshot=null,postCapturePolicy=null,cleanupSnapshot=null,drained=false,restored=false,sealed=false,removed=false,restoredBytesMatch=false,artifactPin=null
 const cleanupErrors=[],lifecycle={rootCreated:false,artifactAuthenticated:false,adapterLoaded:false,writerAttempted:false,emptyReceiptCaptured:false,emptyReceiptBound:false,writerReturned:false,explicitReadonlyOpened:false,explicitReadonlyRead:false,explicitReadonlyClosed:false,finalReceiptCaptured:false,sealed:false,restoredReadVerified:false,drained:false,hooksRestored:false,removed:false}
 try{
  assert.equal(process.getuid(),501,'Require the fixed adapter owner account')
  const adapterDirectory=directoryPin(dirname(adapterPath)),artifact=checkedFile(adapterPath,65536);assert.equal(artifact.bytes,adapterLength);assert.equal(artifact.sha256,adapterSha256)
  assert.deepEqual(artifact.identity,{dev:'16777234',ino:'525622002',uid:'501',mode:'33216',size:'51536',mtimeNs:'1794004686857427807',ctimeNs:'1794004686857427807'})
  artifactPin={path:adapterPath,bytes:artifact.bytes,sha256:artifact.sha256,identity:artifact.identity,directory:adapterDirectory};lifecycle.artifactAuthenticated=true
  const required=createRequire(import.meta.url)(adapterPath)
  assert.ok(required&&typeof required==='object');const exportDescriptor=Object.getOwnPropertyDescriptor(required,'applyNoCache')
  assert.ok(exportDescriptor&&Object.hasOwn(exportDescriptor,'value')&&typeof exportDescriptor.value==='function');assert.strictEqual(Object.getPrototypeOf(exportDescriptor.value),Function.prototype)
  assert.equal(Object.getPrototypeOf(required),Object.prototype);adapter=required;lifecycle.adapterLoaded=true;const loadedArtifact=checkedFile(adapterPath,65536);assert.equal(loadedArtifact.sha256,adapterSha256);assert.deepEqual(loadedArtifact.identity,artifact.identity);assert.deepEqual(directoryPin(dirname(adapterPath)),adapterDirectory)
  const {installFixtureMutationWitness}=await import(pathToFileURL(modulePath).href)
  assert.throws(()=>native.lstat(root),{code:'ENOENT'});native.mkdir(root,{mode:0o700});created=true;owner=rootPin(root);lifecycle.rootCreated=true;initialReceipt=captureRosterFixture(root);assert.deepEqual(initialReceipt.totals,{files:0,directories:1,bytes:0,symlinks:0})
  let afterRestoreState=null
  const applyBulkNoCache=function(fd,dev,ino){
   assert.ok(callbackCount<16,'Bound native callback records exceeded');callbackCount++
   assert.equal(typeof fd,'number');assert.ok(Number.isInteger(fd)&&fd>=0);assert.equal(typeof dev,'bigint');assert.equal(typeof ino,'bigint')
   const before=native.fstat(fd,{bigint:true}),beforeIdentity=identity(before),row={index:callbackCount,fd,dev:String(dev),ino:String(ino),before:beforeIdentity,regular:before.isFile(),uid:String(before.uid),permissionBits:Number(before.mode)&0o7777,nlink:String(before.nlink),sameDev:before.dev===dev,sameIno:before.ino===ino,adapterCalled:false,adapterReturnedUndefined:false,after:null,errorType:null,errorMessage:null}
   assert.equal(before.isFile(),true);assert.equal(before.uid,BigInt(process.getuid()));assert.equal(Number(before.mode)&0o7777,0o600);assert.equal(before.nlink,1n);assert.equal(before.dev,dev);assert.equal(before.ino,ino)
   if(callbackCount===1){
    assert.equal(before.size,0n,'First policy callback must precede the data write')
    const beforeSnapshot=witness.snapshot(),candidate=captureRosterFixture(root),entry=candidate.entries.find(value=>value.path==='payload.bin'),afterReceipt=native.fstat(fd,{bigint:true})
    assert.deepEqual(candidate.totals,{files:1,directories:1,bytes:0,symlinks:0});assert.equal(candidate.root,root);assert.equal(candidate.canonical,root);assert.equal(candidate.owner.path,root);assert.equal(candidate.owner.canonical,root);for(const key of ['dev','ino','uid'])assert.equal(candidate.owner[key],String(owner[key]));assert.equal(Number(candidate.owner.mode),owner.mode)
    assert.ok(entry&&entry.kind==='file');for(const key of ['dev','ino','uid'])assert.equal(String(entry[key]),String(before[key]));assert.equal(entry.mode,Number(before.mode));assert.equal(entry.ctimeNs,String(before.ctimeNs));assert.equal(entry.bytes,0);assert.equal(entry.sha256,hash(Buffer.alloc(0)))
    for(const key of ['dev','ino','uid','mode','size','mtimeNs','ctimeNs'])assert.equal(afterReceipt[key],before[key],'Raw candidate receipt must preserve the held descriptor metadata')
    const afterSnapshot=witness.snapshot();assert.equal(afterSnapshot.mutationEvents,beforeSnapshot.mutationEvents);assert.equal(afterSnapshot.eventSha256,beforeSnapshot.eventSha256)
    row.emptyReceipt={root:candidate.root,canonical:candidate.canonical,totals:candidate.totals,sha256:candidate.sha256,entry:{path:entry.path,dev:entry.dev,ino:entry.ino,uid:entry.uid,mode:entry.mode,ctimeNs:entry.ctimeNs,bytes:entry.bytes,sha256:entry.sha256},fdBefore:beforeIdentity,fdAfter:identity(afterReceipt),epochStable:true}
    candidateReceipt=candidate;lifecycle.emptyReceiptCaptured=true;lifecycle.emptyReceiptBound=true
   }
   try{
    row.adapterCalled=true;const result=Reflect.apply(adapter.applyNoCache,adapter,[fd,dev,ino]);assert.equal(result,undefined);row.adapterReturnedUndefined=true
   }catch(error){row.errorType=error?.name??typeof error;row.errorMessage=String(error?.message??error).slice(0,240);row.errorIdentity=error;callbackRecords.push(row);throw error}
   const after=native.fstat(fd,{bigint:true});row.after=identity(after)
   for(const key of ['dev','ino','uid','mode','size','mtimeNs','ctimeNs'])assert.equal(after[key],before[key],'Native callback changed descriptor metadata')
   callbackRecords.push(row);return undefined
  }
  witness=installFixtureMutationWitness({root,rootIdentity:owner,ensureCurrent:()=>undefined,applyBulkNoCache})
  preWriterSnapshot=witness.snapshot();prePolicy=witness.policySnapshot();lifecycle.writerAttempted=true
  try{writeReturn=witness.fixtureIO.writeFileSync(path,payload,{flag:'wx',mode:0o600});writerReturned=true;lifecycle.writerReturned=true}catch(error){writerError=error}
  postWriterSnapshot=witness.snapshot();postPolicy=witness.policySnapshot()
  if(writerError)throw writerError;assert.equal(writerReturned,true);assert.equal(writeReturn,undefined);assert.equal(callbackCount,2);assert.deepEqual(callbackRecords.map(row=>row.before.size),['0','1048576'])
  assert.deepEqual(Object.keys(postWriterSnapshot).sort(),['createdDirectories','createdFiles','eventSha256','failed','installed','liveBytes','liveDirectories','liveFiles','mutationEvents','openDescriptors','openFileHandles','pendingOperations','removedDirectories','removedFiles','restored','trackedEntries'].sort());assert.equal(postWriterSnapshot.failed,false);assert.equal(postWriterSnapshot.openDescriptors,0);assert.equal(postWriterSnapshot.openFileHandles,0);assert.equal(postWriterSnapshot.pendingOperations,0)
  assert.equal(postWriterSnapshot.mutationEvents-preWriterSnapshot.mutationEvents,2);assert.notEqual(postWriterSnapshot.eventSha256,preWriterSnapshot.eventSha256)
  assert.equal(postPolicy.attempts-prePolicy.attempts,2);assert.equal(postPolicy.returnedUndefined-prePolicy.returnedUndefined,2);assert.equal(postPolicy.errors-prePolicy.errors,0);assert.equal(postPolicy.unknownOutcomes-prePolicy.unknownOutcomes,0)

  readonlyBefore=witness.snapshot();const priorEpoch=readonlyBefore.mutationEvents,priorDigest=readonlyBefore.eventSha256
  callerFd=fs.openSync(path,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK);lifecycle.explicitReadonlyOpened=true
  const held=native.fstat(callerFd,{bigint:true}),heldIdentity=identity(held);assert.ok(held.isFile());assert.equal(held.uid,BigInt(process.getuid()));assert.equal(Number(held.mode)&0o7777,0o600);assert.equal(held.nlink,1n);assert.equal(held.size,BigInt(payload.length))
  const digest=createHash('sha256'),buffer=Buffer.alloc(65536);let total=0
  while(true){const count=fs.readSync(callerFd,buffer,0,buffer.length,null);if(count===0)break;total+=count;assert.ok(total<=payload.length);digest.update(buffer.subarray(0,count))}
  assert.equal(total,payload.length);assert.equal(digest.digest('hex'),hash(payload));assert.deepEqual(identity(native.fstat(callerFd,{bigint:true})),heldIdentity);lifecycle.explicitReadonlyRead=true
  readonlyAfter=witness.snapshot();assert.equal(readonlyAfter.mutationEvents,priorEpoch);assert.equal(readonlyAfter.eventSha256,priorDigest)
  fs.closeSync(callerFd);callerClosed=true;lifecycle.explicitReadonlyClosed=true
  try{native.fstat(callerFd,{bigint:true});assert.fail('Explicit read descriptor remained open')}catch(error){assert.equal(error.code,'EBADF')}
  const afterClose=witness.snapshot();assert.equal(afterClose.openDescriptors,0);assert.equal(afterClose.openFileHandles,0);assert.equal(afterClose.pendingOperations,0);assert.equal(afterClose.mutationEvents,priorEpoch);assert.equal(afterClose.eventSha256,priorDigest)
  assert.equal(callbackCount,3)

  const beforeCapture=witness.snapshot();receipt=witness.fixtureIO.captureRosterFixture(root);postCaptureSnapshot=witness.snapshot();postCapturePolicy=witness.policySnapshot();lifecycle.finalReceiptCaptured=true
  const entry=receipt.entries.find(row=>row.path==='payload.bin')
  assert.deepEqual(receipt.totals,{files:1,directories:1,bytes:payload.length,symlinks:0});assert.equal(entry?.sha256,hash(payload));assert.equal(Number(entry?.mode)&0o7777,0o600)
  assert.equal(postCaptureSnapshot.mutationEvents,beforeCapture.mutationEvents);assert.equal(postCaptureSnapshot.eventSha256,beforeCapture.eventSha256)
  assert.equal(callbackCount,4);assert.equal(postCapturePolicy.attempts-prePolicy.attempts,4);assert.equal(postCapturePolicy.returnedUndefined-prePolicy.returnedUndefined,4);assert.equal(postCapturePolicy.errors-prePolicy.errors,0);assert.equal(postCapturePolicy.unknownOutcomes-prePolicy.unknownOutcomes,0)
  assert.deepEqual(postCapturePolicy,{...prePolicy,attempts:4,returnedUndefined:4,errors:0,unknownOutcomes:0,eventSha256:postCapturePolicy.eventSha256})
  assert.equal(postCaptureSnapshot.failed,false);assert.equal(postCaptureSnapshot.openDescriptors,0);assert.equal(postCaptureSnapshot.openFileHandles,0);assert.equal(postCaptureSnapshot.pendingOperations,0)
  await witness.drain();drained=true;lifecycle.drained=true
  const sealedResult=witness.sealAndRestore(receipt);assert.strictEqual(sealedResult.fixtureSnapshot,receipt);assert.equal(sealedResult.witness.failed,false);assert.equal(sealedResult.witness.restored,true);sealed=true;lifecycle.sealed=true
  globalsRestored();restored=true;lifecycle.hooksRestored=true;afterRestoreState=witness.snapshot();cleanupSnapshot=afterRestoreState
  assert.equal(afterRestoreState.failed,false);assert.equal(afterRestoreState.restored,true);assert.equal(afterRestoreState.openDescriptors,0);assert.equal(afterRestoreState.openFileHandles,0);assert.equal(afterRestoreState.pendingOperations,0)
  const callsBeforeRestoredRead=callbackCount,restoredBytes=native.readFile(path);assert.deepEqual(restoredBytes,payload);assert.equal(hash(restoredBytes),hash(payload));assert.equal(callbackCount,callsBeforeRestoredRead);restoredBytesMatch=true;lifecycle.restoredReadVerified=true
 }catch(error){primary=error}
 finally{
  if(callerFd!==undefined&&!callerClosed){try{fs.closeSync(callerFd);callerClosed=true;try{native.fstat(callerFd,{bigint:true});assert.fail('Known caller descriptor remained open')}catch(error){assert.equal(error.code,'EBADF')}}catch(error){cleanupErrors.push(error)}}
  if(witness){try{await witness.drain();drained=true;lifecycle.drained=true}catch(error){cleanupErrors.push(error)};try{const state=witness.snapshot();if(state.openDescriptors===0&&state.openFileHandles===0&&state.pendingOperations===0){if(!receipt&&state.failed&&candidateReceipt&&callbackCount===1)receipt=candidateReceipt;if(!receipt&&!state.failed){receipt=witness.fixtureIO.captureRosterFixture(root);lifecycle.finalReceiptCaptured=true}if(!sealed&&!state.failed&&receipt){const result=witness.sealAndRestore(receipt);assert.strictEqual(result.fixtureSnapshot,receipt);assert.equal(result.witness.failed,false);assert.equal(result.witness.restored,true);sealed=true;lifecycle.sealed=true}if(!sealed){assert.equal(witness.restore(),true)}restored=true;globalsRestored();lifecycle.hooksRestored=true;cleanupSnapshot=witness.snapshot()}}catch(error){cleanupErrors.push(error)}}
  if(!witness&&created&&owner&&initialReceipt){try{globalsRestored();assert.deepEqual(rootPin(root),owner);const result=removeRosterFixture(root,initialReceipt);assert.equal(result.removed,true);assert.throws(()=>native.lstat(root),{code:'ENOENT'});removed=true;lifecycle.removed=true;drained=true;restored=true}catch(error){cleanupErrors.push(error)}}
  if(!removed&&created&&owner&&receipt&&drained&&restored&&cleanupErrors.length===0&&cleanupSnapshot?.openDescriptors===0&&cleanupSnapshot?.openFileHandles===0&&cleanupSnapshot?.pendingOperations===0&&(callerFd===undefined||callerClosed)){
   try{assert.deepEqual(rootPin(root),owner);const result=removeRosterFixture(root,receipt);assert.equal(result.removed,true);assert.throws(()=>native.lstat(root),{code:'ENOENT'});removed=true;lifecycle.removed=true}catch(error){cleanupErrors.push(error)}
  }
  t.diagnostic(diagnostic({event:'native-bulk-policy-smoke-cleanup',root,artifactPin,callbackCount,callbackRecords:callbackRecords.map(({errorIdentity,...row})=>row),writerReturned,writeReturnWasUndefined:writeReturn===undefined,writerErrorType:writerError?.name??null,writerErrorMessage:writerError?String(writerError.message).slice(0,240):null,preWriterSnapshot,postWriterSnapshot,prePolicy,postPolicy,readonlyBefore,readonlyAfter,postCaptureSnapshot,postCapturePolicy,receipt:receipt&&{root:receipt.root,canonical:receipt.canonical,totals:receipt.totals,sha256:receipt.sha256,entry:receipt.entries.find(row=>row.path==='payload.bin')},candidateReceipt:callbackRecords[0]?.emptyReceipt,callerFd:callerFd??null,callerClosed,drained,restored,sealed,restoredBytesMatch,removed,cleanupSnapshot,lifecycle,primaryError:primary?String(primary.message).slice(0,240):null,cleanupErrors:cleanupErrors.map(error=>String(error.message).slice(0,240))}))
  if(removed)samples.push(resource('after-cleanup'));t.diagnostic(diagnostic({event:'native-bulk-policy-smoke-resources',samples}))
 }
 if(primary&&cleanupErrors.length)throw new AggregateError([primary,...cleanupErrors],'Native bulk policy smoke and cleanup failed',{cause:primary})
 if(primary)throw primary
 if(cleanupErrors.length)throw new AggregateError(cleanupErrors,'Native bulk policy smoke cleanup failed')
 assert.equal(removed,true);assert.equal(callbackCount,4);assert.deepEqual(callbackRecords.map(row=>row.before.size),['0','1048576','1048576','1048576'])
 assert.equal(callbackRecords.every(row=>row.adapterCalled&&row.adapterReturnedUndefined&&row.errorType===null),true)
 assert.equal(callbackRecords.every(row=>row.before&&row.after&&['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].every(key=>row.before[key]===row.after[key])),true)
 assert.equal(prePolicy.attempts,0);assert.equal(postCapturePolicy.attempts,4);assert.equal(postCapturePolicy.returnedUndefined,4);assert.equal(postCapturePolicy.errors,0);assert.equal(postCapturePolicy.unknownOutcomes,0)
 assert.equal(lifecycle.emptyReceiptBound,true);assert.equal(lifecycle.explicitReadonlyClosed,true);assert.equal(lifecycle.finalReceiptCaptured,true);assert.equal(sealed,true);assert.equal(restoredBytesMatch,true)
})
