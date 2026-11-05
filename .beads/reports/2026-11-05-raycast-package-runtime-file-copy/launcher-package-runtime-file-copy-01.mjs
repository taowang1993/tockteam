import assert from 'node:assert/strict'
import nodeFs from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, isAbsolute, resolve } from 'node:path'
import { types } from 'node:util'

const FIELDS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const full=stat=>Object.fromEntries(FIELDS.map(key=>[key,String(stat[key])]))
const fixed=id=>Object.fromEntries(['dev','ino','uid','mode'].map(key=>[key,id[key]]))
function record(value,names,label) {
 assert.ok(value&&typeof value==='object'&&!Array.isArray(value)&&!types.isProxy(value),'Invalid '+label)
 const prototype=Object.getPrototypeOf(value);assert.ok(prototype===Object.prototype||prototype===null,'Invalid '+label+' prototype')
 const keys=Reflect.ownKeys(value);assert.ok(keys.every(k=>typeof k==='string'),'Invalid '+label+' keys');assert.deepEqual([...keys].sort(),[...names].sort(),'Invalid '+label+' fields')
 const descriptors=Object.getOwnPropertyDescriptors(value)
 for(const key of names)assert.ok(descriptors[key]&&Object.hasOwn(descriptors[key],'value')&&descriptors[key].enumerable,'Expected own data field '+label+'.'+key)
 return Object.fromEntries(names.map(key=>[key,descriptors[key].value]))
}
function captured(value) {
 const data=record(value,FIELDS,'identity')
 return Object.freeze(Object.fromEntries(FIELDS.map(key=>{
  const text=data[key],signed=key.endsWith('Ns')
  assert.ok(typeof text==='string'&&text.length<=64&&(signed?/^(?:0|-?[1-9][0-9]*)$/:/^(?:0|[1-9][0-9]*)$/).test(text),'Invalid identity field')
  return[key,text]
 })))
}
function integer(value,max,label){assert.ok(Number.isSafeInteger(value)&&value>=0&&!Object.is(value,-0)&&value<=max,'Invalid '+label)}
function absolute(value) {
 assert.ok(typeof value==='string'&&value.length>1&&Buffer.byteLength(value)<=4096&&!/[\u0000-\u001f\u007f]/u.test(value)
  &&Buffer.from(value).toString()===value&&isAbsolute(value)&&resolve(value)===value,'Expected a normalized absolute path')
 return value
}
function sync(value) {
 if(value&&typeof value.then==='function'){Promise.resolve(value).catch(()=>{});throw new Error('Guards must return synchronously')}
 return value
}
function guardPort(value) {
 assert.equal(typeof value,'function','Missing ancestor guard')
 assert.ok(!types.isAsyncFunction(value),'Ancestor guards must be synchronous')
 return()=>sync(value())
}
const snapshot=value=>JSON.parse(JSON.stringify(value))

// Distinct runtime copy primitive; the original one-file copier is unchanged.
// A read-only source may have multiple hard links. The first full7-matched
// source path supplies an observed positive link count, checked on later path
// and FD observations. That count is not a historical link-count attestation.
// Caller guards bind source ancestors and destination ownership/higher parents.
// This function creates no parents, never removes or retries provisional output,
// and never writes the source. The fresh destination remains nlink1.
// Expected source SHA, EOF, close and full7 checks guard ordinary drift; this is
// not an atomic snapshot, provenance proof or same-user filesystem sandbox.
// The caller must independently hash destination bytes before admitting them.
export function copyPinnedRuntimeFile(options,io=nodeFs) {
 const request=record(options,['source','destination','guardSource','guardDestination'],'request')
 const inputSource=record(request.source,['path','bytes','sha256','identity'],'source'),inputDestination=record(request.destination,['path','mode','parentIdentity'],'destination')
 const source={path:absolute(inputSource.path),bytes:inputSource.bytes,sha256:inputSource.sha256,identity:captured(inputSource.identity)}
 const destination={path:absolute(inputDestination.path),mode:inputDestination.mode,parentIdentity:captured(inputDestination.parentIdentity)}
 const uid=BigInt(process.getuid()),parentPath=dirname(destination.path)
 integer(source.bytes,Number.MAX_SAFE_INTEGER-1,'source bytes');assert.match(source.sha256,/^[a-f0-9]{64}$/)
 assert.equal(source.identity.uid,String(uid));assert.equal(source.identity.size,String(source.bytes))
 const sourceMode=Number(source.identity.mode);integer(sourceMode,0xffffffff,'source mode')
 assert.equal(sourceMode&0o170000,0o100000)
 integer(destination.mode,0o100777,'destination mode');assert.equal(destination.mode&0o170000,0o100000)
 assert.equal(sourceMode,destination.mode,'Destination mode must preserve the authenticated source mode')
 assert.equal(destination.parentIdentity.uid,String(uid));assert.equal(Number(destination.parentIdentity.mode)&0o170000,0o040000)
 assert.notEqual(source.path,destination.path)
 const guardSource=guardPort(request.guardSource),guardDestination=guardPort(request.guardDestination)
 let sourceLinkCount
 let parentIdentity=destination.parentIdentity,sourceFd,destinationFd,destinationFixed,finalIdentity,measuredSha256
 const errors=[],receipt={status:'copying',destinationCreateAttempted:false,created:false,initialIdentity:null,finalIdentity:null,
 sourceClosed:false,destinationClosed:false,writtenBytes:0,parentBefore:parentIdentity,parentAfter:null,destinationBytesVerified:false,sourceLinkCountObserved:null}
 function parent(advance=false) {
  assert.equal(io.realpathSync(parentPath),parentPath,'Destination parent is not canonical')
  const stat=io.lstatSync(parentPath,{bigint:true}),id=full(stat)
  assert.ok(stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===uid)
  assert.deepEqual(advance?fixed(id):id,advance?fixed(parentIdentity):parentIdentity,'Destination parent changed')
  if(advance){parentIdentity=captured(id);receipt.parentAfter=parentIdentity}
 }
 function linkCount(stat) {
  assert.ok(stat.nlink>=1n,'Source has no stable positive link count')
  if(sourceLinkCount===undefined){sourceLinkCount=stat.nlink;receipt.sourceLinkCountObserved=String(sourceLinkCount)}
  assert.equal(stat.nlink,sourceLinkCount,'Source link count changed')
 }
 function sourcePath() {
  assert.equal(io.realpathSync(source.path),source.path,'Source path is not canonical')
  const stat=io.lstatSync(source.path,{bigint:true})
  assert.ok(stat.isFile()&&!stat.isSymbolicLink()&&stat.uid===uid)
  assert.deepEqual(full(stat),source.identity,'Source identity changed');linkCount(stat)
 }
 function sourceDescriptor() {
  const stat=io.fstatSync(sourceFd,{bigint:true})
  assert.ok(stat.isFile()&&stat.uid===uid);assert.notEqual(sourceLinkCount,undefined)
  assert.deepEqual(full(stat),source.identity,'Source descriptor changed');linkCount(stat)
 }
 function destinationDescriptor() {
  const stat=io.fstatSync(destinationFd,{bigint:true}),id=full(stat)
  assert.ok(stat.isFile()&&stat.uid===uid);assert.equal(stat.nlink,1n)
  assert.deepEqual(fixed(id),destinationFixed,'Destination descriptor changed')
  assert.equal(stat.size,BigInt(receipt.writtenBytes),'Destination byte count changed')
  assert.equal(io.realpathSync(destination.path),destination.path,'Destination path is not canonical')
  const pathStat=io.lstatSync(destination.path,{bigint:true});assert.equal(pathStat.nlink,1n)
  assert.deepEqual(full(pathStat),id,'Destination path differs from descriptor')
  return id
 }
 function guards() {
  guardSource();guardDestination();parent();sourcePath()
  if(sourceFd!==undefined)sourceDescriptor()
  if(destinationFixed)destinationDescriptor()
 }
 try {
  guards()
  sourceFd=io.openSync(source.path,nodeFs.constants.O_RDONLY|nodeFs.constants.O_NOFOLLOW|nodeFs.constants.O_NONBLOCK)
  sourceDescriptor();guards()
  receipt.destinationCreateAttempted=true
  destinationFd=io.openSync(destination.path,nodeFs.constants.O_WRONLY|nodeFs.constants.O_CREAT|nodeFs.constants.O_EXCL|nodeFs.constants.O_NOFOLLOW|nodeFs.constants.O_NONBLOCK,destination.mode&0o777)
  receipt.created=true
  const initial=io.fstatSync(destinationFd,{bigint:true});receipt.initialIdentity=full(initial)
  assert.ok(initial.isFile()&&initial.uid===uid);assert.equal(initial.nlink,1n);assert.equal(initial.size,0n)
  assert.equal(String(initial.dev),parentIdentity.dev,'Destination device differs from parent')
  assert.ok(initial.dev!==BigInt(source.identity.dev)||initial.ino!==BigInt(source.identity.ino),'Destination reused the source inode')
  parent(true)
  if(Number(initial.mode)!==destination.mode)io.fchmodSync(destinationFd,destination.mode&0o777)
  const ready=io.fstatSync(destinationFd,{bigint:true})
  assert.equal(ready.dev,initial.dev);assert.equal(ready.ino,initial.ino);assert.equal(ready.uid,uid)
  assert.equal(Number(ready.mode),destination.mode);assert.equal(ready.nlink,1n);assert.equal(ready.size,0n)
  destinationFixed=fixed(full(ready));guards()
  const digest=createHash('sha256'),buffer=Buffer.alloc(65536);let readBytes=0
  while(true) {
   guards()
   const available=Math.min(buffer.length,source.bytes+1-readBytes);assert.ok(available>0)
   const count=io.readSync(sourceFd,buffer,0,available,null);integer(count,available,'read count')
   if(count===0)break
   readBytes+=count;assert.ok(readBytes<=source.bytes,'Source exceeds its exact byte bound')
   digest.update(buffer.subarray(0,count))
   for(let at=0;at<count;) {
    guards()
    const written=io.writeSync(destinationFd,buffer,at,count-at)
    integer(written,count-at,'write count');assert.ok(written>0,'Write made no progress')
    at+=written;receipt.writtenBytes+=written
   }
  }
  assert.equal(readBytes,source.bytes,'Source was truncated')
  measuredSha256=digest.digest('hex');assert.equal(measuredSha256,source.sha256,'Source digest changed')
  guards();io.fsyncSync(destinationFd);guards()
  finalIdentity=destinationDescriptor();receipt.finalIdentity=finalIdentity
 }catch(error){errors.push(error)}
 for(const [fd,key]of [[destinationFd,'destinationClosed'],[sourceFd,'sourceClosed']]) {
  if(fd!==undefined){try{io.closeSync(fd);receipt[key]=true}catch(error){errors.push(error)}}
 }
 if(errors.length===0) {
  try {
   guardSource();guardDestination();parent();sourcePath()
   assert.equal(io.realpathSync(destination.path),destination.path)
   const stat=io.lstatSync(destination.path,{bigint:true});assert.ok(stat.isFile()&&!stat.isSymbolicLink()&&stat.uid===uid);assert.equal(stat.nlink,1n)
   assert.deepEqual(full(stat),finalIdentity,'Destination changed after close')
  }catch(error){errors.push(error)}
 }
 if(errors.length) {
  receipt.status='failed'
  const error=new Error('Pinned file copy stopped; preserve provisional output',{cause:errors.length===1?errors[0]:new AggregateError(errors,'Copy and close failed')})
  error.receipt=snapshot(receipt);throw error
 }
 receipt.status='copied'
 return Object.freeze({provisional:true,source:Object.freeze({sha256:measuredSha256,identity:source.identity,nlinkObserved:String(sourceLinkCount)}),
 copied:Object.freeze({path:destination.path,bytes:source.bytes,expectedSha256:source.sha256,identity:captured(finalIdentity)}),
 parentIdentity,receipt:Object.freeze(snapshot(receipt))})
}
