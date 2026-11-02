import assert from 'node:assert/strict'
import nodeFs from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, isAbsolute, resolve, posix } from 'node:path'
import { types } from 'node:util'
import { copyPinnedFile } from './launcher-package-file-copy-01.mjs'
import { resolveLiteralLink } from './launcher-package-link-resolver-01.mjs'

const FIELDS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const full=stat=>Object.fromEntries(FIELDS.map(key=>[key,String(stat[key])]))
const fixed=id=>Object.fromEntries(['dev','ino','uid','mode'].map(key=>[key,id[key]]))
function captured(value){
 assert.ok(value&&typeof value==='object'&&!Array.isArray(value),'Missing captured identity')
 return Object.freeze(Object.fromEntries(FIELDS.map(key=>{
  const text=value[key];assert.ok(typeof text==='string'&&text.length<=64&&(key.endsWith('Ns')?/^-?(?:0|[1-9][0-9]*)$/:/^(?:0|[1-9][0-9]*)$/).test(text),'Invalid identity field')
  return[key,text]
 })))
}
function text(value,max,label){
 assert.ok(typeof value==='string'&&value.length>0&&Buffer.byteLength(value)<=max&&!value.includes('\0')&&Buffer.from(value).toString()===value,'Invalid '+label)
 return value
}
function absolute(value){text(value,4096,'base path');assert.ok(isAbsolute(value)&&resolve(value)===value);return value}
function sync(value){
 if(value&&typeof value.then==='function'){Promise.resolve(value).catch(()=>{});throw new Error('Copy guards must be synchronous')}
 return value
}
function guardPort(value){assert.equal(typeof value,'function','Missing outer guard');assert.ok(!types.isAsyncFunction(value),'Copy guards must be synchronous');return()=>sync(value())}
function mode(value,type){assert.ok(Number.isSafeInteger(value)&&value>=0&&value<=0o170777&&value===(type|(value&0o777)),'Unsupported authenticated mode')}

// Trusted copy ports for createCopyingTreeVerifier. Call only after each source
// row is authenticated. The outer guards own source-base and destination owner/
// immutable marker/higher ancestors; this adapter owns its mutable destination
// base and active directory pins. No discovery, retries, removal or publication.
// Every result remains provisional until source seals and a separate COMPLETE
// destination hash/name/mode/literal-link inventory have passed.
export function createNodeTreeCopyPorts(options,io=nodeFs){
 assert.ok(options&&typeof options==='object')
 const root=text(options.root,1024,'inventory root');assert.ok(!root.includes('/')&&root!=='.'&&root!=='..')
 const sourceBase=absolute(options.sourceBase),destinationBase=absolute(options.destinationBase)
 const sourceRootIdentity=captured(options.sourceRootIdentity)
 let baseIdentity=captured(options.destinationBaseIdentity)
 const uid=BigInt(process.getuid()),guardSource=guardPort(options.guardSource),guardDestination=guardPort(options.guardDestination)
 assert.equal(sourceRootIdentity.uid,String(uid));mode(Number(sourceRootIdentity.mode),0o040000)
 assert.equal(baseIdentity.uid,String(uid));assert.equal(Number(baseIdentity.mode),0o40700)
 const sourceRoot=sourceBase+'/'+root,destinationRoot=destinationBase+'/'+root
 assert.ok(sourceRoot!==destinationRoot&&!sourceRoot.startsWith(destinationRoot+'/')&&!destinationRoot.startsWith(sourceRoot+'/'),'Copy roots overlap')
 const lookup=options.lookup;assert.equal(typeof lookup,'function','Missing authenticated link lookup');assert.ok(!types.isAsyncFunction(lookup),'Link lookup must be synchronous')
 const metadata=createHash('sha256')
 const stack=[],counts={entries:0,directories:0,files:0,symlinks:0,fileBytes:0}
 let failed=false,failure,finished,rootCreated=false
 function location(relative){
  text(relative,4096,'inventory path');const parts=relative.split('/')
  assert.ok(parts.every(p=>p&&p!=='.'&&p!=='..')&&parts.length<=64,'Inventory path is not normalized or is too deep')
  assert.ok(relative===root||relative.startsWith(root+'/'),'Inventory path escapes the fixed root')
  const source=sourceBase+'/'+relative,destination=destinationBase+'/'+relative
  assert.ok(Buffer.byteLength(source)<=4096&&Buffer.byteLength(destination)<=4096,'Absolute copy path is too long')
  return{relative,source,destination}
 }
 function directoryIdentity(path){
  assert.equal(io.realpathSync(path),path,'Directory is not canonical')
  const stat=io.lstatSync(path,{bigint:true});assert.ok(stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===uid,'Expected an owned true directory')
  return full(stat)
 }
 function base(){assert.deepEqual(directoryIdentity(destinationBase),baseIdentity,'Destination base changed')}
 function sourceAncestors(){guardSource();for(const c of stack)assert.deepEqual(directoryIdentity(c.source),c.sourceIdentity,'Source ancestor changed')}
 function destinationAncestors(skipImmediate=false){
  guardDestination();base()
  for(const c of skipImmediate?stack.slice(0,-1):stack)assert.deepEqual(directoryIdentity(c.destination),c.destinationIdentity,'Destination ancestor changed')
 }
 function guards(){sourceAncestors();destinationAncestors()}
 function parent(){
  const cursor=stack.at(-1)
  return cursor?{path:cursor.destination,get id(){return cursor.destinationIdentity},set id(value){cursor.destinationIdentity=captured(value)}}:
   {path:destinationBase,get id(){return baseIdentity},set id(value){baseIdentity=captured(value)}}
 }
 function advanceParent(p){
  const current=directoryIdentity(p.path);assert.deepEqual(fixed(current),fixed(p.id),'Destination parent identity changed')
  p.id=current
 }
 function withDirectory(path,expected,operation){
  const fd=io.openSync(path,nodeFs.constants.O_RDONLY|nodeFs.constants.O_DIRECTORY|nodeFs.constants.O_NOFOLLOW|nodeFs.constants.O_NONBLOCK),errors=[]
  let result
  try{
   const stat=io.fstatSync(fd,{bigint:true});assert.ok(stat.isDirectory()&&stat.uid===uid);assert.deepEqual(full(stat),expected,'Directory descriptor changed')
   assert.deepEqual(directoryIdentity(path),expected)
   result=operation(fd)
  }catch(error){errors.push(error)}
  try{io.closeSync(fd)}catch(error){errors.push(error)}
  if(errors.length===1)throw errors[0]
  if(errors.length>1)throw new AggregateError(errors,'Directory operation and close failed')
  return result
 }
 function child(relative,id,target){
  const cursor=stack.at(-1);assert.ok(cursor&&cursor.relative===posix.dirname(relative),'Copied child has no active parent')
  const name=posix.basename(relative)
  assert.ok(cursor.lastName===undefined||cursor.lastName<name,'Copied child names are not strictly sorted')
  cursor.lastName=name;cursor.namesBytes+=Buffer.byteLength(name);cursor.childCount++
  cursor.names.update(JSON.stringify(name)+'\n')
  cursor.children.update(JSON.stringify({name,identity:id,symlink:target})+'\n')
 }
 function finishDirectory(){
  const cursor=stack.at(-1);assert.ok(cursor);guards()
  const before=cursor.destinationIdentity
  const final=withDirectory(cursor.destination,before,fd=>{
   io.fchmodSync(fd,cursor.mode&0o777);io.fsyncSync(fd)
   const stat=io.fstatSync(fd,{bigint:true}),id=full(stat)
   assert.ok(stat.isDirectory()&&stat.uid===uid)
   assert.deepEqual({...fixed(id),mode:before.mode},fixed(before),'Final directory identity changed')
   assert.equal(Number(stat.mode),cursor.mode);assert.equal(id.size,before.size)
   assert.deepEqual(directoryIdentity(cursor.destination),id)
   return id
  })
  cursor.destinationIdentity=captured(final);guards()
  const summary={path:cursor.relative,identity:cursor.destinationIdentity,childCount:cursor.childCount,namesBytes:cursor.namesBytes,
   namesSha256:cursor.names.digest('hex'),metadataSha256:cursor.children.digest('hex')}
  metadata.update(JSON.stringify(summary)+'\n');stack.pop()
  if(stack.length)child(cursor.relative,cursor.destinationIdentity)
 }
 function prepare(relative,kind){
  assert.equal(finished,undefined,'Cannot copy after finishing')
  assert.ok(counts.entries<300000,'Copy entry bound exceeded')
  const paths=location(relative)
  if(!rootCreated){assert.equal(relative,root);assert.equal(kind,'directory')}
  else{
   assert.notEqual(relative,root,'Cannot recreate the root')
   const expectedParent=posix.dirname(relative)
   assert.ok(stack.some(cursor=>cursor.relative===expectedParent),'Leaf has no active true-directory parent')
   while(stack.length&&stack.at(-1).relative!==expectedParent)finishDirectory()
   assert.equal(stack.at(-1)?.relative,expectedParent,'Leaf has no active true-directory parent')
  }
  guards();return paths
 }
 function directory(row){
  const paths=prepare(row.path,'directory');assert.equal(row.directory,true);mode(row.mode,0o040000)
  const sourceIdentity=directoryIdentity(paths.source);assert.equal(Number(sourceIdentity.mode),row.mode)
  if(!rootCreated)assert.deepEqual(sourceIdentity,sourceRootIdentity,'Source root changed')
  const p=parent();assert.equal(dirname(paths.destination),p.path)
  io.mkdirSync(paths.destination,{mode:0o700});if(paths.relative===root)rootCreated=true;advanceParent(p)
  const initial=directoryIdentity(paths.destination);assert.equal(initial.dev,p.id.dev)
  assert.equal(Number(initial.mode)&~0o700,0o040000,'New directory has unexpected permissions')
  const ready=withDirectory(paths.destination,initial,fd=>{
   io.fchmodSync(fd,0o700)
   const stat=io.fstatSync(fd,{bigint:true}),id=full(stat)
   assert.deepEqual({...fixed(id),mode:initial.mode},fixed(initial));assert.equal(Number(stat.mode),0o40700);assert.equal(id.size,initial.size)
   assert.deepEqual(directoryIdentity(paths.destination),id);return id
  })
  stack.push({...paths,sourceIdentity:captured(sourceIdentity),destinationIdentity:captured(ready),mode:row.mode,names:createHash('sha256'),children:createHash('sha256'),namesBytes:0,childCount:0})
  counts.entries++;counts.directories++;guards()
 }
 function file(description,sourceIdentity){
  const paths=prepare(description.path,'file');mode(description.mode,0o100000)
  assert.ok(Number.isSafeInteger(description.bytes)&&description.bytes>=0&&Number.isSafeInteger(counts.fileBytes+description.bytes),'Copy file byte count exceeds its bound')
  const p=parent();assert.equal(dirname(paths.destination),p.path)
  const result=copyPinnedFile({
   source:{path:paths.source,bytes:description.bytes,sha256:description.sha256,identity:sourceIdentity},
   destination:{path:paths.destination,mode:description.mode,parentIdentity:p.id},
   guardSource:sourceAncestors,guardDestination:()=>destinationAncestors(true)
  },io)
  p.id=result.parentIdentity
  guards();child(paths.relative,result.copied.identity)
  counts.entries++;counts.files++;counts.fileBytes+=description.bytes
  return result
 }
 function linkRecord(path){
  assert.equal(io.realpathSync(dirname(path)),dirname(path),'Link parent is not canonical')
  const stat=io.lstatSync(path,{bigint:true});assert.ok(stat.isSymbolicLink()&&stat.uid===uid);assert.equal(stat.nlink,1n)
  const id=full(stat),raw=io.readlinkSync(path,{encoding:'buffer'});assert.ok(Buffer.isBuffer(raw),'Link text must be read as bytes')
  const target=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(raw);text(target,4096,'literal link target')
  assert.deepEqual(full(io.lstatSync(path,{bigint:true})),id,'Link changed during read')
  return{id,target}
 }
 function symlink(row){
  const paths=prepare(row.path,'symlink');mode(row.mode,0o120000);const target=text(row.symlink,4096,'literal link target')
  assert.equal(typeof io.lchmodSync,'function','Literal link mode changes are unavailable')
  const source=linkRecord(paths.source);assert.equal(Number(source.id.mode),row.mode,'Source link mode differs');assert.equal(source.target,target,'Source link literal differs')
  const resolved=resolveLiteralLink({root,path:row.path,target,lookup});assert.equal(resolved.status,'resolved','Link target did not resolve within the bounded namespace')
  guards();assert.deepEqual(linkRecord(paths.source),source)
  const p=parent();assert.equal(dirname(paths.destination),p.path)
  io.symlinkSync(target,paths.destination);advanceParent(p)
  const initial=linkRecord(paths.destination);assert.equal(initial.id.dev,p.id.dev);assert.equal(initial.target,target)
  assert.ok(initial.id.dev!==source.id.dev||initial.id.ino!==source.id.ino,'A link reused its source inode')
  guards()
  if(Number(initial.id.mode)!==row.mode)io.lchmodSync(paths.destination,row.mode&0o777)
  const final=linkRecord(paths.destination);assert.deepEqual({...fixed(final.id),mode:initial.id.mode},fixed(initial.id),'Copied link identity changed')
  assert.equal(Number(final.id.mode),row.mode);assert.equal(final.id.size,initial.id.size);assert.equal(final.target,target)
  assert.deepEqual(linkRecord(paths.source),source);guards();child(paths.relative,final.id,target);counts.entries++;counts.symlinks++
  return Object.freeze({provisional:true,path:paths.destination,symlink:target,identity:captured(final.id)})
 }
 function finish(){
  if(finished)return finished
  assert.ok(rootCreated,'No source root was copied')
  while(stack.length)finishDirectory()
  guardSource();guardDestination();base()
  withDirectory(destinationBase,baseIdentity,fd=>{
   io.fsyncSync(fd);assert.deepEqual(full(io.fstatSync(fd,{bigint:true})),baseIdentity)
  })
  guardSource();guardDestination();base()
  finished=Object.freeze({...counts,metadataSha256:metadata.digest('hex'),destinationBytesVerified:false,provisional:true})
  return finished
 }
 function guarded(operation){
  return(...args)=>{
   if(failed)throw failure
   try{return operation(...args)}
   catch(cause){
    failed=true;failure=new Error('Private tree copy stopped; preserve provisional output',{cause})
    failure.receipt=Object.freeze({...counts,provisional:true,rootCreated,activeDirectories:stack.length,preserved:true})
    throw failure
   }
  }
 }
 return Object.freeze({directory:guarded(directory),file:guarded(file),symlink:guarded(symlink),finish:guarded(finish)})
}
