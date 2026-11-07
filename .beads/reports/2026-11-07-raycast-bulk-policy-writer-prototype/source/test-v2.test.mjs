import assert from 'node:assert/strict'
import fs, * as fsNamespace from 'node:fs'
import promises from 'node:fs/promises'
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
const mode=process.env.TOCKTEAM_BULK_WITNESS_TARGET
assert.ok(mode==='original'||mode==='prototype','Use an explicitly admitted witness target')
const modulePath=join(work,mode==='original'?'saved-menu-fixture-mutation-witness.mjs':'saved-menu-fixture-mutation-witness-bulk-policy.mjs')
const syncNames=['mkdirSync','chmodSync','openSync','fchmodSync','writeFileSync','fsyncSync','closeSync','renameSync','unlinkSync','rmdirSync','rmSync']
const promiseNames=['mkdir','open','rename','chmod','rm']
const originals=Object.fromEntries(syncNames.map(name=>[name,Object.getOwnPropertyDescriptor(fs,name)]))
const promiseOriginals=Object.fromEntries(promiseNames.map(name=>[name,Object.getOwnPropertyDescriptor(promises,name)]))
const native=Object.freeze({mkdir:fs.mkdirSync,lstat:fs.lstatSync,realpath:fs.realpathSync,open:fs.openSync,fstat:fs.fstatSync,readdir:fs.readdirSync,readFile:fs.readFileSync,statfs:fs.statfsSync})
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
 for(const [name,descriptor]of Object.entries(originals)){assert.deepEqual(Object.getOwnPropertyDescriptor(fs,name),descriptor);assert.strictEqual(fsNamespace[name],descriptor.value)}
 for(const [name,descriptor]of Object.entries(promiseOriginals))assert.deepEqual(Object.getOwnPropertyDescriptor(promises,name),descriptor)
}
test('Bulk Path Writes Receive Policy Before Payload Transfer',async t=>{
 const samples=[resource('before-fixture')],root=join(work,'tockteam-user-raycast-roster-'+randomUUID()+'.noindex'),path=join(root,'payload.bin'),payload=Buffer.alloc(1024**2,0x5a),opens=new Map(),calls=[]
 let created=false,owner=null,receipt=null,witness=null,sealed=null,primary=null,spyInstalled=false,removed=false,writeReturn
 const cleanupErrors=[],lifecycle={writeReturned:false,receiptVerified:false,sealVerified:false,ordinaryReadVerified:false,hooksRestored:false}
 const spy=function(...args){const fd=Reflect.apply(native.open,this,args);if(args[0]===path)opens.set(fd,{path,flags:args[1]});return fd}
 try{
  assert.throws(()=>native.lstat(root),{code:'ENOENT'});native.mkdir(root,{mode:0o700});created=true;owner=rootPin(root);receipt=captureRosterFixture(root)
  assert.deepEqual(receipt.totals,{files:0,directories:1,bytes:0,symlinks:0})
  Object.defineProperty(fs,'openSync',{...originals.openSync,value:spy});spyInstalled=true;syncBuiltinESMExports()
  const {installFixtureMutationWitness}=await import(pathToFileURL(modulePath).href)
  const setter=function(fd,dev,ino){
   const open=opens.get(fd);assert.ok(open&&open.path===path,'Policy applies only to the current owned payload FD')
   const s=native.fstat(fd,{bigint:true});assert.equal(typeof dev,'bigint');assert.equal(typeof ino,'bigint');assert.equal(s.dev,dev);assert.equal(s.ino,ino);assert.ok(s.isFile());assert.equal(s.uid,BigInt(process.getuid()));assert.equal(Number(s.mode)&0o7777,0o600);assert.equal(s.nlink,1n)
   assert.ok(calls.length<32);calls.push({fd,flags:open.flags,size:String(s.size),dev:String(dev),ino:String(ino)});return undefined
  }
  witness=installFixtureMutationWitness({root,rootIdentity:owner,ensureCurrent:()=>undefined,applyBulkNoCache:setter})
  writeReturn=witness.fixtureIO.writeFileSync(path,payload,{flag:'wx',mode:0o600});lifecycle.writeReturned=true
  receipt=witness.fixtureIO.captureRosterFixture(root)
  assert.deepEqual(receipt.totals,{files:1,directories:1,bytes:payload.length,symlinks:0})
  const entry=receipt.entries.find(row=>row.path==='payload.bin');assert.equal(entry.sha256,hash(payload));assert.equal(entry.mode&0o777,0o600)
  lifecycle.receiptVerified=true
  sealed=witness.sealAndRestore(receipt);assert.strictEqual(sealed.fixtureSnapshot,receipt);assert.equal(sealed.witness.failed,false);lifecycle.sealVerified=true
  const count=calls.length;assert.ok(native.readFile(path).equals(payload));assert.equal(calls.length,count,'Restored reads do not apply setup policy');lifecycle.ordinaryReadVerified=true
 }catch(e){primary=e}
 finally{
  let drained=!witness,restored=!witness
  if(witness){
   try{await witness.drain();drained=true}catch(e){cleanupErrors.push(e)}
   try{
    const s=witness.snapshot();assert.equal(s.openDescriptors,0);assert.equal(s.openFileHandles,0);assert.equal(s.pendingOperations,0)
    if(!receipt||(!sealed&&!s.failed))receipt=witness.fixtureIO.captureRosterFixture(root)
    assert.equal(witness.restore(),true);restored=true
   }catch(e){cleanupErrors.push(e)}
  }
  if(spyInstalled){try{const d=Object.getOwnPropertyDescriptor(fs,'openSync');assert.strictEqual(d.value,spy);assert.equal(d.writable,originals.openSync.writable);assert.equal(d.configurable,originals.openSync.configurable);Object.defineProperty(fs,'openSync',originals.openSync);syncBuiltinESMExports();globalsRestored();lifecycle.hooksRestored=true;spyInstalled=false}catch(e){cleanupErrors.push(e);restored=false}}
  if(created&&owner&&receipt&&drained&&restored){
   try{assert.deepEqual(rootPin(root),owner);const result=removeRosterFixture(root,receipt);assert.equal(result.removed,true);assert.throws(()=>native.lstat(root),{code:'ENOENT'});removed=true}catch(e){cleanupErrors.push(e)}
  }
  t.diagnostic(JSON.stringify({event:'bulk-policy-test-cleanup',mode,root,removed,drained,restored,lifecycle,writeReturnWasUndefined:writeReturn===undefined,primaryError:primary?String(primary.message).slice(0,512):null,policyCalls:calls,cleanupErrors:cleanupErrors.map(e=>String(e.message).slice(0,512))}))
  if(removed)samples.push(resource('after-cleanup'));t.diagnostic(JSON.stringify({event:'bulk-policy-test-resources',samples}))
 }
 if(primary&&cleanupErrors.length)throw new AggregateError([primary,...cleanupErrors],'Bulk policy check and cleanup failed',{cause:primary})
 if(primary)throw primary
 if(cleanupErrors.length)throw new AggregateError(cleanupErrors,'Bulk policy cleanup failed')
 assert.equal(removed,true)
 assert.equal(writeReturn,undefined,'The public write result is unchanged')
 assert.ok(calls.some(row=>row.flags==='wx'&&row.size==='0'),'The bulk writer must receive policy while its own payload is still empty')
})
