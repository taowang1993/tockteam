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
const native=Object.freeze({mkdir:fs.mkdirSync,lstat:fs.lstatSync,realpath:fs.realpathSync,open:fs.openSync,fstat:fs.fstatSync,readFile:fs.readFileSync,writeFile:fs.writeFileSync,close:fs.closeSync,statfs:fs.statfsSync})
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const identity=stat=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(key=>[key,String(stat[key])]))
function resource(phase){const disk=native.statfs(work,{bigint:true}),value={phase,total:totalmem(),free:freemem(),available:process.availableMemory(),constraint:process.constrainedMemory(),rss:process.memoryUsage.rss(),disk:Number(disk.bavail*disk.bsize)};value.pass=value.total>=8*1024**3&&value.free>=512*1024**2&&value.available>=4*1024**3&&(value.constraint===0||value.constraint>=4*1024**3)&&value.rss<=2*1024**3&&value.disk>=12*1024**3;assert.ok(value.pass,'Unchanged resource floor refused '+phase);return value}
function rootPin(root){const stat=native.lstat(root);assert.ok(stat.isDirectory()&&!stat.isSymbolicLink());assert.equal(stat.uid,process.getuid());assert.equal(stat.mode&0o777,0o700);assert.equal(native.realpath(root),root);return{path:root,dev:stat.dev,ino:stat.ino,uid:stat.uid,mode:stat.mode}}
function assertOriginalGlobals(){for(const name of syncNames){const descriptor=originalSyncDescriptors[name];assert.deepEqual(Object.getOwnPropertyDescriptor(fs,name),descriptor);assert.strictEqual(fsNamespace[name],descriptor.value)}for(const name of promiseNames){const descriptor=originalPromiseDescriptors[name];assert.deepEqual(Object.getOwnPropertyDescriptor(promises,name),descriptor);assert.strictEqual(promiseNamespace[name],descriptor.value)}}
function assertSpyState(spy){for(const name of syncNames){const expected=name==='closeSync'?{...originalSyncDescriptors[name],value:spy}:originalSyncDescriptors[name];assert.deepEqual(Object.getOwnPropertyDescriptor(fs,name),expected);assert.strictEqual(fsNamespace[name],expected.value)}for(const name of promiseNames){const expected=originalPromiseDescriptors[name];assert.deepEqual(Object.getOwnPropertyDescriptor(promises,name),expected);assert.strictEqual(promiseNamespace[name],expected.value)}}
const diagnostic=value=>JSON.stringify(value,(_key,item)=>typeof item==='bigint'?item.toString():item)

// The close spy is installed once before the private witness module is evaluated.
test('Bulk Policy Close Refusal and Readonly Exclusions Preserve Exact Ownership',async t=>{
 const samples=[resource('before-group')],closeError=new Error('injected exact close refusal')
 let closeFaultFd=null,closeFaultArmed=false,closeFaultThrows=0,closeSpyInstalled=false,witnessModule=null
 const closeSpy=function(...args){if(closeFaultArmed&&args[0]===closeFaultFd){closeFaultArmed=false;closeFaultThrows++;throw closeError}return Reflect.apply(native.close,this,args)}
 const spyDescriptor={...originalSyncDescriptors.closeSync,value:closeSpy}
 const roots=[]
 try{
  Object.defineProperty(fs,'closeSync',spyDescriptor);closeSpyInstalled=true;syncBuiltinESMExports()
  assert.deepEqual(Object.getOwnPropertyDescriptor(fs,'closeSync'),spyDescriptor);assert.strictEqual(fsNamespace.closeSync,closeSpy)
  witnessModule=await import(pathToFileURL(modulePath).href)

  // Phase 1: preserve the writer error and the exact refused close, then retire only its known FD.
  {
   const root=join(work,'tockteam-user-raycast-roster-'+randomUUID()+'.noindex'),path=join(root,'payload.bin'),payload=Buffer.alloc(1024**2,0x5a)
   let created=false,owner=null,emptyRootReceipt=null,candidateReceipt=null,witness=null,primary=null,writerError=null,writerReturned=false,writeReturn
   let callbackFd,callbackCount=0,callbackRecord=null,beforeReceiptSnapshot=null,afterReceiptSnapshot=null,afterFailureSnapshot=null,afterFailurePolicy=null,preFailurePolicy=null,receiptBinding=null,failedCaptureRefused=false,failedSealRefused=false,immediateFstat=null,callerCloseProbe=null,cleanupSnapshot=null,drained=false,restored=false,removed=false
   const cleanupErrors=[],lifecycle={rootCreated:false,emptyRootReceipt:false,writerAttempted:false,callbackEntered:false,candidateReceiptCaptured:false,candidateReceiptBound:false,policyErrorThrown:false,closeFaultThrown:false,descriptorProbed:false,failedCaptureRefused:false,failedSealRefused:false,knownDescriptorClosed:false,drained:false,hooksRestored:false,removed:false}
   const policyError=new Error('injected bulk policy refusal')
   Object.defineProperty(policyError,'policyAttempted',{value:true,enumerable:true,writable:true,configurable:true})
   Object.defineProperty(policyError,'policyCallAccepted',{value:false,enumerable:true,writable:true,configurable:true})
   const setter=(fd,dev,ino)=>{
    callbackCount++;lifecycle.callbackEntered=true;callbackFd=fd;const before=native.fstat(fd,{bigint:true});callbackRecord={fd,dev:String(dev),ino:String(ino),identity:identity(before),uid:String(before.uid),mode:Number(before.mode)&0o7777,nlink:String(before.nlink),regular:before.isFile(),sameDev:before.dev===dev,sameIno:before.ino===ino}
    assert.ok(before.isFile());assert.equal(before.uid,BigInt(process.getuid()));assert.equal(Number(before.mode)&0o7777,0o600);assert.equal(before.nlink,1n);assert.equal(before.size,0n);assert.equal(before.dev,dev);assert.equal(before.ino,ino)
    beforeReceiptSnapshot=witness.snapshot()
    const candidate=captureRosterFixture(root)
    const entry=candidate.entries.find(row=>row.path==='payload.bin'),after=native.fstat(fd,{bigint:true})
    assert.deepEqual(candidate.totals,{files:1,directories:1,bytes:0,symlinks:0});assert.equal(candidate.root,root);assert.equal(candidate.canonical,root);assert.equal(candidate.owner.path,root);assert.equal(candidate.owner.canonical,root);for(const key of ['dev','ino','uid'])assert.equal(candidate.owner[key],String(owner[key]));assert.equal(candidate.owner.mode,owner.mode)
    assert.ok(entry&&entry.kind==='file');for(const key of ['dev','ino','uid'])assert.equal(String(entry[key]),String(before[key]));assert.equal(entry.mode,Number(before.mode));assert.equal(entry.ctimeNs,String(before.ctimeNs));assert.equal(entry.bytes,0);assert.equal(entry.sha256,hash(Buffer.alloc(0)))
    for(const key of ['dev','ino','uid','mode','size','mtimeNs','ctimeNs'])assert.equal(after[key],before[key],'Candidate receipt must leave the held descriptor metadata unchanged')
    receiptBinding={entryMatchesFd:true,receiptMatchesRoot:true,entry:{path:entry.path,dev:entry.dev,ino:entry.ino,uid:entry.uid,mode:entry.mode,ctimeNs:entry.ctimeNs,bytes:entry.bytes,sha256:entry.sha256},fdBefore:identity(before),fdAfter:identity(after)}
    afterReceiptSnapshot=witness.snapshot();assert.equal(afterReceiptSnapshot.mutationEvents,beforeReceiptSnapshot.mutationEvents);assert.equal(afterReceiptSnapshot.eventSha256,beforeReceiptSnapshot.eventSha256)
    candidateReceipt=candidate;lifecycle.candidateReceiptCaptured=true;lifecycle.candidateReceiptBound=true
    closeFaultFd=fd;closeFaultArmed=true;lifecycle.policyErrorThrown=true
    throw policyError
   }
   try{
    assert.throws(()=>native.lstat(root),{code:'ENOENT'});native.mkdir(root,{mode:0o700});created=true;roots.push(root);owner=rootPin(root);lifecycle.rootCreated=true
    emptyRootReceipt=captureRosterFixture(root);assert.deepEqual(emptyRootReceipt.totals,{files:0,directories:1,bytes:0,symlinks:0});lifecycle.emptyRootReceipt=true
    witness=witnessModule.installFixtureMutationWitness({root,rootIdentity:owner,ensureCurrent:()=>undefined,applyBulkNoCache:setter})
    preFailurePolicy=witness.policySnapshot();assert.equal(preFailurePolicy.attempts,0);assert.equal(preFailurePolicy.errors,0);assert.equal(preFailurePolicy.unknownOutcomes,0);assert.equal(preFailurePolicy.returnedUndefined,0)
    lifecycle.writerAttempted=true
    try{writeReturn=witness.fixtureIO.writeFileSync(path,payload,{flag:'wx',mode:0o600});writerReturned=true}catch(error){writerError=error}
    lifecycle.closeFaultThrown=closeFaultThrows===1
    try{const stat=native.fstat(callbackFd,{bigint:true});immediateFstat={open:true,identity:identity(stat),size:String(stat.size)}}catch(error){immediateFstat={open:false,code:error.code}}
    lifecycle.descriptorProbed=true;afterFailureSnapshot=witness.snapshot();afterFailurePolicy=witness.policySnapshot()
    assert.equal(writerReturned,false);assert.ok(writerError instanceof AggregateError);assert.equal(writerError.errors.length,2);assert.strictEqual(writerError.errors[0],policyError);assert.strictEqual(writerError.errors[1],closeError);assert.strictEqual(writerError.cause,policyError)
    assert.deepEqual(immediateFstat,{open:true,identity:callbackRecord.identity,size:'0'});assert.equal(afterFailureSnapshot.failed,true);assert.equal(afterFailureSnapshot.openDescriptors,1);assert.equal(afterFailureSnapshot.openFileHandles,0);assert.equal(afterFailureSnapshot.pendingOperations,0)
    assert.equal(afterFailureSnapshot.mutationEvents,afterReceiptSnapshot.mutationEvents);assert.equal(afterFailureSnapshot.eventSha256,afterReceiptSnapshot.eventSha256)
    assert.equal(afterFailurePolicy.attempts,1);assert.equal(afterFailurePolicy.errors,1);assert.equal(afterFailurePolicy.unknownOutcomes,0);assert.equal(afterFailurePolicy.returnedUndefined,0);assert.equal(Object.getOwnPropertyDescriptor(policyError,'policyAttempted')?.value,true);assert.equal(Object.getOwnPropertyDescriptor(policyError,'policyCallAccepted')?.value,false)
    assert.throws(()=>witness.fixtureIO.captureRosterFixture(root),/Fixture is unsealed after an observer failure/u);failedCaptureRefused=true;lifecycle.failedCaptureRefused=true
    assert.throws(()=>witness.sealAndRestore(candidateReceipt),/Fixture is unsealed after an observer failure/u);failedSealRefused=true;lifecycle.failedSealRefused=true
    assert.equal(witness.snapshot().mutationEvents,afterReceiptSnapshot.mutationEvents);assert.equal(witness.snapshot().eventSha256,afterReceiptSnapshot.eventSha256)
   }catch(error){primary=error}
   finally{
    if(callbackFd!==undefined){try{fs.closeSync(callbackFd);try{native.fstat(callbackFd,{bigint:true});callerCloseProbe={open:true}}catch(error){callerCloseProbe={open:false,code:error.code}};assert.deepEqual(callerCloseProbe,{open:false,code:'EBADF'});lifecycle.knownDescriptorClosed=true}catch(error){cleanupErrors.push(error)}}
    if(witness){try{await witness.drain();drained=true;lifecycle.drained=true}catch(error){cleanupErrors.push(error)};try{const state=witness.snapshot();if(state.openDescriptors===0&&state.openFileHandles===0&&state.pendingOperations===0){assert.equal(witness.restore(),true);restored=true;assertSpyState(closeSpy);lifecycle.hooksRestored=true;cleanupSnapshot=witness.snapshot();assert.equal(cleanupSnapshot.failed,true);assert.equal(cleanupSnapshot.mutationEvents,afterReceiptSnapshot.mutationEvents);assert.equal(cleanupSnapshot.eventSha256,afterReceiptSnapshot.eventSha256);assert.deepEqual(witness.policySnapshot(),afterFailurePolicy)}}catch(error){cleanupErrors.push(error)}}
    if(created&&owner&&candidateReceipt&&cleanupErrors.length===0&&drained&&restored&&cleanupSnapshot?.openDescriptors===0&&cleanupSnapshot?.openFileHandles===0&&cleanupSnapshot?.pendingOperations===0&&callerCloseProbe?.code==='EBADF'){
     try{assert.deepEqual(rootPin(root),owner);assert.equal(candidateReceipt.root,root);const result=removeRosterFixture(root,candidateReceipt);assert.equal(result.removed,true);assert.throws(()=>native.lstat(root),{code:'ENOENT'});removed=true;lifecycle.removed=true}catch(error){cleanupErrors.push(error)}
    }
    t.diagnostic(diagnostic({event:'bulk-policy-close-refusal-phase',phase:1,root,callbackCount,callbackRecord,writerReturned,writerErrorType:writerError?.name??null,writerErrorMessage:writerError?String(writerError.message).slice(0,256):null,writerErrorHasExactErrors:writerError instanceof AggregateError&&writerError.errors?.[0]===policyError&&writerError.errors?.[1]===closeError,writerErrorCauseIsPolicy:writerError?.cause===policyError,closeFaultThrows,closeFaultArmed,immediateFstat,preFailurePolicy,afterFailurePolicy,beforeReceiptSnapshot,afterReceiptSnapshot,afterFailureSnapshot,receiptBinding,failedCaptureRefused,failedSealRefused,callerCloseProbe,cleanupSnapshot,drained,restored,removed,lifecycle,primaryError:primary?String(primary.message).slice(0,256):null,cleanupErrors:cleanupErrors.map(error=>String(error.message).slice(0,256))}))
   }
   if(primary&&cleanupErrors.length)throw new AggregateError([primary,...cleanupErrors],'Close refusal phase and cleanup failed',{cause:primary})
   if(primary)throw primary
   if(cleanupErrors.length)throw new AggregateError(cleanupErrors,'Close refusal phase cleanup failed')
   assert.equal(removed,true);assert.equal(callbackCount,1);assert.equal(closeFaultThrows,1);assert.equal(closeFaultArmed,false);assert.equal(writerReturned,false);assert.strictEqual(writerError.errors[0],policyError);assert.strictEqual(writerError.errors[1],closeError);assert.deepEqual(callerCloseProbe,{open:false,code:'EBADF'});assert.equal(lifecycle.candidateReceiptBound,true)
  }

  // Phase 2: readonly tracked descriptors remain outside the bulk policy boundary.
  {
   const innerRoot=join(work,'tockteam-user-raycast-roster-'+randomUUID()+'.noindex'),outsideRoot=join(work,'tockteam-user-raycast-roster-'+randomUUID()+'.noindex')
   const innerPath=join(innerRoot,'small.txt'),outsidePath=join(outsideRoot,'bulk.bin'),smallText='12345678901234567',smallBytes=Buffer.from(smallText),outsideBytes=Buffer.alloc(1024**2,0x6b)
   let innerCreated=false,outsideCreated=false,innerOwner=null,outsideOwner=null,innerReceipt=null,outsideReceipt=null,witness=null,primary=null,drained=false,restored=false,innerRemoved=false,outsideRemoved=false,sealed=false
   let callbacks=0,callbackRecords=[],preReadSnapshot=null,postReadSnapshot=null,prePolicy=null,postPolicy=null,readOpens=[],cleanupSnapshot=null
   const cleanupErrors=[],lifecycle={innerRootCreated:false,outsideRootCreated:false,outsideSeeded:false,innerSeeded:false,readonlyOpens:0,readonlyCloses:0,healthyReceiptCaptured:false,sealed:false,ordinaryReadsVerified:false,drained:false,hooksRestored:false,innerRemoved:false,outsideRemoved:false}
   const recordPolicy=(fd,dev,ino)=>{callbacks++;assert.ok(callbacks<=32);callbackRecords.push({fd,dev:String(dev),ino:String(ino)});return undefined}
   const openReadonly=(path,flags,kind)=>{
    const expected=native.lstat(path,{bigint:true}),fd=fs.openSync(path,flags)
    try{
     const held=native.fstat(fd,{bigint:true});assert.deepEqual(identity(held),identity(expected));assert.equal(held.uid,BigInt(process.getuid()));assert.equal(Number(held.mode)&0o7777,Number(expected.mode)&0o7777)
     if(kind==='root-directory')assert.ok(held.isDirectory());else assert.ok(held.isFile())
     readOpens.push({kind,path,fd,identity:identity(held),size:String(held.size),directory:held.isDirectory()});lifecycle.readonlyOpens++
    }finally{fs.closeSync(fd);lifecycle.readonlyCloses++;assert.throws(()=>native.fstat(fd,{bigint:true}),{code:'EBADF'})}
    const after=witness.snapshot();assert.equal(after.openDescriptors,0);assert.equal(after.openFileHandles,0);assert.equal(after.pendingOperations,0)
    return after
   }
   try{
    for(const root of [innerRoot,outsideRoot])assert.throws(()=>native.lstat(root),{code:'ENOENT'})
    native.mkdir(innerRoot,{mode:0o700});innerCreated=true;roots.push(innerRoot);innerOwner=rootPin(innerRoot);lifecycle.innerRootCreated=true
    native.mkdir(outsideRoot,{mode:0o700});outsideCreated=true;roots.push(outsideRoot);outsideOwner=rootPin(outsideRoot);lifecycle.outsideRootCreated=true
    native.writeFile(outsidePath,outsideBytes,{flag:'wx',mode:0o600});outsideReceipt=captureRosterFixture(outsideRoot);lifecycle.outsideSeeded=true
    assert.deepEqual(outsideReceipt.totals,{files:1,directories:1,bytes:outsideBytes.length,symlinks:0});assert.equal(outsideReceipt.entries.find(row=>row.path==='bulk.bin')?.sha256,hash(outsideBytes))
    witness=witnessModule.installFixtureMutationWitness({root:innerRoot,rootIdentity:innerOwner,ensureCurrent:()=>undefined,applyBulkNoCache:recordPolicy})
    assert.equal(witness.fixtureIO.writeFileSync(innerPath,smallText,{flag:'wx',mode:0o600,encoding:'utf8'}),undefined);lifecycle.innerSeeded=true;await witness.drain()
    const seeded=witness.snapshot();assert.equal(seeded.mutationEvents,1);assert.equal(callbacks,0)
    preReadSnapshot=witness.snapshot();prePolicy=witness.policySnapshot()
    const readonly=fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW??0)|(fs.constants.O_NONBLOCK??0)
    let current=openReadonly(innerPath,readonly,'small-file')
    assert.equal(current.mutationEvents,preReadSnapshot.mutationEvents);assert.equal(current.eventSha256,preReadSnapshot.eventSha256)
    current=openReadonly(innerRoot,readonly|(fs.constants.O_DIRECTORY??0),'root-directory')
    assert.equal(current.mutationEvents,preReadSnapshot.mutationEvents);assert.equal(current.eventSha256,preReadSnapshot.eventSha256)
    current=openReadonly(outsidePath,readonly,'outside-bulk-file')
    assert.equal(current.mutationEvents,preReadSnapshot.mutationEvents);assert.equal(current.eventSha256,preReadSnapshot.eventSha256)
    postReadSnapshot=witness.snapshot();postPolicy=witness.policySnapshot()
    assert.equal(postReadSnapshot.failed,false);assert.equal(postReadSnapshot.openDescriptors,0);assert.equal(postReadSnapshot.openFileHandles,0);assert.equal(postReadSnapshot.pendingOperations,0)
    assert.deepEqual(postPolicy,prePolicy);assert.deepEqual(postPolicy,{enabled:true,thresholdBytes:1024**2,attempts:0,returnedUndefined:0,errors:0,unknownOutcomes:0,eventSha256:postPolicy.eventSha256});assert.equal(callbacks,0)
    innerReceipt=witness.fixtureIO.captureRosterFixture(innerRoot);lifecycle.healthyReceiptCaptured=true
    assert.deepEqual(innerReceipt.totals,{files:1,directories:1,bytes:smallBytes.length,symlinks:0});assert.equal(innerReceipt.entries.find(row=>row.path==='small.txt')?.sha256,hash(smallBytes))
    const result=witness.sealAndRestore(innerReceipt);assert.strictEqual(result.fixtureSnapshot,innerReceipt);assert.equal(result.witness.failed,false);sealed=true;lifecycle.sealed=true
    assertSpyState(closeSpy)
    const callsBeforeReads=callbacks,innerRead=native.readFile(innerPath),outsideRead=native.readFile(outsidePath)
    assert.deepEqual(innerRead,smallBytes);assert.deepEqual(outsideRead,outsideBytes);assert.equal(hash(innerRead),hash(smallBytes));assert.equal(hash(outsideRead),hash(outsideBytes));assert.equal(callbacks,callsBeforeReads);lifecycle.ordinaryReadsVerified=true
   }catch(error){primary=error}
   finally{
    if(witness){try{await witness.drain();drained=true;lifecycle.drained=true}catch(error){cleanupErrors.push(error)};try{const state=witness.snapshot();if(state.openDescriptors===0&&state.openFileHandles===0&&state.pendingOperations===0){if(!sealed&&state.failed===false&&innerReceipt===null){innerReceipt=witness.fixtureIO.captureRosterFixture(innerRoot);lifecycle.healthyReceiptCaptured=true}if(!sealed&&innerReceipt&&state.failed===false){const result=witness.sealAndRestore(innerReceipt);assert.strictEqual(result.fixtureSnapshot,innerReceipt);sealed=true;lifecycle.sealed=true}if(!sealed){assert.equal(witness.restore(),true)}assert.equal(state.failed,false);restored=true;assertSpyState(closeSpy);lifecycle.hooksRestored=true;cleanupSnapshot=witness.snapshot()}}catch(error){cleanupErrors.push(error)}}
    if(innerCreated&&innerOwner&&innerReceipt&&outsideCreated&&outsideOwner&&outsideReceipt&&drained&&restored&&cleanupErrors.length===0&&cleanupSnapshot?.openDescriptors===0&&cleanupSnapshot?.openFileHandles===0&&cleanupSnapshot?.pendingOperations===0){
     try{assertSpyState(closeSpy);assert.deepEqual(rootPin(innerRoot),innerOwner);assert.deepEqual(rootPin(outsideRoot),outsideOwner);const a=removeRosterFixture(innerRoot,innerReceipt);assert.equal(a.removed,true);innerRemoved=true;lifecycle.innerRemoved=true;assert.throws(()=>native.lstat(innerRoot),{code:'ENOENT'});const b=removeRosterFixture(outsideRoot,outsideReceipt);assert.equal(b.removed,true);outsideRemoved=true;lifecycle.outsideRemoved=true;assert.throws(()=>native.lstat(outsideRoot),{code:'ENOENT'})}catch(error){cleanupErrors.push(error)}
    }
    t.diagnostic(diagnostic({event:'bulk-policy-readonly-exclusion-phase',phase:2,innerRoot,outsideRoot,callbacks,callbackRecords,readOpens:readOpens.map(({kind,path,fd,identity,size,directory})=>({kind,path,fd,identity,size,directory})),preReadSnapshot,postReadSnapshot,prePolicy,postPolicy,cleanupSnapshot,drained,restored,sealed,innerRemoved,outsideRemoved,lifecycle,primaryError:primary?String(primary.message).slice(0,256):null,cleanupErrors:cleanupErrors.map(error=>String(error.message).slice(0,256))}))
   }
   if(primary&&cleanupErrors.length)throw new AggregateError([primary,...cleanupErrors],'Readonly exclusion phase and cleanup failed',{cause:primary})
   if(primary)throw primary
   if(cleanupErrors.length)throw new AggregateError(cleanupErrors,'Readonly exclusion phase cleanup failed')
   assert.equal(innerRemoved,true);assert.equal(outsideRemoved,true);assert.equal(callbacks,0);assert.equal(readOpens.length,3);assert.equal(lifecycle.readonlyCloses,3);assert.equal(sealed,true)
  }
  assert.equal(closeFaultThrows,1);assert.equal(closeFaultArmed,false)
  assertSpyState(closeSpy)
  Object.defineProperty(fs,'closeSync',originalSyncDescriptors.closeSync);syncBuiltinESMExports();closeSpyInstalled=false
  assertOriginalGlobals()
  samples.push(resource('after-cleanup'))
  t.diagnostic(diagnostic({event:'bulk-policy-close-exclusions-resources',samples,rootsRemoved:roots.length,closeFaultThrows,closeFaultArmed,closeSpyRestored:!closeSpyInstalled,globalsRestored:true}))
 }finally{
  if(closeSpyInstalled){const actual=Object.getOwnPropertyDescriptor(fs,'closeSync');if(actual?.value===closeSpy){Object.defineProperty(fs,'closeSync',originalSyncDescriptors.closeSync);syncBuiltinESMExports();closeSpyInstalled=false;assertOriginalGlobals()}}
 }
})
