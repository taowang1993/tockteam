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
const native=Object.freeze({mkdir:fs.mkdirSync,lstat:fs.lstatSync,realpath:fs.realpathSync,open:fs.openSync,fstat:fs.fstatSync,readFile:fs.readFileSync,writeFile:fs.writeFileSync,close:fs.closeSync,statfs:fs.statfsSync})
const identity=stat=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(key=>[key,String(stat[key])]))
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
function resource(phase){const disk=native.statfs(work,{bigint:true}),r={phase,total:totalmem(),free:freemem(),available:process.availableMemory(),constraint:process.constrainedMemory(),rss:process.memoryUsage.rss(),disk:Number(disk.bavail*disk.bsize)};r.pass=r.total>=8*1024**3&&r.free>=512*1024**2&&r.available>=4*1024**3&&(r.constraint===0||r.constraint>=4*1024**3)&&r.rss<=2*1024**3&&r.disk>=12*1024**3;assert.ok(r.pass,'Unchanged resource floor refused '+phase);return r}
function rootPin(root){const s=native.lstat(root);assert.ok(s.isDirectory()&&!s.isSymbolicLink());assert.equal(s.uid,process.getuid());assert.equal(s.mode&0o777,0o700);assert.equal(native.realpath(root),root);return{path:root,dev:s.dev,ino:s.ino,uid:s.uid,mode:s.mode}}
function globalsRestored(){for(const name of syncNames){const d=originalSyncDescriptors[name];assert.deepEqual(Object.getOwnPropertyDescriptor(fs,name),d);assert.strictEqual(fsNamespace[name],d.value)}for(const name of promiseNames){const d=originalPromiseDescriptors[name];assert.deepEqual(Object.getOwnPropertyDescriptor(promises,name),d);assert.strictEqual(promiseNamespace[name],d.value)}}
function errorFlags(error){const read=key=>{const d=Object.getOwnPropertyDescriptor(error,key);return d&&Object.hasOwn(d,'value')&&typeof d.value==='boolean'?d.value:'unknown'};return{policyAttempted:read('policyAttempted'),policyCallAccepted:read('policyCallAccepted')}}

// Stub controls exercise the existing private stage5 prototype; no addon or app is loaded.
test('Bulk Policy Failure Controls Preserve Receipts and Resource Ownership',async t=>{
 const samples=[resource('before-group')],cases=[
  {name:'bulk-string-path'}, {name:'throwing-accessor-return'}, {name:'rejected-promise-return'},
  {name:'accessor-error-metadata'}, {name:'boolean-error-metadata'}, {name:'readonly-open-refusal'},
 ]
 for(const scenario of cases){
  const root=join(work,'tockteam-user-raycast-roster-'+randomUUID()+'.noindex'),path=join(root,'payload.bin'),payload=Buffer.alloc(1024**2,0x5a)
  let created=false,owner=null,witness=null,receipt=null,callerFd,primary,expectedError,operationError,callbackCount=0,callbackRecord=null
  let preSnapshot,postSnapshot,prePolicy,postPolicy,preFile,postFile,immediateProbe,drained=false,restored=false,removed=false,callerClosed=false,unhandledCount=0
  const cleanupErrors=[],lifecycle={rootCreated:false,receiptCaptured:false,operationAttempted:false,callbackEntered:false,immediateProbe:false,callerClosed:false,drained:false,restored:false,removed:false}
  let rejectionListener,bulkRefusalArmed=false,receiptBinding=null,cleanupSnapshot=null,failedCaptureRefused=false,failedSealRefused=false,restoredBytesMatch=null,restoredReadPolicyStable=null
  const sentinel=new Error('expected source-only policy refusal')
  const applyBulkNoCache=(fd,dev,ino)=>{
   callbackCount++;lifecycle.callbackEntered=true;const held=native.fstat(fd,{bigint:true});callbackRecord={fd,dev:String(dev),ino:String(ino),identity:identity(held),regular:held.isFile(),nlink:String(held.nlink)};assert.equal(String(dev),String(held.dev));assert.equal(String(ino),String(held.ino));assert.equal(held.uid,BigInt(process.getuid()));assert.equal(Number(held.mode)&0o7777,0o600);assert.equal(held.nlink,1n)
   if(scenario.name==='readonly-open-refusal'&&!bulkRefusalArmed)return undefined
   if(scenario.name==='throwing-accessor-return'){const value={};Object.defineProperty(value,'then',{get(){callbackRecord.thenGetter=(callbackRecord.thenGetter??0)+1;throw new Error('then getter must not run')}});return value}
   if(scenario.name==='rejected-promise-return')return Promise.reject(sentinel)
   if(scenario.name==='accessor-error-metadata'){
    const error=new Error('accessor metadata refusal')
    for(const key of ['policyAttempted','policyCallAccepted'])Object.defineProperty(error,key,{get(){callbackRecord.getters=(callbackRecord.getters??0)+1;throw new Error('error metadata getter must not run')}})
    expectedError=error;throw error
   }
   if(scenario.name==='boolean-error-metadata'){const error=new Error('boolean metadata refusal');Object.defineProperty(error,'policyAttempted',{value:true});Object.defineProperty(error,'policyCallAccepted',{value:false});expectedError=error;throw error}
   if(scenario.name==='readonly-open-refusal'){
    const stat=native.fstat(fd,{bigint:true});callbackRecord={...callbackRecord,dev:String(dev),ino:String(ino),actualDev:String(stat.dev),actualIno:String(stat.ino),uid:String(stat.uid),mode:Number(stat.mode)&0o7777,size:String(stat.size),regular:stat.isFile()};expectedError=sentinel;throw sentinel
   }
   return undefined
  }
  try{
   assert.throws(()=>native.lstat(root),{code:'ENOENT'});native.mkdir(root,{mode:0o700});created=true;owner=rootPin(root);lifecycle.rootCreated=true
   receipt=captureRosterFixture(root);assert.deepEqual(receipt.totals,{files:0,directories:1,bytes:0,symlinks:0});lifecycle.receiptCaptured=true
   const {installFixtureMutationWitness}=await import(pathToFileURL(modulePath).href)
   witness=installFixtureMutationWitness({root,rootIdentity:owner,ensureCurrent:()=>undefined,applyBulkNoCache})
   if(scenario.name==='bulk-string-path'){
    const text='x'.repeat(1024**2);preSnapshot=witness.snapshot();prePolicy=witness.policySnapshot();lifecycle.operationAttempted=true
    try{fs.writeFileSync(path,text,{flag:'wx',mode:0o600,encoding:'utf8'})}catch(error){operationError=error}
    postSnapshot=witness.snapshot();postPolicy=witness.policySnapshot()
    assert.match(operationError?.message??'',/Bulk path strings are unsupported before native I\/O/u);assert.equal(callbackCount,0);assert.throws(()=>native.lstat(path),{code:'ENOENT'})
    assert.equal(postSnapshot.mutationEvents,preSnapshot.mutationEvents);assert.equal(postSnapshot.eventSha256,preSnapshot.eventSha256);assert.deepEqual(postPolicy,prePolicy)
   } else if(scenario.name==='readonly-open-refusal'){
    const result=witness.fixtureIO.writeFileSync(path,payload,{flag:'wx',mode:0o600});assert.equal(result,undefined);await witness.drain()
    receipt=witness.fixtureIO.captureRosterFixture(root);lifecycle.receiptCaptured=true
    assert.deepEqual(receipt.totals,{files:1,directories:1,bytes:payload.length,symlinks:0});preFile=native.lstat(path,{bigint:true});preSnapshot=witness.snapshot();prePolicy=witness.policySnapshot()
    bulkRefusalArmed=true;lifecycle.operationAttempted=true
    try{fs.openSync(path,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK)}catch(error){operationError=error}
    immediateProbe=callbackRecord?.fd===undefined?null:(()=>{try{native.fstat(callbackRecord.fd,{bigint:true});return{open:true}}catch(error){return{open:false,code:error.code}}})()
    lifecycle.immediateProbe=true
    postSnapshot=witness.snapshot();postPolicy=witness.policySnapshot();postFile=native.lstat(path,{bigint:true})
    assert.strictEqual(operationError,expectedError);assert.deepEqual(immediateProbe,{open:false,code:'EBADF'});assert.equal(postSnapshot.failed,true)
    assert.equal(postSnapshot.openDescriptors,0);assert.equal(postSnapshot.openFileHandles,0);assert.equal(postSnapshot.pendingOperations,0)
    assert.equal(postSnapshot.mutationEvents,preSnapshot.mutationEvents);assert.equal(postSnapshot.eventSha256,preSnapshot.eventSha256)
    assert.deepEqual(identity(postFile),identity(preFile));assert.deepEqual(callbackRecord.identity,identity(preFile))
    assert.equal(postPolicy.attempts-prePolicy.attempts,1);assert.equal(postPolicy.errors-prePolicy.errors,1);assert.equal(postPolicy.unknownOutcomes-prePolicy.unknownOutcomes,1);assert.equal(postPolicy.returnedUndefined-prePolicy.returnedUndefined,0)
   } else {
    callerFd=fs.openSync(path,'wx',0o600)
    const before=native.fstat(callerFd,{bigint:true});preFile=identity(before);assert.ok(before.isFile());assert.equal(before.uid,BigInt(process.getuid()));assert.equal(Number(before.mode)&0o7777,0o600);assert.equal(before.nlink,1n);assert.equal(before.size,0n)
    const candidate=captureRosterFixture(root),afterCapture=native.fstat(callerFd,{bigint:true}),entry=candidate.entries.find(row=>row.path==='payload.bin')
    assert.deepEqual(identity(afterCapture),preFile);assert.deepEqual(candidate.totals,{files:1,directories:1,bytes:0,symlinks:0});assert.equal(candidate.root,root);assert.equal(candidate.canonical,root);assert.equal(candidate.owner.path,root);assert.equal(candidate.owner.canonical,root)
    for(const key of ['dev','ino','uid']){assert.equal(entry?.[key],preFile[key]);assert.equal(candidate.owner[key],String(owner[key]))}
    assert.equal(entry?.mode,Number(preFile.mode));assert.equal(entry?.ctimeNs,preFile.ctimeNs);assert.equal(entry?.kind,'file');assert.equal(entry?.bytes,0);assert.equal(entry?.sha256,hash(Buffer.alloc(0)));assert.equal(candidate.owner.mode,owner.mode)
    receiptBinding={entryMatchesFd:true,receiptMatchesRoot:true,fdBefore:preFile,fdAfter:identity(afterCapture),entryPath:entry.path,entryDev:entry.dev,entryIno:entry.ino,entryUid:entry.uid,entryMode:entry.mode,entryCtimeNs:entry.ctimeNs,entryBytes:entry.bytes,entrySha256:entry.sha256};receipt=candidate;lifecycle.receiptCaptured=true;lifecycle.operationAttempted=true
    preSnapshot=witness.snapshot();prePolicy=witness.policySnapshot()
    if(scenario.name==='rejected-promise-return'){rejectionListener=()=>{unhandledCount++};process.on('unhandledRejection',rejectionListener)}
    try{fs.writeFileSync(callerFd,payload)}catch(error){operationError=error}
    await new Promise(resolve=>setImmediate(resolve));await witness.drain()
    if(rejectionListener){process.removeListener('unhandledRejection',rejectionListener);rejectionListener=null}
    const after=native.fstat(callerFd,{bigint:true});postFile=identity(after);postSnapshot=witness.snapshot();postPolicy=witness.policySnapshot()
    if(['throwing-accessor-return','rejected-promise-return'].includes(scenario.name)){assert.equal(operationError instanceof TypeError,true);assert.match(operationError.message,/Bulk policy setter must return undefined synchronously/u)}else assert.strictEqual(operationError,expectedError)
    assert.deepEqual(postFile,preFile);assert.equal(postFile.size,'0');assert.equal(callbackCount,1);assert.deepEqual(callbackRecord.identity,preFile)
    assert.equal(postSnapshot.mutationEvents,preSnapshot.mutationEvents);assert.equal(postSnapshot.eventSha256,preSnapshot.eventSha256)
    assert.equal(postSnapshot.failed,true);assert.equal(postSnapshot.openDescriptors,1);assert.equal(postSnapshot.openFileHandles,0);assert.equal(postSnapshot.pendingOperations,0)
    const expectedUnknown=scenario.name==='boolean-error-metadata'?0:1
    assert.equal(postPolicy.attempts-prePolicy.attempts,1);assert.equal(postPolicy.errors-prePolicy.errors,1);assert.equal(postPolicy.unknownOutcomes-prePolicy.unknownOutcomes,expectedUnknown);assert.equal(postPolicy.returnedUndefined-prePolicy.returnedUndefined,0)
    if(scenario.name==='throwing-accessor-return')assert.equal(callbackRecord.thenGetter??0,0)
    if(scenario.name==='rejected-promise-return')assert.equal(unhandledCount,0)
    if(scenario.name==='accessor-error-metadata'){assert.strictEqual(operationError,expectedError);assert.equal(callbackRecord.getters??0,0);assert.deepEqual(errorFlags(operationError),{policyAttempted:'unknown',policyCallAccepted:'unknown'})}
    if(scenario.name==='boolean-error-metadata'){assert.strictEqual(operationError,expectedError);assert.deepEqual(errorFlags(operationError),{policyAttempted:true,policyCallAccepted:false})}
   }
   assert.equal(postSnapshot.failed,true);assert.throws(()=>witness.fixtureIO.captureRosterFixture(root),/Fixture is unsealed after an observer failure/u);failedCaptureRefused=true;assert.throws(()=>witness.sealAndRestore(receipt),/Fixture is unsealed after an observer failure/u);failedSealRefused=true
   assert.equal(witness.snapshot().mutationEvents,preSnapshot.mutationEvents);assert.equal(witness.snapshot().eventSha256,preSnapshot.eventSha256);assert.deepEqual(witness.policySnapshot(),postPolicy)
  }catch(error){primary=error}
  finally{
   if(rejectionListener){process.removeListener('unhandledRejection',rejectionListener);rejectionListener=null}
   if(callerFd!==undefined){try{fs.closeSync(callerFd);callerClosed=true;lifecycle.callerClosed=true;assert.throws(()=>native.fstat(callerFd,{bigint:true}),{code:'EBADF'})}catch(error){cleanupErrors.push(error)}}
   if(witness){try{await witness.drain();drained=true;lifecycle.drained=true}catch(error){cleanupErrors.push(error)};try{const state=witness.snapshot();if(state.openDescriptors===0&&state.openFileHandles===0&&state.pendingOperations===0){assert.equal(witness.restore(),true);restored=true;globalsRestored();lifecycle.restored=true;cleanupSnapshot=witness.snapshot();assert.equal(cleanupSnapshot.failed,true);assert.equal(cleanupSnapshot.mutationEvents,preSnapshot.mutationEvents);assert.equal(cleanupSnapshot.eventSha256,preSnapshot.eventSha256);assert.deepEqual(witness.policySnapshot(),postPolicy);if(scenario.name==='readonly-open-refusal'){const beforeRead=callbackCount,actual=native.readFile(path);restoredBytesMatch=actual.equals(payload);assert.equal(restoredBytesMatch,true);restoredReadPolicyStable=callbackCount===beforeRead;assert.equal(restoredReadPolicyStable,true)}}}catch(error){cleanupErrors.push(error)}}
   let settled
   try{settled=witness?.snapshot()}catch(error){cleanupErrors.push(error)}
   if(created&&owner&&receipt&&cleanupErrors.length===0&&drained&&restored&&settled?.openDescriptors===0&&settled?.openFileHandles===0&&settled?.pendingOperations===0&& (callerFd===undefined||callerClosed)){
    try{assert.deepEqual(rootPin(root),owner);const result=removeRosterFixture(root,receipt);assert.equal(result.removed,true);assert.throws(()=>native.lstat(root),{code:'ENOENT'});removed=true;lifecycle.removed=true}catch(error){cleanupErrors.push(error)}
   }
   t.diagnostic(JSON.stringify({event:'bulk-policy-failure-control',case:scenario.name,root,callbackCount,callbackRecord,operationErrorType:operationError?.name??null,operationErrorMessage:operationError?String(operationError.message).slice(0,240):null,expectedIdentity:!!expectedError&&operationError===expectedError,preSnapshot,postSnapshot,prePolicy,postPolicy,preFile:preFile&&identity(preFile),postFile:postFile&&identity(postFile),immediateProbe,unhandledCount,callerClosed,receiptBinding,failedCaptureRefused,failedSealRefused,cleanupSnapshot,restoredBytesMatch,restoredReadPolicyStable,receipt:receipt&&{totals:receipt.totals,sha256:receipt.sha256},drained,restored,removed,lifecycle,primaryError:primary?String(primary.message).slice(0,240):null,cleanupErrors:cleanupErrors.map(error=>String(error.message).slice(0,240))}))
  }
  if(primary&&cleanupErrors.length)throw new AggregateError([primary,...cleanupErrors],scenario.name+' and cleanup failed',{cause:primary})
  if(primary)throw primary
  if(cleanupErrors.length)throw new AggregateError(cleanupErrors,scenario.name+' cleanup failed')
  assert.equal(removed,true,scenario.name+' must remove only its exact pre-failure receipt')
  if(scenario.name==='readonly-open-refusal'){
   assert.ok(callbackCount>=1);assert.equal(callbackRecord?.fd>0,true);assert.equal(callbackRecord?.dev,callbackRecord?.actualDev);assert.equal(callbackRecord?.ino,callbackRecord?.actualIno);assert.equal(callbackRecord?.uid,String(process.getuid()));assert.equal(callbackRecord?.mode,0o600);assert.equal(callbackRecord?.size,String(payload.length));assert.equal(callbackRecord?.regular,true)
  }
 }
 samples.push(resource('after-cleanup'));t.diagnostic(JSON.stringify({event:'bulk-policy-failure-controls-resources',samples}))
})
