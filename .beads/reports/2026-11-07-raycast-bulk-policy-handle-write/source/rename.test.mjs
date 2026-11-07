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
const native=Object.freeze({mkdir:fs.mkdirSync,lstat:fs.lstatSync,realpath:fs.realpathSync,open:fs.openSync,fstat:fs.fstatSync,readFile:fs.readFileSync,statfs:fs.statfsSync,rename:fs.renameSync})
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
function statIdentity(stat){return{dev:String(stat.dev),ino:String(stat.ino),uid:String(stat.uid),mode:Number(stat.mode),nlink:String(stat.nlink),size:String(stat.size)}}

test('Bulk Rename Verifies the Moved Source Creator at Both Paths',async t=>{
 const samples=[resource('before-fixture')],root=join(work,'tockteam-user-raycast-roster-'+randomUUID()+'.noindex'),source=join(root,'source.bin'),destination=join(root,'destination.bin'),payload=Buffer.alloc(1024**2,0x5a),small=Buffer.from('existing destination fixture\n')
 let phase='setup',created=false,owner=null,witness=null,preReceipt=null,postReceipt=null,cleanupReceipt=null,sealed=null,primary,spyInstallAttempted=false,spyInstalled=false,removed=false
 let preRenameSnapshot,postRenameSnapshot,cleanupSnapshot,sourceCreator,destinationCreator,renameResult,sourceAbsentAfterRename,destinationAfterRename,restoredReadHash,callbacksBeforeRestoredRead,callbacksAfterRestoredRead
 const openRows=[],openByFd=new Map(),policyCalls=[],cleanupErrors=[],lifecycle={rootCreated:false,spyInstallAttempted:false,spyInstalled:false,witnessInstalled:false,sourceSeeded:false,destinationSeeded:false,preReceiptBound:false,renameAttempted:false,renameReturned:false,postReceiptCaptured:false,sealed:false,ordinaryReadCompleted:false,drained:false,hooksRestored:false,spyRestored:false,removed:false}
 const openOriginal=originalSyncDescriptors.openSync,openSpy=function(...args){
  const fd=Reflect.apply(native.open,this,args)
  if((args[0]===source||args[0]===destination)&&openRows.length<128){const row={fd,path:args[0],flags:args[1],phase};openRows.push(row);openByFd.set(fd,row)}
  return fd
 }

 const applyBulkNoCache=(fd,dev,ino)=>{
  if(policyCalls.length<128){
   const open=openByFd.get(fd);let stat
   try{stat=native.fstat(fd,{bigint:true})}catch(error){policyCalls.push({fd,path:open?.path??null,phase:open?.phase??phase,flags:open?.flags??null,dev:String(dev),ino:String(ino),fdOpen:false,errorCode:error.code});return undefined}
   policyCalls.push({fd,fdOpen:true,path:open?.path??null,phase:open?.phase??phase,flags:open?.flags??null,devType:typeof dev,inoType:typeof ino,dev:String(dev),ino:String(ino),actualDev:String(stat.dev),actualIno:String(stat.ino),uid:String(stat.uid),expectedUid:String(process.getuid()),permissionBits:Number(stat.mode)&0o7777,nlink:String(stat.nlink),regular:stat.isFile(),size:String(stat.size)})
  }
  return undefined
 }

 try{
  assert.throws(()=>native.lstat(root),{code:'ENOENT'});native.mkdir(root,{mode:0o700});created=true;owner=rootPin(root);lifecycle.rootCreated=true
  assert.deepEqual(captureRosterFixture(root).totals,{files:0,directories:1,bytes:0,symlinks:0})
  assert.deepEqual(Object.getOwnPropertyDescriptor(fs,'openSync'),openOriginal);assert.strictEqual(fsNamespace.openSync,openOriginal.value)
  spyInstallAttempted=true;lifecycle.spyInstallAttempted=true
  Object.defineProperty(fs,'openSync',{...openOriginal,value:openSpy});spyInstalled=true;lifecycle.spyInstalled=true;syncBuiltinESMExports()
  const {installFixtureMutationWitness}=await import(pathToFileURL(modulePath).href)
  witness=installFixtureMutationWitness({root,rootIdentity:owner,ensureCurrent:()=>undefined,applyBulkNoCache});lifecycle.witnessInstalled=true
  phase='source-seed';witness.fixtureIO.writeFileSync(source,payload,{flag:'wx',mode:0o600});lifecycle.sourceSeeded=true
  phase='destination-seed';witness.fixtureIO.writeFileSync(destination,small,{flag:'wx',mode:0o600});lifecycle.destinationSeeded=true
  phase='pre-receipt';preReceipt=witness.fixtureIO.captureRosterFixture(root)
  const sourceEntry=preReceipt.entries.find(row=>row.path==='source.bin'),destinationEntry=preReceipt.entries.find(row=>row.path==='destination.bin')
  sourceCreator={path:sourceEntry?.path??null,kind:sourceEntry?.kind??null,dev:sourceEntry?.dev??null,ino:sourceEntry?.ino??null,uid:sourceEntry?.uid??null,mode:sourceEntry?.mode??null,bytes:sourceEntry?.bytes??null,sha256:sourceEntry?.sha256??null}
  destinationCreator={path:destinationEntry?.path??null,kind:destinationEntry?.kind??null,dev:destinationEntry?.dev??null,ino:destinationEntry?.ino??null,uid:destinationEntry?.uid??null,mode:destinationEntry?.mode??null,bytes:destinationEntry?.bytes??null,sha256:destinationEntry?.sha256??null}
  assert.deepEqual(preReceipt.totals,{files:2,directories:1,bytes:payload.length+small.length,symlinks:0})
  assert.equal(sourceCreator.kind,'file');assert.equal(destinationCreator.kind,'file')
  assert.equal(sourceCreator.bytes,payload.length);assert.equal(sourceCreator.sha256,hash(payload));assert.equal(Number(sourceCreator.mode)&0o777,0o600);assert.equal(sourceCreator.uid,String(process.getuid()))
  assert.equal(destinationCreator.bytes,small.length);assert.equal(destinationCreator.sha256,hash(small));assert.equal(Number(destinationCreator.mode)&0o777,0o600);assert.equal(destinationCreator.uid,String(process.getuid()))
  assert.notDeepEqual({dev:sourceCreator.dev,ino:sourceCreator.ino},{dev:destinationCreator.dev,ino:destinationCreator.ino})
  cleanupReceipt=preReceipt;lifecycle.preReceiptBound=true
  preRenameSnapshot=witness.snapshot();phase='rename';lifecycle.renameAttempted=true
  renameResult=fs.renameSync(source,destination);lifecycle.renameReturned=true
  const renameSettled=postRenameSnapshot=witness.snapshot()
  if(renameSettled.failed||renameSettled.openDescriptors!==0||renameSettled.openFileHandles!==0||renameSettled.pendingOperations!==0)throw new Error('Rename witness did not remain healthy and resource-free')
  sourceAbsentAfterRename=(()=>{try{native.lstat(source);return false}catch(error){if(error?.code==='ENOENT')return true;throw error}})()
  phase='post-receipt';postReceipt=witness.fixtureIO.captureRosterFixture(root);cleanupReceipt=postReceipt;lifecycle.postReceiptCaptured=true
  const moved=postReceipt.entries.find(row=>row.path==='destination.bin')
  destinationAfterRename={path:moved?.path??null,kind:moved?.kind??null,dev:moved?.dev??null,ino:moved?.ino??null,uid:moved?.uid??null,mode:moved?.mode??null,bytes:moved?.bytes??null,sha256:moved?.sha256??null}
  sealed=witness.sealAndRestore(postReceipt);assert.strictEqual(sealed.fixtureSnapshot,postReceipt);assert.equal(sealed.witness.failed,false);lifecycle.sealed=true
  phase='restored';callbacksBeforeRestoredRead=policyCalls.length
  restoredReadHash=hash(native.readFile(destination));callbacksAfterRestoredRead=policyCalls.length;lifecycle.ordinaryReadCompleted=true
 }catch(error){primary=error}
 finally{
  if(witness){
   try{await witness.drain();lifecycle.drained=true}catch(error){cleanupErrors.push(error)}
   try{
    const state=witness.snapshot()
    if(state.openDescriptors===0&&state.openFileHandles===0&&state.pendingOperations===0){assert.equal(witness.restore(),true);cleanupSnapshot=witness.snapshot();lifecycle.hooksRestored=true}
   }catch(error){cleanupErrors.push(error)}
  }
  if(spyInstallAttempted){
   try{
    const installed={...openOriginal,value:openSpy},current=Object.getOwnPropertyDescriptor(fs,'openSync'),binding=fsNamespace.openSync
    const currentIsInstalled=current?.value===openSpy&&current.writable===installed.writable&&current.enumerable===installed.enumerable&&current.configurable===installed.configurable
    const currentIsOriginal=current?.value===openOriginal.value&&current.writable===openOriginal.writable&&current.enumerable===openOriginal.enumerable&&current.configurable===openOriginal.configurable
    if(currentIsInstalled&&(binding===openSpy||binding===openOriginal.value)){Object.defineProperty(fs,'openSync',openOriginal);syncBuiltinESMExports()}
    else if(!currentIsOriginal||binding!==openOriginal.value)throw new Error('Owned open spy installation state is uncertain')
    globalsRestored();spyInstalled=false;lifecycle.spyRestored=true
   }catch(error){cleanupErrors.push(error)}
  }
  if(created&&owner&&cleanupReceipt&&cleanupErrors.length===0&&lifecycle.drained&&lifecycle.hooksRestored&&lifecycle.spyRestored){
   try{assert.deepEqual(rootPin(root),owner);const result=removeRosterFixture(root,cleanupReceipt);assert.equal(result.removed,true);assert.throws(()=>native.lstat(root),{code:'ENOENT'});removed=true;lifecycle.removed=true}catch(error){cleanupErrors.push(error)}
  }
  t.diagnostic(JSON.stringify({event:'bulk-rename-policy-cleanup',root,phase,sourceCreator,destinationCreator,distinctCreators:!!sourceCreator&&!!destinationCreator&&(sourceCreator.dev!==destinationCreator.dev||sourceCreator.ino!==destinationCreator.ino),preReceipt:preReceipt&&{totals:preReceipt.totals,sha256:preReceipt.sha256},postReceipt:postReceipt&&{totals:postReceipt.totals,sha256:postReceipt.sha256},renameResultWasUndefined:renameResult===undefined,preRenameSnapshot,postRenameSnapshot,cleanupSnapshot,sourceAbsentAfterRename,destinationAfterRename,restoredReadHash,callbacksBeforeRestoredRead,callbacksAfterRestoredRead,openRows,policyCalls,lifecycle,removed,primaryError:primary?String(primary.message).slice(0,512):null,cleanupErrors:cleanupErrors.map(error=>String(error.message).slice(0,512))}))
  if(removed)samples.push(resource('after-cleanup'));t.diagnostic(JSON.stringify({event:'bulk-rename-policy-resources',samples}))
 }
 if(primary&&cleanupErrors.length)throw new AggregateError([primary,...cleanupErrors],'Rename verification and cleanup failed',{cause:primary})
 if(primary)throw primary
 if(cleanupErrors.length)throw new AggregateError(cleanupErrors,'Rename verification cleanup failed')
 assert.equal(removed,true)
 assert.equal(sourceCreator?.dev===destinationCreator?.dev&&sourceCreator?.ino===destinationCreator?.ino,false,'The source and displaced destination have distinct creators')
 assert.equal(renameResult,undefined)
 assert.equal(sourceAbsentAfterRename,true)
 assert.deepEqual(destinationAfterRename&&{dev:destinationAfterRename.dev,ino:destinationAfterRename.ino,uid:destinationAfterRename.uid,mode:Number(destinationAfterRename.mode)&0o777,bytes:destinationAfterRename.bytes,sha256:destinationAfterRename.sha256},{dev:sourceCreator.dev,ino:sourceCreator.ino,uid:sourceCreator.uid,mode:0o600,bytes:payload.length,sha256:hash(payload)})
 const renameCalls=policyCalls.filter(row=>row.phase==='rename')
 assert.equal(renameCalls.length,2,'Rename must apply policy before verifying both names')
 assert.deepEqual(renameCalls.map(row=>row.path),[source,destination])
 for(const row of renameCalls){assert.equal(row.fdOpen,true);assert.equal(row.devType,'bigint');assert.equal(row.inoType,'bigint');assert.equal(row.regular,true);assert.equal(row.dev,sourceCreator.dev);assert.equal(row.ino,sourceCreator.ino);assert.equal(row.actualDev,sourceCreator.dev);assert.equal(row.actualIno,sourceCreator.ino);assert.equal(row.uid,sourceCreator.uid);assert.notDeepEqual({dev:row.actualDev,ino:row.actualIno},{dev:destinationCreator.dev,ino:destinationCreator.ino});assert.equal(row.permissionBits,0o600);assert.equal(row.nlink,'1');assert.equal(row.size,String(payload.length))}
 assert.equal(restoredReadHash,hash(payload));assert.equal(callbacksAfterRestoredRead,callbacksBeforeRestoredRead)
 assert.equal(lifecycle.hooksRestored,true);assert.equal(lifecycle.spyRestored,true)
 assert.equal(postRenameSnapshot.mutationEvents,preRenameSnapshot.mutationEvents+1)
 assert.equal(cleanupSnapshot.mutationEvents,postRenameSnapshot.mutationEvents);assert.equal(cleanupSnapshot.eventSha256,postRenameSnapshot.eventSha256)
})
